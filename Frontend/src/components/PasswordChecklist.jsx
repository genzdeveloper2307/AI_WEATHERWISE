import { getPasswordChecks } from '../utils/passwordRules';
import { Icon } from './Icons';

// Live "what your password still needs" list for registration and reset.
export default function PasswordChecklist({ password }) {
  return (
    <ul className="pw-rules" aria-label="Password requirements">
      {getPasswordChecks(password).map((check) => (
        <li key={check.label} className={check.ok ? 'is-ok' : ''}>
          <Icon name="check" size={16} />
          {check.label}
        </li>
      ))}
    </ul>
  );
}
