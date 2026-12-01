import type { RefObject } from 'react';
import type { Question } from '../types';
import { imagesOf } from '../images.js';
import { IconClose, IconPrint } from '../icons';

interface AnswerKeyPanelProps {
  questions: Question[];
  closeRef: RefObject<HTMLButtonElement | null>;
  onClose: () => void;
  onPrint: () => void;
  onJump: (question: Question) => void;
}

/**
 * Panel kunci jawaban. Daftarnya memakai urutan asli berkas, dan setiap baris bisa diklik untuk
 * melompat ke soalnya di presentasi.
 */
export function AnswerKeyPanel({ questions, closeRef, onClose, onPrint, onJump }: AnswerKeyPanelProps) {
  return (
    <>
      <div className="backdrop" onClick={onClose} />
      <div className="answer-key-panel" role="dialog" aria-modal="true" aria-labelledby="answer-key-title">
        <div className="answer-key-header">
          <div className="answer-key-header__title" id="answer-key-title">Kunci jawaban</div>
          <div className="answer-key-header__actions">
            <button className="btn btn--outlined btn--small" onClick={onPrint}>
              <IconPrint size={16} /> Cetak
            </button>
            <button
              ref={closeRef}
              className="btn btn--icon-only"
              onClick={onClose}
              aria-label="Tutup kunci jawaban"
            >
              <IconClose />
            </button>
          </div>
        </div>
        <div className="answer-key-list">
          {questions.map((q, i) => (
            <div
              key={i}
              className="answer-key-item answer-key-item--jump"
              role="button"
              tabIndex={0}
              title={`Lompat ke soal ${i + 1}`}
              onClick={() => onJump(q)}
              onKeyDown={(event) => {
                if (event.key === 'Enter' || event.key === ' ') {
                  event.preventDefault();
                  onJump(q);
                }
              }}
            >
              <div className="answer-key-item__num">{String(i + 1).padStart(2, '0')}</div>
              <div className={`answer-key-item__letter${q.type === 'short-answer' ? ' answer-key-item__letter--text' : ''}`}>
                {q.type === 'multiple-choice'
                  ? String.fromCharCode(65 + q.correctAnswer)
                  : q.acceptedAnswers.join(' / ')}
              </div>
              {/* Satu thumbnail per soal bergambar, hanya yang pertama: di daftar padat ini
                  guru cuma perlu mengenali soalnya. Kalau gambarnya gagal dimuat ia
                  menghilang, bukan berubah jadi ikon rusak di depan kelas. */}
              {imagesOf(q)[0]?.src ? (
                <img
                  className="answer-key-item__thumb"
                  src={imagesOf(q)[0].src}
                  alt=""
                  onError={(event) => {
                    event.currentTarget.style.visibility = 'hidden';
                  }}
                />
              ) : null}
              {/* Teks soal ditampilkan utuh. Potongan 60 karakter dulu memotong soal multi-baris
                  tepat di ujung baris pertama, jadi guru hanya melihat kalimat pembukanya. Baris
                  barunya dipertahankan `pre-line` di App.css. */}
              <div className="answer-key-item__text">{q.text}</div>
            </div>
          ))}
        </div>
      </div>
    </>
  );
}
