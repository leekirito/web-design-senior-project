<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Placement;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Gate;

class PlacementController extends Controller
{
    public const DETAILS = ['student:id,name', 'advisor:id,name', 'mentor:id,name', 'company:id,name'];

    public function index(Request $request): JsonResponse
    {
        return response()->json(Placement::query()->visibleTo($request->user())
            ->with(self::DETAILS)->orderBy('id')->get());
    }

    public function updateRequiredHours(Request $request, Placement $placement): JsonResponse
    {
        return $this->updatePlacement($request, $placement, 'updateRequiredHours', [
            'required_hours' => ['required', 'integer', 'between:1,65535'],
        ]);
    }

    public function updateShift(Request $request, Placement $placement): JsonResponse
    {
        return $this->updatePlacement($request, $placement, 'updateShift', [
            'shift_start' => ['required', 'date_format:H:i'],
            'shift_end' => ['required', 'date_format:H:i', 'different:shift_start'],
        ]);
    }

    private function updatePlacement(Request $request, Placement $placement, string $ability, array $rules): JsonResponse
    {
        $updatedPlacement = DB::transaction(function () use ($request, $placement, $ability, $rules) {
            $current = Placement::query()->visibleTo($request->user())->lockForUpdate()->findOrFail($placement->id);
            Gate::authorize($ability, $current);
            $current->update($request->validate($rules));

            return $current;
        });

        return response()->json($updatedPlacement->refresh()->load(self::DETAILS));
    }
}
