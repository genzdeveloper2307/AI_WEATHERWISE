import { useId, useState } from 'react';
import { Icon } from './Icons';

// Password input with a show/hide toggle and an optional inline error.
export default function PasswordField({
  value, onChange, onBlur, autoComplete, label = 'Password', disabled = false, error = ''
}) {
  const [visible, setVisible] = useState(false);
  const errorId = useId();

  return (
    <div className="field-group">
      <div className={`field${error ? ' field--invalid' : ''}`}>
        <Icon name="lock" className="field-icon" />
        <input
          type={visible ? 'text' : 'password'}
          placeholder={label}
          aria-label={label}
          aria-invalid={error ? 'true' : undefined}
          aria-describedby={error ? errorId : undefined}
          value={value}
          onChange={onChange}
          onBlur={onBlur}
          autoComplete={autoComplete}
          disabled={disabled}
        />
        <button
          type="button"
          className="icon-btn"
          onClick={() => setVisible((v) => !v)}
          aria-label={visible ? `Hide ${label.toLowerCase()}` : `Show ${label.toLowerCase()}`}
          aria-pressed={visible}
        >
          <Icon name={visible ? 'eyeOff' : 'eye'} size={18} />
        </button>
      </div>
      {error && <p className="field-error" id={errorId} role="alert">{error}</p>}
    </div>
  );
}
