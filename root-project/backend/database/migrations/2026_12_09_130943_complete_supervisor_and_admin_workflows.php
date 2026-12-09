<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('time_logs', function (Blueprint $table): void {
            $table->dateTime('clock_in')->nullable()->change();
            $table->dateTime('clock_out_deadline')->nullable()->change();
            $table->boolean('is_manual')->default(false);
        });
        Schema::table('documents', function (Blueprint $table): void {
            $table->date('report_week')->nullable();
            $table->index(['placement_id', 'type', 'report_week']);
        });
        Schema::create('audit_logs', function (Blueprint $table): void {
            $table->id();
            $table->foreignId('actor_id')->constrained('users')->restrictOnDelete();
            $table->string('action', 50);
            $table->string('entity', 50);
            $table->unsignedBigInteger('entity_id');
            $table->json('changes');
            $table->timestamp('created_at');
            $table->index(['entity', 'entity_id']);
        });
        Schema::create('milestones', function (Blueprint $table): void {
            $table->id();
            $table->string('program', 100);
            $table->string('title');
            $table->date('due_date');
            $table->timestamps();
            $table->index(['program', 'due_date']);
        });
        Schema::create('milestone_rubrics', function (Blueprint $table): void {
            $table->id();
            $table->foreignId('milestone_id')->constrained()->restrictOnDelete();
            $table->foreignId('advisor_id')->constrained('users')->restrictOnDelete();
            $table->text('criteria');
            $table->unsignedSmallInteger('max_score');
            $table->timestamps();
            $table->unique(['milestone_id', 'advisor_id']);
        });
        Schema::create('milestone_submissions', function (Blueprint $table): void {
            $table->id();
            $table->foreignId('milestone_id')->constrained()->restrictOnDelete();
            $table->foreignId('milestone_rubric_id')->constrained()->restrictOnDelete();
            $table->foreignId('placement_id')->constrained()->restrictOnDelete();
            $table->foreignId('document_id')->unique()->constrained()->restrictOnDelete();
            $table->unsignedSmallInteger('score')->nullable();
            $table->text('feedback')->nullable();
            $table->foreignId('graded_by')->nullable()->constrained('users')->restrictOnDelete();
            $table->dateTime('graded_at')->nullable();
            $table->dateTime('posted_at')->nullable();
            $table->timestamps();
            $table->unique(['milestone_id', 'placement_id']);
        });
        Schema::create('student_groups', function (Blueprint $table): void {
            $table->id();
            $table->foreignId('owner_id')->constrained('users')->restrictOnDelete();
            $table->string('name', 100);
            $table->timestamps();
            $table->unique(['owner_id', 'name']);
        });
        Schema::create('placement_student_group', function (Blueprint $table): void {
            $table->foreignId('placement_id')->constrained()->cascadeOnDelete();
            $table->foreignId('student_group_id')->constrained()->cascadeOnDelete();
            $table->primary(['placement_id', 'student_group_id']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('placement_student_group');
        Schema::dropIfExists('student_groups');
        Schema::dropIfExists('milestone_submissions');
        Schema::dropIfExists('milestone_rubrics');
        Schema::dropIfExists('milestones');
        Schema::dropIfExists('audit_logs');
        Schema::table('documents', function (Blueprint $table): void {
            $table->dropIndex(['placement_id', 'type', 'report_week']);
            $table->dropColumn('report_week');
        });
        Schema::table('time_logs', function (Blueprint $table): void {
            $table->dropColumn('is_manual');
        });
    }
};
