import { useId, useRef, useState, type DragEvent } from 'react';
import { cn } from '../lib/cn';
import { Icon } from './Icon';

export function FileDropzone({
  name,
  label,
  maxKb,
  accept = '.pdf,application/pdf',
  required,
  disabled,
}: {
  name: string;
  label: string;
  maxKb: number;
  accept?: string;
  required?: boolean;
  disabled?: boolean;
}) {
  const inputId = useId();
  const errorId = `${inputId}-error`;
  const inputRef = useRef<HTMLInputElement>(null);
  const [file, setFile] = useState<File | null>(null);
  const [dragging, setDragging] = useState(false);
  const [error, setError] = useState('');

  function validate(selected: File | null): boolean {
    if (!selected) {
      return true;
    }

    if (selected.type !== 'application/pdf' && !selected.name.toLowerCase().endsWith('.pdf')) {
      setError('Choose a PDF file.');
      return false;
    }

    if (selected.size > maxKb * 1024) {
      setError(`The PDF must be no larger than ${(maxKb / 1024).toLocaleString()} MB.`);
      return false;
    }

    setError('');
    return true;
  }

  function acceptFile(selected: File | null) {
    if (!selected || !validate(selected)) {
      if (inputRef.current) {
        inputRef.current.value = '';
      }
      setFile(null);
      return;
    }

    setFile(selected);
  }

  function onDrop(event: DragEvent<HTMLLabelElement>) {
    event.preventDefault();
    setDragging(false);
    if (disabled) return;

    const selected = event.dataTransfer.files[0] ?? null;
    if (selected && inputRef.current) {
      const transfer = new DataTransfer();
      transfer.items.add(selected);
      inputRef.current.files = transfer.files;
    }
    acceptFile(selected);
  }

  function clear() {
    if (inputRef.current) {
      inputRef.current.value = '';
    }
    setFile(null);
    setError('');
  }

  return (
    <div className="flex min-w-0 flex-col gap-1.5">
      <span className="text-small font-medium text-ink">
        {label}
        {required && (
          <span className="ml-1 text-danger" aria-hidden="true">
            *
          </span>
        )}
      </span>
      <div className="relative">
        <input
          ref={inputRef}
          id={inputId}
          name={name}
          type="file"
          accept={accept}
          required={required}
          disabled={disabled}
          aria-describedby={error ? errorId : undefined}
          className="peer sr-only"
          onChange={(event) => acceptFile(event.target.files?.[0] ?? null)}
        />
        <label
          htmlFor={inputId}
          onDragOver={(event) => {
            event.preventDefault();
            if (!disabled) setDragging(true);
          }}
          onDragLeave={() => setDragging(false)}
          onDrop={onDrop}
          className={cn(
            'flex cursor-pointer flex-col items-center gap-2 rounded-panel border border-dashed px-4 py-6 text-center transition-colors',
            'peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-focus',
            dragging
              ? 'border-primary bg-primary-soft'
              : 'border-line bg-surface-2/60 hover:border-primary/60 hover:bg-surface-2',
            disabled && 'pointer-events-none opacity-60',
            error && 'border-danger',
          )}
        >
          <span className="flex size-9 items-center justify-center rounded-full border border-line bg-surface text-ink-muted">
            <Icon name="upload" size={17} />
          </span>
          <span className="text-small font-medium text-ink">
            {file ? file.name : 'Choose a PDF or drag it here'}
          </span>
          <span className="text-micro text-ink-muted">
            Up to {(maxKb / 1024).toLocaleString()} MB
          </span>
        </label>
      </div>
      {file && (
        <div className="flex items-center justify-between gap-3 rounded-control border border-line bg-surface-2 px-3 py-2">
          <span className="flex min-w-0 items-center gap-2 text-sm text-ink-muted">
            <Icon name="file" size={14} className="shrink-0" />
            <span className="whitespace-normal break-words">{file.name}</span>
            <span className="shrink-0 tabular-nums">{(file.size / 1024).toFixed(0)} KB</span>
          </span>
          <button
            type="button"
            onClick={clear}
            className="inline-flex items-center gap-1 text-sm text-danger hover:underline cursor-pointer"
          >
            <span className="ml-1">Remove</span>
            <Icon name="trash" size={20} className="shrink-0" />
          </button>
        </div>
      )}
      {error && (
        <p id={errorId} role="alert" className="flex items-center gap-1.5 text-micro text-danger">
          <Icon name="alertCircle" size={13} />
          {error}
        </p>
      )}
    </div>
  );
}
