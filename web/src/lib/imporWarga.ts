import readXlsxFile from 'read-excel-file';

export type BarisImpor = Record<string, string>;

const norm = (s: unknown) => String(s ?? '').toLowerCase().replace(/[^a-z0-9]/g, '');

const ALIAS: Record<string, string[]> = {
  kk_number: ['nokk', 'kk', 'nomorkk', 'nomorkartukeluarga'],
  head_name: ['kepalakeluarga', 'namakepala', 'namakepalakeluarga'],
  address: ['alamat'],
  rt: ['rt'],
  rw: ['rw'],
  village: ['kelurahan', 'desa', 'deskel', 'desakelurahan', 'kelurahandesa'],
  district: ['kecamatan'],
  city: ['kota', 'kabupaten', 'kabupatenkota', 'kotakabupaten'],
  province: ['provinsi'],
  postal_code: ['kodepos'],
  nik: ['nik', 'nomorindukkependudukan'],
  name: ['nama', 'namalengkap'],
  relation: ['hubungan', 'statushubungan', 'statushubungandalamkeluarga', 'shdk'],
  gender: ['jeniskelamin', 'kelamin', 'jk'],
  birth_place: ['tempatlahir'],
  birth_date: ['tanggallahir', 'tgllahir'],
  religion: ['agama'],
  education: ['pendidikan'],
  occupation: ['pekerjaan'],
  blood_type: ['golongandarah', 'goldarah'],
  marital_status: ['statusperkawinan', 'statuskawin'],
  marriage_date: ['tanggalperkawinan', 'tglperkawinan'],
  citizenship: ['kewarganegaraan'],
  passport_number: ['nopaspor', 'nomorpaspor'],
  kitas_number: ['nokitas', 'nomorkitas'],
  father_name: ['namaayah', 'ayah'],
  mother_name: ['namaibu', 'ibu'],
  housing_status: ['statustempattinggal', 'tempattinggal'],
  ktp_status: ['statusktp'],
  resident_status: ['statuswarga', 'statuspenduduk', 'status'],
  move_date: ['tanggalpindah', 'tglpindah'],
  move_destination: ['tujuanpindah'],
};

const KOLOM_TEMPLATE: [string, string][] = [
  ['kk_number', 'No KK'], ['head_name', 'Kepala Keluarga'], ['address', 'Alamat'], ['rt', 'RT'], ['rw', 'RW'],
  ['village', 'Kelurahan'], ['district', 'Kecamatan'], ['city', 'Kota'], ['province', 'Provinsi'], ['postal_code', 'Kode Pos'],
  ['nik', 'NIK'], ['name', 'Nama'], ['relation', 'Hubungan'], ['gender', 'Jenis Kelamin'],
  ['birth_place', 'Tempat Lahir'], ['birth_date', 'Tanggal Lahir'], ['religion', 'Agama'], ['education', 'Pendidikan'],
  ['occupation', 'Pekerjaan'], ['blood_type', 'Golongan Darah'], ['marital_status', 'Status Perkawinan'],
  ['marriage_date', 'Tanggal Perkawinan'], ['citizenship', 'Kewarganegaraan'], ['passport_number', 'No Paspor'],
  ['kitas_number', 'No KITAS'], ['father_name', 'Nama Ayah'], ['mother_name', 'Nama Ibu'],
  ['housing_status', 'Status Tempat Tinggal'], ['ktp_status', 'Status KTP'], ['resident_status', 'Status Warga'],
  ['move_date', 'Tanggal Pindah'], ['move_destination', 'Tujuan Pindah'],
];

const PETA: Record<string, string> = {};
for (const [field, daftar] of Object.entries(ALIAS)) {
  PETA[norm(field)] = field;
  for (const a of daftar) PETA[a] = field;
}

const FIELD_TANGGAL = new Set(['birth_date', 'marriage_date', 'move_date']);

function dua(n: number) {
  return String(n).padStart(2, '0');
}

function selJadiTeks(v: unknown, field: string): string {
  if (v === null || v === undefined) return '';
  if (v instanceof Date) {
    return `${v.getUTCFullYear()}-${dua(v.getUTCMonth() + 1)}-${dua(v.getUTCDate())}`;
  }
  if (typeof v === 'number') {
    // Angka panjang (KK/NIK) jangan jadi notasi ilmiah
    return Number.isInteger(v) ? v.toLocaleString('fullwide', { useGrouping: false }) : String(v);
  }
  const s = String(v).trim();
  if (FIELD_TANGGAL.has(field)) {
    const m = s.match(/^(\d{1,2})[/\-.](\d{1,2})[/\-.](\d{4})$/);
    if (m) {
      const [, d, mo, y] = m as unknown as string[];
      return `${y}-${dua(Number(mo))}-${dua(Number(d))}`;
    }
  }
  return s;
}

export async function bacaFileImpor(file: File): Promise<{ rows: BarisImpor[]; tidakDikenal: string[] }> {
  const nama = file.name.toLowerCase();
  if (!nama.endsWith('.xlsx')) throw new Error('Format file harus .xlsx (Excel).');
  const tabel = (await readXlsxFile(file)) as unknown as unknown[][];

  const judul = tabel[0] ?? [];
  const peta: (string | null)[] = judul.map((j) => PETA[norm(j)] ?? null);
  const tidakDikenal = judul.filter((j, i) => !peta[i] && String(j ?? '').trim() !== '').map((j) => String(j));

  if (!peta.includes('kk_number') || !peta.includes('name')) {
    throw new Error('Kolom "No KK" dan "Nama" wajib ada di baris judul. Unduh template untuk contoh.');
  }

  const rows: BarisImpor[] = [];
  for (const sel of tabel.slice(1)) {
    const obj: BarisImpor = {};
    let ada = false;
    peta.forEach((field, i) => {
      if (!field) return;
      const teks = selJadiTeks(sel[i], field);
      if (teks !== '') ada = true;
      obj[field] = teks;
    });
    if (ada) rows.push(obj);
  }
  return { rows, tidakDikenal };
}

export async function unduhTemplateImpor() {
  const contoh = [
    '3171010101010001', 'Budi Santoso', 'Jl. Melati No. 5', '01', '02', 'Sukamaju', 'Cibeunying', 'Bandung', 'Jawa Barat', '40111',
    '3171010101800001', 'Budi Santoso', 'Kepala Keluarga', 'Laki-laki', 'Bandung', '1980-01-01', 'Islam', 'S1', 'Karyawan Swasta',
    'O', 'Kawin', '', 'WNI', '', '', 'Ahmad', 'Siti', 'Milik Sendiri', 'Sesuai Domisili', 'Aktif', '', '',
  ];
  const ExcelJS = (await import('exceljs')).default;
  const wb = new ExcelJS.Workbook();
  const ws = wb.addWorksheet('Data Warga');
  const judul = KOLOM_TEMPLATE.map(([, l]) => l);
  ws.addRow(judul);
  ws.addRow(contoh);
  // Semua kolom berformat Teks (termasuk 1000 baris kosong di bawahnya)
  for (let r = 1; r <= 1000; r++) {
    for (let c = 1; c <= judul.length; c++) ws.getCell(r, c).numFmt = '@';
  }
  const head = ws.getRow(1);
  head.font = { bold: true, color: { argb: 'FFFFFFFF' } };
  head.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF0F766E' } };
  head.alignment = { vertical: 'middle', wrapText: true };
  judul.forEach((j, i) => { ws.getColumn(i + 1).width = Math.max(14, j.length + 4); });
  ws.views = [{ state: 'frozen', ySplit: 1 }];

  const buf = await wb.xlsx.writeBuffer();
  const url = URL.createObjectURL(new Blob([buf], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }));
  const a = document.createElement('a');
  a.href = url;
  a.download = 'template-impor-warga.xlsx';
  a.click();
  URL.revokeObjectURL(url);
}
