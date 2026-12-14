<?php

namespace App\Models;

use App\Models\Concerns\BelongsToTenant;
use Illuminate\Database\Eloquent\Model;

class LetterTemplate extends Model
{
    use BelongsToTenant;

    protected $fillable = ['tenant_id', 'name', 'letter_type', 'status', 'active_version_id'];

    public const BUILTIN_TYPES = ['keterangan_standar', 'pengalaman_kerja', 'domisili'];

    protected $appends = ['is_builtin'];

    public function getIsBuiltinAttribute(): bool
    {
        return in_array($this->letter_type, self::BUILTIN_TYPES, true);
    }

    public function versions()
    {
        return $this->hasMany(LetterTemplateVersion::class)->orderByDesc('version');
    }
}
