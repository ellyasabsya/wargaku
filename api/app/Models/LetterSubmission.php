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
        'resident_id', 'submitted_ip', 'letter_number', 'verification_code',
        'approved_at', 'approved_by', 'pdf_path',
    ];

    protected $hidden = ['public_token', 'submitted_ip', 'pdf_path'];

    protected function casts(): array
    {
        return ['data' => 'array', 'approved_at' => 'datetime'];
    }

    public function template()
    {
        return $this->belongsTo(LetterTemplate::class, 'letter_template_id');
    }

    public function files()
    {
        return $this->hasMany(LetterSubmissionFile::class);
    }
}
