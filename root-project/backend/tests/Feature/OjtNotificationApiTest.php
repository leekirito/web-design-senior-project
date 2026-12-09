<?php

namespace Tests\Feature;

use App\Models\MilestoneSubmission;
use App\Models\Placement;
use App\Notifications\OjtNotice;
use Carbon\CarbonImmutable;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class OjtNotificationApiTest extends TestCase
{
    use RefreshDatabase;

    public function test_daily_log_alerts_follow_the_mentor_and_advisor_workflow(): void
    {
        $placement = Placement::factory()->create(['shift_start' => '09:00', 'shift_end' => '18:00']);
        $this->travelTo(CarbonImmutable::parse('2026-06-02 09:00', 'Asia/Manila'));
        Sanctum::actingAs($placement->student);
        $log = $this->postJson('/api/attendance/clock-in')->assertCreated()->json('id');
        $path = "/api/attendance/{$log}/daily-log";
        $data = ['tasks_done' => 'Checked inventory.', 'learnings' => 'Verified the stock totals.'];
        $this->putJson($path, $data)->assertCreated();
        $this->assertDatabaseCount('notifications', 0);

        $this->travel(8)->hours();
        $this->postJson("/api/attendance/{$log}/clock-out")->assertOk();
        $this->postJson("/api/attendance/{$log}/clock-out")->assertOk();
        $this->putJson($path, $data)->assertOk();
        $this->assertDatabaseCount('notifications', 1);

        Sanctum::actingAs($placement->mentor);
        $this->getJson('/api/notifications')->assertOk()->assertJsonPath('unread_count', 1)
            ->assertJsonPath('items.0.type', 'mentor_review_ready');
        $this->postJson("/api/time-logs/{$log}/mentor-review", ['action' => 'approved'])->assertOk();

        Sanctum::actingAs($placement->advisor);
        $this->getJson('/api/notifications')->assertOk()->assertJsonPath('items.0.type', 'advisor_review_ready');
        $this->postJson("/api/time-logs/{$log}/advisor-review", ['action' => 'rejected', 'comment' => 'Please add details.'])->assertOk();

        $this->travel(1)->days();
        Sanctum::actingAs($placement->student);
        $this->getJson('/api/notifications')->assertOk()->assertJsonPath('items.0.type', 'daily_log_rejected')
            ->assertJsonPath('items.0.data.section', 'history');
        $this->putJson($path, [...$data, 'tasks_done' => 'Checked inventory in the main warehouse.'])->assertOk();
        $this->assertSame(2, $placement->mentor->notifications()->where('type', 'mentor_review_ready')->count());
    }

    public function test_draft_grades_stay_private_and_identical_reposts_do_not_duplicate_alerts(): void
    {
        $submission = MilestoneSubmission::factory()->create();
        $placement = $submission->placement;
        Sanctum::actingAs($placement->advisor);
        $path = "/api/milestone-submissions/{$submission->id}/grade";
        $data = ['score' => 95, 'feedback' => 'Clear reflection.'];

        $this->putJson($path, [...$data, 'post' => false])->assertOk();
        $this->assertDatabaseCount('notifications', 0);
        $this->putJson($path, [...$data, 'post' => true])->assertOk();
        $this->putJson($path, [...$data, 'post' => true])->assertOk();
        $this->assertDatabaseCount('notifications', 1);

        Sanctum::actingAs($placement->student);
        $this->getJson('/api/notifications')->assertOk()->assertJsonPath('unread_count', 1)
            ->assertJsonPath('items.0.type', 'milestone_grade_posted')
            ->assertJsonPath('items.0.data.section', 'milestones');
    }

    public function test_only_the_recipient_can_read_a_notice(): void
    {
        $placement = Placement::factory()->create();
        $this->getJson('/api/notifications')->assertUnauthorized();
        $notice = new OjtNotice('daily_log_rejected', 'Daily log returned', 'Check your record.', 'history');
        $placement->student->notify($notice);
        $placement->student->notify(clone $notice);
        $placement->advisor->notify(new OjtNotice('advisor_review_ready', 'Log ready', 'Check the review queue.', 'reviews'));

        Sanctum::actingAs($placement->student);
        $id = $this->getJson('/api/notifications')->assertOk()->assertJsonCount(2, 'items')->json('items.0.id');
        Sanctum::actingAs($placement->advisor);
        $this->patchJson("/api/notifications/{$id}/read")->assertNotFound();
        $this->patchJson('/api/notifications/read-all')->assertOk()->assertJsonPath('unread_count', 0);

        Sanctum::actingAs($placement->student);
        $this->patchJson("/api/notifications/{$id}/read")->assertOk()->assertJsonPath('unread_count', 1);
        $this->patchJson("/api/notifications/{$id}/read")->assertOk()->assertJsonPath('unread_count', 1);
        $this->patchJson('/api/notifications/read-all')->assertOk()->assertJsonPath('unread_count', 0);
    }
}
