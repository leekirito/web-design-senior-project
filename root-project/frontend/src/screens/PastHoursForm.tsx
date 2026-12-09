import { useEffect, useState } from 'react';
import { InlineAlert } from '../components/Feedback';
import { SelectField, TextAreaField, TextField } from '../components/Field';
import { SaveForm } from '../components/SaveForm';
import { apiRequest, errorText } from '../lib/api';
import { formatDate, formatMinutes } from '../lib/format';
import type { Placement } from '../lib/types';

interface PastHours {
  entries: {
    date: string;
    minutes: number | null;
    credit_suggestion: number | null;
    status: 'clocked_out' | 'missed_clock_out';
    is_manual: boolean;
  }[];
  max_minutes: number;
}

export function PastHoursForm({ placement }: { placement: Placement }) {
  const [data, setData] = useState<PastHours | null>(null);
  const [version, setVersion] = useState(0);
  const [date, setDate] = useState('');
  const [minutes, setMinutes] = useState('');
  const [error, setError] = useState('');
  const endpoint = '/placements/' + placement.id + '/manual-hours';

  useEffect(() => {
    const controller = new AbortController();
    void apiRequest<PastHours>(endpoint, { signal: controller.signal })
      .then((result) => {
        if (!controller.signal.aborted) {
          setData(result);
          setError('');
        }
      })
      .catch((failure: unknown) => {
        if (!controller.signal.aborted) setError(errorText(failure));
      });
    return () => controller.abort();
  }, [endpoint, version]);

  return (
    <div className="rounded-panel border border-line p-4">
      <SaveForm
        title="Past-day hours"
        submitLabel="Save credited hours"
        resetAfterSave
        description="Add a past entry or correct its credited time. The reason is saved with the edit."
        onSave={async (form) => {
          await apiRequest(endpoint, { method: 'POST', body: Object.fromEntries(form) });
          setDate('');
          setMinutes('');
          setVersion((value) => value + 1);
        }}
      >
        {error && <InlineAlert tone="warning">{error}</InlineAlert>}
        {!!data?.entries.length && (
          <SelectField
            label="Recent attendance"
            value={data.entries.some((entry) => entry.date === date) ? date : ''}
            onChange={(event) => {
              const entry = data.entries.find((item) => item.date === event.target.value);
              setDate(entry?.date ?? '');
              setMinutes(entry?.credit_suggestion == null ? '' : String(entry.credit_suggestion));
            }}
          >
            <option value="">Choose a record or enter a date below</option>
            {data.entries.map((entry) => (
              <option key={entry.date} value={entry.date}>
                {formatDate(entry.date)} ·{' '}
                {entry.status === 'missed_clock_out'
                  ? 'Missed clock-out'
                  : entry.is_manual
                    ? 'Manual credit ' + formatMinutes(entry.minutes ?? 0)
                    : formatMinutes(entry.minutes ?? 0)}
              </option>
            ))}
          </SelectField>
        )}
        <TextField
          label="Attendance date"
          name="date"
          type="date"
          min={placement.start_date}
          max={placement.end_date}
          value={date}
          onChange={(event) => {
            setDate(event.target.value);
            setMinutes('');
          }}
          required
        />
        <TextField
          label="Credited minutes"
          name="minutes"
          type="number"
          min={0}
          max={data?.max_minutes ?? 480}
          value={minutes}
          onChange={(event) => setMinutes(event.target.value)}
          required
        />
        <TextAreaField label="Reason" name="reason" maxLength={2000} required />
      </SaveForm>
    </div>
  );
}
