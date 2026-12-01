import { useEffect } from 'react';
import type { AppScreen, PresentationState, Question, QuestionImage } from '../types';
import { imagesOf } from '../images.js';

interface PresentationShortcutOptions {
  screen: AppScreen;
  presState: PresentationState;
  isPaused: boolean;
  currentQuestion: Question | null;
  zoomedImage: QuestionImage | null;
  setZoomedImage: (image: QuestionImage | null) => void;
  showExitDialog: boolean;
  openExitDialog: () => void;
  closeExitDialog: () => void;
  showAnswerKey: boolean;
  closeAnswerKey: () => void;
  showShortcuts: boolean;
  setShowShortcuts: (open: boolean) => void;
  toggleFullscreen: () => void;
  togglePause: () => void;
  skipToNext: () => void;
  goToPrevQuestion: () => void;
}

/**
 * Papan ketik layar presentasi. Escape selalu menutup satu lapisan teratas dan tidak pernah
 * membuka lapisan baru saat ada lapisan terbuka; pintasan kuis tidak aktif selama itu.
 */
export function usePresentationShortcuts(options: PresentationShortcutOptions) {
  const {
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
  } = options;

  useEffect(() => {
    const handleKey = (e: KeyboardEvent) => {
      if (screen !== 'presentation') return;

      const key = e.key.toLowerCase();

      if (zoomedImage) {
        if (key === 'escape') {
          e.preventDefault();
          setZoomedImage(null);
        }
        return;
      }

      if (showExitDialog) {
        if (key === 'escape') {
          e.preventDefault();
          closeExitDialog();
        }
        return;
      }

      // While the answer key is open it acts as a modal: other shortcuts stay out of the quiz.
      if (showAnswerKey) {
        if (key === 'escape') {
          e.preventDefault();
          closeAnswerKey();
        }
        return;
      }

      if (showShortcuts) {
        if (key === 'escape' || key === '?') {
          e.preventDefault();
          setShowShortcuts(false);
        }
        return;
      }

      switch (key) {
        case 'f':
          e.preventDefault();
          toggleFullscreen();
          break;
        case '?':
          e.preventDefault();
          setShowShortcuts(true);
          break;
        case 'g': {
          // Hanya gambar yang benar-benar ada yang bisa dibuka; tanpa itu tombolnya diam.
          const first = imagesOf(currentQuestion).find((image) => image.src !== '');
          if (first) {
            e.preventDefault();
            setZoomedImage(first);
          }
          break;
        }
        case 'escape':
          if (presState === 'question-active' || presState === 'time-warning' || isPaused) {
            openExitDialog();
          }
          break;
        case ' ':
        case 'p':
        case 'enter':
          e.preventDefault();
          if (presState === 'question-active' || presState === 'time-warning' || isPaused) {
            togglePause();
          }
          break;
        case 'n':
          if ((presState === 'question-active' || presState === 'time-warning') && !isPaused) {
            skipToNext();
          }
          break;
        case 'arrowleft':
          if ((presState === 'question-active' || presState === 'time-warning') && !isPaused) {
            goToPrevQuestion();
          }
          break;
        case 'arrowright':
          if ((presState === 'question-active' || presState === 'time-warning') && !isPaused) {
            skipToNext();
          }
          break;
      }
    };

    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [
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
  ]);
}

interface PreviewShortcutOptions {
  screen: AppScreen;
  showPreview: boolean;
  go: (delta: number) => void;
  close: () => void;
  toggleReveal: () => void;
}

/** Papan ketik panel pratinjau di layar Siap: panah mengganti soal, J membuka jawaban. */
export function usePreviewShortcuts({ screen, showPreview, go, close, toggleReveal }: PreviewShortcutOptions) {
  useEffect(() => {
    if (screen !== 'setup' || !showPreview) return;

    const handlePreviewKey = (e: KeyboardEvent) => {
      switch (e.key) {
        case 'ArrowRight':
        case 'ArrowDown':
          e.preventDefault();
          go(1);
          break;
        case 'ArrowLeft':
        case 'ArrowUp':
          e.preventDefault();
          go(-1);
          break;
        case 'Escape':
          e.preventDefault();
          close();
          break;
        default:
          if (e.key.toLowerCase() === 'j') {
            e.preventDefault();
            toggleReveal();
          }
      }
    };

    window.addEventListener('keydown', handlePreviewKey);
    return () => window.removeEventListener('keydown', handlePreviewKey);
  }, [screen, showPreview, go, close, toggleReveal]);
}
