<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\HasMany;

#[Fillable(['program', 'title', 'due_date'])]
class Milestone extends Model
{
    use HasFactory;

    public function rubrics(): HasMany
    {
        return $this->hasMany(MilestoneRubric::class);
    }

    public function submissions(): HasMany
    {
        return $this->hasMany(MilestoneSubmission::class);
    }
}
