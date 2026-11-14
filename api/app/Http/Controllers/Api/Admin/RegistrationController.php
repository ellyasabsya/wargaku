<?php

namespace App\Http\Controllers\Api\Admin;

use App\Http\Controllers\Controller;
use App\Models\Plan;
use App\Models\Registration;
use App\Models\Subscription;
use App\Models\Tenant;
use App\Models\User;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Spatie\Permission\Models\Role;

class RegistrationController extends Controller
{
    public function index(Request $request)
    {
        $items = Registration::with('plan')
            ->when($request->query('status'), fn ($q, $s) => $q->where('status', $s))
            ->latest()
            ->get();

        return response()->json($items);
    }

    public function approve(Request $request, Registration $registration)
    {
        $request->validate(['admin_notes' => 'nullable|string']);

        if ($registration->status !== 'pending') {
            return response()->json(['message' => 'Pendaftaran ini sudah diproses.'], 422);
        }

        if (User::where('email', $registration->email)->exists()) {
            return response()->json(['message' => 'Email pendaftar sudah dipakai akun lain.'], 422);
        }

        $plan = $registration->plan
            ?? Plan::where('is_active', true)->orderBy('sort_order')->orderBy('id')->first();

        if (! $plan) {
            return response()->json(['message' => 'Belum ada paket aktif. Buat paket terlebih dahulu.'], 422);
        }

        $password = Str::random(10);

        DB::transaction(function () use ($registration, $request, $password, $plan) {
            $tenant = Tenant::create([
                'name' => $registration->organization_name,
                'slug' => $this->uniqueSlug($registration->organization_name),
                'status' => 'active',
            ]);

            $user = User::create([
                'tenant_id' => $tenant->id,
                'name' => $registration->contact_name,
                'email' => $registration->email,
                'password' => $password,
            ]);

            Role::firstOrCreate(['name' => 'pengurus']);
            $user->assignRole('pengurus');

            Subscription::create([
                'tenant_id' => $tenant->id,
                'plan_id' => $plan->id,
                'status' => 'active',
                'starts_at' => now(),
                'ends_at' => null,
            ]);

            $registration->update([
                'plan_id' => $plan->id,
                'status' => 'approved',
                'tenant_id' => $tenant->id,
                'admin_notes' => $request->input('admin_notes'),
                'processed_at' => now(),
            ]);
        });

        return response()->json([
            'registration' => $registration->fresh('plan'),
            'credentials' => [
                'email' => $registration->email,
                'password' => $password,
            ],
        ]);
    }

    public function reject(Request $request, Registration $registration)
    {
        $data = $request->validate(['admin_notes' => 'required|string']);

        if ($registration->status !== 'pending') {
            return response()->json(['message' => 'Pendaftaran ini sudah diproses.'], 422);
        }

        $registration->update([
            'status' => 'rejected',
            'admin_notes' => $data['admin_notes'],
            'processed_at' => now(),
        ]);

        return response()->json($registration->fresh('plan'));
    }

    private function uniqueSlug(string $name): string
    {
        $base = Str::slug($name) ?: 'rt';
        $slug = $base;
        $i = 2;

        while (Tenant::where('slug', $slug)->exists()) {
            $slug = $base . '-' . $i++;
        }

        return $slug;
    }
}
