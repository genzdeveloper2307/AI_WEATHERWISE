import { useId } from 'react';
import { Icon } from './Icons';

// A labelled-by-placeholder text input in the existing ".field" style, with an
// inline error message underneath. Extra props (type, value, onChange, onBlur,
// autoComplete, disabled...) go straight to the <input>.
export default function TextField({ icon, label, error, ...inputProps }) {
  const errorId = useId();

  return (
    <div className="field-group">
      <div className={`field${error ? ' field--invalid' : ''}`}>
        {icon && <Icon name={icon} className="field-icon" />}
        <input
          placeholder={label}
          aria-label={label}
          aria-invalid={error ? 'true' : undefined}
          aria-describedby={error ? errorId : undefined}
          {...inputProps}
        />
      </div>
      {error && <p className="field-error" id={errorId} role="alert">{error}</p>}
    </div>
  );
}
