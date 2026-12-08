import type { ReactNode } from 'react';
import { cn } from '../lib/cn';
import { Icon, type IconName } from './Icon';

export type StatusTone = 'success' | 'warning' | 'danger' | 'info' | 'neutral';

const tones: Record<StatusTone, string> = {
  success: 'border-success-border bg-success-bg text-success',
  warning: 'border-warning-border bg-warning-bg text-warning',
  danger: 'border-danger-border bg-danger-bg text-danger',
  info: 'border-info-border bg-info-bg text-info',
  neutral: 'border-neutral-border bg-neutral-bg text-neutral',
};

const defaultIcons: Record<StatusTone, IconName> = {
  success: 'checkCircle',
  warning: 'clock',
  danger: 'alertCircle',
  info: 'info',
  neutral: 'clock',
};

export function StatusBadge({
  tone,
  icon,
  children,
  className,
}: {
  tone: StatusTone;
  icon?: IconName;
  children: ReactNode;
  className?: string;
}) {
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 rounded-[4px] border px-2 py-0.5 text-micro font-semibold whitespace-nowrap',
        tones[tone],
        className,
      )}
    >
      <Icon name={icon ?? defaultIcons[tone]} size={13} />
      {children}
    </span>
  );
}
