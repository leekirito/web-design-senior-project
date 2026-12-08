<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Placement;
use App\Models\TimeLog;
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
        $now = CarbonImmutable::now('UTC')->startOfSecond();
        $localNow = $now->setTimezone(Placement::SHIFT_TIMEZONE);
        $deadline = $this->deadline($placement, $localNow);

        return DB::transaction(function () use ($placement, $student, $now, $localNow, $deadline): JsonResponse {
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

        $now = CarbonImmutable::now('UTC')->startOfSecond();

        return DB::transaction(function () use ($student, $timeLog, $now): JsonResponse {
            $log = TimeLog::query()->where('student_id', $student->id)->lockForUpdate()->findOrFail($timeLog);
            $this->markExpiredForPlacement($this->studentPlacement(request()), $now);
            $log->refresh();

            if ($log->status === TimeLog::CLOCKED_IN && $now->gt($log->clock_out_deadline)) {
                $log->update(['status' => TimeLog::MISSED_CLOCK_OUT]);
                $log->refresh();
            }

            abort_if($log->status === TimeLog::MISSED_CLOCK_OUT, 409, 'The clock-out deadline has passed. This day has been marked as missed clock-out.');
            if ($log->status === TimeLog::CLOCKED_OUT || $log->clock_out !== null) {
                return response()->json($this->record($log->refresh(), $now));
            }

            $log->update([
                'clock_out' => $now,
                'status' => TimeLog::CLOCKED_OUT,
                'minutes' => intdiv($now->getTimestamp() - $log->clock_in->getTimestamp(), 60),
            ]);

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
        $query = TimeLog::query()->where('placement_id', $placement->id)->latest('clock_in')->latest('id');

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

        [$hour, $minute] = explode(':', (string) $cutoff['time']);

        $start = $placement->shift_start ? CarbonImmutable::createFromTimeString(
            $localNow->toDateString().' '.$placement->shift_start,
            Placement::SHIFT_TIMEZONE,
        ) : null;
        $daysAfterStart = (int) $cutoff['days_after_shift_start'];
        $base = $start !== null && $localNow->lt($start) && $daysAfterStart > 0
            ? $localNow->subDay()
            : $localNow;

        return $base->startOfDay()->addDays($daysAfterStart)->setTime((int) $hour, (int) $minute)->utc();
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
        $logs = TimeLog::query()
            ->where('placement_id', $placement->id)
            ->whereNotNull('minutes')
            ->whereHas('dailyLog')
            ->get(['minutes', 'mentor_review_status', 'advisor_review_status', 'advisor_approved_minutes']);

        $approvedMinutes = 0;
        $pendingMinutes = 0;
        foreach ($logs as $log) {
            $fully = $log->mentor_review_status === TimeLog::REVIEW_APPROVED && $log->advisor_review_status === TimeLog::REVIEW_APPROVED;
            if ($fully) {
                $approvedMinutes += (int) ($log->advisor_approved_minutes ?? $log->minutes ?? 0);
            } else {
                $pendingMinutes += (int) ($log->minutes ?? 0);
            }
        }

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
            'clock_in' => $log->clock_in->toIso8601String(),
            'clock_out' => $log->clock_out?->toIso8601String(),
            'clock_out_deadline' => $log->clock_out_deadline->toIso8601String(),
            'minutes' => $log->minutes,
            'status' => $status,
            'review' => $log->relationLoaded('dailyLog') ? $log->reviewPayload() : null,
        ];
    }
}
