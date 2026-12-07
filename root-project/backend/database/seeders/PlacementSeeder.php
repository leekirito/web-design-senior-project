<?php

namespace Database\Seeders;

use App\Models\Company;
use App\Models\Placement;
use App\Models\User;
use Carbon\CarbonImmutable;
use Illuminate\Database\Seeder;

class PlacementSeeder extends Seeder
{
    /**
     * Seed one placement for each demo student, wired to its advisor, mentor and company.
     */
    public function run(): void
    {
        $users = User::query()->whereIn('email', [
            'student@ojt.test',
            'student2@ojt.test',
            'advisor@ojt.test',
            'mentor@ojt.test',
            'mentor2@ojt.test',
        ])->get()->keyBy('email');

        $companies = Company::query()->pluck('id', 'name');

        $today = CarbonImmutable::now(Placement::SHIFT_TIMEZONE)->startOfDay();

        $placements = [
            [
                'student' => 'student@ojt.test',
                'student_no' => 'OJT-2026-0001',
                'company' => 'Acme Software Solutions',
                'advisor' => 'advisor@ojt.test',
                'mentor' => 'mentor@ojt.test',
            ],
            [
                'student' => 'student2@ojt.test',
                'student_no' => 'OJT-2026-0002',
                'company' => 'Brightwave Digital',
                'advisor' => 'advisor@ojt.test',
                'mentor' => 'mentor2@ojt.test',
            ],
        ];

        foreach ($placements as $placement) {
            Placement::updateOrCreate(
                ['student_id' => $users[$placement['student']]->id],
                [
                    'advisor_id' => $users[$placement['advisor']]->id,
                    'mentor_id' => $users[$placement['mentor']]->id,
                    'company_id' => $companies[$placement['company']],
                    'student_no' => $placement['student_no'],
                    'program' => 'BS Information Technology',
                    'start_date' => $today->subDays(30)->toDateString(),
                    'end_date' => $today->addDays(90)->toDateString(),
                    'required_hours' => 486,
                    'shift_start' => '08:00',
                    'shift_end' => '17:00',
                ],
            );
        }
    }
}
