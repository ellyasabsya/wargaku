<?php

namespace Tests\Feature;

use App\Http\Middleware\EnsureFeature;
use App\Http\Middleware\EnsureSubscriptionActive;
use App\Models\Tenant;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Laravel\Sanctum\Sanctum;
use Spatie\Permission\Models\Role;
use Tests\TestCase;

class LetterheadTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        $this->withoutMiddleware([EnsureSubscriptionActive::class, EnsureFeature::class]);
    }

    private function makeUser(string $role, string $suffix): User
    {
        $tenant = Tenant::create(['name' => 'RT ' . $suffix, 'slug' => 'rt-' . $suffix, 'status' => 'active']);
        $user = User::create([
            'tenant_id' => $tenant->id,
            'name' => ucfirst($role) . ' ' . $suffix,
            'email' => $role . '-' . $suffix . '@uji.test',
            'password' => 'password123',
        ]);
        Role::firstOrCreate(['name' => $role, 'guard_name' => 'web']);
        $user->assignRole($role);

        return $user;
    }

    public function test_show_reports_missing_and_update_completes(): void
    {
        Sanctum::actingAs($this->makeUser('pengurus', 'a'));

        $this->getJson('/api/letterhead')
            ->assertStatus(200)
            ->assertJsonPath('complete', false)
            ->assertJsonPath('missing.0', 'rt_number');

        $this->putJson('/api/letterhead', [
            'rt_number' => '003', 'rw_number' => '002', 'address' => 'Jl. Uji 1',
            'signer_name' => 'Pak RT', 'signer_title' => 'Ketua RT 003',
            'rw_signer_name' => 'Pak RW', 'rw_signer_title' => 'Ketua RW 002',
        ])->assertStatus(200)->assertJsonPath('complete', true)->assertJsonPath('missing', []);

        $this->getJson('/api/letterhead')->assertJsonPath('letterhead.rw_signer_name', 'Pak RW');
    }

    public function test_warga_is_forbidden(): void
    {
        Sanctum::actingAs($this->makeUser('warga', 'w'));

        $this->getJson('/api/letterhead')->assertStatus(403);
        $this->putJson('/api/letterhead', ['signer_name' => 'X'])->assertStatus(403);
    }

    public function test_update_only_touches_own_tenant(): void
    {
        $a = $this->makeUser('pengurus', 'a');
        $b = $this->makeUser('pengurus', 'b');

        Sanctum::actingAs($a);
        $this->putJson('/api/letterhead', ['signer_name' => 'Pak A'])->assertStatus(200);

        $this->assertSame('Pak A', Tenant::find($a->tenant_id)->signer_name);
        $this->assertNull(Tenant::find($b->tenant_id)->signer_name);
    }
}
