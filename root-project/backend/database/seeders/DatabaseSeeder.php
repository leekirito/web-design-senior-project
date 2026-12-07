<?php

namespace Database\Seeders;

use Illuminate\Database\Console\Seeds\WithoutModelEvents;
use Illuminate\Database\Seeder;

class DatabaseSeeder extends Seeder
{
    use WithoutModelEvents;

    /**
     * Seed the application's database.
     */
    public function run(): void
    {
        $this->call([
            CompanySeeder::class,
            UserSeeder::class,
            PlacementSeeder::class,
            TimeLogSeeder::class,
            DailyLogSeeder::class,
            DocumentSeeder::class,
        ]);

        $this->command?->table(
            ['Account', 'Email', 'Password'],
            [
                ['OJT administrator', 'admin@ojt.test', UserSeeder::PASSWORD],
                ['Faculty advisor', 'advisor@ojt.test', UserSeeder::PASSWORD],
                ['Industry mentor (Acme)', 'mentor@ojt.test', UserSeeder::PASSWORD],
                ['Industry mentor (Brightwave)', 'mentor2@ojt.test', UserSeeder::PASSWORD],
                ['Student (Acme)', 'student@ojt.test', UserSeeder::PASSWORD],
                ['Student (Brightwave)', 'student2@ojt.test', UserSeeder::PASSWORD],
                ['Unassigned applicant', 'unassigned@ojt.test', UserSeeder::PASSWORD],
            ],
        );
    }
}
