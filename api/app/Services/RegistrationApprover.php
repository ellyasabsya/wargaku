<?php

namespace App\Services;

use App\Mail\AccountApproved;
use App\Models\Plan;
use App\Models\Registration;
use App\Models\Subscription;
use App\Models\Tenant;
use App\Models\User;
use App\Support\Notify;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Mail;
use Illuminate\Support\Str;
use Spatie\Permission\Models\Role;

class RegistrationApprover
{
    /**
     * Buat tenant, akun pengurus, dan langganan. Melempar RuntimeException kalau tidak bisa.
     * @return array{password:string, plan:Plan, email_sent:bool, registration:Registration}
     */
    public function approve(Registration $registration, ?string $startsAt = null, ?string $notes = null): array
    {
        if ($registration->status !== 'pending') {
            throw new \RuntimeException('Pendaftaran ini sudah diproses.');
        }
        if (User::where('email', $registration->email)->exists()) {
            throw new \RuntimeException('Email pendaftar sudah dipakai akun lain.');
        }

        $plan = $registration->plan
            ?? Plan::where('is_active', true)->orderBy('sort_order')->orderBy('id')->first();
        if (! $plan) {
            throw new \RuntimeException('Belum ada paket aktif. Buat paket terlebih dahulu.');
        }

        $password = Str::random(10);
        $role = Role::firstOrCreate(['name' => 'pengurus', 'guard_name' => 'web']);
        app(\Spatie\Permission\PermissionRegistrar::class)->forgetCachedPermissions();

        DB::transaction(function () use ($registration, $startsAt, $notes, $password, $plan, $role) {
            // Kunci baris pendaftaran supaya dua proses bersamaan tidak membuat dua akun
            if (Registration::whereKey($registration->id)->lockForUpdate()->value('status') !== 'pending') {
                throw new \RuntimeException('Pendaftaran ini sudah diproses.');
            }

            $tenant = Tenant::create([
                'name' => $registration->organization_name,
                'slug' => $this->uniqueSlug($registration->organization_name),
                'status' => 'active',
                'rt_number' => $registration->rt_number,
                'rw_number' => $registration->rw_number,
                'address' => $registration->address,
                'village' => $registration->village,
                'district' => $registration->district,
                'city' => $registration->city,
                'province' => $registration->province,
                'postal_code' => $registration->postal_code,
            ]);

            $user = User::create([
                'tenant_id' => $tenant->id,
                'name' => $registration->contact_name,
                'email' => $registration->email,
                'password' => $password,
            ]);
            $user->assignRole($role);
            $user->forceFill(['must_change_password' => true])->save();

            $start = $startsAt ? Carbon::parse($startsAt)->startOfDay() : now();
            $end = match ($plan->billing_period) {
                'monthly' => $start->copy()->addMonth(),
                'yearly' => $start->copy()->addYear(),
                default => null,
            };

            Subscription::create([
                'tenant_id' => $tenant->id,
                'plan_id' => $plan->id,
                'status' => 'active',
                'starts_at' => $start,
                'ends_at' => $end,
            ]);

            $registration->update([
                'plan_id' => $plan->id,
                'status' => 'approved',
                'tenant_id' => $tenant->id,
                'admin_notes' => $notes,
                'processed_at' => now(),
            ]);
        });

        $registration = $registration->fresh('plan');

        $emailSent = false;
        try {
            Mail::to($registration->email)->send(new AccountApproved(
                $registration->contact_name,
                $registration->organization_name,
                $plan->name,
                $registration->email,
                $password,
                rtrim((string) env('FRONTEND_URL', config('app.url')), '/') . '/login'
            ));
            $emailSent = true;
        } catch (\Throwable $e) {
            report($e);
        }

        try {
            Notify::toTenant($registration->tenant_id, 'Pendaftaran disetujui',
                'Akun RT ' . $registration->organization_name . ' sudah aktif. Selamat datang di Wargaku.', '/dashboard', 'success');
            Notify::toTenant($registration->tenant_id, 'Segera ganti password',
                'Password Anda masih sementara dari email atau WhatsApp. Ganti sekarang lewat menu Profil Saya demi keamanan akun.', '/profil', 'warning');
        } catch (\Throwable $e) {
            report($e);
        }

        return ['password' => $password, 'plan' => $plan, 'email_sent' => $emailSent, 'registration' => $registration];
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
