import type { ReactNode } from 'react';
import type { DayStatus } from '../types/habit';

interface ProgressRingProps {
  progress: number; // 0..1
  color: string;
  status: DayStatus;
  atRisk: boolean;
  size?: number;
  strokeWidth?: number;
  children?: ReactNode;
}

export function ProgressRing({
  progress,
  color,
  status,
  atRisk,
  size = 54,
  strokeWidth = 4,
  children,
}: ProgressRingProps) {
  const clamped = Math.max(0, Math.min(1, progress));
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const dashOffset = circumference * (1 - clamped);

  let ringColor = color;
  if (status === 'minimum_hit') {
    ringColor = '#F59E0B'; // Amber for "barely alive" minimum_hit
  } else if (status === 'frozen') {
    ringColor = '#38BDF8'; // Ice cyan for frozen
  } else if (status === 'revived') {
    ringColor = '#A78BFA'; // Violet for revived
  } else if (status === 'missed' && atRisk) {
    ringColor = '#FB7185'; // Coral for at-risk
  }

  const trackColor = atRisk && status === 'missed' ? 'rgba(251, 113, 133, 0.22)' : '#2C2C2E';

  return (
    <div
      className="relative inline-flex items-center justify-center shrink-0"
      style={{ width: size, height: size }}
    >
      <svg width={size} height={size} className="-rotate-90">
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke={trackColor}
          strokeWidth={strokeWidth}
        />
        {clamped > 0 && (
          <circle
            cx={size / 2}
            cy={size / 2}
            r={radius}
            fill="none"
            stroke={ringColor}
            strokeWidth={strokeWidth}
            strokeLinecap="round"
            strokeDasharray={circumference}
            strokeDashoffset={dashOffset}
            className="transition-[stroke-dashoffset] duration-300 ease-out"
          />
        )}
      </svg>
      <div className="absolute inset-0 flex items-center justify-center">
        {children}
      </div>
    </div>
  );
}
