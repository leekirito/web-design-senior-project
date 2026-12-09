<?php

namespace Database\Factories;

use App\Models\AuditLog;
use App\Models\Placement;
use App\Models\User;
use Illuminate\Database\Eloquent\Factories\Factory;

/** @extends Factory<AuditLog> */
class AuditLogFactory extends Factory
{
    public function definition(): array
    {
        return [
            'actor_id' => User::factory()->state(['role' => 'supervisor', 'supervisor_type' => 'advisor']),
            'action' => 'group_settings', 'entity' => 'placements', 'entity_id' => Placement::factory(),
            'changes' => ['before' => ['required_hours' => null], 'after' => ['required_hours' => 480]],
            'created_at' => now(),
        ];
    }
}
