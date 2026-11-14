<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class FeatureUsage extends Model
{
    protected $fillable = ['tenant_id', 'feature_key', 'period', 'used'];
}
