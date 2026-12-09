<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Placement;
use App\Models\TimeLog;
use App\Notifications\OjtNotice;
use Carbon\CarbonImmutable;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

class AttendanceController extends Controller
{
    public function index(Request $request): JsonResponse
    {
        $placement = $this->studentPlacement($request);
        $now = CarbonImmutable::now('UTC')->startOfSecond();
        $this->markExpiredForPlacement($placement, $now);
        $localNow = $now->setTimezone(Placement::SHIFT_TIMEZONE);
        $latest = $this->latestLog($placement);
        $deadline = $this->deadline($placement, $localNow);

        $dailyLog = null;
        if ($latest !== null && $latest->log_date === $localNow->toDateString()) {
            $latest->loadMissing('dailyLog', 'mentorReviewer:id,name', 'advisorReviewer:id,name');
            $dailyLog = [
                'time_log_id' => $latest->id,
                'date' => $latest->log_date,
                'locked' => $latest->isDailyLogLocked(),
                'entry' => $latest->dailyLog,
                'review' => $latest->reviewPayload(),
                'rendered_minutes' => $latest->minutes,
            ];
        }

        return response()->json([
            'record' => $latest === null ? null : $this->record($latest, $now),
            'clock_in_blocked_reason' => $this->clockInBlockedReason($placement, $latest, $localNow, $deadline),
            'daily_log' => $dailyLog,
            'hours_summary' => $this->summary($placement),
        ]);
    }

    public function clockIn(Request $request): JsonResponse
    {
        $placement = $this->studentPlacement($request);
        $student = $request->user();

        return DB::transaction(function () use ($placement, $student): JsonResponse {
            $placement = Placement::query()->visibleTo($student)->lockForUpdate()->findOrFail($placement->id);
            $now = CarbonImmutable::now('UTC')->startOfSecond();
            $localNow = $now->setTimezone(Placement::SHIFT_TIMEZONE);
            $deadline = $this->deadline($placement, $localNow);
            $this->markExpiredForPlacement($placement, $now);
            $latest = $this->latestLog($placement, true);
            $blocked = $this->clockInBlockedReason($placement, $latest, $localNow, $deadline);
            abort_if($blocked !== null, 409, $blocked);

            $log = TimeLog::create([
                'placement_id' => $placement->id,
                'student_id' => $student->id,
                'log_date' => $localNow->toDateString(),
                'clock_in' => $now,
                'clock_out_deadline' => $deadline,
                'status' => TimeLog::CLOCKED_IN,
            ]);

            return response()->json($this->record($log, $now), 201);
        });
    }

    public function clockOut(Request $request, int $timeLog): JsonResponse
    {
        $student = $request->user();
        abort_unless($student->role === 'student', 403);

        return DB::transaction(function () use ($student, $timeLog): JsonResponse {
            $log = TimeLog::query()->where('student_id', $student->id)->lockForUpdate()->findOrFail($timeLog);
            $now = CarbonImmutable::now('UTC')->startOfSecond();

            if ($log->status === TimeLog::CLOCKED_IN && $now->gt($log->clock_out_deadline)) {
                $log->update(['status' => TimeLog::MISSED_CLOCK_OUT]);
            }

            if ($log->status === TimeLog::MISSED_CLOCK_OUT) {
                return response()->json(['message' => 'The clock-out deadline has passed. This day has been marked as missed clock-out.'], 409);
            }
            if ($log->status === TimeLog::CLOCKED_OUT || $log->clock_out !== null) {
                return response()->json($this->record($log->refresh(), $now));
            }

            abort_if($now->lt($log->clock_in), 409, 'Server time precedes the clock-in time.');
            $elapsed = intdiv($now->getTimestamp() - $log->clock_in->getTimestamp(), 60);
            $breaks = config('ojt.unpaid_break_minutes_by_program', []);
            $unpaid = max(0, (int) ($breaks[$log->placement->program] ?? 0));
            $log->update([
                'clock_out' => $now,
                'status' => TimeLog::CLOCKED_OUT,
                'minutes' => $elapsed,
                'reviewable_minutes' => min(max(0, $elapsed - $unpaid), (int) config('ojt.daily_credit_limit')),
            ]);
            if ($log->canMentorReview()) {
                OjtNotice::mentorReviewReady($log);
            }

            return response()->json($this->record($log->refresh(), $now));
        });
    }

    private function studentPlacement(Request $request): Placement
    {
        $user = $request->user();
        abort_unless($user->role === 'student', 403);

        return Placement::query()->visibleTo($user)->firstOrFail();
    }

    private function latestLog(Placement $placement, bool $locked = false): ?TimeLog
    {
        $query = $placement->timeLogs()->latest('log_date')->latest('id');

        return $locked ? $query->lockForUpdate()->first() : $query->first();
    }

    private function markExpiredForPlacement(Placement $placement, CarbonImmutable $now): void
    {
        TimeLog::query()->where('placement_id', $placement->id)->expired($now)->update([
            'status' => TimeLog::MISSED_CLOCK_OUT, 'clock_out' => null, 'minutes' => null,
        ]);
    }

    private function deadline(Placement $placement, CarbonImmutable $localNow): ?CarbonImmutable
    {
        $cutoff = $placement->clock_out_cutoff;
        if ($cutoff === null) {
            return null;
        }

        $date = $localNow->startOfDay();
        $deadline = $date->addDays($cutoff['days_after_shift_start'])->setTimeFromTimeString($cutoff['time']);
        $start = $date->setTimeFromTimeString($placement->shift_start);
        $previous = $deadline->subDay();
        if ($placement->shift_end < $placement->shift_start && $localNow->lt($start) && $localNow->lte($previous)) {
            return $previous->utc();
        }

        return $deadline->utc();
    }

    private function clockInBlockedReason(
        Placement $placement,
        ?TimeLog $latest,
        CarbonImmutable $localNow,
        ?CarbonImmutable $deadline,
    ): ?string {
        if ($placement->shift_start === null || $placement->shift_end === null) {
            return 'Ask your industry mentor to set your shift before you clock in.';
        }

        if ($latest !== null && $latest->status === TimeLog::CLOCKED_IN && $localNow->utc()->lte($latest->clock_out_deadline)) {
            return 'Clock out of your open attendance record first.';
        }

        if ($latest !== null && $latest->log_date === $localNow->toDateString()) {
            return 'You already have an attendance record for this shift.';
        }

        $today = $localNow->toDateString();
        if ($today < $placement->start_date || $today > $placement->end_date) {
            return 'Clock-in is available during your placement dates.';
        }

        if ($deadline === null) {
            return 'Ask your industry mentor to set your shift before you clock in.';
        }

        $nowUtc = $localNow->utc();
        if ($nowUtc->gte($deadline)) {
            return 'The clock-in window for this shift has closed.';
        }

        return null;
    }

    private function summary(Placement $placement): array
    {
        $totals = Placement::query()->withHours()->findOrFail($placement->id);
        $approvedMinutes = (int) $totals->approved_minutes;
        $pendingMinutes = (int) $totals->pending_minutes;

        $required = $placement->required_hours !== null ? ((int) $placement->required_hours * 60) : null;
        $percent = $required && $required > 0 ? min(100, round(($approvedMinutes / $required) * 100, 1)) : null;

        return [
            'required_minutes' => $required,
            'approved_minutes' => $approvedMinutes,
            'pending_approval_minutes' => $pendingMinutes,
            'completion_percent' => $percent,
        ];
    }

    private function record(TimeLog $log, CarbonImmutable $now): array
    {
        $status = $log->statusAt($now);

        return [
            'id' => $log->id,
            'date' => $log->log_date,
            'clock_in' => $log->clock_in?->toIso8601String(),
            'clock_out' => $log->clock_out?->toIso8601String(),
            'clock_out_deadline' => $log->clock_out_deadline?->toIso8601String(),
            'is_manual' => (bool) $log->is_manual,
            'minutes' => $log->minutes,
            'status' => $status,
            'review' => $log->relationLoaded('dailyLog') ? $log->reviewPayload() : null,
        ];
    }
}
