import { useEffect, useState } from 'react';
import { apiRequest, errorText } from '../lib/api';
import type { AuthUser } from '../lib/auth';
import { documentTypeLabel, formatDate, formatFileSize } from '../lib/format';
import type { DocumentList, OjtDocument } from '../lib/types';
import { Button } from '../components/Button';
import { DataTable, type DataTableColumn } from '../components/DataTable';
import { EmptyState, ErrorState, InlineAlert, Skeleton } from '../components/Feedback';
import { SelectField } from '../components/Field';
import { FileDropzone } from '../components/FileDropzone';
import { Icon } from '../components/Icon';
import { PageHeader, Panel, SectionHeader } from '../components/Panel';
import { SaveForm } from '../components/SaveForm';
import { StatusBadge } from '../components/StatusBadge';

export function DocumentsScreen({
  user,
  canUpload,
  uploadBlockedReason,
}: {
  user: AuthUser;
  canUpload: boolean;
  uploadBlockedReason?: string;
}) {
  const [list, setList] = useState<DocumentList | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [reloadToken, setReloadToken] = useState(0);
  const [downloading, setDownloading] = useState<number | null>(null);
  const [downloadError, setDownloadError] = useState('');
  const [downloadNotice, setDownloadNotice] = useState('');
  const [uploadKey, setUploadKey] = useState(0);

  useEffect(() => {
    const controller = new AbortController();

    void apiRequest<DocumentList>('/documents', { signal: controller.signal })
      .then((data) => {
        if (!controller.signal.aborted) {
          setList(data);
          setError('');
        }
      })
      .catch((failure: unknown) => {
        if (!controller.signal.aborted) setError(errorText(failure));
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });

    return () => controller.abort();
  }, [reloadToken]);

  function reload() {
    setLoading(true);
    setReloadToken((token) => token + 1);
  }

  async function download(document: OjtDocument) {
    setDownloading(document.id);
    setDownloadError('');
    setDownloadNotice('');

    try {
      const blob = await apiRequest<Blob>(`/documents/${document.id}/download`, {
        responseType: 'blob',
      });
      const url = URL.createObjectURL(blob);
      const link = window.document.createElement('a');
      link.href = url;
      link.download = document.original_name;
      link.click();
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
      setDownloadNotice(`${document.original_name} downloaded.`);
    } catch (failure) {
      setDownloadError(errorText(failure));
    } finally {
      setDownloading(null);
    }
  }

  const documents = list?.documents ?? [];

  const columns: DataTableColumn<OjtDocument>[] = [
    {
      key: 'file',
      header: 'File',
      cell: (document) => (
        <div className="flex min-w-0 items-center gap-2.5">
          <span className="flex size-8 shrink-0 items-center justify-center rounded-control border border-line bg-surface-2 text-ink-muted">
            <Icon name="file" size={15} />
          </span>
          <span className="min-w-0">
            <span className="block max-w-72 truncate font-medium text-ink">
              {document.original_name}
            </span>
            <span className="block text-micro text-ink-muted">PDF</span>
          </span>
        </div>
      ),
    },
    {
      key: 'type',
      header: 'Type',
      cell: (document) => (
        <StatusBadge tone={document.type === 'weekly_report' ? 'info' : 'neutral'} icon="file">
          {documentTypeLabel(document.type)}
        </StatusBadge>
      ),
    },
    ...(user.role !== 'student'
      ? [
          {
            key: 'student',
            header: 'Student',
            hideBelow: 'md' as const,
            cell: (document: OjtDocument) => (
              <span className="text-ink">{document.placement?.student.name ?? '—'}</span>
            ),
          },
        ]
      : []),
    {
      key: 'uploaded',
      header: 'Uploaded',
      hideBelow: 'md',
      cell: (document) => (
        <span className="whitespace-nowrap tabular-nums text-ink">
          {formatDate(document.created_at)}
        </span>
      ),
    },
    {
      key: 'size',
      header: 'Size',
      align: 'right',
      hideBelow: 'md',
      cell: (document) => (
        <span className="tabular-nums text-ink">{formatFileSize(document.size)}</span>
      ),
    },
  ];

  return (
    <div className="flex flex-col gap-5">
      <PageHeader
        title="Documents"
        description={
          loading
            ? 'Loading document records…'
            : `${documents.length} ${documents.length === 1 ? 'PDF' : 'PDFs'} on file · Weekly reports and milestones`
        }
        actions={
          <Button
            variant="secondary"
            size="sm"
            leadingIcon="refresh"
            loading={loading}
            onClick={reload}
          >
            Refresh
          </Button>
        }
      />

      {user.role === 'student' && canUpload && list && (
        <Panel>
          <SectionHeader
            title="Upload a document"
            description={`Weekly report or milestone PDF, up to ${(list.max_file_kb / 1024).toLocaleString()} MB.`}
          />
          <div className="mt-4">
            <SaveForm
              title="Upload PDF"
              submitLabel="Upload PDF"
              successMessage="Document uploaded."
              hideHeading
              resetAfterSave
              onSave={async (data) => {
                const uploaded = await apiRequest<OjtDocument>('/documents', {
                  method: 'POST',
                  body: data,
                });
                setList((current) =>
                  current ? { ...current, documents: [uploaded, ...current.documents] } : current,
                );
                setUploadKey((key) => key + 1);
              }}
            >
              <div className="grid gap-4 sm:grid-cols-[minmax(0,14rem)_minmax(0,1fr)] sm:items-start">
                <SelectField
                  label="Document type"
                  name="type"
                  defaultValue="weekly_report"
                  required
                >
                  <option value="weekly_report">Weekly report</option>
                  <option value="milestone">Milestone file</option>
                </SelectField>
                <FileDropzone
                  key={uploadKey}
                  name="file"
                  label="PDF file"
                  maxKb={list.max_file_kb}
                  required
                />
              </div>
            </SaveForm>
          </div>
        </Panel>
      )}

      {user.role === 'student' && !canUpload && uploadBlockedReason && (
        <InlineAlert tone="info" title="Uploads unavailable">
          {uploadBlockedReason}
        </InlineAlert>
      )}

      {user.role === 'student' && canUpload && !list && !error && (
        <Panel>
          <Skeleton className="h-4 w-40" />
          <Skeleton className="mt-3 h-20 w-full" />
        </Panel>
      )}

      {error && !list ? (
        <ErrorState message={error} onRetry={reload} />
      ) : (
        <>
          <div aria-live="polite" className="flex flex-col gap-2">
            {downloadNotice && <InlineAlert tone="success">{downloadNotice}</InlineAlert>}
            {downloadError && (
              <InlineAlert tone="danger" title="Download failed">
                {downloadError}
              </InlineAlert>
            )}
          </div>

          <DataTable
            caption="Weekly reports and milestone documents with type, student, upload date, and size"
            columns={columns}
            rows={documents}
            rowKey={(document) => document.id}
            loading={loading}
            error={error}
            onRetry={reload}
            skeletonRows={3}
            mobileTitle={(document) => document.original_name}
            actions={(document) => (
              <Button
                variant="secondary"
                size="sm"
                leadingIcon="download"
                loading={downloading === document.id}
                onClick={() => void download(document)}
              >
                Download
              </Button>
            )}
            empty={
              <EmptyState
                icon="file"
                title="No documents yet"
                description={
                  canUpload
                    ? 'Upload the first weekly report or milestone PDF using the form above.'
                    : 'Weekly reports and milestone files will appear here once they are uploaded.'
                }
              />
            }
          />
        </>
      )}
    </div>
  );
}
