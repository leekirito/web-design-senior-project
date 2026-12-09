import { SelectField, TextField } from '../components/Field';
import { Panel } from '../components/Panel';
import { SaveForm } from '../components/SaveForm';
import { downloadFile } from '../lib/api';
import type { Placement } from '../lib/types';

export function AdminExport({ placements }: { placements: Placement[] }) {
  const companies = [
    ...new Map(placements.map((placement) => [placement.company.id, placement.company])).values(),
  ];
  const programs = [...new Set(placements.map((placement) => placement.program))].sort();

  return (
    <Panel>
      <SaveForm
        title="Hours and grades export"
        submitLabel="Download CSV"
        successMessage="CSV downloaded."
        onSave={async (data) => {
          const filters = new URLSearchParams();
          for (const [name, value] of data)
            if (typeof value === 'string' && value.trim()) filters.set(name, value.trim());
          await downloadFile('/admin/hours-and-grades.csv?' + filters, 'ojt-hours-and-grades.csv');
        }}
      >
        <div className="grid gap-3 sm:grid-cols-3">
          <TextField name="q" type="search" label="Student name" maxLength={150} />
          <SelectField name="program" label="Program">
            <option value="">All programs</option>
            {programs.map((program) => (
              <option key={program}>{program}</option>
            ))}
          </SelectField>
          <SelectField name="company_id" label="Company">
            <option value="">All companies</option>
            {companies.map((company) => (
              <option key={company.id} value={company.id}>
                {company.name}
              </option>
            ))}
          </SelectField>
        </div>
      </SaveForm>
    </Panel>
  );
}
