<?php

namespace Tests\Feature;

use App\Models\Company;
use App\Models\DailyLog;
use App\Models\Document;
use App\Models\Placement;
use App\Models\TimeLog;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Storage;
use Tests\TestCase;

class DatabaseSeederTest extends TestCase
{
    use RefreshDatabase;

    public function test_it_seeds_an_account_for_every_role_with_wired_demo_data(): void
    {
        Storage::fake('ojt_documents');

        $this->seed();

        $admin = User::where('email', 'admin@ojt.test')->firstOrFail();
        $advisor = User::where('email', 'advisor@ojt.test')->firstOrFail();
        $mentor = User::where('email', 'mentor@ojt.test')->firstOrFail();
        $mentorTwo = User::where('email', 'mentor2@ojt.test')->firstOrFail();
        $students = User::whereIn('email', ['student@ojt.test', 'student2@ojt.test'])->get();

        $this->assertSame('admin', $admin->role);
        $this->assertSame('supervisor', $advisor->role);
        $this->assertSame('advisor', $advisor->supervisor_type);
        $this->assertSame('mentor', $mentor->supervisor_type);
        $this->assertNotNull($mentor->company_id);
        $this->assertNotSame($mentor->company_id, $mentorTwo->company_id);
        $this->assertSame(2, $students->where('role', 'student')->count());
        $this->assertDatabaseHas('users', ['email' => 'unassigned@ojt.test', 'role' => 'unassigned']);

        $this->assertSame(2, Company::count());

        $placements = Placement::with('student')->get();
        $this->assertCount(2, $placements);

        foreach ($placements as $placement) {
            $this->assertSame('08:00', $placement->shift_start);
            $this->assertSame(486, $placement->required_hours);

            $logs = TimeLog::where('placement_id', $placement->id)->get();
            $this->assertCount(7, $logs);
            $this->assertSame(5, $logs->where('status', TimeLog::CLOCKED_OUT)->count());
            $this->assertSame(1, $logs->where('status', TimeLog::MISSED_CLOCK_OUT)->count());
            $this->assertSame(1, $logs->where('status', TimeLog::CLOCKED_IN)->count());
            $this->assertSame(6, $logs->filter(fn (TimeLog $log): bool => $log->dailyLog()->exists())->count());
            $this->assertSame(1, $logs->filter(fn (TimeLog $log): bool => $log->mentor_reviewed_at !== null)->count());

            foreach (Document::where('placement_id', $placement->id)->get() as $document) {
                Storage::disk('ojt_documents')->assertExists($document->storagePath());
            }
        }

        $this->assertSame(4, Document::count());
    }

    public function test_it_can_be_seeded_more_than_once_without_duplicating_records(): void
    {
        Storage::fake('ojt_documents');

        $this->seed();
        $this->seed();

        $this->assertSame(7, User::count());
        $this->assertSame(2, Company::count());
        $this->assertSame(2, Placement::count());
        $this->assertSame(14, TimeLog::count());
        $this->assertSame(12, DailyLog::count());
        $this->assertSame(4, Document::count());
    }
}
