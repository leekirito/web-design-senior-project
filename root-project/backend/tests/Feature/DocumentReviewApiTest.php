<?php

namespace Tests\Feature;

use App\Models\Placement;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class DocumentReviewApiTest extends TestCase
{
    use RefreshDatabase;

    public function test_supervisor_can_review_visible_document_and_student_sees_status(): void
    {
        Storage::fake('ojt_documents');
        $placement = Placement::factory()->create();

        Sanctum::actingAs($placement->student);
        $upload = $this->post('/api/documents', [
            'type' => 'weekly_report',
            'file' => UploadedFile::fake()->createWithContent('report.pdf', $this->pdfDocument('weekly report content')),
        ])->assertCreated();
        $documentId = $upload->json('id');

        Sanctum::actingAs($placement->mentor);
        $this->patchJson("/api/documents/{$documentId}/review", ['review_status' => 'rejected'])
            ->assertStatus(422)->assertJsonValidationErrors('review_comment');

        $this->patchJson("/api/documents/{$documentId}/review", [
            'review_status' => 'approved',
            'review_comment' => 'Looks good.',
        ])->assertOk()
            ->assertJsonPath('document.review_status', 'approved')
            ->assertJsonPath('document.review_comment', 'Looks good.')
            ->assertJsonPath('document.reviewer.name', $placement->mentor->name);

        Sanctum::actingAs($placement->student);
        $this->getJson('/api/documents')->assertOk()
            ->assertJsonPath('documents.0.review_status', 'approved')
            ->assertJsonPath('documents.0.review_comment', 'Looks good.');
    }

    public function test_student_cannot_review_document(): void
    {
        Storage::fake('ojt_documents');
        $placement = Placement::factory()->create();
        Sanctum::actingAs($placement->student);
        $documentId = $this->post('/api/documents', [
            'type' => 'weekly_report',
            'file' => UploadedFile::fake()->createWithContent('report.pdf', $this->pdfDocument('weekly report content')),
        ])->assertCreated()->json('id');

        $this->patchJson("/api/documents/{$documentId}/review", ['review_status' => 'approved'])->assertForbidden();
    }

    private function pdfDocument(string $content): string
    {
        $objects = [
            1 => "<< /Type /Catalog /Pages 2 0 R >>\n",
            2 => "<< /Type /Pages /Kids [3 0 R] /Count 1 >>\n",
            3 => "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 300 144] /Contents 4 0 R /Resources << /Font << /F1 5 0 R >> >> >>\n",
            4 => "<< /Length ".strlen($content)." >>\nstream\n{$content}\nendstream\n",
            5 => "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>\n",
        ];

        $pdf = "%PDF-1.4\n%\xE2\xE3\xCF\xD3\n";
        $offsets = [0];
        foreach ($objects as $number => $object) {
            $offsets[$number] = strlen($pdf);
            $pdf .= $number." 0 obj\n".$object."endobj\n";
        }

        $xrefOffset = strlen($pdf);
        $pdf .= "xref\n0 6\n0000000000 65535 f \n";
        for ($number = 1; $number <= 5; $number++) {
            $pdf .= sprintf("%010d 00000 n \n", $offsets[$number]);
        }

        return $pdf."trailer\n<< /Size 6 /Root 1 0 R >>\nstartxref\n{$xrefOffset}\n%%EOF\n";
    }
}
