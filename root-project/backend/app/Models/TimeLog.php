<?php

namespace App\Models;

use Carbon\CarbonImmutable;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Attributes\Scope;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\Relations\HasOne;

#[Fillable([
    'placement_id', 'student_id', 'log_date', 'clock_in', 'clock_out_deadline', 'clock_out', 'minutes', 'status', 'is_manual', 'reviewable_minutes',
    'mentor_reviewed_at', 'mentor_review_status', 'mentor_reviewed_by', 'mentor_approved_minutes', 'mentor_review_comment',
    'advisor_review_status', 'advisor_reviewed_by', 'advisor_reviewed_at', 'advisor_approved_minutes', 'advisor_review_comment',
])]
class TimeLog extends Model
{
    use HasFactory;

    public const CLOCKED_IN = 'clocked_in';

    public const CLOCKED_OUT = 'clocked_out';

    public const MISSED_CLOCK_OUT = 'missed_clock_out';

    public const REVIEW_PENDING = 'pending';

    public const REVIEW_APPROVED = 'approved';

    public const REVIEW_REJECTED = 'rejected';

    public const CREDITED_MINUTES = 'CASE WHEN is_manual THEN minutes WHEN COALESCE(advisor_approved_minutes, minutes) < COALESCE(mentor_approved_minutes, minutes) THEN COALESCE(advisor_approved_minutes, minutes) ELSE COALESCE(mentor_approved_minutes, minutes) END';

    protected $attributes = ['status' => self::CLOCKED_IN];

    protected function casts(): array
    {
        return [
            'clock_in' => 'immutable_datetime',
            'clock_out_deadline' => 'immutable_datetime',
            'clock_out' => 'immutable_datetime',
            'mentor_reviewed_at' => 'immutable_datetime',
            'advisor_reviewed_at' => 'immutable_datetime',
            'minutes' => 'integer',
            'reviewable_minutes' => 'integer',
            'is_manual' => 'boolean',
            'mentor_approved_minutes' => 'integer',
            'advisor_approved_minutes' => 'integer',
        ];
    }

    public function reviewLimit(): int
    {
        return $this->reviewable_minutes ?? min($this->minutes ?? 0, (int) config('ojt.daily_credit_limit'));
    }

    public function dailyLog(): HasOne
    {
        return $this->hasOne(DailyLog::class);
    }

    public function placement(): BelongsTo
    {
        return $this->belongsTo(Placement::class);
    }

    public function student(): BelongsTo
    {
        return $this->belongsTo(User::class, 'student_id');
    }

    public function mentorReviewer(): BelongsTo
    {
        return $this->belongsTo(User::class, 'mentor_reviewed_by');
    }

    public function advisorReviewer(): BelongsTo
    {
        return $this->belongsTo(User::class, 'advisor_reviewed_by');
    }

    public function reviewDecisions(): HasMany
    {
        return $this->hasMany(DailyLogReviewDecision::class)->latest('id');
    }

    public function hasSubmittedDailyLog(): bool
    {
        if ($this->relationLoaded('dailyLog')) {
            return $this->dailyLog !== null;
        }

        return $this->dailyLog()->exists();
    }

    public function isMentorApproved(): bool
    {
        return $this->mentor_review_status === self::REVIEW_APPROVED;
    }

    public function isFullyApproved(): bool
    {
        return $this->is_manual || ($this->mentor_review_status === self::REVIEW_APPROVED && $this->advisor_review_status === self::REVIEW_APPROVED);
    }

    public function isReturnedForRevision(): bool
    {
        return $this->mentor_review_status === self::REVIEW_REJECTED || $this->advisor_review_status === self::REVIEW_REJECTED;
    }

    public function isDailyLogLocked(): bool
    {
        if (! $this->hasSubmittedDailyLog()) {
            return false;
        }
        if ($this->isReturnedForRevision()) {
            return false;
        }
        // Backward compat: mentor_reviewed_at set without explicit status means reviewed/locked.
        if ($this->mentor_reviewed_at !== null && $this->mentor_review_status === null && $this->advisor_review_status === null) {
            return true;
        }

        return $this->mentor_review_status === self::REVIEW_APPROVED
            || $this->mentor_review_status === self::REVIEW_PENDING
            || $this->advisor_review_status === self::REVIEW_PENDING
            || $this->advisor_review_status === self::REVIEW_APPROVED
            || $this->isFullyApproved();
    }

    public function canMentorReview(): bool
    {
        return ! $this->is_manual && $this->hasSubmittedDailyLog()
            && $this->minutes !== null
            && $this->clock_out !== null
            && $this->mentor_review_status !== self::REVIEW_APPROVED
            && $this->advisor_review_status === null
            && $this->mentor_review_status !== self::REVIEW_REJECTED;
    }

    public function canAdvisorReview(): bool
    {
        return ! $this->is_manual && $this->hasSubmittedDailyLog()
            && $this->minutes !== null
            && $this->isMentorApproved()
            && $this->advisor_review_status !== self::REVIEW_APPROVED
            && $this->advisor_review_status !== self::REVIEW_REJECTED;
    }

    public function reviewStatus(): string
    {
        if ($this->is_manual) {
            return 'approved';
        }
        if (! $this->hasSubmittedDailyLog()) {
            return 'not_submitted';
        }
        if ($this->isFullyApproved()) {
            return 'approved';
        }
        if ($this->advisor_review_status === self::REVIEW_REJECTED) {
            return 'advisor_rejected';
        }
        if ($this->isMentorApproved()) {
            return 'pending_advisor';
        }
        if ($this->mentor_review_status === self::REVIEW_REJECTED) {
            return 'mentor_rejected';
        }
        if ($this->mentor_reviewed_at !== null && $this->mentor_review_status === null) {
            return 'pending_advisor';
        }

        return 'pending_mentor';
    }

    public function reviewPayload(): array
    {
        $mentorStatus = $this->mentor_review_status;
        if ($mentorStatus === null && $this->hasSubmittedDailyLog()) {
            $mentorStatus = $this->mentor_reviewed_at !== null ? self::REVIEW_APPROVED : self::REVIEW_PENDING;
        }

        return [
            'status' => $this->reviewStatus(),
            'rendered_minutes' => $this->minutes,
            'fully_approved_minutes' => $this->isFullyApproved()
                ? ($this->is_manual ? $this->minutes : min($this->advisor_approved_minutes ?? $this->minutes, $this->mentor_approved_minutes ?? $this->minutes))
                : null,
            'mentor' => [
                'status' => $mentorStatus,
                'reviewed_at' => $this->mentor_reviewed_at?->toIso8601String(),
                'reviewer_name' => $this->mentorReviewer?->name,
                'approved_minutes' => $this->mentor_approved_minutes,
                'comment' => $this->mentor_review_comment,
            ],
            'advisor' => [
                'status' => $this->advisor_review_status,
                'reviewed_at' => $this->advisor_reviewed_at?->toIso8601String(),
                'reviewer_name' => $this->advisorReviewer?->name,
                'approved_minutes' => $this->advisor_approved_minutes,
                'comment' => $this->advisor_review_comment,
            ],
        ];
    }

    #[Scope]
    protected function counted(Builder $query): Builder
    {
        return $query->where(fn (Builder $rows) => $rows->where('is_manual', true)
            ->orWhere(fn (Builder $reviews) => $reviews->where('mentor_review_status', self::REVIEW_APPROVED)
                ->where('advisor_review_status', self::REVIEW_APPROVED)));
    }

    #[Scope]
    protected function pendingApproval(Builder $query): Builder
    {
        return $query->where('is_manual', false)->whereHas('dailyLog')
            ->where(fn (Builder $reviews) => $reviews->whereNull('mentor_review_status')
                ->orWhere('mentor_review_status', '!=', self::REVIEW_REJECTED))
            ->where(fn (Builder $reviews) => $reviews->whereNull('advisor_review_status')
                ->orWhereNotIn('advisor_review_status', [self::REVIEW_APPROVED, self::REVIEW_REJECTED]));
    }

    public function statusAt(CarbonImmutable $now): string
    {
        return $this->status === self::CLOCKED_IN && $now->gt($this->clock_out_deadline)
            ? self::MISSED_CLOCK_OUT
            : $this->status;
    }

    #[Scope]
    protected function expired(Builder $query, CarbonImmutable $now): Builder
    {
        return $query->where('status', self::CLOCKED_IN)->where('clock_out_deadline', '<', $now);
    }
}
