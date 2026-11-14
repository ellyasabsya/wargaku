<?php

use Illuminate\Support\Facades\Route;
use App\Http\Controllers\Api\AuthController;
use App\Http\Controllers\Api\HouseholdController;
use App\Http\Controllers\Api\DashboardController;
use App\Http\Controllers\Api\OcrController;
use App\Http\Controllers\Api\LetterController;
use App\Http\Controllers\Api\DueController;
use App\Http\Controllers\Api\ProfileController;
use App\Http\Middleware\ResolveTenant;

Route::post('/login', [AuthController::class, 'login']);

Route::middleware(['auth:sanctum', ResolveTenant::class])->group(function () {
    Route::get('/me', [AuthController::class, 'me']);
    Route::post('/logout', [AuthController::class, 'logout']);
    
    // Profil
    Route::get('/profile', [ProfileController::class, 'show']);
    Route::put('/profile', [ProfileController::class, 'update']);
    Route::put('/profile/password', [ProfileController::class, 'updatePassword']);

    Route::get('/dashboard', [DashboardController::class, 'summary'])->middleware(\App\Http\Middleware\EnsureFeature::class.':dashboard');
    Route::apiResource('households', HouseholdController::class)->middleware(\App\Http\Middleware\EnsureFeature::class.':warga');
    Route::post('/ocr/scan', [OcrController::class, 'scan'])->middleware(\App\Http\Middleware\EnsureFeature::class.':ocr_kk');
    Route::apiResource('letters', LetterController::class)->middleware(\App\Http\Middleware\EnsureFeature::class.':surat');
    Route::put('/letters/{letter}/status', [LetterController::class, 'updateStatus'])->middleware(\App\Http\Middleware\EnsureFeature::class.':surat');
    Route::get('/letters/{letter}/pdf', [LetterController::class, 'downloadPdf'])->middleware(\App\Http\Middleware\EnsureFeature::class.':surat,surat_pdf');
    
    Route::apiResource('dues', DueController::class)->middleware(\App\Http\Middleware\EnsureFeature::class.':keuangan');
    Route::put('/dues/{bill}/pay', [DueController::class, 'pay'])->middleware(\App\Http\Middleware\EnsureFeature::class.':keuangan');
});

Route::get('/plans', [\App\Http\Controllers\Api\PlanController::class, 'index']);
Route::post('/registrations', [\App\Http\Controllers\Api\RegistrationController::class, 'store'])
    ->middleware('throttle:5,1');

Route::prefix('admin')
    ->middleware(['auth:sanctum', \App\Http\Middleware\EnsureSuperAdmin::class])
    ->group(function () {
        Route::apiResource('plans', \App\Http\Controllers\Api\Admin\PlanController::class);
        Route::get('registrations', [\App\Http\Controllers\Api\Admin\RegistrationController::class, 'index']);
        Route::post('registrations/{registration}/approve', [\App\Http\Controllers\Api\Admin\RegistrationController::class, 'approve']);
        Route::post('registrations/{registration}/reject', [\App\Http\Controllers\Api\Admin\RegistrationController::class, 'reject']);
    });

Route::prefix('admin')
    ->middleware(['auth:sanctum', \App\Http\Middleware\EnsureSuperAdmin::class])
    ->group(function () {
        Route::get('features', [\App\Http\Controllers\Api\Admin\FeatureController::class, 'index']);
    });
