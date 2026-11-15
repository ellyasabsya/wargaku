<?php

namespace Tests\Feature;

use App\Http\Middleware\EnsureFeature;
use App\Http\Middleware\EnsureSubscriptionActive;
use App\Models\LetterAuditLog;
use App\Models\LetterTemplateVersion;
use App\Models\Tenant;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Laravel\Sanctum\Sanctum;
use Spatie\Permission\Models\Role;
use Tests\TestCase;

class LetterTemplateTest extends TestCase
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

    private function payload(array $override = []): array
    {
        return array_replace_recursive([
            'name' => 'Surat Domisili',
            'letter_type' => 'domisili',
            'schema' => ['fields' => [
                ['key' => 'nama_lengkap', 'label' => 'Nama lengkap', 'type' => 'text', 'required' => true],
                ['key' => 'nik', 'label' => 'NIK', 'type' => 'text', 'required' => true],
                ['key' => 'keperluan', 'label' => 'Keperluan', 'type' => 'textarea', 'required' => true],
            ]],
            'layout' => ['blocks' => [
                ['type' => 'kop'],
                ['type' => 'title', 'text' => 'SURAT KETERANGAN DOMISILI'],
                ['type' => 'paragraph', 'text' => 'Nomor {{nomor_surat}}. Menerangkan {{nama_lengkap}}, NIK {{nik}}, untuk {{keperluan}}.'],
                ['type' => 'signature'],
            ]],
        ], $override);
    }

    public function test_pengurus_creates_template_with_first_draft_version_and_audit(): void
    {
        Sanctum::actingAs($this->makeUser('pengurus', 'a'));

        $res = $this->postJson('/api/letter-templates', $this->payload())->assertStatus(201);

        $this->assertSame('draft', $res->json('status'));
        $this->assertSame(1, $res->json('versions.0.version'));
        $this->assertSame('draft', $res->json('versions.0.status'));
        $this->assertSame(1, LetterAuditLog::withoutGlobalScope('tenant')->where('action', 'template.created')->count());
    }

    public function test_invalid_field_key_and_missing_options_are_rejected(): void
    {
        Sanctum::actingAs($this->makeUser('pengurus', 'a'));

        $bad = $this->payload();
        $bad['schema']['fields'][0]['key'] = 'Nama Lengkap!';
        $this->postJson('/api/letter-templates', $bad)->assertStatus(422);

        $noOptions = $this->payload();
        $noOptions['schema']['fields'][] = ['key' => 'jk', 'label' => 'Jenis kelamin', 'type' => 'select'];
        $this->postJson('/api/letter-templates', $noOptions)->assertStatus(422);
    }

    public function test_approval_blocks_unknown_placeholder(): void
    {
        Sanctum::actingAs($this->makeUser('pengurus', 'a'));

        $bad = $this->payload();
        $bad['layout']['blocks'][2]['text'] = 'Halo {{tidak_ada}}';
        $t = $this->postJson('/api/letter-templates', $bad)->json();

        $this->postJson("/api/letter-templates/{$t['id']}/versions/{$t['versions'][0]['id']}/approve")
            ->assertStatus(422);
    }

    public function test_approved_version_is_immutable_and_new_version_is_created(): void
    {
        Sanctum::actingAs($this->makeUser('pengurus', 'a'));

        $t = $this->postJson('/api/letter-templates', $this->payload())->json();
        $v1 = $t['versions'][0]['id'];

        $approved = $this->postJson("/api/letter-templates/{$t['id']}/versions/$v1/approve")->assertStatus(200);
        $this->assertSame('active', $approved->json('status'));
        $this->assertSame($v1, $approved->json('active_version_id'));

        $this->putJson("/api/letter-templates/{$t['id']}/versions/$v1", $this->payload())->assertStatus(409);

        $v2 = $this->postJson("/api/letter-templates/{$t['id']}/versions", $this->payload())->assertStatus(201);
        $this->assertSame(2, $v2->json('version'));

        // Di luar request konteks tenant kosong, jadi atur manual.
        app(\App\Support\TenantContext::class)->setTenant((int) Tenant::where('slug', 'rt-a')->value('id'));

        $this->expectException(\LogicException::class);
        LetterTemplateVersion::findOrFail($v1)->update(['number_format' => 'x']);
    }

    public function test_warga_is_forbidden(): void
    {
        Sanctum::actingAs($this->makeUser('warga', 'w'));

        $this->getJson('/api/letter-templates')->assertStatus(403);
        $this->postJson('/api/letter-templates', $this->payload())->assertStatus(403);
    }

    public function test_templates_are_isolated_between_tenants(): void
    {
        $a = $this->makeUser('pengurus', 'a');
        $b = $this->makeUser('pengurus', 'b');

        Sanctum::actingAs($a);
        $t = $this->postJson('/api/letter-templates', $this->payload())->json();

        Sanctum::actingAs($b);
        $this->getJson('/api/letter-templates')->assertJsonCount(0, 'data');
        $this->getJson("/api/letter-templates/{$t['id']}")->assertStatus(404);
        $this->postJson("/api/letter-templates/{$t['id']}/versions/{$t['versions'][0]['id']}/approve")->assertStatus(404);
    }
}
