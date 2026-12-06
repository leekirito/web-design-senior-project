<?php

namespace Tests\Feature;

use App\Models\Company;
use App\Models\Document;
use App\Models\Placement;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\Testing\File;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class OjtApiTest extends TestCase
{
    use RefreshDatabase;

    /** @var list<File> */
    private array $uploadFixtures = [];

    public function test_public_registration_cannot_grant_a_privileged_role(): void
    {
        $this->postJson('/api/register', [
            ...$this->account('visitor@example.test'),
            'password_confirmation' => 'password123',
            'role' => 'admin',
            'supervisor_type' => 'mentor',
        ])->assertCreated()->assertJsonPath('user.role', 'unassigned');

        Sanctum::actingAs(User::where('email', 'visitor@example.test')->firstOrFail());
        $this->postJson('/api/admin/companies', ['name' => 'Unauthorized'])->assertForbidden();
    }

    public function test_admin_can_provision_company_supervisors_and_a_student_with_one_placement(): void
    {
        Sanctum::actingAs(User::factory()->create(['role' => 'admin']));

        $companyId = $this->postJson('/api/admin/companies', ['name' => 'Sample company'])
            ->assertCreated()->json('id');
        $this->patchJson("/api/admin/companies/{$companyId}", ['name' => 'Updated company'])
            ->assertOk()->assertJsonPath('name', 'Updated company');

        $advisorId = $this->postJson('/api/admin/supervisors', [
            ...$this->account('advisor@example.test'), 'supervisor_type' => 'advisor',
        ])->assertCreated()->assertJsonPath('role', 'supervisor')->json('id');
        $mentorId = $this->postJson('/api/admin/supervisors', [
            ...$this->account('mentor@example.test'), 'supervisor_type' => 'mentor', 'company_id' => $companyId,
        ])->assertCreated()->assertJsonPath('supervisor_type', 'mentor')->json('id');
        $existingStudent = User::factory()->create();

        $payload = [
            'user_id' => $existingStudent->id, 'student_no' => 'IT-01', 'program' => 'BSIT',
            'company_id' => $companyId, 'advisor_id' => $advisorId, 'mentor_id' => $mentorId,
            'start_date' => '2026-01-01', 'end_date' => '2026-06-01',
        ];
        $this->postJson('/api/admin/placements', [...$payload, 'advisor_id' => $mentorId])
            ->assertUnprocessable()->assertJsonValidationErrors('advisor_id');
        $this->postJson('/api/admin/placements', [...$payload, 'company_id' => Company::factory()->create()->id])
            ->assertUnprocessable()->assertJsonValidationErrors('mentor_id');
        $this->assertDatabaseHas('users', ['id' => $existingStudent->id, 'role' => 'unassigned']);

        $id = $this->postJson('/api/admin/placements', $payload)->assertCreated()
            ->assertJsonPath('student.id', $existingStudent->id)->json('id');
        $this->assertDatabaseHas('users', ['id' => $existingStudent->id, 'role' => 'student']);
        $this->assertDatabaseHas('placements', ['id' => $id, 'advisor_id' => $advisorId, 'mentor_id' => $mentorId]);

        $newMentor = User::factory()->create(['role' => 'supervisor', 'supervisor_type' => 'mentor', 'company_id' => $companyId]);
        Placement::findOrFail($id)->update(['shift_start' => '09:00', 'shift_end' => '18:00']);
        $this->patchJson("/api/admin/placements/{$id}", [...$payload, 'mentor_id' => $newMentor->id])
            ->assertOk()->assertJsonPath('mentor.id', $newMentor->id)->assertJsonPath('shift_start', null);
        $this->postJson('/api/admin/placements', [...$payload, 'student_no' => 'IT-02'])
            ->assertUnprocessable()->assertJsonValidationErrors('user_id');
    }

    public function test_only_assigned_supervisors_can_edit_hours_and_only_the_assigned_mentor_can_edit_the_shift(): void
    {
        $placement = Placement::factory()->create();
        $unrelated = Placement::factory()->create();
        $path = "/api/placements/{$placement->id}";

        $this->patchJson($path.'/shift', [])->assertUnauthorized();

        Sanctum::actingAs($placement->advisor);
        $this->getJson('/api/placements')->assertOk()->assertJsonCount(1)->assertJsonPath('0.id', $placement->id);
        $this->patchJson($path.'/required-hours', ['required_hours' => 300, 'mentor_id' => $unrelated->mentor_id])
            ->assertOk()->assertJsonPath('required_hours', 300);
        $this->patchJson($path.'/shift', ['shift_start' => '09:00', 'shift_end' => '18:00'])->assertForbidden();
        $this->patchJson('/api/admin/placements/'.$placement->id, [])->assertForbidden();

        Sanctum::actingAs($unrelated->mentor);
        $this->patchJson($path.'/required-hours', ['required_hours' => 1])->assertNotFound();
        $this->patchJson($path.'/shift', ['shift_start' => '09:00', 'shift_end' => '18:00'])->assertNotFound();

        Sanctum::actingAs($placement->mentor);
        $this->patchJson($path.'/required-hours', ['required_hours' => 0])
            ->assertUnprocessable()->assertJsonValidationErrors('required_hours');
        $this->patchJson($path.'/required-hours', ['required_hours' => 486])->assertOk();
        $this->patchJson($path.'/shift', ['shift_start' => '21:00', 'shift_end' => '21:00'])
            ->assertUnprocessable()->assertJsonValidationErrors('shift_end');
        $this->patchJson($path.'/shift', ['shift_start' => '21:00', 'shift_end' => '06:00'])
            ->assertOk()
            ->assertJsonPath('clock_out_cutoff.time', '09:00')
            ->assertJsonPath('clock_out_cutoff.days_after_shift_start', 1);

        Sanctum::actingAs($placement->student);
        $this->patchJson($path.'/required-hours', ['required_hours' => 10])->assertForbidden();
        $this->getJson('/api/placements')->assertOk()->assertJsonCount(1)->assertJsonPath('0.required_hours', 486);
        $this->assertDatabaseHas('placements', [
            'id' => $placement->id, 'mentor_id' => $placement->mentor_id,
            'required_hours' => 486, 'shift_start' => '21:00', 'shift_end' => '06:00',
        ]);
    }

    public function test_private_pdf_is_downloadable_only_by_owner_current_reviewers_and_admin(): void
    {
        $disk = Storage::fake('ojt_documents');
        $placement = Placement::factory()->create();
        $other = Placement::factory()->create();
        $contents = $this->pdf();

        Sanctum::actingAs($placement->student);
        $id = $this->post('/api/documents', ['type' => 'weekly_report', 'file' => $this->upload('weekly.pdf', $contents)],
            ['Accept' => 'application/json'])
            ->assertCreated()->assertJsonMissingPath('storage_id')->assertJsonMissingPath('sha256')->json('id');

        $document = Document::findOrFail($id);
        $this->assertTrue(Str::isUuid($document->storage_id));
        $this->assertSame(hash('sha256', $contents), $document->sha256);
        $this->assertSame($placement->student_id, $document->uploader_id);
        $this->assertSame(strlen($contents), $document->size);
        $disk->assertExists($document->storagePath());

        $path = "/api/documents/{$id}/download";
        $admin = User::factory()->create(['role' => 'admin']);
        foreach ([$placement->student, $placement->advisor, $placement->mentor, $admin] as $reader) {
            Sanctum::actingAs($reader);
            $this->getJson('/api/documents')->assertOk()->assertJsonPath('documents.0.id', $id);
            $this->get($path)->assertOk()->assertDownload('weekly.pdf')->assertHeader('X-Content-Type-Options', 'nosniff');
        }
        foreach ([$other->student, $other->advisor, $other->mentor] as $reader) {
            Sanctum::actingAs($reader);
            $this->getJson('/api/documents')->assertOk()->assertJsonCount(0, 'documents');
            $this->getJson($path)->assertNotFound();
        }

        $formerAdvisor = $placement->advisor;
        $placement->update(['advisor_id' => $other->advisor_id]);
        Sanctum::actingAs($formerAdvisor);
        $this->getJson($path)->assertNotFound();
    }

    public function test_upload_rejects_incorrect_type_extension_truncation_and_oversize(): void
    {
        $disk = Storage::fake('ojt_documents');
        $placement = Placement::factory()->create();
        Sanctum::actingAs($placement->student);

        $files = [
            $this->upload('report.pdf', 'plain text'),
            $this->upload('report.txt', $this->pdf()),
            $this->upload('report.pdf', "%PDF-1.7\ntruncated"),
            $this->upload('report.pdf', $this->pdf().str_repeat(' ', 6 * 1024 * 1024)),
        ];

        foreach ($files as $file) {
            $this->post('/api/documents', ['type' => 'milestone', 'file' => $file], ['Accept' => 'application/json'])
                ->assertUnprocessable()->assertJsonValidationErrors('file');
        }

        $this->assertDatabaseCount('documents', 0);
        $this->assertSame([], $disk->allFiles());
    }

    private function account(string $email): array
    {
        return ['name' => 'Sample User', 'email' => $email, 'password' => 'password123'];
    }

    private function upload(string $name, string $contents): UploadedFile
    {
        $fake = UploadedFile::fake()->createWithContent($name, $contents);
        $this->uploadFixtures[] = $fake;

        return new UploadedFile($fake->getPathname(), $name, 'application/pdf', null, true);
    }

    private function pdf(): string
    {
        $pdf = "%PDF-1.4\n";
        $offsets = [];
        $objects = [
            '<< /Type /Catalog /Pages 2 0 R >>',
            '<< /Type /Pages /Kids [3 0 R] /Count 1 >>',
            '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 200 200] >>',
        ];
        foreach ($objects as $index => $object) {
            $offsets[] = strlen($pdf);
            $pdf .= ($index + 1)." 0 obj\n{$object}\nendobj\n";
        }
        $xref = strlen($pdf);
        $pdf .= "xref\n0 4\n0000000000 65535 f \n";
        foreach ($offsets as $offset) {
            $pdf .= sprintf("%010d 00000 n \n", $offset);
        }

        return $pdf."trailer\n<< /Size 4 /Root 1 0 R >>\nstartxref\n{$xref}\n%%EOF\n";
    }
}
