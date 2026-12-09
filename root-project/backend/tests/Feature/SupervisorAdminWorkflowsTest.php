<?php

namespace Tests\Feature;

use App\Models\DailyLog;
use App\Models\Milestone;
use App\Models\Placement;
use App\Models\TimeLog;
use App\Models\User;
use Carbon\CarbonImmutable;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class SupervisorAdminWorkflowsTest extends TestCase
{
    use RefreshDatabase;

    public function test_pending_and_review_use_the_snapshotted_program_break(): void
    {
        config(['ojt.unpaid_break_minutes_by_program' => ['BSIT' => 90]]);
        $placement = Placement::factory()->create(['program' => 'BSIT', 'shift_start' => '09:00', 'shift_end' => '18:00']);
        Sanctum::actingAs($placement->student);
        $this->travelTo(CarbonImmutable::parse('2026-06-08 09:00', 'Asia/Manila'));
        $id = $this->postJson('/api/attendance/clock-in')->assertCreated()->json('id');
        $this->travel(9)->hours();
        $this->postJson("/api/attendance/{$id}/clock-out")->assertOk()->assertJsonPath('minutes', 540);
        $this->putJson("/api/attendance/{$id}/daily-log", ['tasks_done' => 'Verified stock', 'learnings' => 'Tracked inventory'])
            ->assertCreated();
        config(['ojt.unpaid_break_minutes_by_program' => ['BSIT' => 0]]);
        $this->getJson('/api/attendance')->assertOk()->assertJsonPath('hours_summary.pending_approval_minutes', 450);

        Sanctum::actingAs($placement->mentor);
        $this->postJson("/api/time-logs/{$id}/mentor-review", ['action' => 'approved', 'approved_minutes' => 451])
            ->assertUnprocessable();
        $this->postJson("/api/time-logs/{$id}/mentor-review", ['action' => 'approved'])
            ->assertOk()->assertJsonPath('item.review.mentor.approved_minutes', 450);
    }

    public function test_assigned_supervisor_can_find_missed_past_clock_outs(): void
    {
        $placement = Placement::factory()->create();
        $other = Placement::factory()->create();
        TimeLog::factory()->for($placement)->for($placement->student, 'student')->create();
        $this->travelTo(CarbonImmutable::parse('2026-06-08 09:00', 'Asia/Manila'));
        $path = "/api/placements/{$placement->id}/manual-hours";

        Sanctum::actingAs($other->mentor);
        $this->getJson($path)->assertNotFound();
        Sanctum::actingAs($placement->advisor);
        $this->getJson($path)->assertOk()->assertJsonPath('entries.0.status', 'missed_clock_out')
            ->assertJsonPath('entries.0.credit_suggestion', null);
    }

    public function test_manual_hours_are_private_credited_immediately_and_audited(): void
    {
        $this->travelTo(CarbonImmutable::parse('2026-06-08 10:00', 'Asia/Manila'));
        $placement = Placement::factory()->create(['required_hours' => 400]);
        $other = Placement::factory()->create();
        $data = ['date' => '2026-06-02', 'minutes' => 420, 'reason' => 'Verified company attendance record.'];
        $path = "/api/placements/{$placement->id}/manual-hours";

        Sanctum::actingAs($other->mentor);
        $this->postJson($path, $data)->assertNotFound();
        Sanctum::actingAs($placement->student);
        $this->postJson($path, $data)->assertForbidden();
        Sanctum::actingAs($placement->mentor);
        $id = $this->postJson($path, $data)->assertOk()->json('id');
        $this->postJson($path, [...$data, 'minutes' => 360])->assertOk()->assertJsonPath('id', $id);
        $this->postJson($path, [...$data, 'date' => '2026-06-08'])->assertUnprocessable();
        $this->assertDatabaseCount('time_logs', 1);
        $this->assertDatabaseCount('audit_logs', 2);
        $this->assertDatabaseHas('time_logs', ['id' => $id, 'is_manual' => true, 'clock_in' => null, 'minutes' => 360]);

        Sanctum::actingAs($placement->student);
        $this->getJson('/api/attendance')->assertOk()
            ->assertJsonPath('hours_summary.approved_minutes', 360)
            ->assertJsonPath('hours_summary.pending_approval_minutes', 0);
        $this->getJson('/api/daily-logs?status=approved')->assertOk()->assertJsonPath('items.0.is_manual', true);
    }

    public function test_weekly_review_respects_mentor_credit_and_late_rejections_can_be_resubmitted(): void
    {
        $placement = Placement::factory()->create(['required_hours' => 100]);
        $data = ['placement_id' => $placement->id, 'student_id' => $placement->student_id, 'clock_out' => '2026-06-01 09:00:00',
            'minutes' => 480, 'status' => TimeLog::CLOCKED_OUT];
        $first = TimeLog::factory()->create($data);
        $second = TimeLog::factory()->create([...$data, 'log_date' => '2026-06-02']);
        foreach ([$first, $second] as $log) {
            DailyLog::factory()->create(['time_log_id' => $log->id]);
        }
        $this->travelTo(CarbonImmutable::parse('2026-06-08 10:00', 'Asia/Manila'));
        $week = ['placement_id' => $placement->id, 'week' => '2026-06-03', 'action' => 'approved'];
        Sanctum::actingAs($placement->mentor);
        $this->postJson('/api/reviews/daily-logs/bulk', [...$week, 'step' => 'mentor', 'approved_minutes' => 300])
            ->assertOk()->assertJsonCount(2, 'updated');
        Sanctum::actingAs($placement->advisor);
        $this->postJson("/api/time-logs/{$first->id}/advisor-review", ['action' => 'approved', 'approved_minutes' => 301])
            ->assertUnprocessable();
        $this->postJson("/api/time-logs/{$second->id}/advisor-review", ['action' => 'rejected', 'comment' => 'Add the project name.'])
            ->assertOk();
        $this->postJson('/api/reviews/daily-logs/bulk', [...$week, 'step' => 'advisor'])
            ->assertOk()->assertJsonPath('updated.0', $first->id)->assertJsonCount(1, 'updated');

        Sanctum::actingAs($placement->student);
        $this->getJson('/api/attendance')->assertOk()
            ->assertJsonPath('hours_summary.approved_minutes', 300)->assertJsonPath('hours_summary.pending_approval_minutes', 0);
        $this->putJson("/api/attendance/{$second->id}/daily-log", ['tasks_done' => 'Updated report', 'learnings' => 'Tracked hours.'])
            ->assertOk()->assertJsonPath('review.status', 'pending_mentor');
        $this->getJson('/api/daily-logs?status=pending')->assertOk()->assertJsonPath('items.0.id', $second->id);
    }

    public function test_group_changes_require_a_current_preview_and_log_each_student(): void
    {
        $first = Placement::factory()->create();
        $second = Placement::factory()->create(['advisor_id' => $first->advisor_id]);
        $unassigned = Placement::factory()->create();
        Sanctum::actingAs($first->advisor);
        $this->postJson('/api/student-groups', ['name' => 'Outside group', 'placement_ids' => [$unassigned->id]])->assertUnprocessable();
        $group = $this->postJson('/api/student-groups', ['name' => 'Practicum', 'placement_ids' => [$first->id, $second->id]])
            ->assertCreated()->json('id');
        $path = "/api/student-groups/{$group}/bulk";
        $this->postJson($path, ['setting' => 'shift', 'shift_start' => '08:00', 'shift_end' => '17:00'])->assertForbidden();
        $data = ['setting' => 'required_hours', 'required_hours' => 486];
        $preview = $this->postJson($path, $data)->assertOk()->assertJsonCount(2, 'students')->json('preview_token');
        $second->update(['required_hours' => 200]);
        $this->postJson($path, [...$data, 'preview_token' => $preview])->assertConflict();
        $preview = $this->postJson($path, $data)->assertOk()->json('preview_token');
        $this->postJson($path, [...$data, 'preview_token' => $preview])->assertOk()->assertJsonPath('updated', 2);
        $this->assertDatabaseHas('placements', ['id' => $first->id, 'required_hours' => 486]);
        $this->assertDatabaseHas('placements', ['id' => $second->id, 'required_hours' => 486]);
        $this->assertDatabaseCount('audit_logs', 2);
        Sanctum::actingAs($unassigned->advisor);
        $this->postJson($path, $data)->assertNotFound();
    }

    public function test_risk_table_filters_scoped_results_and_honors_report_weeks(): void
    {
        $this->travelTo(CarbonImmutable::parse('2026-06-09 09:00', 'Asia/Manila'));
        $placement = Placement::factory()->create(['start_date' => '2026-06-01', 'end_date' => '2026-06-30', 'required_hours' => 100]);
        Placement::factory()->create();
        Sanctum::actingAs($placement->advisor);
        $this->getJson('/api/supervisor/risk?risk=critical')->assertOk()->assertJsonPath('total', 1)
            ->assertJsonPath('items.0.id', $placement->id)->assertJsonPath('items.0.overdue', 1);
        Sanctum::actingAs($placement->student);
        $this->getJson('/api/supervisor/risk')->assertForbidden();

        Storage::fake('ojt_documents');
        $this->post('/api/documents', ['file' => $this->pdf(), 'type' => 'weekly_report', 'report_week' => '2026-06-04'], ['Accept' => 'application/json'])
            ->assertCreated()->assertJsonPath('report_week', '2026-06-01');
        Sanctum::actingAs($placement->advisor);
        $this->getJson('/api/supervisor/risk')->assertOk()->assertJsonPath('items.0.overdue', 0);
    }

    public function test_milestones_have_program_scope_advisor_rubrics_and_private_draft_grades(): void
    {
        Storage::fake('ojt_documents');
        $this->travelTo(CarbonImmutable::parse('2026-06-09 09:00', 'Asia/Manila'));
        $placement = Placement::factory()->create(['program' => 'BSIT']);
        $admin = User::factory()->create(['role' => 'admin']);

        Sanctum::actingAs($admin);
        $id = $this->postJson('/api/admin/milestones', ['program' => 'BSIT', 'title' => 'Onboarding', 'due_date' => '2026-06-19'])
            ->assertCreated()->json('id');
        Milestone::factory()->create(['program' => 'Other program']);
        Sanctum::actingAs($placement->mentor);
        $this->putJson("/api/milestones/{$id}/rubric", ['criteria' => 'Quality', 'max_score' => 50])->assertForbidden();

        Sanctum::actingAs($placement->student);
        $this->getJson('/api/milestones')->assertOk()->assertJsonCount(1, 'items')->assertJsonPath('items.0.can_submit', false);
        $this->post('/api/documents', ['file' => $this->pdf(), 'type' => 'milestone', 'milestone_id' => $id], ['Accept' => 'application/json'])
            ->assertConflict();

        Sanctum::actingAs($placement->advisor);
        $this->putJson("/api/milestones/{$id}/rubric", ['criteria' => 'Quality and reflection', 'max_score' => 50])->assertOk();
        Sanctum::actingAs($placement->student);
        $this->post('/api/documents', ['file' => $this->pdf(), 'type' => 'milestone', 'milestone_id' => $id], ['Accept' => 'application/json'])->assertCreated();
        $submission = $this->getJson('/api/milestones')->assertOk()->json('items.0.submissions.0.id');
        $path = "/api/milestone-submissions/{$submission}/grade";

        Sanctum::actingAs($placement->mentor);
        $this->putJson($path, ['score' => 49, 'post' => true])->assertForbidden();
        Sanctum::actingAs($placement->advisor);
        $this->putJson("/api/milestones/{$id}/rubric", ['criteria' => 'Changed', 'max_score' => 50])->assertConflict();
        $this->putJson($path, ['score' => 51, 'post' => false])->assertUnprocessable();
        $this->putJson($path, ['score' => 49, 'feedback' => 'Clear reflection', 'post' => false])->assertOk();
        Sanctum::actingAs($placement->student);
        $this->getJson('/api/milestones')->assertOk()->assertJsonPath('items.0.submissions.0.score', null)
            ->assertJsonPath('items.0.submissions.0.feedback', null);

        Sanctum::actingAs($placement->advisor);
        $this->putJson($path, ['score' => 49, 'feedback' => 'Clear reflection', 'post' => true])->assertOk();
        Sanctum::actingAs($placement->student);
        $this->getJson('/api/milestones')->assertOk()->assertJsonPath('items.0.submissions.0.score', 49);
        $this->getJson('/api/admin/hours-and-grades.csv')->assertForbidden();

        Sanctum::actingAs($admin);
        $csv = $this->get('/api/admin/hours-and-grades.csv?program=BSIT')->assertOk()->assertDownload('ojt-hours-and-grades.csv')->streamedContent();
        $this->assertStringContainsString('Onboarding,49,50', $csv);
        $empty = $this->get('/api/admin/hours-and-grades.csv?program=Other')->assertOk()->streamedContent();
        $this->assertStringNotContainsString('Onboarding', $empty);
    }

    private function pdf(): UploadedFile
    {
        $pdf = "%PDF-1.4\n";
        $offsets = [];
        foreach (['<< /Type /Catalog /Pages 2 0 R >>', '<< /Type /Pages /Kids [] /Count 0 >>'] as $index => $object) {
            $offsets[] = strlen($pdf);
            $pdf .= ($index + 1)." 0 obj\n{$object}\nendobj\n";
        }
        $xref = strlen($pdf);
        $pdf .= "xref\n0 3\n0000000000 65535 f \n";
        foreach ($offsets as $offset) {
            $pdf .= sprintf("%010d 00000 n \n", $offset);
        }

        return UploadedFile::fake()->createWithContent('report.pdf', $pdf."trailer\n<< /Size 3 /Root 1 0 R >>\nstartxref\n{$xref}\n%%EOF\n");
    }
}
