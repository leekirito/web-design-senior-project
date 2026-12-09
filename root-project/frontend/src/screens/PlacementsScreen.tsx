import { useState, type ReactNode } from 'react';
import { apiRequest } from '../lib/api';
import type { AuthUser } from '../lib/auth';
import { formatDate, formatShift, placementTimeline } from '../lib/format';
import type { Placement } from '../lib/types';
import { Button } from '../components/Button';
import { DataTable, type DataTableColumn } from '../components/DataTable';
import { EmptyState } from '../components/Feedback';
import { TextAreaField, TextField } from '../components/Field';
import { Icon } from '../components/Icon';
import { PageHeader, Panel } from '../components/Panel';
import { ProgressBar } from '../components/ProgressBar';
import { SaveForm } from '../components/SaveForm';

function TimelineCell({ placement }: { placement: Placement }) {
  const timeline = placementTimeline(placement.start_date, placement.end_date);

  return (
    <div className="flex min-w-32 flex-col gap-1">
      <div className="flex items-center gap-2">
        <span className="h-1.5 w-14 overflow-hidden rounded-full bg-neutral-bg" aria-hidden="true">
          <span
            className="block h-full rounded-full bg-primary"
            style={{ width: `${timeline.percent}%` }}
          />
        </span>
        <span className="text-micro tabular-nums text-ink-muted">{timeline.label}</span>
      </div>
      <span className="text-micro tabular-nums text-ink-muted">
        {placement.required_hours === null
          ? 'Required hours not set'
          : `${placement.required_hours.toLocaleString()} h required`}
      </span>
    </div>
  );
}

function Fact({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div>
      <dt className="text-micro text-ink-muted">{label}</dt>
      <dd className="mt-0.5 text-small font-medium text-ink">{children}</dd>
    </div>
  );
}

function PlacementDetail({
  placement,
  user,
  onClose,
  onPlacementChange,
  onOpenSetup,
}: {
  placement: Placement;
  user: AuthUser;
  onClose: () => void;
  onPlacementChange: (placement: Placement) => void;
  onOpenSetup?: () => void;
}) {
  const timeline = placementTimeline(placement.start_date, placement.end_date);
  const isMentor = user.role === 'supervisor' && user.supervisor_type === 'mentor';
  const isSupervisor = user.role === 'supervisor';

  async function update(path: string, body: Record<string, unknown>) {
    onPlacementChange(
      await apiRequest<Placement>(`/placements/${placement.id}${path}`, {
        method: 'PATCH',
        body,
      }),
    );
  }

  return (
    <Panel>
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-line pb-3">
        <div className="min-w-0">
          <h2 className="text-h3 font-semibold text-ink">{placement.student.name}</h2>
          <p className="mt-0.5 text-small tabular-nums text-ink-muted">
            {placement.student_no} · {placement.program}
          </p>
        </div>
        <Button variant="ghost" size="sm" leadingIcon="x" onClick={onClose}>
          Close
        </Button>
      </div>

      <div className="mt-4 grid gap-5 xl:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
        <div>
          <dl className="grid grid-cols-2 gap-x-4 gap-y-3">
            <Fact label="Company">{placement.company.name}</Fact>
            <Fact label="Industry mentor">{placement.mentor.name}</Fact>
            <Fact label="Faculty advisor">{placement.advisor.name}</Fact>
            <Fact label="Shift (Asia/Manila)">
              <span className="tabular-nums">
                {formatShift(placement.shift_start, placement.shift_end)}
              </span>
            </Fact>
            <Fact label="Placement dates">
              <span className="tabular-nums">
                {formatDate(`${placement.start_date}T00:00:00+08:00`)} –{' '}
                {formatDate(`${placement.end_date}T00:00:00+08:00`)}
              </span>
            </Fact>
            <Fact label="Required hours">
              <span className="tabular-nums">
                {placement.required_hours === null
                  ? 'Not set'
                  : `${placement.required_hours.toLocaleString()} hours`}
              </span>
            </Fact>
          </dl>

          <ProgressBar
            className="mt-5"
            value={timeline.percent}
            label="Placement timeline"
            valueLabel={timeline.label}
          />
        </div>

        <div className="flex flex-col gap-4">
          {isSupervisor && (
            <div className="rounded-panel border border-line p-4">
              <SaveForm
                title="Required hours"
                description="Total hours the program requires for this placement."
                submitLabel="Save hours"
                onSave={(data) =>
                  update('/required-hours', { required_hours: Number(data.get('required_hours')) })
                }
              >
                <TextField
                  label="Required hours"
                  name="required_hours"
                  type="number"
                  min={1}
                  max={65535}
                  step={1}
                  defaultValue={placement.required_hours ?? ''}
                  hint="Between 1 and 65,535 hours."
                  required
                />
              </SaveForm>
            </div>
          )}

          {isMentor && (
            <div className="rounded-panel border border-line p-4">
              <SaveForm
                title="Shift window"
                description="Attendance uses Asia/Manila time; clock-out is allowed up to 3 hours after shift end."
                submitLabel="Save shift"
                onSave={(data) => update('/shift', Object.fromEntries(data))}
              >
                <div className="grid gap-3 sm:grid-cols-2">
                  <TextField
                    label="Shift start"
                    name="shift_start"
                    type="time"
                    defaultValue={placement.shift_start?.slice(0, 5)}
                    required
                  />
                  <TextField
                    label="Shift end"
                    name="shift_end"
                    type="time"
                    defaultValue={placement.shift_end?.slice(0, 5)}
                    required
                  />
                </div>
              </SaveForm>
            </div>
          )}

          {user.role === 'admin' && onOpenSetup && (
            <div className="flex flex-col gap-3 rounded-panel border border-line p-4">
              <div>
                <p className="text-small font-semibold text-ink">Assignment details</p>
                <p className="mt-0.5 text-small text-ink-muted">
                  Student, company, advisor, and mentor assignments are edited in Setup.
                </p>
              </div>
              <Button variant="secondary" size="sm" leadingIcon="building" onClick={onOpenSetup}>
                Open Setup
              </Button>
            </div>
          )}

          {isSupervisor && (
            <div className="rounded-panel border border-line p-4">
              <SaveForm
                title="Past-day hours"
                submitLabel="Save credited hours"
                resetAfterSave
                description="Add a past entry or correct its credited time. The reason is saved with the edit."
                onSave={async (data) => {
                  await apiRequest('/placements/' + placement.id + '/manual-hours', {
                    method: 'POST',
                    body: Object.fromEntries(data),
                  });
                }}
              >
                <TextField
                  label="Attendance date"
                  name="date"
                  type="date"
                  min={placement.start_date}
                  max={placement.end_date}
                  required
                />
                <TextField
                  label="Credited minutes"
                  name="minutes"
                  type="number"
                  min={0}
                  max={480}
                  required
                />
                <TextAreaField label="Reason" name="reason" maxLength={2000} required />
              </SaveForm>
            </div>
          )}

          {user.role === 'student' && (
            <p className="rounded-control border border-line bg-surface-2 px-3 py-2 text-small text-ink-muted">
              Contact your industry mentor to change the shift, or your administrator to change the
              placement record.
            </p>
          )}
        </div>
      </div>
    </Panel>
  );
}

export function PlacementsScreen({
  user,
  placements,
  loading,
  error,
  onRetry,
  onPlacementChange,
  onOpenSetup,
}: {
  user: AuthUser;
  placements: Placement[] | null;
  loading: boolean;
  error: string | null;
  onRetry: () => void;
  onPlacementChange: (placement: Placement) => void;
  onOpenSetup?: () => void;
}) {
  const [query, setQuery] = useState('');
  const [selectedId, setSelectedId] = useState<number | null>(null);

  const records = placements ?? [];
  const needle = query.trim().toLowerCase();
  const filtered = needle
    ? records.filter((placement) =>
        [
          placement.student.name,
          placement.student_no,
          placement.program,
          placement.company.name,
          placement.mentor.name,
          placement.advisor.name,
        ]
          .join(' ')
          .toLowerCase()
          .includes(needle),
      )
    : records;

  const companies = new Set(records.map((placement) => placement.company.name));
  const selected = records.find((placement) => placement.id === selectedId) ?? null;

  const summary = loading
    ? 'Loading placement records…'
    : `${records.length} ${records.length === 1 ? 'student' : 'students'} · ${companies.size} ${
        companies.size === 1 ? 'partner company' : 'partner companies'
      }`;

  const columns: DataTableColumn<Placement>[] = [
    {
      key: 'student',
      header: 'Student',
      cell: (placement) => (
        <div className="min-w-0">
          <p className="font-semibold text-ink">{placement.student.name}</p>
          <p className="truncate text-micro tabular-nums text-ink-muted">
            {placement.student_no} · {placement.program}
          </p>
        </div>
      ),
    },
    {
      key: 'company',
      header: 'Company',
      cell: (placement) => <span className="text-ink">{placement.company.name}</span>,
    },
    {
      key: 'mentor',
      header: 'Mentor',
      hideBelow: 'lg',
      cell: (placement) => <span className="text-ink">{placement.mentor.name}</span>,
    },
    {
      key: 'advisor',
      header: 'Advisor',
      hideBelow: 'xl',
      cell: (placement) => <span className="text-ink">{placement.advisor.name}</span>,
    },
    {
      key: 'shift',
      header: 'Shift',
      hideBelow: 'lg',
      cell: (placement) => (
        <span className="whitespace-nowrap tabular-nums text-ink">
          {formatShift(placement.shift_start, placement.shift_end)}
        </span>
      ),
    },
    {
      key: 'timeline',
      header: 'Timeline',
      hideBelow: 'md',
      cell: (placement) => <TimelineCell placement={placement} />,
    },
  ];

  return (
    <div className="flex flex-col gap-5">
      <PageHeader
        title={user.role === 'student' ? 'My placement' : 'Placements'}
        description={summary}
        actions={
          <>
            <Button
              variant="secondary"
              size="sm"
              leadingIcon="refresh"
              loading={loading}
              onClick={onRetry}
            >
              Refresh
            </Button>
            {user.role === 'admin' && onOpenSetup && (
              <Button size="sm" leadingIcon="plus" onClick={onOpenSetup}>
                Manage setup
              </Button>
            )}
          </>
        }
      />

      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <p className="text-small text-ink-muted">
          {needle
            ? `${filtered.length} of ${records.length} shown`
            : 'Select a student to open the full placement record.'}
        </p>
        <div className="relative w-full sm:w-80">
          <label htmlFor="placement-search" className="sr-only">
            Search placements
          </label>
          <Icon
            name="search"
            size={16}
            className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-ink-muted"
          />
          <input
            id="placement-search"
            type="search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Student, company, mentor, advisor"
            className="h-10 w-full rounded-control border border-line bg-surface pr-3 pl-9 text-small text-ink transition-colors placeholder:text-ink-muted/70 focus:border-focus focus:ring-2 focus:ring-focus/20 focus:outline-none"
          />
        </div>
      </div>

      <DataTable
        caption="Student placements with company, supervisors, shift, and timeline"
        columns={columns}
        rows={filtered}
        rowKey={(placement) => placement.id}
        loading={loading}
        error={error}
        onRetry={onRetry}
        mobileTitle={(placement) => placement.student.name}
        actions={(placement) => (
          <Button
            variant="ghost"
            size="sm"
            trailingIcon="chevronRight"
            onClick={() => setSelectedId(selectedId === placement.id ? null : placement.id)}
          >
            {selectedId === placement.id ? 'Hide' : 'View'}
          </Button>
        )}
        empty={
          needle ? (
            <EmptyState
              icon="search"
              title="No matching placements"
              description={`Nothing matches “${query.trim()}”. Try a student name, company, or student number.`}
              action={
                <Button variant="secondary" size="sm" onClick={() => setQuery('')}>
                  Clear search
                </Button>
              }
            />
          ) : (
            <EmptyState
              icon="briefcase"
              title="No placements on file"
              description={
                user.role === 'admin'
                  ? 'Create a student placement in Setup to start attendance, logs, and documents.'
                  : 'Placements appear here once the administrator assigns a student to a company.'
              }
              action={
                user.role === 'admin' && onOpenSetup ? (
                  <Button size="sm" leadingIcon="plus" onClick={onOpenSetup}>
                    Open setup
                  </Button>
                ) : undefined
              }
            />
          )
        }
      />

      {selected && (
        <PlacementDetail
          placement={selected}
          user={user}
          onClose={() => setSelectedId(null)}
          onPlacementChange={onPlacementChange}
          onOpenSetup={onOpenSetup}
        />
      )}
    </div>
  );
}
