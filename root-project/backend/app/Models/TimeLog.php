<?php

namespace App\Models;

use Carbon\CarbonImmutable;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Attributes\Scope;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\HasOne;

#[Fillable(['placement_id', 'student_id', 'log_date', 'clock_in', 'clock_out_deadline', 'clock_out', 'minutes', 'status'])]
class TimeLog extends Model
{
    use HasFactory;

    public const CLOCKED_IN = 'clocked_in';

    public const CLOCKED_OUT = 'clocked_out';

    public const MISSED_CLOCK_OUT = 'missed_clock_out';

    protected $attributes = ['status' => self::CLOCKED_IN];

    protected function casts(): array
    {
        return [
            'clock_in' => 'immutable_datetime',
            'clock_out_deadline' => 'immutable_datetime',
            'clock_out' => 'immutable_datetime',
            'mentor_reviewed_at' => 'immutable_datetime',
            'minutes' => 'integer',
        ];
    }

    public function dailyLog(): HasOne
    {
        return $this->hasOne(DailyLog::class);
    }

    public function isDailyLogLocked(): bool
    {
        return $this->mentor_reviewed_at !== null;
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
