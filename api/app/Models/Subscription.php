<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class Subscription extends Model
{
    protected $fillable = ['tenant_id', 'plan_id', 'status', 'starts_at', 'ends_at'];

    protected function casts(): array
    {
        return ['starts_at' => 'datetime', 'ends_at' => 'datetime'];
    }

    public function plan()
    {
        return $this->belongsTo(Plan::class);
    }

    public function tenant()
    {
        return $this->belongsTo(Tenant::class);
    }

    // Aktif sampai akhir hari tanggal berakhir
    public static function tenantExpired(int $tenantId): bool
    {
        $s = static::where('tenant_id', $tenantId)->where('status', 'active')->latest('id')->first();

        return (bool) $s?->isExpired();
    }

    public function isExpired(): bool
    {
        return $this->ends_at && $this->ends_at->copy()->endOfDay()->isPast();
    }

    public function nextEnd()
    {
        $period = $this->plan?->billing_period;
        if (! in_array($period, ['monthly', 'yearly'], true)) {
            return null;
        }
        $base = ($this->ends_at && ! $this->isExpired()) ? $this->ends_at->copy() : now();

        return $period === 'monthly' ? $base->addMonth() : $base->addYear();
    }

    public function extendOnePeriod(): bool
    {
        $end = $this->nextEnd();
        if (! $end) {
            return false;
        }
        $this->update(['ends_at' => $end, 'status' => 'active']);

        return true;
    }
}
