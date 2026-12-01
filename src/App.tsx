import { useState, useEffect, useRef, useCallback, useMemo, type CSSProperties } from 'react';
import { createPortal } from 'react-dom';
import { ANNOUNCED_SECONDS, defaultConfig } from './config';
import { CompletionScreen } from './components/CompletionScreen';
import { PauseOverlay, TimeUpOverlay, TransitionOverlay } from './components/PresentationOverlays';
import { TimerSetting } from './components/TimerSetting';
import { MC_TIMER_PRESETS, SA_TIMER_PRESETS, TRANSISI_SOAL_MS, durationForQuestion } from './timers';
import './App.css';
import { AnswerKeyPanel } from './components/AnswerKeyPanel';
import { ExitDialog } from './components/ExitDialog';
import { ShortcutsDialog } from './components/ShortcutsDialog';
import { TeacherControls } from './components/TeacherControls';
import { ZoomOverlay } from './components/ZoomOverlay';
import { useFullscreen } from './hooks/useFullscreen';
import { usePresentationShortcuts, usePreviewShortcuts } from './hooks/useKeyboardShortcuts';
import { usePresentationTimer } from './hooks/usePresentationTimer';
import type { Quiz, QuizConfig, QuizMode, PresentationState, AppScreen, ParseResult, Question, QuestionImage, Theme } from './types';
import { parseQuizTemplate, shuffleArray } from './parser.js';
import { TEMPLATE_CONTOH } from './template-contoh.js';
import { demoQuiz } from './demo.js';
import { clearSession, describeSavedAt, hydrateSavedSessionImages, loadMotion, loadSession, loadTheme, saveMotion, saveSession, saveTheme } from './storage.js';
import { SOAL_PROMPT, chatGptPlainUrl, chatGptPrefillUrl, copyText } from './soal-prompt.js';
import { fetchPastebinText, pastebinRawUrl } from './pastebin.js';
import type { MotionPreference, SavedSession } from './storage.js';
import {
  ImageReadError,
  attachLocalImages,
  collectFromDataTransfer,
  describeResize,
  formatBytes,
  imagesOf,
  normalizeImage,
  splitSelection,
  withImageAt,
} from './images.js';
import {
  initAudio,
  isAudioBlocked,
  playQuizStart,
  playQuestionStart,
  playTransition,
  playComplete,
} from './audio.js';
import {
  IconAlert,
  IconCheck,
  IconChevronDown,
  IconDownload,
  IconExternal,
  IconEye,
  IconFolder,
  IconImage,
  IconPlay,
  IconPrint,
} from './icons';
import { AnswerKeySheet } from './components/AnswerKeySheet';
import { MediaPanel } from './components/MediaPanel';
import { QuestionFigure } from './components/QuestionFigure';
import { QuizPreview } from './components/QuizPreview';
import { AnswerOptionText, QuestionText } from './components/question-text';


// Catatan: kontrak prefers-reduced-motion sekarang hanya dipegang CSS di akhir App.css.
// Hook di JavaScript tidak lagi diperlukan sejak satu-satunya penggunanya (maskot berjalan)
// dihapus; tidak ada lagi gerak yang dijalankan dari sisi React.

// ===== MAIN APP =====
function App() {
  // --- App state ---
  const [screen, setScreen] = useState<AppScreen>('import');
  const [quiz, setQuiz] = useState<Quiz | null>(null);
  const [config, setConfig] = useState<QuizConfig>({ ...defaultConfig });
  // Tema dibaca sekali saat aplikasi dibuka. Skrip kecil di index.html sudah memasang atribut
  // yang sama sebelum paint pertama, jadi layar pertama tidak berkedip putih.
  const [theme, setTheme] = useState<Theme>(() => loadTheme() ?? 'light');
  // Pilihan gerak juga milik perangkat, bukan milik kuis, jadi ia tinggal di luar sesi seperti tema.
  const [motion, setMotion] = useState<MotionPreference>(() => loadMotion() ?? 'full');
  // Panel Pengaturan lanjutan hidup sebagai state React, bukan lewat querySelector dan gaya sebaris.
  const [showAdvanced, setShowAdvanced] = useState(false);
  const [parseResult, setParseResult] = useState<ParseResult | null>(null);
  // Catatan sesudah tombol "Buat soal" ditekan. Isinya berbeda menurut apa yang benar-benar
  // berhasil: prompt terisi di ChatGPT, prompt tersalin ke clipboard, atau keduanya.
  const [soalNote, setSoalNote] = useState<string | null>(null);
  // Tiga cara memasukkan soal. "Tempel teks" ada karena hasil ChatGPT berupa teks di layar, bukan
  // berkas, jadi memaksa guru menyimpannya dulu ke .txt hanya menambah satu langkah yang bisa gagal.
  // "Tautan" ada untuk soal yang dibagikan guru lain lewat Pastebin: yang berpindah cukup alamatnya.
  // Tempel teks lebih dulu karena itu jalur yang tidak bergantung pada layanan pihak lain; berkas
  // dan tautan tetap satu klik dari sini.
  const [importMode, setImportMode] = useState<'file' | 'paste' | 'link'>('paste');
  const [pastedText, setPastedText] = useState('');
  // Kotak tempel yang difokuskan sesudah "Buat soal" memindahkan layar ke mode tempel, supaya
  // Ctrl+V guru langsung masuk ke kotaknya, bukan ke tombol sakelarnya.
  const pasteInputRef = useRef<HTMLTextAreaElement | null>(null);

  // --- Impor dari tautan (Pastebin) ---
  const [linkInput, setLinkInput] = useState('');
  const [linkBusy, setLinkBusy] = useState(false);
  // Nada dipisah dari teksnya karena dua keadaan itu memang berbeda artinya: satu kabar jalan,
  // satu galat. Kalimat sukses palsu lebih buruk daripada tidak ada kabar sama sekali.
  const [linkStatus, setLinkStatus] = useState<{ tone: 'info' | 'error'; text: string } | null>(null);

  // --- Gambar ---
  const [importing, setImporting] = useState(false);
  const [imageFailures, setImageFailures] = useState<string[]>([]);
  const [imageResizes, setImageResizes] = useState<string[]>([]);
  const [showMediaPanel, setShowMediaPanel] = useState(false);
  const [mediaNote, setMediaNote] = useState<string | null>(null);
  const [mediaBusy, setMediaBusy] = useState(false);
  const [zoomedImage, setZoomedImage] = useState<QuestionImage | null>(null);

  // --- Presentation state ---
  const [presState, setPresState] = useState<PresentationState>('idle');
  const [currentQ, setCurrentQ] = useState(0);
  const [isPaused, setIsPaused] = useState(false);
  const [showAnswerKey, setShowAnswerKey] = useState(false);

  const [showExitDialog, setShowExitDialog] = useState(false);
  const [showCorrectAnswer, setShowCorrectAnswer] = useState(false);
  // Daftar pintasan (?), dan dua kegagalan yang dulu senyap.
  const [showShortcuts, setShowShortcuts] = useState(false);
  const [audioBlocked, setAudioBlocked] = useState(false);

  // --- Saved session (one slot in localStorage) ---
  const [savedSession, setSavedSession] = useState<SavedSession | null>(() => loadSession());

  // --- Setup preview ---
  const [showPreview, setShowPreview] = useState(false);
  const [previewIndex, setPreviewIndex] = useState(0);
  const [previewDir, setPreviewDir] = useState<'next' | 'prev'>('next');
  const [previewReveal, setPreviewReveal] = useState(false);

  // --- Refs ---
  const presContainerRef = useRef<HTMLDivElement>(null);
  const audioInitialized = useRef(false);
  const exitDialogOpenerRef = useRef<HTMLButtonElement>(null);
  const exitDialogCancelRef = useRef<HTMLButtonElement>(null);
  const answerKeyOpenerRef = useRef<HTMLButtonElement>(null);
  const answerKeyCloseRef = useRef<HTMLButtonElement>(null);
  const mediaInputRef = useRef<HTMLInputElement>(null);
  const zoomCloseRef = useRef<HTMLButtonElement>(null);
  const mediaPanelOpenerRef = useRef<HTMLButtonElement>(null);
  const pendingSlotRef = useRef<{ question: number; image: number } | null>(null);
  // Timer soal memanggil `goToNextQuestion` dari dalam callback, dan callback itu dideklarasikan
  // sesudah efeknya. Lewat ref, efeknya tidak lagi menyentuh variabel yang belum diinisialisasi.
  const goToNextQuestionRef = useRef<() => void>(() => {});

  // --- Derived ---
  const questions = useMemo(() => quiz?.questions ?? [], [quiz]);
  const totalQuestions = questions.length;
  const currentQuestion = questions[currentQ] ?? null;
  // ===== JAM PRESENTASI =====
  const advanceAfterTimeUp = useCallback(() => goToNextQuestionRef.current(), []);
  const revealAnswer = useCallback(() => setShowCorrectAnswer(true), []);
  const {
    remainingTime,
    countdownValue,
    beginQuestion,
    resumeTimer,
    clearTimer,
    startCountdown,
  } = usePresentationTimer({
    presState,
    isPaused,
    config,
    questions,
    currentQ,
    setPresState,
    revealAnswer,
    advanceAfterTimeUp,
  });
  const { isFullscreen, fullscreenBlocked, requestFullscreen, toggleFullscreen, exitFullscreen, resetFullscreenState } =
    useFullscreen();

  const progress = totalQuestions > 0 ? ((currentQ + 1) / totalQuestions) * 100 : 0;
  const currentDuration = durationForQuestion(currentQuestion, config);
  const timeProgress = currentDuration > 0 ? (remainingTime / currentDuration) * 100 : 0;
  const shouldAnnounceTime =
    (presState === 'question-active' || presState === 'time-warning') &&
    ANNOUNCED_SECONDS.includes(remainingTime);
  // Dua hal yang dulu gagal tanpa suara. Kalau keduanya baik-baik saja, barisnya tidak dirender.
  const presentationNotice = [
    fullscreenBlocked ? 'Layar penuh ditolak peramban' : '',
    audioBlocked || isAudioBlocked() ? 'Bunyi tidak aktif di perangkat ini' : '',
  ]
    .filter((part) => part !== '')
    .join(' · ');

  // Preview always shows the file order; shuffling only happens when the quiz starts.
  const previewQuestions = useMemo(() => quiz?.originalQuestions ?? [], [quiz]);

  // Rendered into document.body: the app shells are position: fixed with overflow: hidden,
  // so a print sheet kept inside them would be clipped on paper.
  const answerKeySheet = quiz
    ? createPortal(<AnswerKeySheet title={quiz.title} questions={quiz.originalQuestions} />, document.body)
    : null;

  // ===== FILE HANDLING =====
  /**
   * Satu pintu masuk untuk semua cara impor: berkas soal beserta gambarnya, atau satu folder yang
   * berisi keduanya. Gambar dicocokkan lewat nama berkas di baris Image:; nama yang tidak ketemu
   * tidak menggagalkan impor, karena layar Siap punya tempat untuk memasangnya satu per satu.
   */
  const handleImport = useCallback(async (files: File[]) => {
    const selection = splitSelection(files);
    if (!selection.template) {
      setParseResult({
        success: false,
        error:
          'Belum ada berkas soal yang dipilih. Pilih berkas .txt berisi soal; berkas gambarnya boleh dipilih sekaligus.',
      });
      return;
    }

    setImporting(true);
    setImageFailures([]);
    setImageResizes([]);
    setMediaNote(null);

    try {
      const text = await selection.template.text();
      const result = parseQuizTemplate(text);
      if (!result.success || !result.quiz) {
        setParseResult(result);
        return;
      }

      const attached = await attachLocalImages(result.quiz.originalQuestions, selection.images);
      const imported: Quiz = {
        ...result.quiz,
        questions: attached.questions,
        originalQuestions: attached.questions,
      };

      setImageFailures(attached.report.failed);
      setImageResizes([
        ...attached.report.resized,
        // Berkas yang bukan .txt dan bukan gambar disebut, bukan dibuang diam-diam: guru yang
        // salah menyeret satu dokumen lain perlu tahu kenapa dokumen itu tidak muncul.
        ...(selection.skipped > 0
          ? [`${selection.skipped} berkas dilewati karena bukan berkas .txt dan bukan gambar.`]
          : []),
      ]);
      setQuiz(imported);
      setParseResult({ success: true, quiz: imported });
      setTimeout(() => setScreen('setup'), 1500);
    } catch {
      setParseResult({
        success: false,
        error: 'Berkas ini belum bisa dibaca. Periksa berkasnya sebentar, lalu impor ulang.',
      });
    } finally {
      setImporting(false);
    }
  }, []);

  /**
   * Satu jalur untuk semua teks soal, dari mana pun asalnya: hasil tempel maupun hasil ambil dari
   * tautan. Parse, pembersihan sisa impor sebelumnya, dan perpindahan ke layar Siap karena itu
   * hanya ada di satu tempat. Mengembalikan hasil parse apa adanya, jadi pemanggilnya bisa
   * menampilkan galat yang menyebut soal nomor berapa.
   */
  const importFromText = useCallback((text: string): ParseResult => {
    setImageFailures([]);
    setImageResizes([]);
    setMediaNote(null);

    const result = parseQuizTemplate(text);
    if (!result.success || !result.quiz) {
      setParseResult(result);
      return result;
    }

    setQuiz(result.quiz);
    setParseResult({ success: true, quiz: result.quiz });
    setTimeout(() => setScreen('setup'), 1500);
    return result;
  }, []);

  /**
   * Impor dari teks yang ditempel. Jalurnya sengaja lebih pendek dari impor berkas: tidak ada
   * berkas gambar yang ikut, jadi tidak ada yang perlu dicocokkan. Baris `Image:` yang menunjuk
   * alamat online tetap jalan, sedangkan yang menunjuk nama berkas lokal muncul di layar Siap
   * sebagai gambar yang belum dipasang, lengkap dengan panel untuk memasangnya.
   */
  const importPastedText = useCallback(() => {
    // Kotak kosong tidak pernah sampai ke sini: tombolnya mati selama belum ada teks, dan baris
    // "Belum ada teks." di sampingnya mengatakan kenapa.
    const result = importFromText(pastedText.trim());
    if (result.success) setPastedText('');
  }, [pastedText, importFromText]);

  /**
   * Impor dari tautan Pastebin. Yang berpindah hanya teksnya, jadi konsekuensi gambarnya sama
   * dengan jalur tempel: baris `Image:` berisi alamat online tetap jalan, nama berkas lokal
   * menunggu dipasang di layar Siap.
   *
   * Tautannya tidak diambil langsung dari pastebin.com, karena pastebin.com tidak mengirim header
   * CORS sama sekali. Jalur dan bukti pengujiannya ada di `src/pastebin.ts`.
   */
  const importFromLink = useCallback(async () => {
    const rawUrl = pastebinRawUrl(linkInput);
    if (!rawUrl) {
      setLinkStatus({
        tone: 'error',
        text: 'Tautan ini bukan tautan Pastebin. Contoh yang benar: https://pastebin.com/raw/nic0NZze.',
      });
      return;
    }

    setLinkBusy(true);
    setLinkStatus({ tone: 'info', text: 'Mengambil teks dari tautan…' });

    const fetched = await fetchPastebinText(rawUrl);
    setLinkBusy(false);

    if (!fetched.ok) {
      setLinkStatus({ tone: 'error', text: fetched.error });
      return;
    }

    const result = importFromText(fetched.text);
    if (!result.success) {
      // Teksnya berhasil diambil tapi isinya bukan template yang sah, jadi galat parse yang
      // menyebut soal nomor berapa tetap ditampilkan apa adanya, bukan ditelan pesan umum.
      setLinkStatus({
        tone: 'error',
        text: `Teks dari tautan ini belum bisa dibaca. ${result.error ?? ''}`.trim(),
      });
      return;
    }

    setLinkInput('');
    setLinkStatus({
      tone: 'info',
      text: `Soal dari tautan berhasil dibaca: ${result.quiz?.questions.length ?? 0} soal.`,
    });
  }, [linkInput, importFromText]);

  /* Kotak yang menerima satu blok teks tidak memberi tanda apa pun bahwa tempelannya masuk, jadi
     angka ini yang memberi tanda itu sebelum guru menekan Baca soal. */
  const pasteSummary = useMemo(() => {
    const text = pastedText.trim();
    if (text === '') return 'Belum ada teks.';
    const lines = text.split('\n').filter((line) => line.trim() !== '').length;
    return `${lines} baris, ${text.length} karakter.`;
  }, [pastedText]);

  const handleDrop = useCallback(
    (e: React.DragEvent) => {
      e.preventDefault();
      e.stopPropagation();
      // Entri folder harus diambil saat event masih berjalan, jadi pengumpulan berkas dimulai
      // lebih dulu, baru hasilnya diimpor.
      void collectFromDataTransfer(e.dataTransfer).then((files) => {
        if (files.length > 0) void handleImport(files);
      });
    },
    [handleImport]
  );

  const handleDragOver = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
  }, []);

  const handleFileInput = useCallback(
    (e: React.ChangeEvent<HTMLInputElement>) => {
      const files = e.target.files ? Array.from(e.target.files) : [];
      // Dikosongkan supaya berkas yang sama bisa dipilih lagi setelah impornya gagal.
      e.target.value = '';
      if (files.length > 0) void handleImport(files);
    },
    [handleImport]
  );

  // ===== MEDIA PANEL (GAMBAR) =====
  /** Slot yang sedang menunggu berkas, diisi sebelum dialog berkas dibuka. */
  const pickImageFile = useCallback((questionIndex: number, imageIndex: number) => {
    pendingSlotRef.current = { question: questionIndex, image: imageIndex };
    mediaInputRef.current?.click();
  }, []);

  const handleMediaFileInput = useCallback(async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    const slot = pendingSlotRef.current;
    event.target.value = '';
    pendingSlotRef.current = null;
    if (!file || !slot) return;

    setMediaBusy(true);
    setMediaNote(null);
    try {
      const result = await normalizeImage(file);
      const patch = { src: result.src };
      setQuiz((prev) =>
        prev
          ? {
              ...prev,
              questions: withImageAt(prev.questions, slot.question, slot.image, patch),
              originalQuestions: withImageAt(prev.originalQuestions, slot.question, slot.image, patch),
            }
          : prev
      );
      setImageFailures((prev) => prev.filter((item) => !item.startsWith(`${file.name}:`)));
      setMediaNote(
        result.scaled
          ? describeResize(file.name, result)
          : `${file.name} dipakai apa adanya (${formatBytes(result.finalBytes)}).`
      );
    } catch (error) {
      const reason =
        error instanceof ImageReadError ? error.message : 'berkas ini tidak bisa dibaca sebagai gambar';
      setImageFailures((prev) => [
        ...prev.filter((item) => !item.startsWith(`${file.name}:`)),
        `${file.name}: ${reason}.`,
      ]);
    } finally {
      setMediaBusy(false);
    }
  }, []);

  /**
   * Melepas gambar dari soal tanpa menghapus slotnya: nama berkasnya tetap tertulis, jadi guru tahu
   * apa yang harus dipasang kembali, dan sesi yang tersimpan ikut mengecil.
   */
  const removeImage = useCallback((questionIndex: number, imageIndex: number) => {
    setMediaNote(null);
    setQuiz((prev) =>
      prev
        ? {
            ...prev,
            questions: withImageAt(prev.questions, questionIndex, imageIndex, { src: '' }),
            originalQuestions: withImageAt(prev.originalQuestions, questionIndex, imageIndex, { src: '' }),
          }
        : prev
    );
  }, []);

  const loadDemo = useCallback(() => {
    const demo = { ...demoQuiz };
    demo.questions = [...demo.originalQuestions];
    setQuiz(demo);
    setParseResult({ success: true, quiz: demo });
    setTimeout(() => setScreen('setup'), 1500);
  }, []);

  // ===== QUIZ SETUP =====
  const startQuiz = useCallback(() => {
    if (!quiz) return;

    // Initialize audio on user interaction
    if (!audioInitialized.current) {
      if (!initAudio()) setAudioBlocked(true);
      audioInitialized.current = true;
    }

    // Apply shuffle if enabled
    let questionsToUse = [...quiz.originalQuestions];
    if (config.shuffleQuestions) {
      questionsToUse = shuffleArray(questionsToUse);
    }
    if (config.shuffleAnswers) {
      questionsToUse = questionsToUse.map((q) => {
        if (q.type !== 'multiple-choice') return q;
        const originalCorrect = q.options[q.correctAnswer];
        const shuffledOptions = shuffleArray([...q.options]);
        const newCorrectIndex = shuffledOptions.indexOf(originalCorrect);
        return { ...q, options: shuffledOptions as [string, string, string, string], correctAnswer: newCorrectIndex };
      });
    }

    // Re-number
    questionsToUse = questionsToUse.map((q, i) => ({ ...q, id: i + 1 }));

    setQuiz({ ...quiz, questions: questionsToUse });
    setCurrentQ(0);
    beginQuestion(durationForQuestion(questionsToUse[0] ?? null, config));
    setIsPaused(false);
    setShowCorrectAnswer(false);
    setShowAnswerKey(false);
    setShowPreview(false);
    setZoomedImage(null);
    setPresState('countdown');
    setScreen('presentation');
    startCountdown();
    resetFullscreenState();

    requestFullscreen();

    if (config.soundEnabled) {
      playQuizStart(config.volume);
    }
  }, [quiz, config, beginQuestion, startCountdown, resetFullscreenState, requestFullscreen]);

  // ===== SETUP PREVIEW =====
  const openPreview = useCallback(() => {
    setPreviewIndex(0);
    setPreviewDir('next');
    setPreviewReveal(false);
    setShowPreview(true);
  }, []);

  const closePreview = useCallback(() => setShowPreview(false), []);

  const previewGo = useCallback((delta: number) => {
    const next = previewIndex + delta;
    if (next < 0 || next >= previewQuestions.length) return;
    setPreviewDir(delta > 0 ? 'next' : 'prev');
    setPreviewIndex(next);
    // Never carry a revealed answer over to the next question.
    setPreviewReveal(false);
  }, [previewIndex, previewQuestions.length]);

  // ===== NAVIGATION =====
  const goToNextQuestion = useCallback(() => {
    if (currentQ + 1 >= totalQuestions) {
      // Quiz complete
      setPresState('quiz-complete');
      if (config.soundEnabled && config.soundComplete) {
        playComplete(config.volume);
      }
      return;
    }

    const nextDuration = durationForQuestion(questions[currentQ + 1] ?? null, config);
    // Gambar yang sedang diperbesar tidak boleh ikut ke soal berikutnya.
    setZoomedImage(null);
    setCurrentQ((prev) => prev + 1);
    beginQuestion(nextDuration);
    setShowCorrectAnswer(false);
    setPresState('question-active');

    if (config.soundEnabled && config.soundTransitions) {
      playQuestionStart(config.volume);
    }
  }, [currentQ, totalQuestions, config, questions, beginQuestion]);

  /**
   * Kembali satu soal tanpa upacara transisi: ini tombol untuk memperbaiki salah pencet, jadi
   * jawabannya harus secepat mungkin. Timer soal sebelumnya dimulai dari penuh, bukan dari sisa
   * waktunya dulu, karena sisa itu tidak lagi diketahui dengan jujur.
   */
  const goToPrevQuestion = useCallback(() => {
    if (currentQ === 0) return;
    clearTimer();

    const previousIndex = currentQ - 1;
    const previousDuration = durationForQuestion(questions[previousIndex] ?? null, config);
    setIsPaused(false);
    setZoomedImage(null);
    setShowCorrectAnswer(false);
    setCurrentQ(previousIndex);
    beginQuestion(previousDuration);
    setPresState('question-active');

    if (config.soundEnabled && config.soundTransitions) {
      playQuestionStart(config.volume);
    }
  }, [currentQ, questions, config, beginQuestion, clearTimer]);

  /**
   * Lompat ke satu soal dari daftar kunci jawaban. Daftar itu memakai urutan asli berkas,
   * sedangkan presentasi memakai urutan yang mungkin sudah diacak, jadi soalnya dicari lewat isi
   * (jenis dan teksnya), bukan lewat nomor baris.
   */
  const jumpToQuestion = useCallback((target: Question) => {
    const index = questions.findIndex(
      (question) => question.type === target.type && question.text === target.text,
    );
    if (index < 0) return;

    clearTimer();
    const duration = durationForQuestion(questions[index] ?? null, config);
    setCurrentQ(index);
    beginQuestion(duration);
    setIsPaused(false);
    setShowCorrectAnswer(false);
    setZoomedImage(null);
    setPresState('question-active');
    setShowAnswerKey(false);
  }, [questions, config, beginQuestion, clearTimer]);

  // Ref ini selalu menunjuk versi terbaru, sehingga timer tidak perlu memasukkannya ke daftar
  // dependensi (yang akan membuat interval dipasang ulang setiap soal berganti).
  useEffect(() => {
    goToNextQuestionRef.current = goToNextQuestion;
  }, [goToNextQuestion]);

  const skipToNext = useCallback(() => {
    clearTimer();
    // Leaving the pause flag set would stop the next question's timer from ever starting.
    setIsPaused(false);
    setZoomedImage(null);
    setPresState('transitioning');
    if (config.soundEnabled && config.soundTransitions) {
      playTransition(config.volume);
    }
    setTimeout(() => {
      goToNextQuestion();
    }, TRANSISI_SOAL_MS);
  }, [goToNextQuestion, config, clearTimer]);

  const togglePause = useCallback(() => {
    if (isPaused) {
      // Resume - recalculate end time
      resumeTimer(remainingTime);
      setIsPaused(false);
      setPresState(remainingTime <= 10 ? 'time-warning' : 'question-active');
    } else {
      setIsPaused(true);
      clearTimer();
    }
  }, [isPaused, remainingTime, resumeTimer, clearTimer]);

  const toggleMute = useCallback(() => {
    setConfig((prev) => ({ ...prev, soundEnabled: !prev.soundEnabled }));
  }, []);

  const exitPresentation = useCallback(() => {
    clearTimer();
    exitFullscreen();
    setZoomedImage(null);
    setPresState('idle');
    setScreen('setup');
    setShowExitDialog(false);
    setShowAnswerKey(false);
    setShowCorrectAnswer(false);
    setShowPreview(false);
  }, [clearTimer, exitFullscreen]);

  const restartQuiz = useCallback(() => {
    clearTimer();
    setZoomedImage(null);
    setCurrentQ(0);
    beginQuestion(durationForQuestion(questions[0] ?? null, config));
    setIsPaused(false);
    setShowCorrectAnswer(false);
    setPresState('countdown');
    startCountdown();
    if (config.soundEnabled) {
      playQuizStart(config.volume);
    }
  }, [config, questions, beginQuestion, startCountdown, clearTimer]);

  const closeExitDialog = useCallback(() => {
    setShowExitDialog(false);
    // Focus goes back to the control that opened the dialog, once it is on screen again.
    requestAnimationFrame(() => exitDialogOpenerRef.current?.focus());
  }, []);

  const closeAnswerKey = useCallback(() => {
    setShowAnswerKey(false);
    // Fokus kembali ke tombol pembuka lewat requestAnimationFrame: tombolnya baru terlihat lagi
    // sesudah React selesai melepas panel, jadi memfokuskan sebelum itu tidak berpengaruh.
    requestAnimationFrame(() => answerKeyOpenerRef.current?.focus());
  }, []);

  const closeMediaPanel = useCallback(() => {
    setShowMediaPanel(false);
    requestAnimationFrame(() => mediaPanelOpenerRef.current?.focus());
  }, []);

  // Move focus into whichever dialog just opened, so keyboard users are not left behind it.
  useEffect(() => {
    if (showExitDialog) exitDialogCancelRef.current?.focus();
  }, [showExitDialog]);

  useEffect(() => {
    if (showAnswerKey) answerKeyCloseRef.current?.focus();
  }, [showAnswerKey]);

  // Overlay zoom dulu hanya bisa ditutup dengan klik atau Esc, tanpa satu pun tombol yang bisa
  // dicapai Tab. Fokusnya sekarang pindah ke tombol tutupnya.
  useEffect(() => {
    if (zoomedImage) zoomCloseRef.current?.focus();
  }, [zoomedImage]);

  // ===== PINTASAN PAPAN KETIK =====
  const openExitDialog = useCallback(() => setShowExitDialog(true), []);
  const togglePreviewReveal = useCallback(() => setPreviewReveal((prev) => !prev), []);

  usePresentationShortcuts({
    screen,
    presState,
    isPaused,
    currentQuestion,
    zoomedImage,
    setZoomedImage,
    showExitDialog,
    openExitDialog,
    closeExitDialog,
    showAnswerKey,
    closeAnswerKey,
    showShortcuts,
    setShowShortcuts,
    toggleFullscreen,
    togglePause,
    skipToNext,
    goToPrevQuestion,
  });

  usePreviewShortcuts({
    screen,
    showPreview,
    go: previewGo,
    close: closePreview,
    toggleReveal: togglePreviewReveal,
  });

  // Panel gambar di layar Siap juga modal: Esc menutupnya dan tidak ada pintasan lain yang aktif
  // selama ia terbuka.
  useEffect(() => {
    if (screen !== 'setup' || !showMediaPanel) return;

    const handleMediaKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        closeMediaPanel();
      }
    };

    window.addEventListener('keydown', handleMediaKey);
    return () => window.removeEventListener('keydown', handleMediaKey);
  }, [screen, showMediaPanel, closeMediaPanel]);

  // When reduced motion is preferred the mascots never render, so do not cycle them either.

  // ===== THEME =====
  // Satu tempat untuk dua akibat: atribut data-theme di <html> supaya token gelap berlaku ke
  // seluruh dokumen (termasuk panel kunci jawaban yang di-portal ke body), dan satu penulisan
  // ke storage. Efek ini tidak menyentuh state, jadi tidak ada render tambahan.
  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    saveTheme(theme);
  }, [theme]);

  // Sakelar "Gerak tenang" hanya memasang satu atribut di root. CSS di akhir App.css memakai
  // atribut itu bersama setelan sistem prefers-reduced-motion, jadi gerak tidak punya dua kontrak.
  useEffect(() => {
    document.documentElement.dataset.motion = motion;
    saveMotion(motion);
  }, [motion]);

  // ===== SAVED SESSION =====
  // One slot: the quiz last open, its config, and where the teacher was. remainingTime is left
  // out on purpose, otherwise the 250ms timer tick would write to storage four times a second.
  //
  // Ada jeda 500 ms karena soal bergambar membawa datanya sendiri: tanpa jeda ini, setiap langkah
  // slider volume akan menulis ulang seluruh gambar ke localStorage.
  useEffect(() => {
    if (!quiz) return;
    const timeout = setTimeout(() => {
      void saveSession({
        quiz,
        config,
        currentQuestion: currentQ,
        wasPresenting:
          screen === 'presentation' &&
          (presState === 'question-active' ||
            presState === 'time-warning' ||
            presState === 'answer-reveal' ||
            isPaused),
      });
    }, 500);

    return () => clearTimeout(timeout);
  }, [quiz, config, currentQ, screen, presState, isPaused]);

  // Data gambar sesi tinggal di IndexedDB, jadi pengisiannya menyusul sesudah sesi terbaca. Sesi
  // yang tidak punya gambar tidak memicu apa pun.
  useEffect(() => {
    if (!savedSession) return;
    let cancelled = false;
    void hydrateSavedSessionImages(savedSession).then((hydrated) => {
      if (!cancelled && hydrated) setSavedSession(hydrated);
    });
    return () => {
      cancelled = true;
    };
  }, [savedSession]);

  const resumeSavedSession = useCallback(
    (intoPresentation: boolean) => {
      if (!savedSession) return;

      const mergedConfig: QuizConfig = { ...defaultConfig, ...savedSession.config };
      const savedQuestions = savedSession.quiz.questions;
      const storedIndex = Math.min(Math.max(savedSession.currentQuestion, 0), savedQuestions.length - 1);
      const startIndex = intoPresentation ? storedIndex : 0;

      if (!audioInitialized.current) {
        initAudio();
        audioInitialized.current = true;
      }

      setQuiz(savedSession.quiz);
      setConfig(mergedConfig);
      setParseResult(null);
      setCurrentQ(startIndex);
      beginQuestion(durationForQuestion(savedQuestions[startIndex] ?? null, mergedConfig));
      setIsPaused(false);
      setShowCorrectAnswer(false);
      setShowAnswerKey(false);
      setShowExitDialog(false);
      setShowPreview(false);

      if (!intoPresentation) {
        setPresState('idle');
        setScreen('setup');
        return;
      }

      // The question timer starts over from full. Nobody can tell how long the tab stayed closed,
      // so continuing the exact second would be a guess dressed up as precision.
      setPresState('countdown');
      startCountdown();
      setScreen('presentation');
      resetFullscreenState();

      requestFullscreen();
    },
    [savedSession, resetFullscreenState, requestFullscreen, beginQuestion, startCountdown]
  );

  const forgetSavedSession = useCallback(() => {
    clearSession();
    setSavedSession(null);
  }, []);

  const printAnswerKey = useCallback(() => {
    // The sheet sits in document.body, hidden on screen and revealed only by @media print.
    window.print();
  }, []);

  // ===== TEMPLATE DOWNLOAD =====
  const downloadTemplate = useCallback(() => {
    // Teksnya tinggal di `src/template-contoh.ts`: tes parser mengimpor berkas yang sama, jadi
    // template yang diunduh guru tidak bisa menyimpang dari yang dibaca parser.
    const blob = new Blob([TEMPLATE_CONTOH], { type: 'text/plain' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'quiz-template.txt';
    a.click();
    URL.revokeObjectURL(url);
  }, []);

  // ===== BUAT SOAL DENGAN AI =====
  /* Tombol ini keluar dari aplikasi: ia membuka ChatGPT dengan prompt pembuat soal, dan sekaligus
     memindahkan layar impor ke kotak Tempel teks, karena hasilnya berupa teks di layar ChatGPT,
     bukan berkas. Dua jalur prompt dikerjakan sekaligus dengan sengaja. Prompt di alamat `?q=`
     adalah jalur satu klik, dan clipboard adalah jaring pengamannya: kalau kolom pesan ChatGPT
     ternyata kosong, prompt yang sudah tersalin tinggal ditempel guru.
     Urutannya penting. Tabnya dibuka lebih dulu, sebelum penyalinan ditunggu, supaya peramban
     masih menghitungnya sebagai aksi klik dan tidak memblokirnya sebagai pop-up. */
  const createSoalWithAi = useCallback(() => {
    const prefilled = chatGptPrefillUrl();
    window.open(prefilled ?? chatGptPlainUrl(), '_blank', 'noopener,noreferrer');

    setImportMode('paste');
    // Kotak tempelnya baru ada sesudah render mode tempel, jadi fokusnya menunggu satu putaran.
    setTimeout(() => pasteInputRef.current?.focus(), 0);

    void copyText(SOAL_PROMPT).then((copied) => {
      if (prefilled && copied) {
        setSoalNote('Tab ChatGPT sudah terbuka dengan prompt terisi, dan kotak Tempel teks sudah dibuka di sini. Kalau kolom pesan ChatGPT kosong, tempel dengan Ctrl+V, karena prompt ini juga sudah tersalin.');
      } else if (prefilled) {
        setSoalNote('Tab ChatGPT sudah terbuka dengan prompt terisi. Kalau kolom pesannya kosong, coba tekan Buat soal sekali lagi.');
      } else if (copied) {
        setSoalNote('Prompt sudah tersalin. Tempel di kolom pesan ChatGPT dengan Ctrl+V, lalu kirim.');
      } else {
        setSoalNote('Prompt belum bisa tersalin otomatis, dan tab ChatGPT terbuka tanpa prompt terisi. Coba tekan Buat soal sekali lagi.');
      }
    });
  }, []);

  // ===== RENDER: IMPORT SCREEN =====
  if (screen === 'import') {
    // Hitungan gambar yang belum dipasang: satu-satunya hal yang pantas disampaikan di kartu
    // sesudah impor, karena kepala layar Siap berikutnya sudah menulis jumlah soalnya.
    const importedImages = (parseResult?.quiz?.questions ?? []).flatMap((question) => imagesOf(question));
    const successImageMissing = importedImages.filter((image) => image.origin === 'local' && image.src === '').length;

    return (
      <div className="app-shell">
        <header className="app-header">
          <div className="app-header__logo">
            <div>
              <div className="app-header__title">QuizBoard</div>
              <div className="app-header__subtitle">Impor soal</div>
            </div>
          </div>
        </header>

        <main className="main-content">
          <div className="import-screen">
            <div className="import-hero">
              <h1 className="import-hero__title">QuizBoard</h1>
              <p className="import-hero__subtitle">
                Impor berkas soal, periksa sebentar, lalu tampilkan di proyektor.
              </p>
            </div>

            {!parseResult && !importing && savedSession && (
              <div className="resume-card">
                <div className="resume-card__body">
                  <div className="resume-card__title">Lanjutkan kuis terakhir</div>
                  <div className="resume-card__meta">
                    {savedSession.quiz.title}, {savedSession.quiz.questions.length} soal, berhenti di soal{' '}
                    {Math.min(savedSession.currentQuestion + 1, savedSession.quiz.questions.length)}.{' '}
                    Terakhir dibuka {describeSavedAt(savedSession.savedAt)}.
                  </div>
                  {savedSession.imagesOmitted && (
                    <div className="resume-card__note">
                      Gambar soal tidak ikut tersimpan karena ukuran sesi. Impor ulang berkas soal
                      beserta gambarnya supaya gambar kembali.
                    </div>
                  )}
                </div>
                <div className="resume-card__actions">
                  <button className="btn btn--primary" onClick={() => resumeSavedSession(true)}>
                    <IconPlay size={18} /> Lanjutkan
                  </button>
                  <button className="btn btn--outlined" onClick={() => resumeSavedSession(false)}>
                    Mulai dari awal
                  </button>
                  <button className="btn btn--text" onClick={forgetSavedSession}>
                    Lupakan
                  </button>
                </div>
              </div>
            )}

            {importing ? (
              <div className="import-result">
                <div className="import-progress" role="status">
                  Membaca berkas soal dan menyiapkan gambar…
                </div>
              </div>
            ) : !parseResult ? (
              <>
                <div className="import-entry">
                  <div className="import-modes" role="group" aria-label="Cara memasukkan soal">
                    <button
                      className={`import-mode ${importMode === 'paste' ? 'import-mode--selected' : ''}`}
                      onClick={() => setImportMode('paste')}
                      aria-pressed={importMode === 'paste'}
                    >
                      Tempel teks
                    </button>
                    <button
                      className={`import-mode ${importMode === 'file' ? 'import-mode--selected' : ''}`}
                      onClick={() => setImportMode('file')}
                      aria-pressed={importMode === 'file'}
                    >
                      Unggah berkas
                    </button>
                    <button
                      className={`import-mode ${importMode === 'link' ? 'import-mode--selected' : ''}`}
                      onClick={() => setImportMode('link')}
                      aria-pressed={importMode === 'link'}
                    >
                      Tautan
                    </button>
                  </div>

                  {importMode === 'link' ? (
                    // Tautan Pastebin: yang dibutuhkan guru cuma satu baris alamat. Kotak teks besar
                    // tidak dipakai di sini, karena tidak ada yang perlu ditempel guru sendiri.
                    <div className="link-panel">
                      <label className="link-panel__label" htmlFor="link-input">
                        Tautan Pastebin
                      </label>
                      <div className="link-panel__hint">
                        Tempel tautan Pastebin yang berisi berkas soal, contoh:
                        https://pastebin.com/raw/nic0NZze. Pastenya harus publik.
                      </div>
                      <input
                        id="link-input"
                        type="url"
                        className="link-panel__input"
                        value={linkInput}
                        onChange={(e) => setLinkInput(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter' && linkInput.trim() !== '' && !linkBusy) {
                            void importFromLink();
                          }
                        }}
                        placeholder="https://pastebin.com/raw/nic0NZze"
                        spellCheck={false}
                        autoComplete="off"
                        disabled={linkBusy}
                        aria-describedby="link-status"
                      />
                      <div className="link-panel__actions">
                        <button
                          className="btn btn--primary"
                          onClick={() => void importFromLink()}
                          disabled={linkInput.trim() === '' || linkBusy}
                        >
                          {linkBusy ? 'Mengambil…' : 'Ambil soal'}
                        </button>
                        {/* Satu baris untuk semua keadaan: sedang mengambil, berhasil, atau
                            gagal. Warnanya ikut nada, dan teksnya mengatakan apa yang benar-benar
                            terjadi, termasuk kewajiban pastenya publik. */}
                        <span
                          className={`link-panel__status${linkStatus?.tone === 'error' ? ' link-panel__status--error' : ''}`}
                          id="link-status"
                          role="status"
                        >
                          {linkStatus?.text ?? 'Belum ada tautan.'}
                        </span>
                        {/* Jalan keluar saat pembaca pihak ketiga gagal: guru membuka tautannya
                            sendiri, lalu menempel isinya di tab Tempel teks. Tanpa ini, kegagalan
                            layanan luar tampak seperti aplikasi yang rusak. */}
                        {linkStatus?.tone === 'error' && pastebinRawUrl(linkInput) && (
                          <div className="link-panel__fallback">
                            <button
                              className="btn btn--outlined btn--small"
                              onClick={() => {
                                const raw = pastebinRawUrl(linkInput);
                                if (raw) window.open(raw, '_blank', 'noopener,noreferrer');
                              }}
                            >
                              Buka tautan di tab baru
                            </button>
                            <span>Lalu salin isinya dan tempel di tab Tempel teks.</span>
                          </div>
                        )}
                      </div>
                    </div>
                  ) : importMode === 'file' ? (
                    <div
                      className="drop-zone"
                      onDrop={handleDrop}
                      onDragOver={handleDragOver}
                      onClick={() => document.getElementById('file-input')?.click()}
                      role="button"
                      tabIndex={0}
                      aria-label="Tarik berkas soal ke sini, atau klik untuk memilih berkas"
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          document.getElementById('file-input')?.click();
                        }
                      }}
                    >
                      <div className="drop-zone__text">
                        Tarik berkas soal ke sini
                      </div>
                      <div className="drop-zone__or">atau</div>
                      <button className="btn btn--primary" onClick={(e) => { e.stopPropagation(); document.getElementById('file-input')?.click(); }}>
                        <IconFolder size={18} /> Pilih berkas
                      </button>
                      <div className="drop-zone__hint">
                        Berkas .txt: nomor. soal, opsi (a) sampai (d), lalu Answer: huruf kunci. Gambar
                        ikut dipilih sekaligus, dicocokkan lewat baris Image:. Folder yang berisi
                        keduanya juga bisa diseret ke sini.
                      </div>
                      <input
                        id="file-input"
                        type="file"
                        accept=".txt,image/*"
                        multiple
                        style={{ display: 'none' }}
                        onChange={handleFileInput}
                      />
                    </div>
                  ) : (
                    // Berkas yang diseret ke panel ini tetap diimpor, jadi guru yang sengaja pindah
                    // ke tab ini tidak perlu kembali dulu untuk melepas berkasnya.
                    <div className="paste-panel" onDrop={handleDrop} onDragOver={handleDragOver}>
                      <label className="paste-panel__label" htmlFor="paste-input">
                        Tempel hasil dari AI di sini
                      </label>
                      <div className="paste-panel__hint">
                        Tempel seluruh hasilnya apa adanya, termasuk baris Title: dan Answer:.
                      </div>
                      <textarea
                        id="paste-input"
                        ref={pasteInputRef}
                        className="paste-panel__text"
                        value={pastedText}
                        onChange={(e) => setPastedText(e.target.value)}
                        spellCheck={false}
                        aria-describedby="paste-summary"
                      />
                      <div className="paste-panel__actions">
                        {/* Tanpa `role="status"`: pembaca layar tidak perlu mendengar ulang hitungan
                            baris setiap kali satu huruf diketik. Angka itu dibaca saat kotaknya
                            difokuskan, karena kotak itu menunjuk ke sini lewat aria-describedby. */}
                        <span className="paste-panel__summary" id="paste-summary">
                          {pasteSummary}
                        </span>
                        <div className="paste-panel__buttons">
                          {pastedText.trim() !== '' && (
                            <button className="btn btn--text btn--small" onClick={() => setPastedText('')}>
                              Kosongkan
                            </button>
                          )}
                          <button
                            className="btn btn--primary"
                            onClick={importPastedText}
                            disabled={pastedText.trim() === ''}
                          >
                            <IconCheck size={18} /> Baca soal
                          </button>
                        </div>
                      </div>
                    </div>
                  )}
                </div>

                <div className="import-aside">
                  <div className="import-actions">
                    <button className="btn btn--outlined" onClick={createSoalWithAi}>
                      <IconExternal size={18} /> Buat soal
                    </button>
                    <button className="btn btn--outlined" onClick={downloadTemplate}>
                      <IconDownload size={18} /> Unduh template
                    </button>
                    <button className="btn btn--outlined" onClick={loadDemo}>
                      <IconPlay size={18} /> Coba contoh
                    </button>
                  </div>

                  <p className="import-aside__hint">
                    Buat soal membuka tab ChatGPT dengan prompt pembuat soal, lalu memindahkan layar
                    ini ke kotak Tempel teks. Jawab pertanyaannya satu per satu, tekan tombol salin
                    di code block hasilnya, lalu tempel di situ dan klik Baca soal.
                  </p>

                  {soalNote && (
                    <p className="import-aside__note" role="status">
                      {soalNote}
                    </p>
                  )}
                </div>
              </>
            ) : parseResult.success ? (
              <div className="import-result">
                <div className="import-success">
                  <div className="import-success__icon"><IconCheck size={32} /></div>
                  <div className="import-success__title">Membuka layar Siap</div>
                  <div className="import-success__subtitle">
                    {successImageMissing > 0
                      ? `${successImageMissing} gambar belum dipasang.`
                      : `${quiz?.questions.length} soal siap ditampilkan.`}
                  </div>
                </div>
              </div>
            ) : (
              <div className="import-result">
                <div className="import-error">
                  <div className="import-error__icon"><IconAlert size={32} /></div>
                  <div className="import-error__title">Soal ini belum bisa dibaca</div>
                  <div className="import-error__message">{parseResult.error}</div>
                  <ul className="import-error__list">
                    <li>Soal pilihan ganda punya 4 opsi (A, B, C, D) + Answer: huruf</li>
                    <li>Soal isian singkat cukup Answer: teks jawaban (alternatif dipisah |)</li>
                    <li>
                      Gambar ditulis di baris Image: berisi alamat online atau nama berkas gambar
                      lokal, maksimal 3 gambar per soal
                    </li>
                  </ul>
                  <div style={{ display: 'flex', gap: '8px', justifyContent: 'center', flexWrap: 'wrap' }}>
                    <button className="btn btn--primary" onClick={() => setParseResult(null)}>
                      Coba lagi
                    </button>
                    <button className="btn btn--outlined" onClick={downloadTemplate}>
                      <IconDownload size={18} /> Lihat template
                    </button>
                  </div>
                </div>
              </div>
            )}
          </div>
        </main>
      </div>
    );
  }

  // ===== RENDER: SETUP SCREEN =====
  if (screen === 'setup' && quiz) {
    const hasMultipleChoice = quiz.questions.some((q) => q.type === 'multiple-choice');
    const hasShortAnswer = quiz.questions.some((q) => q.type === 'short-answer');
    // Layar Siap selalu memakai urutan asli berkas, sama seperti pratinjau dan lembar cetak, jadi
    // nomor baris di panel gambar sama dengan nomor soal yang diingat guru.
    const imageSlots = quiz.originalQuestions.flatMap((question) => imagesOf(question));
    const imageMissingCount = imageSlots.filter(
      (image) => image.origin === 'local' && image.src === ''
    ).length;

    return (
      <div className="app-shell">
        <header className="app-header">
          <div className="app-header__logo">
            <div>
              <div className="app-header__title">QuizBoard</div>
              <div className="app-header__subtitle">Siap ditampilkan</div>
            </div>
          </div>
          <button className="btn btn--text btn--small" onClick={() => { setParseResult(null); setQuiz(null); setScreen('import'); }}>
            Impor berkas lain
          </button>
        </header>

        <main className="main-content">
          <div className="setup-screen">
            {/* Header */}
            <div className="setup-header">
              <div className="setup-header__label">Siap ditampilkan</div>
              <h1 className="setup-header__title">{quiz.title}</h1>
              <div className="setup-header__count">{quiz.questions.length} soal</div>
            </div>

            {/* Gambar: baris tenang saat semuanya siap, baris yang meminta perhatian saat ada yang
                belum dipasang. Soal bergambar tanpa gambarnya adalah soal yang tidak bisa dijawab,
                jadi kekurangannya harus terlihat sebelum kuis dimulai, bukan di tengah presentasi. */}
            {(imageSlots.length > 0 || imageFailures.length > 0) && (
              <div className="media-section">
                <div className="section-label">Gambar</div>
                <div className="media-summary">
                  <div className="media-summary__text">
                    {imageSlots.length === 0
                      ? 'Berkas gambar ikut terpilih, tetapi belum ada baris Image: di soal.'
                      : imageMissingCount > 0
                        ? `${imageMissingCount} dari ${imageSlots.length} gambar belum dipasang. Soal seperti ini belum bisa dijawab siswa.`
                        : `${imageSlots.length} gambar siap ditampilkan.`}
                  </div>
                  <button ref={mediaPanelOpenerRef} className="btn btn--outlined btn--small" onClick={() => setShowMediaPanel(true)}>
                    <IconImage size={18} />
                    {imageMissingCount > 0 ? 'Lengkapi gambar' : 'Periksa gambar'}
                  </button>
                </div>
                {imageFailures.length > 0 && (
                  <div className="media-summary__warning">
                    {imageFailures.length} berkas gambar tidak bisa dibaca. Rinciannya ada di panel
                    Gambar.
                  </div>
                )}
              </div>
            )}

            {/* Mode Selection */}
            <div className="mode-section">
              <div className="section-label">Mode</div>
              <div className="mode-cards">
                <button
                  className={`mode-card ${config.mode === 'daily' ? 'mode-card--selected' : ''}`}
                  onClick={() => setConfig((p) => ({ ...p, mode: 'daily' as QuizMode }))}
                  aria-pressed={config.mode === 'daily'}
                >
                  <div className="mode-card__title">Penilaian harian</div>
                  <div className="mode-card__desc">
                    Jawaban tidak ditampilkan kepada siswa.
                  </div>
                </button>
                <button
                  className={`mode-card ${config.mode === 'practice' ? 'mode-card--selected' : ''}`}
                  onClick={() => setConfig((p) => ({ ...p, mode: 'practice' as QuizMode }))}
                  aria-pressed={config.mode === 'practice'}
                >
                  <div className="mode-card__title">Latihan di kelas</div>
                  <div className="mode-card__desc">
                    Jawaban dapat ditampilkan setelah setiap soal untuk diskusi.
                  </div>
                </button>
              </div>
            </div>

            {/* Tampilan: dua baris, sama bentuknya dengan pilihan Mode karena keduanya
                keputusan karakter tampilan, bukan setelan teknis yang perlu dibuka dulu. */}
            <div className="mode-section">
              <div className="section-label">Tampilan</div>
              <div className="mode-cards">
                <button
                  className={`mode-card ${theme === 'light' ? 'mode-card--selected' : ''}`}
                  onClick={() => setTheme('light')}
                  aria-pressed={theme === 'light'}
                >
                  <div className="mode-card__title">Terang</div>
                  <div className="mode-card__desc">
                    Kertas putih dan tinta hitam, untuk ruangan yang terang.
                  </div>
                </button>
                <button
                  className={`mode-card ${theme === 'dark' ? 'mode-card--selected' : ''}`}
                  onClick={() => setTheme('dark')}
                  aria-pressed={theme === 'dark'}
                >
                  <div className="mode-card__title">Gelap</div>
                  <div className="mode-card__desc">
                    Latar gelap dengan tinta terang, mengurangi silau di ruangan remang.
                  </div>
                </button>
              </div>
            </div>

            {/* Timer: satu durasi per tipe soal */}
            <div className="timer-section">
              <div className="section-label">Waktu per soal</div>
              <div className="timer-groups">
                {hasMultipleChoice && (
                  <TimerSetting
                    label="Pilihan Ganda"
                    value={config.timerDuration}
                    presets={MC_TIMER_PRESETS}
                    onChange={(value) => setConfig((p) => ({ ...p, timerDuration: value }))}
                  />
                )}
                {hasShortAnswer && (
                  <TimerSetting
                    label="Isian Singkat"
                    hint="Jawaban diucapkan, bukan diketik"
                    value={config.shortAnswerTimerDuration}
                    presets={SA_TIMER_PRESETS}
                    onChange={(value) => setConfig((p) => ({ ...p, shortAnswerTimerDuration: value }))}
                  />
                )}
              </div>
            </div>

            {/* Advanced Settings */}
            <div className="advanced-section">
              <button
                className="advanced-toggle"
                onClick={() => setShowAdvanced((open) => !open)}
                aria-expanded={showAdvanced}
                aria-controls="advanced-settings-panel"
              >
                <span>Pengaturan lanjutan</span>
                <span className={`advanced-toggle__arrow ${showAdvanced ? 'advanced-toggle__arrow--open' : ''}`}>
                  <IconChevronDown size={18} />
                </span>
              </button>
              <div className="advanced-content" id="advanced-settings-panel" hidden={!showAdvanced}>
                {/* Shuffle */}
                <div className="toggle-row">
                  <div>
                    <div className="toggle-row__label">Acak urutan soal</div>
                    <div className="toggle-row__desc">Berlaku saat kuis dimulai, tidak pada pratinjau atau lembar cetak</div>
                  </div>
                  <label className="toggle-switch">
                    <input
                      type="checkbox"
                      aria-label="Acak urutan soal"
                      checked={config.shuffleQuestions}
                      onChange={(e) => setConfig((p) => ({ ...p, shuffleQuestions: e.target.checked }))}
                    />
                    <span className="toggle-switch__track"></span>
                    <span className="toggle-switch__thumb"></span>
                  </label>
                </div>

                <div className="toggle-row">
                  <div>
                    <div className="toggle-row__label">Acak pilihan jawaban</div>
                    <div className="toggle-row__desc">Urutan pilihan A sampai D tidak tetap</div>
                  </div>
                  <label className="toggle-switch">
                    <input
                      type="checkbox"
                      aria-label="Acak pilihan jawaban"
                      checked={config.shuffleAnswers}
                      onChange={(e) => setConfig((p) => ({ ...p, shuffleAnswers: e.target.checked }))}
                    />
                    <span className="toggle-switch__track"></span>
                    <span className="toggle-switch__thumb"></span>
                  </label>
                </div>

                <hr className="toggle-divider" />

                {/* Sound */}
                <div className="toggle-row">
                  <div>
                    <div className="toggle-row__label">Bunyi</div>
                  </div>
                  <label className="toggle-switch">
                    <input
                      type="checkbox"
                      aria-label="Bunyi"
                      checked={config.soundEnabled}
                      onChange={(e) => setConfig((p) => ({ ...p, soundEnabled: e.target.checked }))}
                    />
                    <span className="toggle-switch__track"></span>
                    <span className="toggle-switch__thumb"></span>
                  </label>
                </div>

                {config.soundEnabled && (
                  <div className="sound-settings">
                    <div>
                      <div className="toggle-row__label" style={{ marginBottom: '6px' }}>Volume</div>
                      <input
                        type="range"
                        className="volume-slider"
                        min={0}
                        max={1}
                        step={0.1}
                        value={config.volume}
                        onChange={(e) => setConfig((p) => ({ ...p, volume: parseFloat(e.target.value) }))}
                        aria-label="Volume"
                      />
                    </div>
                    <label className="sound-checkbox-row">
                      <input
                        type="checkbox"
                        className="sound-checkbox"
                        checked={config.soundTransitions}
                        onChange={(e) => setConfig((p) => ({ ...p, soundTransitions: e.target.checked }))}
                      />
                      <span className="sound-checkbox-label">Pergantian soal</span>
                    </label>
                    <label className="sound-checkbox-row">
                      <input
                        type="checkbox"
                        className="sound-checkbox"
                        checked={config.soundWarning}
                        onChange={(e) => setConfig((p) => ({ ...p, soundWarning: e.target.checked }))}
                      />
                      <span className="sound-checkbox-label">Peringatan waktu</span>
                    </label>
                    <label className="sound-checkbox-row">
                      <input
                        type="checkbox"
                        className="sound-checkbox"
                        checked={config.soundTimeUp}
                        onChange={(e) => setConfig((p) => ({ ...p, soundTimeUp: e.target.checked }))}
                      />
                      <span className="sound-checkbox-label">Waktu habis</span>
                    </label>
                    <label className="sound-checkbox-row">
                      <input
                        type="checkbox"
                        className="sound-checkbox"
                        checked={config.soundComplete}
                        onChange={(e) => setConfig((p) => ({ ...p, soundComplete: e.target.checked }))}
                      />
                      <span className="sound-checkbox-label">Kuis selesai</span>
                    </label>
                  </div>
                )}

                <hr className="toggle-divider" />

                {/* Gerak: pilihan perangkat, jadi ia punya slotnya sendiri dan tidak ikut
                    tersimpan bersama sesi kuis. */}
                <div className="toggle-row">
                  <div>
                    <div className="toggle-row__label">Gerak tenang</div>
                    <div className="toggle-row__desc">
                      Mematikan animasi masuk dan denyut timer, untuk mata yang peka gerak
                    </div>
                  </div>
                  <label className="toggle-switch">
                    <input
                      type="checkbox"
                      aria-label="Gerak tenang"
                      checked={motion === 'calm'}
                      onChange={(e) => setMotion(e.target.checked ? 'calm' : 'full')}
                    />
                    <span className="toggle-switch__track"></span>
                    <span className="toggle-switch__thumb"></span>
                  </label>
                </div>
              </div>
            </div>

            {/* Preview Soal & Jawaban */}
            <div className="preview-section">
              <button className="btn btn--outlined btn--large preview-open-btn" onClick={openPreview}>
                <IconEye size={18} /> Lihat soal dan jawaban
              </button>
              <button className="btn btn--outlined btn--large preview-open-btn" onClick={printAnswerKey}>
                <IconPrint size={18} /> Cetak kunci jawaban
              </button>
              <div className="preview-section__hint">
                Cek {quiz.questions.length} soal beserta jawabannya sebelum tampil di kelas. Lembar
                cetak untuk penilaian di atas kertas.
              </div>
            </div>

            {/* Start Button */}
            <div className="start-section">
              <button className="start-btn" onClick={startQuiz}>
                <IconPlay size={20} /> Mulai kuis
              </button>
            </div>
        </div>
        </main>

        {answerKeySheet}

        {/* Panel gambar hanya ada di layar Siap: guru memutuskan di sini, bukan saat presentasi
            sudah berjalan di depan kelas. */}
        {showMediaPanel && (
          <MediaPanel
            questions={quiz.originalQuestions}
            failures={imageFailures}
            notes={imageResizes}
            note={mediaNote}
            busy={mediaBusy}
            onPick={pickImageFile}
            onRemove={removeImage}
            onClose={closeMediaPanel}
          />
        )}

        <input
          ref={mediaInputRef}
          type="file"
          accept="image/*"
          style={{ display: 'none' }}
          onChange={handleMediaFileInput}
        />

        {showPreview && (
          <QuizPreview
            title={quiz.title}
            questions={previewQuestions}
            index={previewIndex}
            direction={previewDir}
            revealed={previewReveal}
            shuffleActive={config.shuffleQuestions}
            onPrev={() => previewGo(-1)}
            onNext={() => previewGo(1)}
            onToggleReveal={() => setPreviewReveal((prev) => !prev)}
            onClose={closePreview}
          />
        )}
      </div>
    );
  }

  // ===== RENDER: PRESENTATION MODE =====
  if (screen === 'presentation' && quiz) {
    /* Satu syarat untuk semua bentuk reveal: tombol mata di bar kontrol dan reveal otomatis saat
       waktu habis dua-duanya menyalakan `showCorrectAnswer`, jadi keduanya tampil sama.
       Sebelum 2026-09-29 jalur pilihan ganda hanya membaca `presState === 'answer-reveal'`,
       yang cuma dinyalakan jalur otomatis: tombol mata di mode latihan adalah tombol mati untuk
       soal pilihan ganda (barisnya tidak pernah naik ke tengah), padahal README
       menjanjikannya dan soal isian singkat sudah bekerja. Syaratnya kini disamakan dengan
       jalur isian singkat, dan latar blur memakai syarat yang sama supaya latar itu tidak
       pernah muncul tanpa jawaban di atasnya. */
    const isAnswerRevealed = showCorrectAnswer && currentQuestion !== null;
    const currentFigures = imagesOf(currentQuestion);
    const hasFigure = currentFigures.some((image) => image.src !== '');

    return (
      <>
        <div className="presentation" ref={presContainerRef}>
          {/* Header */}
          <div className="pres-header">
            <div className="pres-title">{quiz.title}</div>
            <div className="pres-counter counter-tick" key={`counter-${currentQ}`}>
              {String(currentQ + 1).padStart(2, '0')} / {String(totalQuestions).padStart(2, '0')}
            </div>
          </div>

          {/* Countdown */}
          {presState === 'countdown' && (
            <div className="overlay countdown-overlay">
              <div className="countdown-overlay__number" key={countdownValue}>
                {countdownValue > 0 ? countdownValue : 'Mulai'}
              </div>
            </div>
          )}

          {/* Kegagalan peramban yang dulu senyap. Teks kecil, bukan dialog: ini keterangan yang
              bisa diabaikan, bukan sesuatu yang harus dibereskan sebelum mulai. */}
          {presentationNotice && (
            <div className="pres-notice" role="status">{presentationNotice}</div>
          )}

          {/* Timer */}
          <div className="timer-area">
            <div
              className={`timer-display ${
                remainingTime <= 5 ? 'timer-display--critical' :
                remainingTime <= 10 ? 'timer-display--warning' : ''
              }`}
            >
              {String(Math.floor(remainingTime / 60)).padStart(2, '0')}:{String(remainingTime % 60).padStart(2, '0')}
            </div>
            {/* Pengumuman pembaca layar hanya pada detik yang perlu dihitung. Sebelumnya timer
                ini ber-aria-live dan bersuara setiap tick 250 ms, yang menutupi guru. */}
            <span className="visually-hidden" role="status" aria-live="polite">
              {shouldAnnounceTime ? `${remainingTime} detik tersisa` : ''}
            </span>
            {/* --seg-count gives the rail one notch per second: a 60 second question draws 60
                segments, so the class can count remaining seconds off the screen. */}
            <div
              className="timer-progress"
              style={{ '--seg-count': Math.max(1, currentDuration) } as CSSProperties}
            >
              <div
                className={`timer-progress__bar ${
                  remainingTime <= 5 ? 'timer-progress__bar--critical' :
                  remainingTime <= 10 ? 'timer-progress__bar--warning' : ''
                }`}
                style={{ transform: `scaleX(${timeProgress / 100})` }}
              />
            </div>
          </div>

          {/* Question */}
          {(presState === 'question-active' || presState === 'time-warning' || presState === 'time-up' || presState === 'answer-reveal' || presState === 'transitioning' || showCorrectAnswer) && currentQuestion && (
            <div
              className={`question-area${hasFigure ? ' question-area--figure' : ''}${presState === 'transitioning' || presState === 'time-up' ? ' question-area--leaving' : ''}`}
              data-num={`${currentQ + 1}.`}
            >
              <QuestionText
                key={`q-${currentQ}`}
                className="question-text question-enter"
                text={currentQuestion.text}
              />
              <QuestionFigure
                key={`figure-${currentQ}`}
                images={currentFigures}
                questionNumber={currentQ + 1}
                onZoom={setZoomedImage}
              />
              {currentQuestion.type === 'multiple-choice' ? (
                <div className={`answer-grid question-area-enter ${isAnswerRevealed ? 'answer-grid--reveal' : ''}`} key={`a-${currentQ}`}>
                  {currentQuestion.options.map((opt, i) => {
                    const letter = String.fromCharCode(65 + i);
                    const isCorrect = i === currentQuestion.correctAnswer;
                    return (
                      <div
                        key={i}
                        className={`answer-card ${isAnswerRevealed && isCorrect ? 'answer-card--center' : ''} ${isAnswerRevealed && !isCorrect ? 'answer-card--fade-out' : ''}`}
                      >
                        <div className="answer-card__letter">{letter}</div>
                        <AnswerOptionText text={opt} />
                      </div>
                    );
                  })}
                </div>
              ) : (
                <div className={`short-answer-card question-area-enter-sa ${isAnswerRevealed ? 'short-answer-card--reveal' : ''}`} key={`a-${currentQ}`}>
                  {isAnswerRevealed ? (
                    <div className="short-answer-card__answer" key={`sa-${currentQ}`}>
                      {currentQuestion.acceptedAnswers.join(' / ')}
                    </div>
                  ) : (
                    <div className="short-answer-card__placeholder">
                      <span>Jawaban</span>
                      <span className="short-answer-card__hint" aria-hidden="true" />
                    </div>
                  )}
                </div>
              )}
            </div>
          )}

          {/* Latar jawaban. Satu-satunya elemen ber-blur di aplikasi, dan alasannya ada di
              DESIGN.md: kelas sedang membaca satu jawaban, bukan sepuluh baris soal sekaligus.
              Letaknya di luar .question-area supaya ia tidak ikut terpotong `overflow: hidden`,
              dan z-index-nya di bawah kartu jawaban (1050) serta bar kontrol guru (1050), jadi
              guru masih bisa menekan tombol mata untuk menutup jawabannya lagi. */}
          {isAnswerRevealed && <div className="reveal-backdrop" aria-hidden="true" />}

          {/* Progress bar */}
          <div className="pres-progress">
            <div className="pres-progress__bar" style={{ transform: `scaleX(${progress / 100})` }} />
          </div>

          {presState === 'time-up' && <TimeUpOverlay />}

          {presState === 'transitioning' && (
            <TransitionOverlay nextNumber={Math.min(currentQ + 2, totalQuestions)} total={totalQuestions} />
          )}

          {isPaused && (presState === 'question-active' || presState === 'time-warning') && (
            <PauseOverlay onResume={togglePause} />
          )}

          <TeacherControls
          isPaused={isPaused}
          canGoBack={currentQ > 0}
          mode={config.mode}
          showCorrectAnswer={showCorrectAnswer}
          soundEnabled={config.soundEnabled}
          isFullscreen={isFullscreen}
          answerKeyOpenerRef={answerKeyOpenerRef}
          exitDialogOpenerRef={exitDialogOpenerRef}
          onTogglePause={togglePause}
          onPrev={goToPrevQuestion}
          onNext={skipToNext}
          onToggleAnswer={() => setShowCorrectAnswer(!showCorrectAnswer)}
          onOpenAnswerKey={() => setShowAnswerKey(true)}
          onToggleMute={toggleMute}
          onToggleFullscreen={toggleFullscreen}
          onOpenShortcuts={() => setShowShortcuts(true)}
          onExit={openExitDialog}
        />
        </div>



        {answerKeySheet}

        {zoomedImage && (
          <ZoomOverlay
            image={zoomedImage}
            questionNumber={currentQ + 1}
            closeRef={zoomCloseRef}
            onClose={() => setZoomedImage(null)}
          />
        )}

        {showShortcuts && <ShortcutsDialog onClose={() => setShowShortcuts(false)} />}

        {showExitDialog && (
          <ExitDialog
            cancelRef={exitDialogCancelRef}
            onCancel={closeExitDialog}
            onExit={exitPresentation}
          />
        )}

        {showAnswerKey && (
          <AnswerKeyPanel
            questions={quiz.originalQuestions}
            closeRef={answerKeyCloseRef}
            onClose={closeAnswerKey}
            onPrint={printAnswerKey}
            onJump={jumpToQuestion}
          />
        )}

        {presState === 'quiz-complete' && (
          <CompletionScreen
            mode={config.mode}
            totalQuestions={totalQuestions}
            onRestart={restartQuiz}
            onExit={exitPresentation}
          />
        )}
      </>
    );
  }

  // Fallback
  return null;
}

export default App;
