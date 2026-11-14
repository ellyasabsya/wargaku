<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class Feature extends Model
{
    protected $fillable = ['key', 'label', 'description', 'limit_unit', 'limit_label', 'sort_order'];

    public function plans()
    {
        return $this->belongsToMany(Plan::class)->withPivot('quota');
    }
}
