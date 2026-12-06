<?php

namespace Tests\Feature;

use App\Models\Placement;
use App\Models\TimeLog;
use Carbon\CarbonImmutable;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class AttendanceApiTest extends TestCase
{
    use RefreshDatabase;

    public function test_clock_actions_use_server_time_and_allow_one_record_per_local_date(): void
    {
        $placement = $this->placedStudent();
        Sanctum::actingAs($placement->student);
        $this->travelTo(CarbonImmutable::parse('2026-06-01 09:03:41', 'Asia/Manila'));

        $id = $this->postJson('/api/attendance/clock-in', [
            'clock_in' => '2000-01-01 09:00:00', 'log_date' => '2000-01-01', 'student_id' => 999,
        ])->assertCreated()
            ->assertJsonPath('date', '2026-06-01')
            ->assertJsonPath('clock_in', '2026-06-01T01:03:41+00:00')
            ->assertJsonPath('clock_out_deadline', '2026-06-01T13:00:00+00:00')
            ->json('id');
        $this->postJson('/api/attendance/clock-in')->assertConflict();
        $this->getJson('/api/attendance')->assertOk()->assertJsonPath('record.status', 'clocked_in');

        $this->travelTo(CarbonImmutable::parse('2026-06-01 17:18:53', 'Asia/Manila'));
        $path = "/api/attendance/{$id}/clock-out";
        $this->postJson($path, ['clock_out' => '2026-06-02 18:00:00', 'minutes' => 51])
            ->assertOk()->assertJsonPath('clock_out', '2026-06-01T09:18:53+00:00')
            ->assertJsonPath('minutes', 495)->assertJsonPath('status', 'clocked_out');

        $this->travel(5)->minutes();
        $this->postJson($path)->assertOk()->assertJsonPath('clock_out', '2026-06-01T09:18:53+00:00');
        $this->postJson('/api/attendance/clock-in')->assertConflict();
        $this->assertDatabaseCount('time_logs', 1);
        $this->assertDatabaseHas('time_logs', [
            'id' => $id, 'placement_id' => $placement->id, 'student_id' => $placement->student_id,
            'log_date' => '2026-06-01', 'clock_out' => '2026-06-01 09:18:53', 'minutes' => 495,
        ]);
    }

    public function test_overnight_clock_out_includes_the_exact_cutoff_and_keeps_the_clock_in_date(): void
    {
        $placement = $this->placedStudent(['shift_start' => '21:00', 'shift_end' => '06:00', 'end_date' => '2026-06-01']);
        Sanctum::actingAs($placement->student);
        $this->travelTo(CarbonImmutable::parse('2026-06-01 21:00', 'Asia/Manila'));

        $id = $this->postJson('/api/attendance/clock-in')->assertCreated()
            ->assertJsonPath('clock_out_deadline', '2026-06-02T01:00:00+00:00')->json('id');

        $placement->update(['shift_start' => '08:00', 'shift_end' => '10:00']);
        $this->travelTo(CarbonImmutable::parse('2026-06-02 09:00', 'Asia/Manila'));
        $this->postJson('/api/attendance/clock-in')->assertConflict()
            ->assertJsonPath('message', 'Clock out of your open attendance record first.');
        $this->postJson("/api/attendance/{$id}/clock-out")
            ->assertOk()->assertJsonPath('date', '2026-06-01')
            ->assertJsonPath('clock_out', '2026-06-02T01:00:00+00:00');
    }

    public function test_clock_in_after_midnight_during_an_overnight_shift_uses_that_shifts_cutoff(): void
    {
        $placement = $this->placedStudent(['shift_start' => '21:00', 'shift_end' => '06:00']);
        Sanctum::actingAs($placement->student);
        $this->travelTo(CarbonImmutable::parse('2026-06-02 01:30', 'Asia/Manila'));

        $this->postJson('/api/attendance/clock-in')->assertCreated()
            ->assertJsonPath('date', '2026-06-02')
            ->assertJsonPath('clock_in', '2026-06-01T17:30:00+00:00')
            ->assertJsonPath('clock_out_deadline', '2026-06-02T01:00:00+00:00');
    }

    public function test_expired_clock_out_is_flagged_and_does_not_block_a_new_day(): void
    {
        $placement = $this->placedStudent();
        Sanctum::actingAs($placement->student);
        $this->travelTo(CarbonImmutable::parse('2026-06-01 09:00', 'Asia/Manila'));
        $id = $this->postJson('/api/attendance/clock-in')->assertCreated()->json('id');

        $this->travelTo(CarbonImmutable::parse('2026-06-01 21:00:01', 'Asia/Manila'));
        $this->getJson('/api/attendance')->assertOk()->assertJsonPath('record.status', 'missed_clock_out');
        $this->postJson("/api/attendance/{$id}/clock-out")->assertConflict();
        $this->assertDatabaseHas('time_logs', ['id' => $id, 'status' => 'missed_clock_out', 'clock_out' => null, 'minutes' => null]);

        $this->travelTo(CarbonImmutable::parse('2026-06-02 09:00', 'Asia/Manila'));
        $this->postJson('/api/attendance/clock-in')->assertCreated()->assertJsonPath('date', '2026-06-02');
    }

    public function test_scheduled_command_flags_only_expired_open_records(): void
    {
        $earlier = TimeLog::factory()->create(['clock_out_deadline' => '2026-06-01 12:59:59']);
        $current = TimeLog::factory()->create();
        $this->travelTo(CarbonImmutable::parse('2026-06-01 13:00:00', 'UTC'));

        $this->artisan('ojt:mark-missed-clock-outs')->assertSuccessful();

        $this->assertDatabaseHas('time_logs', ['id' => $earlier->id, 'status' => 'missed_clock_out']);
        $this->assertDatabaseHas('time_logs', ['id' => $current->id, 'status' => 'clocked_in']);
    }

    public function test_attendance_is_private_and_clock_in_requires_a_current_placement_and_shift(): void
    {
        $this->getJson('/api/attendance')->assertUnauthorized();
        $placement = $this->placedStudent();
        $log = TimeLog::factory()->create(['placement_id' => $placement->id, 'student_id' => $placement->student_id]);
        $other = $this->placedStudent(['shift_start' => null, 'shift_end' => null]);

        Sanctum::actingAs($placement->mentor);
        $this->postJson('/api/attendance/clock-in')->assertForbidden();

        Sanctum::actingAs($other->student);
        $this->travelTo(CarbonImmutable::parse('2026-06-01 09:00', 'Asia/Manila'));
        $this->getJson('/api/attendance')->assertOk()->assertJsonPath('record', null);
        $this->postJson("/api/attendance/{$log->id}/clock-out")->assertNotFound();
        $this->postJson('/api/attendance/clock-in')->assertConflict()
            ->assertJsonPath('message', 'Ask your industry mentor to set your shift before you clock in.');

        $other->update(['start_date' => '2026-06-03', 'shift_start' => '09:00', 'shift_end' => '18:00']);
        $this->postJson('/api/attendance/clock-in')->assertConflict()
            ->assertJsonPath('message', 'Clock-in is available during your placement dates.');
        $this->assertDatabaseCount('time_logs', 1);
    }

    private function placedStudent(array $attributes = []): Placement
    {
        return Placement::factory()->create([
            'shift_start' => '09:00', 'shift_end' => '18:00',
            ...$attributes,
        ]);
    }
}
