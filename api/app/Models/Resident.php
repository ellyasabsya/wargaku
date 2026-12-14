<?php

namespace App\Models;

use App\Models\Concerns\BelongsToTenant;
use App\Models\Concerns\BelongsToTenantHousehold;
use Illuminate\Database\Eloquent\Model;

class Resident extends Model
{
    use BelongsToTenant, BelongsToTenantHousehold;

    protected $fillable = [
        'tenant_id',
        'household_id',
        'nik',
        'name',
        'relation', // status hubungan dalam keluarga
        'gender',
        'birth_place',
        'birth_date',
        'religion',
        'education',
        'occupation',
        'blood_type',
        'marital_status',
        'marriage_date',
        'citizenship',
        'passport_number',
        'kitas_number',
        'father_name',
        'mother_name',
        'housing_status',
        'ktp_status',
        'resident_status',
        'move_date',
        'move_destination',
    ];

    protected function casts(): array
    {
        return [
            'birth_date' => 'date:Y-m-d',
            'marriage_date' => 'date:Y-m-d',
            'move_date' => 'date:Y-m-d',
        ];
    }
}
