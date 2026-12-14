<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class Withdrawal extends Model
{
    protected $fillable = ['amount', 'bank_name', 'account_number', 'account_holder', 'note', 'withdrawn_at', 'created_by'];

    protected function casts(): array
    {
        return ['withdrawn_at' => 'date'];
    }
}
