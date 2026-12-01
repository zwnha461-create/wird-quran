import { toArabicDigits } from '../lib/store';

interface Props {
  read: number;
  total: number;
  size?: number;
}

export default function ProgressRing({ read, total, size = 188 }: Props) {
  const pct = total > 0 ? Math.min(1, read / total) : 0;
  const stroke = 13;
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const completedJuz = Math.floor((read / total) * 30);

  return (
    <div className="ring-wrap" style={{ width: size, height: size }}>
      <svg width={size} height={size} className="ring-svg" viewBox={`0 0 ${size} ${size}`}>
        <defs>
          <linearGradient id="khatmaRingGrad" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="var(--accent)" />
            <stop offset="65%" stopColor="var(--accent-bright)" />
            <stop offset="100%" stopColor="var(--gold)" />
          </linearGradient>
        </defs>
        <circle cx={size / 2} cy={size / 2} r={r} strokeWidth={stroke} className="ring-bg" fill="none" />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          strokeWidth={stroke}
          className="ring-fg"
          stroke="url(#khatmaRingGrad)"
          fill="none"
          strokeDasharray={c}
          strokeDashoffset={c * (1 - pct)}
          strokeLinecap="round"
          transform={`rotate(-90 ${size / 2} ${size / 2})`}
        />
      </svg>
      <div className="ring-center">
        <div className="ring-pct">{toArabicDigits(Math.round(pct * 100))}٪</div>
        <div className="ring-count">
          {toArabicDigits(read)} من {toArabicDigits(total)} صفحة
        </div>
        <div className="ring-juz">
          {completedJuz > 0 ? `≈ ${toArabicDigits(completedJuz)} جزء` : 'بداية مباركة'}
        </div>
      </div>
    </div>
  );
}
