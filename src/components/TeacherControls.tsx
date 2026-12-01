import type { RefObject } from 'react';
import { IconClose, IconCollapse, IconExpand, IconEye, IconKey, IconMute, IconNext, IconPause, IconPlay, IconSound } from '../icons';
import type { QuizMode } from '../types';

interface TeacherControlsProps {
  isPaused: boolean;
  canGoBack: boolean;
  mode: QuizMode;
  showCorrectAnswer: boolean;
  soundEnabled: boolean;
  isFullscreen: boolean;
  answerKeyOpenerRef: RefObject<HTMLButtonElement | null>;
  exitDialogOpenerRef: RefObject<HTMLButtonElement | null>;
  onTogglePause: () => void;
  onPrev: () => void;
  onNext: () => void;
  onToggleAnswer: () => void;
  onOpenAnswerKey: () => void;
  onToggleMute: () => void;
  onToggleFullscreen: () => void;
  onOpenShortcuts: () => void;
  onExit: () => void;
}

/**
 * Bar kontrol guru di bawah layar presentasi. Krom, bukan kertas: satu garis, tanpa isian warna,
 * dan setiap tombol 44 px supaya tetap bisa ditekan di ponsel.
 */
export function TeacherControls({
  isPaused,
  canGoBack,
  mode,
  showCorrectAnswer,
  soundEnabled,
  isFullscreen,
  answerKeyOpenerRef,
  exitDialogOpenerRef,
  onTogglePause,
  onPrev,
  onNext,
  onToggleAnswer,
  onOpenAnswerKey,
  onToggleMute,
  onToggleFullscreen,
  onOpenShortcuts,
  onExit,
}: TeacherControlsProps) {
  return (
    <div className="teacher-controls">
      <div className="teacher-controls__group">
        <button
          className="control-btn"
          onClick={onTogglePause}
          title={isPaused ? 'Lanjutkan (Spasi)' : 'Jeda (Spasi)'}
          aria-label={isPaused ? 'Lanjutkan' : 'Jeda'}
        >
          {isPaused ? <IconPlay /> : <IconPause />}
        </button>
        <button
          className="control-btn"
          onClick={onPrev}
          disabled={!canGoBack}
          title="Soal sebelumnya (←)"
          aria-label="Soal sebelumnya"
        >
          <span className="control-btn__chevron" aria-hidden="true">‹</span>
        </button>
        <button className="control-btn" onClick={onNext} title="Soal berikutnya (N)" aria-label="Soal berikutnya">
          <IconNext />
        </button>
        {mode === 'practice' && (
          <button
            className={`control-btn ${showCorrectAnswer ? 'control-btn--active' : ''}`}
            onClick={onToggleAnswer}
            title="Tampilkan atau sembunyikan jawaban"
            aria-label="Tampilkan atau sembunyikan jawaban"
          >
            <IconEye />
          </button>
        )}
      </div>
      <div className="teacher-controls__group">
        <button
          ref={answerKeyOpenerRef}
          className="control-btn"
          onClick={onOpenAnswerKey}
          title="Kunci jawaban"
          aria-label="Buka kunci jawaban"
        >
          <IconKey />
        </button>
        <span className="control-label">{mode === 'daily' ? 'Mode harian' : 'Mode latihan'}</span>
        <button
          className={`control-btn ${!soundEnabled ? 'control-btn--danger' : ''}`}
          onClick={onToggleMute}
          title={soundEnabled ? 'Bisukan bunyi' : 'Nyalakan bunyi'}
          aria-label={soundEnabled ? 'Bisukan bunyi' : 'Nyalakan bunyi'}
        >
          {soundEnabled ? <IconSound /> : <IconMute />}
        </button>
        <button className="control-btn" onClick={onToggleFullscreen} title="Layar penuh (F)" aria-label="Layar penuh">
          {isFullscreen ? <IconCollapse /> : <IconExpand />}
        </button>
        <button
          className="control-btn"
          onClick={onOpenShortcuts}
          title="Pintasan papan ketik (?)"
          aria-label="Daftar pintasan papan ketik"
        >
          <span className="control-btn__question" aria-hidden="true">?</span>
        </button>
        <button
          ref={exitDialogOpenerRef}
          className="control-btn control-btn--danger"
          onClick={onExit}
          title="Keluar dari presentasi"
          aria-label="Keluar dari presentasi"
        >
          <IconClose />
        </button>
      </div>
    </div>
  );
}
