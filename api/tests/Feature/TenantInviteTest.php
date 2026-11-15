<?php

namespace Tests\Feature;

use App\Http\Middleware\EnsureFeature;
use App\Http\Middleware\EnsureSubscriptionActive;
use App\Models\Tenant;
use App\Models\TenantInvite;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Laravel\Sanctum\Sanctum;
use Spatie\Permission\Models\Role;
use Tests\TestCase;

class TenantInviteTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();

        $this->withoutMiddleware([
            EnsureSubscriptionActive::class,
            EnsureFeature::class,
        ]);
    }

    private function makeUser(string $role, string $suffix): User
    {
        $tenant = Tenant::create([
            'name' => 'RT ' . $suffix,
            'slug' => 'rt-' . $suffix,
            'status' => 'active',
        ]);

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

    public function test_pengurus_creates_and_reads_invite(): void
    {
        Sanctum::actingAs($this->makeUser('pengurus', 'a'));

        $created = $this->postJson('/api/letter-invite')->assertStatus(201);
        $token = $created->json('invite.token');

        $this->assertSame(48, strlen($token));
        $this->assertStringEndsWith('/surat/' . $token, $created->json('invite.url'));

        $this->getJson('/api/letter-invite')
            ->assertStatus(200)
            ->assertJsonPath('invite.token', $token);
    }

    public function test_new_invite_revokes_the_old_one(): void
    {
        Sanctum::actingAs($this->makeUser('pengurus', 'a'));

        $first = $this->postJson('/api/letter-invite')->json('invite.token');
        $second = $this->postJson('/api/letter-invite')->json('invite.token');

        $this->assertNotSame($first, $second);

        $old = TenantInvite::withoutGlobalScope('tenant')->where('token', $first)->first();
        $this->assertNotNull($old->revoked_at);

        $this->getJson('/api/letter-invite')->assertJsonPath('invite.token', $second);
    }

    public function test_pengurus_can_revoke_invite(): void
    {
        Sanctum::actingAs($this->makeUser('pengurus', 'a'));

        $this->postJson('/api/letter-invite')->assertStatus(201);
        $this->deleteJson('/api/letter-invite')->assertStatus(200);
        $this->getJson('/api/letter-invite')->assertJsonPath('invite', null);
    }

    public function test_expired_invite_is_not_active(): void
    {
        Sanctum::actingAs($this->makeUser('pengurus', 'a'));

        $this->postJson('/api/letter-invite', ['expires_in_days' => 1])->assertStatus(201);

        TenantInvite::withoutGlobalScope('tenant')->update(['expires_at' => now()->subMinute()]);

        $this->getJson('/api/letter-invite')->assertJsonPath('invite', null);
    }

    public function test_warga_is_forbidden(): void
    {
        Sanctum::actingAs($this->makeUser('warga', 'w'));

        $this->getJson('/api/letter-invite')->assertStatus(403);
        $this->postJson('/api/letter-invite')->assertStatus(403);
        $this->deleteJson('/api/letter-invite')->assertStatus(403);
    }

    public function test_invites_are_isolated_between_tenants(): void
    {
        $a = $this->makeUser('pengurus', 'a');
        $b = $this->makeUser('pengurus', 'b');

        Sanctum::actingAs($a);
        $this->postJson('/api/letter-invite')->assertStatus(201);

        Sanctum::actingAs($b);
        $this->getJson('/api/letter-invite')->assertJsonPath('invite', null);
        $this->deleteJson('/api/letter-invite')->assertStatus(200);

        Sanctum::actingAs($a);
        $this->getJson('/api/letter-invite')->assertJsonPath('invite.token', TenantInvite::withoutGlobalScope('tenant')
            ->where('tenant_id', $a->tenant_id)->value('token'));
    }
}
