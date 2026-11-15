<?php

use App\Http\Controllers\Api\Kas\ArrearsController;
use App\Http\Controllers\Api\Kas\BillController;
use App\Http\Controllers\Api\Kas\CollectionController;
use App\Http\Controllers\Api\Kas\FundController;
use App\Http\Controllers\Api\Kas\PaymentController;
use App\Http\Middleware\EnsureFeature;
use App\Http\Middleware\EnsureSubscriptionActive;
use App\Http\Middleware\ResolveTenant;
use Illuminate\Support\Facades\Route;
use Spatie\Permission\Middleware\RoleMiddleware;

// Kas Warga. super_admin tidak punya tenant sehingga ditolak oleh pembatasan role.
Route::prefix('kas')
    ->middleware(['auth:sanctum', ResolveTenant::class, EnsureSubscriptionActive::class, EnsureFeature::class . ':keuangan'])
    ->group(function () {
        // Pengurus dan petugas kas
        Route::middleware(RoleMiddleware::using('pengurus|petugas_kas'))->group(function () {
            Route::get('funds', [FundController::class, 'index']);
            Route::get('collection', [CollectionController::class, 'index']);
            Route::post('bills/{bill}/pay', [CollectionController::class, 'pay'])->whereNumber('bill');
            Route::post('visits', [CollectionController::class, 'visit']);
            Route::get('payments', [PaymentController::class, 'index']);
            Route::get('arrears', [ArrearsController::class, 'index']);
            Route::get('arrears/{household}', [ArrearsController::class, 'show'])->whereNumber('household');
        });

        // Pengurus saja
        Route::middleware(RoleMiddleware::using('pengurus'))->group(function () {
            Route::post('funds', [FundController::class, 'store']);
            Route::put('funds/{fund}', [FundController::class, 'update'])->whereNumber('fund');
            Route::post('periods/{period}/generate', [BillController::class, 'generate']);
            Route::post('payments/{payment}/void', [PaymentController::class, 'void'])->whereNumber('payment');
        });
    });
