<?php

use App\Models\TimeLog;
use App\Models\User;
use Carbon\CarbonImmutable;
use Illuminate\Foundation\Inspiring;
use Illuminate\Support\Facades\Artisan;
use Illuminate\Support\Facades\Schedule;
use Illuminate\Support\Facades\Validator;

Artisan::command('inspire', function () {
    $this->comment(Inspiring::quote());
})->purpose('Display an inspiring quote');

Artisan::command('ojt:create-admin {email}', function (): int {
    if (! $this->input->isInteractive()) {
        $this->error('Run this command interactively to set the admin password.');

        return 1;
    }

    $validator = Validator::make([
        'email' => $this->argument('email'),
        'name' => $this->ask('Admin name'),
        'password' => $this->secret('Password'),
        'password_confirmation' => $this->secret('Confirm password'),
    ], [
        'email' => ['required', 'email', 'max:255', 'unique:users,email'],
        'name' => ['required', 'string', 'max:255'],
        'password' => ['required', 'string', 'min:8', 'confirmed'],
    ]);

    if ($validator->fails()) {
        $this->error($validator->errors()->first());

        return 1;
    }

    $user = new User($validator->validated());
    $user->role = 'admin';
    $user->save();
    $this->info('Admin account created.');

    return 0;
})->purpose('Create an OJT administrator account');

Artisan::command('ojt:mark-missed-clock-outs', function (): void {
    $count = TimeLog::query()->expired(CarbonImmutable::now('UTC')->startOfSecond())
        ->update(['status' => TimeLog::MISSED_CLOCK_OUT]);
    $this->info("Marked {$count} attendance records as missed clock-out.");
})->purpose('Flag attendance records past their clock-out deadline');

Schedule::command('ojt:mark-missed-clock-outs')->everyMinute();
