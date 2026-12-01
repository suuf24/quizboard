import { useLayoutEffect, useRef, useState } from 'react';

/* ===== JUMLAH BARIS TEKS =====
   Satu aturan di layar presentasi dibaca dari hasil di layar, bukan dari jumlah kata: opsi pilihan
   ganda yang membungkus jadi dua baris turun satu tingkat huruf. Menghitung kata tidak cukup,
   karena huruf besar, spasi, dan lebar kolom ikut menentukan, dan kolom pratinjau tidak selebar
   kolom presentasi.

   `shrinkClass` opsional dilepas sebentar saat mengukur, untuk teks yang ukuran hurufnya
   bergantung pada hasil pengukuran itu sendiri: tanpa itu, teks yang mengecil lalu muat satu baris
   akan membuat aturannya hidup-mati. */

function useTextLines(shrinkClass?: string) {
  const ref = useRef<HTMLDivElement | null>(null);
  const [lines, setLines] = useState(0);

  useLayoutEffect(() => {
    const element = ref.current;
    if (!element) return;
    let cancelled = false;

    const measure = () => {
      if (cancelled) return;
      const shrunk = shrinkClass ? element.classList.contains(shrinkClass) : false;
      if (shrinkClass) element.classList.remove(shrinkClass);
      const range = document.createRange();
      range.selectNodeContents(element);
      const count = range.getClientRects().length;
      if (shrinkClass && shrunk) element.classList.add(shrinkClass);
      setLines(count);
    };

    measure();
    // Lebar kolom berubah saat jendela diubah ukurannya, dan saat font bundel selesai dimuat.
    window.addEventListener('resize', measure);
    document.fonts?.ready.then(measure).catch(() => {});

    return () => {
      cancelled = true;
      window.removeEventListener('resize', measure);
    };
  }, [shrinkClass]);

  return { ref, lines };
}

/**
 * Satu baris pilihan ganda: teksnya sendiri yang menentukan apakah ia perlu turun satu tingkat.
 * Patokannya baris baru, bukan jumlah kata: opsi lima kata yang masih muat satu baris tetap sama
 * besar dengan teks soal, dan opsi tiga kata yang membungkus ikut mengecil.
 */
export function AnswerOptionText({ text }: { text: string }) {
  const { ref, lines } = useTextLines('answer-card__text--long');
  return (
    <div ref={ref} className={`answer-card__text${lines > 1 ? ' answer-card__text--long' : ''}`}>
      {text}
    </div>
  );
}

/**
 * Teks soal. Baris baru dari template sudah ada di dalam teksnya dan ditampilkan `pre-line`; tidak
 * ada yang perlu diukur di sini. Susunan kolom untuk soal bergambar ditentukan oleh gambar yang
 * ada, bukan oleh panjang teksnya.
 */
export function QuestionText({ text, className }: { text: string; className?: string }) {
  return <div className={className}>{text}</div>;
}
