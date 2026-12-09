<?php

namespace Tests\Feature;

use App\Models\Placement;
use App\Models\TimeLog;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class DailyLogHistoryApiTest extends TestCase
{
    use RefreshDatabase;

    public function test_student_can_view_own_log_history_with_status_filter(): void
    {
        $placement = Placement::factory()->create();
        $student = $placement->student;

        $approved = TimeLog::factory()->for($placement)->for($student, 'student')->clockedOut()->create([
            'log_date' => '2026-12-01',
            'minutes' => 480,
            'mentor_review_status' => TimeLog::REVIEW_APPROVED,
            'mentor_reviewed_by' => $placement->mentor->id,
            'mentor_approved_minutes' => 480,
            'advisor_review_status' => TimeLog::REVIEW_APPROVED,
            'advisor_reviewed_by' => $placement->advisor->id,
            'advisor_approved_minutes' => 480,
        ]);
        $approved->dailyLog()->create(['tasks_done' => 'A', 'learnings' => 'B']);

        $returned = TimeLog::factory()->for($placement)->for($student, 'student')->clockedOut()->create([
            'log_date' => '2026-12-02',
            'minutes' => 300,
            'mentor_review_status' => TimeLog::REVIEW_REJECTED,
            'mentor_reviewed_by' => $placement->mentor->id,
            'mentor_review_comment' => 'Please clarify.',
        ]);
        $returned->dailyLog()->create(['tasks_done' => 'C', 'learnings' => 'D']);

        Sanctum::actingAs($student);
        $this->getJson('/api/daily-logs?status=all')
            ->assertOk()
            ->assertJsonCount(2, 'items')
            ->assertJsonPath('items.0.review.status', 'mentor_rejected')
            ->assertJsonPath('items.0.review.mentor.comment', 'Please clarify.');

        $this->getJson('/api/daily-logs?status=approved')
            ->assertOk()
            ->assertJsonCount(1, 'items')
            ->assertJsonPath('items.0.id', $approved->id)
            ->assertJsonPath('items.0.review.status', 'approved');
    }

    public function test_student_cannot_see_other_students_history(): void
    {
        $mine = Placement::factory()->create();
        $other = Placement::factory()->create();
        $log = TimeLog::factory()->for($other)->for($other->student, 'student')->clockedOut()->create([
            'log_date' => '2026-12-03', 'minutes' => 120,
        ]);
        $log->dailyLog()->create(['tasks_done' => 'X', 'learnings' => 'Y']);

        Sanctum::actingAs($mine->student);
        $this->getJson('/api/daily-logs?status=all')->assertOk()->assertJsonCount(0, 'items');
    }
}
