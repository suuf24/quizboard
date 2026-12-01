// Web Audio API sound engine - no audio files needed
// Uses oscillators to generate clean, classroom-appropriate sounds

let audioCtx: AudioContext | null = null;
let audioBlocked = false;

/**
 * Konteks audio, atau null kalau peramban menolaknya. Penolakan itu nyata: peramban tanpa
 * dukungan Web Audio, kebijakan autoplay, atau perangkat yang tidak punya keluaran suara semuanya
 * berakhir di sini. Dulu galatnya hanya muncul di konsol sementara sakelar bunyi tetap terlihat
 * menyala, jadi guru mengira presentasinya hening karena kesalahan lain.
 */
function getAudioContext(): AudioContext | null {
  if (audioBlocked) return null;
  if (!audioCtx) {
    try {
      audioCtx = new AudioContext();
    } catch {
      audioBlocked = true;
      return null;
    }
  }
  if (audioCtx.state === 'suspended') {
    audioCtx.resume().catch(() => {});
  }
  return audioCtx;
}

/** Mengembalikan false kalau bunyi tidak bisa dipakai di perangkat ini. */
export function initAudio(): boolean {
  return getAudioContext() !== null;
}

/** true kalau peramban sudah menolak audio; dipakai layar Siap dan presentasi untuk memberi kabar. */
export function isAudioBlocked(): boolean {
  return audioBlocked;
}

function playTone(
  frequency: number,
  duration: number,
  volume: number = 0.3,
  type: OscillatorType = 'sine',
  delay: number = 0
) {
  const ctx = getAudioContext();
  if (!ctx) return;

  try {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    osc.type = type;
    osc.frequency.setValueAtTime(frequency, ctx.currentTime + delay);

    gain.gain.setValueAtTime(0, ctx.currentTime + delay);
    gain.gain.linearRampToValueAtTime(volume, ctx.currentTime + delay + 0.02);
    gain.gain.exponentialRampToValueAtTime(
      0.001,
      ctx.currentTime + delay + duration
    );

    osc.connect(gain);
    gain.connect(ctx.destination);

    osc.start(ctx.currentTime + delay);
    osc.stop(ctx.currentTime + delay + duration);
  } catch {
    // Satu nada yang gagal tidak boleh menghentikan soal berikutnya.
  }
}

// Short positive sound - quiz start
export function playQuizStart(volume: number = 0.3) {
  playTone(523.25, 0.15, volume * 0.4, 'sine', 0);       // C5
  playTone(659.25, 0.15, volume * 0.4, 'sine', 0.1);      // E5
  playTone(783.99, 0.25, volume * 0.5, 'sine', 0.2);      // G5
}

// Short attention cue - question start
export function playQuestionStart(volume: number = 0.3) {
  playTone(880, 0.08, volume * 0.3, 'sine', 0);            // A5
  playTone(1108.73, 0.12, volume * 0.4, 'sine', 0.08);    // C#6
}

// Subtle tick - 10 seconds warning
export function playWarningTick(volume: number = 0.3) {
  playTone(698.46, 0.06, volume * 0.25, 'triangle', 0);    // F5
}

// Countdown beep - 5 seconds
export function playCountdownBeep(volume: number = 0.3) {
  playTone(880, 0.08, volume * 0.35, 'square', 0);         // A5
}

// Distinct time up sound
export function playTimeUp(volume: number = 0.3) {
  playTone(587.33, 0.15, volume * 0.4, 'sine', 0);        // D5
  playTone(440, 0.15, volume * 0.35, 'sine', 0.15);       // A4
  playTone(349.23, 0.3, volume * 0.4, 'sine', 0.3);       // F4
}

// Transition sound - next question
export function playTransition(volume: number = 0.3) {
  playTone(659.25, 0.1, volume * 0.3, 'sine', 0);         // E5
  playTone(783.99, 0.15, volume * 0.35, 'sine', 0.1);     // G5
}

// Quiz complete - positive finish
export function playComplete(volume: number = 0.3) {
  playTone(523.25, 0.15, volume * 0.4, 'sine', 0);        // C5
  playTone(659.25, 0.15, volume * 0.4, 'sine', 0.15);     // E5
  playTone(783.99, 0.15, volume * 0.4, 'sine', 0.3);      // G5
  playTone(1046.50, 0.35, volume * 0.5, 'sine', 0.45);    // C6
}
