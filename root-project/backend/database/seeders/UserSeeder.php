<?php

namespace Database\Seeders;

use App\Models\Company;
use App\Models\User;
use Illuminate\Database\Seeder;

class UserSeeder extends Seeder
{
    /**
     * Shared password for every demo account.
     */
    public const PASSWORD = 'password';

    /**
     * Seed one account for every role used by the OJT workflow.
     */
    public function run(): void
    {
        $companies = Company::query()->pluck('id', 'name');

        $accounts = [
            [
                'name' => 'OJT Administrator',
                'email' => 'admin@ojt.test',
                'role' => 'admin',
            ],
            [
                'name' => 'Ada Reyes',
                'email' => 'advisor@ojt.test',
                'role' => 'supervisor',
                'supervisor_type' => 'advisor',
            ],
            [
                'name' => 'Mia Santos',
                'email' => 'mentor@ojt.test',
                'role' => 'supervisor',
                'supervisor_type' => 'mentor',
                'company' => 'Acme Software Solutions',
            ],
            [
                'name' => 'Ben Cruz',
                'email' => 'mentor2@ojt.test',
                'role' => 'supervisor',
                'supervisor_type' => 'mentor',
                'company' => 'Brightwave Digital',
            ],
            [
                'name' => 'Sam Dela Cruz',
                'email' => 'student@ojt.test',
                'role' => 'student',
            ],
            [
                'name' => 'Riley Navarro',
                'email' => 'student2@ojt.test',
                'role' => 'student',
            ],
            [
                'name' => 'Pending Applicant',
                'email' => 'unassigned@ojt.test',
                'role' => 'unassigned',
            ],
        ];

        foreach ($accounts as $account) {
            $user = User::firstOrNew(['email' => $account['email']]);
            $user->name = $account['name'];
            $user->role = $account['role'];
            $user->supervisor_type = $account['supervisor_type'] ?? null;
            $user->company_id = isset($account['company'])
                ? $companies[$account['company']]
                : null;
            $user->password = self::PASSWORD;
            $user->email_verified_at = now();
            $user->save();
        }
    }
}
