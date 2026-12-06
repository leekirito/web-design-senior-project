import { useEffect, useState } from 'react';
import { Field, SaveForm, inputClass } from './OjtForm';
import type { NamedRecord, Placement } from './OjtWorkspace';
import { apiRequest, errorText } from './lib/api';
import type { AuthUser } from './lib/auth';

interface Company extends NamedRecord {
  address: string | null;
  contact: string | null;
}

interface Setup {
  companies: Company[];
  supervisors: AuthUser[];
  unassigned: AuthUser[];
}

function Options({ records }: { records: NamedRecord[] }) {
  return records.map((record) => (
    <option key={record.id} value={record.id}>
      {record.name}
    </option>
  ));
}

function AccountFields({ existing }: { existing: AuthUser[] }) {
  const [userId, setUserId] = useState('');
  const selectedId = existing.some((user) => String(user.id) === userId) ? userId : '';

  return (
    <>
      {existing.length > 0 && (
        <Field label="Account">
          <select
            name="user_id"
            value={selectedId}
            onChange={(event) => setUserId(event.target.value)}
            className={inputClass}
          >
            <option value="">Create a new account</option>
            {existing.map((user) => (
              <option key={user.id} value={user.id}>
                {user.name} ({user.email})
              </option>
            ))}
          </select>
        </Field>
      )}
      {!selectedId && (
        <div className="grid gap-3 sm:grid-cols-3">
          <Field label="Full name">
            <input name="name" maxLength={255} required className={inputClass} />
          </Field>
          <Field label="Email">
            <input name="email" type="email" maxLength={255} required className={inputClass} />
          </Field>
          <Field label="Initial password">
            <input
              name="password"
              type="password"
              minLength={8}
              autoComplete="new-password"
              required
              className={inputClass}
            />
          </Field>
        </div>
      )}
    </>
  );
}

function CompanyForm({
  company,
  onSaved,
}: {
  company?: Company;
  onSaved: (company: Company) => void;
}) {
  async function save(data: FormData) {
    onSaved(
      await apiRequest<Company>('/admin/companies' + (company ? '/' + company.id : ''), {
        method: company ? 'PATCH' : 'POST',
        body: Object.fromEntries(data),
      }),
    );
  }

  return (
    <SaveForm
      title={company ? 'Save company' : 'Add company'}
      onSave={save}
      resetAfterSave={!company}
    >
      <div className="grid gap-3 sm:grid-cols-3">
        <Field label="Company name">
          <input
            name="name"
            defaultValue={company?.name}
            maxLength={255}
            required
            className={inputClass}
          />
        </Field>
        <Field label="Address">
          <input
            name="address"
            defaultValue={company?.address ?? ''}
            maxLength={255}
            className={inputClass}
          />
        </Field>
        <Field label="Contact">
          <input
            name="contact"
            defaultValue={company?.contact ?? ''}
            maxLength={255}
            className={inputClass}
          />
        </Field>
      </div>
    </SaveForm>
  );
}

function SupervisorForm({ setup, onSaved }: { setup: Setup; onSaved: (user: AuthUser) => void }) {
  const [type, setType] = useState('advisor');

  return (
    <SaveForm
      title="Add supervisor"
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
        <Field label="Supervisor type">
          <select
            name="supervisor_type"
            className={inputClass}
            value={type}
            onChange={(event) => setType(event.target.value)}
          >
            <option value="advisor">Faculty advisor</option>
            <option value="mentor">Industry mentor</option>
          </select>
        </Field>
        {type === 'mentor' && (
          <Field label="Company">
            <select name="company_id" defaultValue="" required className={inputClass}>
              <option value="" disabled>
                Select a company
              </option>
              <Options records={setup.companies} />
            </select>
          </Field>
        )}
      </div>
    </SaveForm>
  );
}

function PlacementForm({
  setup,
  placement,
  onSaved,
}: {
  setup: Setup;
  placement?: Placement;
  onSaved: (placement: Placement) => void;
}) {
  const [companyId, setCompanyId] = useState(placement?.company.id.toString() ?? '');
  const advisors = setup.supervisors.filter((user) => user.supervisor_type === 'advisor');
  const mentors = setup.supervisors.filter(
    (user) => user.supervisor_type === 'mentor' && String(user.company_id) === companyId,
  );

  async function save(data: FormData) {
    onSaved(
      await apiRequest<Placement>('/admin/placements' + (placement ? '/' + placement.id : ''), {
        method: placement ? 'PATCH' : 'POST',
        body: Object.fromEntries(data),
      }),
    );
    if (!placement) setCompanyId('');
  }

  return (
    <SaveForm
      title={placement ? 'Save assignment' : 'Create student placement'}
      onSave={save}
      resetAfterSave={!placement}
    >
      {!placement && <AccountFields existing={setup.unassigned} />}
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="Student number">
          <input
            name="student_no"
            defaultValue={placement?.student_no}
            maxLength={50}
            required
            className={inputClass}
          />
        </Field>
        <Field label="Program">
          <input
            name="program"
            defaultValue={placement?.program}
            maxLength={100}
            required
            className={inputClass}
          />
        </Field>
        <Field label="Start date">
          <input
            name="start_date"
            type="date"
            defaultValue={placement?.start_date}
            required
            className={inputClass}
          />
        </Field>
        <Field label="End date">
          <input
            name="end_date"
            type="date"
            defaultValue={placement?.end_date}
            required
            className={inputClass}
          />
        </Field>
        <Field label="Company">
          <select
            name="company_id"
            value={companyId}
            onChange={(event) => setCompanyId(event.target.value)}
            required
            className={inputClass}
          >
            <option value="" disabled>
              Select a company
            </option>
            <Options records={setup.companies} />
          </select>
        </Field>
        <Field label="Faculty advisor">
          <select
            name="advisor_id"
            defaultValue={placement?.advisor.id ?? ''}
            required
            className={inputClass}
          >
            <option value="" disabled>
              Select an advisor
            </option>
            <Options records={advisors} />
          </select>
        </Field>
        <Field label="Industry mentor">
          <select
            key={companyId}
            name="mentor_id"
            defaultValue={companyId === String(placement?.company.id) ? placement?.mentor.id : ''}
            required
            className={inputClass}
          >
            <option value="" disabled>
              {companyId ? 'Select a mentor' : 'Select a company first'}
            </option>
            <Options records={mentors} />
          </select>
        </Field>
      </div>
    </SaveForm>
  );
}

export function AdminSetup({
  placements,
  onPlacementChange,
}: {
  placements: Placement[];
  onPlacementChange: (placement: Placement) => void;
}) {
  const [setup, setSetup] = useState<Setup | null>(null);
  const [error, setError] = useState('');
  const [companyId, chooseCompany] = useState('');
  const [placementId, choosePlacement] = useState('');

  useEffect(() => {
    const controller = new AbortController();
    void apiRequest<Setup>('/admin/setup', { signal: controller.signal })
      .then(setSetup)
      .catch((failure: unknown) => {
        if (!controller.signal.aborted) setError(errorText(failure));
      });
    return () => controller.abort();
  }, []);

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

  if (error)
    return (
      <p role="alert" className="text-sm text-rose-300">
        {error}
      </p>
    );
  if (!setup) return <p role="status">Loading admin setup…</p>;

  const company = setup.companies.find((item) => String(item.id) === companyId);
  const placement = placements.find((item) => String(item.id) === placementId);

  return (
    <section className="flex flex-col gap-4">
      <h2 className="text-lg font-semibold">Admin setup</h2>
      <details open className="rounded-xl border border-slate-700 p-4">
        <summary className="cursor-pointer font-medium">Companies</summary>
        <div className="mt-4 flex flex-col gap-4">
          {setup.companies.length > 0 && (
            <Field label="Company to edit">
              <select
                value={companyId}
                onChange={(event) => chooseCompany(event.target.value)}
                className={inputClass}
              >
                <option value="">Add a new company</option>
                <Options records={setup.companies} />
              </select>
            </Field>
          )}
          <CompanyForm key={company?.id ?? 'new'} company={company} onSaved={companySaved} />
        </div>
      </details>
      <details className="rounded-xl border border-slate-700 p-4">
        <summary className="cursor-pointer font-medium">Supervisors</summary>
        <div className="mt-4 flex flex-col gap-4">
          {setup.supervisors.length > 0 && (
            <ul className="flex flex-col gap-1 text-sm text-slate-300">
              {setup.supervisors.map((user) => (
                <li key={user.id}>
                  {user.name} ·{' '}
                  {user.supervisor_type === 'advisor' ? 'Faculty advisor' : 'Industry mentor'}
                  {user.company_id
                    ? ' · ' +
                      setup.companies.find((company) => company.id === user.company_id)?.name
                    : ''}
                </li>
              ))}
            </ul>
          )}
          <SupervisorForm
            setup={setup}
            onSaved={(user) =>
              setSetup(
                (current) =>
                  current && {
                    ...current,
                    supervisors: [...current.supervisors, user],
                    unassigned: current.unassigned.filter((account) => account.id !== user.id),
                  },
              )
            }
          />
        </div>
      </details>
      <details className="rounded-xl border border-slate-700 p-4">
        <summary className="cursor-pointer font-medium">Student assignments</summary>
        <div className="mt-4 flex flex-col gap-4">
          {placements.length > 0 && (
            <Field label="Placement to edit">
              <select
                value={placementId}
                onChange={(event) => choosePlacement(event.target.value)}
                className={inputClass}
              >
                <option value="">Create a new student placement</option>
                {placements.map((item) => (
                  <option key={item.id} value={item.id}>
                    {item.student.name} ({item.student_no})
                  </option>
                ))}
              </select>
            </Field>
          )}
          <PlacementForm
            key={placement?.id ?? 'new'}
            placement={placement}
            setup={setup}
            onSaved={(saved) => {
              onPlacementChange(saved);
              setSetup(
                (current) =>
                  current && {
                    ...current,
                    unassigned: current.unassigned.filter(
                      (account) => account.id !== saved.student.id,
                    ),
                  },
              );
            }}
          />
        </div>
      </details>
    </section>
  );
}
