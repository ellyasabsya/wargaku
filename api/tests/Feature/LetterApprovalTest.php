<?php

namespace Tests\Feature;

use App\Http\Middleware\EnsureFeature;
use App\Http\Middleware\EnsureSubscriptionActive;
use App\Models\LetterSubmission;
use App\Models\LetterTemplate;
use App\Models\LetterTemplateVersion;
use App\Models\Tenant;
use App\Models\User;
use App\Services\LetterRenderer;
use App\Support\TenantContext;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;
use Laravel\Sanctum\Sanctum;
use Spatie\Permission\Models\Role;
use Tests\TestCase;

class LetterApprovalTest extends TestCase
{
    use RefreshDatabase;

    private const NIK = '3171234567890001';
    private const OTHER_NIK = '3171234567890009';

    protected function setUp(): void
    {
        parent::setUp();
        Storage::fake('local');
        $this->withoutMiddleware([EnsureSubscriptionActive::class, EnsureFeature::class]);
    }

    private function makeUser(string $role, string $suffix): User
    {
        $tenant = Tenant::create([
            'name' => 'RT ' . $suffix, 'slug' => 'rt-' . $suffix, 'status' => 'active',
            'rt_number' => '03', 'rw_number' => '05', 'village' => 'Kelurahan Uji',
            'city' => 'Jakarta', 'signer_name' => 'Pak Ketua', 'signer_title' => 'Ketua RT',
            'address' => 'Jl. Uji 1', 'rw_signer_name' => 'Pak RW', 'rw_signer_title' => 'Ketua RW 05',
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

    private function makeSubmission(User $user, array $override = []): LetterSubmission
    {
        $context = app(TenantContext::class);
        $context->setTenant((int) $user->tenant_id);

        $template = LetterTemplate::create(['name' => 'Surat Domisili', 'letter_type' => 'domisili', 'status' => 'active']);
        $version = LetterTemplateVersion::create([
            'letter_template_id' => $template->id,
            'version' => 1,
            'status' => 'approved',
            'schema' => ['fields' => [
                ['key' => 'nama_lengkap', 'label' => 'Nama lengkap', 'type' => 'text', 'required' => true],
                ['key' => 'keperluan', 'label' => 'Keperluan', 'type' => 'textarea', 'required' => true],
            ]],
            'layout' => ['blocks' => [
                ['type' => 'kop'],
                ['type' => 'title', 'text' => 'SURAT KETERANGAN DOMISILI'],
                ['type' => 'paragraph', 'text' => 'Nomor {{nomor_surat}}. Menerangkan {{nama_lengkap}} untuk {{keperluan}}.'],
                ['type' => 'fields_table'],
                ['type' => 'signature'],
            ]],
        ]);
        $template->update(['active_version_id' => $version->id]);

        $submission = LetterSubmission::create(array_merge([
            'letter_template_id' => $template->id,
            'letter_template_version_id' => $version->id,
            'submission_number' => 'AJU-' . strtoupper(Str::random(8)),
            'public_token' => Str::random(48),
            'status' => 'diproses',
            'data' => ['nama_lengkap' => 'Budi Santoso', 'keperluan' => 'Pengurusan KTP'],
            'nik' => self::NIK,
            'applicant_name' => 'Budi Santoso',
        ], $override));

        $context->reset();

        return $submission;
    }

    private function approve(User $user, LetterSubmission $submission)
    {
        Sanctum::actingAs($user);

        return $this->postJson("/api/letter-submissions/{$submission->id}/approve")->assertStatus(200);
    }

    private function publicToken(int $id): string
    {
        return LetterSubmission::withoutGlobalScope('tenant')->find($id)->makeVisible('public_token')->public_token;
    }

    public function test_approve_assigns_sequential_numbers_and_stores_pdf(): void
    {
        $user = $this->makeUser('pengurus', 'a');
        $s1 = $this->makeSubmission($user);
        $s2 = $this->makeSubmission($user);

        $r1 = $this->approve($user, $s1)->assertJsonPath('status', 'disetujui');
        $r2 = $this->approve($user, $s2);

        $this->assertStringStartsWith('001/RT03/RW05/', $r1->json('letter_number'));
        $this->assertStringStartsWith('002/RT03/RW05/', $r2->json('letter_number'));
        $this->assertNotEmpty($r1->json('verification_code'));
        $this->assertNotSame($r1->json('verification_code'), $r2->json('verification_code'));

        Storage::disk('local')->assertExists('letters/' . $user->tenant_id . '/' . $s1->id . '.pdf');
    }

    public function test_only_processing_submission_can_be_approved(): void
    {
        $user = $this->makeUser('pengurus', 'a');
        Sanctum::actingAs($user);

        $new = $this->makeSubmission($user, ['status' => 'diajukan']);
        $rejected = $this->makeSubmission($user, ['status' => 'ditolak']);
        $ok = $this->makeSubmission($user);

        $this->postJson("/api/letter-submissions/{$new->id}/approve")->assertStatus(409);
        $this->postJson("/api/letter-submissions/{$rejected->id}/approve")->assertStatus(409);

        $this->postJson("/api/letter-submissions/{$ok->id}/approve")->assertStatus(200);
        $this->postJson("/api/letter-submissions/{$ok->id}/approve")->assertStatus(409);
    }

    public function test_approve_and_pdf_are_isolated_between_tenants(): void
    {
        $a = $this->makeUser('pengurus', 'a');
        $b = $this->makeUser('pengurus', 'b');
        $s = $this->makeSubmission($a);
        $this->approve($a, $s);

        Sanctum::actingAs($b);
        $this->postJson("/api/letter-submissions/{$s->id}/approve")->assertStatus(404);
        $this->getJson("/api/letter-submissions/{$s->id}/pdf")->assertStatus(404);

        Sanctum::actingAs($a);
        $this->get("/api/letter-submissions/{$s->id}/pdf")->assertStatus(200);
    }

    public function test_warga_cannot_approve(): void
    {
        $pengurus = $this->makeUser('pengurus', 'a');
        $s = $this->makeSubmission($pengurus);

        Sanctum::actingAs($this->makeUser('warga', 'w'));
        $this->postJson("/api/letter-submissions/{$s->id}/approve")->assertStatus(403);
        $this->getJson("/api/letter-submissions/{$s->id}/pdf")->assertStatus(403);
    }

    public function test_public_download_requires_matching_nik(): void
    {
        $user = $this->makeUser('pengurus', 'a');
        $s = $this->makeSubmission($user);
        $this->approve($user, $s);
        $token = $this->publicToken($s->id);

        $this->postJson("/api/public/surat-status/$token/download", ['nik' => self::OTHER_NIK])->assertStatus(404);
        $this->postJson("/api/public/surat-status/$token/download", [])->assertStatus(422);

        $res = $this->postJson("/api/public/surat-status/$token/download", ['nik' => self::NIK])->assertStatus(200);
        $res->assertHeader('Content-Type', 'application/pdf');
        $this->assertStringStartsWith('%PDF', $res->getContent());
    }

    public function test_download_locks_after_repeated_wrong_nik(): void
    {
        $user = $this->makeUser('pengurus', 'a');
        $s = $this->makeSubmission($user);
        $this->approve($user, $s);
        $token = $this->publicToken($s->id);

        for ($i = 0; $i < 5; $i++) {
            $this->postJson("/api/public/surat-status/$token/download", ['nik' => self::OTHER_NIK])->assertStatus(404);
        }

        $this->postJson("/api/public/surat-status/$token/download", ['nik' => self::NIK])->assertStatus(429);
    }

    public function test_download_rejected_when_not_approved(): void
    {
        $user = $this->makeUser('pengurus', 'a');
        $s = $this->makeSubmission($user);

        $this->postJson('/api/public/surat-status/' . $this->publicToken($s->id) . '/download', ['nik' => self::NIK])
            ->assertStatus(404);
    }

    public function test_verification_shows_masked_data_only(): void
    {
        $user = $this->makeUser('pengurus', 'a');
        $s = $this->makeSubmission($user);
        $code = $this->approve($user, $s)->json('verification_code');

        $res = $this->getJson('/api/public/verifikasi/' . strtolower($code))
            ->assertStatus(200)
            ->assertJsonPath('valid', true)
            ->assertJsonPath('applicant_name', 'B*** S******')
            ->assertJsonPath('tenant_name', 'RT a');

        $body = $res->getContent();
        $this->assertStringNotContainsString(self::NIK, $body);
        $this->assertStringNotContainsString('Budi', $body);
        $this->assertStringNotContainsString('Pengurusan KTP', $body);

        $this->getJson('/api/public/verifikasi/TIDAKADA')->assertStatus(404);
    }

    public function test_renderer_escapes_applicant_input_and_blocks_spoofed_number(): void
    {
        $user = $this->makeUser('pengurus', 'a');
        $s = $this->makeSubmission($user, ['data' => [
            'nama_lengkap' => '<script>alert(1)</script>',
            'keperluan' => 'x',
            'nomor_surat' => 'PALSU/999',
        ]]);

        $tenant = Tenant::find($user->tenant_id);
        $version = LetterTemplateVersion::withoutGlobalScope('tenant')->find($s->letter_template_version_id);

        $html = app(LetterRenderer::class)->html($s, $version, $tenant, '001/RT03/RW05/XI/2026', 'ABC123', now());

        $this->assertStringNotContainsString('<script>', $html);
        $this->assertStringContainsString('&lt;script&gt;', $html);
        $this->assertStringContainsString('Nomor 001/RT03/RW05/XI/2026', $html);
        $this->assertStringNotContainsString('PALSU/999', $html);
    }

    public function test_pdf_has_both_rt_and_rw_signature(): void
    {
        $user = $this->makeUser('pengurus', 'a');
        $tenant = Tenant::find($user->tenant_id);
        $tenant->update(['rw_signer_name' => 'Pak RW', 'rw_signer_title' => 'Ketua RW 05']);

        $s = $this->makeSubmission($user);
        $version = LetterTemplateVersion::withoutGlobalScope('tenant')->find($s->letter_template_version_id);

        $html = app(LetterRenderer::class)->html($s, $version, $tenant->fresh(), '001/RT03/RW05/XI/2026', 'ABC123', now());

        $this->assertStringContainsString('Ketua RW 05', $html);
        $this->assertStringContainsString('Pak RW', $html);
        $this->assertStringContainsString('Ketua RT', $html);
        $this->assertStringContainsString('Pak Ketua', $html);
    }

    public function test_approve_blocked_when_signers_missing(): void
    {
        $user = $this->makeUser('pengurus', 'a');
        Tenant::find($user->tenant_id)->update(['rw_signer_name' => null]);
        $s = $this->makeSubmission($user);

        Sanctum::actingAs($user);
        $this->postJson("/api/letter-submissions/{$s->id}/approve")->assertStatus(422);

        $this->assertSame('diproses', LetterSubmission::withoutGlobalScope('tenant')->find($s->id)->status);
    }
}
