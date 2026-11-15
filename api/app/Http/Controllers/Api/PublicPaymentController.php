<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\AppSetting;
use App\Models\Payment;
use App\Models\Registration;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;

class PublicPaymentController extends Controller
{
    private function find(string $token): Registration
    {
        return Registration::with('plan')->where('public_token', $token)->firstOrFail();
    }

    private function manual(Registration $r): ?Payment
    {
        return $r->payments()->where('method', 'manual')->latest('id')->first();
    }

    public function show(string $token)
    {
        $r = $this->find($token);
        $paid = $r->payments()->where('status', 'paid')->latest('id')->first();
        $manual = $this->manual($r);
        $plan = $r->plan;

        return response()->json([
            'organization_name' => $r->organization_name,
            'rt_number' => $r->rt_number,
            'rw_number' => $r->rw_number,
            'registration_status' => $r->status,
            'plan' => $plan ? [
                'name' => $plan->name,
                'price' => $plan->price ? (int) round($plan->price) : null,
                'billing_period' => $plan->billing_period,
            ] : null,
            'paid' => (bool) $paid,
            'paid_method' => $paid?->method,
            'manual' => ($manual && $manual->status !== 'paid') ? [
                'status' => $manual->status,
                'note' => $manual->admin_note,
                'has_proof' => $manual->has_proof,
            ] : null,
            'methods' => [
                'online_enabled' => AppSetting::getBool('payment_online_enabled', true),
                'manual_enabled' => AppSetting::getBool('payment_manual_enabled', false),
                'bank_name' => AppSetting::get('payment_bank_name'),
                'bank_account_number' => AppSetting::get('payment_bank_account_number'),
                'bank_account_holder' => AppSetting::get('payment_bank_account_holder'),
                'manual_instructions' => AppSetting::get('payment_manual_instructions'),
            ],
        ]);
    }

    public function uploadProof(Request $request, string $token)
    {
        $r = $this->find($token);

        if (! AppSetting::getBool('payment_manual_enabled', false)) {
            return response()->json(['message' => 'Transfer manual sedang tidak aktif.'], 422);
        }
        if ($r->status !== 'pending') {
            return response()->json(['message' => 'Pendaftaran ini sudah diproses.'], 422);
        }
        if ($r->payments()->where('status', 'paid')->exists()) {
            return response()->json(['message' => 'Pendaftaran ini sudah dibayar.'], 422);
        }
        if (! $r->plan || ! $r->plan->price || $r->plan->price <= 0) {
            return response()->json(['message' => 'Paket belum memiliki harga. Hubungi admin.'], 422);
        }

        $request->validate([
            'proof' => 'required|file|mimes:jpg,jpeg,png,webp,pdf|max:4096',
        ], [
            'proof.required' => 'Pilih file bukti transfer.',
            'proof.mimes' => 'Bukti harus berupa JPG, PNG, WEBP, atau PDF.',
            'proof.max' => 'Ukuran file maksimal 4 MB.',
        ]);

        $payment = $this->manual($r);
        if ($payment && $payment->proof_path) {
            Storage::disk('local')->delete($payment->proof_path);
        }

        $path = $request->file('proof')->store('payment-proofs', 'local');

        if (! $payment) {
            $payment = new Payment([
                'registration_id' => $r->id,
                'order_id' => 'MAN-' . $r->id . '-' . now()->format('YmdHis') . '-' . Str::upper(Str::random(4)),
                'amount' => (int) round($r->plan->price),
                'method' => 'manual',
            ]);
        }

        $payment->fill(['status' => 'waiting', 'proof_path' => $path, 'admin_note' => null])->save();

        try {
            \App\Support\Notify::toAdmins(
                'Bukti transfer masuk',
                $r->organization_name . ' mengirim bukti transfer. Silakan periksa.',
                '/admin/pendaftaran',
                'info'
            );
        } catch (\Throwable $e) {
            report($e);
        }

        return response()->json(['message' => 'Bukti transfer terkirim. Admin akan memeriksa dan mengonfirmasi.']);
    }

    public function snap(string $token)
    {
        return app(PaymentController::class)->createSnap($this->find($token));
    }
}
