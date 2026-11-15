<?php

namespace Tests\Feature;

use App\Http\Middleware\EnsureFeature;
use App\Http\Middleware\EnsureSubscriptionActive;
use App\Models\Household;
use App\Models\LetterSubmission;
use App\Models\LetterSubmissionFile;
use App\Models\LetterTemplate;
use App\Models\LetterTemplateVersion;
use App\Models\Resident;
use App\Models\Tenant;
use App\Models\User;
use App\Support\TenantContext;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;
use Laravel\Sanctum\Sanctum;
use Spatie\Permission\Models\Role;
use Tests\TestCase;

class LetterSubmissionReviewTest extends TestCase
{
    use RefreshDatabase;

    private const NIK = '3171234567890001';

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

    private function makeSubmission(User $user, array $override = []): LetterSubmission
    {
        $context = app(TenantContext::class);
        $context->setTenant((int) $user->tenant_id);

        $template = LetterTemplate::create(['name' => 'Surat Domisili', 'letter_type' => 'domisili', 'status' => 'active']);
        $version = LetterTemplateVersion::create([
            'letter_template_id' => $template->id,
            'version' => 1,
            'status' => 'approved',
            'schema' => ['fields' => [['key' => 'nama_lengkap', 'label' => 'Nama lengkap', 'type' => 'text', 'required' => true]]],
            'layout' => ['blocks' => [['type' => 'title', 'text' => 'SURAT']]],
        ]);
        $template->update(['active_version_id' => $version->id]);

        $submission = LetterSubmission::create(array_merge([
            'letter_template_id' => $template->id,
            'letter_template_version_id' => $version->id,
            'submission_number' => 'AJU-' . strtoupper(Str::random(8)),
            'public_token' => Str::random(48),
            'status' => 'diajukan',
            'data' => ['nama_lengkap' => 'Budi Santoso', 'nik' => self::NIK],
            'nik' => self::NIK,
            'applicant_name' => 'Budi Santoso',
        ], $override));

        $context->reset();

        return $submission;
    }

    public function test_index_lists_and_filters(): void
    {
        $user = $this->makeUser('pengurus', 'a');
        $this->makeSubmission($user);
        $this->makeSubmission($user, ['status' => 'ditolak', 'applicant_name' => 'Siti Aminah', 'nik' => '3171234567890002']);

        Sanctum::actingAs($user);

        $this->getJson('/api/letter-submissions?page=1')->assertStatus(200)->assertJsonCount(2, 'data');
        $this->getJson('/api/letter-submissions?page=1&status=ditolak')->assertJsonCount(1, 'data');
        $this->getJson('/api/letter-submissions?page=1&q=Siti')->assertJsonCount(1, 'data');
        $this->getJson('/api/letter-submissions?page=1&q=' . self::NIK)->assertJsonCount(1, 'data');
    }

    public function test_show_reports_nik_match_against_residents(): void
    {
        $user = $this->makeUser('pengurus', 'a');
        $submission = $this->makeSubmission($user);

        Sanctum::actingAs($user);
        $this->getJson("/api/letter-submissions/{$submission->id}")
            ->assertStatus(200)
            ->assertJsonPath('nik_match.status', 'tidak_ditemukan')
            ->assertJsonPath('submission.nik', self::NIK);

        $context = app(TenantContext::class);
        $context->setTenant((int) $user->tenant_id);
        $household = Household::create(['kk_number' => '3171000000000001', 'head_name' => 'Budi', 'address' => 'Jl. A']);
        Resident::create(['household_id' => $household->id, 'nik' => self::NIK, 'name' => 'budi santoso', 'relation' => 'kepala']);
        $context->reset();

        $this->getJson("/api/letter-submissions/{$submission->id}")
            ->assertJsonPath('nik_match.status', 'cocok')
            ->assertJsonPath('nik_match.name_matches', true);
    }

    public function test_review_requires_note_and_note_shows_on_public_status(): void
    {
        $user = $this->makeUser('pengurus', 'a');
        $submission = $this->makeSubmission($user);
        Sanctum::actingAs($user);

        $this->postJson("/api/letter-submissions/{$submission->id}/review", ['action' => 'perbaikan'])->assertStatus(422);
        $this->postJson("/api/letter-submissions/{$submission->id}/review", ['action' => 'tolak', 'note' => ''])->assertStatus(422);

        $this->postJson("/api/letter-submissions/{$submission->id}/review", ['action' => 'proses'])
            ->assertStatus(200)->assertJsonPath('status', 'diproses');

        $this->postJson("/api/letter-submissions/{$submission->id}/review", ['action' => 'perbaikan', 'note' => 'Foto KTP buram'])
            ->assertStatus(200)->assertJsonPath('status', 'perlu_perbaikan');

        $this->getJson('/api/public/surat-status/' . $submission->public_token)
            ->assertJsonPath('status', 'perlu_perbaikan')
            ->assertJsonPath('note', 'Foto KTP buram');
    }

    public function test_finished_submission_cannot_be_reviewed_again(): void
    {
        $user = $this->makeUser('pengurus', 'a');
        $submission = $this->makeSubmission($user);
        Sanctum::actingAs($user);

        $this->postJson("/api/letter-submissions/{$submission->id}/review", ['action' => 'tolak', 'note' => 'Bukan warga RT ini'])
            ->assertStatus(200)->assertJsonPath('status', 'ditolak');

        $this->postJson("/api/letter-submissions/{$submission->id}/review", ['action' => 'proses'])->assertStatus(409);
    }

    public function test_file_download_is_authorized_and_tenant_scoped(): void
    {
        Storage::fake('local');
        $a = $this->makeUser('pengurus', 'a');
        $b = $this->makeUser('pengurus', 'b');
        $submission = $this->makeSubmission($a);

        Storage::disk('local')->put('letter-submissions/uji/ktp.jpg', 'isi-berkas');

        $context = app(TenantContext::class);
        $context->setTenant((int) $a->tenant_id);
        $file = LetterSubmissionFile::create([
            'letter_submission_id' => $submission->id,
            'field_key' => 'ktp',
            'original_name' => 'ktp.jpg',
            'path' => 'letter-submissions/uji/ktp.jpg',
            'mime' => 'image/jpeg',
            'size' => 10,
        ]);
        $context->reset();

        Sanctum::actingAs($a);
        $this->get("/api/letter-submissions/{$submission->id}/files/{$file->id}")->assertStatus(200);

        Sanctum::actingAs($b);
        $this->getJson("/api/letter-submissions/{$submission->id}/files/{$file->id}")->assertStatus(404);
    }

    public function test_submissions_are_isolated_between_tenants(): void
    {
        $a = $this->makeUser('pengurus', 'a');
        $b = $this->makeUser('pengurus', 'b');
        $submission = $this->makeSubmission($a);

        Sanctum::actingAs($b);
        $this->getJson('/api/letter-submissions?page=1')->assertJsonCount(0, 'data');
        $this->getJson("/api/letter-submissions/{$submission->id}")->assertStatus(404);
        $this->postJson("/api/letter-submissions/{$submission->id}/review", ['action' => 'proses'])->assertStatus(404);
    }

    public function test_save_resident_creates_resident_once(): void
    {
        $user = $this->makeUser('pengurus', 'a');
        $submission = $this->makeSubmission($user);

        $context = app(TenantContext::class);
        $context->setTenant((int) $user->tenant_id);
        $household = Household::create(['kk_number' => '3171000000000001', 'head_name' => 'Budi', 'address' => 'Jl. A']);
        $context->reset();

        Sanctum::actingAs($user);

        $this->postJson("/api/letter-submissions/{$submission->id}/save-resident", ['household_id' => $household->id])
            ->assertStatus(201);

        $resident = Resident::withoutGlobalScope('tenant')->where('nik', self::NIK)->first();
        $this->assertNotNull($resident);
        $this->assertSame($user->tenant_id, $resident->tenant_id);

        $this->postJson("/api/letter-submissions/{$submission->id}/save-resident", ['household_id' => $household->id])
            ->assertStatus(409);
    }

    public function test_warga_is_forbidden(): void
    {
        $pengurus = $this->makeUser('pengurus', 'a');
        $submission = $this->makeSubmission($pengurus);

        Sanctum::actingAs($this->makeUser('warga', 'w'));

        $this->getJson('/api/letter-submissions')->assertStatus(403);
        $this->getJson("/api/letter-submissions/{$submission->id}")->assertStatus(403);
        $this->postJson("/api/letter-submissions/{$submission->id}/review", ['action' => 'proses'])->assertStatus(403);
    }
}
