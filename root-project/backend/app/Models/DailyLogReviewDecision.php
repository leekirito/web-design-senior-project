<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

#[Fillable(['time_log_id', 'placement_id', 'step', 'action', 'comment', 'approved_minutes', 'rendered_minutes_snapshot', 'reviewer_id'])]
class DailyLogReviewDecision extends Model
{
    use HasFactory;

    public const STEP_MENTOR = 'mentor';
    public const STEP_ADVISOR = 'advisor';
    public const ACTION_APPROVE = 'approved';
    public const ACTION_REJECT = 'rejected';

    public function timeLog(): BelongsTo
    {
        return $this->belongsTo(TimeLog::class);
    }

    public function placement(): BelongsTo
    {
        return $this->belongsTo(Placement::class);
    }

    public function reviewer(): BelongsTo
    {
        return $this->belongsTo(User::class, 'reviewer_id');
    }
}
