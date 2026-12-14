<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Household;
use App\Models\Resident;
use App\Services\EntitlementService;
use Illuminate\Database\QueryException;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;

class HouseholdController extends Controller
{
    private const HOUSEHOLD_FIELDS = ['kk_number', 'head_name', 'address', 'rt', 'rw', 'village', 'district', 'city', 'province', 'postal_code'];

    private const MEMBER_FIELDS = [
        'nik', 'name', 'relation', 'gender', 'birth_place', 'birth_date', 'religion', 'education', 'occupation',
        'blood_type', 'marital_status', 'marriage_date', 'citizenship', 'passport_number', 'kitas_number',
        'father_name', 'mother_name', 'housing_status', 'ktp_status', 'resident_status', 'move_date', 'move_destination',
    ];

    private function rules(Request $request, ?int $ignoreId = null): array
    {
        $kk = Rule::unique('households', 'kk_number')->where('tenant_id', (int) $request->user()->tenant_id);
        if ($ignoreId) {
            $kk->ignore($ignoreId);
        }

        return [
            'kk_number' => ['nullable', 'digits:16', $kk],
            'head_name' => 'required|string|max:255',
            'address' => 'required|string|max:1000',
            'rt' => 'nullable|string|max:5',
            'rw' => 'nullable|string|max:5',
            'village' => 'nullable|string|max:100',
            'district' => 'nullable|string|max:100',
            'city' => 'nullable|string|max:100',
            'province' => 'nullable|string|max:100',
            'postal_code' => 'nullable|digits:5',

            'members' => 'nullable|array|max:40',
            'members.*.id' => 'nullable|integer',
            'members.*._delete' => 'nullable|boolean',
            'members.*.name' => 'sometimes|required|string|max:255',
            'members.*.nik' => ['nullable', 'digits:16', 'distinct'],
            'members.*.relation' => 'sometimes|required|string|max:50',
            'members.*.gender' => 'sometimes|required|in:Laki-laki,Perempuan',
            'members.*.birth_place' => 'nullable|string|max:100',
            'members.*.birth_date' => 'nullable|date',
            'members.*.religion' => 'nullable|string|max:50',
            'members.*.education' => 'nullable|string|max:100',
            'members.*.occupation' => 'nullable|string|max:100',
            'members.*.blood_type' => 'nullable|in:A,B,AB,O,-',
            'members.*.marital_status' => 'nullable|string|max:30',
            'members.*.marriage_date' => 'nullable|date',
            'members.*.citizenship' => 'nullable|in:WNI,WNA',
            'members.*.passport_number' => 'nullable|string|max:30',
            'members.*.kitas_number' => 'nullable|string|max:30',
            'members.*.father_name' => 'nullable|string|max:255',
            'members.*.mother_name' => 'nullable|string|max:255',
            'members.*.housing_status' => 'sometimes|nullable|required_unless:members.*.resident_status,Pindah,Meninggal Dunia|in:Milik Sendiri,Kontrak,Kos',
            'members.*.ktp_status' => 'sometimes|nullable|required_unless:members.*.resident_status,Pindah,Meninggal Dunia|in:Sesuai Domisili,Tidak Sesuai Domisili,KTP Luar Daerah',
            'members.*.resident_status' => 'nullable|in:Aktif,Belajar di Luar,Bekerja di Luar,Dinas di Luar,Pindah,Meninggal Dunia',
            'members.*.move_date' => 'nullable|date',
            'members.*.move_destination' => 'nullable|string|max:255',
        ];
    }

    private function messages(): array
    {
        return [
            'kk_number.unique' => 'Nomor KK ini sudah terdaftar di Data Warga.',
            'members.*.housing_status.required_unless' => 'Status tempat tinggal wajib diisi untuk setiap anggota.',
            'members.*.ktp_status.required_unless' => 'Status KTP wajib diisi untuk setiap anggota.',
            'kk_number.digits' => 'Nomor KK harus 16 digit.',
            'postal_code.digits' => 'Kode pos harus 5 digit.',
            'members.*.nik.digits' => 'NIK harus 16 digit.',
            'members.*.nik.distinct' => 'Ada NIK yang diisi dua kali di KK ini.',
        ];
    }

    private function fail(string $message): never
    {
        throw ValidationException::withMessages(['members' => [$message]]);
    }

    // KK tanpa nomor: kepala keluarga dan alamat yang sama dianggap data dobel.
    private function assertNotDuplicateHousehold(array $data, ?int $ignoreId = null): void
    {
        if (! empty($data['kk_number'])) {
            return;
        }

        $exists = Household::whereRaw('LOWER(TRIM(head_name)) = ?', [mb_strtolower(trim($data['head_name']))])
            ->whereRaw('LOWER(TRIM(address)) = ?', [mb_strtolower(trim($data['address']))])
            ->when($ignoreId, fn ($q) => $q->where('id', '!=', $ignoreId))
            ->exists();

        if ($exists) {
            throw ValidationException::withMessages([
                'head_name' => ['KK dengan kepala keluarga dan alamat yang sama sudah ada. Isi Nomor KK atau periksa data yang sudah ada.'],
            ]);
        }
    }

    // Kegagalan aturan unik di database (misalnya dua simpan bersamaan) dijadikan pesan yang jelas.
    private function guarded(callable $fn)
    {
        try {
            return DB::transaction($fn);
        } catch (QueryException $e) {
            $msg = $e->getMessage();
            if ($e->getCode() === '23505' || str_contains($msg, 'Duplicate entry') || str_contains(strtolower($msg), 'unique')) {
                $this->fail('Data dobel ditolak: Nomor KK atau NIK yang sama sudah terdaftar.');
            }
            throw $e;
        }
    }

    private function dist($query, string $col, array $order): array
    {
        $raw = (clone $query)->get([$col])->groupBy(fn ($r) => $r->$col ?: 'Belum diisi')->map->count();
        $out = [];
        foreach ($order as $label) {
            $out[] = ['label' => $label, 'count' => (int) ($raw[$label] ?? 0)];
        }
        $known = (int) collect($out)->sum('count');
        $other = (int) $raw->sum() - $known;
        if ($other > 0) {
            $out[] = ['label' => 'Belum diisi', 'count' => $other];
        }

        return $out;
    }

    public function stats(Request $request)
    {
        $gone = ['Pindah', 'Meninggal Dunia'];
        $away = ['Belajar di Luar', 'Bekerja di Luar', 'Dinas di Luar'];
        $active = Resident::whereNotIn('resident_status', $gone);
        $monthStart = now()->startOfMonth()->toDateString();

        $ages = ['Balita (0-5)' => 0, 'Anak (6-12)' => 0, 'Remaja (13-17)' => 0, 'Dewasa (18-59)' => 0, 'Lansia (60+)' => 0, 'Belum diisi' => 0];
        foreach ((clone $active)->get(['birth_date']) as $r) {
            $a = $r->birth_date?->age;
            if ($a === null || $a < 0 || $a > 120) { $ages['Belum diisi']++; continue; }
            $k = $a <= 5 ? 'Balita (0-5)' : ($a <= 12 ? 'Anak (6-12)' : ($a <= 17 ? 'Remaja (13-17)' : ($a <= 59 ? 'Dewasa (18-59)' : 'Lansia (60+)')));
            $ages[$k]++;
        }

        $housing = $this->dist($active, 'housing_status', ['Milik Sendiri', 'Kontrak', 'Kos']);
        $ktp = $this->dist($active, 'ktp_status', ['Sesuai Domisili', 'Tidak Sesuai Domisili', 'KTP Luar Daerah']);

        return response()->json([
            'households' => Household::count(),
            'residents' => (clone $active)->count(),
            'away' => Resident::whereIn('resident_status', $away)->count(),
            'moved_month' => Resident::where('resident_status', 'Pindah')->where('move_date', '>=', $monthStart)->count(),
            'died_month' => Resident::where('resident_status', 'Meninggal Dunia')->where('move_date', '>=', $monthStart)->count(),
            'wna' => (clone $active)->where('citizenship', 'WNA')->count(),
            'housing' => $housing,
            'ktp' => $ktp,
            'status' => $this->dist(Resident::query(), 'resident_status', ['Aktif', 'Belajar di Luar', 'Bekerja di Luar', 'Dinas di Luar', 'Pindah', 'Meninggal Dunia']),
            'gender' => $this->dist($active, 'gender', ['Laki-laki', 'Perempuan']),
            'ages' => collect($ages)->map(fn ($c, $l) => ['label' => $l, 'count' => $c])->values(),
            'incomplete' => [
                'kk_no_number' => Household::whereNull('kk_number')->count(),
                'kk_no_member' => Household::whereDoesntHave('residents', fn ($q) => $q->whereNotIn('resident_status', $gone))->count(),
                'no_housing' => (clone $active)->where(fn ($q) => $q->whereNull('housing_status')->orWhere('housing_status', ''))->count(),
                'no_ktp' => (clone $active)->where(fn ($q) => $q->whereNull('ktp_status')->orWhere('ktp_status', ''))->count(),
            ],
        ]);
    }

    // Pemeriksaan cepat saat mengetik di form: apakah Nomor KK atau NIK sudah terdaftar di RT ini.
    public function cekDobel(Request $request)
    {
        $kk = preg_replace('/\D/', '', (string) $request->query('kk_number', ''));
        $niks = collect((array) $request->query('niks', []))
            ->map(fn ($n) => preg_replace('/\D/', '', (string) $n))
            ->filter(fn ($n) => strlen($n) === 16)
            ->unique()->take(40)->values();
        $abaikan = (int) $request->query('ignore_household', 0);

        $kkAda = null;
        if (strlen($kk) === 16) {
            $h = Household::where('kk_number', $kk)
                ->when($abaikan, fn ($q) => $q->where('id', '!=', $abaikan))
                ->first(['id', 'head_name']);
            if ($h) {
                $kkAda = ['household_id' => $h->id, 'head_name' => $h->head_name];
            }
        }

        $nikAda = [];
        if ($niks->isNotEmpty()) {
            $baris = Resident::whereIn('nik', $niks)
                ->when($abaikan, fn ($q) => $q->where('household_id', '!=', $abaikan))
                ->get(['nik', 'name', 'household_id', 'resident_status']);
            $nomorKk = Household::whereIn('id', $baris->pluck('household_id'))->pluck('kk_number', 'id');
            foreach ($baris as $r) {
                $nikAda[$r->nik] = [
                    'name' => $r->name,
                    'kk_number' => $nomorKk[$r->household_id] ?? null,
                    'household_id' => $r->household_id,
                    'resident_status' => $r->resident_status,
                ];
            }
        }

        return response()->json(['kk' => $kkAda, 'niks' => (object) $nikAda]);
    }

    public function index(Request $request)
    {
        $query = Household::withCount(['residents' => fn ($q) => $q->whereNotIn('resident_status', ['Pindah', 'Meninggal Dunia']), 'residents as away_count' => fn ($q) => $q->whereIn('resident_status', ['Belajar di Luar', 'Bekerja di Luar', 'Dinas di Luar']), 'residents as gone_count' => fn ($q) => $q->whereIn('resident_status', ['Pindah', 'Meninggal Dunia'])])->latest();

        $q = trim((string) $request->query('q', ''));
        if ($q !== '') {
            $like = '%' . str_replace(['%', '_', '\\'], '', mb_substr($q, 0, 100)) . '%';
            $cocok = fn ($r) => $r->where(fn ($w) => $w->where('name', 'like', $like)->orWhere('nik', 'like', $like));

            // Dikelompokkan dalam satu where supaya batas per RT (tenant) tetap berlaku
            $query->where(fn ($w) => $w->where('head_name', 'like', $like)
                ->orWhere('kk_number', 'like', $like)
                ->orWhereHas('residents', $cocok));
        }

        // Unduhan Excel: semua KK (atau hasil pencarian) beserta seluruh anggotanya
        if ($request->boolean('export')) {
            return response()->json($query->with('residents')->get());
        }

        // Saat mencari, sertakan anggota yang cocok supaya tampil di tabel
        if ($q !== '') {
            $query->with(['residents' => $cocok]);
        }

        return \App\Support\Paged::respond($query, $request);
    }

    public function show(Request $request, int $id)
    {
        return response()->json(Household::with('residents')->findOrFail($id));
    }

    public function store(Request $request)
    {
        $validated = $request->validate($this->rules($request), $this->messages());
        $this->assertNotDuplicateHousehold($validated);

        app(EntitlementService::class)->assertWithinLimit(
            (int) $request->user()->tenant_id,
            'warga',
            Household::count()
        );

        $household = $this->guarded(function () use ($validated) {
            $household = Household::create(array_intersect_key($validated, array_flip(self::HOUSEHOLD_FIELDS)));
            $this->syncMembers($household, $validated['members'] ?? []);

            return $household;
        });

        return response()->json($household->load('residents'), 201);
    }

    public function update(Request $request, int $id)
    {
        $household = Household::findOrFail($id);
        $validated = $request->validate($this->rules($request, $id), $this->messages());
        $this->assertNotDuplicateHousehold($validated, $id);

        $this->guarded(function () use ($household, $validated) {
            $household->update(array_intersect_key($validated, array_flip(self::HOUSEHOLD_FIELDS)));
            $this->syncMembers($household, $validated['members'] ?? []);
        });

        return response()->json($household->fresh('residents'));
    }

    private const IMPOR_MAKS = 1000;

    private function validasiImpor(Request $request): array
    {
        return $request->validate([
            'rows' => 'required|array|min:1|max:' . self::IMPOR_MAKS,
            'rows.*' => 'array',
        ], [
            'rows.required' => 'Tidak ada baris data pada file.',
            'rows.min' => 'Tidak ada baris data pada file.',
            'rows.max' => 'Maksimal ' . self::IMPOR_MAKS . ' baris per unggahan. Pecah file menjadi beberapa bagian.',
        ])['rows'];
    }

    private function bersihImpor(array $row): array
    {
        $out = [];
        foreach (array_merge(self::HOUSEHOLD_FIELDS, self::MEMBER_FIELDS) as $k) {
            $v = $row[$k] ?? null;
            $v = is_scalar($v) ? trim((string) $v) : '';
            $out[$k] = $v === '' ? null : $v;
        }
        foreach (['kk_number', 'nik', 'postal_code'] as $k) {
            if ($out[$k] !== null) {
                $out[$k] = preg_replace('/\D+/', '', $out[$k]) ?: null;
            }
        }
        if ($out['gender'] !== null) {
            $g = strtolower($out['gender']);
            if (in_array($g, ['l', 'laki-laki', 'laki laki', 'pria', 'm', 'male'], true)) {
                $out['gender'] = 'Laki-laki';
            } elseif (in_array($g, ['p', 'perempuan', 'wanita', 'f', 'female'], true)) {
                $out['gender'] = 'Perempuan';
            }
        }
        foreach (['blood_type', 'citizenship'] as $k) {
            if ($out[$k] !== null) {
                $out[$k] = strtoupper($out[$k]);
            }
        }

        return $out;
    }

    private function analisisImpor(array $rows): array
    {
        $request = request();
        $groups = [];
        foreach ($rows as $i => $row) {
            $r = $this->bersihImpor((array) $row);
            $key = 'k' . ($r['kk_number'] ?? '');
            $groups[$key]['kk'] = $r['kk_number'] ?? '';
            $groups[$key]['baris'][] = $i + 2; // baris 1 = judul kolom
            $groups[$key]['rows'][] = $r;
        }

        $daftarKk = collect($groups)->pluck('kk')->filter()->map(fn ($v) => (string) $v)->values()->all();
        $kkAda = $daftarKk ? Household::whereIn('kk_number', $daftarKk)->pluck('kk_number')->map(fn ($v) => (string) $v)->all() : [];
        $daftarNik = collect($groups)->flatMap(fn ($g) => collect($g['rows'])->pluck('nik'))->filter()->map(fn ($v) => (string) $v)->unique()->values()->all();
        $nikAda = $daftarNik ? Resident::whereIn('nik', $daftarNik)->pluck('nik')->map(fn ($v) => (string) $v)->all() : [];

        $label = [
            'nik' => 'NIK', 'name' => 'Nama', 'relation' => 'Hubungan', 'gender' => 'Jenis kelamin',
            'birth_place' => 'Tempat lahir', 'birth_date' => 'Tanggal lahir', 'religion' => 'Agama',
            'occupation' => 'Pekerjaan', 'marital_status' => 'Status perkawinan',
            'housing_status' => 'Status tempat tinggal', 'ktp_status' => 'Status KTP',
            'resident_status' => 'Status warga', 'blood_type' => 'Golongan darah', 'citizenship' => 'Kewarganegaraan',
            'marriage_date' => 'Tanggal perkawinan', 'move_date' => 'Tanggal pindah',
        ];
        $labelKk = [
            'head_name' => 'Nama kepala keluarga', 'address' => 'Alamat', 'rt' => 'RT', 'rw' => 'RW',
            'village' => 'Kelurahan/Desa', 'district' => 'Kecamatan', 'city' => 'Kota/Kabupaten',
            'province' => 'Provinsi', 'postal_code' => 'Kode pos',
        ];
        // Kolom anggota yang ditandai kalau kosong (tidak menolak impor).
        $penting = ['gender', 'birth_place', 'birth_date', 'religion', 'occupation', 'marital_status', 'housing_status', 'ktp_status'];

        $nikTerlihat = [];
        $out = [];

        foreach ($groups as $g) {
            $kk = (string) $g['kk'];
            $errors = [];
            $warnings = [];
            $tidakValid = [];

            $h = [];
            foreach (self::HOUSEHOLD_FIELDS as $f) {
                $h[$f] = collect($g['rows'])->pluck($f)->filter()->first();
            }
            $kepala = collect($g['rows'])->first(fn ($r) => stripos((string) $r['relation'], 'kepala') !== false);
            if (empty($h['head_name'])) {
                $h['head_name'] = $kepala['name'] ?? ($g['rows'][0]['name'] ?? null);
            }

            $anggota = [];
            foreach ($g['rows'] as $r) {
                $m = [];
                foreach (self::MEMBER_FIELDS as $f) {
                    $m[$f] = $r[$f];
                }
                $m['resident_status'] = $m['resident_status'] ?: 'Aktif';
                $anggota[] = $m;
            }

            if ($kk === '') {
                $errors[] = 'Baris ' . implode(', ', array_slice($g['baris'], 0, 5)) . ' tidak punya nomor KK.';
            } else {
                $attrs = [];
                foreach ($anggota as $n => $_) {
                    foreach ($label as $f => $teks) {
                        $attrs["members.$n.$f"] = $teks . ' anggota ke-' . ($n + 1);
                    }
                }
                $v = \Illuminate\Support\Facades\Validator::make(
                    array_merge($h, ['members' => $anggota]),
                    $this->rules($request),
                    [
                        'kk_number.unique' => 'Nomor KK ini sudah terdaftar di Data Warga.',
                        'kk_number.digits' => 'Nomor KK harus 16 digit.',
                        'members.*.nik.digits' => 'NIK harus 16 digit.',
                        'members.*.nik.distinct' => 'Ada NIK yang diisi dua kali di KK ini.',
                    ],
                    $attrs
                );

                // Hanya No KK, NIK, dan Nama yang menolak. Sisanya jadi peringatan.
                $kunciError = [];
                if ($v->fails()) {
                    foreach ($v->errors()->messages() as $kunci => $pesan) {
                        if (preg_match('/^members\.(\d+)\.(\w+)$/', $kunci, $mm)) {
                            $n = (int) $mm[1];
                            $f = $mm[2];
                            if (in_array($f, ['nik', 'name'], true)) {
                                $kunciError[$kunci] = true;
                                foreach ($pesan as $p) {
                                    $errors[] = $p;
                                }
                            } elseif (isset($anggota[$n][$f]) && $anggota[$n][$f] !== null) {
                                $tidakValid[$n][] = $label[$f] ?? $f;
                                $anggota[$n][$f] = null;
                            }
                        } elseif ($kunci === 'kk_number') {
                            foreach ($pesan as $p) {
                                $errors[] = $p;
                            }
                        } elseif (isset($labelKk[$kunci])) {
                            if (! empty($h[$kunci])) {
                                $tidakValid['kk'][] = $labelKk[$kunci];
                                $h[$kunci] = null;
                            }
                        } else {
                            foreach ($pesan as $p) {
                                $errors[] = $p;
                            }
                        }
                    }
                }

                foreach ($anggota as $n => $m) {
                    $baris = $g['baris'][$n] ?? '?';
                    if (empty($m['name']) && ! isset($kunciError["members.$n.name"])) {
                        $errors[] = "Baris $baris: Nama wajib diisi.";
                    }
                    if (empty($m['nik']) && ! isset($kunciError["members.$n.nik"])) {
                        $errors[] = "Baris $baris: NIK wajib diisi.";
                    }
                }

                $kepalaAktif = array_filter($anggota, fn ($m) => stripos((string) $m['relation'], 'kepala') !== false
                    && ! in_array($m['resident_status'], ['Pindah', 'Meninggal Dunia'], true));
                if (count($kepalaAktif) > 1) {
                    $errors[] = 'Ada lebih dari satu Kepala Keluarga di KK ini.';
                }

                $orangSama = [];
                foreach ($anggota as $m) {
                    if (empty($m['name']) || empty($m['birth_date'])) {
                        continue;
                    }
                    $k = mb_strtolower(trim($m['name'])) . '|' . $m['birth_date'];
                    if (isset($orangSama[$k])) {
                        $errors[] = 'Anggota "' . trim($m['name']) . '" dengan tanggal lahir yang sama terisi dua kali.';
                    }
                    $orangSama[$k] = true;
                }

                if (in_array($kk, $kkAda, true)) {
                    $errors[] = 'Nomor KK ini sudah terdaftar di Data Warga.';
                }
                foreach ($anggota as $m) {
                    $nik = $m['nik'] ? (string) $m['nik'] : null;
                    if ($nik === null) {
                        continue;
                    }
                    if (in_array($nik, $nikAda, true)) {
                        $errors[] = "NIK $nik sudah terdaftar di Data Warga.";
                    }
                    if (isset($nikTerlihat[$nik]) && $nikTerlihat[$nik] !== $kk) {
                        $errors[] = "NIK $nik juga muncul di KK lain pada file ini.";
                    }
                    $nikTerlihat[$nik] ??= $kk;
                }

                // Peringatan: data kosong atau tidak valid (tetap diimpor).
                $kosongKk = [];
                foreach ($labelKk as $f => $teks) {
                    if (empty($h[$f])) {
                        $kosongKk[] = $teks;
                    }
                }
                if ($kosongKk) {
                    $warnings[] = 'Data KK: ' . implode(', ', $kosongKk) . ' belum diisi.';
                }
                if (! empty($tidakValid['kk'])) {
                    $warnings[] = 'Data KK: ' . implode(', ', array_unique($tidakValid['kk'])) . ' tidak valid, dikosongkan.';
                }
                foreach ($anggota as $n => $m) {
                    $nama = $m['name'] ?: 'Baris ' . ($g['baris'][$n] ?? '?');
                    $kosong = [];
                    foreach ($penting as $f) {
                        if (empty($m[$f]) && ! in_array($label[$f], $tidakValid[$n] ?? [], true)) {
                            $kosong[] = $label[$f];
                        }
                    }
                    if ($kosong) {
                        $warnings[] = "$nama: " . implode(', ', $kosong) . ' belum diisi.';
                    }
                    if (! empty($tidakValid[$n])) {
                        $warnings[] = "$nama: " . implode(', ', array_unique($tidakValid[$n])) . ' tidak valid, dikosongkan.';
                    }
                }
            }

            $out[] = [
                'kk' => $kk,
                'kepala' => $h['head_name'] ?? '-',
                'h' => $h,
                'anggota' => $anggota,
                'valid' => count($errors) === 0,
                'errors' => array_values(array_unique($errors)),
                'warnings' => array_values(array_unique($warnings)),
            ];
        }

        return $out;
    }

    public function importPreview(Request $request)
    {
        $hasil = collect($this->analisisImpor($this->validasiImpor($request)));

        return response()->json([
            'total_kk' => $hasil->count(),
            'kk_valid' => $hasil->where('valid', true)->count(),
            'kk_bermasalah' => $hasil->where('valid', false)->count(),
            'kk_peringatan' => $hasil->where('valid', true)->filter(fn ($g) => count($g['warnings']) > 0)->count(),
            'warga_valid' => $hasil->where('valid', true)->sum(fn ($g) => count($g['anggota'])),
            'kk' => $hasil->map(fn ($g) => [
                'kk' => $g['kk'], 'kepala' => $g['kepala'], 'jumlah' => count($g['anggota']),
                'valid' => $g['valid'], 'errors' => $g['errors'],
                'peringatan' => $g['warnings'],
            ])->values(),
        ]);
    }

    public function importStore(Request $request)
    {
        $valid = collect($this->analisisImpor($this->validasiImpor($request)))->where('valid', true)->values();

        if ($valid->isEmpty()) {
            throw ValidationException::withMessages(['rows' => ['Tidak ada KK yang valid untuk disimpan.']]);
        }

        // Batas paket: periksa apakah KK terakhir masih muat
        app(EntitlementService::class)->assertWithinLimit(
            (int) $request->user()->tenant_id,
            'warga',
            Household::count() + $valid->count() - 1
        );

        $kkMasuk = 0;
        $wargaMasuk = 0;
        $gagal = [];

        foreach ($valid as $g) {
            try {
                $this->guarded(function () use ($g) {
                    $household = Household::create(array_merge(
                        ['kk_number' => $g['kk']],
                        array_intersect_key($g['h'], array_flip(self::HOUSEHOLD_FIELDS))
                    ));
                    foreach ($g['anggota'] as $m) {
                        $data = [];
                        foreach (self::MEMBER_FIELDS as $k) {
                            $data[$k] = $m[$k] ?? null;
                        }
                        $household->residents()->create($data);
                    }
                });
                $kkMasuk++;
                $wargaMasuk += count($g['anggota']);
            } catch (ValidationException $ex) {
                $gagal[] = ['kk' => $g['kk'], 'pesan' => collect($ex->errors())->flatten()->implode(' ')];
            }
        }

        return response()->json(['kk_masuk' => $kkMasuk, 'warga_masuk' => $wargaMasuk, 'gagal' => $gagal]);
    }

    // Anggota ber-id diperbarui, tanpa id dibuat baru, _delete menghapus.
    // Anggota yang tidak dikirim dibiarkan, supaya data yang dipakai pengajuan surat tidak hilang diam-diam.
    private function syncMembers(Household $household, array $members): void
    {
        $own = Resident::where('household_id', $household->id)->pluck('id')->map(fn ($v) => (int) $v)->all();

        foreach ($members as $m) {
            if (isset($m['id']) && ! in_array((int) $m['id'], $own, true)) {
                $this->fail('Anggota tidak ditemukan di KK ini.');
            }
        }

        $deletes = array_values(array_filter($members, fn ($m) => ! empty($m['_delete'])));
        $active = array_values(array_filter($members, fn ($m) => empty($m['_delete']) && isset($m['name'])));

        // Hanya satu kepala keluarga.
        if (count(array_filter($active, fn ($m) => ($m['relation'] ?? '') === 'Kepala Keluarga' && ! in_array($m['resident_status'] ?? 'Aktif', ['Pindah', 'Meninggal Dunia'], true))) > 1) {
            $this->fail('Kepala Keluarga hanya boleh satu orang dalam satu KK.');
        }

        // Orang yang sama (nama + tanggal lahir) tidak boleh dua kali di satu KK.
        $seen = [];
        foreach ($active as $m) {
            if (empty($m['birth_date'])) {
                continue;
            }
            $k = mb_strtolower(trim($m['name'])) . '|' . $m['birth_date'];
            if (isset($seen[$k])) {
                $this->fail('Anggota "' . trim($m['name']) . '" dengan tanggal lahir yang sama terisi dua kali.');
            }
            $seen[$k] = true;
        }

        // NIK tidak boleh sudah dipakai warga lain di RT ini.
        $niks = array_values(array_filter(array_column($active, 'nik')));
        if ($niks) {
            $exclude = array_values(array_filter(array_map(
                fn ($m) => isset($m['id']) ? (int) $m['id'] : null,
                array_merge($active, $deletes)
            )));

            $dupes = Resident::whereIn('nik', $niks)
                ->when($exclude, fn ($q) => $q->whereNotIn('id', $exclude))
                ->get(['nik', 'name']);

            if ($dupes->isNotEmpty()) {
                $this->fail('NIK sudah terdaftar di Data Warga: '
                    . $dupes->map(fn ($r) => "{$r->nik} (atas nama {$r->name})")->implode(', '));
            }
        }

        // Hapus dulu, baru perbarui/tambah, supaya NIK pengganti tidak bentrok dengan yang dihapus.
        foreach ($deletes as $m) {
            if (! isset($m['id'])) {
                continue;
            }
            try {
                Resident::where('household_id', $household->id)->where('id', (int) $m['id'])->delete();
            } catch (QueryException $e) {
                $this->fail('Anggota tidak bisa dihapus karena sudah dipakai pengajuan surat.');
            }
        }

        foreach ($active as $m) {
            $data = [];
            foreach (self::MEMBER_FIELDS as $f) {
                $data[$f] = $m[$f] ?? null;
            }
            $data['citizenship'] = $data['citizenship'] ?: 'WNI';
            $data['resident_status'] = $data['resident_status'] ?: 'Aktif';
            if ($data['resident_status'] === 'Aktif') {
                $data['move_date'] = null;
            }
            if (! in_array($data['resident_status'], ['Pindah', 'Belajar di Luar', 'Bekerja di Luar', 'Dinas di Luar'], true)) {
                $data['move_destination'] = null;
            }

            if (isset($m['id'])) {
                Resident::where('household_id', $household->id)->findOrFail((int) $m['id'])->update($data);
            } else {
                $household->residents()->create($data);
            }
        }
    }
}
