import {
  useId,
  type InputHTMLAttributes,
  type SelectHTMLAttributes,
  type TextareaHTMLAttributes,
} from 'react';
import { cn } from '../lib/cn';
import { Icon } from './Icon';

const controlBase =
  'w-full rounded-control border border-line bg-surface px-3 text-body text-ink shadow-[0_1px_0_rgb(24_33_31/0.02)] transition-colors placeholder:text-ink-muted/70 focus:border-focus focus:ring-2 focus:ring-focus/20 focus:outline-none disabled:cursor-not-allowed disabled:bg-surface-2 disabled:opacity-70 aria-[invalid=true]:border-danger aria-[invalid=true]:focus:ring-danger/20';

function LabelText({
  htmlFor,
  label,
  required,
}: {
  htmlFor: string;
  label: string;
  required?: boolean;
}) {
  return (
    <label htmlFor={htmlFor} className="text-small font-medium text-ink">
      {label}
      {required && (
        <span className="ml-1 text-danger" aria-hidden="true">
          *
        </span>
      )}
    </label>
  );
}

function HelpText({ id, hint, error }: { id: string; hint?: string; error?: string }) {
  if (error) {
    return (
      <p id={id} className="flex items-start gap-1.5 text-micro font-medium text-danger">
        <Icon name="alertCircle" size={13} className="mt-px shrink-0" />
        {error}
      </p>
    );
  }

  if (hint) {
    return (
      <p id={id} className="text-micro text-ink-muted">
        {hint}
      </p>
    );
  }

  return null;
}

export interface TextFieldProps extends InputHTMLAttributes<HTMLInputElement> {
  label: string;
  hint?: string;
  error?: string;
  containerClassName?: string;
}

export function TextField({
  label,
  hint,
  error,
  required,
  id,
  className,
  containerClassName,
  ...props
}: TextFieldProps) {
  const generatedId = useId();
  const fieldId = id ?? generatedId;
  const helpId = `${fieldId}-help`;

  return (
    <div className={cn('flex min-w-0 flex-col gap-1.5', containerClassName)}>
      <LabelText htmlFor={fieldId} label={label} required={required} />
      <input
        id={fieldId}
        required={required}
        aria-invalid={error ? true : undefined}
        aria-describedby={hint || error ? helpId : undefined}
        className={cn(controlBase, 'h-10', className)}
        {...props}
      />
      <HelpText id={helpId} hint={hint} error={error} />
    </div>
  );
}

export interface SelectFieldProps extends SelectHTMLAttributes<HTMLSelectElement> {
  label: string;
  hint?: string;
  error?: string;
  containerClassName?: string;
}

export function SelectField({
  label,
  hint,
  error,
  required,
  id,
  className,
  containerClassName,
  children,
  ...props
}: SelectFieldProps) {
  const generatedId = useId();
  const fieldId = id ?? generatedId;
  const helpId = `${fieldId}-help`;

  return (
    <div className={cn('flex min-w-0 flex-col gap-1.5', containerClassName)}>
      <LabelText htmlFor={fieldId} label={label} required={required} />
      <div className="relative">
        <select
          id={fieldId}
          required={required}
          aria-invalid={error ? true : undefined}
          aria-describedby={hint || error ? helpId : undefined}
          className={cn(controlBase, 'h-10 appearance-none pr-9', className)}
          {...props}
        >
          {children}
        </select>
        <Icon
          name="chevronDown"
          size={16}
          className="pointer-events-none absolute top-1/2 right-3 -translate-y-1/2 text-ink-muted"
        />
      </div>
      <HelpText id={helpId} hint={hint} error={error} />
    </div>
  );
}

export interface TextAreaFieldProps extends TextareaHTMLAttributes<HTMLTextAreaElement> {
  label: string;
  hint?: string;
  error?: string;
  containerClassName?: string;
}

export function TextAreaField({
  label,
  hint,
  error,
  required,
  id,
  className,
  containerClassName,
  rows = 4,
  ...props
}: TextAreaFieldProps) {
  const generatedId = useId();
  const fieldId = id ?? generatedId;
  const helpId = `${fieldId}-help`;

  return (
    <div className={cn('flex min-w-0 flex-col gap-1.5', containerClassName)}>
      <LabelText htmlFor={fieldId} label={label} required={required} />
      <textarea
        id={fieldId}
        rows={rows}
        required={required}
        aria-invalid={error ? true : undefined}
        aria-describedby={hint || error ? helpId : undefined}
        className={cn(controlBase, 'min-h-24 resize-y py-2', className)}
        {...props}
      />
      <HelpText id={helpId} hint={hint} error={error} />
    </div>
  );
}
