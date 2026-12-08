<?php

namespace App\Providers;

use App\Http\Resources\UserResource;
use App\Models\TimeLog;
use App\Models\User;
use App\Policies\TimeLogPolicy;
use Illuminate\Support\Facades\Gate;
use Illuminate\Support\ServiceProvider;

class AppServiceProvider extends ServiceProvider
{
    /**
     * Register any application services.
     */
    public function register(): void
    {
        //
    }

    /**
     * Bootstrap any application services.
     */
    public function boot(): void
    {
        UserResource::withoutWrapping();
        Gate::define('manage-ojt', fn (User $user): bool => $user->role === 'admin');
        Gate::policy(TimeLog::class, TimeLogPolicy::class);
    }
}
