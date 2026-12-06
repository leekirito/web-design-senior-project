import { useEffect, useState } from 'react';
import { AdminSetup } from './OjtAdminSetup';
import { OjtAttendance } from './OjtAttendance';
import { OjtDocuments } from './OjtDocuments';
import { apiRequest, errorText } from './lib/api';
import type { AuthUser } from './lib/auth';

import { Field, SaveForm, inputClass } from './OjtForm';

export interface NamedRecord {
  id: number;
  name: string;
}

export interface Placement {
  id: number;
  student_no: string;
  program: string;
  start_date: string;
  end_date: string;
  student: NamedRecord;
  advisor: NamedRecord;
  mentor: NamedRecord;
  company: NamedRecord;
  required_hours: number | null;
  shift_start: string | null;
  shift_end: string | null;
  clock_out_cutoff: { time: string; days_after_shift_start: number } | null;
}

function PlacementCard({
  placement,
  user,
  onChange,
}: {
  placement: Placement;
  user: AuthUser;
  onChange: (placement: Placement) => void;
}) {
  const endpoint = '/placements/' + placement.id;
  const supervisor = user.role === 'supervisor';
  const isMentor = supervisor && user.supervisor_type === 'mentor';
  const shiftStart = placement.shift_start?.slice(0, 5);
  const shiftEnd = placement.shift_end?.slice(0, 5);
  const cutoff = placement.clock_out_cutoff;

  async function update(path: string, body: Record<string, unknown>) {
    onChange(await apiRequest<Placement>(endpoint + path, { method: 'PATCH', body }));
  }

  return (
    <article className="flex flex-col gap-4 rounded-xl border border-slate-700 p-4">
      <div>
        <h3 className="font-semibold">{placement.student.name}</h3>
        <p className="text-sm text-slate-300">
          {placement.student_no} · {placement.program} · {placement.company.name}
        </p>
        <p className="text-sm text-slate-300">
          {placement.start_date} to {placement.end_date}
        </p>
      </div>
      <dl className="grid gap-x-5 gap-y-1 text-sm sm:grid-cols-2">
        <div>
          <dt className="text-slate-400">Faculty advisor</dt>
          <dd>{placement.advisor.name}</dd>
        </div>
        <div>
          <dt className="text-slate-400">Industry mentor</dt>
          <dd>{placement.mentor.name}</dd>
        </div>
        <div>
          <dt className="text-slate-400">Required hours</dt>
          <dd>{placement.required_hours ?? 'Not set'}</dd>
        </div>
        <div>
          <dt className="text-slate-400">Shift (Asia/Manila)</dt>
          <dd>
            {shiftStart && shiftEnd
              ? shiftStart + '–' + shiftEnd + (shiftEnd < shiftStart ? ' (+1 day)' : '')
              : 'Not set'}
            {cutoff && (
              <span className="block text-slate-400">
                Clock-out cutoff {cutoff.time}
                {cutoff.days_after_shift_start > 0
                  ? ' (+' + cutoff.days_after_shift_start + 'd)'
                  : ''}
              </span>
            )}
          </dd>
        </div>
      </dl>
      {supervisor && (
        <SaveForm
          title="Save required hours"
          onSave={(data) =>
            update('/required-hours', { required_hours: Number(data.get('required_hours')) })
          }
        >
          <Field label="Required hours">
            <input
              name="required_hours"
              type="number"
              min="1"
              max="65535"
              step="1"
              defaultValue={placement.required_hours ?? ''}
              required
              className={inputClass}
            />
          </Field>
        </SaveForm>
      )}
      {isMentor && (
        <SaveForm title="Save shift" onSave={(data) => update('/shift', Object.fromEntries(data))}>
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="Shift start (Asia/Manila)">
              <input
                name="shift_start"
                type="time"
                defaultValue={shiftStart}
                required
                className={inputClass}
              />
            </Field>
            <Field label="Shift end (Asia/Manila)">
              <input
                name="shift_end"
                type="time"
                defaultValue={shiftEnd}
                required
                className={inputClass}
              />
            </Field>
          </div>
        </SaveForm>
      )}
    </article>
  );
}

export function OjtWorkspace({ user }: { user: AuthUser }) {
  const [placements, setPlacements] = useState<Placement[] | null>(null);
  const [error, setError] = useState('');

  useEffect(() => {
    if (user.role === 'unassigned') return;
    const controller = new AbortController();
    void apiRequest<Placement[]>('/placements', { signal: controller.signal })
      .then(setPlacements)
      .catch((failure: unknown) => {
        if (!controller.signal.aborted) setError(errorText(failure));
      });
    return () => controller.abort();
  }, [user.role]);

  function updatePlacement(updated: Placement) {
    setPlacements((current) => {
      const records = current ?? [];
      return records.some((record) => record.id === updated.id)
        ? records.map((record) => (record.id === updated.id ? updated : record))
        : [...records, updated];
    });
  }

  if (user.role === 'unassigned') {
    return (
      <p className="text-sm text-slate-300">
        Ask your OJT administrator to assign your account a role.
      </p>
    );
  }

  return (
    <div className="flex flex-col gap-8">
      {error && (
        <p role="alert" className="text-sm text-rose-300">
          {error}
        </p>
      )}
      {user.role === 'admin' && (
        <AdminSetup placements={placements ?? []} onPlacementChange={updatePlacement} />
      )}
      <section className="flex flex-col gap-4">
        <h2 className="text-lg font-semibold">
          {user.role === 'student' ? 'My placement' : 'Placements'}
        </h2>
        {!placements && !error && <p role="status">Loading placements…</p>}
        {placements?.length === 0 && (
          <p className="text-sm text-slate-300">No placements to show.</p>
        )}
        {placements?.map((placement) => (
          <PlacementCard
            key={placement.id}
            placement={placement}
            user={user}
            onChange={updatePlacement}
          />
        ))}
      </section>
      {user.role === 'student' && !!placements?.length && <OjtAttendance />}
      <OjtDocuments canUpload={user.role === 'student' && !!placements?.length} />
    </div>
  );
}
