import { useCallback, useEffect, useRef, useState } from 'react';
import type { PresentationState, Question, QuizConfig } from '../types';
import { durationForQuestion, TRANSISI_SOAL_MS } from '../timers';
import {
  playCountdownBeep,
  playQuestionStart,
  playTimeUp,
  playTransition,
  playWarningTick,
} from '../audio';

interface UsePresentationTimerOptions {
  presState: PresentationState;
  isPaused: boolean;
  config: QuizConfig;
  questions: Question[];
  currentQ: number;
  setPresState: (state: PresentationState) => void;
  revealAnswer: () => void;
  /** Dipanggil saat waktu soal habis dan layar sudah memberi tahu kelas. */
  advanceAfterTimeUp: () => void;
}

/**
 * Jam presentasi: hitungan detik 3-2-1 sebelum soal pertama, sisa waktu soal, dan seluruh
 * perpindahan yang dipicunya. Pemiliknya satu tempat, termasuk ref waktu berakhir, karena tanpa
 * itu jeda, kembali satu soal, dan lompat soal masing-masing menulis ref yang sama dan cepat atau
 * lambat akan berselisih.
 */
export function usePresentationTimer({
  presState,
  isPaused,
  config,
  questions,
  currentQ,
  setPresState,
  revealAnswer,
  advanceAfterTimeUp,
}: UsePresentationTimerOptions) {
  const [remainingTime, setRemainingTime] = useState(0);
  const [countdownValue, setCountdownValue] = useState(3);
  const intervalRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const endTimeRef = useRef<number>(0);
  const lastWarningTickRef = useRef<number>(0);
  // Lewat ref, efek timer tidak perlu memasang ulang interval setiap kali soal berganti.
  const advanceRef = useRef(advanceAfterTimeUp);
  useEffect(() => {
    advanceRef.current = advanceAfterTimeUp;
  }, [advanceAfterTimeUp]);

  const clearTimer = useCallback(() => {
    if (intervalRef.current) clearInterval(intervalRef.current);
  }, []);

  /** Memulai satu soal dari durasi penuh: sisa waktu, waktu berakhir, dan pengingat terakhir. */
  const beginQuestion = useCallback(
    (seconds: number) => {
      clearTimer();
      setRemainingTime(seconds);
      endTimeRef.current = Date.now() + seconds * 1000;
      lastWarningTickRef.current = 0;
    },
    [clearTimer],
  );

  /** Melanjutkan jeda: patokan waktu dihitung ulang dari sisa waktu yang terlihat di layar. */
  const resumeTimer = useCallback((seconds: number) => {
    endTimeRef.current = Date.now() + seconds * 1000;
  }, []);

  const startCountdown = useCallback(() => setCountdownValue(3), []);

  // ===== COUNTDOWN =====
  /* Perpindahan ke soal pertama dijalankan di dalam timeout, bukan langsung di badan efek.
     Menyetel state secara sinkron di dalam efek memicu render berantai, dan itulah satu-satunya
     alasan cabang ini dulu berupa peringatan lint permanen. Jeda 0 ms membuat waktunya sama:
     soal mulai pada putaran yang sama, dan angka "Mulai" tidak pernah benar-benar tampil. */
  useEffect(() => {
    if (presState !== 'countdown') return;

    if (countdownValue <= 0) {
      const startTimeout = setTimeout(() => {
        const countdownDuration = durationForQuestion(questions[currentQ] ?? null, config);
        setPresState('question-active');
        beginQuestion(countdownDuration);
        if (config.soundEnabled && config.soundTransitions) {
          playQuestionStart(config.volume);
        }
      }, 0);
      return () => clearTimeout(startTimeout);
    }

    if (config.soundEnabled && config.soundWarning) {
      playCountdownBeep(config.volume);
    }

    const timeout = setTimeout(() => {
      setCountdownValue((v) => v - 1);
    }, 1000);

    return () => clearTimeout(timeout);
  }, [presState, countdownValue, config, currentQ, questions, beginQuestion, setPresState]);

  // ===== TIMER =====
  useEffect(() => {
    if (presState !== 'question-active' && presState !== 'time-warning') return;
    if (isPaused) return;

    // Use setInterval as primary timer (works even when tab is hidden)
    intervalRef.current = setInterval(() => {
      const now = Date.now();
      const remaining = Math.max(0, Math.ceil((endTimeRef.current - now) / 1000));

      setRemainingTime(remaining);

      // Warning at 10s
      if (remaining <= 10 && remaining > 5) {
        if (presState !== 'time-warning') {
          setPresState('time-warning');
        }
        // Play warning tick every second
        if (remaining !== lastWarningTickRef.current) {
          lastWarningTickRef.current = remaining;
          if (config.soundEnabled && config.soundWarning) {
            playWarningTick(config.volume);
          }
        }
      }

      // Critical at 5s
      if (remaining <= 5 && remaining > 0) {
        if (remaining !== lastWarningTickRef.current) {
          lastWarningTickRef.current = remaining;
          if (config.soundEnabled && config.soundWarning) {
            playCountdownBeep(config.volume);
          }
        }
      }

      // Time up
      if (remaining <= 0) {
        clearInterval(intervalRef.current!);

        if (config.mode === 'practice') {
          // Practice mode: skip TIME'S UP, show answer directly
          setPresState('answer-reveal');
          revealAnswer();
          if (config.soundEnabled && config.soundTimeUp) {
            playTimeUp(config.volume);
          }

          // After 4 seconds, transition to next question
          setTimeout(() => {
            setPresState('transitioning');
            if (config.soundEnabled && config.soundTransitions) {
              playTransition(config.volume);
            }
            setTimeout(() => {
              advanceRef.current();
            }, TRANSISI_SOAL_MS);
          }, 4000);
        } else {
          // Daily mode: TIME'S UP overlay, then next question
          setPresState('time-up');
          if (config.soundEnabled && config.soundTimeUp) {
            playTimeUp(config.volume);
          }
          // "Waktu habis" dibaca guru dan kelas dulu, baru berpindah soal.
          setTimeout(() => {
            setPresState('transitioning');
            if (config.soundEnabled && config.soundTransitions) {
              playTransition(config.volume);
            }
            setTimeout(() => {
              advanceRef.current();
            }, TRANSISI_SOAL_MS);
          }, TRANSISI_SOAL_MS);
        }
        return;
      }
    }, 250); // tick every 250ms for smooth updates

    return () => { if (intervalRef.current) clearInterval(intervalRef.current); };
  }, [presState, isPaused, config, setPresState, revealAnswer]);

  return { remainingTime, countdownValue, beginQuestion, resumeTimer, clearTimer, startCountdown };
}
