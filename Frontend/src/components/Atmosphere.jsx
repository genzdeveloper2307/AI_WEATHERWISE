import { THEMES } from '../utils/theme';

// Fixed, GPU-friendly background: crossfading gradient skies + a few drifting light orbs.
export default function Atmosphere({ theme }) {
  return (
    <div className="atmosphere" aria-hidden="true">
      {THEMES.map((t) => (
        <div key={t} className={`sky sky--${t}${t === theme ? ' is-active' : ''}`} />
      ))}
      <div className="stars" />
      <div className="flash" />
      <span className="orb orb--1" />
      <span className="orb orb--2" />
      <span className="orb orb--3" />
    </div>
  );
}
