import type { ReactNode } from 'react';
import { cn } from '../lib/cn';
import { Button } from './Button';
import { Icon, type IconName } from './Icon';
import type { StatusTone } from './StatusBadge';

export function Skeleton({ className }: { className?: string }) {
  return <div className={cn('animate-pulse rounded bg-line/60', className)} aria-hidden="true" />;
}

export function SkeletonList({ rows = 4 }: { rows?: number }) {
  return (
    <div className="flex flex-col gap-2" role="status" aria-label="Loading">
      {Array.from({ length: rows }, (_, index) => (
        <div key={index} className="flex items-center gap-4 rounded-control border border-line p-3">
          <Skeleton className="size-9 rounded-full" />
          <div className="flex flex-1 flex-col gap-2">
            <Skeleton className="h-3 w-1/3" />
            <Skeleton className="h-3 w-1/2" />
          </div>
          <Skeleton className="h-6 w-20" />
        </div>
      ))}
    </div>
  );
}

export function EmptyState({
  icon = 'clipboard',
  title,
  description,
  action,
  className,
}: {
  icon?: IconName;
  title: string;
  description: string;
  action?: ReactNode;
  className?: string;
}) {
  return (
    <div
      className={cn(
        'flex flex-col items-center justify-center gap-3 rounded-panel border border-dashed border-line px-6 py-10 text-center',
        className,
      )}
    >
      <span className="flex size-10 items-center justify-center rounded-full border border-line bg-surface-2 text-ink-muted">
        <Icon name={icon} size={20} />
      </span>
      <div className="max-w-[42ch]">
        <p className="text-h3 font-semibold text-ink">{title}</p>
        <p className="mt-1 text-small text-ink-muted">{description}</p>
      </div>
      {action}
    </div>
  );
}

export function ErrorState({
  title = 'Something went wrong',
  message,
  onRetry,
  retryLabel = 'Try again',
  className,
}: {
  title?: string;
  message: string;
  onRetry?: () => void;
  retryLabel?: string;
  className?: string;
}) {
  return (
    <div
      role="alert"
      className={cn(
        'flex flex-col items-start gap-3 rounded-panel border border-danger-border bg-danger-bg px-5 py-5',
        className,
      )}
    >
      <div className="flex items-start gap-3">
        <Icon name="alertCircle" size={20} className="mt-0.5 shrink-0 text-danger" />
        <div>
          <p className="text-small font-semibold text-danger">{title}</p>
          <p className="mt-0.5 text-small text-ink-muted">{message}</p>
        </div>
      </div>
      {onRetry && (
        <Button variant="secondary" size="sm" leadingIcon="refresh" onClick={onRetry}>
          {retryLabel}
        </Button>
      )}
    </div>
  );
}

const alertTones: Record<StatusTone, string> = {
  success: 'border-success-border bg-success-bg',
  warning: 'border-warning-border bg-warning-bg',
  danger: 'border-danger-border bg-danger-bg',
  info: 'border-info-border bg-info-bg',
  neutral: 'border-neutral-border bg-neutral-bg',
};

const alertTextTones: Record<StatusTone, string> = {
  success: 'text-success',
  warning: 'text-warning',
  danger: 'text-danger',
  info: 'text-info',
  neutral: 'text-neutral',
};

const alertIcons: Record<StatusTone, IconName> = {
  success: 'checkCircle',
  warning: 'alertTriangle',
  danger: 'alertCircle',
  info: 'info',
  neutral: 'info',
};

export function InlineAlert({
  tone,
  title,
  children,
  className,
}: {
  tone: StatusTone;
  title?: string;
  children: ReactNode;
  className?: string;
}) {
  return (
    <div
      role={tone === 'danger' ? 'alert' : 'status'}
      className={cn(
        'flex items-start gap-2.5 rounded-control border px-3 py-2.5',
        alertTones[tone],
        className,
      )}
    >
      <Icon
        name={alertIcons[tone]}
        size={16}
        className={cn('mt-0.5 shrink-0', alertTextTones[tone])}
      />
      <div className="min-w-0 text-small">
        {title && <p className={cn('font-semibold', alertTextTones[tone])}>{title}</p>}
        <div className="text-ink-muted">{children}</div>
      </div>
    </div>
  );
}
