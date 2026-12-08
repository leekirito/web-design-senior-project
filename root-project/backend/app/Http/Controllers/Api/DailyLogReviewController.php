<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\DailyLogReviewDecision;
use App\Models\Placement;
use App\Models\TimeLog;
use Carbon\CarbonImmutable;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Gate;

class DailyLogReviewController extends Controller
{
    public function index(Request $request): JsonResponse
    {
        $user = $request->user();
        abort_unless($user->role === 'supervisor', 403);

        $status = $request->string('status', 'pending')->toString();
        $query = TimeLog::query()
            ->whereHas('dailyLog')
            ->whereHas('placement', fn (Builder $q) => $q->visibleTo($user))
            ->with(['dailyLog', 'placement.student:id,name', 'placement.company:id,name', 'placement.advisor:id,name', 'placement.mentor:id,name', 'mentorReviewer:id,name', 'advisorReviewer:id,name'])
            ->orderByDesc('log_date')
            ->orderByDesc('id');

        $query->where(function (Builder $q) use ($status, $user) {
            if ($status === 'approved') {
                $q->where('mentor_review_status', TimeLog::REVIEW_APPROVED)
                    ->where('advisor_review_status', TimeLog::REVIEW_APPROVED);
                return;
            }
            if ($status === 'returned') {
                $q->where('mentor_review_status', TimeLog::REVIEW_REJECTED)
                    ->orWhere('advisor_review_status', TimeLog::REVIEW_REJECTED);
                return;
            }
            if ($status === 'all') {
                return;
            }
            // pending (default): actionable by this supervisor type
            if ($user->supervisor_type === 'mentor') {
                $q->where(function (Builder $m) {
                    $m->whereNull('mentor_review_status')
                        ->orWhere('mentor_review_status', TimeLog::REVIEW_PENDING);
                })->whereNull('advisor_review_status');
            } else {
                $q->where('mentor_review_status', TimeLog::REVIEW_APPROVED)
                    ->where(function (Builder $a) {
                        $a->whereNull('advisor_review_status')
                            ->orWhere('advisor_review_status', TimeLog::REVIEW_PENDING);
                    });
            }
        });

        if ($request->filled('placement_id')) {
            $query->where('placement_id', (int) $request->integer('placement_id'));
        }

        if ($request->filled('week')) {
            $week = CarbonImmutable::parse($request->string('week')->toString(), Placement::SHIFT_TIMEZONE);
            $query->whereBetween('log_date', [$week->startOfWeek()->toDateString(), $week->endOfWeek()->toDateString()]);
        }

        $items = $query->limit(200)->get()->map(fn (TimeLog $log) => $this->item($log));

        return response()->json([
            'items' => $items,
        ]);
    }

    public function reviewAsMentor(Request $request, int $timeLog): JsonResponse
    {
        return $this->review($request, $timeLog, DailyLogReviewDecision::STEP_MENTOR);
    }

    public function reviewAsAdvisor(Request $request, int $timeLog): JsonResponse
    {
        return $this->review($request, $timeLog, DailyLogReviewDecision::STEP_ADVISOR);
    }

    public function bulkReview(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'time_log_ids' => ['required', 'array', 'min:1', 'max:100'],
            'time_log_ids.*' => ['integer'],
            'step' => ['required', 'in:mentor,advisor'],
            'action' => ['required', 'in:approved,rejected'],
            'comment' => ['nullable', 'string', 'max:2000', 'required_if:action,rejected'],
            'approved_minutes' => ['nullable', 'integer', 'min:0'],
        ]);

        $updated = [];
        $failed = [];
        foreach ($validated['time_log_ids'] as $id) {
            try {
                $result = $this->applyReview(
                    $request->user(),
                    (int) $id,
                    $validated['step'],
                    $validated['action'],
                    $validated['comment'] ?? null,
                    isset($validated['approved_minutes']) ? (int) $validated['approved_minutes'] : null,
                );
                $updated[] = $result->id;
            } catch (\Throwable $e) {
                $failed[] = ['id' => (int) $id, 'message' => $e->getMessage()];
            }
        }

        return response()->json(['updated' => $updated, 'failed' => $failed]);
    }

    private function review(Request $request, int $timeLog, string $step): JsonResponse
    {
        $validated = $request->validate([
            'action' => ['required', 'in:approved,rejected'],
            'comment' => ['nullable', 'string', 'max:2000', 'required_if:action,rejected'],
            'approved_minutes' => ['nullable', 'integer', 'min:0'],
        ]);

        $log = $this->applyReview(
            $request->user(),
            $timeLog,
            $step,
            $validated['action'],
            $validated['comment'] ?? null,
            isset($validated['approved_minutes']) ? (int) $validated['approved_minutes'] : null,
        );

        return response()->json(['item' => $this->item($log)]);
    }

    private function applyReview($user, int $timeLogId, string $step, string $action, ?string $comment, ?int $approvedMinutes): TimeLog
    {
        abort_unless($user->role === 'supervisor', 403);

        return DB::transaction(function () use ($user, $timeLogId, $step, $action, $comment, $approvedMinutes): TimeLog {
            $log = TimeLog::query()
                ->with(['dailyLog', 'placement.student:id,name', 'placement.company:id,name', 'placement.advisor:id,name', 'placement.mentor:id,name', 'mentorReviewer:id,name', 'advisorReviewer:id,name'])
                ->lockForUpdate()
                ->findOrFail($timeLogId);

            $ability = $step === DailyLogReviewDecision::STEP_MENTOR ? 'reviewAsMentor' : 'reviewAsAdvisor';
            Gate::forUser($user)->authorize($ability, $log);

            abort_unless($log->dailyLog !== null, 409, 'This attendance record has no submitted daily log.');
            abort_unless($log->minutes !== null && $log->clock_out !== null, 409, 'Only completed attendance records can be reviewed.');
            if ($step === DailyLogReviewDecision::STEP_MENTOR) {
                abort_unless($log->canMentorReview(), 409, 'This log is not ready for mentor review.');
            } else {
                abort_unless($log->canAdvisorReview(), 409, 'This log is not ready for advisor review.');
            }

            $minutes = null;
            if ($action === DailyLogReviewDecision::ACTION_APPROVE) {
                $minutes = $approvedMinutes ?? (int) $log->minutes;
                abort_unless($minutes >= 0 && $minutes <= (int) $log->minutes, 422, 'Approved minutes must be between 0 and the rendered minutes.');
            } else {
                $comment = trim((string) $comment);
                abort_if($comment === '', 422, 'A comment is required when rejecting a log.');
            }

            DailyLogReviewDecision::create([
                'time_log_id' => $log->id,
                'placement_id' => $log->placement_id,
                'step' => $step,
                'action' => $action,
                'comment' => $comment ?: null,
                'approved_minutes' => $minutes,
                'rendered_minutes_snapshot' => $log->minutes,
                'reviewer_id' => $user->id,
            ]);

            $now = CarbonImmutable::now('UTC')->startOfSecond();
            if ($step === DailyLogReviewDecision::STEP_MENTOR) {
                $log->mentor_review_status = $action === DailyLogReviewDecision::ACTION_APPROVE ? TimeLog::REVIEW_APPROVED : TimeLog::REVIEW_REJECTED;
                $log->mentor_reviewed_at = $now;
                $log->mentor_reviewed_by = $user->id;
                $log->mentor_approved_minutes = $minutes;
                $log->mentor_review_comment = $comment ?: null;
                // Reset downstream advisor decision when mentor acts (handles re-review after return).
                $log->advisor_review_status = null;
                $log->advisor_reviewed_at = null;
                $log->advisor_reviewed_by = null;
                $log->advisor_approved_minutes = null;
                $log->advisor_review_comment = null;
            } else {
                $log->advisor_review_status = $action === DailyLogReviewDecision::ACTION_APPROVE ? TimeLog::REVIEW_APPROVED : TimeLog::REVIEW_REJECTED;
                $log->advisor_reviewed_at = $now;
                $log->advisor_reviewed_by = $user->id;
                $log->advisor_approved_minutes = $minutes;
                $log->advisor_review_comment = $comment ?: null;
            }

            $log->save();
            $log->load(['dailyLog', 'placement.student:id,name', 'placement.company:id,name', 'placement.advisor:id,name', 'placement.mentor:id,name', 'mentorReviewer:id,name', 'advisorReviewer:id,name']);

            return $log;
        });
    }

    private function item(TimeLog $log): array
    {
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
            'can_review_as_mentor' => $log->canMentorReview(),
            'can_review_as_advisor' => $log->canAdvisorReview(),
        ];
    }
}
