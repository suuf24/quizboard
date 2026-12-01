import type { Question, ParseResult, QuestionImage } from './types.js';
import { MAX_IMAGES_PER_QUESTION, classifySource } from './images.js';

/**
 * Template format (mixed quiz with multiple-choice & short-answer):
 *
 * Title: IPA - Campuran Soal
 *
 * # Lines starting with # are comments and are ignored
 *
 * 1. Organ tubuh yang berfungsi memompa darah adalah...
 * A. Jantung
 * B. Paru-paru
 * C. Lambung
 * D. Ginjal
 * Answer: A
 *
 * 2. Lambang kimia air adalah...
 * Answer: H2O
 *
 * 3. Satuan turunan SI untuk gaya adalah...
 * Answer: Newton | N
 *
 * 4. Perhatikan diagram berikut. Bagian yang ditunjuk anak panah disebut...
 * Image: alveolus.png | Diagram alveolus di dalam paru-paru
 * A. Bronkus
 * B. Alveolus
 * C. Trakea
 * D. Diafragma
 * Answer: B
 *
 * 5. Perhatikan pernyataan berikut.
 * Air mendidih pada suhu 100 derajat Celsius.
 * A. 50
 * B. 80
 * C. 100
 * D. 120
 * Answer: C
 *
 * Rules:
 * - A question may run over more than one line. Every line between the numbered line and the
 *   first option line / "Answer:" line / next numbered line belongs to the same question, and the
 *   line breaks are kept: the question text is stored with "\n" between lines. A continuation
 *   line must not start with "Answer:" or "Image:" (those are read as their own thing), and a line
 *   that starts with a letter A-D followed by "." or ")" is read as an option, so a continuation
 *   should not begin that way.
 * - A question is multiple-choice when it has four option lines. The marker may be "A.", "A)" or
 *   "(A)"; the letter case does not matter, and the options are read in letter order, not in the
 *   order they happen to be written. The answer must then be "Answer: <letter A-D>".
 * - Option text may also wrap: a line under an option that is not a new marker, "Answer:", or
 *   "Image:" continues that option, joined with a space. Wrapping never shortens an option to its
 *   first line.
 * - A question is short-answer when it has no option lines and "Answer: <text>". Multiple accepted
 *   answers are separated by "|". Answers are trimmed; comparison is case-insensitive.
 * - A question carrying option lines but an answer that is not a letter A-D is reported as an
 *   error, not quietly read as short-answer. The same goes for a missing fourth option.
 * - A question may carry images: one or more "Image: <source>" lines ("Gambar:" also works)
 *   anywhere in its block. <source> is an http(s) URL, or the file name of a local image that the
 *   teacher picks together with the .txt file. Text after the first "|" becomes the description
 *   (alt text). At most 3 images per question.
 * - A local file that is not picked yet is not an error: the quiz still opens, and the setup
 *   screen lists which images are still missing and attaches them one by one.
 * - Comment lines start with "#" and are ignored entirely.
 * - Question numbers may have gaps; unknown lines between questions are skipped.
 */

/** Trim + lowercase, used for accepted-answer comparison. */
export function normalizeAnswer(s: string): string {
  return s.trim().toLowerCase();
}

const QUESTION_RE = /^(\d+)[.)]\s*(.*)$/;
/** "A. teks", "A) teks", "(A) teks". Huruf besar-kecil sama saja. */
const OPTION_RE = /^\(?([A-Da-d])[.)]\s*(.+)$/;
const ANSWER_RE = /^answer\s*:\s*(.*)$/i;
const ANSWER_LETTER_RE = /^([A-Da-d])$/;
const IMAGE_RE = /^(?:image|gambar)\s*:\s*(.+)$/i;
const COMMENT_RE = /^#/;
const TITLE_RE = /^title\s*:\s*/i;

const OPTION_LETTERS = ['A', 'B', 'C', 'D'] as const;

/** Satu soal yang sudah dipisahkan dari soal lain, sebelum dibaca isinya. */
interface QuestionBlock {
  number: string;
  /** Teks yang menempel di baris nomor, sesudah "1. ". */
  head: string;
  /** Semua baris sesudahnya sampai baris nomor berikutnya. */
  body: string[];
}

/** `Omit` biasa menciutkan union menjadi irisan properti; yang ini menjaga bentuk tiap jenis soal. */
type ParsedQuestion = Question extends infer T ? (T extends Question ? Omit<T, 'id'> : never) : never;

/**
 * "Image: alveolus.png | Diagram alveolus" jadi sumber + deskripsi. Mengembalikan pesan galat
 * (string) kalau barisnya tidak bisa dipakai, jadi pemanggilnya tidak perlu melempar apa pun.
 */
function readImageLine(line: string, questionNumber: string): QuestionImage | string {
  const match = line.match(IMAGE_RE);
  const raw = match ? match[1].trim() : '';
  const [source, ...description] = raw.split('|');
  const trimmedSource = source.trim();

  if (!trimmedSource) {
    return `Soal ${questionNumber}: baris Image: belum menulis nama berkas atau alamat gambarnya.`;
  }

  const origin = classifySource(trimmedSource);
  if (origin === 'invalid') {
    return `Soal ${questionNumber}: alamat gambar "${trimmedSource}" tidak bisa dibuka. Pakai alamat yang diawali http:// atau https://, atau tulis nama berkas gambarnya.`;
  }

  return {
    source: trimmedSource,
    origin,
    // Gambar online sudah lengkap alamatnya; gambar lokal baru punya isi setelah dipasang guru.
    src: origin === 'remote' ? trimmedSource : '',
    alt: description.join('|').trim(),
  };
}

function incompleteOptionsMessage(questionNumber: string): string {
  return `Soal ${questionNumber} (pilihan ganda) belum lengkap. Perlu 4 opsi (A sampai D) dan satu baris Answer: berisi huruf.`;
}

/**
 * Membaca satu blok soal: mengumpulkan gambar, memisahkan teks soal dari baris opsi, lalu
 * memutuskan pilihan ganda atau isian singkat. Baris lanjutan yang bukan penanda apa pun selalu
 * masuk ke bagian yang sedang dibaca, jadi tidak ada baris yang hilang diam-diam.
 */
function parseQuestionBlock(block: QuestionBlock): ParsedQuestion | string {
  const images: QuestionImage[] = [];
  let imageError: string | null = null;
  const lines: string[] = [];

  for (const line of block.body) {
    if (!IMAGE_RE.test(line)) {
      lines.push(line);
      continue;
    }
    if (imageError) continue;
    if (images.length >= MAX_IMAGES_PER_QUESTION) {
      imageError = `Soal ${block.number} memuat lebih dari ${MAX_IMAGES_PER_QUESTION} gambar. Satu soal cukup ${MAX_IMAGES_PER_QUESTION} gambar supaya tetap terbaca di proyektor.`;
      continue;
    }
    const parsed = readImageLine(line, block.number);
    if (typeof parsed === 'string') imageError = parsed;
    else images.push(parsed);
  }

  if (imageError) return imageError;

  const answerIndex = lines.findIndex((line) => ANSWER_RE.test(line));
  const firstOptionIndex = lines.findIndex((line) => OPTION_RE.test(line));
  const optionStart =
    firstOptionIndex >= 0 && (answerIndex < 0 || firstOptionIndex < answerIndex)
      ? firstOptionIndex
      : -1;

  const stemEnd = optionStart >= 0 ? optionStart : answerIndex >= 0 ? answerIndex : lines.length;
  const text = [block.head, ...lines.slice(0, stemEnd)]
    .map((line) => line.trim())
    .filter((line) => line.length > 0)
    .join('\n');

  if (text === '') {
    return `Soal ${block.number} belum punya teks soal. Tulis pertanyaannya sesudah "${block.number}." atau di baris berikutnya.`;
  }

  /** Baris opsi sampai baris Answer:, dengan teks opsi yang membungkus disambung lagi. */
  const optionLines = optionStart >= 0 ? lines.slice(optionStart, answerIndex >= 0 ? answerIndex : lines.length) : [];
  const optionText = new Map<string, string>();
  for (const line of optionLines) {
    const match = line.match(OPTION_RE);
    if (match) {
      const letter = match[1].toUpperCase();
      const existing = optionText.get(letter);
      optionText.set(letter, existing ? `${existing} ${match[2].trim()}` : match[2].trim());
      continue;
    }
    // Baris tanpa penanda di bawah sebuah opsi adalah sambungan opsi itu, bukan opsi baru.
    const previousLetter = [...optionText.keys()].pop();
    if (previousLetter) {
      optionText.set(previousLetter, `${optionText.get(previousLetter)} ${line}`.trim());
    }
  }

  const rawAnswer = answerIndex >= 0 ? (lines[answerIndex].match(ANSWER_RE)?.[1] ?? '').trim() : '';
  const answerLetter = rawAnswer.match(ANSWER_LETTER_RE)?.[1].toUpperCase() ?? null;

  if (optionText.size > 0) {
    if (optionText.size !== 4 || !optionLetterComplete(optionText)) {
      return incompleteOptionsMessage(block.number);
    }
    if (!answerLetter) {
      return `Soal ${block.number} (pilihan ganda) punya baris opsi, tetapi Answer: belum berisi satu huruf A sampai D.`;
    }

    const options = OPTION_LETTERS.map((letter) => optionText.get(letter) ?? '');
    if (options.some((option) => option === '')) {
      return incompleteOptionsMessage(block.number);
    }

    return {
      type: 'multiple-choice',
      text,
      options: options as [string, string, string, string],
      correctAnswer: OPTION_LETTERS.indexOf(answerLetter as (typeof OPTION_LETTERS)[number]),
      images: images.length > 0 ? images : undefined,
    };
  }

  const acceptedAnswers = rawAnswer
    .split('|')
    .map((s) => s.trim())
    .filter((s) => s.length > 0);

  if (acceptedAnswers.length === 0) {
    return `Soal ${block.number} (isian singkat) belum punya jawaban. Tulis setelah 'Answer:'.`;
  }

  return {
    type: 'short-answer',
    text,
    acceptedAnswers,
    images: images.length > 0 ? images : undefined,
  };
}

/** Keempat huruf A-D ada, masing-masing dengan teks. */
function optionLetterComplete(optionText: Map<string, string>): boolean {
  return OPTION_LETTERS.every((letter) => (optionText.get(letter) ?? '') !== '');
}

export function parseQuizTemplate(content: string): ParseResult {
  try {
    const lines = content
      .split(/\r?\n/)
      .map(l => l.trim())
      .filter(l => l.length > 0 && !COMMENT_RE.test(l));

    let title = 'Quiz';
    const titleLine = lines.find(l => TITLE_RE.test(l));
    if (titleLine) {
      title = titleLine.replace(TITLE_RE, '').trim();
    }

    // Satu soal = satu baris nomor + semua baris sesudahnya sampai baris nomor berikutnya.
    // Memisahkan blok dulu, baru membaca isinya, membuat urutan penanda di dalam soal tidak lagi
    // menentukan soal itu terbaca sebagai pilihan ganda atau isian singkat.
    const blocks: QuestionBlock[] = [];
    let current: QuestionBlock | null = null;
    for (const line of lines) {
      const questionMatch = line.match(QUESTION_RE);
      if (questionMatch) {
        current = { number: questionMatch[1], head: questionMatch[2].trim(), body: [] };
        blocks.push(current);
        continue;
      }
      if (current) current.body.push(line);
    }

    if (blocks.length === 0) {
      return {
        success: false,
        error:
          "Belum ada soal yang terbaca. Pastikan ada minimal satu soal, ditulis dengan nomor di depan seperti '1. Pertanyaan?'.",
      };
    }

    const questions: Question[] = [];
    for (const block of blocks) {
      const parsed = parseQuestionBlock(block);
      if (typeof parsed === 'string') {
        return { success: false, error: parsed, errorQuestion: parseInt(block.number, 10) };
      }
      questions.push({ ...parsed, id: questions.length + 1 });
    }

    return {
      success: true,
      quiz: {
        title,
        questions,
        originalQuestions: [...questions],
      },
    };
  } catch {
    return {
      success: false,
      error: "Berkas ini belum bisa dibaca sebagai soal. Periksa formatnya sebentar, lalu impor ulang.",
    };
  }
}

export function shuffleArray<T>(array: T[]): T[] {
  const shuffled = [...array];
  for (let i = shuffled.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
  }
  return shuffled;
}
