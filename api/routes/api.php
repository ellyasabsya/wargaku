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

Route::middleware(['auth:sanctum', ResolveTenant::class, \App\Http\Middleware\EnsureSubscriptionActive::class])->group(function () {
    Route::get('/me', [AuthController::class, 'me']);
    Route::post('/logout', [AuthController::class, 'logout']);
    
    // Profil
    Route::get('/profile', [ProfileController::class, 'show']);
    Route::put('/profile', [ProfileController::class, 'update']);
    Route::put('/profile/password', [ProfileController::class, 'updatePassword']);

    Route::get('/dashboard', [DashboardController::class, 'summary'])->middleware(\App\Http\Middleware\EnsureFeature::class.':dashboard');
        Route::middleware(\App\Http\Middleware\EnsurePengurus::class)->group(function () {
        Route::middleware(\App\Http\Middleware\EnsureFeature::class.':surat_template')->group(function () {
            Route::get('/letter-templates', [\App\Http\Controllers\Api\LetterTemplateController::class, 'index']);
            Route::post('/letter-templates', [\App\Http\Controllers\Api\LetterTemplateController::class, 'store']);
            Route::post('/letter-templates/scan', [\App\Http\Controllers\Api\LetterTemplateController::class, 'scan']);
            Route::get('/letter-templates/{id}', [\App\Http\Controllers\Api\LetterTemplateController::class, 'show'])->whereNumber('id');
            Route::post('/letter-templates/{id}/versions', [\App\Http\Controllers\Api\LetterTemplateController::class, 'storeVersion'])->whereNumber('id');
            Route::put('/letter-templates/{id}/versions/{versionId}', [\App\Http\Controllers\Api\LetterTemplateController::class, 'updateVersion'])->whereNumber(['id', 'versionId']);
            Route::post('/letter-templates/{id}/versions/{versionId}/approve', [\App\Http\Controllers\Api\LetterTemplateController::class, 'approveVersion'])->whereNumber(['id', 'versionId']);
            Route::post('/letter-templates/{id}/archive', [\App\Http\Controllers\Api\LetterTemplateController::class, 'archive'])->whereNumber('id');
            Route::post('/letter-templates/{id}/active', [\App\Http\Controllers\Api\LetterTemplateController::class, 'setActive'])->whereNumber('id');
            Route::delete('/letter-templates/{id}', [\App\Http\Controllers\Api\LetterTemplateController::class, 'destroy'])->whereNumber('id');
        });
        Route::middleware(\App\Http\Middleware\EnsureFeature::class.':surat_template')->group(function () {
            Route::get('/letter-submissions', [\App\Http\Controllers\Api\LetterSubmissionController::class, 'index']);
            Route::get('/letter-submissions/stats', [\App\Http\Controllers\Api\LetterSubmissionController::class, 'stats']);
            Route::get('/letter-submissions/{id}', [\App\Http\Controllers\Api\LetterSubmissionController::class, 'show'])->whereNumber('id');
            Route::post('/letter-submissions/{id}/review', [\App\Http\Controllers\Api\LetterSubmissionController::class, 'review'])->whereNumber('id');
            Route::get('/letter-submissions/{id}/files/{fileId}', [\App\Http\Controllers\Api\LetterSubmissionController::class, 'file'])->whereNumber(['id', 'fileId']);
            Route::post('/letter-submissions/{id}/save-resident', [\App\Http\Controllers\Api\LetterSubmissionController::class, 'saveResident'])->whereNumber('id');
        });
        Route::middleware(\App\Http\Middleware\EnsureFeature::class.':surat_template')->group(function () {
            Route::post('/letter-submissions/{id}/approve', [\App\Http\Controllers\Api\LetterApprovalController::class, 'approve'])->whereNumber('id');
            Route::get('/letter-submissions/{id}/pdf', [\App\Http\Controllers\Api\LetterApprovalController::class, 'pdf'])->whereNumber('id');
            Route::get('/letter-submissions/{id}/preview', [\App\Http\Controllers\Api\LetterApprovalController::class, 'preview'])->whereNumber('id');
        });
        Route::get('/letterhead', [\App\Http\Controllers\Api\LetterheadController::class, 'show']);
        Route::put('/letterhead', [\App\Http\Controllers\Api\LetterheadController::class, 'update']);
        Route::get('/letter-invite', [\App\Http\Controllers\Api\TenantInviteController::class, 'show']);
        Route::post('/letter-invite', [\App\Http\Controllers\Api\TenantInviteController::class, 'store']);
        Route::delete('/letter-invite', [\App\Http\Controllers\Api\TenantInviteController::class, 'destroy']);
        Route::get('/households/check', [HouseholdController::class, 'cekDobel']);
        Route::post('/households/import/preview', [HouseholdController::class, 'importPreview'])
            ->middleware(\App\Http\Middleware\EnsureFeature::class.':warga');
        Route::post('/households/import', [HouseholdController::class, 'importStore'])
            ->middleware(\App\Http\Middleware\EnsureFeature::class.':warga');
        Route::get('/households/stats', [HouseholdController::class, 'stats'])
            ->middleware(\App\Http\Middleware\EnsureFeature::class.':warga');
        Route::apiResource('households', HouseholdController::class)
            ->only(['index', 'store', 'show', 'update'])
            ->middleware(\App\Http\Middleware\EnsureFeature::class.':warga');
        Route::post('/ocr/scan', [OcrController::class, 'scan'])
            ->middleware(\App\Http\Middleware\EnsureFeature::class.':ocr_kk');

        Route::apiResource('letters', LetterController::class)
            ->only(['index', 'store'])
            ->middleware(\App\Http\Middleware\EnsureFeature::class.':surat');
        Route::put('/letters/{letter}/status', [LetterController::class, 'updateStatus'])
            ->middleware(\App\Http\Middleware\EnsureFeature::class.':surat');
        Route::get('/letters/{letter}/pdf', [LetterController::class, 'downloadPdf'])
            ->middleware(\App\Http\Middleware\EnsureFeature::class.':surat,surat_pdf');

        Route::get('/cash', [\App\Http\Controllers\Api\CashController::class, 'index'])->middleware(\App\Http\Middleware\EnsureFeature::class.':keuangan');
        Route::post('/cash', [\App\Http\Controllers\Api\CashController::class, 'store'])->middleware(\App\Http\Middleware\EnsureFeature::class.':keuangan');
        Route::get('/cash/collect', [\App\Http\Controllers\Api\DuesController::class, 'houses'])->middleware(\App\Http\Middleware\EnsureFeature::class.':keuangan');
        Route::post('/cash/collect', [\App\Http\Controllers\Api\DuesController::class, 'collect'])->middleware(\App\Http\Middleware\EnsureFeature::class.':keuangan');
        Route::post('/cash/{id}/void', [\App\Http\Controllers\Api\CashController::class, 'void'])->middleware(\App\Http\Middleware\EnsureFeature::class.':keuangan');
        Route::get('/cash/setup', [\App\Http\Controllers\Api\DuesController::class, 'setup'])->middleware(\App\Http\Middleware\EnsureFeature::class.':keuangan');
        Route::post('/cash/types', [\App\Http\Controllers\Api\DuesController::class, 'saveType'])->middleware(\App\Http\Middleware\EnsureFeature::class.':keuangan');
        Route::put('/cash/types/{id}', [\App\Http\Controllers\Api\DuesController::class, 'saveType'])->middleware(\App\Http\Middleware\EnsureFeature::class.':keuangan');
        Route::put('/cash/houses/{id}', [\App\Http\Controllers\Api\DuesController::class, 'toggle'])->middleware(\App\Http\Middleware\EnsureFeature::class.':keuangan');
        Route::delete('/cash/types/{id}', [\App\Http\Controllers\Api\DuesController::class, 'deleteType'])->middleware(\App\Http\Middleware\EnsureFeature::class.':keuangan');
        Route::put('/cash/houses/{id}/note', [\App\Http\Controllers\Api\DuesController::class, 'saveNote'])->middleware(\App\Http\Middleware\EnsureFeature::class.':keuangan');
        Route::get('/cash/links', [\App\Http\Controllers\Api\CollectorLinkController::class, 'index'])->middleware(\App\Http\Middleware\EnsureFeature::class.':keuangan');
        Route::post('/cash/links', [\App\Http\Controllers\Api\CollectorLinkController::class, 'store'])->middleware(\App\Http\Middleware\EnsureFeature::class.':keuangan');
        Route::delete('/cash/links/{id}', [\App\Http\Controllers\Api\CollectorLinkController::class, 'revoke'])->middleware(\App\Http\Middleware\EnsureFeature::class.':keuangan');
        Route::put('/cash/bank', [\App\Http\Controllers\Api\DuesController::class, 'saveBank'])->middleware(\App\Http\Middleware\EnsureFeature::class.':keuangan');
        Route::get('/cash/transfers', [\App\Http\Controllers\Api\TransferController::class, 'index'])->middleware(\App\Http\Middleware\EnsureFeature::class.':keuangan');
        Route::post('/cash/transfers/link', [\App\Http\Controllers\Api\TransferController::class, 'renew'])->middleware(\App\Http\Middleware\EnsureFeature::class.':keuangan');
        Route::get('/cash/transfers/{id}/proof', [\App\Http\Controllers\Api\TransferController::class, 'proof'])->middleware(\App\Http\Middleware\EnsureFeature::class.':keuangan');
        Route::post('/cash/transfers/{id}', [\App\Http\Controllers\Api\TransferController::class, 'decide'])->middleware(\App\Http\Middleware\EnsureFeature::class.':keuangan');
        Route::get('/cash/report/ledger', [\App\Http\Controllers\Api\ReportController::class, 'ledger'])->middleware(\App\Http\Middleware\EnsureFeature::class.':keuangan');
        Route::get('/cash/report/dues', [\App\Http\Controllers\Api\ReportController::class, 'dues'])->middleware(\App\Http\Middleware\EnsureFeature::class.':keuangan');
        Route::apiResource('dues', DueController::class)
    ->only(['index', 'store'])
    ->middleware(\App\Http\Middleware\EnsureFeature::class.':keuangan');
        Route::put('/dues/{bill}/pay', [DueController::class, 'pay'])
            ->middleware(\App\Http\Middleware\EnsureFeature::class.':keuangan');
    });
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

Route::middleware('auth:sanctum')->group(function () {
    Route::get('/payment-settings', [\App\Http\Controllers\PaymentSettingController::class, 'show']);
    Route::put('/payment-settings', [\App\Http\Controllers\PaymentSettingController::class, 'update']);
});

Route::post('/registrations/{registration}/pay', [\App\Http\Controllers\Api\PaymentController::class, 'createSnap'])
    ->middleware('throttle:10,1');
Route::post('/midtrans/notification', [\App\Http\Controllers\Api\PaymentController::class, 'notification']);

Route::get('/payment-methods', [\App\Http\Controllers\PaymentSettingController::class, 'show']);

Route::get('/payment-status/{token}', [\App\Http\Controllers\Api\PublicPaymentController::class, 'show'])
    ->middleware('throttle:60,1');
Route::post('/payment-status/{token}/proof', [\App\Http\Controllers\Api\PublicPaymentController::class, 'uploadProof'])
    ->middleware('throttle:10,1');
Route::post('/payment-status/{token}/snap', [\App\Http\Controllers\Api\PublicPaymentController::class, 'snap'])
    ->middleware('throttle:10,1');

Route::prefix('admin')
    ->middleware(['auth:sanctum', \App\Http\Middleware\EnsureSuperAdmin::class])
    ->group(function () {
        Route::post('registrations/{registration}/confirm-payment', [\App\Http\Controllers\Api\Admin\ManualPaymentController::class, 'confirm']);
        Route::post('registrations/{registration}/reject-payment', [\App\Http\Controllers\Api\Admin\ManualPaymentController::class, 'reject']);
        Route::get('registrations/{registration}/proof', [\App\Http\Controllers\Api\Admin\ManualPaymentController::class, 'proof']);
        Route::post('registrations/{registration}/resend-access', [\App\Http\Controllers\Api\Admin\ManualPaymentController::class, 'resendAccess']);
    });

Route::middleware('auth:sanctum')->get('/subscription/current', [\App\Http\Controllers\Api\Admin\SubscriptionController::class, 'current']);

Route::prefix('admin')
    ->middleware(['auth:sanctum', \App\Http\Middleware\EnsureSuperAdmin::class])
    ->group(function () {
        Route::get('subscriptions', [\App\Http\Controllers\Api\Admin\SubscriptionController::class, 'index']);
        Route::post('subscriptions/{subscription}/extend', [\App\Http\Controllers\Api\Admin\SubscriptionController::class, 'extend']);
    });

Route::middleware('auth:sanctum')->group(function () {
    Route::get('/subscription/renewal', [\App\Http\Controllers\Api\RenewalController::class, 'show']);
    Route::post('/subscription/renewal/snap', [\App\Http\Controllers\Api\RenewalController::class, 'snap'])->middleware('throttle:10,1');
    Route::post('/subscription/renewal/proof', [\App\Http\Controllers\Api\RenewalController::class, 'proof'])->middleware('throttle:10,1');
});

Route::prefix('admin')
    ->middleware(['auth:sanctum', \App\Http\Middleware\EnsureSuperAdmin::class])
    ->group(function () {
        Route::post('subscriptions/{subscription}/reject-payment', [\App\Http\Controllers\Api\Admin\SubscriptionController::class, 'rejectPayment']);
        Route::get('subscriptions/{subscription}/proof', [\App\Http\Controllers\Api\Admin\SubscriptionController::class, 'proof']);
    });

Route::get('/admin/dashboard', [\App\Http\Controllers\Api\Admin\DashboardController::class, 'index'])
    ->middleware(['auth:sanctum', \App\Http\Middleware\EnsureSuperAdmin::class]);

Route::middleware('auth:sanctum')->group(function () {
    Route::get('/notifications', [\App\Http\Controllers\Api\NotificationController::class, 'index']);
    Route::post('/notifications/read-all', [\App\Http\Controllers\Api\NotificationController::class, 'readAll']);
    Route::post('/notifications/read-path', [\App\Http\Controllers\Api\NotificationController::class, 'readPath']);
    Route::post('/notifications/{id}/read', [\App\Http\Controllers\Api\NotificationController::class, 'read']);
});


// Halaman publik pengajuan surat (tanpa login, tenant ditentukan dari token).
Route::get('/public/surat/{token}', [\App\Http\Controllers\Api\PublicLetterController::class, 'form'])
    ->middleware('throttle:60,1');
Route::post('/public/surat/{token}/lookup', [\App\Http\Controllers\Api\PublicLetterController::class, 'lookup'])->middleware('throttle:10,1');
Route::post('/public/surat/{token}/submit', [\App\Http\Controllers\Api\PublicLetterController::class, 'submit'])
    ->middleware('throttle:10,1');
Route::get('/public/surat-status/{publicToken}', [\App\Http\Controllers\Api\PublicLetterController::class, 'status'])
    ->middleware('throttle:60,1');

// Unduh surat terbit (butuh NIK) dan verifikasi keaslian, tanpa login.
Route::post('/public/surat-status/{publicToken}/download', [\App\Http\Controllers\Api\PublicLetterDocumentController::class, 'download'])
    ->middleware('throttle:20,1');
Route::get('/public/verifikasi/{code}', [\App\Http\Controllers\Api\PublicLetterDocumentController::class, 'verify'])
    ->middleware('throttle:30,1');

// Link penarik iuran (tanpa login)
Route::get('/public/tarik/{token}', [\App\Http\Controllers\Api\CollectorLinkController::class, 'show'])->middleware('throttle:120,1');
Route::post('/public/tarik/{token}', [\App\Http\Controllers\Api\CollectorLinkController::class, 'pay'])->middleware('throttle:120,1');
Route::post('/public/tarik/{token}/void/{id}', [\App\Http\Controllers\Api\CollectorLinkController::class, 'cancel'])->middleware('throttle:120,1');
Route::put('/public/tarik/{token}/note/{id}', [\App\Http\Controllers\Api\CollectorLinkController::class, 'note'])->middleware('throttle:120,1');
Route::get('/public/bayar/{token}', [\App\Http\Controllers\Api\TransferController::class, 'info'])->middleware('throttle:60,1');
Route::post('/public/bayar/{token}/cek', [\App\Http\Controllers\Api\TransferController::class, 'check'])->middleware('throttle:20,1');
Route::post('/public/bayar/{token}', [\App\Http\Controllers\Api\TransferController::class, 'submit'])->middleware('throttle:10,1');

// Kontak WhatsApp admin
Route::get('/support-contact', [\App\Http\Controllers\SupportContactController::class, 'show']);
Route::middleware('auth:sanctum')->put('/support-contact', [\App\Http\Controllers\SupportContactController::class, 'update']);

// Transaksi keuangan dan penarikan dana (admin)
Route::prefix('admin')
    ->middleware(['auth:sanctum', \App\Http\Middleware\EnsureSuperAdmin::class])
    ->group(function () {
        Route::get('transactions', [\App\Http\Controllers\Api\Admin\TransactionController::class, 'index']);
        Route::post('withdrawals', [\App\Http\Controllers\Api\Admin\TransactionController::class, 'store']);
        Route::delete('withdrawals/{withdrawal}', [\App\Http\Controllers\Api\Admin\TransactionController::class, 'destroy']);
    });
