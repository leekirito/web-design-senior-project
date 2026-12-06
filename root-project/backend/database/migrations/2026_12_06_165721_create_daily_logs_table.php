<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('time_logs', function (Blueprint $table): void {
            $table->dateTime('mentor_reviewed_at')->nullable();
        });

        Schema::create('daily_logs', function (Blueprint $table): void {
            $table->id();
            $table->foreignId('time_log_id')->unique()->constrained()->restrictOnDelete();
            $table->text('tasks_done');
            $table->text('learnings');
            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('daily_logs');

        Schema::table('time_logs', function (Blueprint $table): void {
            $table->dropColumn('mentor_reviewed_at');
        });
    }
};
