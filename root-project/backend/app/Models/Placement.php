<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Attributes\Scope;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Casts\Attribute;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Support\Facades\DB;

#[Fillable(['student_id', 'advisor_id', 'mentor_id', 'company_id', 'student_no', 'program',
    'start_date', 'end_date', 'required_hours', 'shift_start', 'shift_end'])]
class Placement extends Model
{
    use HasFactory;

    public const SHIFT_TIMEZONE = 'Asia/Manila';

    protected $appends = ['clock_out_cutoff'];

    protected function clockOutCutoff(): Attribute
    {
        return Attribute::get(function (): ?array {
            if ($this->shift_start === null || $this->shift_end === null) {
                return null;
            }

            [$startHour, $startMinute] = explode(':', $this->shift_start);
            [$endHour, $endMinute] = explode(':', $this->shift_end);
            $start = (int) $startHour * 60 + (int) $startMinute;
            $end = (int) $endHour * 60 + (int) $endMinute;
            $cutoff = $end + 180 + ($end < $start ? 1440 : 0);

            return [
                'time' => sprintf('%02d:%02d', intdiv($cutoff % 1440, 60), $cutoff % 60),
                'days_after_shift_start' => intdiv($cutoff, 1440),
            ];
        });
    }

    public function student(): BelongsTo
    {
        return $this->belongsTo(User::class, 'student_id');
    }

    public function advisor(): BelongsTo
    {
        return $this->belongsTo(User::class, 'advisor_id');
    }

    public function mentor(): BelongsTo
    {
        return $this->belongsTo(User::class, 'mentor_id');
    }

    public function company(): BelongsTo
    {
        return $this->belongsTo(Company::class);
    }

    public function timeLogs(): HasMany
    {
        return $this->hasMany(TimeLog::class);
    }

    public function documents(): HasMany
    {
        return $this->hasMany(Document::class);
    }

    #[Scope]
    protected function withHours(Builder $query): Builder
    {
        $cap = (int) config('ojt.daily_credit_limit');
        $limit = "COALESCE(reviewable_minutes, CASE WHEN minutes > {$cap} THEN {$cap} ELSE minutes END)";
        $pending = "CASE WHEN mentor_approved_minutes < {$limit} THEN mentor_approved_minutes ELSE {$limit} END";

        return $query
            ->withSum(['timeLogs as approved_minutes' => fn (Builder $logs) => $logs->counted()], DB::raw(TimeLog::CREDITED_MINUTES))
            ->withSum(['timeLogs as pending_minutes' => fn (Builder $logs) => $logs->pendingApproval()], DB::raw($pending));
    }

    #[Scope]
    protected function visibleTo(Builder $query, User $user): Builder
    {
        return match (true) {
            $user->role === 'admin' => $query,
            $user->role === 'student' => $query->where('student_id', $user->id),
            $user->isSupervisor('advisor') => $query->where('advisor_id', $user->id),
            $user->isSupervisor('mentor') => $query->where('mentor_id', $user->id),
            default => $query->whereNull('id'),
        };
    }
}
