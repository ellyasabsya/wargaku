<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\AppSetting;
use App\Models\Payment;
use App\Models\Registration;
use Illuminate\Http\Request;
use Illuminate\Support\Str;
use Midtrans\Config;
use Midtrans\Snap;

class PaymentController extends Controller
{
    private function configure(): bool
    {
        $key = (string) config('midtrans.server_key');
        if ($key === '' || str_starts_with($key, 'isi-')) {
            return false;
        }
        Config::$serverKey = $key;
        Config::$isProduction = filter_var(config('midtrans.is_production'), FILTER_VALIDATE_BOOLEAN);
        Config::$isSanitized = true;
        Config::$is3ds = true;
        return true;
    }

    // Publik: dipanggil frontend setelah pendaftaran terkirim
    public function createSnap(Registration $registration)
    {
        if (! AppSetting::getBool('payment_online_enabled', true)) {
            return response()->json(['message' => 'Pembayaran online sedang tidak aktif.'], 422);
        }

        if ($registration->status !== 'pending') {
            return response()->json(['message' => 'Pendaftaran ini sudah diproses.'], 422);
        }

        if ($registration->payments()->where('status', 'paid')->exists()) {
            return response()->json(['message' => 'Pendaftaran ini sudah dibayar.'], 422);
        }

        $plan = $registration->plan;
        if (! $plan || ! $plan->price || $plan->price <= 0) {
            return response()->json(['message' => 'Paket belum memiliki harga. Hubungi admin.'], 422);
        }

        if (! $this->configure()) {
            return response()->json(['message' => 'Kunci Midtrans belum diisi di server.'], 500);
        }

        $amount = (int) round($plan->price);

        $payment = Payment::create([
            'registration_id' => $registration->id,
            'order_id' => 'REG-' . $registration->id . '-' . now()->format('YmdHis') . '-' . Str::upper(Str::random(4)),
            'amount' => $amount,
            'method' => 'midtrans',
            'status' => 'pending',
        ]);

        try {
            $token = Snap::getSnapToken([
                'transaction_details' => [
                    'order_id' => $payment->order_id,
                    'gross_amount' => $amount,
                ],
                'item_details' => [[
                    'id' => 'plan-' . $plan->id,
                    'price' => $amount,
                    'quantity' => 1,
                    'name' => Str::limit('Langganan ' . $plan->name, 45, ''),
                ]],
                'customer_details' => [
                    'first_name' => Str::limit($registration->contact_name, 50, ''),
                    'email' => $registration->email,
                    'phone' => $registration->phone,
                ],
            ]);
        } catch (\Throwable $e) {
            $payment->update(['status' => 'failed']);
            return response()->json(['message' => 'Gagal membuat transaksi: ' . $e->getMessage()], 502);
        }

        $payment->update(['snap_token' => $token]);

        return response()->json([
            'snap_token' => $token,
            'order_id' => $payment->order_id,
            'client_key' => config('midtrans.client_key'),
            'is_production' => filter_var(config('midtrans.is_production'), FILTER_VALIDATE_BOOLEAN),
        ]);
    }

    // Dipanggil server Midtrans (tanpa login), dilindungi verifikasi signature
    public function notification(Request $request)
    {
        $p = $request->all();

        $expected = hash('sha512',
            ($p['order_id'] ?? '') . ($p['status_code'] ?? '') . ($p['gross_amount'] ?? '') . config('midtrans.server_key')
        );

        if (! hash_equals($expected, (string) ($p['signature_key'] ?? ''))) {
            return response()->json(['message' => 'Signature tidak valid.'], 403);
        }

        $payment = Payment::where('order_id', $p['order_id'] ?? '')->first();
        if (! $payment) {
            return response()->json(['message' => 'Transaksi tidak ditemukan.'], 404);
        }

        if ((int) round((float) ($p['gross_amount'] ?? 0)) !== (int) $payment->amount) {
            return response()->json(['message' => 'Jumlah tidak cocok.'], 422);
        }

        if ($payment->status === 'paid') {
            return response()->json(['message' => 'OK']);
        }

        $tx = $p['transaction_status'] ?? '';
        $fraud = $p['fraud_status'] ?? 'accept';

        $status = match (true) {
            $tx === 'settlement' => 'paid',
            $tx === 'capture' && $fraud === 'accept' => 'paid',
            $tx === 'expire' => 'expired',
            in_array($tx, ['deny', 'cancel', 'failure'], true) => 'failed',
            default => 'pending',
        };

        $payment->update([
            'status' => $status,
            'gateway_payload' => $p,
            'paid_at' => $status === 'paid' ? now() : null,
        ]);

        // Pembayaran perpanjangan: tambah masa aktif satu periode
        if ($status === 'paid' && $payment->subscription_id) {
            $payment->subscription?->extendOnePeriod();
        }

        if ($status === 'paid') {
            try {
                $payment->loadMissing(['registration', 'subscription.tenant']);
                $who = $payment->subscription?->tenant?->name ?? $payment->registration?->organization_name ?? 'Pelanggan';
                $rp = 'Rp ' . number_format((int) $payment->amount, 0, ',', '.');
                \App\Support\Notify::toAdmins(
                    'Pembayaran Midtrans lunas',
                    $who . ' membayar ' . $rp . '.',
                    $payment->subscription_id ? '/admin/langganan' : '/admin/pendaftaran',
                    'success'
                );
                if ($payment->subscription_id) {
                    \App\Support\Notify::toTenant(
                        $payment->subscription?->tenant_id,
                        'Perpanjangan berhasil',
                        'Pembayaran ' . $rp . ' diterima. Masa aktif langganan sudah diperpanjang.',
                        '/langganan',
                        'success'
                    );
                }
            } catch (\Throwable $e) {
                report($e);
            }
        }

        // Pendaftaran baru yang lunas lewat Midtrans: aktifkan akun otomatis
        if ($status === 'paid' && ! $payment->subscription_id && $payment->registration_id) {
            try {
                $reg = \App\Models\Registration::with('plan')->find($payment->registration_id);
                if ($reg && $reg->status === 'pending') {
                    $r = app(\App\Services\RegistrationApprover::class)->approve($reg, null, 'Otomatis: pembayaran Midtrans lunas');
                    \App\Support\Notify::toAdmins(
                        'Akun RT aktif otomatis',
                        $reg->organization_name . ' lunas via Midtrans, akun dibuat.' . ($r['email_sent'] ? '' : ' EMAIL GAGAL TERKIRIM, hubungi pendaftar.'),
                        '/admin/pendaftaran',
                        $r['email_sent'] ? 'success' : 'danger'
                    );
                }
            } catch (\Throwable $e) {
                report($e);
            }
        }

        return response()->json(['message' => 'OK']);
    }
}
