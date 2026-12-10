import { useEffect, useState } from 'react';
import { apiRequest, errorText } from '../lib/api';
import { formatDate, formatMinutes } from '../lib/format';
import type { DailyLogHistoryItem } from '../lib/types';
import { DataTable, type DataTableColumn } from '../components/DataTable';
import { EmptyState, ErrorState, InlineAlert, Skeleton } from '../components/Feedback';
import { SelectField, TextAreaField, TextField } from '../components/Field';
import { PageHeader, Panel, SectionHeader } from '../components/Panel';
import { StatusBadge } from '../components/StatusBadge';
import { SaveForm } from '../components/SaveForm';
import type { MilestoneList } from './MilestonesScreen';

function inWeek(date: string | null, week: string) {
  if (!date || !week) return Boolean(date);
  const offset = (value: string) => {
    const day = new Date(value + 'T00:00:00Z');
    return Math.floor(day.getTime() / 86400000 - ((day.getUTCDay() + 6) % 7));
  };
  return offset(date) === offset(week);
}

function reviewLabel(status: string) {
  switch (status) {
    case 'approved':
      return { tone: 'success' as const, label: 'Approved' };
    case 'pending_advisor':
      return { tone: 'warning' as const, label: 'Pending advisor' };
    case 'mentor_rejected':
    case 'advisor_rejected':
      return { tone: 'danger' as const, label: 'Returned' };
    default:
      return { tone: 'warning' as const, label: 'Pending mentor' };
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
  const [milestones, setMilestones] = useState<MilestoneList | null>(null);
  const [gradeError, setGradeError] = useState('');

  useEffect(() => {
    const controller = new AbortController();
    void apiRequest<MilestoneList>('/milestones', { signal: controller.signal })
      .then((result) => {
        if (!controller.signal.aborted) setMilestones(result);
      })
      .catch((failure: unknown) => {
        if (!controller.signal.aborted) setGradeError(errorText(failure));
      });
    return () => controller.abort();
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    const params = new URLSearchParams({ status });
    if (week) params.set('week', week);
    void apiRequest<{ items: DailyLogHistoryItem[] }>(`/daily-logs?${params.toString()}`, {
      signal: controller.signal,
    })
      .then((data) => {
        if (!controller.signal.aborted) {
          setItems(data.items);
          setError('');
          setSelected((cur) => data.items.find((i) => i.id === cur?.id) ?? data.items[0] ?? null);
        }
      })
      .catch((err) => {
        if (!controller.signal.aborted) setError(errorText(err));
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, [status, week, reloadToken]);

  const columns: DataTableColumn<DailyLogHistoryItem>[] = [
    {
      key: 'date',
      header: 'Date',
      cell: (r) => <span className="tabular-nums">{formatDate(r.date)}</span>,
    },
    {
      key: 'rendered',
      header: 'Rendered',
      cell: (r) => (r.minutes === null ? '-' : formatMinutes(r.minutes)),
    },
    {
      key: 'approved',
      header: 'Approved',
      cell: (r) =>
        r.review.fully_approved_minutes === null
          ? '-'
          : formatMinutes(r.review.fully_approved_minutes),
    },
    {
      key: 'status',
      header: 'Status',
      cell: (r) => {
        const s = reviewLabel(r.review.status);
        return <StatusBadge tone={s.tone}>{s.label}</StatusBadge>;
      },
    },
  ];

  return (
    <div className="mx-auto max-w-6xl">
      <PageHeader
        eyebrow="OJT record"
        title="History"
        description="Daily logs, review outcomes, and posted milestone grades."
      />

      <div className="mt-6 grid gap-6 lg:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)] *:min-w-0">
        <Panel>
          <SectionHeader
            title="Daily logs"
            description="Filter by status or week."
            action={
              <div className="flex w-full flex-wrap gap-3 sm:w-auto">
                <div className="min-w-0 w-full sm:w-40">
                  <SelectField
                    label="Status"
                    value={status}
                    onChange={(e) => setStatus(e.target.value as typeof status)}
                  >
                    <option value="all">All</option>
                    <option value="pending">Pending</option>
                    <option value="returned">Returned</option>
                    <option value="approved">Approved</option>
                  </SelectField>
                </div>
                <div className="min-w-0 w-full sm:w-44">
                  <TextField
                    label="Week of"
                    type="date"
                    value={week}
                    onChange={(e) => setWeek(e.target.value)}
                  />
                </div>
              </div>
            }
          />
          {loading ? (
            <Skeleton className="h-48" />
          ) : error ? (
            <ErrorState message={error} onRetry={() => setReloadToken((n) => n + 1)} />
          ) : items.length === 0 ? (
            <EmptyState
              icon="file"
              title="No logs found"
              description="Submitted daily logs that match these filters will appear here."
            />
          ) : (
            <DataTable
              caption="Daily log history"
              columns={columns}
              rows={items}
              rowKey={(r) => r.id}
              onRowClick={(r) => setSelected(r)}
            />
          )}
          {!loading && !error && items.length > 0 && (
            <p className="mt-3 text-micro text-ink-muted">
              Select a row to see details and reviewer comments.
            </p>
          )}
        </Panel>

        <Panel>
          <SectionHeader
            title="Log details"
            description={selected ? formatDate(selected.date) : 'Select a log.'}
            action={
              selected ? (
                <StatusBadge tone={reviewLabel(selected.review.status).tone}>
                  {reviewLabel(selected.review.status).label}
                </StatusBadge>
              ) : undefined
            }
          />
          {!selected ? (
            <p className="text-small text-ink-muted mt-3">
              Choose a log to see tasks, learnings, and review decisions.
            </p>
          ) : (
            <div className="space-y-4">
              <dl className="grid grid-cols-2 gap-3 text-small mt-3">
                <div>
                  <dt className="text-micro text-ink-muted">Rendered</dt>
                  <dd className="text-ink">
                    {selected.minutes === null ? '-' : formatMinutes(selected.minutes)}
                  </dd>
                </div>
                <div>
                  <dt className="text-micro text-ink-muted">Approved (counted)</dt>
                  <dd className="text-ink">
                    {selected.review.fully_approved_minutes === null
                      ? '-'
                      : formatMinutes(selected.review.fully_approved_minutes)}
                  </dd>
                </div>
              </dl>
              {selected.is_manual && (
                <InlineAlert tone="info">Hours credited by a supervisor.</InlineAlert>
              )}
              <div className="rounded-md border border-border bg-paper px-4 py-3">
                <p className="text-micro font-medium tracking-[0.06em] text-ink-muted uppercase">
                  Tasks done
                </p>
                <p className="mt-2 whitespace-pre-wrap text-small text-ink">
                  {selected.daily_log?.tasks_done ?? '—'}
                </p>
              </div>
              <div className="rounded-md border border-border bg-paper px-4 py-3">
                <p className="text-micro font-medium tracking-[0.06em] text-ink-muted uppercase">
                  Learnings
                </p>
                <p className="mt-2 whitespace-pre-wrap text-small text-ink">
                  {selected.daily_log?.learnings ?? '—'}
                </p>
              </div>
              {selected.review.mentor.comment ? (
                <InlineAlert
                  tone={selected.review.mentor.status === 'rejected' ? 'danger' : 'success'}
                  title={`Mentor review${selected.review.mentor.reviewer_name ? ` · ${selected.review.mentor.reviewer_name}` : ''}`}
                >
                  {selected.review.mentor.comment}
                </InlineAlert>
              ) : (
                <p className="text-small text-ink-muted">
                  Mentor: {selected.review.mentor.status ?? 'pending'}.
                </p>
              )}
              {selected.review.advisor.comment ? (
                <InlineAlert
                  tone={selected.review.advisor.status === 'rejected' ? 'danger' : 'success'}
                  title={`Advisor review${selected.review.advisor.reviewer_name ? ` · ${selected.review.advisor.reviewer_name}` : ''}`}
                >
                  {selected.review.advisor.comment}
                </InlineAlert>
              ) : selected.review.mentor.status === 'approved' ? (
                <p className="text-small text-ink-muted">
                  Advisor: {selected.review.advisor.status ?? 'pending'}.
                </p>
              ) : null}
              {!selected.is_manual &&
                selected.daily_log &&
                (selected.review.status === 'mentor_rejected' ||
                  selected.review.status === 'advisor_rejected') && (
                  <SaveForm
                    key={selected.id}
                    title="Revise returned log"
                    submitLabel="Resubmit log"
                    onSave={async (data) => {
                      await apiRequest('/attendance/' + selected.id + '/daily-log', {
                        method: 'PUT',
                        body: Object.fromEntries(data),
                      });
                      setReloadToken((value) => value + 1);
                    }}
                  >
                    <TextAreaField
                      name="tasks_done"
                      label="Tasks done"
                      defaultValue={selected.daily_log.tasks_done}
                      required
                      maxLength={5000}
                    />
                    <TextAreaField
                      name="learnings"
                      label="Learnings"
                      defaultValue={selected.daily_log.learnings}
                      required
                      maxLength={5000}
                    />
                  </SaveForm>
                )}
            </div>
          )}
        </Panel>
      </div>
      {(status === 'all' || status === 'approved') && (
        <Panel className="mt-6 space-y-4">
          <SectionHeader title="Posted grades" />
          {gradeError && <InlineAlert tone="danger">{gradeError}</InlineAlert>}
          {milestones?.items.flatMap((milestone) =>
            milestone.submissions
              .filter((submission) => submission.posted && inWeek(submission.posted_date, week))
              .map((submission) => (
                <div
                  key={submission.id}
                  className="rounded-panel border border-line p-4 text-small text-ink"
                >
                  <p className="font-semibold">
                    {milestone.title} · {submission.score} / {submission.rubric.max_score}
                  </p>
                  {submission.posted_date && (
                    <p className="text-ink-muted">{formatDate(submission.posted_date)}</p>
                  )}
                  {submission.feedback && (
                    <p className="mt-1 whitespace-pre-wrap">{submission.feedback}</p>
                  )}
                </div>
              )),
          )}
          {milestones &&
            !milestones.items.some((item) =>
              item.submissions.some(
                (submission) => submission.posted && inWeek(submission.posted_date, week),
              ),
            ) && <p className="text-small text-ink-muted">No posted grades for this view.</p>}
        </Panel>
      )}
    </div>
  );
}
