<?php

namespace Tests\Feature;

use App\Models\DailyLog;
use App\Models\Placement;
use App\Models\TimeLog;
use Carbon\CarbonImmutable;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class DailyLogReviewApiTest extends TestCase
{
    use RefreshDatabase;

    public function test_mentor_then_advisor_reviews_log_and_rejection_returns_to_student(): void
    {
        $placement = Placement::factory()->create(['shift_start' => '08:00', 'shift_end' => '17:00']);
        $log = TimeLog::factory()->create([
            'placement_id' => $placement->id,
            'student_id' => $placement->student_id,
            'log_date' => '2026-06-01',
            'clock_in' => '2026-06-01 00:00:00',
            'clock_out_deadline' => '2026-06-01 09:00:00',
            'clock_out' => '2026-06-01 08:00:00',
            'minutes' => 480,
            'status' => TimeLog::CLOCKED_OUT,
        ]);
        $log->dailyLog()->create(['tasks_done' => 'Did work', 'learnings' => 'Learned']);

        Sanctum::actingAs($placement->mentor);
        $this->postJson("/api/time-logs/{$log->id}/mentor-review", ['action' => 'approved', 'approved_minutes' => 480, 'comment' => 'Looks good'])
            ->assertOk()->assertJsonPath('item.review.status', 'pending_advisor');

        Sanctum::actingAs($placement->advisor);
        $this->postJson("/api/time-logs/{$log->id}/advisor-review", ['action' => 'rejected', 'comment' => 'Please add details'])
            ->assertOk()->assertJsonPath('item.review.status', 'advisor_rejected');

        $this->assertDatabaseHas('daily_log_review_decisions', ['time_log_id' => $log->id, 'step' => 'mentor', 'action' => 'approved', 'reviewer_id' => $placement->mentor_id]);
        $this->assertDatabaseHas('daily_log_review_decisions', ['time_log_id' => $log->id, 'step' => 'advisor', 'action' => 'rejected', 'reviewer_id' => $placement->advisor_id]);

        $this->travelTo(CarbonImmutable::parse('2026-06-01 12:00', 'Asia/Manila'));
        Sanctum::actingAs($placement->student);
        $this->putJson("/api/attendance/{$log->id}/daily-log", ['tasks_done' => 'Did more work', 'learnings' => 'Learned more'])
            ->assertOk()->assertJsonPath('review.status', 'pending_mentor');

        $log->refresh();
        $this->assertNull($log->mentor_review_status);
        $this->assertNull($log->advisor_review_status);
    }

    public function test_advisor_cannot_review_before_mentor_and_rejection_requires_comment(): void
    {
        $placement = Placement::factory()->create();
        $log = TimeLog::factory()->create([
            'placement_id' => $placement->id,
            'student_id' => $placement->student_id,
            'clock_out' => '2026-06-01 08:00:00',
            'minutes' => 120,
            'status' => TimeLog::CLOCKED_OUT,
        ]);
        $log->dailyLog()->create(['tasks_done' => 'T', 'learnings' => 'L']);

        Sanctum::actingAs($placement->advisor);
        $this->postJson("/api/time-logs/{$log->id}/advisor-review", ['action' => 'approved'])->assertStatus(409);

        Sanctum::actingAs($placement->mentor);
        $this->postJson("/api/time-logs/{$log->id}/mentor-review", ['action' => 'rejected'])->assertStatus(422);
    }
}
