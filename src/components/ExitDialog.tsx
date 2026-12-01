import type { RefObject } from 'react';

interface ExitDialogProps {
  cancelRef: RefObject<HTMLButtonElement | null>;
  onCancel: () => void;
  onExit: () => void;
}

export function ExitDialog({ cancelRef, onCancel, onExit }: ExitDialogProps) {
  return (
    <>
      <div className="backdrop" onClick={onCancel} />
      <div className="dialog" role="dialog" aria-modal="true" aria-labelledby="exit-dialog-title">
        <div className="dialog__title" id="exit-dialog-title">Keluar dari presentasi?</div>
        <div className="dialog__body">
          Kuis akan berhenti dan kembali ke layar persiapan.
        </div>
        <div className="dialog__actions">
          <button ref={cancelRef} className="btn btn--text" onClick={onCancel}>
            Batal
          </button>
          <button className="btn btn--primary" onClick={onExit}>
            Keluar
          </button>
        </div>
      </div>
    </>
  );
}
