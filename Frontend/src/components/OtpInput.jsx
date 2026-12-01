import { useRef } from 'react';

const LENGTH = 6;

// Six single-digit boxes. `value` is an array of 6 strings ('' or one digit).
// Supports typing, backspace, arrow keys, paste, and mobile one-time-code autofill.
export default function OtpInput({ value, onChange, disabled = false, invalid = false }) {
  const refs = useRef([]);

  const focusBox = (index) => {
    const box = refs.current[Math.min(Math.max(index, 0), LENGTH - 1)];
    if (box) {
      box.focus();
      box.select();
    }
  };

  // Writes digits starting at `start` (used by typing, paste and autofill).
  const fillFrom = (start, digits) => {
    const next = [...value];
    let i = start;
    for (const d of digits) {
      if (i >= LENGTH) break;
      next[i] = d;
      i += 1;
    }
    onChange(next);
    focusBox(i);
  };

  const handleChange = (index, event) => {
    const digits = event.target.value.replace(/\D/g, '');

    if (!digits) {
      const next = [...value];
      next[index] = '';
      onChange(next);
      return;
    }

    // Typing into a box that already holds a digit yields two characters; keep only the new one.
    const typed =
      value[index] && digits.length === 2
        ? (digits[0] === value[index] ? digits[1] : digits[0])
        : digits;

    fillFrom(index, typed.slice(0, LENGTH - index));
  };

  const handleKeyDown = (index, event) => {
    if (event.key === 'Backspace' && !value[index] && index > 0) {
      event.preventDefault();
      const next = [...value];
      next[index - 1] = '';
      onChange(next);
      focusBox(index - 1);
    } else if (event.key === 'ArrowLeft') {
      event.preventDefault();
      focusBox(index - 1);
    } else if (event.key === 'ArrowRight') {
      event.preventDefault();
      focusBox(index + 1);
    }
  };

  const handlePaste = (event) => {
    const digits = event.clipboardData.getData('text').replace(/\D/g, '').slice(0, LENGTH);
    if (!digits) return;
    event.preventDefault();
    fillFrom(0, digits);
  };

  return (
    <div className="otp-row" role="group" aria-label="6-digit verification code" onPaste={handlePaste}>
      {Array.from({ length: LENGTH }, (_, i) => (
        <input
          key={i}
          ref={(el) => { refs.current[i] = el; }}
          className={`otp-box${value[i] ? ' otp-box--filled' : ''}${invalid ? ' otp-box--error' : ''}`}
          type="text"
          inputMode="numeric"
          pattern="[0-9]*"
          autoComplete={i === 0 ? 'one-time-code' : 'off'}
          aria-label={`Digit ${i + 1}`}
          value={value[i] || ''}
          disabled={disabled}
          autoFocus={i === 0}
          onChange={(event) => handleChange(i, event)}
          onKeyDown={(event) => handleKeyDown(i, event)}
          onFocus={(event) => event.target.select()}
        />
      ))}
    </div>
  );
}
