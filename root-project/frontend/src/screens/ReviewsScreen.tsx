import { useEffect, useState } from 'react';
import { apiRequest, errorText } from '../lib/api';
import type { AuthUser } from '../lib/auth';
import { formatDate, formatMinutes } from '../lib/format';
import type { ReviewQueueItem } from '../lib/types';
import { Button } from '../components/Button';
import { DataTable, type DataTableColumn } from '../components/DataTable';
import { EmptyState, ErrorState, InlineAlert, Skeleton } from '../components/Feedback';
import { SelectField, TextAreaField, TextField } from '../components/Field';
import { PageHeader, Panel, SectionHeader } from '../components/Panel';
import { StatusBadge } from '../components/StatusBadge';

function reviewLabel(status: string) {
  switch (status) {
    case 'approved': return { tone: 'success' as const, label: 'Approved' };
    case 'pending_advisor': return { tone: 'warning' as const, label: 'Pending advisor' };
    case 'mentor_rejected':
    case 'advisor_rejected': return { tone: 'danger' as const, label: 'Returned' };
    default: return { tone: 'warning' as const, label: 'Pending mentor' };
  }
}

export function ReviewsScreen({ user }: { user: AuthUser }) {
  const [items, setItems] = useState<ReviewQueueItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [statusFilter, setStatusFilter] = useState<'pending' | 'returned' | 'approved' | 'all'>('pending');
  const [selected, setSelected] = useState<ReviewQueueItem | null>(null);
  const [reloadToken, setReloadToken] = useState(0);
  const [notice, setNotice] = useState('');
  const [busy, setBusy] = useState(false);
  const [actionError, setActionError] = useState('');

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    void apiRequest<{ items: ReviewQueueItem[] }>(`/reviews/daily-logs?status=${statusFilter}`, { signal: controller.signal })
      .then((data) => { if (!controller.signal.aborted) { setItems(data.items); setError(''); setSelected((cur) => data.items.find((i) => i.id === cur?.id) ?? null); } })
      .catch((err) => { if (!controller.signal.aborted) setError(errorText(err)); })
      .finally(() => { if (!controller.signal.aborted) setLoading(false); });
    return () => controller.abort();
  }, [statusFilter, reloadToken]);

  const step = user.supervisor_type === 'mentor' ? 'mentor' : 'advisor';

  async function submitReview(action: 'approved' | 'rejected', form: FormData) {
    if (!selected) return;
    setBusy(true);
    setActionError('');
    try {
      await apiRequest(`/time-logs/${selected.id}/${step}-review`, {
        method: 'POST',
        body: {
          action,
          comment: String(form.get('comment') ?? ''),
          approved_minutes: form.get('approved_minutes') === '' ? undefined : Number(form.get('approved_minutes')),
        },
      });
      setNotice(action === 'approved' ? 'Log approved.' : 'Log returned to the student with your comment.');
      setReloadToken((n) => n + 1);
    } catch (err) {
      setActionError(errorText(err));
    } finally {
      setBusy(false);
    }
  }

  const columns: DataTableColumn<ReviewQueueItem>[] = [
    { key: 'date', header: 'Date', cell: (r) => <span className="tabular-nums">{formatDate(r.date)}</span> },
    { key: 'student', header: 'Student', cell: (r) => <span className="font-medium text-ink">{r.student?.name ?? 'Student'}</span> },
    { key: 'company', header: 'Company', cell: (r) => r.company?.name ?? '-' },
    { key: 'hours', header: 'Rendered', cell: (r) => r.minutes === null ? '-' : formatMinutes(r.minutes) },
    { key: 'status', header: 'Review', cell: (r) => { const s = reviewLabel(r.review.status); return <StatusBadge tone={s.tone}>{s.label}</StatusBadge>; } },
    { key: 'action', header: '', align: 'right', cell: (r) => <Button size="sm" variant="secondary" onClick={() => setSelected(r)}>Open</Button> },
  ];

  return (
    <div className="mx-auto max-w-6xl">
      <PageHeader eyebrow="Supervisor review" title="Daily log reviews" description="Review submitted daily logs in sequence. Mentors review first; advisors give the final approval." />
      {notice && <div className="mt-5"><InlineAlert tone="success">{notice}</InlineAlert></div>}

      <div className="mt-6 grid gap-6 lg:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]">
        <Panel>
          <SectionHeader title="Queue" description={user.supervisor_type === 'mentor' ? 'Logs waiting for mentor review.' : 'Logs waiting for advisor review.'}
            action={<div className="w-44"><SelectField label="Status" value={statusFilter} onChange={(e) => setStatusFilter(e.target.value as typeof statusFilter)}><option value="pending">Pending mine</option><option value="returned">Returned</option><option value="approved">Approved</option><option value="all">All</option></SelectField></div>} />
          {loading ? <Skeleton className="h-48" /> : error ? <ErrorState message={error} onRetry={() => setReloadToken((n) => n + 1)} /> : items.length === 0 ? <EmptyState icon="file" title="No logs in this view" description="Submitted daily logs that match this filter will appear here." /> : <DataTable caption="Daily log review queue" columns={columns} rows={items} rowKey={(r) => r.id} />}
        </Panel>

        <Panel>
          <SectionHeader title="Review decision" description={selected ? `${selected.student?.name ?? 'Student'} · ${formatDate(selected.date)}` : 'Select a log to review.'} />
          {!selected ? (
            <p className="text-small text-ink-muted">Choose a log from the queue to see tasks, learnings, and record a decision.</p>
          ) : (
            <div className="space-y-4">
              <div className="rounded-md border border-border bg-paper px-4 py-3">
                <p className="text-micro font-medium tracking-[0.06em] text-ink-muted uppercase">Tasks done</p>
                <p className="mt-2 whitespace-pre-wrap text-small text-ink">{selected.daily_log?.tasks_done}</p>
              </div>
              <div className="rounded-md border border-border bg-paper px-4 py-3">
                <p className="text-micro font-medium tracking-[0.06em] text-ink-muted uppercase">Learnings</p>
                <p className="mt-2 whitespace-pre-wrap text-small text-ink">{selected.daily_log?.learnings}</p>
              </div>
              <dl className="grid grid-cols-2 gap-3 text-small">
                <div><dt className="text-micro text-ink-muted">Rendered</dt><dd className="text-ink">{selected.minutes === null ? '-' : formatMinutes(selected.minutes)}</dd></div>
                <div><dt className="text-micro text-ink-muted">Status</dt><dd><StatusBadge tone={reviewLabel(selected.review.status).tone}>{reviewLabel(selected.review.status).label}</StatusBadge></dd></div>
              </dl>
              {selected.review.mentor.comment && <InlineAlert tone={selected.review.mentor.status === 'rejected' ? 'danger' : 'success'} title="Mentor review">{selected.review.mentor.comment}</InlineAlert>}
              {selected.review.advisor.comment && <InlineAlert tone={selected.review.advisor.status === 'rejected' ? 'danger' : 'success'} title="Advisor review">{selected.review.advisor.comment}</InlineAlert>}

              {((step === 'mentor' && selected.can_review_as_mentor) || (step === 'advisor' && selected.can_review_as_advisor)) ? (
                <form className="space-y-4 border-t border-border pt-4" onSubmit={(e) => e.preventDefault()}>
                  <TextField name="approved_minutes" label="Approved minutes" type="number" min={0} max={selected.minutes ?? undefined} defaultValue={selected.minutes ?? 0} hint="Defaults to rendered minutes. Only fully approved hours count toward completion." />
                  <TextAreaField name="comment" label="Comment" rows={3} placeholder={step === 'mentor' ? 'Explain the decision (required for rejection).' : 'Final review comment (required for rejection).'} />
                  {actionError && <InlineAlert tone="danger">{actionError}</InlineAlert>}
                  <div className="flex gap-2">
                    <Button disabled={busy} onClick={(e) => { const form = (e.currentTarget.closest('form') as HTMLFormElement); void submitReview('approved', new FormData(form)); }}>{busy ? 'Saving...' : 'Approve'}</Button>
                    <Button disabled={busy} variant="secondary" onClick={(e) => { const form = (e.currentTarget.closest('form') as HTMLFormElement); void submitReview('rejected', new FormData(form)); }}>Return for revision</Button>
                  </div>
                </form>
              ) : (
                <p className="text-small text-ink-muted border-t border-border pt-4">No action available for your role at this step.</p>
              )}
            </div>
          )}
        </Panel>
      </div>
    </div>
  );
}
