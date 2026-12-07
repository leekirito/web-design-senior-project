<?php

namespace Database\Seeders;

use App\Models\Document;
use App\Models\Placement;
use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\Storage;

class DocumentSeeder extends Seeder
{
    /**
     * Seed one weekly report and one milestone PDF for each demo student.
     */
    public function run(): void
    {
        $placements = Placement::query()
            ->with('student:id,email')
            ->whereHas('student', fn ($query) => $query->whereIn('email', ['student@ojt.test', 'student2@ojt.test']))
            ->get();

        $documents = [
            [
                'student' => 'student@ojt.test',
                'type' => 'weekly_report',
                'original_name' => 'weekly-report-week-1.pdf',
                'storage_id' => '11111111-1111-4111-8111-111111111111',
                'title' => 'Week 1 OJT Weekly Report',
            ],
            [
                'student' => 'student@ojt.test',
                'type' => 'milestone',
                'original_name' => 'milestone-1-onboarding.pdf',
                'storage_id' => '22222222-2222-4222-8222-222222222222',
                'title' => 'Milestone 1 - Onboarding Complete',
            ],
            [
                'student' => 'student2@ojt.test',
                'type' => 'weekly_report',
                'original_name' => 'weekly-report-week-1.pdf',
                'storage_id' => '33333333-3333-4333-8333-333333333333',
                'title' => 'Week 1 OJT Weekly Report',
            ],
            [
                'student' => 'student2@ojt.test',
                'type' => 'milestone',
                'original_name' => 'milestone-1-onboarding.pdf',
                'storage_id' => '44444444-4444-4444-8444-444444444444',
                'title' => 'Milestone 1 - Onboarding Complete',
            ],
        ];

        $disk = Storage::disk('ojt_documents');

        foreach ($documents as $document) {
            $placement = $placements->first(
                fn (Placement $candidate): bool => $candidate->student->email === $document['student'],
            );

            if ($placement === null) {
                continue;
            }

            $contents = $this->pdf($document['title']);
            $disk->put($document['storage_id'].'.pdf', $contents);

            Document::updateOrCreate(
                ['storage_id' => $document['storage_id']],
                [
                    'placement_id' => $placement->id,
                    'uploader_id' => $placement->student_id,
                    'type' => $document['type'],
                    'original_name' => $document['original_name'],
                    'mime' => 'application/pdf',
                    'size' => strlen($contents),
                    'sha256' => hash('sha256', $contents),
                ],
            );
        }
    }

    /**
     * Build a small, structurally valid PDF so downloads open in a viewer.
     */
    private function pdf(string $title): string
    {
        $text = str_replace(['\\', '(', ')'], ['\\\\', '\\(', '\\)'], $title);
        $stream = "BT /F1 16 Tf 72 720 Td ({$text}) Tj ET";

        $objects = [
            '<< /Type /Catalog /Pages 2 0 R >>',
            '<< /Type /Pages /Kids [3 0 R] /Count 1 >>',
            '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Contents 4 0 R /Resources << /Font << /F1 5 0 R >> >> >>',
            '<< /Length '.strlen($stream)." >>\nstream\n{$stream}\nendstream",
            '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>',
        ];

        $pdf = "%PDF-1.4\n";
        $offsets = [];

        foreach ($objects as $index => $body) {
            $offsets[] = strlen($pdf);
            $pdf .= ($index + 1)." 0 obj\n{$body}\nendobj\n";
        }

        $xrefOffset = strlen($pdf);
        $pdf .= "xref\n0 ".(count($objects) + 1)."\n0000000000 65535 f \n";

        foreach ($offsets as $offset) {
            $pdf .= sprintf("%010d 00000 n \n", $offset);
        }

        $pdf .= 'trailer'."\n<< /Size ".(count($objects) + 1)." /Root 1 0 R >>\nstartxref\n{$xrefOffset}\n%%EOF\n";

        return $pdf;
    }
}
