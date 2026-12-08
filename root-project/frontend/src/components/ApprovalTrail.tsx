import { cn } from '../lib/cn';
import { Icon, type IconName } from './Icon';
import { StatusBadge, type StatusTone } from './StatusBadge';

export type ApprovalState = 'waiting' | 'active' | 'approved' | 'returned';

export interface ApprovalStage {
  key: string;
  label: string;
  person?: string;
  state: ApprovalState;
  detail?: string;
}

const stateConfig: Record<
  ApprovalState,
  { tone: StatusTone; icon: IconName; label: string; circle: string }
> = {
  waiting: {
    tone: 'neutral',
    icon: 'clock',
    label: 'Not started',
    circle: 'border-neutral-border bg-neutral-bg text-neutral',
  },
  active: {
    tone: 'warning',
    icon: 'clock',
    label: 'Awaiting review',
    circle: 'border-warning-border bg-warning-bg text-warning',
  },
  approved: {
    tone: 'success',
    icon: 'check',
    label: 'Approved',
    circle: 'border-success-border bg-success-bg text-success',
  },
  returned: {
    tone: 'danger',
    icon: 'alertCircle',
    label: 'Returned',
    circle: 'border-danger-border bg-danger-bg text-danger',
  },
};

export function ApprovalTrail({ stages }: { stages: ApprovalStage[] }) {
  return (
    <ol className="flex flex-col" aria-label="Review trail">
      {stages.map((stage, index) => {
        const config = stateConfig[stage.state];
        const last = index === stages.length - 1;

        return (
          <li key={stage.key} className="relative flex gap-3">
            {!last && (
              <span
                className="absolute top-8 left-[13px] h-[calc(100%-1rem)] w-px bg-line"
                aria-hidden="true"
              />
            )}
            <span
              className={cn(
                'relative z-10 flex size-7 shrink-0 items-center justify-center rounded-full border',
                config.circle,
              )}
            >
              <Icon name={config.icon} size={14} />
            </span>
            <div className={cn('min-w-0 flex-1', !last && 'pb-5')}>
              <p className="text-small font-semibold text-ink">{stage.label}</p>
              {stage.person && <p className="text-micro text-ink-muted">{stage.person}</p>}
              <div className="mt-1.5 flex flex-wrap items-center gap-2">
                {stage.state === 'approved' ? (
                  <span className="inline-flex -rotate-1 items-center gap-1 rounded-[3px] border-2 border-double border-success px-2 py-0.5 font-display text-micro font-semibold text-success">
                    <Icon name="check" size={12} />
                    Approved
                  </span>
                ) : (
                  <StatusBadge tone={config.tone} icon={config.icon}>
                    {config.label}
                  </StatusBadge>
                )}
                {stage.detail && <span className="text-micro text-ink-muted">{stage.detail}</span>}
              </div>
            </div>
          </li>
        );
      })}
    </ol>
  );
}

export function ApprovalTrailCompact({ stages }: { stages: ApprovalStage[] }) {
  return (
    <div className="flex flex-col gap-1">
      {stages.map((stage) => {
        const config = stateConfig[stage.state];
        const suffix =
          stage.state === 'approved'
            ? 'approved'
            : stage.state === 'returned'
              ? 'returned'
              : stage.state === 'active'
                ? 'pending'
                : 'not started';

        return (
          <span
            key={stage.key}
            className={cn(
              'inline-flex items-center gap-1.5 text-micro font-medium',
              stage.state === 'approved'
                ? 'text-success'
                : stage.state === 'returned'
                  ? 'text-danger'
                  : stage.state === 'active'
                    ? 'text-warning'
                    : 'text-ink-muted',
            )}
          >
            <Icon name={config.icon} size={13} />
            {stage.label.replace('Industry ', '').replace('Faculty ', '')} {suffix}
          </span>
        );
      })}
    </div>
  );
}
