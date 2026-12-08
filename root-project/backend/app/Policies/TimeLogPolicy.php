<?php

namespace App\Policies;

use App\Models\TimeLog;
use App\Models\User;

class TimeLogPolicy
{
    public function reviewAsMentor(User $user, TimeLog $timeLog): bool
    {
        $timeLog->loadMissing('placement');
        return $user->isSupervisor('mentor') && $timeLog->placement?->mentor_id === $user->id;
    }

    public function reviewAsAdvisor(User $user, TimeLog $timeLog): bool
    {
        $timeLog->loadMissing('placement');
        return $user->isSupervisor('advisor') && $timeLog->placement?->advisor_id === $user->id;
    }
}
