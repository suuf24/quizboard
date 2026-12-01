import type { QuizConfig } from './types';

/** Detik yang diumumkan ke pembaca layar. Tiap detik akan menenggelamkan soal itu sendiri. */
export const ANNOUNCED_SECONDS = [30, 10, 5, 4, 3, 2, 1];

export const defaultConfig: QuizConfig = {
  mode: 'daily',
  timerDuration: 30,
  shortAnswerTimerDuration: 60,
  shuffleQuestions: false,
  shuffleAnswers: false,
  soundEnabled: true,
  volume: 0.6,
  soundTransitions: true,
  soundWarning: true,
  soundTimeUp: true,
  soundComplete: true,
};
