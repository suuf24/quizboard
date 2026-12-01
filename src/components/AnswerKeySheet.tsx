import type { Question } from '../types';

/**
 * Print-only sheet, rendered through a portal so no fixed, overflow-hidden ancestor can clip it.
 * It mirrors the on-screen answer key panel: original file order, full question text.
 */
export function AnswerKeySheet({ title, questions }: { title: string; questions: Question[] }) {
  const printedOn = new Date().toLocaleDateString('id-ID', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });

  return (
    <section className="print-sheet" aria-hidden="true">
      <header className="print-sheet__head">
        <div className="print-sheet__brand">QuizBoard</div>
        <h1 className="print-sheet__title">Kunci Jawaban</h1>
        <div className="print-sheet__meta">
          {title} · {questions.length} soal · dicetak {printedOn}
        </div>
        <p className="print-sheet__warning">Kunci jawaban. Jangan dibagikan ke siswa.</p>
      </header>

      <table className="print-sheet__table">
        <thead>
          <tr>
            <th className="print-sheet__cell--num">No</th>
            <th className="print-sheet__cell--type">Tipe</th>
            <th className="print-sheet__cell--answer">Jawaban</th>
            <th>Soal</th>
          </tr>
        </thead>
        <tbody>
          {questions.map((question, index) => (
            <tr key={`print-${index}`}>
              <td className="print-sheet__cell--num">{index + 1}</td>
              <td className="print-sheet__cell--type">
                {question.type === 'multiple-choice' ? 'PG' : 'Isian'}
              </td>
              <td className="print-sheet__cell--answer">
                {question.type === 'multiple-choice'
                  ? `${String.fromCharCode(65 + question.correctAnswer)}. ${question.options[question.correctAnswer]}`
                  : question.acceptedAnswers.join(' / ')}
              </td>
              <td>
                {question.text}
                {/* Gambar tanpa isi tetap dicetak sebagai satu baris keterangan: lembar kunci yang
                    diam-diam kehilangan gambarnya akan terbaca sebagai soal yang lain. */}
                {question.images?.map((image, imageIndex) =>
                  image.src !== '' ? (
                    <div className="print-sheet__figure" key={`print-image-${imageIndex}`}>
                      <img src={image.src} alt={image.alt} />
                    </div>
                  ) : (
                    <div
                      className="print-sheet__figure print-sheet__figure--missing"
                      key={`print-image-${imageIndex}`}
                    >
                      Gambar tidak tersedia: {image.source}
                    </div>
                  )
                )}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </section>
  );
}
