import { useState } from 'react';
import type { Question, QuestionImage } from '../types';
import { imagesOf } from '../images.js';
import { IconClose } from '../icons';

interface MediaPanelProps {
  questions: Question[];
  failures: string[];
  notes: string[];
  note: string | null;
  busy: boolean;
  onPick: (questionIndex: number, imageIndex: number) => void;
  onRemove: (questionIndex: number, imageIndex: number) => void;
  onClose: () => void;
}

/** Satu baris teks soal untuk daftar panel gambar: baris barunya diringkas jadi spasi. */
function questionSnippet(text: string, max = 70): string {
  const flat = text.replace(/\s+/g, ' ').trim();
  return flat.length > max ? `${flat.slice(0, max)}…` : flat;
}

function describeImageStatus(image: QuestionImage): string {
  if (image.origin === 'remote') return 'alamat online';
  return image.src !== '' ? 'berkas lokal, siap tampil' : 'belum dipasang';
}

/**
 * Daftar gambar kuis. Bentuknya sama dengan panel kunci jawaban (lembar samping dengan daftar
 * yang bisa digulir) karena tugasnya sama: satu daftar panjang yang dibaca sambil kuis masih di
 * layar Siap, tanpa menutupi seluruh layar.
 */
export function MediaPanel({ questions, failures, notes, note, busy, onPick, onRemove, onClose }: MediaPanelProps) {
  const rows = questions
    .map((question, index) => ({ question, index }))
    .filter((row) => imagesOf(row.question).length > 0);

  // Thumbnail yang gagal dimuat jatuh ke kotak kosong yang sama dengan gambar yang belum
  // dipasang, jadi tidak ada ikon gambar rusak di daftar ini.
  const [failedThumbs, setFailedThumbs] = useState<string[]>([]);

  return (
    <>
      <div className="backdrop" onClick={onClose} />
      <div className="answer-key-panel media-panel" role="dialog" aria-modal="true" aria-labelledby="media-panel-title">
        <div className="answer-key-header">
          <div className="answer-key-header__title" id="media-panel-title">
            Gambar soal
          </div>
          <div className="answer-key-header__actions">
            <button className="btn btn--icon-only" onClick={onClose} aria-label="Tutup daftar gambar">
              <IconClose />
            </button>
          </div>
        </div>

        <div className="answer-key-list">
          <p className="media-panel__hint">
            Nama berkas di baris Image: dicocokkan dengan berkas yang dipilih saat impor. Gambar yang
            belum ada bisa dipasang di sini, dan pilihan itu ikut tersimpan di sesi terakhir.
          </p>

          {rows.length === 0 ? (
            <p className="media-panel__hint">Belum ada soal yang memuat gambar di kuis ini.</p>
          ) : (
            rows.map(({ question, index }) => (
              <div className="media-item" key={index}>
                <div className="media-item__num">{String(index + 1).padStart(2, '0')}</div>
                <div className="media-item__body">
                  <div className="media-item__question">{questionSnippet(question.text)}</div>
                  {imagesOf(question).map((image, imageIndex) => {
                    const thumbKey = `${index}-${imageIndex}`;
                    const thumbVisible = image.src !== '' && !failedThumbs.includes(thumbKey);

                    return (
                      <div className="media-item__row" key={`${image.source}-${imageIndex}`}>
                        {thumbVisible ? (
                          <img
                            className="media-item__thumb"
                            src={image.src}
                            alt=""
                            onError={() =>
                              setFailedThumbs((prev) => (prev.includes(thumbKey) ? prev : [...prev, thumbKey]))
                            }
                          />
                        ) : (
                          <div className="media-item__thumb media-item__thumb--empty" aria-hidden="true" />
                        )}
                        <div className="media-item__meta">
                          <div className="media-item__source">{image.source}</div>
                          <div className="media-item__status">{describeImageStatus(image)}</div>
                        </div>
                        {image.origin === 'local' && (
                          <div className="media-item__actions">
                            <button
                              className="btn btn--outlined btn--small"
                              onClick={() => onPick(index, imageIndex)}
                              disabled={busy}
                            >
                              {image.src !== '' ? 'Ganti' : 'Pilih berkas'}
                            </button>
                            {image.src !== '' && (
                              <button
                                className="btn btn--text btn--small"
                                onClick={() => onRemove(index, imageIndex)}
                              >
                                Lepas
                              </button>
                            )}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            ))
          )}

          {note && <p className="media-panel__note">{note}</p>}

          {notes.length > 0 && (
            <ul className="media-panel__notes">
              {notes.map((item) => (
                <li key={item}>{item}</li>
              ))}
            </ul>
          )}

          {failures.length > 0 && (
            <ul className="media-panel__failures">
              {failures.map((item) => (
                <li key={item}>{item}</li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </>
  );
}
