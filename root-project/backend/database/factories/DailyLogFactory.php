<?php

namespace Database\Factories;

use App\Models\DailyLog;
use App\Models\TimeLog;
use Illuminate\Database\Eloquent\Factories\Factory;

/** @extends Factory<DailyLog> */
class DailyLogFactory extends Factory
{
    public function definition(): array
    {
        return [
            'time_log_id' => TimeLog::factory(),
            'tasks_done' => fake()->paragraph(),
            'learnings' => fake()->paragraph(),
        ];
    }
}
