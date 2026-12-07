<?php

namespace Database\Seeders;

use App\Models\Placement;
use App\Models\TimeLog;
use Carbon\CarbonImmutable;
use Illuminate\Database\Seeder;

class TimeLogSeeder extends Seeder
{
    /**
     * Completed attendance days seeded for every demo student.
     *
     * @var list<int>
     */
    private const COMPLETED_DAYS_AGO = [3, 4, 5, 6, 7];

    /**
     * Seed attendance history, a missed clock-out and an open record for today.
     */
    public function run(): void
    {
        $now = CarbonImmutable::now(Placement::SHIFT_TIMEZONE)->startOfSecond();

        Placement::query()->each(function (Placement $placement) use ($now): void {
            foreach (self::COMPLETED_DAYS_AGO as $daysAgo) {
                $date = $now->subDays($daysAgo)->startOfDay();

                $this->upsertLog($placement, $date, [
                    'clock_in' => $date->setTime(8, 0)->utc(),
                    'clock_out_deadline' => $date->setTime(20, 0)->utc(),
                    'clock_out' => $date->setTime(17, 0)->utc(),
                    'minutes' => 540,
                    'status' => TimeLog::CLOCKED_OUT,
                ]);
            }

            // Yesterday was never clocked out, so the UI can show the missed state.
            $missedDate = $now->subDay()->startOfDay();

            $this->upsertLog($placement, $missedDate, [
                'clock_in' => $missedDate->setTime(8, 0)->utc(),
                'clock_out_deadline' => $missedDate->setTime(20, 0)->utc(),
                'clock_out' => null,
                'minutes' => null,
                'status' => TimeLog::MISSED_CLOCK_OUT,
            ]);

            // An open record for today so the student can exercise clock-out.
            $this->upsertLog($placement, $now->startOfDay(), [
                'clock_in' => $now->subMinutes(90)->utc(),
                'clock_out_deadline' => $now->addHours(4)->utc(),
                'clock_out' => null,
                'minutes' => null,
                'status' => TimeLog::CLOCKED_IN,
            ]);
        });
    }

    /**
     * @param  array<string, mixed>  $attributes
     */
    private function upsertLog(Placement $placement, CarbonImmutable $date, array $attributes): void
    {
        TimeLog::updateOrCreate(
            ['student_id' => $placement->student_id, 'log_date' => $date->toDateString()],
            ['placement_id' => $placement->id, ...$attributes],
        );
    }
}
