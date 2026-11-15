<?php

namespace App\Models;

use App\Models\Concerns\BelongsToTenant;
use Illuminate\Database\Eloquent\Model;

class LetterTemplateVersion extends Model
{
    use BelongsToTenant;

    protected $fillable = [
        'tenant_id', 'letter_template_id', 'version', 'status', 'schema', 'layout',
        'number_format', 'approved_at', 'approved_by', 'created_by',
    ];

    protected function casts(): array
    {
        return [
            'schema' => 'array',
            'layout' => 'array',
            'approved_at' => 'datetime',
        ];
    }

    protected static function booted(): void
    {
        // Versi yang sudah disetujui tidak boleh diubah atau dihapus.
        static::updating(function ($model) {
            if ($model->getOriginal('status') === 'approved') {
                throw new \LogicException('Versi yang sudah disetujui tidak dapat diubah.');
            }
        });

        static::deleting(function ($model) {
            if ($model->status === 'approved') {
                throw new \LogicException('Versi yang sudah disetujui tidak dapat dihapus.');
            }
        });
    }
}
