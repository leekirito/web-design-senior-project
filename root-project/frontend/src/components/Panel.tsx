import type { ReactNode } from 'react';
import { cn } from '../lib/cn';

export function Panel({
  children,
  className,
  padded = true,
  as: Element = 'section',
}: {
  children: ReactNode;
  className?: string;
  padded?: boolean;
  as?: 'section' | 'div' | 'article' | 'aside';
}) {
  return (
    <Element
      className={cn(
        'rounded-panel border border-line bg-surface',
        padded && 'p-4 sm:p-5',
        className,
      )}
    >
      {children}
    </Element>
  );
}

export function PageHeader({
  eyebrow,
  title,
  description,
  actions,
  className,
}: {
  eyebrow?: string;
  title: string;
  description?: ReactNode;
  actions?: ReactNode;
  className?: string;
}) {
  return (
    <header
      className={cn(
        'flex flex-col gap-4 pb-5 sm:flex-row sm:items-end sm:justify-between',
        className,
      )}
    >
      <div className="min-w-0">
        {eyebrow && <p className="mb-1 text-small font-medium text-accent">{eyebrow}</p>}
        <h1 className="text-h1 font-medium text-ink">{title}</h1>
        {description && (
          <p className="mt-1.5 max-w-[65ch] text-small text-ink-muted">{description}</p>
        )}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </header>
  );
}

export function SectionHeader({
  title,
  description,
  action,
  className,
}: {
  title: string;
  description?: string;
  action?: ReactNode;
  className?: string;
}) {
  return (
    <div
      className={cn(
        'flex flex-wrap items-start justify-between gap-3 border-b border-line pb-3',
        className,
      )}
    >
      <div>
        <h2 className="text-h3 font-semibold text-ink">{title}</h2>
        {description && <p className="mt-0.5 text-small text-ink-muted">{description}</p>}
      </div>
      {action}
    </div>
  );
}
