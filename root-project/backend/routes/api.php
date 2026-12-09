<?php

use App\Http\Controllers\Api\AttendanceController;
use App\Http\Controllers\Api\AuthController;
use App\Http\Controllers\Api\DailyLogController;
use App\Http\Controllers\Api\DailyLogReviewController;
use App\Http\Controllers\Api\DocumentController;
use App\Http\Controllers\Api\HealthController;
use App\Http\Controllers\Api\MilestoneController;
use App\Http\Controllers\Api\NotificationController;
use App\Http\Controllers\Api\OjtAdminController;
use App\Http\Controllers\Api\PlacementController;
use App\Http\Controllers\Api\StudentGroupController;
use App\Http\Controllers\Api\SupervisorRecordsController;
use Illuminate\Support\Facades\Route;

Route::get('/health', HealthController::class);

Route::post('/register', [AuthController::class, 'register'])->middleware('throttle:10,1');
Route::post('/login', [AuthController::class, 'login'])->middleware('throttle:10,1');

Route::middleware('auth:sanctum')->group(function () {
    Route::get('/user', [AuthController::class, 'user']);
    Route::post('/logout', [AuthController::class, 'logout']);
    Route::get('/notifications', [NotificationController::class, 'index']);
    Route::patch('/notifications/read-all', [NotificationController::class, 'readAll']);
    Route::patch('/notifications/{notification}/read', [NotificationController::class, 'read'])->whereUuid('notification');

    Route::get('/placements', [PlacementController::class, 'index']);
    Route::patch('/placements/{placement}/required-hours', [PlacementController::class, 'updateRequiredHours']);
    Route::patch('/placements/{placement}/shift', [PlacementController::class, 'updateShift']);
    Route::get('/attendance', [AttendanceController::class, 'index']);
    Route::post('/attendance/clock-in', [AttendanceController::class, 'clockIn']);
    Route::post('/attendance/{timeLog}/clock-out', [AttendanceController::class, 'clockOut']);
    Route::put('/attendance/{timeLog}/daily-log', [DailyLogController::class, 'update']);
    Route::get('/daily-logs', [DailyLogController::class, 'index']);

    Route::get('/reviews/daily-logs', [DailyLogReviewController::class, 'index']);
    Route::post('/reviews/daily-logs/bulk', [DailyLogReviewController::class, 'bulkReview']);
    Route::post('/time-logs/{timeLog}/mentor-review', [DailyLogReviewController::class, 'reviewAsMentor']);
    Route::post('/time-logs/{timeLog}/advisor-review', [DailyLogReviewController::class, 'reviewAsAdvisor']);
    Route::get('/supervisor/risk', [SupervisorRecordsController::class, 'risk']);
    Route::get('/placements/{placement}/manual-hours', [SupervisorRecordsController::class, 'pastHours'])->whereNumber('placement');
    Route::post('/placements/{placement}/manual-hours', [SupervisorRecordsController::class, 'manualHours'])->whereNumber('placement');
    Route::get('/student-groups', [StudentGroupController::class, 'index']);
    Route::post('/student-groups', [StudentGroupController::class, 'store']);
    Route::put('/student-groups/{group}', [StudentGroupController::class, 'update'])->whereNumber('group');
    Route::post('/student-groups/{group}/bulk', [StudentGroupController::class, 'bulk'])->whereNumber('group');
    Route::get('/milestones', [MilestoneController::class, 'index']);
    Route::put('/milestones/{milestone}/rubric', [MilestoneController::class, 'rubric'])->whereNumber('milestone');
    Route::put('/milestone-submissions/{submission}/grade', [MilestoneController::class, 'grade'])->whereNumber('submission');

    Route::get('/documents', [DocumentController::class, 'index']);
    Route::post('/documents', [DocumentController::class, 'store']);
    Route::patch('/documents/{document}/review', [DocumentController::class, 'review']);
    Route::get('/documents/{document}/download', [DocumentController::class, 'download']);

    Route::middleware('can:manage-ojt')->prefix('admin')->group(function (): void {
        Route::get('/setup', [OjtAdminController::class, 'index']);
        Route::post('/companies', [OjtAdminController::class, 'storeCompany']);
        Route::patch('/companies/{company}', [OjtAdminController::class, 'updateCompany']);
        Route::post('/supervisors', [OjtAdminController::class, 'storeSupervisor']);
        Route::patch('/supervisors/{supervisor}', [OjtAdminController::class, 'updateSupervisor']);
        Route::post('/placements', [OjtAdminController::class, 'storePlacement']);
        Route::patch('/placements/{placement}', [OjtAdminController::class, 'updatePlacement']);
        Route::post('/milestones', [MilestoneController::class, 'store']);
        Route::put('/milestones/{milestone}', [MilestoneController::class, 'update'])->whereNumber('milestone');
        Route::get('/hours-and-grades.csv', [SupervisorRecordsController::class, 'export']);
    });
});
