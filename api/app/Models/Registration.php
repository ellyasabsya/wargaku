<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class Registration extends Model
{
    protected $fillable = [
        'plan_id', 'tenant_id', 'organization_name', 'rt_number', 'rw_number',
        'address',
        'village',
        'district',
        'city',
        'province',
        'postal_code', 'contact_name', 'email', 'phone', 'status',
        'admin_notes', 'processed_at',
    ];

    protected function casts(): array
    {
        return ['processed_at' => 'datetime'];
    }

    public function plan()
    {
        return $this->belongsTo(Plan::class);
    }

    public function tenant()
    {
        return $this->belongsTo(Tenant::class);
    }

    public function payments()
    {
        return $this->hasMany(Payment::class);
    }

    protected static function booted(): void
    {
        static::creating(function ($registration) {
            if (empty($registration->public_token)) {
                $registration->public_token = \Illuminate\Support\Str::random(40);
            }
        });
    }
}
