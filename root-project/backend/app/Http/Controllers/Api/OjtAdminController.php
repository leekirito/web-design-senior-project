<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Resources\UserResource;
use App\Models\Company;
use App\Models\Placement;
use App\Models\User;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\Rule;

class OjtAdminController extends Controller
{
    public function index(): JsonResponse
    {
        return response()->json([
            'companies' => Company::query()->orderBy('name')->orderBy('id')->get(),
            'supervisors' => UserResource::collection(User::query()->where('role', 'supervisor')
                ->orderBy('name')->orderBy('id')->get()),
            'unassigned' => UserResource::collection(User::query()->where('role', 'unassigned')
                ->orderBy('name')->orderBy('id')->get()),
        ]);
    }

    public function storeCompany(Request $request): JsonResponse
    {
        return response()->json(Company::create($this->companyFields($request)), 201);
    }

    public function updateCompany(Request $request, Company $company): JsonResponse
    {
        $company->update($this->companyFields($request));

        return response()->json($company);
    }

    public function storeSupervisor(Request $request): JsonResponse
    {
        $validated = $request->validate([
            ...$this->accountRules(),
            'supervisor_type' => ['required', Rule::in(['advisor', 'mentor'])],
            'company_id' => [
                'required_if:supervisor_type,mentor',
                'prohibited_unless:supervisor_type,mentor',
                'nullable', 'integer', 'exists:companies,id',
            ],
        ]);

        [$user, $created] = DB::transaction(fn () => $this->saveAccount($validated, 'supervisor'));

        return (new UserResource($user))->response()->setStatusCode($created ? 201 : 200);
    }

    public function storePlacement(Request $request): JsonResponse
    {
        $account = $request->validate($this->accountRules());
        $placement = $this->placementFields($request);

        $record = DB::transaction(function () use ($account, $placement) {
            [$student] = $this->saveAccount($account, 'student');

            return Placement::create([...$placement, 'student_id' => $student->id]);
        });

        return response()->json($record->load(PlacementController::DETAILS), 201);
    }

    public function updatePlacement(Request $request, Placement $placement): JsonResponse
    {
        $validated = $this->placementFields($request, $placement);

        DB::transaction(function () use ($placement, $validated): void {
            $current = Placement::query()->lockForUpdate()->findOrFail($placement->id);
            if ((int) $validated['mentor_id'] !== $current->mentor_id || (int) $validated['company_id'] !== $current->company_id) {
                $current->fill(['shift_start' => null, 'shift_end' => null]);
            }
            $current->update($validated);
        });

        return response()->json($placement->refresh()->load(PlacementController::DETAILS));
    }

    private function accountRules(): array
    {
        return [
            'user_id' => ['nullable', 'integer', Rule::exists('users', 'id')->where('role', 'unassigned')],
            'name' => ['required_without:user_id', 'nullable', 'string', 'max:255'],
            'email' => ['required_without:user_id', 'nullable', 'email', 'max:255', 'unique:users,email'],
            'password' => ['required_without:user_id', 'nullable', 'string', 'min:8'],
        ];
    }

    /** @return array{User, bool} */
    private function saveAccount(array $validated, string $role): array
    {
        $existingId = $validated['user_id'] ?? null;
        $user = $existingId === null
            ? new User
            : User::query()->where('role', 'unassigned')->lockForUpdate()->findOrFail($existingId);

        if ($existingId === null) {
            $user->fill([
                'name' => $validated['name'],
                'email' => $validated['email'],
                'password' => $validated['password'],
            ]);
        }
        $user->role = $role;
        $user->supervisor_type = $validated['supervisor_type'] ?? null;
        $user->company_id = $validated['company_id'] ?? null;
        $user->save();

        return [$user, $existingId === null];
    }

    private function companyFields(Request $request): array
    {
        return $request->validate([
            'name' => ['required', 'string', 'max:255'],
            'address' => ['nullable', 'string', 'max:255'],
            'contact' => ['nullable', 'string', 'max:255'],
        ]);
    }

    private function placementFields(Request $request, ?Placement $placement = null): array
    {
        $companyId = $request->integer('company_id');
        $studentNumber = Rule::unique('placements', 'student_no');
        if ($placement !== null) {
            $studentNumber->ignore($placement);
        }

        return $request->validate([
            'student_no' => ['required', 'string', 'max:50', $studentNumber],
            'program' => ['required', 'string', 'max:100'],
            'company_id' => ['required', 'integer', 'exists:companies,id'],
            'advisor_id' => ['required', 'integer', Rule::exists('users', 'id')
                ->where('role', 'supervisor')->where('supervisor_type', 'advisor')],
            'mentor_id' => ['required', 'integer', Rule::exists('users', 'id')
                ->where('role', 'supervisor')->where('supervisor_type', 'mentor')->where('company_id', $companyId)],
            'start_date' => ['required', 'date_format:Y-m-d'],
            'end_date' => ['required', 'date_format:Y-m-d', 'after_or_equal:start_date'],
        ], [
            'advisor_id.exists' => 'Select a faculty advisor.',
            'mentor_id.exists' => 'Select an industry mentor from the placement company.',
        ]);
    }
}
