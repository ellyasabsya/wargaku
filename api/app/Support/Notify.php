<?php

namespace App\Support;

use App\Models\User;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;

class Notify
{
    private static function usersWithRole(string $role, $tenantId = null)
    {
        try {
            $q = User::role($role);
            if ($tenantId) {
                $q->where('tenant_id', $tenantId);
            }

            return $q->get();
        } catch (\Throwable $e) {
            return collect();
        }
    }

    public static function toUser($user, string $title, string $body, ?string $to = null, string $kind = 'info', ?string $dedupe = null): void
    {
        if (! $user) {
            return;
        }
        $key = $dedupe ? $dedupe . ':' . $user->getKey() : null;

        if ($key && DB::table('notifications')->where('data', 'like', '%"key":"' . $key . '"%')->exists()) {
            return;
        }

        DB::table('notifications')->insert([
            'id' => (string) Str::uuid(),
            'type' => 'app',
            'notifiable_type' => get_class($user),
            'notifiable_id' => $user->getKey(),
            'data' => json_encode(['title' => $title, 'body' => $body, 'to' => $to, 'kind' => $kind, 'key' => $key]),
            'read_at' => null,
            'created_at' => now(),
            'updated_at' => now(),
        ]);
    }

    public static function toAdmins(string $title, string $body, ?string $to = null, string $kind = 'info', ?string $dedupe = null): void
    {
        foreach (self::usersWithRole('super_admin') as $u) {
            self::toUser($u, $title, $body, $to, $kind, $dedupe);
        }
    }

    public static function toTenant($tenantId, string $title, string $body, ?string $to = null, string $kind = 'info', ?string $dedupe = null): void
    {
        if (! $tenantId) {
            return;
        }
        foreach (self::usersWithRole('pengurus', $tenantId) as $u) {
            self::toUser($u, $title, $body, $to, $kind, $dedupe);
        }
    }
}
