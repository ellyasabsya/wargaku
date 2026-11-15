<?php

namespace App\Console\Commands;

use App\Models\Subscription;
use App\Support\Notify;
use Illuminate\Console\Command;

class NotifyExpiringSubscriptions extends Command
{
    protected $signature = 'subscriptions:notify-expiring';

    protected $description = 'Kirim notifikasi langganan yang berakhir dalam 7 hari atau sudah berakhir';

    public function handle(): int
    {
        $today = now()->startOfDay();

        $subs = Subscription::with(['tenant', 'plan'])
            ->where('status', 'active')
            ->whereNotNull('ends_at')
            ->whereDate('ends_at', '<=', $today->copy()->addDays(7)->toDateString())
            ->get();

        $sent = 0;
        foreach ($subs as $s) {
            $end = $s->ends_at->copy()->startOfDay();
            $days = (int) $today->diffInDays($end, false);

            if ($days < -30) {
                continue; // sudah lama berakhir, tidak perlu diingatkan lagi
            }

            $name = $s->tenant?->name ?? 'RT';
            $plan = $s->plan?->name ?? '-';
            $date = $end->format('d/m/Y');
            $expired = $days < 0;
            $key = ($expired ? 'expired:' : 'exp7:') . $s->id . ':' . $end->toDateString();

            Notify::toTenant(
                $s->tenant_id,
                $expired ? 'Langganan sudah berakhir' : 'Langganan segera berakhir',
                $expired
                    ? "Paket {$plan} berakhir pada {$date}. Perpanjang agar semua fitur bisa dipakai lagi."
                    : "Paket {$plan} berakhir " . ($days === 0 ? 'hari ini' : "dalam {$days} hari") . " ({$date}).",
                '/langganan',
                $expired ? 'danger' : 'warning',
                $key
            );

            Notify::toAdmins(
                $expired ? 'Langganan RT berakhir' : 'Langganan RT segera berakhir',
                "{$name} · paket {$plan} · " . ($expired ? 'berakhir' : 'berakhir') . " {$date}",
                '/admin/langganan',
                $expired ? 'danger' : 'warning',
                $key
            );
            $sent++;
        }

        $this->info("Selesai. {$sent} langganan diperiksa.");

        return self::SUCCESS;
    }
}
