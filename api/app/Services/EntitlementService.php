<?php

namespace App\Services;

use App\Models\FeatureUsage;
use App\Models\Plan;
use App\Models\Subscription;

class EntitlementService
{
    public function forTenant(?int $tenantId): array
    {
        if (! $tenantId) {
            return [];
        }

        $subscription = Subscription::where('tenant_id', $tenantId)
            ->where('status', 'active')
            // Masa habis tidak menghapus fitur (agar data bisa dilihat/diunduh); penguncian ada di EnsureSubscriptionActive
            ->latest('id')
            ->first();

        if (! $subscription) {
            return [];
        }

        $plan = Plan::with('features')->find($subscription->plan_id);

        if (! $plan) {
            return [];
        }

        $result = [];

        foreach ($plan->features as $feature) {
            $result[$feature->key] = [
                'label' => $feature->label,
                'quota' => $feature->pivot->quota,
                'unit' => $feature->limit_unit,
                'quota_label' => $feature->limit_label,
            ];
        }

        return $result;
    }

    /** Bulan kuota memakai jam WIB, jadi kuota kembali penuh tepat tengah malam tanggal 1. */
    private function period(): string
    {
        return now('Asia/Jakarta')->format('Y-m');
    }

    public function assertWithinLimit(int $tenantId, string $key, int $used): void
    {
        $entitlement = $this->forTenant($tenantId)[$key] ?? null;

        if (! $entitlement) {
            abort(403, 'Fitur ini tidak termasuk dalam paket langganan Anda.');
        }

        $quota = $entitlement['quota'];

        if ($quota !== null && $used >= $quota) {
            $suffix = $entitlement['unit'] === 'bulanan' ? ' per bulan' : '';
            abort(403, "Kuota {$entitlement['label']} pada paket Anda sudah habis (maks. {$quota} {$entitlement['quota_label']}{$suffix}).");
        }
    }

    /**
     * Pakai satu kuota secara atomik. Mengembalikan ['limit' => ?int, 'remaining' => ?int].
     * Menolak (403) bila fitur tidak ada di paket atau kuota bulan ini habis.
     */
    public function reserveUse(int $tenantId, string $key): array
    {
        $entitlement = $this->forTenant($tenantId)[$key] ?? null;

        if (! $entitlement) {
            abort(403, 'Fitur ini tidak termasuk dalam paket langganan Anda.');
        }

        $period = $this->period();
        $where = ['tenant_id' => $tenantId, 'feature_key' => $key, 'period' => $period];

        $used = \Illuminate\Support\Facades\DB::transaction(function () use ($tenantId, $key, $where) {
            $table = \Illuminate\Support\Facades\DB::table('feature_usages');

            $row = (clone $table)->where($where)->lockForUpdate()->first();

            if (! $row) {
                \Illuminate\Support\Facades\DB::table('feature_usages')->insertOrIgnore($where + [
                    'used' => 0,
                    'created_at' => now(),
                    'updated_at' => now(),
                ]);
                $row = \Illuminate\Support\Facades\DB::table('feature_usages')->where($where)->lockForUpdate()->first();
            }

            $this->assertWithinLimit($tenantId, $key, (int) $row->used);

            \Illuminate\Support\Facades\DB::table('feature_usages')
                ->where('id', $row->id)
                ->update(['used' => (int) $row->used + 1, 'updated_at' => now()]);

            return (int) $row->used + 1;
        });

        $quota = $entitlement['quota'];

        return [
            'limit' => $quota,
            'remaining' => $quota === null ? null : max($quota - $used, 0),
        ];
    }

    /** Kembalikan satu kuota yang sudah direservasi (scan gagal). */
    public function releaseUse(int $tenantId, string $key): void
    {
        \Illuminate\Support\Facades\DB::table('feature_usages')
            ->where(['tenant_id' => $tenantId, 'feature_key' => $key, 'period' => $this->period()])
            ->where('used', '>', 0)
            ->decrement('used');
    }

    public function usedThisMonth(int $tenantId, string $key): int
    {
        return (int) FeatureUsage::where('tenant_id', $tenantId)
            ->where('feature_key', $key)
            ->where('period', $this->period())
            ->value('used');
    }

    public function recordUse(int $tenantId, string $key): void
    {
        FeatureUsage::firstOrCreate(
            ['tenant_id' => $tenantId, 'feature_key' => $key, 'period' => $this->period()],
            ['used' => 0]
        )->increment('used');
    }
}
