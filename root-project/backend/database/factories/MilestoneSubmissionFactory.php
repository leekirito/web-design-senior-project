<?php

namespace Database\Factories;

use App\Models\Document;
use App\Models\Milestone;
use App\Models\MilestoneRubric;
use App\Models\MilestoneSubmission;
use App\Models\Placement;
use Illuminate\Database\Eloquent\Factories\Factory;

/** @extends Factory<MilestoneSubmission> */
class MilestoneSubmissionFactory extends Factory
{
    public function definition(): array
    {
        return [
            'milestone_id' => Milestone::factory(),
            'placement_id' => fn (array $data) => Placement::factory()->create([
                'program' => Milestone::findOrFail($data['milestone_id'])->program,
            ])->id,
            'milestone_rubric_id' => fn (array $data) => MilestoneRubric::factory()->create([
                'milestone_id' => $data['milestone_id'],
                'advisor_id' => Placement::findOrFail($data['placement_id'])->advisor_id,
            ])->id,
            'document_id' => fn (array $data) => Document::factory()->create([
                'placement_id' => $data['placement_id'],
                'uploader_id' => Placement::findOrFail($data['placement_id'])->student_id,
                'type' => 'milestone',
            ])->id,
        ];
    }
}
