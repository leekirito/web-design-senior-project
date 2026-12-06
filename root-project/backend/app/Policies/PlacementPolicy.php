<?php

namespace App\Policies;

use App\Models\Placement;
use App\Models\User;

class PlacementPolicy
{
    public function updateRequiredHours(User $user, Placement $placement): bool
    {
        return ($user->isSupervisor('advisor') && $placement->advisor_id === $user->id)
            || ($user->isSupervisor('mentor') && $placement->mentor_id === $user->id);
    }

    public function updateShift(User $user, Placement $placement): bool
    {
        return $user->isSupervisor('mentor') && $placement->mentor_id === $user->id;
    }
}
