<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\AuditLog;
use App\Models\Milestone;
use App\Models\MilestoneSubmission;
use App\Models\Placement;
use App\Models\User;
use App\Notifications\OjtNotice;
use Carbon\CarbonImmutable;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Gate;

class MilestoneController extends Controller
{
    public function index(Request $request): JsonResponse
    {
        $user = $request->user();
        abort_unless(in_array($user->role, ['student', 'admin'], true) || $user->isSupervisor('advisor'), 403);
        $placements = Placement::query()->visibleTo($user);
        $advisorId = $user->role === 'student' ? (clone $placements)->value('advisor_id') : $user->id;
        $programs = $placements->distinct()->orderBy('program')->pluck('program');
        $today = CarbonImmutable::today(Placement::SHIFT_TIMEZONE)->toDateString();

        $milestones = Milestone::query()
            ->when($user->role !== 'admin', fn (Builder $query) => $query->whereIn('program', $programs))
            ->with([
                'rubrics' => fn ($rubrics) => $rubrics->where('advisor_id', $advisorId),
                'submissions' => fn ($submissions) => $submissions
                    ->whereHas('placement', fn (Builder $query) => $query->visibleTo($user))
                    ->with(['placement.student:id,name', 'rubric', 'document:id,original_name'])
                    ->orderBy('id'),
            ])->orderBy('due_date')->orderBy('id')->get();

        return response()->json([
            'programs' => $programs,
            'max_file_kb' => config('ojt.max_file_kb'),
            'items' => $milestones->map(function (Milestone $milestone) use ($user, $today): array {
                $rubric = $milestone->rubrics->first();

                return [
                    ...$milestone->only(['id', 'program', 'title', 'due_date']),
                    'rubric' => $rubric === null ? null : [
                        ...$rubric->only(['id', 'criteria', 'max_score']),
                        'locked' => $milestone->submissions->contains('milestone_rubric_id', $rubric->id),
                    ],
                    'can_submit' => $user->role === 'student' && $rubric && $milestone->due_date >= $today && $milestone->submissions->isEmpty(),
                    'submissions' => $milestone->submissions->map(fn (MilestoneSubmission $submission) => $this->submission($submission, $user)),
                ];
            }),
        ]);
    }

    public function store(Request $request): JsonResponse
    {
        Gate::authorize('manage-ojt');

        return response()->json(Milestone::create($this->scheduleFields($request)), 201);
    }

    public function update(Request $request, int $milestone): JsonResponse
    {
        Gate::authorize('manage-ojt');
        $data = $this->scheduleFields($request);

        return DB::transaction(function () use ($milestone, $data): JsonResponse {
            $record = Milestone::query()->lockForUpdate()->findOrFail($milestone);
            abort_if($record->program !== $data['program'] && $record->rubrics()->exists(), 409, 'The program is fixed once a rubric has been defined.');
            $record->update($data);

            return response()->json($record);
        }, 3);
    }

    public function rubric(Request $request, int $milestone): JsonResponse
    {
        $advisor = $request->user();
        abort_unless($advisor->isSupervisor('advisor'), 403);
        $data = $request->validate(['criteria' => ['required', 'string', 'max:5000'], 'max_score' => ['required', 'integer', 'between:1,10000']]);

        return DB::transaction(function () use ($advisor, $milestone, $data): JsonResponse {
            $record = Milestone::query()->whereIn('program', Placement::query()->visibleTo($advisor)->select('program'))
                ->lockForUpdate()->findOrFail($milestone);
            $rubric = $record->rubrics()->where('advisor_id', $advisor->id)->first();
            if ($rubric !== null) {
                abort_if($record->submissions()->where('milestone_rubric_id', $rubric->id)->exists(), 409, 'This rubric is fixed after the first submission.');
            }
            $rubric = $record->rubrics()->updateOrCreate(['advisor_id' => $advisor->id], $data);

            return response()->json($rubric->only(['id', 'criteria', 'max_score']));
        }, 3);
    }

    public function grade(Request $request, int $submission): JsonResponse
    {
        $advisor = $request->user();
        abort_unless($advisor->isSupervisor('advisor'), 403);

        return DB::transaction(function () use ($request, $advisor, $submission): JsonResponse {
            $record = MilestoneSubmission::query()->whereHas('placement', fn (Builder $query) => $query->visibleTo($advisor))
                ->lockForUpdate()->with(['placement.student:id,name', 'rubric', 'document:id,original_name', 'milestone:id,title'])->findOrFail($submission);
            $data = $request->validate([
                'score' => ['required', 'integer', 'between:0,'.$record->rubric->max_score],
                'feedback' => ['nullable', 'string', 'max:5000'],
                'post' => ['required', 'boolean'],
            ]);
            abort_if($record->posted_at !== null && ! $data['post'], 409, 'A posted grade cannot be changed back to a draft.');
            $before = $record->only(['score', 'feedback', 'posted_at', 'graded_by']);
            $record->fill([
                'score' => $data['score'], 'feedback' => $data['feedback'] ?? null, 'graded_by' => $advisor->id,
                'graded_at' => now(), 'posted_at' => $data['post'] ? ($record->posted_at ?? now()) : null,
            ])->save();
            AuditLog::record($advisor, $data['post'] ? 'milestone_grade_posted' : 'milestone_grade_draft', $record, [
                'before' => $before, 'after' => $record->only(['score', 'feedback', 'posted_at']),
            ]);
            if ($data['post'] && $record->wasChanged(['score', 'feedback', 'posted_at'])) {
                $record->placement->student->notify(new OjtNotice(
                    'milestone_grade_posted', 'Milestone grade posted',
                    "Your grade for {$record->milestone->title} is available.",
                    'milestones',
                ));
            }

            return response()->json($this->submission($record, $advisor));
        }, 3);
    }

    private function scheduleFields(Request $request): array
    {
        return $request->validate([
            'program' => ['required', 'string', 'max:100'],
            'title' => ['required', 'string', 'max:255'],
            'due_date' => ['required', 'date_format:Y-m-d'],
        ]);
    }

    private function submission(MilestoneSubmission $record, User $user): array
    {
        $canSeeGrade = $record->posted_at !== null || $user->isSupervisor('advisor');

        return [
            'id' => $record->id, 'student' => $record->placement->student, 'document' => $record->document,
            'rubric' => $record->rubric->only(['criteria', 'max_score']),
            'score' => $canSeeGrade ? $record->score : null,
            'feedback' => $canSeeGrade ? $record->feedback : null,
            'posted' => $record->posted_at !== null,
            'posted_date' => $record->posted_at?->setTimezone(Placement::SHIFT_TIMEZONE)->toDateString(),
        ];
    }
}
