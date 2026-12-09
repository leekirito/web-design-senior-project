<?php

namespace Database\Factories;

use App\Models\Placement;
use App\Models\TimeLog;
use Illuminate\Database\Eloquent\Factories\Factory;

/** @extends Factory<TimeLog> */
class TimeLogFactory extends Factory
{
    public function definition(): array
    {
        return [
            'placement_id' => Placement::factory(),
            'student_id' => fn (array $attributes): int => Placement::findOrFail($attributes['placement_id'])->student_id,
            'log_date' => '2026-06-01',
            'clock_in' => '2026-06-01 01:00:00',
            'clock_out_deadline' => '2026-06-01 13:00:00',
        ];
    }

    public function clockedOut(): static
    {
        return $this->state([
            'status' => TimeLog::CLOCKED_OUT,
            'clock_out' => '2026-06-01 09:00:00',
            'minutes' => 480,
        ]);
    }
}
