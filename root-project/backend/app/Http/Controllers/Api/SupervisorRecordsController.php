<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\AuditLog;
use App\Models\MilestoneSubmission;
use App\Models\Placement;
use App\Models\TimeLog;
use Carbon\CarbonImmutable;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Gate;
use Symfony\Component\HttpFoundation\StreamedResponse;

class SupervisorRecordsController extends Controller
{
    public function pastHours(Request $request, int $placement): JsonResponse
    {
        $user = $request->user();
        $record = Placement::query()->visibleTo($user)->findOrFail($placement);
        Gate::authorize('updateRequiredHours', $record);
        $now = CarbonImmutable::now('UTC');
        $localDate = $now->setTimezone(Placement::SHIFT_TIMEZONE)->toDateString();
        $entries = $record->timeLogs()->where('log_date', '<', $localDate)
            ->whereBetween('log_date', [$record->start_date, $record->end_date])
            ->latest('log_date')->limit(60)->get()
            ->reject(fn (TimeLog $log) => $log->statusAt($now) === TimeLog::CLOCKED_IN)
            ->map(fn (TimeLog $log) => [
                'date' => $log->log_date, 'minutes' => $log->minutes,
                'credit_suggestion' => $log->minutes === null ? null : ($log->is_manual ? $log->minutes : $log->reviewLimit()),
                'status' => $log->statusAt($now), 'is_manual' => (bool) $log->is_manual,
            ])->values();

        return response()->json(['entries' => $entries, 'max_minutes' => config('ojt.daily_credit_limit')]);
    }

    public function manualHours(Request $request, int $placement): JsonResponse
    {
        $data = $request->validate([
            'date' => ['required', 'date_format:Y-m-d'],
            'minutes' => ['required', 'integer', 'min:0', 'max:'.config('ojt.daily_credit_limit', 480)],
            'reason' => ['required', 'string', 'max:2000'],
        ]);

        return DB::transaction(function () use ($request, $placement, $data): JsonResponse {
            $user = $request->user();
            $record = Placement::query()->visibleTo($user)->lockForUpdate()->findOrFail($placement);
            Gate::authorize('updateRequiredHours', $record);
            $today = CarbonImmutable::today(Placement::SHIFT_TIMEZONE)->toDateString();
            abort_if($data['date'] >= $today || $data['date'] < $record->start_date || $data['date'] > $record->end_date, 422,
                'Choose a past date within the placement.');

            $log = $record->timeLogs()->where('log_date', $data['date'])->lockForUpdate()->first();
            abort_if($log?->statusAt(CarbonImmutable::now('UTC')) === TimeLog::CLOCKED_IN, 409, 'An active clock-in still exists for this date.');
            $before = $log?->only(['status', 'minutes', 'is_manual', 'mentor_approved_minutes', 'advisor_approved_minutes']);
            $log ??= $record->timeLogs()->make(['student_id' => $record->student_id, 'log_date' => $data['date']]);
            $log->fill(['status' => TimeLog::CLOCKED_OUT, 'minutes' => $data['minutes'], 'is_manual' => true])->save();
            AuditLog::record($user, 'manual_hours', $log, ['before' => $before, 'minutes' => $log->minutes, 'reason' => $data['reason']]);

            return response()->json(['id' => $log->id, 'date' => $log->log_date, 'minutes' => $log->minutes]);
        }, 3);
    }

    public function risk(Request $request): JsonResponse
    {
        abort_unless($request->user()->role === 'supervisor', 403);
        $filters = $request->validate([
            ...$this->placementFilters(),
            'risk' => ['nullable', 'in:on_track,at_risk,critical'],
            'sort' => ['nullable', 'in:name,company,approved,completion,last_log,overdue,risk'],
            'direction' => ['nullable', 'in:asc,desc'],
            'page' => ['nullable', 'integer', 'min:1'],
        ]);
        $today = CarbonImmutable::today(Placement::SHIFT_TIMEZONE);
        $rows = $this->placements($request, $filters)
            ->with(['student:id,name', 'company:id,name', 'documents' => fn ($docs) => $docs->where('type', 'weekly_report')
                ->select('id', 'placement_id', 'report_week', 'created_at')])
            ->withMax('timeLogs as last_log', 'log_date')
            ->get()->map(fn (Placement $placement) => $this->riskRow($placement, $today));
        if (! empty($filters['risk'])) {
            $rows = $rows->where('risk', $filters['risk']);
        }
        $sort = $filters['sort'] ?? 'name';
        $direction = $filters['direction'] ?? 'asc';
        $severity = ['on_track' => 0, 'at_risk' => 1, 'critical' => 2];
        $rows = $rows->sortBy(fn (array $row) => $sort === 'risk' ? $severity[$row['risk']] : $row[$sort], SORT_NATURAL | SORT_FLAG_CASE, $direction === 'desc');
        $page = (int) ($filters['page'] ?? 1);

        return response()->json(['items' => $rows->forPage($page, 25)->values(), 'total' => $rows->count(), 'page' => $page, 'per_page' => 25]);
    }

    public function export(Request $request): StreamedResponse
    {
        Gate::authorize('manage-ojt');
        $filters = $request->validate($this->placementFilters());
        $records = $this->placements($request, $filters)->with(['student:id,name', 'company:id,name'])->get();
        $grades = MilestoneSubmission::query()->whereIn('placement_id', $records->modelKeys())
            ->whereNotNull('posted_at')->with(['rubric:id,max_score', 'milestone:id,title'])->get()->groupBy('placement_id');

        return response()->streamDownload(function () use ($records, $grades): void {
            $output = fopen('php://output', 'wb');
            fputcsv($output, ['Student number', 'Student', 'Program', 'Company', 'Required hours', 'Approved minutes', 'Pending minutes', 'Milestone', 'Score', 'Maximum score'], ',', '"', '');
            foreach ($records as $record) {
                $base = array_map($this->csvValue(...), [
                    $record->student_no, $record->student->name, $record->program, $record->company->name,
                    $record->required_hours, (int) $record->approved_minutes, (int) $record->pending_minutes,
                ]);
                foreach ($grades->get($record->id, [null]) as $grade) {
                    fputcsv($output, [...$base, $this->csvValue($grade?->milestone->title), $grade?->score, $grade?->rubric->max_score], ',', '"', '');
                }
            }
            fclose($output);
        }, 'ojt-hours-and-grades.csv', ['Content-Type' => 'text/csv; charset=UTF-8', 'Cache-Control' => 'private, no-store']);
    }

    private function placementFilters(): array
    {
        return ['q' => ['nullable', 'string', 'max:150'], 'program' => ['nullable', 'string', 'max:100'], 'company_id' => ['nullable', 'integer']];
    }

    private function placements(Request $request, array $filters): Builder
    {
        return Placement::query()->visibleTo($request->user())->withHours()->orderBy('id')
            ->when($filters['q'] ?? null, fn (Builder $query, string $name) => $query
                ->whereHas('student', fn (Builder $student) => $student->whereLike('name', '%'.$name.'%')))
            ->when($filters['program'] ?? null, fn (Builder $query, string $program) => $query->where('program', $program))
            ->when($filters['company_id'] ?? null, fn (Builder $query, int $company) => $query->where('company_id', $company));
    }

    private function riskRow(Placement $placement, CarbonImmutable $today): array
    {
        $start = CarbonImmutable::parse($placement->start_date, Placement::SHIFT_TIMEZONE);
        $end = CarbonImmutable::parse($placement->end_date, Placement::SHIFT_TIMEZONE);
        $required = $placement->required_hours * 60;
        $approved = (int) $placement->approved_minutes;
        $pending = (int) $placement->pending_minutes;
        $elapsed = max(0, $start->diffInDays($today->min($end)) + 1);
        $pace = min(100, 100 * $elapsed / ($start->diffInDays($end) + 1));
        $behind = $required > 0 ? $pace - min(100, 100 * ($approved + $pending) / $required) : 0;

        $submitted = $placement->documents->map(fn ($document) => $document->report_week
            ?? $document->created_at->setTimezone(Placement::SHIFT_TIMEZONE)->startOfWeek()->toDateString())->flip();
        $overdue = 0;
        for ($week = $start->startOfWeek(); $week->lte($end) && $week->endOfWeek()->startOfDay()->min($end)->lt($today); $week = $week->addWeek()) {
            $overdue += (int) ! $submitted->has($week->toDateString());
        }

        $last = $placement->last_log ? CarbonImmutable::parse($placement->last_log, Placement::SHIFT_TIMEZONE)->addDay() : $start;
        $workdays = 0;
        $inactiveLimit = (int) config('ojt.critical_inactive_days');
        for ($day = $last; $day->lt($today) && $day->lte($end) && $workdays < $inactiveLimit; $day = $day->addDay()) {
            $workdays += (int) $day->isWeekday();
        }
        $risk = match (true) {
            $behind > config('ojt.critical_gap') || $overdue >= config('ojt.critical_overdue') || $workdays >= $inactiveLimit => 'critical',
            $behind >= config('ojt.at_risk_gap') || $overdue >= config('ojt.at_risk_overdue') => 'at_risk',
            default => 'on_track',
        };

        return [
            'id' => $placement->id, 'name' => $placement->student->name, 'company' => $placement->company->name,
            'approved' => $approved, 'completion' => $required ? min(100, round($approved * 100 / $required, 1)) : null,
            'last_log' => $placement->last_log, 'overdue' => $overdue, 'risk' => $risk,
        ];
    }

    private function csvValue(mixed $value): mixed
    {
        return is_string($value) && preg_match('/^[\x00-\x20]*[=+@-]|^[\t\r\n]/', $value)
            ? "'".$value
            : $value;
    }
}
