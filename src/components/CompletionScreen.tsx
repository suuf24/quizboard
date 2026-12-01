import { IconClose } from '../icons';
import type { QuizMode } from '../types';

/* Satu karakter, dan hanya di layar selesai. Sebelumnya ada 21 GIF yang berjalan melintasi
   layar soal setiap 17 detik, dengan gerak 14 detik yang menyimpang dari dial MOTION 2 dan
   isi yang sebagian besar karakter milik pihak lain. */
const COMPLETION_MASCOT = '/mascot.gif';

interface CompletionScreenProps {
  mode: QuizMode;
  totalQuestions: number;
  onRestart: () => void;
  onExit: () => void;
}

export function CompletionScreen({ mode, totalQuestions, onRestart, onExit }: CompletionScreenProps) {
  return (
    <div className="completion-screen">
      <img src={COMPLETION_MASCOT} alt="" className="completion-mascot" draggable={false} />
      {mode === 'daily' ? (
        <>
          <h1 className="completion-title">Penilaian selesai</h1>
          <p className="completion-subtitle">
            {totalQuestions} soal sudah ditampilkan.
            <br />
            Lanjutkan ke pemeriksaan lembar jawaban.
          </p>
        </>
      ) : (
        <>
          <h1 className="completion-title">Kuis selesai</h1>
          <p className="completion-subtitle">
            {totalQuestions} soal sudah dibahas bersama kelas.
          </p>
        </>
      )}
      <div className="completion-actions">
        {mode === 'practice' && (
          <button className="btn btn--primary btn--large" onClick={onRestart}>
            Ulangi dari awal
          </button>
        )}
        <button className="btn btn--secondary btn--large" onClick={onExit}>
          <IconClose size={18} /> Keluar
        </button>
      </div>
    </div>
  );
}
