import { clsx } from '../utils/clsx';

interface KmMarkerProps {
  percent: number;
  label?: string;
  compact?: boolean;
  className?: string;
}

/**
 * Progression bar styled after the booklet's roadside milestone markers
 * (borne blanche à chapeau rouge, page 23).
 */
export function KmMarker({ percent, label, compact = false, className }: KmMarkerProps) {
  const clamped = Math.max(0, Math.min(100, Math.round(percent)));

  return (
    <div className={clsx('flex items-center gap-3', className)}>
      {/* Borne kilométrique SVG */}
      <svg
        viewBox="0 0 28 36"
        className={clsx('shrink-0', compact ? 'w-5 h-6' : 'w-6 h-8')}
        aria-hidden="true"
      >
        <path
          d="M4 14 Q4 4 14 4 Q24 4 24 14 L24 33 L4 33 Z"
          fill="#FFFEFA"
          stroke="#1C1F22"
          strokeWidth="2.5"
        />
        <path
          d="M4 14 Q4 4 14 4 Q24 4 24 14 L24 15 L4 15 Z"
          fill="#C8102E"
        />
        <rect x="4" y="14" width="20" height="2" fill="#1C1F22" opacity="0.2" />
        <text
          x="14"
          y="26"
          textAnchor="middle"
          fontSize="9"
          fontWeight="800"
          fill="#1C1F22"
          fontFamily="'Barlow Condensed', system-ui, sans-serif"
        >
          {clamped}
        </text>
      </svg>

      <div className="flex-1 min-w-0">
        {label && (
          <div className="flex items-center justify-between text-xs mb-1">
            <span className="font-bold truncate text-[var(--text-secondary)]">{label}</span>
            <span className="font-display font-bold text-sm tabular-nums">{clamped} %</span>
          </div>
        )}
        <div
          className="relative h-2.5 rounded-full bg-marquage-muted dark:bg-bitume-elevated border border-marquage-border dark:border-bitume-line overflow-hidden"
          role="progressbar"
          aria-valuenow={clamped}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-label={label ?? 'Progression'}
        >
          <div
            className={clsx(
              'h-full rounded-full transition-[width] duration-300',
              clamped >= 80
                ? 'bg-signal-green'
                : clamped >= 40
                  ? 'bg-signal-yellow'
                  : 'bg-signal-orange'
            )}
            style={{ width: `${clamped}%` }}
          />
        </div>
      </div>
    </div>
  );
}
