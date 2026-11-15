<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Registration;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;

class RegistrationController extends Controller
{
    public function store(Request $request)
    {
        $data = $request->validate([
            'organization_name' => 'required|string|max:255',
            'rt_number' => 'required|string|max:10',
            'rw_number' => 'required|string|max:10',
            'address' => 'required|string',
            'village' => 'required|string|max:100',
            'district' => 'required|string|max:100',
            'city' => 'required|string|max:100',
            'province' => 'required|string|max:100',
            'postal_code' => 'required|digits:5',
            'contact_name' => 'required|string|max:255',
            'email' => [
                'required', 'email', 'max:255',
                'unique:users,email',
                Rule::unique('registrations', 'email')->where('status', 'pending'),
            ],
            'phone' => 'required|string|max:30',
            'plan_id' => [
                'nullable',
                Rule::exists('plans', 'id')->where('is_active', true),
            ],
        ], [
            'email.unique' => 'Email ini sudah terdaftar atau pendaftarannya sedang menunggu persetujuan.',
        ]);

        $registration = Registration::create($data + ['status' => 'pending']);

        try {
            \App\Support\Notify::toAdmins(
                'Pendaftaran baru',
                $registration->organization_name . ' (RT ' . $registration->rt_number . ' / RW ' . $registration->rw_number . ') mendaftar.',
                '/admin/pendaftaran',
                'info'
            );
        } catch (\Throwable $e) {
            report($e);
        }

        return response()->json([
            'message' => 'Pendaftaran berhasil dikirim. Admin akan menghubungi Anda setelah pendaftaran diperiksa.',
            'id' => $registration->id,
            'token' => $registration->public_token,
        ], 201);
    }
}
