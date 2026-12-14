<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Controllers\Api\Admin\SubscriptionController;
use App\Models\AppSetting;
use App\Models\Payment;
use App\Models\Subscription;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;
use Midtrans\Config;
use Midtrans\Snap;

class RenewalController extends Controller
{
    private function sub(Request $request): Subscription
    {
        $tenantId = $request->user()->tenant_id;
        abort_unless($tenantId, 404, 'Akun ini tidak punya langganan.');

        return Subscription::with(['plan', 'tenant'])
            ->where('tenant_id', $tenantId)->where('status', 'active')->latest('id')->firstOrFail();
    }

    private function manual(Subscription $s): ?Payment
    {
        return Payment::where('subscription_id', $s->id)->where('method', 'manual')->latest('id')->first();
    }

    private function price(Subscription $s): int
    {
        return (int) round($s->plan?->price ?? 0);
    }

    public function show(Request $request)
    {
        $s = $this->sub($request);
        $manual = $this->manual($s);
        $next = $s->nextEnd();

        return response()->json([
            'plan' => $s->plan?->name,
            'price' => $this->price($s),
            'billing_period' => $s->plan?->billing_period,
            'starts_at' => $s->starts_at,
            'ends_at' => $s->ends_at,
            'next_ends_at' => $next,
            'can_renew' => $next !== null && $this->price($s) > 0,
            'manual' => ($manual && in_array($manual->status, ['waiting', 'rejected'], true)) ? [
                'status' => $manual->status,
                'note' => $manual->admin_note,
            ] : null,
            'methods' => [
                'online_enabled' => AppSetting::getBool('payment_online_enabled', true),
                'manual_enabled' => AppSetting::getBool('payment_manual_enabled', false),
                'bank_name' => AppSetting::get('payment_bank_name'),
                'bank_account_number' => AppSetting::get('payment_bank_account_number'),
                'bank_account_holder' => AppSetting::get('payment_bank_account_holder'),
                'manual_instructions' => AppSetting::get('payment_manual_instructions'),
            ],
        ] + SubscriptionController::state($s));
    }

    public function snap(Request $request)
    {
        $s = $this->sub($request);

        if (! AppSetting::getBool('payment_online_enabled', true)) {
            return response()->json(['message' => 'Pembayaran online sedang tidak aktif.'], 422);
        }
        if (! $s->nextEnd() || $this->price($s) <= 0) {
            return response()->json(['message' => 'Paket ini tidak bisa diperpanjang. Hubungi admin.'], 422);
        }

        $key = (string) config('midtrans.server_key');
        if ($key === '' || str_starts_with($key, 'isi-')) {
            return response()->json(['message' => 'Kunci Midtrans belum diisi di server.'], 500);
        }
        Config::$serverKey = $key;
        Config::$isProduction = filter_var(config('midtrans.is_production'), FILTER_VALIDATE_BOOLEAN);
        Config::$isSanitized = true;
        Config::$is3ds = true;
        if ($u = config('services.midtrans.notification_url')) {
            Config::$overrideNotifUrl = $u;
        }

        $amount = $this->price($s);
        $user = $request->user();

        $payment = Payment::create([
            'subscription_id' => $s->id,
            'order_id' => 'REN-' . $s->id . '-' . now()->format('YmdHis') . '-' . Str::upper(Str::random(4)),
            'amount' => $amount,
            'method' => 'midtrans',
            'status' => 'pending',
        ]);

        try {
            $token = Snap::getSnapToken([
                'transaction_details' => ['order_id' => $payment->order_id, 'gross_amount' => $amount],
                'item_details' => [[
                    'id' => 'renew-' . $s->plan_id,
                    'price' => $amount,
                    'quantity' => 1,
                    'name' => Str::limit('Perpanjang ' . $s->plan?->name, 45, ''),
                ]],
                'customer_details' => [
                    'first_name' => Str::limit($user->name, 50, ''),
                    'email' => $user->email,
                ],
            ]);
        } catch (\Throwable $e) {
            $payment->update(['status' => 'failed']);
            return response()->json(['message' => 'Gagal membuat transaksi: ' . $e->getMessage()], 502);
        }

        $payment->update(['snap_token' => $token]);

        return response()->json([
            'snap_token' => $token,
            'client_key' => config('midtrans.client_key'),
            'is_production' => filter_var(config('midtrans.is_production'), FILTER_VALIDATE_BOOLEAN),
        ]);
    }

    public function proof(Request $request)
    {
        $s = $this->sub($request);

        if (! AppSetting::getBool('payment_manual_enabled', false)) {
            return response()->json(['message' => 'Transfer manual sedang tidak aktif.'], 422);
        }
        if (! $s->nextEnd() || $this->price($s) <= 0) {
            return response()->json(['message' => 'Paket ini tidak bisa diperpanjang. Hubungi admin.'], 422);
        }

        $request->validate([
            'proof' => 'required|file|mimes:jpg,jpeg,png,webp,pdf|max:4096',
        ], [
            'proof.required' => 'Pilih file bukti transfer.',
            'proof.mimes' => 'Bukti harus berupa JPG, PNG, WEBP, atau PDF.',
            'proof.max' => 'Ukuran file maksimal 4 MB.',
        ]);

        $payment = $this->manual($s);
        if ($payment && $payment->status !== 'paid') {
            if ($payment->proof_path) {
                Storage::disk('local')->delete($payment->proof_path);
            }
        } else {
            $payment = new Payment([
                'subscription_id' => $s->id,
                'order_id' => 'REN-' . $s->id . '-' . now()->format('YmdHis') . '-' . Str::upper(Str::random(4)),
                'method' => 'manual',
            ]);
        }

        $path = $request->file('proof')->store('payment-proofs', 'local');
        $payment->fill(['amount' => $this->price($s), 'status' => 'waiting', 'proof_path' => $path, 'admin_note' => null])->save();

        try {
            \App\Support\Notify::toAdmins(
                'Bukti transfer perpanjangan masuk',
                ($s->tenant?->name ?? 'RT') . ' mengirim bukti perpanjangan paket ' . ($s->plan?->name ?? '-') . '.',
                '/admin/langganan',
                'info'
            );
        } catch (\Throwable $e) {
            report($e);
        }

        return response()->json(['message' => 'Bukti transfer terkirim. Admin akan memeriksa dan memperpanjang langganan Anda.']);
    }
}
