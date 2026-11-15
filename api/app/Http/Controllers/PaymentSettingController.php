<?php

namespace App\Http\Controllers;

use App\Models\AppSetting;
use Illuminate\Http\Request;

class PaymentSettingController extends Controller
{
    private function data(): array
    {
        return [
            'online_enabled' => AppSetting::getBool('payment_online_enabled', true),
            'manual_enabled' => AppSetting::getBool('payment_manual_enabled', false),
            'bank_name' => AppSetting::get('payment_bank_name'),
            'bank_account_number' => AppSetting::get('payment_bank_account_number'),
            'bank_account_holder' => AppSetting::get('payment_bank_account_holder'),
            'manual_instructions' => AppSetting::get('payment_manual_instructions'),
        ];
    }

    // Semua user login boleh melihat metode yang tersedia (dipakai saat berlangganan)
    public function show()
    {
        return response()->json($this->data());
    }

    // Hanya super admin yang boleh mengubah
    public function update(Request $request)
    {
        abort_unless($request->user()->hasRole('super_admin'), 403, 'Hanya Super Admin yang boleh mengubah pengaturan ini.');

        $v = $request->validate([
            'online_enabled' => 'required|boolean',
            'manual_enabled' => 'required|boolean',
            'bank_name' => 'required_if:manual_enabled,true|nullable|string|max:100',
            'bank_account_number' => 'required_if:manual_enabled,true|nullable|string|max:50',
            'bank_account_holder' => 'required_if:manual_enabled,true|nullable|string|max:100',
            'manual_instructions' => 'nullable|string|max:1000',
        ]);

        if (!$v['online_enabled'] && !$v['manual_enabled']) {
            return response()->json([
                'message' => 'Minimal satu metode pembayaran harus aktif.',
            ], 422);
        }

        AppSetting::set('payment_online_enabled', $v['online_enabled']);
        AppSetting::set('payment_manual_enabled', $v['manual_enabled']);
        AppSetting::set('payment_bank_name', $v['bank_name'] ?? null);
        AppSetting::set('payment_bank_account_number', $v['bank_account_number'] ?? null);
        AppSetting::set('payment_bank_account_holder', $v['bank_account_holder'] ?? null);
        AppSetting::set('payment_manual_instructions', $v['manual_instructions'] ?? null);

        return response()->json($this->data());
    }
}
