<?php

namespace Database\Factories;

use App\Models\StudentGroup;
use App\Models\User;
use Illuminate\Database\Eloquent\Factories\Factory;

/** @extends Factory<StudentGroup> */
class StudentGroupFactory extends Factory
{
    public function definition(): array
    {
        return [
            'owner_id' => User::factory()->state(['role' => 'supervisor', 'supervisor_type' => 'advisor']),
            'name' => fake()->unique()->words(2, true),
        ];
    }
}
