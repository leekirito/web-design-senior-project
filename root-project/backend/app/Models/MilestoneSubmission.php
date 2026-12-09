<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

#[Fillable(['milestone_id', 'milestone_rubric_id', 'placement_id', 'document_id', 'score', 'feedback', 'graded_by', 'graded_at', 'posted_at'])]
class MilestoneSubmission extends Model
{
    use HasFactory;

    protected function casts(): array
    {
        return ['posted_at' => 'immutable_datetime', 'graded_at' => 'immutable_datetime'];
    }

    public function placement(): BelongsTo
    {
        return $this->belongsTo(Placement::class);
    }

    public function milestone(): BelongsTo
    {
        return $this->belongsTo(Milestone::class);
    }

    public function rubric(): BelongsTo
    {
        return $this->belongsTo(MilestoneRubric::class, 'milestone_rubric_id');
    }

    public function document(): BelongsTo
    {
        return $this->belongsTo(Document::class);
    }
}
