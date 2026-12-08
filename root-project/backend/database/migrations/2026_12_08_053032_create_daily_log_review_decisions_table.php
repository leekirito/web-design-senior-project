<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('daily_log_review_decisions', function (Blueprint $table): void {
            $table->id();
            $table->foreignId('time_log_id')->constrained()->restrictOnDelete();
            $table->foreignId('placement_id')->constrained()->restrictOnDelete();
            $table->string('step', 20);
            $table->string('action', 20);
            $table->text('comment')->nullable();
            $table->unsignedSmallInteger('approved_minutes')->nullable();
            $table->unsignedSmallInteger('rendered_minutes_snapshot')->nullable();
            $table->foreignId('reviewer_id')->constrained('users')->restrictOnDelete();
            $table->timestamps();

            $table->index(['time_log_id', 'created_at']);
            $table->index(['placement_id', 'step', 'created_at']);
            $table->index(['reviewer_id', 'created_at']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('daily_log_review_decisions');
    }
};
