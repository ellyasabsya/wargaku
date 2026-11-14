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
            ->where(function ($q) {
                $q->whereNull('ends_at')->orWhere('ends_at', '>=', now());
            })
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

    public function usedThisMonth(int $tenantId, string $key): int
    {
        return (int) FeatureUsage::where('tenant_id', $tenantId)
            ->where('feature_key', $key)
            ->where('period', now()->format('Y-m'))
            ->value('used');
    }

    public function recordUse(int $tenantId, string $key): void
    {
        FeatureUsage::firstOrCreate(
            ['tenant_id' => $tenantId, 'feature_key' => $key, 'period' => now()->format('Y-m')],
            ['used' => 0]
        )->increment('used');
    }
}
