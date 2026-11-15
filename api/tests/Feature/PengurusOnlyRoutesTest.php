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

class PengurusOnlyRoutesTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();

        // Menguji gerbang role saja, bukan paket langganan.
        $this->withoutMiddleware([
            EnsureSubscriptionActive::class,
            EnsureFeature::class,
        ]);
    }

    private function userWithRole(string $role): User
    {
        $tenant = Tenant::create([
            'name' => 'RT Uji ' . $role,
            'slug' => 'rt-uji-' . $role,
            'status' => 'active',
        ]);

        $user = User::create([
            'tenant_id' => $tenant->id,
            'name' => ucfirst($role),
            'email' => $role . '@uji.test',
            'password' => 'password123',
        ]);

        Role::firstOrCreate(['name' => $role, 'guard_name' => 'web']);
        $user->assignRole($role);

        return $user;
    }

    public function test_warga_is_forbidden_on_pengurus_routes(): void
    {
        Sanctum::actingAs($this->userWithRole('warga'));

        $this->getJson('/api/households')->assertStatus(403)
            ->assertJson(['message' => 'Akses khusus pengurus.']);
        $this->postJson('/api/households', [])->assertStatus(403);
        $this->getJson('/api/letters')->assertStatus(403);
        $this->postJson('/api/letters', [])->assertStatus(403);
        $this->getJson('/api/dues')->assertStatus(403);
        $this->postJson('/api/ocr/scan', [])->assertStatus(403);
    }

    public function test_pengurus_can_open_pengurus_routes(): void
    {
        Sanctum::actingAs($this->userWithRole('pengurus'));

        $this->getJson('/api/households')->assertStatus(200);
        $this->getJson('/api/letters')->assertStatus(200);
    }

    public function test_ocr_is_disabled_and_returns_501(): void
    {
        Sanctum::actingAs($this->userWithRole('pengurus'));

        $this->postJson('/api/ocr/scan', [])->assertStatus(501);
    }
}
