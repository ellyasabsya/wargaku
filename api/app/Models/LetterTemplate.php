<?php

namespace App\Models;

use App\Models\Concerns\BelongsToTenant;
use Illuminate\Database\Eloquent\Model;

class LetterTemplate extends Model
{
    use BelongsToTenant;

    protected $fillable = ['tenant_id', 'name', 'letter_type', 'status', 'active_version_id'];

    public function versions()
    {
        return $this->hasMany(LetterTemplateVersion::class)->orderByDesc('version');
    }
}
