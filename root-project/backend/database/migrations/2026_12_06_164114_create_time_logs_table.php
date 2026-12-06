<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('time_logs', function (Blueprint $table): void {
            $table->id();
            $table->foreignId('placement_id')->constrained()->restrictOnDelete();
            $table->foreignId('student_id')->constrained('users')->restrictOnDelete();
            $table->date('log_date');
            $table->dateTime('clock_in');
            $table->dateTime('clock_out_deadline');
            $table->dateTime('clock_out')->nullable();
            $table->unsignedSmallInteger('minutes')->nullable();
            $table->string('status', 24)->default('clocked_in');
            $table->timestamps();

            $table->unique(['student_id', 'log_date']);
            $table->index(['student_id', 'status', 'log_date']);
            $table->index(['status', 'clock_out_deadline']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('time_logs');
    }
};
