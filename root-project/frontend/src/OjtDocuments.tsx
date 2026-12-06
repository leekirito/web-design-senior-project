import { useEffect, useState } from 'react';
import { Field, SaveForm, inputClass } from './OjtForm';
import { apiRequest, errorText } from './lib/api';

interface OjtDocument {
  id: number;
  original_name: string;
  type: 'weekly_report' | 'milestone';
  placement?: { student: { name: string } };
}

interface DocumentList {
  max_file_kb: number;
  documents: OjtDocument[];
}

export function OjtDocuments({ canUpload }: { canUpload: boolean }) {
  const [list, setList] = useState<DocumentList | null>(null);
  const [error, setError] = useState('');
  const [downloading, setDownloading] = useState<number | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    void apiRequest<DocumentList>('/documents', { signal: controller.signal })
      .then(setList)
      .catch((failure: unknown) => {
        if (!controller.signal.aborted) setError(errorText(failure));
      });
    return () => controller.abort();
  }, []);

  async function download(document: OjtDocument) {
    setError('');
    setDownloading(document.id);
    try {
      const blob = await apiRequest<Blob>('/documents/' + document.id + '/download', {
        responseType: 'blob',
      });
      const url = URL.createObjectURL(blob);
      const link = window.document.createElement('a');
      link.href = url;
      link.download = document.original_name;
      link.click();
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch (failure) {
      setError(errorText(failure));
    } finally {
      setDownloading(null);
    }
  }

  return (
    <section className="flex flex-col gap-4">
      <h2 className="text-lg font-semibold">Documents</h2>
      {error && (
        <p role="alert" className="text-sm text-rose-300">
          {error}
        </p>
      )}
      {!list && !error && <p role="status">Loading documents…</p>}
      {canUpload && list && (
        <div className="rounded-xl border border-slate-700 p-4">
          <SaveForm
            title="Upload PDF"
            resetAfterSave
            onSave={async (body) => {
              const uploaded = await apiRequest<OjtDocument>('/documents', {
                method: 'POST',
                body,
              });
              setList(
                (current) => current && { ...current, documents: [uploaded, ...current.documents] },
              );
            }}
          >
            <div className="grid gap-3 sm:grid-cols-2">
              <Field label="Document type">
                <select name="type" className={inputClass}>
                  <option value="weekly_report">Weekly report</option>
                  <option value="milestone">Milestone file</option>
                </select>
              </Field>
              <Field label={'PDF (up to ' + (list.max_file_kb / 1024).toLocaleString() + ' MB)'}>
                <input
                  name="file"
                  type="file"
                  accept=".pdf,application/pdf"
                  required
                  className={inputClass}
                />
              </Field>
            </div>
          </SaveForm>
        </div>
      )}
      {list?.documents.length === 0 && (
        <p className="text-sm text-slate-300">No PDFs uploaded yet.</p>
      )}
      {list && list.documents.length > 0 && (
        <ul className="divide-y divide-slate-700 rounded-xl border border-slate-700">
          {list.documents.map((document) => (
            <li key={document.id} className="flex items-center justify-between gap-3 p-3">
              <div className="min-w-0">
                <p className="break-words text-sm">{document.original_name}</p>
                <p className="text-sm text-slate-400">
                  {document.placement?.student.name ? document.placement.student.name + ' · ' : ''}
                  {document.type === 'weekly_report' ? 'Weekly report' : 'Milestone file'}
                </p>
              </div>
              <button
                type="button"
                disabled={downloading !== null}
                onClick={() => void download(document)}
                className="text-sm font-medium text-emerald-300 underline disabled:opacity-50"
              >
                {downloading === document.id ? 'Downloading…' : 'Download'}
              </button>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
