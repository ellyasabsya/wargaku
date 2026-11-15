<?php

namespace App\Models;

use App\Models\Concerns\BelongsToTenant;
use App\Models\Concerns\BelongsToTenantHousehold;
use Illuminate\Database\Eloquent\Model;

class CashBill extends Model
{
    use BelongsToTenant, BelongsToTenantHousehold;

    public const UNPAID = 'unpaid';
    public const PAID = 'paid';
    public const VOID = 'void';

    protected $fillable = [
        'tenant_id', 'cash_fund_id', 'household_id',
        'period_year', 'period_month', 'amount', 'status',
    ];

    protected function casts(): array
    {
        return [
            'amount' => 'integer',
            'period_year' => 'integer',
            'period_month' => 'integer',
        ];
    }

    public function fund()
    {
        return $this->belongsTo(CashFund::class, 'cash_fund_id');
    }

    public function household()
    {
        return $this->belongsTo(Household::class);
    }

    public function payments()
    {
        return $this->hasMany(CashPayment::class);
    }

    public function activePayment()
    {
        return $this->hasOne(CashPayment::class)->where('active', 1);
    }

    public function periodKey(): string
    {
        return sprintf('%04d-%02d', $this->period_year, $this->period_month);
    }
}
