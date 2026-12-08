import { cn } from '../lib/cn';

export function ProgressBar({
  value,
  max = 100,
  label,
  valueLabel,
  className,
}: {
  value: number;
  max?: number;
  label: string;
  valueLabel?: string;
  className?: string;
}) {
  const safeMax = Math.max(max, 1);
  const clamped = Math.min(Math.max(value, 0), safeMax);
  const percent = Math.round((clamped / safeMax) * 100);
  const complete = clamped >= safeMax;

  return (
    <div className={cn('flex flex-col gap-1.5', className)}>
      <div className="flex items-baseline justify-between gap-3 text-small">
        <span className="text-ink-muted">{label}</span>
        <span className="font-semibold tabular-nums text-ink">{valueLabel ?? `${percent}%`}</span>
      </div>
      <div
        role="progressbar"
        aria-label={label}
        aria-valuemin={0}
        aria-valuemax={safeMax}
        aria-valuenow={clamped}
        aria-valuetext={valueLabel ?? `${percent}%`}
        className="h-2 overflow-hidden rounded-full bg-neutral-bg"
      >
        <div
          className={cn(
            'h-full rounded-full transition-[width] duration-300',
            complete ? 'bg-success' : 'bg-primary',
          )}
          style={{ width: `${percent}%` }}
        />
      </div>
    </div>
  );
}
