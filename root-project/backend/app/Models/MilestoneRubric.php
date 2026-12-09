<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;

#[Fillable(['milestone_id', 'advisor_id', 'criteria', 'max_score'])]
class MilestoneRubric extends Model
{
    use HasFactory;
}
