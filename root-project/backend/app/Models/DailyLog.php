<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;

#[Fillable(['time_log_id', 'tasks_done', 'learnings'])]
class DailyLog extends Model
{
    use HasFactory;
}
