<?php

namespace Database\Factories;

use App\Models\Milestone;
use App\Models\MilestoneRubric;
use App\Models\User;
use Illuminate\Database\Eloquent\Factories\Factory;

/** @extends Factory<MilestoneRubric> */
class MilestoneRubricFactory extends Factory
{
    public function definition(): array
    {
        return [
            'milestone_id' => Milestone::factory(),
            'advisor_id' => User::factory()->state(['role' => 'supervisor', 'supervisor_type' => 'advisor']),
            'criteria' => fake()->sentence(),
            'max_score' => 100,
        ];
    }
}
