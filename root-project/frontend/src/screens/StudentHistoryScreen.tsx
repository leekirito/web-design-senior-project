import { useEffect, useState } from 'react';
import { apiRequest, errorText } from '../lib/api';
import { formatDate, formatMinutes } from '../lib/format';
import type { DailyLogHistoryItem } from '../lib/types';
import { DataTable, type DataTableColumn } from '../components/DataTable';
import { EmptyState, ErrorState, InlineAlert, Skeleton } from '../components/Feedback';
import { SelectField, TextField } from '../components/Field';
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

export function StudentHistoryScreen() {
  const [items, setItems] = useState<DailyLogHistoryItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [status, setStatus] = useState<'all' | 'pending' | 'returned' | 'approved'>('all');
  const [week, setWeek] = useState('');
  const [selected, setSelected] = useState<DailyLogHistoryItem | null>(null);
  const [reloadToken, setReloadToken] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    const params = new URLSearchParams({ status });
    if (week) params.set('week', week);
    void apiRequest<{ items: DailyLogHistoryItem[] }>(`/daily-logs?${params.toString()}`, { signal: controller.signal })
      .then((data) => { if (!controller.signal.aborted) { setItems(data.items); setError(''); setSelected((cur) => data.items.find((i) => i.id === cur?.id) ?? data.items[0] ?? null); } })
      .catch((err) => { if (!controller.signal.aborted) setError(errorText(err)); })
      .finally(() => { if (!controller.signal.aborted) setLoading(false); });
    return () => controller.abort();
  }, [status, week, reloadToken]);

  const columns: DataTableColumn<DailyLogHistoryItem>[] = [
    { key: 'date', header: 'Date', cell: (r) => <span className="tabular-nums">{formatDate(r.date)}</span> },
    { key: 'rendered', header: 'Rendered', cell: (r) => r.minutes === null ? '-' : formatMinutes(r.minutes) },
    { key: 'approved', header: 'Approved', cell: (r) => r.review.fully_approved_minutes === null ? '-' : formatMinutes(r.review.fully_approved_minutes) },
    { key: 'status', header: 'Status', cell: (r) => { const s = reviewLabel(r.review.status); return <StatusBadge tone={s.tone}>{s.label}</StatusBadge>; } },
  ];

  return (
    <div className="mx-auto max-w-6xl">
      <PageHeader eyebrow="OJT record" title="Log history" description="Your submitted daily logs and their review outcomes. Only fully approved hours count toward completion." />

      <div className="mt-6 grid gap-6 lg:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]">
        <Panel>
          <SectionHeader title="Daily logs" description="Filter by status or week."
            action={<div className="flex gap-3"><div className="w-40"><SelectField label="Status" value={status} onChange={(e) => setStatus(e.target.value as typeof status)}><option value="all">All</option><option value="pending">Pending</option><option value="returned">Returned</option><option value="approved">Approved</option></SelectField></div><div className="w-44"><TextField label="Week of" type="date" value={week} onChange={(e) => setWeek(e.target.value)} /></div></div>} />
          {loading ? <Skeleton className="h-48" /> : error ? <ErrorState message={error} onRetry={() => setReloadToken((n) => n + 1)} /> : items.length === 0 ? <EmptyState icon="file" title="No logs found" description="Submitted daily logs that match these filters will appear here." /> : <DataTable caption="Daily log history" columns={columns} rows={items} rowKey={(r) => r.id} onRowClick={(r) => setSelected(r)} />}
          {!loading && !error && items.length > 0 && <p className="mt-3 text-micro text-ink-muted">Select a row to see details and reviewer comments.</p>}
        </Panel>

        <Panel>
          <SectionHeader title="Log details" description={selected ? formatDate(selected.date) : 'Select a log.'} action={selected ? <StatusBadge tone={reviewLabel(selected.review.status).tone}>{reviewLabel(selected.review.status).label}</StatusBadge> : undefined} />
          {!selected ? (
            <p className="text-small text-ink-muted">Choose a log to see tasks, learnings, and review decisions.</p>
          ) : (
            <div className="space-y-4">
              <dl className="grid grid-cols-2 gap-3 text-small">
                <div><dt className="text-micro text-ink-muted">Rendered</dt><dd className="text-ink">{selected.minutes === null ? '-' : formatMinutes(selected.minutes)}</dd></div>
                <div><dt className="text-micro text-ink-muted">Approved (counted)</dt><dd className="text-ink">{selected.review.fully_approved_minutes === null ? '-' : formatMinutes(selected.review.fully_approved_minutes)}</dd></div>
              </dl>
              <div className="rounded-md border border-border bg-paper px-4 py-3">
                <p className="text-micro font-medium tracking-[0.06em] text-ink-muted uppercase">Tasks done</p>
                <p className="mt-2 whitespace-pre-wrap text-small text-ink">{selected.daily_log?.tasks_done ?? '—'}</p>
              </div>
              <div className="rounded-md border border-border bg-paper px-4 py-3">
                <p className="text-micro font-medium tracking-[0.06em] text-ink-muted uppercase">Learnings</p>
                <p className="mt-2 whitespace-pre-wrap text-small text-ink">{selected.daily_log?.learnings ?? '—'}</p>
              </div>
              {selected.review.mentor.comment ? <InlineAlert tone={selected.review.mentor.status === 'rejected' ? 'danger' : 'success'} title={`Mentor review${selected.review.mentor.reviewer_name ? ` · ${selected.review.mentor.reviewer_name}` : ''}`}>{selected.review.mentor.comment}</InlineAlert> : <p className="text-small text-ink-muted">Mentor: {selected.review.mentor.status ?? 'pending'}.</p>}
              {selected.review.advisor.comment ? <InlineAlert tone={selected.review.advisor.status === 'rejected' ? 'danger' : 'success'} title={`Advisor review${selected.review.advisor.reviewer_name ? ` · ${selected.review.advisor.reviewer_name}` : ''}`}>{selected.review.advisor.comment}</InlineAlert> : (selected.review.mentor.status === 'approved' ? <p className="text-small text-ink-muted">Advisor: {selected.review.advisor.status ?? 'pending'}.</p> : null)}
            </div>
          )}
        </Panel>
      </div>
    </div>
  );
}
