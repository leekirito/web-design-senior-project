<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('time_logs', function (Blueprint $table): void {
            $table->string('mentor_review_status', 20)->nullable()->after('status');
            $table->foreignId('mentor_reviewed_by')->nullable()->after('mentor_reviewed_at')->constrained('users')->nullOnDelete();
            $table->unsignedSmallInteger('mentor_approved_minutes')->nullable()->after('mentor_reviewed_by');
            $table->text('mentor_review_comment')->nullable()->after('mentor_approved_minutes');
            $table->string('advisor_review_status', 20)->nullable()->after('mentor_review_comment');
            $table->foreignId('advisor_reviewed_by')->nullable()->after('advisor_review_status')->constrained('users')->nullOnDelete();
            $table->dateTime('advisor_reviewed_at')->nullable()->after('advisor_reviewed_by');
            $table->unsignedSmallInteger('advisor_approved_minutes')->nullable()->after('advisor_reviewed_at');
            $table->text('advisor_review_comment')->nullable()->after('advisor_approved_minutes');

            $table->index('mentor_review_status');
            $table->index('advisor_review_status');
        });
    }

    public function down(): void
    {
        Schema::table('time_logs', function (Blueprint $table): void {
            $table->dropIndex(['mentor_review_status']);
            $table->dropIndex(['advisor_review_status']);
            $table->dropConstrainedForeignId('mentor_reviewed_by');
            $table->dropConstrainedForeignId('advisor_reviewed_by');
            $table->dropColumn([
                'mentor_review_status',
                'mentor_approved_minutes',
                'mentor_review_comment',
                'advisor_review_status',
                'advisor_reviewed_at',
                'advisor_approved_minutes',
                'advisor_review_comment',
            ]);
        });
    }
};
