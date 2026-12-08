// Same ring as the app: track in a dim version of the colour, arc from 12 o'clock.
import type { Zone } from '@skolar/shared';

const COLOR: Record<Zone, string> = { green: 'var(--green)', amber: 'var(--amber)', red: 'var(--red)' };

export function zoneOf(percent: number | null): Zone | null {
  if (percent === null) return null;
  return percent >= 75 ? 'green' : percent >= 65 ? 'amber' : 'red';
}

export function Ring({ percent, size = 44, stroke = 4, label }: { percent: number | null; size?: number; stroke?: number; label?: string }) {
  const zone = zoneOf(percent);
  const color = zone ? COLOR[zone] : 'var(--muted)';
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const filled = percent === null ? 0 : Math.max(0, Math.min(100, percent)) / 100;
  return (
    <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} role="img" aria-label={label ?? (percent === null ? 'No classes yet' : `${percent.toFixed(2)}%`)}>
      <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke={color} strokeOpacity={0.16} strokeWidth={stroke} />
      <circle
        cx={size / 2}
        cy={size / 2}
        r={r}
        fill="none"
        stroke={color}
        strokeWidth={stroke}
        strokeLinecap="round"
        strokeDasharray={`${c * filled} ${c}`}
        transform={`rotate(-90 ${size / 2} ${size / 2})`}
      />
    </svg>
  );
}
