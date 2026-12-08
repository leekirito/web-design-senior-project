<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Placement;
use App\Models\TimeLog;
use Carbon\CarbonImmutable;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

class DailyLogController extends Controller
{
    public function index(Request $request): JsonResponse
    {
        $user = $request->user();
        $status = $request->string('status', 'all')->toString();
        $week = $request->string('week', '')->toString();
        $placementId = $request->integer('placement_id');

        $query = TimeLog::query()
            ->whereHas('dailyLog')
            ->with([
                'dailyLog',
                'placement.student:id,name',
                'placement.company:id,name',
                'mentorReviewer:id,name',
                'advisorReviewer:id,name',
            ])
            ->orderByDesc('log_date')
            ->orderByDesc('id');

        if ($user->role === 'student') {
            $query->where('student_id', $user->id);
        } else {
            $query->whereHas('placement', fn (Builder $q) => $q->visibleTo($user));
            if ($placementId) {
                $query->where('placement_id', $placementId);
            }
        }

        if ($week !== '') {
            $anchor = CarbonImmutable::parse($week, Placement::SHIFT_TIMEZONE);
            $query->whereBetween('log_date', [$anchor->startOfWeek()->toDateString(), $anchor->endOfWeek()->toDateString()]);
        }

        $this->applyStatusFilter($query, $status);

        $items = $query->limit(200)->get()->map(function (TimeLog $log) {
            $placement = $log->placement;
            return [
                'id' => $log->id,
                'date' => $log->log_date,
                'minutes' => $log->minutes,
                'status' => $log->status,
                'student' => $placement?->student ? ['id' => $placement->student->id, 'name' => $placement->student->name] : null,
                'company' => $placement?->company ? ['id' => $placement->company->id, 'name' => $placement->company->name] : null,
                'placement_id' => $log->placement_id,
                'daily_log' => $log->dailyLog ? [
                    'tasks_done' => $log->dailyLog->tasks_done,
                    'learnings' => $log->dailyLog->learnings,
                ] : null,
                'review' => $log->reviewPayload(),
            ];
        });

        return response()->json(['items' => $items]);
    }

    public function update(Request $request, int $timeLog): JsonResponse
    {
        $student = $request->user();
        abort_unless($student->role === 'student', 403);

        return DB::transaction(function () use ($request, $student, $timeLog): JsonResponse {
            $record = TimeLog::query()->where('student_id', $student->id)->lockForUpdate()->findOrFail($timeLog);

            $today = CarbonImmutable::today(Placement::SHIFT_TIMEZONE)->toDateString();
            abort_unless($record->log_date === $today, 409, 'You can submit or edit a daily task log only on its attendance date.');
            abort_if($record->hasSubmittedDailyLog() && $record->isDailyLogLocked(), 409, 'Your industry mentor has reviewed this log. It is locked.');

            $validated = $request->validate([
                'tasks_done' => ['required', 'string', 'max:5000'],
                'learnings' => ['required', 'string', 'max:5000'],
            ]);

            $existed = $record->dailyLog()->exists();
            $log = $record->dailyLog()->updateOrCreate([], $validated);

            // Resubmission after rejection returns to mentor review sequence.
            $record->forceFill([
                'mentor_review_status' => null,
                'mentor_reviewed_at' => null,
                'mentor_reviewed_by' => null,
                'mentor_approved_minutes' => null,
                'mentor_review_comment' => null,
                'advisor_review_status' => null,
                'advisor_reviewed_at' => null,
                'advisor_reviewed_by' => null,
                'advisor_approved_minutes' => null,
                'advisor_review_comment' => null,
            ])->save();
            $record->load('mentorReviewer:id,name', 'advisorReviewer:id,name', 'dailyLog');

            return response()->json([
                ...$log->only(['id', 'time_log_id', 'tasks_done', 'learnings', 'created_at', 'updated_at']),
                'entry' => $log->only(['time_log_id', 'tasks_done', 'learnings']),
                'review' => $record->reviewPayload(),
            ], $existed ? 200 : 201);
        });
    }

    private function applyStatusFilter(Builder $query, string $status): void
    {
        if ($status === 'approved') {
            $query->where('mentor_review_status', TimeLog::REVIEW_APPROVED)
                ->where('advisor_review_status', TimeLog::REVIEW_APPROVED);
            return;
        }

        if ($status === 'returned') {
            $query->where(function (Builder $q) {
                $q->where('mentor_review_status', TimeLog::REVIEW_REJECTED)
                    ->orWhere('advisor_review_status', TimeLog::REVIEW_REJECTED);
            });
            return;
        }

        if ($status === 'pending') {
            $query->where(function (Builder $q) {
                $q->whereNull('mentor_review_status')
                    ->orWhere(function (Builder $m) {
                        $m->where('mentor_review_status', TimeLog::REVIEW_APPROVED)
                            ->where(function (Builder $a) {
                                $a->whereNull('advisor_review_status')
                                    ->orWhere('advisor_review_status', TimeLog::REVIEW_PENDING);
                            });
                    });
            })->where('mentor_review_status', '!=', TimeLog::REVIEW_REJECTED)
                ->where(function (Builder $q) {
                    $q->whereNull('advisor_review_status')->orWhere('advisor_review_status', '!=', TimeLog::REVIEW_REJECTED);
                });
        }
        // 'all' => no filter
    }
}
