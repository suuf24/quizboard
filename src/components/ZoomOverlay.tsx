import type { RefObject } from 'react';
import type { QuestionImage } from '../types';

interface ZoomOverlayProps {
  image: QuestionImage;
  questionNumber: number;
  closeRef: RefObject<HTMLButtonElement | null>;
  onClose: () => void;
}

/**
 * Gambar soal sebesar layar. Satu-satunya tempat gambar boleh diperbesar melewati ukuran aslinya,
 * karena aksinya sengaja dan sebentar: guru sedang menunjukkan satu detail ke kelas.
 */
export function ZoomOverlay({ image, questionNumber, closeRef, onClose }: ZoomOverlayProps) {
  return (
    <div
      className="zoom-overlay"
      role="dialog"
      aria-modal="true"
      aria-label="Gambar soal diperbesar"
      onClick={onClose}
    >
      <img className="zoom-overlay__image" src={image.src} alt={image.alt} draggable={false} />
      <div className="zoom-overlay__hint">Soal {questionNumber} · klik atau Esc untuk menutup</div>
      <button
        ref={closeRef}
        type="button"
        className="btn btn--outlined zoom-overlay__close"
        onClick={(event) => {
          event.stopPropagation();
          onClose();
        }}
      >
        Tutup
      </button>
    </div>
  );
}
