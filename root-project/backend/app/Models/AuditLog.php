<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;

#[Fillable(['actor_id', 'action', 'entity', 'entity_id', 'changes', 'created_at'])]
class AuditLog extends Model
{
    use HasFactory;

    public $timestamps = false;

    protected function casts(): array
    {
        return ['changes' => 'array'];
    }

    public static function record(User $actor, string $action, Model $record, array $changes): void
    {
        self::create([
            'actor_id' => $actor->id, 'action' => $action, 'entity' => $record->getTable(),
            'entity_id' => $record->id, 'changes' => $changes, 'created_at' => now(),
        ]);
    }
}
