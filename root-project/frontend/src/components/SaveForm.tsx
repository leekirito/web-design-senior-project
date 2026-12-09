import { useState, type FormEvent, type ReactNode } from 'react';
import { errorText } from '../lib/api';
import { cn } from '../lib/cn';
import { Button } from './Button';
import { Icon } from './Icon';

export function SaveForm({
  title,
  description,
  submitLabel,
  successMessage = 'Saved.',
  hideHeading = false,
  onSave,
  resetAfterSave = false,
  onCancel,
  actionsAlign = 'start',
  children,
  className,
}: {
  title: string;
  description?: string;
  submitLabel?: string;
  successMessage?: string;
  hideHeading?: boolean;
  onSave: (data: FormData) => Promise<void>;
  resetAfterSave?: boolean;
  onCancel?: () => void;
  actionsAlign?: 'start' | 'end';
  children: ReactNode;
  className?: string;
}) {
  const [saving, setSaving] = useState(false);
  const [status, setStatus] = useState<{ error: boolean; text: string } | null>(null);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;

    setSaving(true);
    setStatus(null);
    try {
      await onSave(new FormData(form));
      if (resetAfterSave) form.reset();
      setStatus({ error: false, text: successMessage });
    } catch (error) {
      setStatus({ error: true, text: errorText(error) });
    } finally {
      setSaving(false);
    }
  }

  return (
    <form onSubmit={(event) => void submit(event)} className={cn('flex flex-col gap-4', className)}>
      <div>
        {!hideHeading && (
          <>
            <h3 className="text-h3 font-semibold text-ink">{title}</h3>
            {description && <p className="mt-0.5 text-small text-ink-muted">{description}</p>}
          </>
        )}
        {hideHeading && description && <p className="text-small text-ink-muted">{description}</p>}
      </div>
      <fieldset disabled={saving} className="flex min-w-0 flex-col gap-4">
        {children}
        <div
          className={cn(
            'flex flex-wrap items-center gap-3',
            actionsAlign === 'end' ? 'justify-end' : 'justify-start',
          )}
        >
          <Button type="submit" loading={saving}>
            {submitLabel ?? title}
          </Button>
          {onCancel && (
            <Button
              variant="ghost"
              onClick={onCancel}
              disabled={saving}
              data-cancel="true"
              type="button"
            >
              Cancel
            </Button>
          )}
        </div>
        <div aria-live="polite" className={status ? undefined : 'sr-only'}>
          {status && (
            <p
              role={status.error ? 'alert' : 'status'}
              className={cn(
                'flex items-start gap-1.5 text-small font-medium',
                status.error ? 'text-danger' : 'text-success',
              )}
            >
              <Icon
                name={status.error ? 'alertCircle' : 'checkCircle'}
                size={15}
                className="mt-0.5 shrink-0"
              />
              {status.text}
            </p>
          )}
        </div>
      </fieldset>
    </form>
  );
}
