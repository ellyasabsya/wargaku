<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\TenantInvite;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;

class TenantInviteController extends Controller
{
    private function requireTenant(Request $request): void
    {
        abort_if((int) $request->user()->tenant_id <= 0, 403, 'Akun belum terhubung dengan organisasi.');
    }

    private function payload(?TenantInvite $invite): ?array
    {
        if (! $invite) {
            return null;
        }

        $base = rtrim((string) env('FRONTEND_URL', config('app.url')), '/');

        return [
            'token' => $invite->token,
            'url' => $base . '/surat/' . $invite->token,
            'expires_at' => $invite->expires_at,
            'created_at' => $invite->created_at,
        ];
    }

    public function show(Request $request)
    {
        $this->requireTenant($request);

        return response()->json([
            'invite' => $this->payload(TenantInvite::active()->latest('id')->first()),
        ]);
    }

    public function store(Request $request)
    {
        $this->requireTenant($request);

        $data = $request->validate([
            'expires_in_days' => 'nullable|integer|min:1|max:365',
        ]);

        if (! \App\Models\LetterTemplate::exists()) {
            app(\App\Services\DefaultLetterTemplate::class)->ensureFor((int) $request->user()->tenant_id, $request->user()->id);
        }

        $invite = DB::transaction(function () use ($request, $data) {
            TenantInvite::whereNull('revoked_at')->update(['revoked_at' => now()]);

            return TenantInvite::create([
                'token' => Str::random(48),
                'expires_at' => isset($data['expires_in_days']) ? now()->addDays($data['expires_in_days']) : null,
                'created_by' => $request->user()->id,
            ]);
        });

        return response()->json(['invite' => $this->payload($invite)], 201);
    }

    public function destroy(Request $request)
    {
        $this->requireTenant($request);

        TenantInvite::whereNull('revoked_at')->update(['revoked_at' => now()]);

        return response()->json(['message' => 'Tautan dicabut.']);
    }
}
