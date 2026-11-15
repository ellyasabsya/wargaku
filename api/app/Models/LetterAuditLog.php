<?php

namespace App\Models;

use App\Models\Concerns\BelongsToTenant;
use Illuminate\Database\Eloquent\Model;

class LetterAuditLog extends Model
{
    use BelongsToTenant;

    protected $fillable = ['tenant_id', 'user_id', 'action', 'subject_type', 'subject_id', 'meta'];

    protected function casts(): array
    {
        return ['meta' => 'array'];
    }
}
