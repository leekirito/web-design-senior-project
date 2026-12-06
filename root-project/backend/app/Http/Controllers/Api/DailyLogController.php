<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Placement;
use App\Models\TimeLog;
use Carbon\CarbonImmutable;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

class DailyLogController extends Controller
{
    public function update(Request $request, int $timeLog): JsonResponse
    {
        $student = $request->user();
        abort_unless($student->role === 'student', 403);

        return DB::transaction(function () use ($request, $student, $timeLog): JsonResponse {
            $record = TimeLog::query()->where('student_id', $student->id)->lockForUpdate()->findOrFail($timeLog);

            $today = CarbonImmutable::today(Placement::SHIFT_TIMEZONE)->toDateString();
            abort_unless($record->log_date === $today, 409, 'You can submit or edit a daily task log only on its attendance date.');
            abort_if($record->isDailyLogLocked(), 409, 'Your industry mentor has reviewed this log. It is locked.');

            $validated = $request->validate([
                'tasks_done' => ['required', 'string', 'max:5000'],
                'learnings' => ['required', 'string', 'max:5000'],
            ]);

            $log = $record->dailyLog()->updateOrCreate([], $validated);

            return response()->json($log, $log->wasRecentlyCreated ? 201 : 200);
        }, attempts: 3);
    }
}
