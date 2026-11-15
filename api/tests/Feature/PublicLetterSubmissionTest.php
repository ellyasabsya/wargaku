<?php

namespace Tests\Feature;

use App\Models\LetterSubmission;
use App\Models\LetterSubmissionFile;
use App\Models\LetterTemplate;
use App\Models\LetterTemplateVersion;
use App\Models\Tenant;
use App\Models\TenantInvite;
use App\Support\TenantContext;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;
use Tests\TestCase;

class PublicLetterSubmissionTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();

        // Anggap semua RT uji punya fitur surat_template di paketnya.
        $this->mock(\App\Services\EntitlementService::class, function ($mock) {
            $mock->shouldReceive('forTenant')->andReturn(['surat_template' => ['label' => 'Template surat']]);
        });
    }

    private const NIK = '3171234567890001';

    private function makeRt(string $suffix, string $templateStatus = 'active'): array
    {
        $tenant = Tenant::create([
            'name' => 'RT ' . $suffix,
            'slug' => 'rt-' . $suffix,
            'status' => 'active',
            'rt_number' => '003',
            'rw_number' => '002',
        ]);

        $context = app(TenantContext::class);
        $context->setTenant($tenant->id);

        $invite = TenantInvite::create(['token' => Str::random(48)]);
        $template = LetterTemplate::create(['name' => 'Surat Domisili', 'letter_type' => 'domisili', 'status' => 'draft']);
        $version = LetterTemplateVersion::create([
            'letter_template_id' => $template->id,
            'version' => 1,
            'status' => 'approved',
            'schema' => ['fields' => [
                ['key' => 'nama_lengkap', 'label' => 'Nama lengkap', 'type' => 'text', 'required' => true],
                ['key' => 'nik', 'label' => 'NIK', 'type' => 'text', 'required' => true],
                ['key' => 'keperluan', 'label' => 'Keperluan', 'type' => 'textarea', 'required' => true],
                ['key' => 'jk', 'label' => 'Jenis kelamin', 'type' => 'select', 'required' => true, 'options' => ['L', 'P']],
                ['key' => 'ktp', 'label' => 'Foto KTP', 'type' => 'file', 'required' => false],
            ]],
            'layout' => ['blocks' => [['type' => 'title', 'text' => 'SURAT']]],
        ]);
        $template->update(['status' => $templateStatus, 'active_version_id' => $version->id]);

        $context->reset();

        return [$tenant, $invite->token, $template];
    }

    private function validData(array $override = []): array
    {
        return array_merge([
            'nama_lengkap' => 'Budi Santoso',
            'nik' => self::NIK,
            'keperluan' => 'Pengurusan KTP',
            'jk' => 'L',
        ], $override);
    }

    private function submit(string $token, int $templateId, array $data, array $files = [])
    {
        return $this->post("/api/public/surat/$token/submit", [
            'template_id' => $templateId,
            'data' => $data,
            'files' => $files,
        ], ['Accept' => 'application/json']);
    }

    public function test_form_shows_tenant_and_active_templates_without_layout(): void
    {
        [, $token] = $this->makeRt('a');

        $res = $this->getJson("/api/public/surat/$token")->assertStatus(200);

        $res->assertJsonPath('tenant.name', 'RT a');
        $res->assertJsonCount(1, 'templates');
        $res->assertJsonMissingPath('templates.0.layout');
        $res->assertHeader('X-Robots-Tag', 'noindex, nofollow');
        $this->assertStringContainsString('no-store', (string) $res->headers->get('Cache-Control'));
    }

    public function test_invalid_and_revoked_tokens_return_404(): void
    {
        [, $token] = $this->makeRt('a');

        $this->getJson('/api/public/surat/token-ngawur')->assertStatus(404);

        TenantInvite::withoutGlobalScope('tenant')->update(['revoked_at' => now()]);
        $this->getJson("/api/public/surat/$token")->assertStatus(404);
    }

    public function test_valid_submission_is_stored_with_private_file(): void
    {
        Storage::fake('local');
        [$tenant, $token, $template] = $this->makeRt('a');

        $res = $this->submit($token, $template->id, $this->validData(), ['ktp' => UploadedFile::fake()->image('ktp.jpg')])
            ->assertStatus(201);

        $this->assertStringStartsWith('AJU-', $res->json('submission_number'));
        $this->assertSame(48, strlen($res->json('public_token')));

        $submission = LetterSubmission::withoutGlobalScope('tenant')->firstOrFail();
        $this->assertSame($tenant->id, $submission->tenant_id);
        $this->assertSame('diajukan', $submission->status);
        $this->assertSame(self::NIK, $submission->nik);

        $file = LetterSubmissionFile::withoutGlobalScope('tenant')->firstOrFail();
        $this->assertSame('ktp', $file->field_key);
        Storage::disk('local')->assertExists($file->path);
    }

    public function test_nik_must_be_16_digits(): void
    {
        [, $token, $template] = $this->makeRt('a');

        $this->submit($token, $template->id, $this->validData(['nik' => '12345']))->assertStatus(422);
        $this->assertSame(0, LetterSubmission::withoutGlobalScope('tenant')->count());
    }

    public function test_required_field_and_invalid_option_are_rejected(): void
    {
        [, $token, $template] = $this->makeRt('a');

        $missing = $this->validData();
        unset($missing['keperluan']);
        $this->submit($token, $template->id, $missing)->assertStatus(422);

        $this->submit($token, $template->id, $this->validData(['jk' => 'X']))->assertStatus(422);
    }

    public function test_status_page_hides_personal_data(): void
    {
        [, $token, $template] = $this->makeRt('a');

        $publicToken = $this->submit($token, $template->id, $this->validData())->json('public_token');

        $res = $this->getJson("/api/public/surat-status/$publicToken")->assertStatus(200);
        $res->assertJsonPath('status', 'diajukan');

        $body = $res->getContent();
        $this->assertStringNotContainsString(self::NIK, $body);
        $this->assertStringNotContainsString('Pengurusan KTP', $body);

        $this->getJson('/api/public/surat-status/tidak-ada')->assertStatus(404);
    }

    public function test_cannot_use_another_tenants_template(): void
    {
        [, $tokenA] = $this->makeRt('a');
        [, , $templateB] = $this->makeRt('b');

        $this->submit($tokenA, $templateB->id, $this->validData())->assertStatus(422);
        $this->assertSame(0, LetterSubmission::withoutGlobalScope('tenant')->count());
    }

    public function test_draft_template_is_not_listed_or_submittable(): void
    {
        [, $token, $template] = $this->makeRt('a', 'draft');

        $this->getJson("/api/public/surat/$token")->assertJsonCount(0, 'templates');
        $this->submit($token, $template->id, $this->validData())->assertStatus(422);
    }

    public function test_unknown_keys_are_not_stored(): void
    {
        [, $token, $template] = $this->makeRt('a');

        $this->submit($token, $template->id, $this->validData(['is_admin' => 'true', 'catatan_rahasia' => 'x']))
            ->assertStatus(201);

        $data = LetterSubmission::withoutGlobalScope('tenant')->firstOrFail()->data;
        $this->assertArrayNotHasKey('is_admin', $data);
        $this->assertArrayNotHasKey('catatan_rahasia', $data);
        $this->assertArrayHasKey('nama_lengkap', $data);
    }

    public function test_disallowed_file_type_is_rejected(): void
    {
        Storage::fake('local');
        [, $token, $template] = $this->makeRt('a');

        $this->submit($token, $template->id, $this->validData(), [
            'ktp' => UploadedFile::fake()->create('virus.exe', 10, 'application/x-msdownload'),
        ])->assertStatus(422);

        $this->assertSame(0, LetterSubmission::withoutGlobalScope('tenant')->count());
    }

    public function test_tenant_without_feature_cannot_use_public_link(): void
    {
        [, $token, $template] = $this->makeRt('a');

        $this->mock(\App\Services\EntitlementService::class, function ($mock) {
            $mock->shouldReceive('forTenant')->andReturn([]);
        });

        $this->getJson("/api/public/surat/$token")->assertStatus(404);
        $this->submit($token, $template->id, $this->validData())->assertStatus(404);
        $this->assertSame(0, LetterSubmission::withoutGlobalScope('tenant')->count());
    }
}
