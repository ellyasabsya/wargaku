<?php

use App\Http\Controllers\Api\Kas\ArrearsController;
use App\Http\Controllers\Api\Kas\BillController;
use App\Http\Controllers\Api\Kas\CollectionController;
use App\Http\Controllers\Api\Kas\CollectorController;
use App\Http\Controllers\Api\Kas\DashboardController;
use App\Http\Controllers\Api\Kas\ExpenseController;
use App\Http\Controllers\Api\Kas\FundController;
use App\Http\Controllers\Api\Kas\HandoverController;
use App\Http\Controllers\Api\Kas\PaymentController;
use App\Http\Controllers\Api\Kas\ReportController;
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

            Route::get('handovers/summary', [HandoverController::class, 'summary']);
            Route::get('handovers', [HandoverController::class, 'index']);
            Route::post('handovers', [HandoverController::class, 'store']);
        });

        // Pengurus saja
        Route::middleware(RoleMiddleware::using('pengurus'))->group(function () {
            Route::post('funds', [FundController::class, 'store']);
            Route::put('funds/{fund}', [FundController::class, 'update'])->whereNumber('fund');
            Route::post('periods/{period}/generate', [BillController::class, 'generate']);
            Route::post('payments/{payment}/void', [PaymentController::class, 'void'])->whereNumber('payment');

            Route::post('handovers/{handover}/verify', [HandoverController::class, 'verify'])->whereNumber('handover');
            Route::post('handovers/{handover}/reject', [HandoverController::class, 'reject'])->whereNumber('handover');

            Route::get('expenses', [ExpenseController::class, 'index']);
            Route::post('expenses', [ExpenseController::class, 'store']);
            Route::get('expenses/{expense}/proof', [ExpenseController::class, 'proof'])->whereNumber('expense');
            Route::post('expenses/{expense}/void', [ExpenseController::class, 'void'])->whereNumber('expense');

            Route::get('collectors', [CollectorController::class, 'index']);
            Route::post('collectors', [CollectorController::class, 'store']);
            Route::delete('collectors/{user}', [CollectorController::class, 'destroy'])->whereNumber('user');

            Route::get('dashboard', [DashboardController::class, 'index']);
            Route::get('reports/collection.csv', [ReportController::class, 'collection']);
            Route::get('reports/ledger.csv', [ReportController::class, 'ledger']);
        });
    });
