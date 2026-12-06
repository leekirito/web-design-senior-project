<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Attributes\Hidden;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

#[Fillable(['placement_id', 'uploader_id', 'type', 'storage_id', 'original_name', 'mime', 'size', 'sha256'])]
#[Hidden(['storage_id', 'sha256'])]
class Document extends Model
{
    use HasFactory;

    public function placement(): BelongsTo
    {
        return $this->belongsTo(Placement::class);
    }

    public function storagePath(): string
    {
        return $this->storage_id.'.pdf';
    }
}
