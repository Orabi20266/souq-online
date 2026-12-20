import './FancyCheck.css';

interface Props {
  checked: boolean;
  onChange: (next: boolean) => void;
  label?: string;
  title?: string;
  disabled?: boolean;
  tone?: 'teal' | 'danger';
}

/**
 * Animated checkbox inspired by Uiverse.io checkbox patterns (compact, accessible).
 * Renders a real input for keyboard/a11y; visual is CSS-driven.
 */
export function FancyCheck({ checked, onChange, label, title, disabled, tone = 'teal' }: Props) {
  return (
    <label className={`fancy-check tone-${tone} ${disabled ? 'is-disabled' : ''}`} title={title}>
      <input
        type="checkbox"
        checked={checked}
        disabled={disabled}
        onChange={(e) => onChange(e.target.checked)}
      />
      <span className="fancy-check-box" aria-hidden="true">
        <svg viewBox="0 0 12 10" className="fancy-check-mark">
          <polyline points="1.5 5.5 4.5 8.5 10.5 1.5" />
        </svg>
      </span>
      {label && <span className="fancy-check-label">{label}</span>}
    </label>
  );
}
