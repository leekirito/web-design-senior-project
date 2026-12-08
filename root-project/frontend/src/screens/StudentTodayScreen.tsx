import { useEffect, useState } from 'react';
import { apiRequest, errorText } from '../lib/api';
import type { AuthUser } from '../lib/auth';
import {
  formatClock,
  formatDate,
  formatDateRange,
  formatMinutes,
  formatShift,
  formatTime,
  formatToday,
  placementTimeline,
} from '../lib/format';
import type { AttendanceRecord, AttendanceState, DailyLogEntry, Placement } from '../lib/types';
import { ApprovalTrail, type ApprovalStage } from '../components/ApprovalTrail';
import { Button } from '../components/Button';
import { InlineAlert, ErrorState, Skeleton } from '../components/Feedback';
import { TextAreaField } from '../components/Field';
import { StatusBadge, type StatusTone } from '../components/StatusBadge';
import { Panel, PageHeader, SectionHeader } from '../components/Panel';
import { ProgressBar } from '../components/ProgressBar';
import { SaveForm } from '../components/SaveForm';
import { Icon } from '../components/Icon';

function AttendanceStatus({ record }: { record: AttendanceRecord | null }) {
  if (!record) {
    return (
      <StatusBadge tone="neutral" icon="clock">
        Not clocked in
      </StatusBadge>
    );
  }

  const map: Record<AttendanceRecord['status'], { tone: StatusTone; label: string }> = {
    clocked_in: { tone: 'info', label: 'On the clock' },
    clocked_out: { tone: 'success', label: 'Clocked out' },
    missed_clock_out: { tone: 'warning', label: 'Missed clock-out' },
  };

  return (
    <StatusBadge
      tone={map[record.status].tone}
      icon={record.status === 'clocked_in' ? 'clock' : undefined}
    >
      {map[record.status].label}
    </StatusBadge>
  );
}

function RegisterCard({ hours }: { hours: number | null }) {
  return (
    <div className="rounded-control border border-line bg-surface-2 px-3 py-2">
      <dt className="text-micro text-ink-muted">Required hours</dt>
      <dd className="text-small font-semibold tabular-nums text-ink">
        {hours === null ? 'Not set' : `${hours.toLocaleString()} hours`}
      </dd>
    </div>
  );
}

export function StudentTodayScreen({
  user,
  placement,
  placementsLoading,
  placementsError,
  onRetryPlacements,
}: {
  user: AuthUser;
  placement: Placement | null;
  placementsLoading: boolean;
  placementsError: string | null;
  onRetryPlacements: () => void;
}) {
  const [attendance, setAttendance] = useState<AttendanceState | null>(null);
  const [loadError, setLoadError] = useState('');
  const [actionError, setActionError] = useState('');
  const [notice, setNotice] = useState('');
  const [saving, setSaving] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [now, setNow] = useState(() => new Date());

  useEffect(() => {
    const timer = window.setInterval(() => setNow(new Date()), 1000);
    return () => window.clearInterval(timer);
  }, []);

  useEffect(() => {
    if (!placement) {
      return;
    }

    let active = true;
    const controller = new AbortController();

    async function load() {
      try {
        const data = await apiRequest<AttendanceState>('/attendance', {
          signal: controller.signal,
        });
        if (active) {
          setAttendance(data);
          setLoadError('');
        }
      } catch (failure) {
        if (active && !controller.signal.aborted) {
          setLoadError(errorText(failure));
        }
      }
    }

    void load();
    const interval = window.setInterval(() => {
      if (document.visibilityState === 'visible') void load();
    }, 30_000);

    return () => {
      active = false;
      controller.abort();
      window.clearInterval(interval);
    };
  }, [placement]);

  async function refresh() {
    setRefreshing(true);
    try {
      setAttendance(await apiRequest<AttendanceState>('/attendance'));
      setLoadError('');
    } catch (failure) {
      setLoadError(errorText(failure));
    } finally {
      setRefreshing(false);
    }
  }

  async function clock() {
    if (!attendance || saving) return;

    const record = attendance.record;
    const wasOpen = record?.status === 'clocked_in';
    setSaving(true);
    setActionError('');
    setNotice('');

    try {
      await apiRequest<AttendanceRecord>(
        wasOpen ? `/attendance/${record?.id}/clock-out` : '/attendance/clock-in',
        { method: 'POST' },
      );
      setNotice(wasOpen ? 'Clock-out recorded. Your day is closed.' : 'Clock-in recorded.');
      setAttendance(await apiRequest<AttendanceState>('/attendance'));
      setLoadError('');
    } catch (failure) {
      setActionError(errorText(failure));
      try {
        setAttendance(await apiRequest<AttendanceState>('/attendance'));
      } catch {
        // The action error already explains the problem.
      }
    } finally {
      setSaving(false);
    }
  }

  async function saveLog(data: FormData) {
    const context = attendance?.daily_log;
    if (!context) return;

    const entry = await apiRequest<DailyLogEntry>(`/attendance/${context.time_log_id}/daily-log`, {
      method: 'PUT',
      body: {
        tasks_done: data.get('tasks_done'),
        learnings: data.get('learnings'),
      },
    });

    setAttendance((current) =>
      current?.daily_log ? { ...current, daily_log: { ...current.daily_log, entry } } : current,
    );
  }

  const record = attendance?.record ?? null;
  const isOpen = record?.status === 'clocked_in';
  const blocked = attendance?.clock_in_blocked_reason ?? null;
  const elapsedMinutes = isOpen
    ? Math.max(0, Math.floor((now.getTime() - new Date(record.clock_in).getTime()) / 60_000))
    : (record?.minutes ?? null);
  const timeline = placement
    ? placementTimeline(placement.start_date, placement.end_date, now)
    : null;

  const logContext = attendance?.daily_log ?? null;
  const hasEntry = Boolean(logContext?.entry);
  const mentorApproved = logContext?.locked ?? false;

  const stages: ApprovalStage[] = [
    {
      key: 'mentor',
      label: 'Industry mentor',
      person: placement?.mentor.name,
      state: mentorApproved ? 'approved' : hasEntry ? 'active' : 'waiting',
      detail: mentorApproved
        ? 'Reviewed and locked'
        : hasEntry
          ? 'Awaiting mentor review'
          : 'No log submitted today',
    },
    {
      key: 'advisor',
      label: 'Faculty advisor',
      person: placement?.advisor.name,
      state: mentorApproved ? 'active' : 'waiting',
      detail: mentorApproved ? 'Awaiting advisor review' : 'Opens after mentor approval',
    },
  ];

  if (placementsLoading && !placement) {
    return (
      <div className="flex flex-col gap-5">
        <PageHeader title="Today" description="Opening your placement record…" />
        <Panel>
          <Skeleton className="h-5 w-40" />
          <Skeleton className="mt-4 h-24 w-full" />
          <Skeleton className="mt-4 h-10 w-full" />
        </Panel>
        <div className="grid gap-4 lg:grid-cols-2">
          <Panel>
            <Skeleton className="h-5 w-32" />
            <Skeleton className="mt-4 h-32 w-full" />
          </Panel>
          <Panel>
            <Skeleton className="h-5 w-32" />
            <Skeleton className="mt-4 h-32 w-full" />
          </Panel>
        </div>
      </div>
    );
  }

  if (placementsError && !placement) {
    return (
      <div className="flex flex-col gap-5">
        <PageHeader title="Today" description="Your placement record could not be opened." />
        <ErrorState message={placementsError} onRetry={onRetryPlacements} />
      </div>
    );
  }

  if (!placement) {
    return (
      <div className="flex flex-col gap-5">
        <PageHeader
          eyebrow={formatToday(now)}
          title="Today"
          description="Your account is ready, but no placement has been assigned yet."
        />
        <Panel>
          <div className="flex flex-col items-center gap-3 py-8 text-center">
            <span className="flex size-11 items-center justify-center rounded-full border border-line bg-surface-2 text-ink-muted">
              <Icon name="briefcase" size={21} />
            </span>
            <div className="max-w-[42ch]">
              <p className="text-h3 font-semibold text-ink">No placement on file</p>
              <p className="mt-1 text-small text-ink-muted">
                Ask your OJT administrator to assign your company, faculty advisor, and industry
                mentor. Attendance and daily logs open once that record exists.
              </p>
            </div>
          </div>
        </Panel>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-5">
      <PageHeader
        eyebrow={formatToday(now)}
        title="Today"
        description={`${placement.company.name} · ${placement.student_no} · Shift ${formatShift(
          placement.shift_start,
          placement.shift_end,
        )}`}
        actions={
          <Button
            variant="secondary"
            size="sm"
            leadingIcon="refresh"
            loading={refreshing}
            onClick={() => void refresh()}
          >
            Refresh
          </Button>
        }
      />

      <div className="grid gap-4 lg:grid-cols-[minmax(0,0.95fr)_minmax(0,1.05fr)] lg:items-start">
        <div className="flex flex-col gap-4">
          <Panel padded={false} className="overflow-hidden">
            <div className="flex flex-wrap items-start justify-between gap-3 border-b border-line bg-surface-2/60 px-4 py-3 sm:px-5">
              <div>
                <p className="text-micro font-medium text-ink-muted">Manila time</p>
                <p className="mt-0.5 font-display text-h1 leading-none tabular-nums text-ink">
                  {formatClock(now)}
                </p>
              </div>
              <div className="flex flex-col items-end gap-1.5">
                <AttendanceStatus record={record} />
                <p className="text-micro text-ink-muted">
                  Shift {formatShift(placement.shift_start, placement.shift_end)}
                </p>
              </div>
            </div>

            <div className="p-4 sm:p-5">
              {!attendance && !loadError && (
                <div role="status" aria-label="Loading attendance" className="flex flex-col gap-3">
                  <Skeleton className="h-3 w-24" />
                  <Skeleton className="h-12 w-48" />
                  <Skeleton className="h-14 w-full" />
                </div>
              )}

              {loadError && !attendance && (
                <ErrorState message={loadError} onRetry={() => void refresh()} />
              )}

              {attendance && (
                <>
                  <div className="flex flex-wrap items-end justify-between gap-4">
                    <div>
                      <p className="text-small text-ink-muted">Elapsed today</p>
                      <p className="mt-0.5 font-display text-display leading-none tabular-nums text-ink">
                        {elapsedMinutes === null ? '—' : formatMinutes(elapsedMinutes)}
                      </p>
                    </div>
                    <p className="max-w-[27ch] text-small text-ink-muted">
                      {isOpen && record
                        ? `Counting from ${formatTime(record.clock_in)}. Clock out before the shift window closes.`
                        : record?.status === 'clocked_out' && record.clock_out
                          ? `Closed at ${formatTime(record.clock_out)}. Your daily log can still be filed today.`
                          : record?.status === 'missed_clock_out'
                            ? `The clock-out deadline passed at ${formatTime(record.clock_out_deadline)}.`
                            : 'No attendance has been recorded for this shift yet.'}
                    </p>
                  </div>

                  <div className="mt-5">
                    <Button
                      size="lg"
                      fullWidth
                      className="h-14 text-body"
                      loading={saving}
                      leadingIcon={isOpen ? 'checkCircle' : 'clock'}
                      onClick={() => void clock()}
                      disabled={!isOpen && Boolean(blocked)}
                      aria-live="polite"
                    >
                      {saving
                        ? 'Recording'
                        : isOpen
                          ? 'Clock out'
                          : record?.status === 'clocked_out'
                            ? 'Day complete'
                            : 'Clock in'}
                    </Button>
                  </div>

                  {!isOpen && blocked && (
                    <InlineAlert
                      tone={
                        blocked.includes('closed') || blocked.includes('Ask') ? 'warning' : 'info'
                      }
                      className="mt-3"
                    >
                      {blocked}
                    </InlineAlert>
                  )}

                  {loadError && (
                    <InlineAlert
                      tone="danger"
                      title="Attendance may be out of date"
                      className="mt-3"
                    >
                      {loadError}{' '}
                      <button
                        type="button"
                        onClick={() => void refresh()}
                        className="font-semibold underline"
                      >
                        Retry
                      </button>
                    </InlineAlert>
                  )}

                  <div aria-live="polite" className="mt-3 flex flex-col gap-2">
                    {notice && <InlineAlert tone="success">{notice}</InlineAlert>}
                    {actionError && (
                      <InlineAlert tone="danger" title="Could not record attendance">
                        {actionError}
                      </InlineAlert>
                    )}
                  </div>

                  <dl className="mt-5 grid grid-cols-2 gap-x-4 gap-y-3 border-t border-line pt-4 text-small">
                    <div>
                      <dt className="text-micro text-ink-muted">Clock in</dt>
                      <dd className="font-medium tabular-nums text-ink">
                        {record ? formatTime(record.clock_in) : '—'}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-micro text-ink-muted">
                        {record?.clock_out ? 'Clock out' : 'Clock-out deadline'}
                      </dt>
                      <dd className="font-medium tabular-nums text-ink">
                        {record ? formatTime(record.clock_out ?? record.clock_out_deadline) : '—'}
                      </dd>
                    </div>
                  </dl>
                </>
              )}
            </div>
          </Panel>

          <Panel>
            <SectionHeader
              title="Placement"
              description={`${placement.program} · ${placement.company.name}`}
            />
            <dl className="mt-3 grid grid-cols-2 gap-x-4 gap-y-3 text-small">
              <div>
                <dt className="text-micro text-ink-muted">Industry mentor</dt>
                <dd className="font-medium text-ink">{placement.mentor.name}</dd>
              </div>
              <div>
                <dt className="text-micro text-ink-muted">Faculty advisor</dt>
                <dd className="font-medium text-ink">{placement.advisor.name}</dd>
              </div>
              <div>
                <dt className="text-micro text-ink-muted">Shift (Asia/Manila)</dt>
                <dd className="font-medium tabular-nums text-ink">
                  {formatShift(placement.shift_start, placement.shift_end)}
                </dd>
              </div>
              <RegisterCard hours={placement.required_hours} />
            </dl>
            {timeline && (
              <>
                <ProgressBar
                  className="mt-4"
                  value={timeline.percent}
                  label="Placement timeline"
                  valueLabel={timeline.label}
                />
                <p className="mt-1.5 text-micro text-ink-muted">
                  {formatDateRange(placement.start_date, placement.end_date)}
                </p>
              </>
            )}
          </Panel>
        </div>

        <div className="flex flex-col gap-4">
          <Panel>
            <SectionHeader
              title="Review trail"
              description="Your daily log is reviewed by your mentor, then your faculty advisor."
            />
            <div className="mt-4">
              <ApprovalTrail stages={stages} />
            </div>
            {!logContext && (
              <p className="mt-2 border-t border-line pt-3 text-small text-ink-muted">
                The trail opens once you clock in and file today's log.
              </p>
            )}
          </Panel>

          <Panel>
            <SectionHeader
              title="Daily task log"
              description={
                logContext
                  ? `Attendance date ${formatDate(`${logContext.date}T00:00:00+08:00`)}`
                  : 'Today'
              }
              action={
                logContext?.locked ? (
                  <StatusBadge tone="success">Locked</StatusBadge>
                ) : hasEntry ? (
                  <StatusBadge tone="warning" icon="clock">
                    Awaiting review
                  </StatusBadge>
                ) : (
                  <StatusBadge tone="neutral" icon="pencil">
                    Not filed
                  </StatusBadge>
                )
              }
            />

            <div className="mt-4">
              {!logContext ? (
                <div className="flex flex-col items-center gap-2 rounded-control border border-dashed border-line px-4 py-7 text-center">
                  <Icon name="clipboard" size={20} className="text-ink-muted" />
                  <p className="text-small font-medium text-ink">No log open for today</p>
                  <p className="max-w-[38ch] text-small text-ink-muted">
                    Clock in to open today's attendance record, then write what you completed and
                    what you learned.
                  </p>
                </div>
              ) : logContext.locked ? (
                <div className="flex flex-col gap-4">
                  <InlineAlert tone="success" title="Reviewed by your industry mentor">
                    This log is locked and can no longer be edited.
                  </InlineAlert>
                  {logContext.entry ? (
                    <dl className="flex flex-col gap-4 text-small">
                      <div>
                        <dt className="text-micro font-medium text-ink-muted">Tasks completed</dt>
                        <dd className="mt-1 whitespace-pre-wrap break-words text-ink">
                          {logContext.entry.tasks_done}
                        </dd>
                      </div>
                      <div>
                        <dt className="text-micro font-medium text-ink-muted">What you learned</dt>
                        <dd className="mt-1 whitespace-pre-wrap break-words text-ink">
                          {logContext.entry.learnings}
                        </dd>
                      </div>
                    </dl>
                  ) : (
                    <p className="text-small text-ink-muted">
                      No log was filed before this attendance was reviewed.
                    </p>
                  )}
                </div>
              ) : (
                <div key={logContext.time_log_id}>
                  <SaveForm
                    title={logContext.entry ? 'Save changes' : "Submit today's log"}
                    hideHeading
                    successMessage="Daily log saved."
                    onSave={saveLog}
                  >
                    <TextAreaField
                      label="Tasks completed"
                      name="tasks_done"
                      defaultValue={logContext.entry?.tasks_done ?? ''}
                      rows={4}
                      maxLength={5000}
                      hint="Specific work items, tickets, or deliverables."
                      required
                    />
                    <TextAreaField
                      label="What you learned"
                      name="learnings"
                      defaultValue={logContext.entry?.learnings ?? ''}
                      rows={4}
                      maxLength={5000}
                      hint="A skill, process, or insight from the day."
                      required
                    />
                  </SaveForm>
                </div>
              )}
            </div>
          </Panel>

          {user.role === 'student' && !isOpen && record?.status === 'missed_clock_out' && (
            <InlineAlert tone="warning" title="Missed clock-out">
              Contact your industry mentor so the attendance record can be corrected. Do not clock
              in again until the record is resolved.
            </InlineAlert>
          )}
        </div>
      </div>
    </div>
  );
}
