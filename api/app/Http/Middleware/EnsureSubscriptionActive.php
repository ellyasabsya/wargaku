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

        $sub = Subscription::where('tenant_id', $user->tenant_id)->where('status', 'active')->latest('id')->first();

        if ($sub && $sub->isExpired()) {
            return response()->json([
                'code' => 'subscription_expired',
                'message' => 'Langganan telah berakhir. Silakan perpanjang untuk melanjutkan.',
            ], 402);
        }

        return $next($request);
    }
}
