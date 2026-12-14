<?php

namespace App\Http\Controllers;

use App\Models\AppSetting;
use Illuminate\Http\Request;

class SupportContactController extends Controller
{
    public function show()
    {
        return response()->json(['whatsapp' => AppSetting::get('support_whatsapp')]);
    }

    public function update(Request $request)
    {
        abort_unless($request->user()->hasRole('super_admin'), 403, 'Hanya Super Admin yang boleh mengubah nomor ini.');

        $v = $request->validate(['whatsapp' => ['nullable', 'string', 'max:30']]);
        $no = preg_replace('/\D/', '', $v['whatsapp'] ?? '');
        if (str_starts_with($no, '0')) {
            $no = '62' . substr($no, 1);
        } elseif (str_starts_with($no, '8')) {
            $no = '62' . $no;
        }
        abort_if($no !== '' && (strlen($no) < 10 || strlen($no) > 15), 422, 'Nomor WhatsApp tidak valid.');

        AppSetting::set('support_whatsapp', $no !== '' ? $no : null);

        return $this->show();
    }
}
