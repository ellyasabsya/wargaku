<?php

namespace App\Models;

use App\Models\Concerns\BelongsToTenant;
use Illuminate\Database\Eloquent\Model;

// Catatan audit hanya boleh ditambah, tidak boleh diubah atau dihapus.
class CashAuditLog extends Model
{
    use BelongsToTenant;

    public $timestamps = false;

    protected $fillable = ['tenant_id', 'user_id', 'action', 'subject_type', 'subject_id', 'payload'];

    protected function casts(): array
    {
        return ['payload' => 'array', 'created_at' => 'datetime'];
    }

    protected static function booted(): void
    {
        static::updating(fn () => throw new \LogicException('Catatan audit tidak boleh diubah.'));
        static::deleting(fn () => throw new \LogicException('Catatan audit tidak boleh dihapus.'));
    }
}
