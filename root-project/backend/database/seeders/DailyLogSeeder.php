<?php

namespace Database\Seeders;

use App\Models\TimeLog;
use Carbon\CarbonImmutable;
use Illuminate\Database\Seeder;

class DailyLogSeeder extends Seeder
{
    /**
     * Seed daily log entries and lock the most recent completed day per student.
     */
    public function run(): void
    {
        $logs = TimeLog::query()
            ->whereIn('status', [TimeLog::CLOCKED_OUT, TimeLog::MISSED_CLOCK_OUT])
            ->orderBy('id')
            ->get();

        foreach ($logs as $log) {
            $date = CarbonImmutable::parse($log->log_date)->toFormattedDateString();

            $log->dailyLog()->updateOrCreate([], [
                'tasks_done' => "Joined the team stand-up, fixed two UI bugs on the intern dashboard and documented the onboarding flow ({$date}).",
                'learnings' => 'Practised splitting work into smaller commits and learned how code review feedback is triaged during a sprint.',
            ]);
        }

        // One reviewed day per student demonstrates the locked daily-log state.
        foreach ($logs->where('status', TimeLog::CLOCKED_OUT)->groupBy('student_id') as $studentLogs) {
            $latest = $studentLogs->sortByDesc('log_date')->first();
            $latest->mentor_reviewed_at = $latest->clock_out?->addHours(2) ?? now();
            $latest->save();
        }
    }
}
