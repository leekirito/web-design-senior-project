<?php

use App\Http\Controllers\Api\AttendanceController;
use App\Http\Controllers\Api\AuthController;
use App\Http\Controllers\Api\DailyLogController;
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
    Route::post('/attendance/{timeLog}/clock-out', [AttendanceController::class, 'clockOut'])->whereNumber('timeLog');
    Route::put('/attendance/{timeLog}/daily-log', [DailyLogController::class, 'update'])->whereNumber('timeLog');
    Route::get('/documents', [DocumentController::class, 'index']);
    Route::post('/documents', [DocumentController::class, 'store']);
    Route::get('/documents/{document}/download', [DocumentController::class, 'download'])->whereNumber('document');

    Route::prefix('admin')->middleware('can:manage-ojt')->group(function () {
        Route::get('/setup', [OjtAdminController::class, 'index']);
        Route::post('/companies', [OjtAdminController::class, 'storeCompany']);
        Route::patch('/companies/{company}', [OjtAdminController::class, 'updateCompany']);
        Route::post('/supervisors', [OjtAdminController::class, 'storeSupervisor']);
        Route::post('/placements', [OjtAdminController::class, 'storePlacement']);
        Route::patch('/placements/{placement}', [OjtAdminController::class, 'updatePlacement']);
    });
});
