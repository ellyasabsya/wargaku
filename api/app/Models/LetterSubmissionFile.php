<?php

namespace App\Models;

use App\Models\Concerns\BelongsToTenant;
use Illuminate\Database\Eloquent\Model;

class LetterSubmissionFile extends Model
{
    use BelongsToTenant;

    protected $fillable = [
        'tenant_id', 'letter_submission_id', 'field_key', 'original_name', 'path', 'mime', 'size',
    ];

    protected $hidden = ['path'];
}
