import { useState } from 'react';
import type { QuestionImage } from '../types';

interface QuestionFigureProps {
  images: QuestionImage[];
  questionNumber: number;
  /** Kalau ada, gambar bisa diklik supaya dibuka besar. Presentasi memakainya, pratinjau tidak. */
  onZoom?: (image: QuestionImage) => void;
}

/**
 * Panggung gambar soal. Tingginya bukan angka tetap: ia mengisi sisa ruang antara teks soal dan
 * baris opsi, jadi potret tinggi tidak mendorong opsi keluar layar dan gambar kecil tetap terbaca
 * dari baris belakang. Alasan lengkapnya ada di komentar `.question-figure` di App.css.
 *
 * Gambar yang belum dipasang atau gagal dimuat diganti papan keterangan, bukan ikon gambar rusak:
 * di depan kelas, satu kotak kosong tanpa penjelasan adalah teka-teki, sedangkan tulisan yang
 * menyebut nama berkasnya memberi tahu guru apa yang harus dilakukan.
 */
export function QuestionFigure({ images, questionNumber, onZoom }: QuestionFigureProps) {
  // Nomor gambar yang gagal dimuat. Komponen ini dipasang dengan key per soal, jadi daftarnya
  // selalu mulai kosong saat soal berganti.
  const [failed, setFailed] = useState<number[]>([]);

  if (images.length === 0) return null;

  const markFailed = (index: number) => {
    setFailed((prev) => (prev.includes(index) ? prev : [...prev, index]));
  };

  return (
    <div className={`question-figure${images.length > 1 ? ' question-figure--multi' : ''}`}>
      {images.map((image, index) => (
        <div className="question-figure__frame" key={`${image.source}-${index}`}>
          {image.src && !failed.includes(index) ? (
            onZoom ? (
              <button
                type="button"
                className="question-figure__zoom"
                onClick={() => onZoom(image)}
                // Spasi dan Enter juga pintasan jeda; klik pada gambar tidak boleh ikut menjeda.
                onKeyDown={(event) => {
                  if (event.key === ' ' || event.key === 'Enter') event.stopPropagation();
                }}
                title="Perbesar gambar (G)"
                aria-label={`Perbesar gambar soal ${questionNumber}`}
              >
                <img src={image.src} alt={image.alt} draggable={false} onError={() => markFailed(index)} />
              </button>
            ) : (
              <img
                className="question-figure__image"
                src={image.src}
                alt={image.alt}
                draggable={false}
                onError={() => markFailed(index)}
              />
            )
          ) : (
            <div className="question-figure__fallback">
              <div className="question-figure__fallback-title">
                {image.src ? 'Gambar tidak bisa dimuat' : 'Gambar belum dipasang'}
              </div>
              <div className="question-figure__fallback-source">{image.source}</div>
            </div>
          )}
        </div>
      ))}
    </div>
  );
}
