import { WeatherIcon } from './Icons';

export default function Brand({ size = 'md' }) {
  return (
    <div className={`brand brand--${size}`}>
      <span className="brand-mark"><WeatherIcon kind="partly" size={size === 'lg' ? 44 : 30} /></span>
      <span className="brand-name">AI WeatherWise</span>
    </div>
  );
}
