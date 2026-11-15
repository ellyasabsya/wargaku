<?php

namespace Tests\Feature\Kas;

use App\Models\CashBill;
use App\Models\CashFund;
use App\Models\Household;
use App\Models\Plan;
use App\Models\Subscription;
use App\Models\Tenant;
use App\Models\User;
use App\Support\TenantContext;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Spatie\Permission\Models\Role;

trait KasHelpers
{
    protected function makeTenant(string $name = 'Organisasi A', bool $withFeature = true): Tenant
    {
        $tenant = Tenant::create([
            'name' => $name,
            'slug' => Str::slug($name) . '-' . Str::random(5),
            'status' => 'active',
        ]);

        if ($withFeature) {
            $plan = Plan::create([
                'name' => 'Paket Uji',
                'slug' => 'uji-' . Str::random(5),
                'description' => 'Paket untuk pengujian',
                'billing_period' => 'monthly',
                'highlights' => [],
                'is_active' => true,
                'is_featured' => false,
                'sort_order' => 1,
            ]);

            DB::table('features')->updateOrInsert(
                ['key' => 'keuangan'],
                ['label' => 'Keuangan', 'sort_order' => 5, 'created_at' => now(), 'updated_at' => now()]
            );
            DB::table('feature_plan')->insert([
                'plan_id' => $plan->id,
                'feature_id' => DB::table('features')->where('key', 'keuangan')->value('id'),
                'quota' => null,
            ]);

            Subscription::create([
                'tenant_id' => $tenant->id,
                'plan_id' => $plan->id,
                'status' => 'active',
                'starts_at' => now()->subDay(),
                'ends_at' => now()->addMonth(),
            ]);
        }

        return $tenant;
    }

    protected function makeUser(?Tenant $tenant, string $role): User
    {
        Role::firstOrCreate(['name' => $role, 'guard_name' => 'web']);

        $user = User::create([
            'tenant_id' => $tenant?->id,
            'name' => ucfirst($role),
            'email' => Str::random(10) . '@uji.test',
            'password' => 'password123',
        ]);
        $user->assignRole($role);

        return $user;
    }

    protected function inTenant(Tenant $tenant, callable $fn)
    {
        $context = app(TenantContext::class);
        $context->setTenant($tenant->id);

        try {
            return $fn();
        } finally {
            $context->reset();
        }
    }

    protected function makeHousehold(Tenant $tenant, string $name = 'Budi'): Household
    {
        return $this->inTenant($tenant, fn () => Household::create([
            'head_name' => $name,
            'address' => 'Jl. Mawar No. 1',
            'status' => 'verified',
        ]));
    }

    protected function makeFund(Tenant $tenant, int $amount = 50000, array $extra = []): CashFund
    {
        return $this->inTenant($tenant, fn () => CashFund::create($extra + [
            'name' => 'Iuran Bulanan',
            'amount' => $amount,
            'starts_on' => '2026-01-01',
            'is_active' => true,
        ]));
    }

    protected function makeBill(Tenant $tenant, Household $household, CashFund $fund, string $period, string $status = 'unpaid'): CashBill
    {
        [$year, $month] = array_map('intval', explode('-', $period));

        return $this->inTenant($tenant, fn () => CashBill::create([
            'cash_fund_id' => $fund->id,
            'household_id' => $household->id,
            'period_year' => $year,
            'period_month' => $month,
            'amount' => $fund->amount,
            'status' => $status,
        ]));
    }
}
