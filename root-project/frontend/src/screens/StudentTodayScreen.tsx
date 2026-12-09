import { useEffect, useState } from 'react';
import { apiRequest, errorText } from '../lib/api';
import { formatClock, formatDate, formatMinutes, formatShift, formatTime } from '../lib/format';
import type {
  AttendanceRecord,
  AttendanceState,
  DailyLogContext,
  DailyLogEntry,
  Placement,
} from '../lib/types';
import { Button } from '../components/Button';
import { EmptyState, ErrorState, InlineAlert, Skeleton } from '../components/Feedback';
import { TextAreaField } from '../components/Field';
import { PageHeader, Panel, SectionHeader } from '../components/Panel';
import { ProgressBar } from '../components/ProgressBar';
import { SaveForm } from '../components/SaveForm';
import { StatusBadge } from '../components/StatusBadge';

const statusMeta = {
  clocked_in: { tone: 'warning', label: 'Clocked in' },
  clocked_out: { tone: 'success', label: 'Clocked out' },
  missed_clock_out: { tone: 'warning', label: 'Missed clock-out' },
} as const;

const reviewMeta = {
  not_submitted: { tone: 'neutral', label: 'Not submitted' },
  pending_mentor: { tone: 'warning', label: 'Pending mentor review' },
  mentor_rejected: { tone: 'danger', label: 'Returned by mentor' },
  pending_advisor: { tone: 'warning', label: 'Pending advisor review' },
  advisor_rejected: { tone: 'danger', label: 'Returned by advisor' },
  approved: { tone: 'success', label: 'Approved' },
} as const;

function useManilaClock() {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const id = window.setInterval(() => setNow(new Date()), 1000);
    return () => window.clearInterval(id);
  }, []);
  return now;
}

export function StudentTodayScreen({
  placement,
  isLoading,
  error,
}: {
  placement: Placement | null;
  isLoading: boolean;
  error: string;
}) {
  const [attendance, setAttendance] = useState<AttendanceState | null>(null);
  const [attendanceLoading, setAttendanceLoading] = useState(false);
  const [attendanceError, setAttendanceError] = useState('');
  const [actionPending, setActionPending] = useState(false);
  const [actionError, setActionError] = useState('');
  const [notice, setNotice] = useState('');
  const [reloadToken, setReloadToken] = useState(0);
  const clock = useManilaClock();

  useEffect(() => {
    if (!placement) {
      setAttendance(null);
      return;
    }

    const controller = new AbortController();
    setAttendanceLoading(true);
    setAttendanceError('');

    void apiRequest<AttendanceState>('/attendance', { signal: controller.signal })
      .then((data) => {
        if (!controller.signal.aborted) setAttendance(data);
      })
      .catch((err) => {
        if (!controller.signal.aborted) setAttendanceError(errorText(err));
      })
      .finally(() => {
        if (!controller.signal.aborted) setAttendanceLoading(false);
      });

    return () => controller.abort();
  }, [placement, reloadToken]);

  async function handleClockAction() {
    if (!placement) return;
    const wasOpen = record?.status === 'clocked_in';
    setActionPending(true);
    setActionError('');
    setNotice('');

    try {
      const next = await apiRequest<AttendanceRecord>(
        wasOpen ? `/attendance/${record?.id}/clock-out` : '/attendance/clock-in',
        { method: 'POST' },
      );
      setAttendance((current) => ({
        ...(current ?? {
          clock_in_blocked_reason: null,
          daily_log: null,
          hours_summary: undefined,
        }),
        record: next,
      }));
      setNotice(wasOpen ? 'Clock-out recorded. Your day is closed.' : 'Clock-in recorded.');
      setReloadToken((value) => value + 1);
    } catch (err) {
      setActionError(errorText(err));
    } finally {
      setActionPending(false);
    }
  }

  async function handleSaveDailyLog(data: FormData) {
    const context = attendance?.daily_log;
    if (!context) return;

    const result = await apiRequest<{ entry: DailyLogEntry; review?: DailyLogContext['review'] }>(
      `/attendance/${context.time_log_id}/daily-log`,
      {
        method: 'PUT',
        body: {
          tasks_done: data.get('tasks_done'),
          learnings: data.get('learnings'),
        },
      },
    );

    setAttendance((current) =>
      current?.daily_log
        ? {
            ...current,
            daily_log: {
              ...current.daily_log,
              locked: false,
              entry: result.entry,
              review: result.review ?? current.daily_log.review,
            },
          }
        : current,
    );
  }

  if (isLoading) {
    return (
      <div className="mx-auto max-w-6xl">
        <Skeleton className="h-10 w-56" />
        <Skeleton className="mt-6 h-80" />
      </div>
    );
  }

  if (error) {
    return (
      <div className="mx-auto max-w-4xl">
        <PageHeader eyebrow="Today" title="Today’s record" />
        <div className="mt-6">
          <ErrorState title="Could not load your record" message={error} />
        </div>
      </div>
    );
  }

  if (!placement) {
    return (
      <div className="mx-auto max-w-4xl">
        <PageHeader
          eyebrow="Today"
          title="Today’s record"
          description="Attendance and daily logs are recorded against your OJT placement."
        />
        <div className="mt-6">
          <EmptyState
            icon="clock"
            title="No placement on record"
            description="A placement needs to exist before attendance and daily logs can be recorded. Your administrator can set this up."
          />
        </div>
      </div>
    );
  }

  const record = attendance?.record ?? null;
  const logContext = attendance?.daily_log ?? null;
  const review = logContext?.review;
  const isOpen = record?.status === 'clocked_in';
  const isClosed = record?.status === 'clocked_out' || record?.status === 'missed_clock_out';
  const blockedReason = !isOpen ? (attendance?.clock_in_blocked_reason ?? null) : null;
  const clockInDisabled =
    actionPending || attendanceLoading || !attendance || isOpen || blockedReason !== null;
  const clockOutDisabled = actionPending || attendanceLoading || !isOpen || isClosed;
  const elapsedMinutes = isOpen
    ? record.clock_in
      ? Math.max(0, Math.floor((clock.getTime() - new Date(record.clock_in).getTime()) / 60000))
      : 0
    : (record?.minutes ?? null);
  const summary = attendance?.hours_summary;
  const weekday = new Intl.DateTimeFormat('en-PH', {
    weekday: 'long',
    month: 'long',
    day: 'numeric',
    timeZone: 'Asia/Manila',
  }).format(clock);
  const requiredMinutes = summary?.required_minutes ?? null;
  const approvedMinutes = summary?.approved_minutes ?? 0;
  const pendingMinutes = summary?.pending_approval_minutes ?? 0;
  const completionPercent = summary?.completion_percent ?? 0;
  const remainingMinutes =
    requiredMinutes === null ? null : Math.max(0, requiredMinutes - approvedMinutes);

  return (
    <div className="mx-auto max-w-6xl">
      <PageHeader
        eyebrow={weekday}
        title="Today’s record"
        description={`${placement.company.name} · ${placement.student_no} · Shift ${formatShift(placement.shift_start, placement.shift_end)}`}
        actions={
          <div className="text-right">
            <p className="text-data-lg font-medium text-ink tabular-nums">{formatClock(clock)}</p>
            <p className="text-micro text-ink-muted">Asia/Manila</p>
          </div>
        }
      />

      {notice && (
        <div className="mt-5">
          <InlineAlert tone="success">{notice}</InlineAlert>
        </div>
      )}

      <div className="mt-6 grid gap-6 lg:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]">
        <Panel className="overflow-hidden">
          <SectionHeader
            title="Attendance"
            description="Recorded against the official clock. Keep this tab open during your shift."
            action={
              record ? (
                <StatusBadge tone={statusMeta[record.status].tone}>
                  {statusMeta[record.status].label}
                </StatusBadge>
              ) : undefined
            }
          />

          <div className="rounded-md border border-border bg-paper px-6 py-8 text-center">
            <p className="text-micro font-medium tracking-[0.08em] text-ink-muted uppercase">
              Current time
            </p>
            <p className="mt-3 text-display font-semibold text-ink tabular-nums">
              {formatClock(clock)}
            </p>
            <p className="mt-2 text-small text-ink-muted">
              Shift {formatShift(placement.shift_start, placement.shift_end)}
              {placement.clock_out_cutoff && (
                <> · latest clock-out {placement.clock_out_cutoff.time.slice(0, 5)}</>
              )}
            </p>
          </div>

          <dl className="mt-6 grid gap-4 border-t border-border pt-5 sm:grid-cols-3">
            <div>
              <dt className="text-micro text-ink-muted">Clock in</dt>
              <dd className="mt-1 text-data font-medium text-ink tabular-nums">
                {record?.clock_in ? formatTime(record.clock_in) : '-'}
              </dd>
            </div>
            <div>
              <dt className="text-micro text-ink-muted">Time recorded</dt>
              <dd className="mt-1 text-data font-medium text-ink tabular-nums">
                {elapsedMinutes === null ? '-' : formatMinutes(elapsedMinutes)}
              </dd>
            </div>
            <div>
              <dt className="text-micro text-ink-muted">
                {record?.clock_out ? 'Clock out' : 'Clock-out deadline'}
              </dt>
              <dd className="mt-1 text-data font-medium text-ink tabular-nums">
                {(record?.clock_out ?? record?.clock_out_deadline)
                  ? formatTime((record?.clock_out ?? record?.clock_out_deadline) as string)
                  : '-'}
              </dd>
            </div>
          </dl>

          <div className="mt-6 space-y-3 border-t border-border pt-5">
            {actionError && <InlineAlert tone="danger">{actionError}</InlineAlert>}
            {blockedReason && !isOpen && !isClosed && (
              <InlineAlert tone="warning">{blockedReason}</InlineAlert>
            )}
            {isClosed && (
              <InlineAlert tone={record?.status === 'missed_clock_out' ? 'warning' : 'success'}>
                {record?.status === 'missed_clock_out'
                  ? 'The clock-out deadline passed. This day is recorded as missed clock-out.'
                  : 'Attendance for this day is complete.'}
              </InlineAlert>
            )}
            <div className="grid grid-cols-2 gap-3">
              <Button
                size="lg"
                fullWidth
                leadingIcon="clock"
                variant={clockInDisabled ? 'secondary' : 'primary'}
                loading={actionPending && !isOpen}
                className="disabled:border-neutral-border disabled:bg-neutral-bg disabled:text-ink-muted"
                onClick={() => void handleClockAction()}
                disabled={clockInDisabled}
              >
                Clock in
              </Button>
              <Button
                size="lg"
                fullWidth
                leadingIcon="logout"
                variant={clockOutDisabled ? 'secondary' : 'primary'}
                loading={actionPending && isOpen}
                className="disabled:border-neutral-border disabled:bg-neutral-bg disabled:text-ink-muted"
                onClick={() => void handleClockAction()}
                disabled={clockOutDisabled}
              >
                Clock out
              </Button>
              {attendanceLoading && (
                <span className="text-small text-ink-muted">Loading attendance…</span>
              )}
            </div>
            {attendanceError && (
              <ErrorState message={attendanceError} onRetry={() => setReloadToken((n) => n + 1)} />
            )}
          </div>
        </Panel>

        <div className="space-y-6">
          <Panel>
            <SectionHeader
              title="Hours progress"
              description="Only hours approved by both mentor and advisor count toward completion."
            />
            {requiredMinutes === null ? (
              <InlineAlert tone="info">
                Required hours are not set yet. Approved hours are still tracked below.
              </InlineAlert>
            ) : (
              <ProgressBar
                label="Completion"
                value={approvedMinutes}
                max={requiredMinutes}
                valueLabel={`${completionPercent}%`}
                className="mt-3"
              />
            )}
            <dl className="mt-4 grid gap-3 text-small">
              <div className="flex items-baseline justify-between gap-4">
                <dt className="text-ink-muted">Required</dt>
                <dd className="font-medium text-ink tabular-nums">
                  {requiredMinutes == null ? 'Not set' : formatMinutes(requiredMinutes)}
                </dd>
              </div>
              <div className="flex items-baseline justify-between gap-4">
                <dt className="text-ink-muted">Approved (counted)</dt>
                <dd className="font-medium text-ink tabular-nums">
                  {formatMinutes(approvedMinutes)}
                </dd>
              </div>
              <div className="flex items-baseline justify-between gap-4">
                <dt className="text-ink-muted">Awaiting approval</dt>
                <dd className="font-medium text-ink tabular-nums">
                  {formatMinutes(pendingMinutes)}
                </dd>
              </div>
              <div className="flex items-baseline justify-between gap-4">
                <dt className="text-ink-muted">Remaining</dt>
                <dd className="font-medium text-ink tabular-nums">
                  {remainingMinutes == null ? '—' : formatMinutes(remainingMinutes)}
                </dd>
              </div>
            </dl>
            <p className="mt-3 text-micro text-ink-muted">
              Awaiting-approval hours are shown separately and do not count until both reviews are
              approved.
            </p>
          </Panel>

          <Panel>
            <SectionHeader
              title="Placement register"
              description="The details on file for this assignment."
            />
            <dl className="divide-y divide-border/70 text-small">
              <div className="flex items-baseline justify-between gap-4 py-2">
                <dt className="text-micro text-ink-muted">Company</dt>
                <dd className="font-medium text-ink">{placement.company.name}</dd>
              </div>
              <div className="flex items-baseline justify-between gap-4 py-2">
                <dt className="text-micro text-ink-muted">Industry mentor</dt>
                <dd className="font-medium text-ink">{placement.mentor.name}</dd>
              </div>
              <div className="flex items-baseline justify-between gap-4 py-2">
                <dt className="text-micro text-ink-muted">Faculty advisor</dt>
                <dd className="font-medium text-ink">{placement.advisor.name}</dd>
              </div>
              <div className="flex items-baseline justify-between gap-4 py-2">
                <dt className="text-micro text-ink-muted">Required hours</dt>
                <dd className="font-medium text-ink tabular-nums">
                  {placement.required_hours === null
                    ? 'Not set'
                    : `${placement.required_hours.toLocaleString()} hours`}
                </dd>
              </div>
            </dl>
          </Panel>
        </div>
      </div>

      <div className="mt-6">
        <Panel>
          <SectionHeader
            title="Daily task log"
            description={
              logContext
                ? `For ${formatDate(logContext.date)}. ${logContext.locked ? 'This log is locked while under review or after approval.' : 'You can edit this log until it is approved.'}`
                : 'A daily log becomes available once you clock in for a shift.'
            }
            action={
              review ? (
                <StatusBadge tone={reviewMeta[review.status].tone}>
                  {reviewMeta[review.status].label}
                </StatusBadge>
              ) : undefined
            }
          />

          {!logContext ? (
            <p className="text-small text-ink-muted mt-3">
              Clock in to start today’s log. The log is tied to today’s attendance record.
            </p>
          ) : logContext.locked ? (
            <div className="space-y-4">
              {(review?.mentor.comment || review?.advisor.comment) && (
                <div className="space-y-2">
                  {review?.mentor.comment && (
                    <InlineAlert
                      tone={review.mentor.status === 'rejected' ? 'danger' : 'success'}
                      title="Mentor review"
                    >
                      {review.mentor.comment}
                    </InlineAlert>
                  )}
                  {review?.advisor.comment && (
                    <InlineAlert
                      tone={review.advisor.status === 'rejected' ? 'danger' : 'success'}
                      title="Advisor review"
                    >
                      {review.advisor.comment}
                    </InlineAlert>
                  )}
                </div>
              )}
              <div className="rounded-md border border-border bg-paper px-4 py-3">
                <p className="text-micro font-medium tracking-[0.06em] text-ink-muted uppercase">
                  Tasks done
                </p>
                <p className="mt-2 whitespace-pre-wrap text-small text-ink">
                  {logContext.entry?.tasks_done || 'No entry saved.'}
                </p>
              </div>
              <div className="rounded-md border border-border bg-paper px-4 py-3">
                <p className="text-micro font-medium tracking-[0.06em] text-ink-muted uppercase">
                  Learnings
                </p>
                <p className="mt-2 whitespace-pre-wrap text-small text-ink">
                  {logContext.entry?.learnings || 'No entry saved.'}
                </p>
              </div>
            </div>
          ) : (
            <div className="space-y-4">
              {(review?.status === 'mentor_rejected' || review?.status === 'advisor_rejected') && (
                <div className="space-y-2">
                  <InlineAlert tone="warning">
                    This log was returned for revision. Update it and save again to resubmit for
                    mentor review.
                  </InlineAlert>
                  {review?.mentor.comment && (
                    <InlineAlert tone="danger" title="Mentor comment">
                      {review.mentor.comment}
                    </InlineAlert>
                  )}
                  {review?.advisor.comment && (
                    <InlineAlert tone="danger" title="Advisor comment">
                      {review.advisor.comment}
                    </InlineAlert>
                  )}
                </div>
              )}
              <SaveForm
                title="Daily log entry"
                hideHeading
                submitLabel={logContext.entry ? 'Save changes' : 'Save daily log'}
                successMessage={
                  review?.status === 'mentor_rejected' || review?.status === 'advisor_rejected'
                    ? 'Daily log resubmitted for review.'
                    : 'Daily log saved.'
                }
                onSave={handleSaveDailyLog}
              >
                <TextAreaField
                  name="tasks_done"
                  label="Tasks done"
                  required
                  rows={5}
                  defaultValue={logContext.entry?.tasks_done}
                  placeholder="What work did you complete during this shift?"
                />
                <TextAreaField
                  name="learnings"
                  label="Learnings"
                  required
                  rows={4}
                  defaultValue={logContext.entry?.learnings}
                  placeholder="What did you learn, observe, or improve?"
                />
              </SaveForm>
            </div>
          )}
        </Panel>
      </div>
    </div>
  );
}
