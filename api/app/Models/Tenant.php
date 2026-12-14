<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;

class Tenant extends Model
{
    use HasFactory;

    protected $fillable = [
        'name',
        'slug',
        'status',
        'rt_number',
        'rw_number',
        'address',
        'village',
        'district',
        'city',
        'province',
        'postal_code',
        'signer_name',
        'signer_title',
        'rw_signer_name',
        'rw_signer_title',
        'letterhead_style',
    ];

    protected function casts(): array
    {
        return ['letterhead_style' => 'array'];
    }

    public function units()
    {
        return $this->hasMany(NeighborhoodUnit::class);
    }
}
