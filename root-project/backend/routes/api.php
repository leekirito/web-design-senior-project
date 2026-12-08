<?php

use App\Http\Controllers\Api\AttendanceController;
use App\Http\Controllers\Api\AuthController;
use App\Http\Controllers\Api\DailyLogController;
use App\Http\Controllers\Api\DailyLogReviewController;
use App\Http\Controllers\Api\DocumentController;
use App\Http\Controllers\Api\HealthController;
use App\Http\Controllers\Api\OjtAdminController;
use App\Http\Controllers\Api\PlacementController;
use Illuminate\Support\Facades\Route;

Route::get('/health', HealthController::class);

Route::post('/register', [AuthController::class, 'register'])->middleware('throttle:10,1');
Route::post('/login', [AuthController::class, 'login'])->middleware('throttle:10,1');

Route::middleware('auth:sanctum')->group(function () {
    Route::get('/user', [AuthController::class, 'user']);
    Route::post('/logout', [AuthController::class, 'logout']);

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
    });
});
