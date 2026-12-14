<?php

namespace App\Http\Middleware;

use App\Models\Subscription;
use Closure;
use Illuminate\Http\Request;

class EnsureSubscriptionActive
{
    public function handle(Request $request, Closure $next)
    {
        $user = $request->user();

        if (! $user || ! $user->tenant_id || $user->hasRole('super_admin')) {
            return $next($request);
        }

        if ($request->is('api/me', 'api/logout', 'api/profile', 'api/profile/*')) {
            return $next($request);
        }

        // Langganan habis: boleh melihat dan mengunduh, tidak boleh mengubah data
        if (! $request->isMethodSafe() && Subscription::tenantExpired((int) $user->tenant_id)) {
            return response()->json([
                'code' => 'subscription_expired',
                'message' => 'Langganan telah berakhir. Data tetap bisa dilihat dan diunduh, tetapi tidak bisa ditambah atau diubah sebelum diperpanjang.',
            ], 402);
        }

        return $next($request);
    }
}
