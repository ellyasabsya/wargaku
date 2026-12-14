<?php

namespace App\Services;

use Illuminate\Support\Facades\DB;

class DefaultLetterTemplate
{
    public const TYPE = 'keterangan_standar';

    public static function numberFormat(): string
    {
        return '{no}/RT {rt}-RW {rw}/S.Ket/{bulan}/{tahun}';
    }

    public static function schema(): array
    {
        // $extra = penanda cetak khusus yang menempel pada isian ini (hanya ada di template standar).
        $f = fn (string $key, string $label, string $type, bool $required = true, ?array $options = null, array $extra = []) => [
            'key' => $key, 'label' => $label, 'type' => $type, 'required' => $required, 'options' => $options,
        ] + $extra;

        return ['fields' => [
            $f('nama_lengkap', 'Nama Lengkap', 'text', true, null, ['short_label' => 'Nama', 'spaced' => true, 'bold' => true]),
            $f('nik', 'NIK', 'text'),
            $f('tempat_lahir', 'Tempat Lahir', 'text', true, null, ['combine_with' => 'tanggal_lahir', 'combined_label' => 'Tempat & Tanggal Lahir']),
            $f('tanggal_lahir', 'Tanggal Lahir', 'date'),
            $f('jenis_kelamin', 'Jenis Kelamin', 'radio', true, ['Laki-laki', 'Perempuan']),
            $f('kewarganegaraan', 'Kewarganegaraan', 'radio', true, ['WNI', 'WNA']),
            $f('agama', 'Agama', 'select', true, ['Islam', 'Kristen', 'Katolik', 'Hindu', 'Budha', 'Konghucu']),
            $f('status_perkawinan', 'Status', 'radio', true, ['Kawin', 'Belum Kawin', 'Cerai']),
            $f('pekerjaan', 'Pekerjaan', 'text'),
            $f('alamat', 'Alamat', 'textarea', true, null, ['spaced' => true]),
            $f('keperluan', 'Keperluan', 'select', true, [
                'Permohonan KTP/KK (Baru)',
                'Permohonan KTP/KK (Perpanjang)',
                'Pengurusan Surat Keterangan Catatan Kepolisian',
                'Pengurusan Akte Lahir',
                'Pengantar Nikah',
                'Pengantar Pemakaman',
                'Surat Keterangan Meninggal Dunia',
                'Surat Keterangan Pindah',
                'Surat Keterangan Domisili',
                'Surat Keterangan Lainnya',
            ], ['group_suffix' => true, 'other_option' => 'Surat Keterangan Lainnya', 'other_key' => 'keperluan_lain']),
            $f('keperluan_lain', 'Keperluan lainnya', 'text', false),
        ]];
    }

    public static function layout(): array
    {
        return ['blocks' => [
            ['type' => 'kop'],
            ['type' => 'title', 'text' => "SURAT KETERANGAN\nNomor : {{nomor_surat}}"],
            ['type' => 'paragraph', 'text' => '~Ketua RT {{rt}} / RW {{rw}} Kelurahan {{kelurahan}} Kecamatan {{kecamatan}} {{kota}} menerangkan dengan sesungguhnya :'],
            ['type' => 'fields_table'],
            ['type' => 'paragraph', 'text' => "Bahwa benar yang bersangkutan adalah warga yang bertempat tinggal di alamat sebagaimana tersebut di atas. Surat Keterangan ini diberikan kepada yang bersangkutan sebagai/untuk keperluan :\n{{keperluan}}"],
            ['type' => 'paragraph', 'text' => '~Demikian Surat Keterangan ini dibuat untuk dapat dipergunakan sebagaimana mestinya dan dapat dilanjutkan ke Instansi terkait.'],
            ['type' => 'signature'],
            ['type' => 'paragraph', 'text' => '^^Dokumen ini sah jika ditandatangani dan distempel oleh RT/RW'],
        ]];
    }

    // Layout bawaan versi sebelumnya, dipakai untuk mengenali template yang belum pernah diubah RT.
    public static function legacyLayouts(): array
    {
        $head = [
            ['type' => 'kop'],
            ['type' => 'title', 'text' => "SURAT KETERANGAN\nNomor : {{nomor_surat}}"],
            ['type' => 'paragraph', 'text' => 'Ketua RT {{rt}} / RW {{rw}} Kelurahan {{kelurahan}} Kecamatan {{kecamatan}} {{kota}} menerangkan dengan sesungguhnya:'],
            ['type' => 'fields_table'],
        ];

        $v1 = ['blocks' => array_merge($head, [
            ['type' => 'paragraph', 'text' => "Bahwa benar yang bersangkutan adalah warga yang bertempat tinggal di alamat sebagaimana tersebut di atas. Surat Keterangan ini diberikan kepada yang bersangkutan untuk keperluan sebagaimana tersebut di atas.\n\nDemikian Surat Keterangan ini dibuat untuk dapat dipergunakan sebagaimana mestinya dan dapat dilanjutkan ke instansi terkait."],
            ['type' => 'signature'],
        ])];

        $v2 = ['blocks' => array_merge($head, [
            ['type' => 'paragraph', 'text' => "Bahwa benar yang bersangkutan adalah warga yang bertempat tinggal di alamat sebagaimana tersebut di atas. Surat Keterangan ini diberikan kepada yang bersangkutan sebagai/untuk keperluan :\n{{keperluan}}"],
            ['type' => 'paragraph', 'text' => 'Demikian Surat Keterangan ini dibuat untuk dapat dipergunakan sebagaimana mestinya dan dapat dilanjutkan ke Instansi terkait.'],
            ['type' => 'signature'],
        ])];

        $v3 = ['blocks' => [
            ['type' => 'kop'],
            ['type' => 'paragraph', 'text' => '>>No Reg : {{no_reg}}'],
            ['type' => 'title', 'text' => "SURAT KETERANGAN\nNomor : {{nomor_surat}}"],
            ['type' => 'paragraph', 'text' => '~Ketua RT {{rt}} / RW {{rw}} Kelurahan {{kelurahan}} Kecamatan {{kecamatan}} {{kota}} menerangkan dengan sesungguhnya :'],
            ['type' => 'fields_table'],
            ['type' => 'paragraph', 'text' => "Bahwa benar yang bersangkutan adalah warga yang bertempat tinggal di alamat sebagaimana tersebut di atas. Surat Keterangan ini diberikan kepada yang bersangkutan sebagai/untuk keperluan :\n{{keperluan}}"],
            ['type' => 'paragraph', 'text' => '~Demikian Surat Keterangan ini dibuat untuk dapat dipergunakan sebagaimana mestinya dan dapat dilanjutkan ke Instansi terkait.'],
            ['type' => 'signature'],
            ['type' => 'paragraph', 'text' => '>|No. Reg : {{no_reg}}'],
            ['type' => 'paragraph', 'text' => '^^Dokumen ini sah jika ditandatangani dan distempel oleh RT/RW'],
        ]];

        return [$v1, $v2, $v3];
    }

    // Idempoten. Memakai DB langsung supaya tidak bergantung pada konteks tenant.
    // Mengembalikan id template baru, atau null kalau RT itu sudah punya.
    public function ensureFor(int $tenantId, ?int $userId = null): ?int
    {
        $exists = DB::table('letter_templates')
            ->where('tenant_id', $tenantId)
            ->where('letter_type', self::TYPE)
            ->exists();

        if ($exists) {
            return null;
        }

        $userId ??= DB::table('users')->where('tenant_id', $tenantId)->value('id');

        return DB::transaction(function () use ($tenantId, $userId) {
            $now = now();

            $templateId = DB::table('letter_templates')->insertGetId([
                'tenant_id' => $tenantId,
                'name' => 'Surat Keterangan',
                'letter_type' => self::TYPE,
                'status' => 'active',
                'active_version_id' => null,
                'created_at' => $now,
                'updated_at' => $now,
            ]);

            $versionId = DB::table('letter_template_versions')->insertGetId([
                'tenant_id' => $tenantId,
                'letter_template_id' => $templateId,
                'version' => 1,
                'status' => 'approved',
                'schema' => json_encode(self::schema(), JSON_UNESCAPED_UNICODE),
                'layout' => json_encode(self::layout(), JSON_UNESCAPED_UNICODE),
                'number_format' => self::numberFormat(),
                'approved_at' => $now,
                'approved_by' => $userId,
                'created_by' => $userId,
                'created_at' => $now,
                'updated_at' => $now,
            ]);

            DB::table('letter_templates')->where('id', $templateId)->update(['active_version_id' => $versionId]);

            return $templateId;
        });
    }

    // Perbarui template standar yang belum pernah diubah RT (versi aktif masih v1).
    // Mengembalikan id versi baru, atau null kalau tidak ada yang perlu diubah.
    public function refreshFor(int $tenantId): ?int
    {
        $tpl = DB::table('letter_templates')
            ->where('tenant_id', $tenantId)
            ->where('letter_type', self::TYPE)
            ->first();

        if (! $tpl || ! $tpl->active_version_id) {
            return null;
        }

        $active = DB::table('letter_template_versions')->where('id', $tpl->active_version_id)->first();

        if (! $active) {
            return null;
        }

        $layout = json_decode($active->layout, true);

        if ($layout == self::layout() && json_decode($active->schema, true) == self::schema()) {
            return null; // sudah terbaru
        }

        $untouched = $layout == self::layout();
        foreach (self::legacyLayouts() as $old) {
            if ($layout == $old) {
                $untouched = true;
            }
        }

        if (! $untouched) {
            return null; // RT sudah mengubah template ini sendiri
        }

        return DB::transaction(function () use ($tpl, $active, $tenantId) {
            $now = now();
            $next = (int) DB::table('letter_template_versions')->where('letter_template_id', $tpl->id)->max('version') + 1;

            $versionId = DB::table('letter_template_versions')->insertGetId([
                'tenant_id' => $tenantId,
                'letter_template_id' => $tpl->id,
                'version' => $next,
                'status' => 'approved',
                'schema' => json_encode(self::schema(), JSON_UNESCAPED_UNICODE),
                'layout' => json_encode(self::layout(), JSON_UNESCAPED_UNICODE),
                'number_format' => self::numberFormat(),
                'approved_at' => $now,
                'approved_by' => $active->approved_by,
                'created_by' => $active->created_by,
                'created_at' => $now,
                'updated_at' => $now,
            ]);

            DB::table('letter_templates')->where('id', $tpl->id)->update(['active_version_id' => $versionId, 'updated_at' => $now]);

            return $versionId;
        });
    }
}
