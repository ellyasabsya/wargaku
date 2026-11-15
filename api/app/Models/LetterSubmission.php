<?php

namespace App\Models;

use App\Models\Concerns\BelongsToTenant;
use Illuminate\Database\Eloquent\Model;

class LetterSubmission extends Model
{
    use BelongsToTenant;

    protected $fillable = [
        'tenant_id', 'letter_template_id', 'letter_template_version_id', 'submission_number',
        'public_token', 'status', 'data', 'nik', 'applicant_name', 'review_note',
        'resident_id', 'submitted_ip',
    ];

    protected $hidden = ['public_token', 'submitted_ip'];

    protected function casts(): array
    {
        return ['data' => 'array'];
    }

    public function files()
    {
        return $this->hasMany(LetterSubmissionFile::class);
    }
}
