<?php

namespace App\Models;

use App\Models\Concerns\BelongsToTenant;
use Illuminate\Database\Eloquent\Model;

class CashFund extends Model
{
    use BelongsToTenant;

    protected $fillable = ['tenant_id', 'name', 'amount', 'starts_on', 'is_active'];

    protected function casts(): array
    {
        return [
            'amount' => 'integer',
            'starts_on' => 'date:Y-m-d',
            'is_active' => 'boolean',
        ];
    }

    public function bills()
    {
        return $this->hasMany(CashBill::class);
    }
}
