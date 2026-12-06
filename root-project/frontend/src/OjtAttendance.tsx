import { useEffect, useState } from 'react';
import { OjtDailyLog, type DailyLogContext, type DailyLogEntry } from './OjtDailyLog';
import { buttonClass } from './OjtForm';
import { apiRequest, errorText } from './lib/api';

interface AttendanceRecord {
  id: number;
  date: string;
  clock_in: string;
  clock_out: string | null;
  clock_out_deadline: string;
  minutes: number | null;
  status: 'clocked_in' | 'clocked_out' | 'missed_clock_out';
}

interface AttendanceState {
  record: AttendanceRecord | null;
  clock_in_blocked_reason: string | null;
  daily_log: DailyLogContext | null;
}

const timestamps = new Intl.DateTimeFormat('en-PH', {
  dateStyle: 'medium',
  timeStyle: 'medium',
  timeZone: 'Asia/Manila',
});

const statusLabels: Record<AttendanceRecord['status'], string> = {
  clocked_in: 'Clocked in',
  clocked_out: 'Clocked out',
  missed_clock_out: 'Missed clock-out',
};

function displayTime(value: string): string {
  return timestamps.format(new Date(value));
}

export function OjtAttendance() {
  const [state, setState] = useState<AttendanceState | null>(null);
  const [saving, setSaving] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState('');
  const [loadError, setLoadError] = useState('');
  const [notice, setNotice] = useState('');
  const record = state?.record;
  const isOpen = record?.status === 'clocked_in';

  useEffect(() => {
    if (saving || refreshing) return;
    const controller = new AbortController();

    function update() {
      void apiRequest<AttendanceState>('/attendance', { signal: controller.signal })
        .then((data) => {
          if (!controller.signal.aborted) {
            setState(data);
            setLoadError('');
          }
        })
        .catch((failure: unknown) => {
          if (!controller.signal.aborted) setLoadError(errorText(failure));
        });
    }

    update();
    const interval = window.setInterval(update, 30_000);
    return () => {
      controller.abort();
      window.clearInterval(interval);
    };
  }, [saving, refreshing]);

  async function refresh() {
    setRefreshing(true);
    setError('');
    try {
      setState(await apiRequest<AttendanceState>('/attendance'));
      setLoadError('');
    } catch (failure) {
      setError(errorText(failure));
    } finally {
      setRefreshing(false);
    }
  }

  async function clock() {
    if (!state || saving || refreshing) return;

    setSaving(true);
    setError('');
    setNotice('');
    const path = isOpen ? '/attendance/' + record.id + '/clock-out' : '/attendance/clock-in';
    try {
      await apiRequest<AttendanceRecord>(path, { method: 'POST' });
      setNotice(isOpen ? 'Clock-out recorded.' : 'Clock-in recorded.');
    } catch (failure) {
      setError(errorText(failure));
    } finally {
      try {
        setState(await apiRequest<AttendanceState>('/attendance'));
        setLoadError('');
      } catch (failure) {
        setLoadError(errorText(failure));
      }
      setSaving(false);
    }
  }

  function dailyLogSaved(entry: DailyLogEntry) {
    setState((current) =>
      current?.daily_log?.time_log_id === entry.time_log_id
        ? { ...current, daily_log: { ...current.daily_log, entry } }
        : current,
    );
  }

  return (
    <section className="flex flex-col gap-4">
      <h2 className="text-lg font-semibold">Attendance</h2>
      <div className="flex flex-col gap-4 rounded-xl border border-slate-700 p-4">
        {!state && !error && !loadError && (
          <p role="status" className="text-sm text-slate-300">
            Loading attendance…
          </p>
        )}
        {record && (
          <dl className="grid gap-3 text-sm sm:grid-cols-2">
            <div>
              <dt className="text-slate-400">Attendance date</dt>
              <dd>{record.date}</dd>
            </div>
            <div>
              <dt className="text-slate-400">Status</dt>
              <dd>{statusLabels[record.status]}</dd>
            </div>
            <div>
              <dt className="text-slate-400">Clock-in (Manila time)</dt>
              <dd>{displayTime(record.clock_in)}</dd>
            </div>
            {record.clock_out ? (
              <div>
                <dt className="text-slate-400">Clock-out (Manila time)</dt>
                <dd>{displayTime(record.clock_out)}</dd>
              </div>
            ) : (
              <div>
                <dt className="text-slate-400">Clock-out deadline (Manila time)</dt>
                <dd>{displayTime(record.clock_out_deadline)}</dd>
              </div>
            )}
            {record.minutes !== null && (
              <div>
                <dt className="text-slate-400">Elapsed time</dt>
                <dd>
                  {Math.floor(record.minutes / 60)} h {record.minutes % 60} min
                </dd>
              </div>
            )}
          </dl>
        )}
        {state && !record && <p className="text-sm text-slate-300">No attendance recorded yet.</p>}
        {record?.status === 'missed_clock_out' && (
          <p className="text-sm text-amber-200">
            The clock-out deadline passed. Contact your supervisor.
          </p>
        )}
        {!isOpen && state?.clock_in_blocked_reason && (
          <p className="text-sm text-slate-300">{state.clock_in_blocked_reason}</p>
        )}
        <div className="flex flex-wrap items-center gap-4">
          {state && (
            <button
              type="button"
              className={buttonClass}
              onClick={() => void clock()}
              disabled={saving || refreshing || (!isOpen && !!state.clock_in_blocked_reason)}
            >
              {saving ? 'Recording…' : isOpen ? 'Clock out' : 'Clock in'}
            </button>
          )}
          <button
            type="button"
            onClick={() => void refresh()}
            disabled={saving || refreshing}
            className="rounded px-2 py-1 text-sm text-slate-200 underline focus-visible:outline-2 disabled:opacity-50"
          >
            {refreshing ? 'Refreshing…' : 'Refresh'}
          </button>
        </div>
        {notice && (
          <p role="status" className="text-sm text-emerald-300">
            {notice}
          </p>
        )}
        {(error || loadError) && (
          <p role="alert" className="text-sm text-rose-300">
            {error || loadError}
          </p>
        )}
      </div>
      {state && (
        <OjtDailyLog
          key={state.daily_log?.time_log_id ?? 'no-attendance'}
          context={state.daily_log}
          onSaved={dailyLogSaved}
        />
      )}
    </section>
  );
}
