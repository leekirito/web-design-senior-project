import { Field, inputClass, SaveForm } from './OjtForm';
import { apiRequest } from './lib/api';

export interface DailyLogEntry {
  time_log_id: number;
  tasks_done: string;
  learnings: string;
}

export interface DailyLogContext {
  time_log_id: number;
  date: string;
  locked: boolean;
  entry: DailyLogEntry | null;
}

export function OjtDailyLog({
  context,
  onSaved,
}: {
  context: DailyLogContext | null;
  onSaved: (entry: DailyLogEntry) => void;
}) {
  const entry = context?.entry;

  async function save(data: FormData) {
    if (!context || context.locked) return;

    onSaved(
      await apiRequest<DailyLogEntry>('/attendance/' + context.time_log_id + '/daily-log', {
        method: 'PUT',
        body: { tasks_done: data.get('tasks_done'), learnings: data.get('learnings') },
      }),
    );
  }

  return (
    <section className="flex flex-col gap-4 rounded-xl border border-slate-700 p-4">
      <h3 className="font-semibold">Daily task log</h3>
      {!context ? (
        <p className="text-sm text-slate-300">Clock in today to start your task log.</p>
      ) : (
        <>
          <p className="text-sm text-slate-300">Attendance date {context.date}</p>
          {context.locked ? (
            <>
              <p role="status" className="text-sm text-amber-200">
                Your industry mentor has reviewed this log. It is locked.
              </p>
              {entry && (
                <dl className="flex flex-col gap-4 text-sm">
                  <div>
                    <dt className="text-slate-400">Tasks completed</dt>
                    <dd className="whitespace-pre-wrap break-words">{entry.tasks_done}</dd>
                  </div>
                  <div>
                    <dt className="text-slate-400">What you learned</dt>
                    <dd className="whitespace-pre-wrap break-words">{entry.learnings}</dd>
                  </div>
                </dl>
              )}
            </>
          ) : (
            <SaveForm title={entry ? 'Save changes' : 'Submit daily log'} onSave={save}>
              <Field label="Tasks completed">
                <textarea
                  name="tasks_done"
                  defaultValue={entry?.tasks_done ?? ''}
                  maxLength={5000}
                  rows={4}
                  required
                  className={inputClass}
                />
              </Field>
              <Field label="What you learned">
                <textarea
                  name="learnings"
                  defaultValue={entry?.learnings ?? ''}
                  maxLength={5000}
                  rows={4}
                  required
                  className={inputClass}
                />
              </Field>
            </SaveForm>
          )}
        </>
      )}
    </section>
  );
}
