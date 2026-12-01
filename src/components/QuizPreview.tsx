import type { Question } from '../types';
import { imagesOf } from '../images.js';
import { IconClose } from '../icons';
import { QuestionFigure } from './QuestionFigure';
import { AnswerOptionText } from './question-text';

interface QuizPreviewProps {
  title: string;
  questions: Question[];
  index: number;
  direction: 'next' | 'prev';
  revealed: boolean;
  shuffleActive: boolean;
  onPrev: () => void;
  onNext: () => void;
  onToggleReveal: () => void;
  onClose: () => void;
}

/**
 * Step-by-step preview of the quiz as it will appear on screen. Read-only: it never
 * touches quiz state or config, it only lets the teacher check questions and answers
 * (and the timer setting) before the quiz is shown to the class.
 */
export function QuizPreview({
  title,
  questions,
  index,
  direction,
  revealed,
  shuffleActive,
  onPrev,
  onNext,
  onToggleReveal,
  onClose,
}: QuizPreviewProps) {
  const question = questions[index] ?? null;
  if (!question) return null;

  const mcCount = questions.filter((q) => q.type === 'multiple-choice').length;
  const saCount = questions.length - mcCount;
  const isFirst = index === 0;
  const isLast = index === questions.length - 1;
  const correctLetter = question.type === 'multiple-choice' ? String.fromCharCode(65 + question.correctAnswer) : '';

  return (
    <div className="preview-overlay" role="dialog" aria-modal="true" aria-label="Preview soal">
      <div className="preview-header">
        <div className="preview-header__text">
          <div className="preview-header__title">Preview Soal</div>
          <div className="preview-header__meta">
            {title} · {questions.length} soal · {mcCount} pilihan ganda · {saCount} isian singkat
          </div>
        </div>
        <button className="btn btn--icon-only" onClick={onClose} aria-label="Tutup pratinjau">
          <IconClose />
        </button>
      </div>

      {shuffleActive && (
        <div className="preview-note">
          Acak soal aktif. Pratinjau menampilkan urutan asli berkas; pengacakan baru terjadi saat kuis dimulai.
        </div>
      )}

      <div className="preview-body">
        <div
          className={`preview-slide preview-slide--${direction}`}
          key={index}
        >
          <div className="preview-question-text">{question.text}</div>

          <QuestionFigure
            key={`preview-figure-${index}`}
            images={imagesOf(question)}
            questionNumber={index + 1}
          />

          {question.type === 'multiple-choice' ? (
            <div className="answer-grid">
              {question.options.map((opt, i) => (
                <div
                  key={i}
                  className={`answer-card ${revealed && i === question.correctAnswer ? 'answer-card--reveal-correct' : ''}`}
                >
                  <div className="answer-card__letter">{String.fromCharCode(65 + i)}</div>
                  <AnswerOptionText text={opt} />
                </div>
              ))}
            </div>
          ) : (
            <div className={`short-answer-card ${revealed ? 'short-answer-card--reveal' : ''}`}>
              {revealed ? (
                <div className="short-answer-card__answer">
                  {question.acceptedAnswers.join(' / ')}
                </div>
              ) : (
                <div className="short-answer-card__placeholder">
                  <span>Jawaban</span>
                  <span className="short-answer-card__hint" aria-hidden="true" />
                </div>
              )}
            </div>
          )}

          {revealed && (
            <div className="preview-answer" key={`${index}-answer`}>
              <span className="preview-answer__label">Jawaban</span>
              <span className="preview-answer__value">
                {question.type === 'multiple-choice'
                  ? `${correctLetter}. ${question.options[question.correctAnswer]}`
                  : question.acceptedAnswers.join(' / ')}
              </span>
            </div>
          )}
        </div>
      </div>

      <div className="preview-footer">
        <div className="preview-footer__nav">
          <button className="btn btn--outlined" onClick={onPrev} disabled={isFirst} aria-label="Soal sebelumnya">
            ‹ Sebelumnya
          </button>
          <span className="preview-counter">
            {String(index + 1).padStart(2, '0')} / {String(questions.length).padStart(2, '0')}
          </span>
          <button className="btn btn--outlined" onClick={onNext} disabled={isLast} aria-label="Soal berikutnya">
            Berikutnya ›
          </button>
        </div>
        <div className="preview-footer__actions">
          <button
            className={`btn ${revealed ? 'btn--secondary' : 'btn--primary'}`}
            onClick={onToggleReveal}
            aria-pressed={revealed}
          >
            {revealed ? '🙈 Sembunyikan Jawaban' : '👁 Lihat Jawaban'}
          </button>
          <div className="preview-hint">← → ganti soal · J lihat jawaban · Esc tutup</div>
        </div>
      </div>
    </div>
  );
}
