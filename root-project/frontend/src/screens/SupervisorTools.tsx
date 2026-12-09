import { useEffect, useState } from 'react';
import { Button } from '../components/Button';
import { DataTable, type DataTableColumn } from '../components/DataTable';
import { EmptyState, InlineAlert } from '../components/Feedback';
import { SelectField, TextField } from '../components/Field';
import { PageHeader, Panel } from '../components/Panel';
import { SaveForm } from '../components/SaveForm';
import { StatusBadge } from '../components/StatusBadge';
import { Tabs } from '../components/Tabs';
import { apiRequest, errorText } from '../lib/api';
import type { AuthUser } from '../lib/auth';
import { formatDate, formatMinutes, formatShift } from '../lib/format';
import type { Placement } from '../lib/types';

interface RiskRow {
  id: number;
  name: string;
  company: string;
  approved: number;
  completion: number | null;
  last_log: string | null;
  overdue: number;
  risk: 'on_track' | 'at_risk' | 'critical';
}

interface RiskPage {
  items: RiskRow[];
  total: number;
  page: number;
  per_page: number;
}

const riskLabel = { on_track: 'On track', at_risk: 'At risk', critical: 'Critical' };
const riskTone = { on_track: 'success', at_risk: 'warning', critical: 'danger' } as const;

function RiskTable({
  placements,
  onReview,
}: {
  placements: Placement[];
  onReview: (id: number) => void;
}) {
  const [query, setQuery] = useState({
    q: '',
    company_id: '',
    risk: '',
    sort: 'name',
    direction: 'asc',
    page: '1',
  });
  const [result, setResult] = useState<RiskPage | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const companies = [
    ...new Map(placements.map((placement) => [placement.company.id, placement.company])).values(),
  ];

  useEffect(() => {
    const controller = new AbortController();
    const request = window.setTimeout(() => {
      setLoading(true);
      void apiRequest<RiskPage>('/supervisor/risk?' + new URLSearchParams(query), {
        signal: controller.signal,
      })
        .then((data) => {
          if (!controller.signal.aborted) {
            setResult(data);
            setError('');
          }
        })
        .catch((err: unknown) => {
          if (!controller.signal.aborted) setError(errorText(err));
        })
        .finally(() => {
          if (!controller.signal.aborted) setLoading(false);
        });
    }, 120);
    return () => {
      window.clearTimeout(request);
      controller.abort();
    };
  }, [query]);

  function filter(key: keyof typeof query, value: string) {
    setQuery((current) => ({ ...current, page: '1', [key]: value }));
  }

  const columns: DataTableColumn<RiskRow>[] = [
    { key: 'name', header: 'Student', cell: (row) => row.name },
    { key: 'company', header: 'Company', cell: (row) => row.company },
    { key: 'approved', header: 'Approved', cell: (row) => formatMinutes(row.approved) },
    {
      key: 'completion',
      header: 'Completion',
      cell: (row) => (row.completion === null ? '—' : row.completion + '%'),
    },
    {
      key: 'last_log',
      header: 'Last log',
      cell: (row) => (row.last_log ? formatDate(row.last_log) : '—'),
    },
    { key: 'overdue', header: 'Overdue reports', cell: (row) => row.overdue },
    {
      key: 'risk',
      header: 'Risk',
      cell: (row) => <StatusBadge tone={riskTone[row.risk]}>{riskLabel[row.risk]}</StatusBadge>,
    },
  ];

  return (
    <div className="space-y-4">
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        <TextField
          label="Search student"
          type="search"
          value={query.q}
          onChange={(event) => filter('q', event.target.value)}
        />
        <SelectField
          label="Company"
          value={query.company_id}
          onChange={(event) => filter('company_id', event.target.value)}
        >
          <option value="">All companies</option>
          {companies.map((company) => (
            <option key={company.id} value={company.id}>
              {company.name}
            </option>
          ))}
        </SelectField>
        <SelectField
          label="Risk status"
          value={query.risk}
          onChange={(event) => filter('risk', event.target.value)}
        >
          <option value="">All statuses</option>
          {Object.entries(riskLabel).map(([value, label]) => (
            <option key={value} value={value}>
              {label}
            </option>
          ))}
        </SelectField>
        <SelectField
          label="Sort by"
          value={query.sort}
          onChange={(event) => filter('sort', event.target.value)}
        >
          {columns.map((column) => (
            <option key={column.key} value={column.key}>
              {column.header}
            </option>
          ))}
        </SelectField>
        <SelectField
          label="Order"
          value={query.direction}
          onChange={(event) => filter('direction', event.target.value)}
        >
          <option value="asc">Ascending</option>
          <option value="desc">Descending</option>
        </SelectField>
      </div>
      <DataTable
        caption="Risk status of assigned students"
        rows={result?.items ?? []}
        columns={columns}
        rowKey={(row) => row.id}
        loading={loading}
        error={error}
        onRetry={() => setQuery({ ...query })}
        onRowClick={(row) => onReview(row.id)}
        actions={(row) => (
          <Button size="sm" variant="ghost" onClick={() => onReview(row.id)}>
            Review logs
          </Button>
        )}
        empty={
          <EmptyState
            icon="search"
            title="No matching students"
            description="Try another risk, company, or name filter."
          />
        }
      />
      {result && result.total > 0 && (
        <div className="flex flex-wrap items-center gap-3 text-small text-ink-muted">
          <Button
            size="sm"
            variant="secondary"
            disabled={loading || result.page <= 1}
            onClick={() => filter('page', String(result.page - 1))}
          >
            Previous
          </Button>
          <span>
            Page {result.page} of {Math.ceil(result.total / result.per_page)} · {result.total}{' '}
            students
          </span>
          <Button
            size="sm"
            variant="secondary"
            disabled={loading || result.page * result.per_page >= result.total}
            onClick={() => filter('page', String(result.page + 1))}
          >
            Next
          </Button>
        </div>
      )}
    </div>
  );
}

interface Group {
  id: number;
  name: string;
  placement_ids: number[];
}
interface GroupPreview {
  preview_token: string;
  values: Record<string, string | number>;
  students: {
    id: number;
    student: string;
    before: { required_hours?: number; shift_start?: string; shift_end?: string };
  }[];
}

function GroupBulkForm({
  group,
  mentor,
  onApplied,
}: {
  group: Group;
  mentor: boolean;
  onApplied: () => void;
}) {
  const [setting, setSetting] = useState('required_hours');
  const [preview, setPreview] = useState<GroupPreview | null>(null);
  const [notice, setNotice] = useState('');
  const endpoint = '/student-groups/' + group.id + '/bulk';

  return (
    <div className="space-y-4">
      <SaveForm
        title="Group settings"
        submitLabel="Preview change"
        onSave={async (data) => {
          setPreview(null);
          setNotice('');
          setPreview(
            await apiRequest<GroupPreview>(endpoint, {
              method: 'POST',
              body: Object.fromEntries(data),
            }),
          );
        }}
      >
        <SelectField
          name="setting"
          label="Setting"
          value={setting}
          onChange={(event) => {
            setSetting(event.target.value);
            setPreview(null);
          }}
        >
          <option value="required_hours">Required hours</option>
          {mentor && <option value="shift">Shift schedule</option>}
        </SelectField>
        {setting === 'shift' ? (
          <div className="grid gap-3 sm:grid-cols-2">
            <TextField
              name="shift_start"
              label="Shift start"
              type="time"
              required
              onChange={() => setPreview(null)}
            />
            <TextField
              name="shift_end"
              label="Shift end"
              type="time"
              required
              onChange={() => setPreview(null)}
            />
          </div>
        ) : (
          <TextField
            name="required_hours"
            label="Required hours"
            type="number"
            min={1}
            max={65535}
            required
            onChange={() => setPreview(null)}
          />
        )}
      </SaveForm>
      {preview && (
        <SaveForm
          title="Confirm group change"
          submitLabel="Apply change"
          onSave={async () => {
            const result = await apiRequest<{ updated: number }>(endpoint, {
              method: 'POST',
              body: { ...preview.values, setting, preview_token: preview.preview_token },
            });
            setPreview(null);
            setNotice('Updated ' + result.updated + ' students.');
            onApplied();
          }}
        >
          <p className="text-small text-ink">
            New value{' '}
            {setting === 'shift'
              ? formatShift(String(preview.values.shift_start), String(preview.values.shift_end))
              : preview.values.required_hours + ' hours'}
          </p>
          <ul className="max-h-48 space-y-1 overflow-auto text-small text-ink-muted">
            {preview.students.map(({ id, student, before }) => (
              <li key={id}>
                {student} ·{' '}
                {setting === 'shift'
                  ? formatShift(before.shift_start ?? null, before.shift_end ?? null)
                  : before.required_hours == null
                    ? 'Not set'
                    : before.required_hours + ' hours'}
              </li>
            ))}
          </ul>
        </SaveForm>
      )}
      {notice && <InlineAlert tone="success">{notice}</InlineAlert>}
    </div>
  );
}

function StudentGroups({
  placements,
  user,
  onApplied,
}: {
  placements: Placement[];
  user: AuthUser;
  onApplied: () => void;
}) {
  const [groups, setGroups] = useState<Group[]>([]);
  const [selected, setSelected] = useState('');
  const [error, setError] = useState('');
  const group = groups.find((item) => String(item.id) === selected);
  useEffect(() => {
    const controller = new AbortController();
    void apiRequest<Group[]>('/student-groups', { signal: controller.signal })
      .then((result) => {
        if (!controller.signal.aborted) setGroups(result);
      })
      .catch((failure: unknown) => {
        if (!controller.signal.aborted) setError(errorText(failure));
      });
    return () => controller.abort();
  }, []);

  return (
    <div className="grid gap-5 lg:grid-cols-2">
      <Panel className="space-y-4">
        {error && <InlineAlert tone="danger">{error}</InlineAlert>}
        <SelectField
          label="Group"
          value={selected}
          onChange={(event) => setSelected(event.target.value)}
        >
          <option value="">Create a group</option>
          {groups.map((item) => (
            <option key={item.id} value={item.id}>
              {item.name}
            </option>
          ))}
        </SelectField>
        <SaveForm
          key={selected}
          title={group ? 'Edit student group' : 'New student group'}
          submitLabel="Save group"
          onSave={async (data) => {
            const item = await apiRequest<Group>(
              '/student-groups' + (group ? '/' + group.id : ''),
              {
                method: group ? 'PUT' : 'POST',
                body: {
                  name: data.get('name'),
                  placement_ids: data.getAll('placement_ids').map(Number),
                },
              },
            );
            setGroups((current) => [...current.filter((entry) => entry.id !== item.id), item]);
            setSelected(String(item.id));
          }}
        >
          <TextField
            name="name"
            label="Group name"
            defaultValue={group?.name ?? ''}
            maxLength={100}
            required
          />
          <fieldset className="max-h-56 space-y-2 overflow-auto">
            <legend className="mb-1 text-small font-medium text-ink">Assigned students</legend>
            {placements.map((item) => (
              <label key={item.id} className="flex items-center gap-2 text-small text-ink">
                <input
                  type="checkbox"
                  name="placement_ids"
                  value={item.id}
                  defaultChecked={group?.placement_ids.includes(item.id)}
                />
                {item.student.name}
              </label>
            ))}
          </fieldset>
        </SaveForm>
      </Panel>
      {group && (
        <Panel>
          <GroupBulkForm
            key={group.id + ':' + group.placement_ids.join(',')}
            group={group}
            mentor={user.supervisor_type === 'mentor'}
            onApplied={onApplied}
          />
        </Panel>
      )}
    </div>
  );
}

export function SupervisorTools({
  placements,
  user,
  onReview,
  onApplied,
}: {
  placements: Placement[];
  user: AuthUser;
  onReview: (id: number) => void;
  onApplied: () => void;
}) {
  const [tab, setTab] = useState<'risk' | 'groups'>('risk');

  return (
    <div className="space-y-5">
      <PageHeader
        title="Student monitoring"
        description="Review risk and manage groups of assigned students."
      />
      <Tabs
        items={[
          { id: 'risk', label: 'Risk status' },
          { id: 'groups', label: 'Student groups' },
        ]}
        value={tab}
        onChange={setTab}
        label="Student monitoring"
      />
      {tab === 'risk' ? (
        <RiskTable placements={placements} onReview={onReview} />
      ) : (
        <StudentGroups placements={placements} user={user} onApplied={onApplied} />
      )}
    </div>
  );
}
