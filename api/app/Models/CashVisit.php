<?php

namespace App\Models;

use App\Models\Concerns\BelongsToTenant;
use App\Models\Concerns\BelongsToTenantHousehold;
use Illuminate\Database\Eloquent\Model;

class CashVisit extends Model
{
    use BelongsToTenant, BelongsToTenantHousehold;

    protected $fillable = [
        'tenant_id', 'household_id', 'period_year', 'period_month',
        'visited_by', 'outcome', 'note', 'client_uuid', 'visited_at',
    ];

    protected function casts(): array
    {
        return [
            'period_year' => 'integer',
            'period_month' => 'integer',
            'visited_at' => 'datetime',
        ];
    }

    public function household()
    {
        return $this->belongsTo(Household::class);
    }

    public function visitor()
    {
        return $this->belongsTo(User::class, 'visited_by');
    }
}
