<?php

namespace Database\Seeders;

use App\Models\LetterTemplate;
use App\Models\LetterTemplateVersion;
use App\Models\Tenant;
use App\Models\User;
use App\Support\TenantContext;
use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\DB;

class LetterTemplateSeeder extends Seeder
{
    private const NUMBER_FORMAT = '{no}/RT{rt}/RW{rw}/{bulan_romawi}/{tahun}';

    public function run(): void
    {
        foreach (Tenant::all() as $tenant) {
            foreach ($this->templates() as $def) {
                $this->seedFor($tenant, $def);
            }
        }
    }

    public function seedFor(Tenant $tenant, array $def): void
    {
        $exists = LetterTemplate::withoutGlobalScopes()
            ->where('tenant_id', $tenant->id)
            ->where('name', $def['name'])
            ->where('status', '!=', 'archived')
            ->exists();

        if ($exists) {
            $this->command?->info("RT #{$tenant->id}: \"{$def['name']}\" sudah ada, dilewati.");

            return;
        }

        $userId = User::withoutGlobalScopes()->where('tenant_id', $tenant->id)->value('id');

        $context = app(TenantContext::class);
        $context->setTenant((int) $tenant->id);

        try {
            DB::transaction(function () use ($tenant, $def, $userId) {
                $template = LetterTemplate::create([
                    'tenant_id' => $tenant->id,
                    'name' => $def['name'],
                    'letter_type' => $def['letter_type'],
                    'status' => 'active',
                ]);

                $version = LetterTemplateVersion::create([
                    'tenant_id' => $tenant->id,
                    'letter_template_id' => $template->id,
                    'version' => 1,
                    'status' => 'approved',
                    'schema' => $def['schema'],
                    'layout' => $def['layout'],
                    'number_format' => self::NUMBER_FORMAT,
                    'approved_at' => now(),
                    'approved_by' => $userId,
                    'created_by' => $userId,
                ]);

                if ((int) $template->tenant_id !== (int) $tenant->id || (int) $version->tenant_id !== (int) $tenant->id) {
                    throw new \RuntimeException("tenant_id tidak sesuai untuk RT #{$tenant->id}, dibatalkan.");
                }

                $template->update(['active_version_id' => $version->id]);
                $this->command?->info("RT #{$tenant->id}: \"{$def['name']}\" dibuat.");
            });
        } finally {
            $context->reset();
        }
    }

    private function field(string $key, string $label, string $type = 'text', ?array $options = null): array
    {
        return ['key' => $key, 'label' => $label, 'type' => $type, 'required' => true, 'options' => $options];
    }

    private function templates(): array
    {
        return [$this->pengalamanKerja(), $this->domisili()];
    }

    private function pengalamanKerja(): array
    {
        return [
            'name' => 'Surat Keterangan Pengalaman Kerja',
            'letter_type' => 'pengalaman_kerja',
            'schema' => ['fields' => [
                $this->field('nama_lengkap', 'Nama Lengkap'),
                $this->field('tempat_tanggal_lahir', 'Tempat, Tanggal Lahir'),
                $this->field('pendidikan', 'Pendidikan'),
                $this->field('alamat', 'Alamat', 'textarea'),
                $this->field('nama_tempat_kerja', 'Nama Tempat Kerja'),
                $this->field('posisi_jabatan', 'Posisi / Jabatan'),
                $this->field('tanggal_mulai_kerja', 'Tanggal Mulai Kerja', 'date'),
                $this->field('tanggal_selesai_kerja', 'Tanggal Selesai Kerja', 'date'),
            ]],
            'layout' => ['blocks' => [
                ['type' => 'kop'],
                ['type' => 'title', 'text' => "SURAT KETERANGAN PENGALAMAN KERJA\nNO. {{nomor_surat}}"],
                ['type' => 'paragraph', 'text' => "Yang bertanda tangan di bawah ini:\nNama : {{penandatangan}}\nJabatan : {{jabatan_penandatangan}}\n\nMenerangkan dengan sesungguhnya bahwa yang bersangkutan di bawah ini:"],
                ['type' => 'fields_table'],
                ['type' => 'paragraph', 'text' => "Telah melaksanakan tugas sebagai {{posisi_jabatan}} di {{nama_tempat_kerja}} terhitung sejak tanggal {{tanggal_mulai_kerja}} sampai dengan {{tanggal_selesai_kerja}}.\n\nDemikian surat keterangan ini dibuat, agar dapat dipergunakan sebagaimana mestinya."],
                ['type' => 'signature'],
            ]],
        ];
    }

    private function domisili(): array
    {
        return [
            'name' => 'Surat Keterangan Domisili',
            'letter_type' => 'domisili',
            'schema' => ['fields' => [
                $this->field('nama_lengkap', 'Nama Lengkap'),
                $this->field('nik', 'NIK'),
                $this->field('tempat_tanggal_lahir', 'Tempat, Tanggal Lahir'),
                $this->field('jenis_kelamin', 'Jenis Kelamin', 'select', ['Laki-laki', 'Perempuan']),
                $this->field('agama', 'Agama', 'select', ['Islam', 'Kristen', 'Katolik', 'Hindu', 'Buddha', 'Konghucu']),
                $this->field('status_perkawinan', 'Status Perkawinan', 'select', ['Belum Kawin', 'Kawin', 'Cerai Hidup', 'Cerai Mati']),
                $this->field('pekerjaan', 'Pekerjaan'),
                $this->field('alamat', 'Alamat', 'textarea'),
                $this->field('keperluan', 'Keperluan', 'textarea'),
            ]],
            'layout' => ['blocks' => [
                ['type' => 'kop'],
                ['type' => 'title', 'text' => "SURAT KETERANGAN DOMISILI\nNomor: {{nomor_surat}}"],
                ['type' => 'paragraph', 'text' => "Yang bertanda tangan di bawah ini:\nNama : {{penandatangan}}\nJabatan : {{jabatan_penandatangan}}\n\nMenerangkan dengan sesungguhnya bahwa:"],
                ['type' => 'fields_table'],
                ['type' => 'paragraph', 'text' => "Orang tersebut di atas benar berdomisili di alamat tersebut, yang termasuk wilayah RT {{rt}} RW {{rw}}, Kelurahan {{kelurahan}}, Kecamatan {{kecamatan}}, {{kota}}.\n\nSurat keterangan ini dibuat untuk keperluan: {{keperluan}}.\n\nDemikian surat keterangan ini dibuat dengan sebenarnya, agar dapat dipergunakan sebagaimana mestinya."],
                ['type' => 'signature'],
            ]],
        ];
    }
}
