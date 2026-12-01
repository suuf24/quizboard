import { TIMER_MAX, TIMER_MIN, clampTimer } from '../timers';

interface TimerSettingProps {
  label: string;
  /** Opsional: petunjuk yang cuma mengulang labelnya lebih baik dihilangkan. */
  hint?: string;
  value: number;
  presets: number[];
  onChange: (value: number) => void;
}

/** Satu isian durasi beserta tombol pilihan cepatnya. Dua kelompok memakainya: pilihan ganda dan isian. */
export function TimerSetting({ label, hint, value, presets, onChange }: TimerSettingProps) {
  return (
    <div className="timer-group">
      <div className="timer-group__label">{label}</div>
      {hint && <div className="timer-group__hint">{hint}</div>}
      <div className="timer-input-row">
        <input
          type="text"
          inputMode="numeric"
          className="timer-input"
          value={value}
          onChange={(e) => {
            const raw = e.target.value.replace(/[^0-9]/g, '');
            if (raw === '') {
              onChange(TIMER_MIN);
              return;
            }
            const val = parseInt(raw, 10);
            if (!isNaN(val)) {
              onChange(Math.min(TIMER_MAX, val));
            }
          }}
          onBlur={(e) => {
            const val = parseInt(e.target.value, 10);
            onChange(clampTimer(isNaN(val) ? value : val));
          }}
          aria-label={`${label} dalam detik`}
        />
        <span className="timer-input-unit">detik</span>
      </div>
      <div className="timer-presets">
        {presets.map((t) => (
          <button
            key={t}
            type="button"
            className={`timer-preset ${value === t ? 'timer-preset--active' : ''}`}
            onClick={() => onChange(t)}
          >
            {t} detik
          </button>
        ))}
      </div>
    </div>
  );
}
