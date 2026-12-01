import { IconPause, IconPlay } from '../icons';

/** Layar "Waktu habis" pada mode harian; dibaca guru dan kelas sebelum soal berganti. */
export function TimeUpOverlay() {
  return (
    <div className="overlay timeup-overlay">
      <div className="timeup-overlay__text">Waktu habis</div>
    </div>
  );
}

export function TransitionOverlay({ nextNumber, total }: { nextNumber: number; total: number }) {
  return (
    <div className="overlay transition-overlay">
      <div className="transition-overlay__content">
        <div className="transition-overlay__label">Soal berikutnya</div>
        <div className="transition-overlay__number">
          {String(nextNumber).padStart(2, '0')} / {String(total).padStart(2, '0')}
        </div>
      </div>
    </div>
  );
}

export function PauseOverlay({ onResume }: { onResume: () => void }) {
  return (
    <div
      className="overlay pause-overlay"
      role="dialog"
      aria-modal="true"
      aria-labelledby="pause-title"
    >
      <div className="pause-overlay__icon" aria-hidden="true">
        <IconPause size={48} />
      </div>
      <div className="pause-overlay__text" id="pause-title">
        Dijeda
      </div>
      <div className="pause-overlay__sub">
        Tekan Spasi atau tombol di bawah untuk melanjutkan
      </div>
      <button className="btn btn--primary btn--large" onClick={onResume}>
        <IconPlay size={18} /> Lanjutkan
      </button>
    </div>
  );
}
