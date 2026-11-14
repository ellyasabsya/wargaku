<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class Plan extends Model
{
    protected $fillable = [
        'name', 'slug', 'description', 'price', 'billing_period',
        'highlights', 'is_active', 'is_featured', 'sort_order',
    ];

    protected function casts(): array
    {
        return [
            'highlights' => 'array',
            'is_active' => 'boolean',
            'is_featured' => 'boolean',
        ];
    }

    public function features()
    {
        return $this->belongsToMany(Feature::class)
            ->withPivot('quota')
            ->orderBy('features.sort_order');
    }

    public function subscriptions()
    {
        return $this->hasMany(Subscription::class);
    }

    public function registrations()
    {
        return $this->hasMany(Registration::class);
    }
}
