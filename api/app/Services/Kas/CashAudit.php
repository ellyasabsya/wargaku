<?php

namespace App\Services\Kas;

use App\Models\CashAuditLog;
use App\Models\User;
use Illuminate\Database\Eloquent\Model;

final class CashAudit
{
    public static function log(User $actor, string $action, ?Model $subject = null, array $payload = []): void
    {
        CashAuditLog::create([
            'user_id' => $actor->id,
            'action' => $action,
            'subject_type' => $subject ? class_basename($subject) : null,
            'subject_id' => $subject?->getKey(),
            'payload' => $payload ?: null,
        ]);
    }
}
