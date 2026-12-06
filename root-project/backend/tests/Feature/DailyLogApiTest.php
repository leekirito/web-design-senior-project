<?php

namespace Tests\Feature;

use App\Models\DailyLog;
use App\Models\Placement;
use App\Models\TimeLog;
use Carbon\CarbonImmutable;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class DailyLogApiTest extends TestCase
{
    use RefreshDatabase;

    public function test_student_creates_then_updates_one_daily_log_without_changing_attendance(): void
    {
        $placement = Placement::factory()->create();
        $attendance = TimeLog::factory()->create([
            'placement_id' => $placement->id,
            'student_id' => $placement->student_id,
            'minutes' => 420,
            'clock_out' => '2026-06-01 08:00:00',
            'status' => TimeLog::CLOCKED_OUT,
        ]);
        $this->travelTo(CarbonImmutable::parse('2026-06-01 17:00', 'Asia/Manila'));
        Sanctum::actingAs($placement->student);

        $this->getJson('/api/attendance')->assertOk()
            ->assertJsonPath('daily_log.time_log_id', $attendance->id)
            ->assertJsonPath('daily_log.entry', null)
            ->assertJsonPath('record.minutes', 420);

        $path = "/api/attendance/{$attendance->id}/daily-log";
        $id = $this->putJson($path, [
            'tasks_done' => ' Checked inventory. ', 'learnings' => 'Verified stock totals.',
            'minutes' => 900, 'mentor_reviewed_at' => '2026-06-01 08:00:00',
        ])->assertCreated()->assertJsonPath('tasks_done', 'Checked inventory.')->json('id');

        $this->putJson($path, ['tasks_done' => 'Updated inventory.', 'learnings' => 'Found a reconciliation error.'])
            ->assertOk()->assertJsonPath('id', $id);
        $this->getJson('/api/attendance')->assertOk()
            ->assertJsonPath('daily_log.entry.tasks_done', 'Updated inventory.')
            ->assertJsonPath('daily_log.locked', false);
        $this->assertDatabaseCount('daily_logs', 1);
        $this->assertDatabaseHas('time_logs', ['id' => $attendance->id, 'minutes' => 420, 'mentor_reviewed_at' => null]);
    }

    public function test_current_manila_date_is_enforced_after_midnight_for_an_open_overnight_shift(): void
    {
        $placement = Placement::factory()->create();
        $attendance = TimeLog::factory()->create(['placement_id' => $placement->id, 'student_id' => $placement->student_id]);
        Sanctum::actingAs($placement->student);
        $path = "/api/attendance/{$attendance->id}/daily-log";
        $data = ['tasks_done' => 'Checked inventory.', 'learnings' => 'Verified stock totals.'];

        $this->travelTo(CarbonImmutable::parse('2026-05-31 23:59:59', 'Asia/Manila'));
        $this->putJson($path, $data)->assertConflict();
        $this->assertDatabaseCount('daily_logs', 0);

        $this->travelTo(CarbonImmutable::parse('2026-06-01 23:59:59', 'Asia/Manila'));
        $attendance->update(['clock_in' => '2026-06-01 13:00:00', 'clock_out_deadline' => '2026-06-02 01:00:00']);
        $this->putJson($path, $data)->assertCreated();

        $this->travel(1)->seconds();
        $this->getJson('/api/attendance')->assertOk()
            ->assertJsonPath('record.status', 'clocked_in')->assertJsonPath('daily_log', null);
        $this->putJson($path, [...$data, 'tasks_done' => 'Changed after cutoff.'])->assertConflict();
        $this->assertDatabaseHas('daily_logs', ['time_log_id' => $attendance->id, 'tasks_done' => $data['tasks_done']]);
    }

    public function test_reviewed_daily_log_is_read_only_for_the_student(): void
    {
        $placement = Placement::factory()->create();
        $attendance = TimeLog::factory()->create(['placement_id' => $placement->id, 'student_id' => $placement->student_id]);
        $entry = DailyLog::factory()->create(['time_log_id' => $attendance->id]);
        $attendance->mentor_reviewed_at = '2026-06-01 10:00:00';
        $attendance->save();
        Sanctum::actingAs($placement->student);
        $this->travelTo(CarbonImmutable::parse('2026-06-01 18:30', 'Asia/Manila'));

        $this->getJson('/api/attendance')->assertOk()
            ->assertJsonPath('daily_log.locked', true)->assertJsonPath('daily_log.entry.id', $entry->id);
        $this->putJson("/api/attendance/{$attendance->id}/daily-log", [
            'tasks_done' => 'New tasks.', 'learnings' => 'New learning.',
        ])->assertConflict()->assertJsonPath('message', 'Your industry mentor has reviewed this log. It is locked.');
        $this->assertDatabaseHas('daily_logs', ['id' => $entry->id, 'tasks_done' => $entry->tasks_done]);
    }

    public function test_daily_log_writes_require_ownership_and_nonblank_fields(): void
    {
        $placement = Placement::factory()->create();
        $other = Placement::factory()->create();
        $attendance = TimeLog::factory()->create(['placement_id' => $placement->id, 'student_id' => $placement->student_id]);
        $this->travelTo(CarbonImmutable::parse('2026-06-01 10:00', 'Asia/Manila'));
        $path = "/api/attendance/{$attendance->id}/daily-log";
        $data = ['tasks_done' => 'Checked inventory.', 'learnings' => 'Verified stock totals.'];

        $this->putJson($path, $data)->assertUnauthorized();

        Sanctum::actingAs($placement->mentor);
        $this->putJson($path, $data)->assertForbidden();

        Sanctum::actingAs($other->student);
        $this->putJson($path, $data)->assertNotFound();
        $this->getJson('/api/attendance')->assertOk()->assertJsonPath('daily_log', null);

        Sanctum::actingAs($placement->student);
        $this->putJson($path, ['tasks_done' => '   ', 'learnings' => str_repeat('a', 5001)])
            ->assertUnprocessable()->assertJsonValidationErrors(['tasks_done', 'learnings']);
        $this->assertDatabaseCount('daily_logs', 0);
    }
}
