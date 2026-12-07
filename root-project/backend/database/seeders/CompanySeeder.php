<?php

namespace Database\Seeders;

use App\Models\Company;
use Illuminate\Database\Seeder;

class CompanySeeder extends Seeder
{
    /**
     * Seed the partner companies used by the demo placements.
     */
    public function run(): void
    {
        $companies = [
            [
                'name' => 'Acme Software Solutions',
                'address' => '12F One Ayala Tower, Makati City',
                'contact' => 'partnerships@acme-software.test',
            ],
            [
                'name' => 'Brightwave Digital',
                'address' => '8th Floor IT Park Tower, Cebu City',
                'contact' => 'internships@brightwave.test',
            ],
        ];

        foreach ($companies as $company) {
            Company::updateOrCreate(['name' => $company['name']], $company);
        }
    }
}
