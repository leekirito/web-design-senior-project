<?php

namespace Database\Factories;

use App\Models\Company;
use App\Models\Placement;
use App\Models\User;
use Illuminate\Database\Eloquent\Factories\Factory;

/** @extends Factory<Placement> */
class PlacementFactory extends Factory
{
    public function definition(): array
    {
        return [
            'student_id' => User::factory()->state(['role' => 'student']),
            'advisor_id' => User::factory()->state(['role' => 'supervisor', 'supervisor_type' => 'advisor']),
            'company_id' => Company::factory(),
            'mentor_id' => fn (array $attributes): int => User::factory()->create([
                'role' => 'supervisor', 'supervisor_type' => 'mentor', 'company_id' => $attributes['company_id'],
            ])->id,
            'student_no' => fake()->unique()->numerify('OJT-######'),
            'program' => 'BS Information Technology',
            'start_date' => '2026-01-01',
            'end_date' => '2026-06-30',
        ];
    }
}
