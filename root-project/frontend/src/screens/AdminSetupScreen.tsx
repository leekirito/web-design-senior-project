import { useEffect, useState } from 'react';
import { apiRequest, errorText } from '../lib/api';
import type { AuthUser } from '../lib/auth';
import { formatDateRange, formatShift } from '../lib/format';
import type { Company, Placement, Setup } from '../lib/types';
import { Button } from '../components/Button';
import { DataTable, type DataTableColumn } from '../components/DataTable';
import { EmptyState, ErrorState, InlineAlert, SkeletonList } from '../components/Feedback';
import { SelectField, TextField } from '../components/Field';
import { PageHeader, Panel } from '../components/Panel';
import { SaveForm } from '../components/SaveForm';
import { StatusBadge } from '../components/StatusBadge';
import { Tabs } from '../components/Tabs';

type SetupTab = 'companies' | 'supervisors' | 'placements';

function AccountFields({ existing }: { existing: AuthUser[] }) {
  const [userId, setUserId] = useState('');
  const selectedId = existing.some((user) => String(user.id) === userId) ? userId : '';

  return (
    <>
      {existing.length > 0 && (
        <SelectField
          label="Account"
          name="user_id"
          value={selectedId}
          onChange={(event) => setUserId(event.target.value)}
          hint="Choose an unassigned account, or leave blank to create a new one."
        >
          <option value="">Create a new account</option>
          {existing.map((user) => (
            <option key={user.id} value={user.id}>
              {user.name} ({user.email})
            </option>
          ))}
        </SelectField>
      )}

      {!selectedId && (
        <div className="grid gap-3 sm:grid-cols-3">
          <TextField label="Full name" name="name" maxLength={255} required />
          <TextField label="Email" name="email" type="email" maxLength={255} required />
          <TextField
            label="Initial password"
            name="password"
            type="password"
            minLength={8}
            autoComplete="new-password"
            hint="At least 8 characters."
            required
          />
        </div>
      )}
    </>
  );
}

function CompaniesTab({ setup, onSaved }: { setup: Setup; onSaved: (company: Company) => void }) {
  const [companyId, setCompanyId] = useState('');
  const company = setup.companies.find((item) => String(item.id) === companyId);

  const columns: DataTableColumn<Company>[] = [
    {
      key: 'name',
      header: 'Company',
      cell: (item) => (
        <div className="min-w-0">
          <p className="font-semibold text-ink">{item.name}</p>
          <p className="text-micro text-ink-muted">{item.address ?? 'No address on file'}</p>
        </div>
      ),
    },
    {
      key: 'contact',
      header: 'Contact',
      hideBelow: 'md',
      cell: (item) => <span className="text-ink">{item.contact ?? 'Ã¢â‚¬â€'}</span>,
    },
  ];

  return (
    <div className="grid gap-4 xl:grid-cols-[minmax(0,1.55fr)_minmax(320px,0.9fr)] xl:items-start">
      <DataTable
        caption="Partner companies with address and contact"
        columns={columns}
        rows={setup.companies}
        rowKey={(item) => item.id}
        mobileTitle={(item) => item.name}
        actions={(item) => (
          <Button
            variant="ghost"
            size="sm"
            onClick={() => setCompanyId(String(item.id))}
            aria-label={`Edit ${item.name}`}
          >
            Edit
          </Button>
        )}
        empty={
          <EmptyState
            icon="building"
            title="No partner companies yet"
            description="Add the first company before creating student placements."
          />
        }
      />

      <Panel className="xl:sticky xl:top-24">
        <CompanyForm
          key={company?.id ?? 'new'}
          company={company}
          onSaved={onSaved}
          onCancel={company ? () => setCompanyId('') : undefined}
        />
      </Panel>
    </div>
  );
}

function CompanyForm({
  company,
  onSaved,
  onCancel,
}: {
  company?: Company;
  onSaved: (company: Company) => void;
  onCancel?: () => void;
}) {
  return (
    <SaveForm
      title={company ? 'Edit company' : 'New company'}
      description={
        company
          ? 'Update the partner company record.'
          : 'Add a partner company that can host student placements.'
      }
      submitLabel={company ? 'Save company' : 'Add company'}
      successMessage={company ? 'Company saved.' : 'Company added.'}
      resetAfterSave={!company}
      onCancel={onCancel}
      onSave={async (data) => {
        onSaved(
          await apiRequest<Company>(`/admin/companies${company ? `/${company.id}` : ''}`, {
            method: company ? 'PATCH' : 'POST',
            body: Object.fromEntries(data),
          }),
        );
      }}
    >
      <TextField
        label="Company name"
        name="name"
        defaultValue={company?.name}
        maxLength={255}
        required
      />
      <TextField
        label="Address"
        name="address"
        defaultValue={company?.address ?? ''}
        maxLength={255}
        hint="Office or site address."
      />
      <TextField
        label="Contact"
        name="contact"
        defaultValue={company?.contact ?? ''}
        maxLength={255}
        hint="Partnership email or phone number."
      />
    </SaveForm>
  );
}

function SupervisorForm({ setup, onSaved }: { setup: Setup; onSaved: (user: AuthUser) => void }) {
  const [type, setType] = useState<'advisor' | 'mentor'>('advisor');

  return (
    <SaveForm
      title="Add supervisor"
      description="Create a new account or assign an existing unassigned account."
      submitLabel="Add supervisor"
      successMessage="Supervisor added."
      resetAfterSave
      onSave={async (data) => {
        onSaved(
          await apiRequest<AuthUser>('/admin/supervisors', {
            method: 'POST',
            body: Object.fromEntries(data),
          }),
        );
      }}
    >
      <AccountFields existing={setup.unassigned} />
      <div className="grid gap-3 sm:grid-cols-2">
        <SelectField
          label="Supervisor type"
          name="supervisor_type"
          value={type}
          onChange={(event) => setType(event.target.value === 'mentor' ? 'mentor' : 'advisor')}
          required
        >
          <option value="advisor">Faculty advisor</option>
          <option value="mentor">Industry mentor</option>
        </SelectField>

        {type === 'mentor' && (
          <SelectField
            label="Company"
            name="company_id"
            defaultValue=""
            hint="Mentors belong to one partner company."
            required
          >
            <option value="" disabled>
              Select a company
            </option>
            {setup.companies.map((company) => (
              <option key={company.id} value={company.id}>
                {company.name}
              </option>
            ))}
          </SelectField>
        )}
      </div>
    </SaveForm>
  );
}

function SupervisorsTab({ setup, onSaved }: { setup: Setup; onSaved: (user: AuthUser) => void }) {
  const columns: DataTableColumn<AuthUser>[] = [
    {
      key: 'name',
      header: 'Supervisor',
      cell: (user) => (
        <div className="min-w-0">
          <p className="whitespace-normal break-words font-semibold text-ink">{user.name}</p>
          <p className="whitespace-normal break-all text-micro text-ink-muted">{user.email}</p>
        </div>
      ),
    },
    {
      key: 'type',
      header: 'Role',
      cell: (user) => (
        <StatusBadge
          tone={user.supervisor_type === 'advisor' ? 'info' : 'neutral'}
          icon={user.supervisor_type === 'advisor' ? 'graduation' : 'building'}
        >
          {user.supervisor_type === 'advisor' ? 'Faculty advisor' : 'Industry mentor'}
        </StatusBadge>
      ),
    },
    {
      key: 'company',
      header: 'Company',
      hideBelow: 'md',
      cell: (user) => (
        <span className="text-ink">
          {user.company_id === null
            ? 'Ã¢â‚¬â€'
            : (setup.companies.find((company) => company.id === user.company_id)?.name ?? 'Ã¢â‚¬â€')}
        </span>
      ),
    },
  ];

  return (
    <div className="grid gap-4 xl:grid-cols-[minmax(0,1.55fr)_minmax(320px,0.9fr)] xl:items-start">
      <DataTable
        caption="Faculty advisors and industry mentors"
        columns={columns}
        rows={setup.supervisors}
        rowKey={(user) => user.id}
        mobileTitle={(user) => user.name}
        empty={
          <EmptyState
            icon="users"
            title="No supervisors yet"
            description="Add a faculty advisor or industry mentor to review student logs."
          />
        }
      />

      <Panel className="xl:sticky xl:top-24">
        <SupervisorForm setup={setup} onSaved={onSaved} />
      </Panel>
    </div>
  );
}

function PlacementForm({
  setup,
  placement,
  onSaved,
  onCancel,
}: {
  setup: Setup;
  placement?: Placement;
  onSaved: (placement: Placement) => void;
  onCancel?: () => void;
}) {
  const [companyId, setCompanyId] = useState(placement?.company.id.toString() ?? '');
  const advisors = setup.supervisors.filter((user) => user.supervisor_type === 'advisor');
  const mentors = setup.supervisors.filter(
    (user) => user.supervisor_type === 'mentor' && String(user.company_id) === companyId,
  );

  return (
    <SaveForm
      title={placement ? 'Edit placement' : 'New placement'}
      description={
        placement
          ? 'Update the student, company, advisor, or mentor assignment.'
          : 'Connect a student to a company, a faculty advisor, and an industry mentor.'
      }
      submitLabel={placement ? 'Save placement' : 'Create placement'}
      successMessage={placement ? 'Placement saved.' : 'Placement created.'}
      resetAfterSave={!placement}
      onCancel={onCancel}
      onSave={async (data) => {
        const saved = await apiRequest<Placement>(
          `/admin/placements${placement ? `/${placement.id}` : ''}`,
          {
            method: placement ? 'PATCH' : 'POST',
            body: Object.fromEntries(data),
          },
        );
        onSaved(saved);
        if (!placement) setCompanyId('');
      }}
    >
      {!placement && <AccountFields existing={setup.unassigned} />}

      <div className="grid gap-3 sm:grid-cols-2">
        <TextField
          label="Student number"
          name="student_no"
          defaultValue={placement?.student_no}
          maxLength={50}
          required
        />
        <TextField
          label="Program"
          name="program"
          defaultValue={placement?.program}
          maxLength={100}
          required
        />
        <TextField
          label="Start date"
          name="start_date"
          type="date"
          defaultValue={placement?.start_date}
          required
        />
        <TextField
          label="End date"
          name="end_date"
          type="date"
          defaultValue={placement?.end_date}
          required
        />

        <SelectField
          label="Company"
          name="company_id"
          value={companyId}
          onChange={(event) => setCompanyId(event.target.value)}
          required
        >
          <option value="" disabled>
            Select a company
          </option>
          {setup.companies.map((company) => (
            <option key={company.id} value={company.id}>
              {company.name}
            </option>
          ))}
        </SelectField>

        <SelectField
          label="Faculty advisor"
          name="advisor_id"
          defaultValue={placement?.advisor.id ?? ''}
          required
        >
          <option value="" disabled>
            Select an advisor
          </option>
          {advisors.map((user) => (
            <option key={user.id} value={user.id}>
              {user.name}
            </option>
          ))}
        </SelectField>

        <SelectField
          key={companyId}
          label="Industry mentor"
          name="mentor_id"
          defaultValue={String(placement?.company.id) === companyId ? placement?.mentor.id : ''}
          hint={companyId ? undefined : 'Select a company first.'}
          required
        >
          <option value="" disabled>
            {companyId ? 'Select a mentor' : 'Select a company first'}
          </option>
          {mentors.map((user) => (
            <option key={user.id} value={user.id}>
              {user.name}
            </option>
          ))}
        </SelectField>
      </div>
    </SaveForm>
  );
}

function PlacementsTab({
  setup,
  placements,
  loading,
  error,
  onRetry,
  onSaved,
}: {
  setup: Setup;
  placements: Placement[] | null;
  loading: boolean;
  error: string | null;
  onRetry: () => void;
  onSaved: (placement: Placement) => void;
}) {
  const [placementId, setPlacementId] = useState('');
  const records = placements ?? [];
  const placement = records.find((item) => String(item.id) === placementId);

  const columns: DataTableColumn<Placement>[] = [
    {
      key: 'student',
      header: 'Student',
      cell: (item) => (
        <div className="min-w-0">
          <p className="whitespace-normal break-words font-semibold text-ink">{item.student.name}</p>
          <p className="whitespace-normal break-words text-micro tabular-nums text-ink-muted">
            {item.student_no} · {item.program}
          </p>
        </div>
      ),
    },
    {
      key: 'company',
      header: 'Company',
      cell: (item) => <span className="text-ink">{item.company.name}</span>,
    },
    {
      key: 'mentor',
      header: 'Mentor',
      hideBelow: 'lg',
      cell: (item) => <span className="text-ink">{item.mentor.name}</span>,
    },
    {
      key: 'advisor',
      header: 'Advisor',
      hideBelow: 'xl',
      cell: (item) => <span className="text-ink">{item.advisor.name}</span>,
    },
    {
      key: 'dates',
      header: 'Dates',
      hideBelow: 'lg',
      cell: (item) => (
        <span className="whitespace-nowrap tabular-nums text-ink">
          {formatDateRange(item.start_date, item.end_date)}
        </span>
      ),
    },
    {
      key: 'shift',
      header: 'Shift',
      hideBelow: 'xl',
      cell: (item) => (
        <span className="whitespace-nowrap tabular-nums text-ink">
          {formatShift(item.shift_start, item.shift_end)}
        </span>
      ),
    },
  ];

  return (
    <div className="grid gap-4 xl:grid-cols-[minmax(0,1.55fr)_minmax(320px,0.9fr)] xl:items-start">
      <DataTable
        caption="Student placements with company, supervisors, dates, and shift"
        columns={columns}
        rows={records}
        rowKey={(item) => item.id}
        loading={loading}
        error={error}
        onRetry={onRetry}
        mobileTitle={(item) => item.student.name}
        actions={(item) => (
          <Button
            variant="ghost"
            size="sm"
            onClick={() => setPlacementId(String(item.id))}
            aria-label={`Edit placement for ${item.student.name}`}
          >
            Edit
          </Button>
        )}
        empty={
          <EmptyState
            icon="briefcase"
            title="No placements yet"
            description="Create a placement to connect a student, company, faculty advisor, and industry mentor."
          />
        }
      />

      <Panel className="xl:sticky xl:top-24">
        <PlacementForm
          key={placement?.id ?? 'new'}
          setup={setup}
          placement={placement}
          onSaved={(saved) => {
            onSaved(saved);
            if (placement) setPlacementId(String(saved.id));
          }}
          onCancel={placement ? () => setPlacementId('') : undefined}
        />
      </Panel>
    </div>
  );
}

export function AdminSetupScreen({
  placements,
  placementsLoading,
  placementsError,
  onRetryPlacements,
  onPlacementChange,
}: {
  placements: Placement[] | null;
  placementsLoading: boolean;
  placementsError: string | null;
  onRetryPlacements: () => void;
  onPlacementChange: (placement: Placement) => void;
}) {
  const [tab, setTab] = useState<SetupTab>('companies');
  const [setup, setSetup] = useState<Setup | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [reloadToken, setReloadToken] = useState(0);

  useEffect(() => {
    const controller = new AbortController();

    void apiRequest<Setup>('/admin/setup', { signal: controller.signal })
      .then((data) => {
        if (!controller.signal.aborted) {
          setSetup(data);
          setError('');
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

  function refresh() {
    setLoading(true);
    setReloadToken((token) => token + 1);
    onRetryPlacements();
  }

  function companySaved(company: Company) {
    setSetup(
      (current) =>
        current && {
          ...current,
          companies: [...current.companies.filter((item) => item.id !== company.id), company].sort(
            (first, second) => first.name.localeCompare(second.name),
          ),
        },
    );
  }

  function supervisorSaved(user: AuthUser) {
    setSetup(
      (current) =>
        current && {
          ...current,
          supervisors: [...current.supervisors.filter((item) => item.id !== user.id), user].sort(
            (first, second) => first.name.localeCompare(second.name),
          ),
          unassigned: current.unassigned.filter((account) => account.id !== user.id),
        },
    );
  }

  function placementSaved(placement: Placement) {
    onPlacementChange(placement);
    setSetup(
      (current) =>
        current && {
          ...current,
          unassigned: current.unassigned.filter((account) => account.id !== placement.student.id),
        },
    );
  }

  const summary =
    loading && !setup
      ? 'Loading setup recordsÃ¢â‚¬Â¦'
      : setup
        ? `${setup.companies.length} ${
            setup.companies.length === 1 ? 'company' : 'companies'
          } Ã‚Â· ${setup.supervisors.length} ${
            setup.supervisors.length === 1 ? 'supervisor' : 'supervisors'
          } Ã‚Â· ${placements?.length ?? 0} ${
            (placements?.length ?? 0) === 1 ? 'placement' : 'placements'
          }`
        : 'Companies, supervisors, and student placements';

  return (
    <div className="flex flex-col gap-5">
      <PageHeader
        title="Setup"
        description={summary}
        actions={
          <Button
            variant="secondary"
            size="sm"
            leadingIcon="refresh"
            loading={loading}
            onClick={refresh}
          >
            Refresh
          </Button>
        }
      />

      {error && setup && (
        <InlineAlert tone="danger" title="Setup may be out of date">
          {error}{' '}
          <button type="button" onClick={refresh} className="font-semibold underline">
            Retry
          </button>
        </InlineAlert>
      )}

      {!setup && loading && (
        <Panel>
          <div className="mb-4 flex gap-2">
            <span className="h-8 w-24 rounded bg-line/60" />
            <span className="h-8 w-28 rounded bg-line/60" />
            <span className="h-8 w-24 rounded bg-line/60" />
          </div>
          <SkeletonList rows={4} />
        </Panel>
      )}

      {!setup && !loading && error && <ErrorState message={error} onRetry={refresh} />}

      {setup && (
        <div className="flex flex-col gap-4">
          <Tabs
            label="Setup sections"
            value={tab}
            onChange={setTab}
            items={[
              { id: 'companies', label: 'Companies', badge: setup.companies.length },
              { id: 'supervisors', label: 'Supervisors', badge: setup.supervisors.length },
              {
                id: 'placements',
                label: 'Placements',
                badge: placements?.length ?? 0,
              },
            ]}
          />

          <div
            role="tabpanel"
            aria-label={
              tab === 'companies'
                ? 'Companies'
                : tab === 'supervisors'
                  ? 'Supervisors'
                  : 'Placements'
            }
          >
            <h2 className="sr-only">
              {tab === 'companies'
                ? 'Partner companies'
                : tab === 'supervisors'
                  ? 'Supervisors'
                  : 'Student placements'}
            </h2>
            {tab === 'companies' && <CompaniesTab setup={setup} onSaved={companySaved} />}
            {tab === 'supervisors' && <SupervisorsTab setup={setup} onSaved={supervisorSaved} />}
            {tab === 'placements' && (
              <PlacementsTab
                setup={setup}
                placements={placements}
                loading={placementsLoading}
                error={placementsError}
                onRetry={onRetryPlacements}
                onSaved={placementSaved}
              />
            )}
          </div>
        </div>
      )}
    </div>
  );
}
