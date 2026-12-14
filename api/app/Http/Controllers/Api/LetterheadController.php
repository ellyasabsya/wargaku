<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Tenant;
use Illuminate\Http\Request;

class LetterheadController extends Controller
{
    private const FIELDS = [
        'rt_number', 'rw_number', 'address', 'village', 'district', 'city', 'province',
        'postal_code', 'signer_name', 'signer_title', 'rw_signer_name', 'rw_signer_title',
    ];

    // Wajib terisi sebelum surat boleh terbit.
    public const REQUIRED = ['rt_number', 'rw_number', 'address', 'signer_name', 'rw_signer_name'];

    private function tenant(Request $request): Tenant
    {
        abort_if((int) $request->user()->tenant_id <= 0, 403, 'Akun belum terhubung dengan organisasi.');

        return Tenant::findOrFail($request->user()->tenant_id);
    }

    private function payload(Tenant $tenant): array
    {
        $missing = array_values(array_filter(self::REQUIRED, fn ($f) => blank($tenant->{$f})));

        return [
            'letterhead' => ['name' => $tenant->name] + $tenant->only(self::FIELDS),
            'style' => \App\Support\KopStyle::resolve($tenant->letterhead_style),
            'complete' => $missing === [],
            'missing' => $missing,
        ];
    }

    public function show(Request $request)
    {
        return response()->json($this->payload($this->tenant($request)));
    }

    public function update(Request $request)
    {
        $tenant = $this->tenant($request);

        $data = $request->validate([
            'rt_number' => 'sometimes|nullable|string|max:10',
            'rw_number' => 'sometimes|nullable|string|max:10',
            'address' => 'sometimes|nullable|string|max:255',
            'village' => 'sometimes|nullable|string|max:100',
            'district' => 'sometimes|nullable|string|max:100',
            'city' => 'sometimes|nullable|string|max:100',
            'province' => 'sometimes|nullable|string|max:100',
            'postal_code' => 'sometimes|nullable|string|max:10',
            'signer_name' => 'sometimes|nullable|string|max:120',
            'signer_title' => 'sometimes|nullable|string|max:120',
            'rw_signer_name' => 'sometimes|nullable|string|max:120',
            'rw_signer_title' => 'sometimes|nullable|string|max:120',
            'style' => 'sometimes|array',
        ]);

        $tenant->update(array_intersect_key($data, array_flip(self::FIELDS)));

        if (array_key_exists('style', $data)) {
            $tenant->update(['letterhead_style' => \App\Support\KopStyle::resolve($data['style'])]);
        }

        return response()->json($this->payload($tenant->fresh()));
    }
}
