<?php

namespace Database\Factories;

use App\Models\Milestone;
use Illuminate\Database\Eloquent\Factories\Factory;

/** @extends Factory<Milestone> */
class MilestoneFactory extends Factory
{
    public function definition(): array
    {
        return ['program' => 'BS Information Technology', 'title' => fake()->sentence(3), 'due_date' => '2026-06-30'];
    }
}
