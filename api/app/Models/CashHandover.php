<?php

namespace App\Models;

use App\Models\Concerns\BelongsToTenant;
use Illuminate\Database\Eloquent\Model;

class CashHandover extends Model
{
    use BelongsToTenant;

    public const SUBMITTED = 'submitted';
    public const VERIFIED = 'verified';
    public const REJECTED = 'rejected';

    protected $fillable = [
        'tenant_id', 'collector_id', 'verified_by', 'expected_amount', 'handed_amount',
        'difference', 'status', 'note', 'review_note', 'client_uuid', 'handed_at', 'reviewed_at',
    ];

    protected function casts(): array
    {
        return [
            'expected_amount' => 'integer',
            'handed_amount' => 'integer',
            'difference' => 'integer',
            'handed_at' => 'datetime',
            'reviewed_at' => 'datetime',
        ];
    }

    public function collector()
    {
        return $this->belongsTo(User::class, 'collector_id');
    }

    public function verifier()
    {
        return $this->belongsTo(User::class, 'verified_by');
    }

    public function payments()
    {
        return $this->hasMany(CashPayment::class, 'cash_handover_id');
    }
}
