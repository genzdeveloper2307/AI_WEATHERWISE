const PATHS = {
  search: <><circle cx="11" cy="11" r="7" /><path d="m20 20-3.5-3.5" /></>,
  pin: <><path d="M12 21s7-6.2 7-11.5A7 7 0 0 0 5 9.5C5 14.8 12 21 12 21z" /><circle cx="12" cy="9.5" r="2.5" /></>,
  logout: <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4M16 17l5-5-5-5M21 12H9" />,
  drop: <path d="M12 3s6 6.5 6 11a6 6 0 0 1-12 0c0-4.5 6-11 6-11z" />,
  wind: <path d="M3 8h11a3 3 0 1 0-3-3M3 12h16a3 3 0 1 1-3 3M3 16h7a2.5 2.5 0 1 1-2.5 2.5" />,
  gauge: <><path d="M4.5 18a9 9 0 1 1 15 0" /><path d="m12 13 4-4" /></>,
  thermo: <path d="M14 14.8V5a2 2 0 0 0-4 0v9.8a4 4 0 1 0 4 0z" />,
  sparkles: <path d="M12 3l1.9 5.1L19 10l-5.1 1.9L12 17l-1.9-5.1L5 10l5.1-1.9zM19 16l.8 2.2L22 19l-2.2.8L19 22l-.8-2.2L16 19l2.2-.8z" />,
  plus: <path d="M12 5v14M5 12h14" />,
  trash: <path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3" />,
  heart: <path d="M12 20s-7.5-4.6-7.5-10A4.3 4.3 0 0 1 12 7.2 4.3 4.3 0 0 1 19.5 10c0 5.4-7.5 10-7.5 10z" />,
  alert: <><circle cx="12" cy="12" r="9" /><path d="M12 8v5M12 16.5v.1" /></>,
  check: <><circle cx="12" cy="12" r="9" /><path d="m8 12.5 2.8 2.8L16 9.5" /></>,
  umbrella: <path d="M3 12a9 9 0 0 1 18 0zM12 12v6a2 2 0 0 1-4 0" />,
  eye: <><path d="M2.5 12S6 5 12 5s9.5 7 9.5 7-3.5 7-9.5 7-9.5-7-9.5-7z" /><circle cx="12" cy="12" r="3" /></>,
  eyeOff: <><path d="M3 3l18 18M10.6 10.6a2 2 0 002.8 2.8" /><path d="M9.9 5.2A10.8 10.8 0 0112 5c5 0 8.5 4.5 9.5 7-.4 1-1.2 2.1-2.3 3.1M6.2 6.2C3.9 7.6 2.8 9.5 2.5 12c.8 2.1 4.3 7 9.5 7 1.2 0 2.3-.3 3.3-.7" /></>,
  mail: <><rect x="3" y="5" width="18" height="14" rx="3" /><path d="m4 7 8 6 8-6" /></>,
  user: <><circle cx="12" cy="8" r="4" /><path d="M4 21a8 8 0 0 1 16 0" /></>,
  lock: <><rect x="5" y="11" width="14" height="9" rx="3" /><path d="M8 11V8a4 4 0 0 1 8 0v3" /></>,
};

export function Icon({ name, size = 20, className = '' }) {
  return (
    <svg className={`icon ${className}`} width={size} height={size} viewBox="0 0 24 24" fill="none"
      stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      {PATHS[name]}
    </svg>
  );
}

const CLOUD = 'M34 78a15 15 0 0 1-1-30 22 22 0 0 1 42-4 17 17 0 0 1 4 34z';
const SUN_RAYS = 'M60 14v10M60 76v10M24 50h10M86 50h10M34.5 24.5l7 7M78.5 68.5l7 7M85.5 24.5l-7 7M41.5 68.5l-7 7';

// Glowing line-art weather illustrations (inspired by the reference panels).
export function WeatherIcon({ kind = 'cloud', size = 96, className = '' }) {
  let art;
  switch (kind) {
    case 'sun': art = <><circle cx="60" cy="50" r="16" /><path d={SUN_RAYS} /></>; break;
    case 'moon': art = <><path d="M78 70A28 28 0 1 1 52 26a22 22 0 0 0 26 44z" /><path d="M88 22v8M84 26h8M96 48v6M93 51h6" /></>; break;
    case 'partly': art = <><circle cx="92" cy="26" r="10" /><path d="M92 6v4M110 26h-4M74 26h4M105 13l-3 3M79 13l3 3" /><path d={CLOUD} transform="translate(-6 6)" /></>; break;
    case 'rain': art = <><path d={CLOUD} transform="translate(0 -6)" /><path className="drops" d="M44 82l-4 10M60 82l-4 10M76 82l-4 10" /></>; break;
    case 'storm': art = <><path d={CLOUD} transform="translate(0 -8)" /><path className="bolt" d="M64 62l-9 15h11l-7 17" /></>; break;
    case 'snow': art = <><path d={CLOUD} transform="translate(0 -6)" /><path className="drops" d="M42 86v.1M60 92v.1M78 86v.1M51 96v.1M69 96v.1" strokeWidth="5" /></>; break;
    case 'mist': art = <path d="M24 38h72M34 52h58M24 66h72M40 80h50" />; break;
    default: art = <path d={CLOUD} />;
  }
  return (
    <svg className={`wicon wicon--${kind} ${className}`} width={size} height={size * 0.83} viewBox="0 0 120 100"
      fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      {art}
    </svg>
  );
}
