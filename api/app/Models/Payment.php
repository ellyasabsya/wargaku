<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class Payment extends Model
{
    protected $fillable = [
        'registration_id', 'subscription_id', 'order_id', 'amount', 'method', 'status',
        'snap_token', 'gateway_payload', 'paid_at',
        'proof_path', 'admin_note', 'confirmed_by', 'confirmed_at',
    ];

    protected $hidden = ['proof_path'];

    protected $appends = ['has_proof'];

    protected function casts(): array
    {
        return [
            'gateway_payload' => 'array',
            'paid_at' => 'datetime',
            'confirmed_at' => 'datetime',
        ];
    }

    public function getHasProofAttribute(): bool
    {
        return ! empty($this->proof_path);
    }

    public function registration()
    {
        return $this->belongsTo(Registration::class);
    }

    public function subscription()
    {
        return $this->belongsTo(Subscription::class);
    }
}
