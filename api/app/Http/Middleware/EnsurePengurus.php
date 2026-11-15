<?php

namespace App\Http\Middleware;

use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

class EnsurePengurus
{
    public function handle(Request $request, Closure $next): Response
    {
        $user = $request->user();

        if (! $user || ! $user->hasAnyRole(['pengurus', 'super_admin'])) {
            abort(403, 'Akses khusus pengurus.');
        }

        return $next($request);
    }
}
