import type { QuizConfig, Question } from './types';

/* ===== TRANSISI GANTI SOAL =====
   Satu angka untuk seluruh pergantian soal: overlay "Soal berikutnya" ditahan selama ini, lalu
   soal berikutnya masuk dengan animasi yang sama lamanya. Nilainya harus tetap sama dengan token
   `--md-sys-motion-duration-long3` di App.css; kalau salah satu berubah sendirian, overlay dan
   animasinya berhenti terasa sebagai satu gerakan. */
export const TRANSISI_SOAL_MS = 750;

export const TIMER_MIN = 5;
export const TIMER_MAX = 300;
export const MC_TIMER_PRESETS = [15, 20, 30, 45, 60, 90, 120];
export const SA_TIMER_PRESETS = [30, 45, 60, 90, 120, 180];

export function clampTimer(value: number): number {
  return Math.max(TIMER_MIN, Math.min(TIMER_MAX, value));
}

/** Duration in seconds for a question. Short-answer questions use their own timer. */
export function durationForQuestion(question: Question | null, config: QuizConfig): number {
  return question?.type === 'short-answer' ? config.shortAnswerTimerDuration : config.timerDuration;
}
