<?php

namespace App\Http\Controllers\Api\Admin;

use App\Http\Controllers\Controller;
use App\Models\Payment;
use App\Models\Registration;
use App\Models\User;
use App\Services\RegistrationApprover;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Mail;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;

class ManualPaymentController extends Controller
{
    private function manual(Registration $r): ?Payment
    {
        return $r->payments()->where('method', 'manual')->latest('id')->first();
    }

    // Konfirmasi lunas = akun langsung diaktifkan
    public function confirm(Request $request, Registration $registration)
    {
        $request->validate(['starts_at' => 'nullable|date']);

        if ($registration->status !== 'pending') {
            return response()->json(['message' => 'Pendaftaran ini sudah diproses.'], 422);
        }
        if ($registration->payments()->where('status', 'paid')->exists()) {
            return response()->json(['message' => 'Pendaftaran ini sudah lunas.'], 422);
        }

        try {
            $r = DB::transaction(function () use ($request, $registration) {
                $payment = $this->manual($registration);
                if (! $payment) {
                    $plan = $registration->plan;
                    $payment = new Payment([
                        'registration_id' => $registration->id,
                        'order_id' => 'MAN-' . $registration->id . '-' . now()->format('YmdHis') . '-' . Str::upper(Str::random(4)),
                        'amount' => ($plan && $plan->price) ? (int) round($plan->price) : 0,
                        'method' => 'manual',
                    ]);
                }

                $payment->fill([
                    'status' => 'paid',
                    'paid_at' => now(),
                    'confirmed_by' => $request->user()->id,
                    'confirmed_at' => now(),
                    'admin_note' => null,
                ])->save();

                return app(RegistrationApprover::class)
                    ->approve($registration, $request->input('starts_at'), 'Otomatis: transfer dikonfirmasi admin');
            });
        } catch (\RuntimeException $e) {
            return response()->json(['message' => $e->getMessage()], 422);
        }

        return response()->json([
            'email_sent' => $r['email_sent'],
            'plan_name' => $r['plan']->name,
            'login_url' => rtrim((string) env('FRONTEND_URL', config('app.url')), '/') . '/login',
            'registration' => $r['registration'],
            'credentials' => ['email' => $r['registration']->email, 'password' => $r['password']],
        ]);
    }

    public function reject(Request $request, Registration $registration)
    {
        $data = $request->validate(['note' => 'required|string|max:500']);

        $payment = $this->manual($registration);
        if (! $payment || $payment->status !== 'waiting') {
            return response()->json(['message' => 'Tidak ada bukti transfer yang menunggu.'], 422);
        }

        $payment->update(['status' => 'rejected', 'admin_note' => $data['note']]);

        return response()->json($registration->fresh(['plan', 'payments']));
    }

    public function proof(Registration $registration)
    {
        $payment = $this->manual($registration);
        abort_unless($payment && $payment->proof_path, 404, 'Bukti tidak ada.');
        abort_unless(Storage::disk('local')->exists($payment->proof_path), 404, 'File bukti tidak ditemukan.');

        return Storage::disk('local')->response($payment->proof_path);
    }

    // Password baru + kirim ulang lewat email dan WhatsApp (password lama tidak berlaku lagi)
    public function resendAccess(Registration $registration)
    {
        if ($registration->status !== 'approved' || ! $registration->tenant_id) {
            return response()->json(['message' => 'Akun belum aktif.'], 422);
        }

        $user = User::where('tenant_id', $registration->tenant_id)
            ->where('email', $registration->email)->first();
        if (! $user) {
            return response()->json(['message' => 'Akun pengurus tidak ditemukan.'], 404);
        }

        $password = Str::random(10);
        $user->password = $password;
        $user->must_change_password = true;
        $user->save();
        $user->tokens()->delete();

        try {
            \App\Support\Notify::toUser($user, 'Segera ganti password',
                'Password Anda baru direset admin dan masih sementara. Ganti sekarang lewat menu Profil Saya.', '/profil', 'warning');
        } catch (\Throwable $e) {
            report($e);
        }

        $planName = $registration->plan?->name ?? '-';
        $loginUrl = rtrim((string) env('FRONTEND_URL', config('app.url')), '/') . '/login';

        $sent = false;
        try {
            Mail::to($registration->email)->send(new \App\Mail\AccountApproved(
                $registration->contact_name, $registration->organization_name, $planName,
                $registration->email, $password, $loginUrl
            ));
            $sent = true;
        } catch (\Throwable $e) {
            report($e);
        }

        return response()->json([
            'email_sent' => $sent,
            'plan_name' => $planName,
            'login_url' => $loginUrl,
            'registration' => $registration->fresh('plan'),
            'credentials' => ['email' => $registration->email, 'password' => $password],
        ]);
    }
}
