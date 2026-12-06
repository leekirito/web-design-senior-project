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
        $localNow = $now->setTimezone(Placement::SHIFT_TIMEZONE);
        $latest = $this->latestLog($placement);
        $deadline = $this->deadline($placement, $localNow);

        return response()->json([
            'record' => $latest === null ? null : $this->record($latest, $now),
            'clock_in_blocked_reason' => $this->clockInBlockedReason($placement, $latest, $localNow, $deadline),
            'daily_log' => $latest?->log_date === $localNow->toDateString() ? [
                'time_log_id' => $latest->id,
                'date' => $latest->log_date,
                'locked' => $latest->isDailyLogLocked(),
                'entry' => $latest->dailyLog()->first(),
            ] : null,
        ]);
    }

    public function clockIn(Request $request): JsonResponse
    {
        return DB::transaction(function () use ($request): JsonResponse {
            $placement = $this->studentPlacement($request, lock: true);
            $now = CarbonImmutable::now('UTC')->startOfSecond();
            $localNow = $now->setTimezone(Placement::SHIFT_TIMEZONE);
            $this->markExpiredForPlacement($placement, $now);

            $latest = $this->latestLog($placement);
            $deadline = $this->deadline($placement, $localNow);
            $blocked = $this->clockInBlockedReason($placement, $latest, $localNow, $deadline);
            if ($blocked !== null || $deadline === null) {
                return response()->json(['message' => $blocked ?? 'Your shift is not set.'], 409);
            }

            $log = $placement->timeLogs()->create([
                'student_id' => $placement->student_id,
                'log_date' => $localNow->toDateString(),
                'clock_in' => $now,
                'clock_out_deadline' => $deadline->utc(),
            ]);

            return response()->json($this->record($log, $now), 201);
        }, attempts: 3);
    }

    public function clockOut(Request $request, int $timeLog): JsonResponse
    {
        return DB::transaction(function () use ($request, $timeLog): JsonResponse {
            $placement = $this->studentPlacement($request, lock: true);
            $log = $placement->timeLogs()->lockForUpdate()->findOrFail($timeLog);
            $now = CarbonImmutable::now('UTC')->startOfSecond();
            $status = $log->statusAt($now);

            if ($status === TimeLog::MISSED_CLOCK_OUT) {
                if ($log->status === TimeLog::CLOCKED_IN) {
                    $log->update(['status' => TimeLog::MISSED_CLOCK_OUT]);
                }

                return response()->json(['message' => 'The clock-out window has closed. Contact your supervisor.'], 409);
            }

            if ($status === TimeLog::CLOCKED_OUT) {
                return response()->json($this->record($log, $now));
            }

            if ($status !== TimeLog::CLOCKED_IN || $now->lt($log->clock_in)) {
                return response()->json(['message' => 'This record cannot be clocked out.'], 409);
            }

            $log->update([
                'clock_out' => $now,
                'minutes' => intdiv($now->getTimestamp() - $log->clock_in->getTimestamp(), 60),
                'status' => TimeLog::CLOCKED_OUT,
            ]);

            return response()->json($this->record($log, $now));
        }, attempts: 3);
    }

    private function studentPlacement(Request $request, bool $lock = false): Placement
    {
        $student = $request->user();
        abort_unless($student->role === 'student', 403);

        return Placement::query()->visibleTo($student)->when($lock, fn ($query) => $query->lockForUpdate())->firstOrFail();
    }

    private function latestLog(Placement $placement): ?TimeLog
    {
        return $placement->timeLogs()->latest('log_date')->first();
    }

    private function markExpiredForPlacement(Placement $placement, CarbonImmutable $now): void
    {
        $placement->timeLogs()->expired($now)->update(['status' => TimeLog::MISSED_CLOCK_OUT]);
    }

    private function deadline(Placement $placement, CarbonImmutable $localNow): ?CarbonImmutable
    {
        $cutoff = $placement->clock_out_cutoff;
        if ($cutoff === null) {
            return null;
        }

        $shiftDate = $localNow->startOfDay();
        $deadline = $shiftDate->addDays($cutoff['days_after_shift_start'])->setTimeFromTimeString($cutoff['time']);
        $shiftStart = $shiftDate->setTimeFromTimeString($placement->shift_start);

        if ($placement->shift_end < $placement->shift_start && $localNow->lt($shiftStart)) {
            $previousDeadline = $deadline->subDay();
            if ($localNow->lte($previousDeadline)) {
                return $previousDeadline;
            }
        }

        return $deadline;
    }

    private function clockInBlockedReason(
        Placement $placement,
        ?TimeLog $latest,
        CarbonImmutable $localNow,
        ?CarbonImmutable $deadline,
    ): ?string {
        $date = $localNow->toDateString();
        if ($latest?->statusAt($localNow) === TimeLog::CLOCKED_IN) {
            return 'Clock out of your open attendance record first.';
        }

        if ($latest?->log_date === $date) {
            return 'You already have an attendance record for today.';
        }

        if ($date < $placement->start_date || $date > $placement->end_date) {
            return 'Clock-in is available during your placement dates.';
        }

        if ($deadline === null) {
            return 'Ask your industry mentor to set your shift before you clock in.';
        }

        if ($localNow->gte($deadline)) {
            return 'The attendance window for this shift has closed.';
        }

        return null;
    }

    private function record(TimeLog $log, CarbonImmutable $now): array
    {
        return [
            'id' => $log->id,
            'date' => $log->log_date,
            'clock_in' => $log->clock_in->toIso8601String(),
            'clock_out' => $log->clock_out?->toIso8601String(),
            'clock_out_deadline' => $log->clock_out_deadline->toIso8601String(),
            'minutes' => $log->minutes,
            'status' => $log->statusAt($now),
        ];
    }
}
