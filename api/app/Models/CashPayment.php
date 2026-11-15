<?php

namespace App\Models;

use App\Models\Concerns\BelongsToTenant;
use Illuminate\Database\Eloquent\Model;

class CashPayment extends Model
{
    use BelongsToTenant;

    protected $fillable = [
        'tenant_id', 'cash_bill_id', 'amount', 'paid_at', 'received_by', 'client_uuid',
        'cash_handover_id', 'active', 'voided_at', 'voided_by', 'void_reason',
    ];

    protected function casts(): array
    {
        return [
            'amount' => 'integer',
            'active' => 'integer',
            'paid_at' => 'datetime',
            'voided_at' => 'datetime',
        ];
    }

    public function bill()
    {
        return $this->belongsTo(CashBill::class, 'cash_bill_id');
    }

    public function receiver()
    {
        return $this->belongsTo(User::class, 'received_by');
    }

    public function voider()
    {
        return $this->belongsTo(User::class, 'voided_by');
    }

    public function handover()
    {
        return $this->belongsTo(CashHandover::class, 'cash_handover_id');
    }
}
