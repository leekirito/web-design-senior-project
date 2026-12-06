import { useState, type FormEvent, type ReactNode } from 'react';
import { errorText } from './lib/api';

export const inputClass =
  'w-full rounded-lg border border-slate-600 bg-slate-950 px-3 py-2 text-sm focus:border-emerald-400 focus:outline-none';
export const buttonClass =
  'self-start rounded-lg bg-emerald-400 px-4 py-2 text-sm font-semibold text-slate-950 hover:bg-emerald-300 disabled:opacity-50';

export function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <label className="flex min-w-0 flex-col gap-1.5 text-sm text-slate-200">
      {label}
      {children}
    </label>
  );
}

export function SaveForm({
  children,
  title,
  onSave,
  resetAfterSave = false,
}: {
  children: ReactNode;
  title: string;
  onSave: (data: FormData) => Promise<void>;
  resetAfterSave?: boolean;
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
      setStatus({ error: false, text: 'Saved.' });
    } catch (error) {
      setStatus({ error: true, text: errorText(error) });
    } finally {
      setSaving(false);
    }
  }

  return (
    <form onSubmit={(event) => void submit(event)}>
      <fieldset disabled={saving} className="flex min-w-0 flex-col gap-4">
        {children}
        <button className={buttonClass}>{saving ? 'Saving…' : title}</button>
        {status && (
          <p
            role={status.error ? 'alert' : 'status'}
            className={status.error ? 'text-sm text-rose-300' : 'text-sm text-emerald-300'}
          >
            {status.text}
          </p>
        )}
      </fieldset>
    </form>
  );
}
