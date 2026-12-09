import { useEffect, useState } from 'react';
import { Button } from '../components/Button';
import { DataTable, type DataTableColumn } from '../components/DataTable';
import { EmptyState, InlineAlert } from '../components/Feedback';
import { FileDropzone } from '../components/FileDropzone';
import { SelectField, TextAreaField, TextField } from '../components/Field';
import { PageHeader, Panel, SectionHeader } from '../components/Panel';
import { SaveForm } from '../components/SaveForm';
import { StatusBadge } from '../components/StatusBadge';
import { apiRequest, downloadFile, errorText } from '../lib/api';
import type { AuthUser } from '../lib/auth';
import { formatDate } from '../lib/format';
import type { NamedRecord } from '../lib/types';

interface Rubric {
  criteria: string;
  max_score: number;
}

interface Submission {
  id: number;
  student: NamedRecord;
  document: { id: number; original_name: string };
  rubric: Rubric;
  score: number | null;
  feedback: string | null;
  posted: boolean;
  posted_date: string | null;
}

interface Milestone {
  id: number;
  title: string;
  program: string;
  due_date: string;
  rubric: (Rubric & { locked: boolean }) | null;
  can_submit: boolean;
  submissions: Submission[];
}

export interface MilestoneList {
  items: Milestone[];
  programs: string[];
  max_file_kb: number;
}

function ScheduleForm({
  milestone,
  programs,
  refresh,
}: {
  milestone: Milestone | null;
  programs: string[];
  refresh: () => void;
}) {
  async function save(data: FormData) {
    await apiRequest('/admin/milestones' + (milestone ? '/' + milestone.id : ''), {
      method: milestone ? 'PUT' : 'POST',
      body: Object.fromEntries(data),
    });
    refresh();
  }

  return (
    <SaveForm
      title={milestone ? 'Edit schedule' : 'Schedule milestone'}
      onSave={save}
      resetAfterSave={!milestone}
    >
      <TextField
        name="title"
        label="Milestone title"
        required
        maxLength={255}
        defaultValue={milestone?.title}
      />
      <TextField
        name="program"
        label="Program"
        list="milestone-programs"
        required
        maxLength={100}
        defaultValue={milestone?.program}
      />
      <datalist id="milestone-programs">
        {programs.map((program) => (
          <option key={program} value={program} />
        ))}
      </datalist>
      <TextField
        name="due_date"
        label="Due date"
        type="date"
        required
        defaultValue={milestone?.due_date}
      />
    </SaveForm>
  );
}

function SubmissionCard({
  submission,
  advisor,
  refresh,
}: {
  submission: Submission;
  advisor: boolean;
  refresh: () => void;
}) {
  const [downloadError, setDownloadError] = useState('');

  async function download() {
    setDownloadError('');
    try {
      await downloadFile(
        '/documents/' + submission.document.id + '/download',
        submission.document.original_name,
      );
    } catch (error) {
      setDownloadError(errorText(error));
    }
  }

  return (
    <div className="space-y-4 rounded-panel border border-line p-4">
      <SectionHeader
        title={submission.student.name}
        description={submission.document.original_name}
        action={
          <StatusBadge tone={submission.posted ? 'success' : 'warning'}>
            {submission.posted ? 'Grade posted' : 'Submitted'}
          </StatusBadge>
        }
      />
      <Button size="sm" variant="secondary" leadingIcon="download" onClick={() => void download()}>
        Download PDF
      </Button>
      {downloadError && <InlineAlert tone="danger">{downloadError}</InlineAlert>}
      {advisor ? (
        <>
          <p className="whitespace-pre-wrap text-small text-ink-muted">
            {submission.rubric.criteria}
          </p>
          <SaveForm
            title="Grade submission"
            hideHeading
            submitLabel="Save grade"
            onSave={async (data) => {
              await apiRequest('/milestone-submissions/' + submission.id + '/grade', {
                method: 'PUT',
                body: {
                  score: Number(data.get('score')),
                  feedback: data.get('feedback'),
                  post: data.get('visibility') === 'posted',
                },
              });
              refresh();
            }}
          >
            <TextField
              name="score"
              label={'Score out of ' + submission.rubric.max_score}
              type="number"
              min={0}
              max={submission.rubric.max_score}
              defaultValue={submission.score ?? ''}
              required
            />
            <TextAreaField
              name="feedback"
              label="Feedback"
              defaultValue={submission.feedback ?? ''}
              maxLength={5000}
            />
            <SelectField
              name="visibility"
              label="Visibility"
              defaultValue={submission.posted ? 'posted' : 'draft'}
            >
              {!submission.posted && <option value="draft">Save as draft</option>}
              <option value="posted">Post to student record</option>
            </SelectField>
          </SaveForm>
        </>
      ) : (
        submission.posted && (
          <div className="space-y-2 text-small text-ink">
            <p>
              <strong>
                {submission.score} / {submission.rubric.max_score}
              </strong>
            </p>
            {submission.feedback && <p className="whitespace-pre-wrap">{submission.feedback}</p>}
          </div>
        )
      )}
    </div>
  );
}

export function MilestonesScreen({ user }: { user: AuthUser }) {
  const [list, setList] = useState<MilestoneList | null>(null);
  const [version, setVersion] = useState(0);
  const [selectedId, select] = useState<number | null>(null);
  const [error, setError] = useState('');
  const admin = user.role === 'admin';
  const advisor = user.role === 'supervisor' && user.supervisor_type === 'advisor';
  const milestone = list?.items.find((item) => item.id === selectedId) ?? null;
  const refresh = () => setVersion((value) => value + 1);

  useEffect(() => {
    const controller = new AbortController();
    void apiRequest<MilestoneList>('/milestones', { signal: controller.signal })
      .then((result) => {
        if (!controller.signal.aborted) {
          setList(result);
          setError('');
        }
      })
      .catch((failure: unknown) => {
        if (!controller.signal.aborted) setError(errorText(failure));
      });
    return () => controller.abort();
  }, [version]);

  const columns: DataTableColumn<Milestone>[] = [
    { key: 'title', header: 'Milestone', cell: (item) => item.title },
    { key: 'program', header: 'Program', cell: (item) => item.program },
    { key: 'due', header: 'Due date', cell: (item) => formatDate(item.due_date) },
  ];

  return (
    <div className="flex flex-col gap-5">
      <PageHeader
        title="Milestones"
        description={
          admin
            ? 'Program deadlines and posted grades.'
            : 'Review deadlines, rubrics, and submissions.'
        }
        actions={
          admin ? (
            <Button size="sm" leadingIcon="plus" onClick={() => select(null)}>
              Schedule milestone
            </Button>
          ) : undefined
        }
      />
      <DataTable
        caption="Milestone schedule"
        rows={list?.items ?? []}
        columns={columns}
        rowKey={(item) => item.id}
        loading={!list && !error}
        error={error}
        onRetry={refresh}
        actions={(item) => (
          <Button size="sm" variant="ghost" onClick={() => select(item.id)}>
            Open
          </Button>
        )}
        empty={
          <EmptyState
            icon="calendar"
            title="No milestones scheduled"
            description="Program milestones will appear here when scheduled."
          />
        }
      />
      {admin && (
        <Panel>
          <ScheduleForm
            key={milestone?.id ?? 'new'}
            milestone={milestone}
            programs={list?.programs ?? []}
            refresh={refresh}
          />
        </Panel>
      )}
      {milestone && (
        <Panel className="space-y-5">
          <SectionHeader
            title={milestone.title}
            description={'Due ' + formatDate(milestone.due_date)}
          />
          {advisor && !milestone.rubric?.locked ? (
            <SaveForm
              key={milestone.id}
              title="Grading rubric"
              submitLabel="Save rubric"
              onSave={async (data) => {
                await apiRequest('/milestones/' + milestone.id + '/rubric', {
                  method: 'PUT',
                  body: Object.fromEntries(data),
                });
                refresh();
              }}
            >
              <TextAreaField
                name="criteria"
                label="Grading criteria"
                defaultValue={milestone.rubric?.criteria ?? ''}
                maxLength={5000}
                required
              />
              <TextField
                name="max_score"
                label="Maximum score"
                type="number"
                min={1}
                max={10000}
                defaultValue={milestone.rubric?.max_score ?? ''}
                required
              />
            </SaveForm>
          ) : (
            milestone.rubric && (
              <div className="rounded-panel border border-line p-4">
                <p className="font-semibold text-ink">
                  Grading rubric · {milestone.rubric.max_score} points
                </p>
                <p className="mt-2 whitespace-pre-wrap text-small text-ink">
                  {milestone.rubric.criteria}
                </p>
              </div>
            )
          )}
          {milestone.can_submit && (
            <SaveForm
              key={milestone.id}
              title="Submit milestone"
              submitLabel="Upload PDF"
              onSave={async (data) => {
                data.set('type', 'milestone');
                data.set('milestone_id', String(milestone.id));
                await apiRequest('/documents', { method: 'POST', body: data });
                refresh();
              }}
            >
              <FileDropzone
                name="file"
                label="Milestone PDF"
                maxKb={list?.max_file_kb ?? 5120}
                required
              />
            </SaveForm>
          )}
          {user.role === 'student' && !milestone.rubric && milestone.submissions.length === 0 && (
            <InlineAlert tone="info">
              The faculty advisor needs to publish the rubric before you can submit.
            </InlineAlert>
          )}
          {milestone.submissions.map((item) => (
            <SubmissionCard key={item.id} submission={item} advisor={advisor} refresh={refresh} />
          ))}
        </Panel>
      )}
    </div>
  );
}
