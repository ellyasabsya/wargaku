<?php

namespace App\Http\Middleware;

use App\Services\EntitlementService;
use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

class EnsureFeature
{
    public function handle(Request $request, Closure $next, string ...$features): Response
    {
        $user = $request->user();

        if ($user && $user->hasRole('super_admin')) {
            return $next($request);
        }

        $entitlements = app(EntitlementService::class)->forTenant($user?->tenant_id);

        foreach ($features as $feature) {
            if (! isset($entitlements[$feature])) {
                abort(403, 'Fitur ini tidak termasuk dalam paket langganan Anda.');
            }
        }

        return $next($request);
    }
}
