import { useEffect, useState } from 'react';
import { apiRequest, downloadFile, errorText } from '../lib/api';
import type { AuthUser } from '../lib/auth';
import { documentTypeLabel, formatDate, formatFileSize } from '../lib/format';
import type { DocumentList, OjtDocument } from '../lib/types';
import { Button } from '../components/Button';
import { DataTable, type DataTableColumn } from '../components/DataTable';
import { EmptyState, ErrorState, InlineAlert, Skeleton } from '../components/Feedback';
import { TextAreaField, TextField } from '../components/Field';
import { FileDropzone } from '../components/FileDropzone';
import { Icon } from '../components/Icon';
import { PageHeader, Panel, SectionHeader } from '../components/Panel';
import { SaveForm } from '../components/SaveForm';
import { StatusBadge } from '../components/StatusBadge';

function reviewMeta(status: OjtDocument['review_status']) {
  switch (status) {
    case 'approved':
      return { tone: 'success' as const, label: 'Approved' };
    case 'rejected':
      return { tone: 'danger' as const, label: 'Returned' };
    default:
      return { tone: 'warning' as const, label: 'Submitted' };
  }
}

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
  const [selected, setSelected] = useState<OjtDocument | null>(null);
  const [reviewBusy, setReviewBusy] = useState(false);
  const [reviewError, setReviewError] = useState('');
  const [reviewNotice, setReviewNotice] = useState('');

  useEffect(() => {
    const controller = new AbortController();

    void apiRequest<DocumentList>('/documents', { signal: controller.signal })
      .then((data) => {
        if (!controller.signal.aborted) {
          setList(data);
          setError('');
          setSelected((current) => data.documents.find((d) => d.id === current?.id) ?? current);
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
      await downloadFile(`/documents/${document.id}/download`, document.original_name);
      setDownloadNotice(`${document.original_name} downloaded.`);
    } catch (failure) {
      setDownloadError(errorText(failure));
    } finally {
      setDownloading(null);
    }
  }

  async function submitReview(action: 'approved' | 'rejected', form: FormData) {
    if (!selected) return;
    setReviewBusy(true);
    setReviewError('');
    setReviewNotice('');
    try {
      const result = await apiRequest<{ document: OjtDocument }>(
        `/documents/${selected.id}/review`,
        {
          method: 'PATCH',
          body: {
            review_status: action,
            review_comment: String(form.get('review_comment') ?? ''),
          },
        },
      );
      setList((current) =>
        current
          ? {
              ...current,
              documents: current.documents.map((d) =>
                d.id === result.document.id ? result.document : d,
              ),
            }
          : current,
      );
      setSelected(result.document);
      setReviewNotice(
        action === 'approved' ? 'Document approved.' : 'Document returned with comments.',
      );
    } catch (failure) {
      setReviewError(errorText(failure));
    } finally {
      setReviewBusy(false);
    }
  }

  const documents = list?.documents ?? [];
  const canReview = user.role === 'admin' || user.role === 'supervisor';

  const columns: DataTableColumn<OjtDocument>[] = [
    {
      key: 'file',
      header: 'File',
      cell: (document) => (
        <button
          type="button"
          className="flex min-w-0 items-center gap-2.5 text-left"
          onClick={() => setSelected(document)}
        >
          <span className="flex size-8 shrink-0 items-center justify-center rounded-control border border-line bg-surface-2 text-ink-muted">
            <Icon name="file" size={15} />
          </span>
          <span className="min-w-0">
            <span className="block whitespace-normal break-words font-medium text-ink">
              {document.original_name}
            </span>
            <span className="block text-micro text-ink-muted">PDF</span>
          </span>
        </button>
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
    {
      key: 'status',
      header: 'Status',
      cell: (document) => {
        const meta = reviewMeta(document.review_status);
        return <StatusBadge tone={meta.tone}>{meta.label}</StatusBadge>;
      },
    },
    ...(user.role !== 'student'
      ? [
          {
            key: 'student',
            header: 'Student',
            hideBelow: 'md' as const,
            cell: (document: OjtDocument) => (
              <span className="whitespace-nowrap tabular-nums text-ink">{document.placement?.student?.name ?? '-'}</span>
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
        <span className="whitespace-nowrap tabular-nums text-ink">{formatFileSize(document.size)}</span>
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
            title="Upload a weekly report"
            description={`PDF up to ${(list.max_file_kb / 1024).toLocaleString()} MB. Upload milestone files from Milestones.`}
          />
          <div className="mt-4">
            <SaveForm
              title="Upload PDF"
              submitLabel="Upload PDF"
              successMessage="Document uploaded."
              hideHeading
              resetAfterSave
              actionsAlign="end"
              onSave={async (data) => {
                data.set('type', 'weekly_report');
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
                <TextField
                  label="Report week"
                  name="report_week"
                  type="date"
                  hint="Choose any date in the report week. Leave blank to use the current placement week."
                />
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
            {reviewNotice && <InlineAlert tone="success">{reviewNotice}</InlineAlert>}
          </div>

          <div className="grid gap-5 xl:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)]">
            <DataTable
              caption="Weekly reports and milestone documents with type, status, student, upload date, and size"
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

            <Panel>
              <SectionHeader
                title="Submission details"
                description={
                  selected
                    ? selected.original_name
                    : 'Select a document to see its status and reviewer comments.'
                }
                action={
                  selected ? (
                    <StatusBadge tone={reviewMeta(selected.review_status).tone}>
                      {reviewMeta(selected.review_status).label}
                    </StatusBadge>
                  ) : undefined
                }
              />
              {!selected ? (
                <p className="text-small text-ink-muted mt-3">Choose a file from the list.</p>
              ) : (
                <div className="space-y-4">
                  <dl className="grid gap-3 text-small">
                    <div className="flex items-baseline justify-between gap-4">
                      <dt className="text-ink-muted">Type</dt>
                      <dd className="font-medium text-ink">{documentTypeLabel(selected.type)}</dd>
                    </div>
                    <div className="flex items-baseline justify-between gap-4">
                      <dt className="text-ink-muted">Uploaded</dt>
                      <dd className="font-medium text-ink tabular-nums">
                        {formatDate(selected.created_at)}
                      </dd>
                    </div>
                    <div className="flex items-baseline justify-between gap-4">
                      <dt className="text-ink-muted">Reviewer</dt>
                      <dd className="font-medium text-ink">
                        {selected.reviewer?.name ?? 'Not reviewed yet'}
                      </dd>
                    </div>
                  </dl>

                  {selected.review_comment ? (
                    <div className="rounded-md border border-border bg-paper px-4 py-3">
                      <p className="text-micro font-medium tracking-[0.06em] text-ink-muted uppercase">
                        Reviewer comment
                      </p>
                      <p className="mt-2 whitespace-pre-wrap text-small text-ink">
                        {selected.review_comment}
                      </p>
                    </div>
                  ) : (
                    <InlineAlert tone="info">
                      {selected.review_status === 'approved'
                        ? 'Approved with no comment.'
                        : 'No reviewer comment yet.'}
                    </InlineAlert>
                  )}

                  {canReview && (
                    <form
                      className="space-y-4 border-t border-border pt-4"
                      onSubmit={(e) => e.preventDefault()}
                    >
                      <TextAreaField
                        name="review_comment"
                        label="Reviewer comment"
                        rows={4}
                        defaultValue={selected.review_comment ?? ''}
                        placeholder="Explain what needs to be fixed (required when returning)."
                      />
                      {reviewError && <InlineAlert tone="danger">{reviewError}</InlineAlert>}
                      <div className="flex gap-2">
                        <Button
                          disabled={reviewBusy}
                          onClick={(e) => {
                            const form = e.currentTarget.closest('form') as HTMLFormElement;
                            void submitReview('approved', new FormData(form));
                          }}
                        >
                          {reviewBusy ? 'Saving…' : 'Approve'}
                        </Button>
                        <Button
                          disabled={reviewBusy}
                          variant="secondary"
                          onClick={(e) => {
                            const form = e.currentTarget.closest('form') as HTMLFormElement;
                            void submitReview('rejected', new FormData(form));
                          }}
                        >
                          Return with comment
                        </Button>
                      </div>
                    </form>
                  )}
                </div>
              )}
            </Panel>
          </div>
        </>
      )}
    </div>
  );
}
