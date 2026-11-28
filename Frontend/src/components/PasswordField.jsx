import { useState } from 'react';
import { Icon } from './Icons';

export default function PasswordField({ value, onChange, autoComplete }) {
  const [visible, setVisible] = useState(false);
  return (
    <div className="field">
      <Icon name="lock" className="field-icon" />
      <input type={visible ? 'text' : 'password'} placeholder="Password" aria-label="Password"
        value={value} onChange={onChange} autoComplete={autoComplete} />
      <button type="button" className="icon-btn" onClick={() => setVisible((v) => !v)}
        aria-label={visible ? 'Hide password' : 'Show password'} aria-pressed={visible}>
        <Icon name={visible ? 'eyeOff' : 'eye'} size={18} />
      </button>
    </div>
  );
}
