<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Mail\SubscriptionRenewed;
use App\Models\AppSetting;
use App\Models\Payment;
use App\Models\Registration;
use App\Models\Subscription;
use App\Models\User;
use App\Services\RegistrationApprover;
use App\Support\Notify;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\Mail;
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
        if ($u = config('services.midtrans.notification_url')) {
            Config::$overrideNotifUrl = $u;
        }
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
        $in = $request->all();
        $orderId = (string) ($in['order_id'] ?? '');

        $payment = Payment::where('order_id', $orderId)->first();
        if (! $payment) {
            Log::warning('Midtrans notif ditolak: transaksi tidak ditemukan', ['order_id' => $orderId]);

            return response()->json(['message' => 'Transaksi tidak ditemukan.'], 404);
        }

        // Isi kiriman tidak dipercaya. Status asli ditanyakan langsung ke Midtrans memakai kunci server.
        $p = $this->statusMidtrans($orderId);
        if (! $p) {
            Log::warning('Midtrans notif: gagal memverifikasi ke API Midtrans', ['order_id' => $orderId]);

            // 503 membuat Midtrans mengirim ulang notifikasi
            return response()->json(['message' => 'Gagal memverifikasi, kirim ulang.'], 503);
        }

        if ((int) round((float) ($p['gross_amount'] ?? 0)) !== (int) $payment->amount) {
            Log::warning('Midtrans notif ditolak: jumlah tidak cocok', [
                'order_id' => $orderId, 'midtrans' => $p['gross_amount'] ?? null, 'database' => $payment->amount,
            ]);

            return response()->json(['message' => 'Jumlah tidak cocok.'], 422);
        }

        // Aturan baku: lunas lewat Midtrans = langsung aktif, tanpa konfirmasi admin
        $tx = $p['transaction_status'] ?? '';
        $fraud = $p['fraud_status'] ?? 'accept';

        $status = match (true) {
            $tx === 'settlement' => 'paid',
            $tx === 'capture' && $fraud === 'accept' => 'paid',
            $tx === 'expire' => 'expired',
            in_array($tx, ['deny', 'cancel', 'failure'], true) => 'failed',
            default => 'pending',
        };

        // Baris pembayaran dikunci supaya notifikasi ganda tidak diproses dua kali.
        // Status lunas dan perpanjangan disimpan bersama: kalau satu gagal, keduanya batal.
        try {
            [$payment, $baruLunas] = DB::transaction(function () use ($payment, $status, $p) {
                $row = Payment::whereKey($payment->id)->lockForUpdate()->first();
                if ($row->status === 'paid') {
                    return [$row, false];
                }

                $row->update([
                    'status' => $status,
                    'gateway_payload' => $p,
                    'paid_at' => $status === 'paid' ? now() : null,
                ]);

                if ($status === 'paid' && $row->subscription_id) {
                    Subscription::whereKey($row->subscription_id)->lockForUpdate()->first()?->extendOnePeriod();
                }

                return [$row, $status === 'paid'];
            });
        } catch (\Throwable $e) {
            report($e);

            // 503 membuat Midtrans mengirim ulang notifikasi
            return response()->json(['message' => 'Gagal diproses, kirim ulang.'], 503);
        }

        if ($status !== 'paid' || $payment->status !== 'paid') {
            return response()->json(['message' => 'OK']);
        }

        if ($baruLunas) {
            $this->kabariLunas($payment);
        }

        // Pendaftaran baru: dicoba lagi pada setiap notifikasi selama akun belum aktif
        if (! $payment->subscription_id && $payment->registration_id) {
            return $this->aktifkan($payment);
        }

        return response()->json(['message' => 'OK']);
    }

    // Tanya Midtrans langsung (server ke server). null kalau gagal atau transaksi tidak dikenal.
    private function statusMidtrans(string $orderId): ?array
    {
        $key = (string) config('midtrans.server_key');
        if ($key === '' || $orderId === '') {
            return null;
        }
        $prod = filter_var(config('midtrans.is_production'), FILTER_VALIDATE_BOOLEAN);
        $base = $prod ? 'https://api.midtrans.com' : 'https://api.sandbox.midtrans.com';

        try {
            $r = Http::withBasicAuth($key, '')->acceptJson()->timeout(15)
                ->get($base . '/v2/' . rawurlencode($orderId) . '/status');
        } catch (\Throwable $e) {
            report($e);

            return null;
        }

        $j = $r->json();
        if (! $r->ok() || ! is_array($j) || (string) ($j['order_id'] ?? '') !== $orderId) {
            return null;
        }

        return $j;
    }

    private function kabariLunas(Payment $payment): void
    {
        try {
            $payment->loadMissing(['registration', 'subscription.tenant', 'subscription.plan']);
            $sub = $payment->subscription;
            $who = $sub?->tenant?->name ?? $payment->registration?->organization_name ?? 'Pelanggan';
            $rp = 'Rp ' . number_format((int) $payment->amount, 0, ',', '.');

            Notify::toAdmins(
                'Pembayaran Midtrans lunas',
                $who . ' membayar ' . $rp . '.',
                $payment->subscription_id ? '/admin/langganan' : '/admin/pendaftaran',
                'success'
            );

            if (! $sub) {
                return;
            }

            Notify::toTenant(
                $sub->tenant_id,
                'Perpanjangan berhasil',
                'Pembayaran ' . $rp . ' diterima. Masa aktif langganan sudah diperpanjang.',
                '/langganan',
                'success'
            );

            if (! $this->kirimBukti($payment, $who, $rp)) {
                Notify::toAdmins(
                    'Email bukti perpanjangan gagal',
                    $who . ' sudah diperpanjang, tetapi EMAIL GAGAL TERKIRIM.',
                    '/admin/langganan',
                    'danger'
                );
            }
        } catch (\Throwable $e) {
            report($e);
        }
    }

    // true kalau semua email terkirim
    private function kirimBukti(Payment $payment, string $organization, string $rp): bool
    {
        $sub = $payment->subscription;
        $users = User::where('tenant_id', $sub->tenant_id)->get();
        $ok = $users->isNotEmpty();
        $tanggal = fn ($d) => $d ? $d->copy()->timezone('Asia/Jakarta')->locale('id')->translatedFormat('d F Y') : '-';

        foreach ($users as $user) {
            try {
                Mail::to($user->email)->send(new SubscriptionRenewed(
                    $user->name,
                    $organization,
                    $sub->plan?->name ?? '-',
                    $rp,
                    $payment->order_id,
                    $tanggal($payment->paid_at),
                    $tanggal($sub->ends_at),
                    rtrim((string) env('FRONTEND_URL', config('app.url')), '/') . '/login'
                ));
            } catch (\Throwable $e) {
                report($e);
                $ok = false;
            }
        }

        return $ok;
    }

    private function aktifkan(Payment $payment)
    {
        $ok = response()->json(['message' => 'OK']);
        $reg = Registration::with('plan')->find($payment->registration_id);

        if (! $reg || $reg->status === 'approved') {
            return $ok;
        }
        if ($reg->status !== 'pending') {
            $this->laporGagal($payment, $reg, 'pendaftarannya sudah ditolak.');

            return $ok;
        }

        try {
            $r = app(RegistrationApprover::class)->approve($reg, null, 'Otomatis: pembayaran Midtrans lunas');
        } catch (\Throwable $e) {
            // Sudah diaktifkan oleh notifikasi lain yang datang bersamaan
            if (Registration::whereKey($reg->id)->value('status') === 'approved') {
                return $ok;
            }
            report($e);
            // Hanya pesan buatan aplikasi yang ditampilkan, bukan pesan error database
            $this->laporGagal($payment, $reg, get_class($e) === \RuntimeException::class ? $e->getMessage() : 'terjadi kesalahan server.');

            return response()->json(['message' => 'Aktivasi gagal, kirim ulang.'], 503);
        }

        try {
            $payment->update(['admin_note' => null]);
            Notify::toAdmins(
                'Akun RT aktif otomatis',
                $reg->organization_name . ' lunas via Midtrans, akun dibuat.' . ($r['email_sent'] ? '' : ' EMAIL GAGAL TERKIRIM, hubungi pendaftar.'),
                '/admin/pendaftaran',
                $r['email_sent'] ? 'success' : 'danger'
            );
        } catch (\Throwable $e) {
            report($e);
        }

        return $ok;
    }

    // Admin cukup diberi tahu sekali, walaupun Midtrans mengirim ulang berkali-kali
    private function laporGagal(Payment $payment, Registration $reg, string $alasan): void
    {
        try {
            if ($payment->admin_note) {
                return;
            }
            Notify::toAdmins(
                'Aktivasi akun GAGAL',
                $reg->organization_name . ' sudah lunas, tetapi akun belum dibuat: ' . $alasan,
                '/admin/pendaftaran',
                'danger'
            );
            $payment->update(['admin_note' => 'Aktivasi otomatis gagal']);
        } catch (\Throwable $e) {
            report($e);
        }
    }
}
