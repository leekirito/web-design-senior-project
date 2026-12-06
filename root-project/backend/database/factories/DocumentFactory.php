<?php

namespace Database\Factories;

use App\Models\Document;
use App\Models\Placement;
use Illuminate\Database\Eloquent\Factories\Factory;
use Illuminate\Support\Str;

/** @extends Factory<Document> */
class DocumentFactory extends Factory
{
    public function definition(): array
    {
        return [
            'placement_id' => Placement::factory(),
            'uploader_id' => fn (array $attributes): int => Placement::findOrFail($attributes['placement_id'])->student_id,
            'type' => 'weekly_report',
            'storage_id' => (string) Str::uuid(),
            'original_name' => 'weekly-report.pdf',
            'mime' => 'application/pdf',
            'size' => 0,
            'sha256' => hash('sha256', ''),
        ];
    }
}
