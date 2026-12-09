<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\AuditLog;
use App\Models\Placement;
use App\Models\StudentGroup;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Gate;
use Illuminate\Validation\Rule;

class StudentGroupController extends Controller
{
    public function index(Request $request): JsonResponse
    {
        $groups = $this->owned($request)->with(['placements' => fn ($query) => $query->visibleTo($request->user())
            ->select('placements.id')])->orderBy('name')->get();

        return response()->json($groups->map(fn (StudentGroup $group) => $this->payload($group)));
    }

    public function store(Request $request): JsonResponse
    {
        return $this->save($request, null);
    }

    public function update(Request $request, int $group): JsonResponse
    {
        return $this->save($request, $group);
    }

    public function bulk(Request $request, int $group): JsonResponse
    {
        $user = $request->user();
        $fields = $request->validate([
            'setting' => ['required', 'in:required_hours,shift'],
            'required_hours' => ['required_if:setting,required_hours', 'exclude_unless:setting,required_hours', 'integer', 'between:1,65535'],
            'shift_start' => ['required_if:setting,shift', 'exclude_unless:setting,shift', 'date_format:H:i'],
            'shift_end' => ['required_if:setting,shift', 'exclude_unless:setting,shift', 'date_format:H:i', 'different:shift_start'],
            'preview_token' => ['nullable', 'string', 'size:64'],
        ]);
        $ability = $fields['setting'] === 'shift' ? 'updateShift' : 'updateRequiredHours';
        abort_if($ability === 'updateShift' && ! $user->isSupervisor('mentor'), 403);
        $newValues = collect($fields)->only(['required_hours', 'shift_start', 'shift_end'])->all();

        return DB::transaction(function () use ($request, $user, $group, $fields, $ability, $newValues): JsonResponse {
            $record = $this->owned($request)->lockForUpdate()->findOrFail($group);
            $memberIds = $record->placements()->pluck('placements.id');
            $members = Placement::query()->visibleTo($user)->whereKey($memberIds->all())
                ->orderBy('id')->lockForUpdate()->with('student:id,name')->get();
            abort_if($members->isEmpty(), 422, 'This group has no assigned students.');
            $changes = $members->map(fn (Placement $placement) => [
                'id' => $placement->id, 'student' => $placement->student->name, 'before' => $placement->only(array_keys($newValues)),
            ])->all();
            $token = hash_hmac('sha256', json_encode([$user->id, $group, $changes, $newValues], JSON_THROW_ON_ERROR), config('app.key'));

            if (empty($fields['preview_token'])) {
                return response()->json(['preview_token' => $token, 'students' => $changes, 'values' => $newValues]);
            }

            abort_unless(hash_equals($token, $fields['preview_token']), 409, 'The group or its settings changed. Preview the change again.');
            foreach ($members as $placement) {
                Gate::authorize($ability, $placement);
                $before = $placement->only(array_keys($newValues));
                $placement->update($newValues);
                AuditLog::record($user, 'group_settings', $placement, ['group_id' => $group, 'before' => $before, 'after' => $newValues]);
            }

            return response()->json(['updated' => $members->count()]);
        }, 3);
    }

    private function owned(Request $request): Builder
    {
        abort_unless($request->user()->role === 'supervisor', 403);

        return StudentGroup::query()->where('owner_id', $request->user()->id);
    }

    private function save(Request $request, ?int $group): JsonResponse
    {
        $user = $request->user();
        $owned = $this->owned($request);
        $name = Rule::unique('student_groups', 'name')->where('owner_id', $user->id);
        if ($group !== null) {
            $name->ignore($group);
        }
        $data = $request->validate([
            'name' => ['required', 'string', 'max:100', $name],
            'placement_ids' => ['required', 'array', 'min:1', 'max:500'],
            'placement_ids.*' => ['required', 'integer', 'distinct'],
        ]);

        return DB::transaction(function () use ($owned, $user, $group, $data): JsonResponse {
            $model = $group === null ? new StudentGroup(['owner_id' => $user->id]) : $owned->lockForUpdate()->findOrFail($group);
            $placements = Placement::query()->visibleTo($user)->whereKey($data['placement_ids'])->orderBy('id')->lockForUpdate()->get(['id']);
            abort_unless($placements->count() === count($data['placement_ids']), 422, 'Groups can only include your assigned students.');
            $model->name = $data['name'];
            $model->save();
            $model->placements()->sync($placements->modelKeys());
            $model->setRelation('placements', $placements);

            return response()->json($this->payload($model), $group === null ? 201 : 200);
        }, 3);
    }

    private function payload(StudentGroup $group): array
    {
        return ['id' => $group->id, 'name' => $group->name, 'placement_ids' => $group->placements->modelKeys()];
    }
}
