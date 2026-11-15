<?php

namespace App\Models;

use App\Models\Concerns\BelongsToTenant;
use Illuminate\Database\Eloquent\Model;

class CashExpense extends Model
{
    use BelongsToTenant;

    protected $fillable = [
        'tenant_id', 'amount', 'category', 'spent_on', 'description', 'recorded_by',
        'proof_path', 'voided_at', 'voided_by', 'void_reason',
    ];

    protected function casts(): array
    {
        return [
            'amount' => 'integer',
            'spent_on' => 'date:Y-m-d',
            'voided_at' => 'datetime',
        ];
    }

    public function recorder()
    {
        return $this->belongsTo(User::class, 'recorded_by');
    }
}
