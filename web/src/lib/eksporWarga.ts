import { api } from './api';
import { toast } from './toast';

// Pembuat file .xlsx sederhana. Semua isi disimpan sebagai teks supaya NIK 16 digit tidak berubah.

const tanggal = (v?: string | null) => (v ? v.slice(0, 10).split('-').reverse().join('-') : '');

const KOLOM: [string, number, (h: any, r: any) => unknown][] = [
  ['Nomor KK', 19, (h) => h.kk_number],
  ['Kepala Keluarga', 24, (h) => h.head_name],
  ['NIK', 19, (_, r) => r.nik],
  ['Nama', 26, (_, r) => r.name],
  ['Hubungan', 16, (_, r) => r.relation],
  ['Jenis Kelamin', 14, (_, r) => r.gender],
  ['Tempat Lahir', 16, (_, r) => r.birth_place],
  ['Tanggal Lahir', 14, (_, r) => tanggal(r.birth_date)],
  ['Agama', 11, (_, r) => r.religion],
  ['Pendidikan', 20, (_, r) => r.education],
  ['Pekerjaan', 20, (_, r) => r.occupation],
  ['Gol. Darah', 11, (_, r) => r.blood_type],
  ['Status Perkawinan', 18, (_, r) => r.marital_status],
  ['Kewarganegaraan', 17, (_, r) => r.citizenship],
  ['Nama Ayah', 22, (_, r) => r.father_name],
  ['Nama Ibu', 22, (_, r) => r.mother_name],
  ['Status Rumah', 15, (_, r) => r.housing_status],
  ['Status KTP', 20, (_, r) => r.ktp_status],
  ['Status Warga', 17, (_, r) => r.resident_status],
  ['Alamat', 40, (h) => h.address],
  ['RT', 5, (h) => h.rt],
  ['RW', 5, (h) => h.rw],
  ['Kelurahan', 20, (h) => h.village],
  ['Kecamatan', 18, (h) => h.district],
  ['Kota/Kabupaten', 18, (h) => h.city],
  ['Provinsi', 18, (h) => h.province],
  ['Kode Pos', 10, (h) => h.postal_code],
];

const xml = (v: unknown) =>
  String(v ?? '')
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, '')
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

function huruf(i: number): string {
  return (i >= 26 ? huruf(Math.floor(i / 26) - 1) : '') + String.fromCharCode(65 + (i % 26));
}

const CRC = Array.from({ length: 256 }, (_, n) => {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  return c >>> 0;
});

function crc32(b: Uint8Array) {
  let c = 0xffffffff;
  for (let i = 0; i < b.length; i++) c = CRC[(c ^ b[i]) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

// ZIP tanpa kompresi, cukup untuk membungkus isi .xlsx
function zip(files: [string, string][]): Blob {
  const enc = new TextEncoder();
  const isi: BlobPart[] = [];
  const pusat: BlobPart[] = [];
  let offset = 0;
  let panjangPusat = 0;

  for (const [nama, teks] of files) {
    const n = enc.encode(nama);
    const d = enc.encode(teks);
    const crc = crc32(d);

    const lokal = new DataView(new ArrayBuffer(30));
    lokal.setUint32(0, 0x04034b50, true);
    lokal.setUint16(4, 20, true);
    lokal.setUint16(12, 0x21, true);
    lokal.setUint32(14, crc, true);
    lokal.setUint32(18, d.length, true);
    lokal.setUint32(22, d.length, true);
    lokal.setUint16(26, n.length, true);

    const c = new DataView(new ArrayBuffer(46));
    c.setUint32(0, 0x02014b50, true);
    c.setUint16(4, 20, true);
    c.setUint16(6, 20, true);
    c.setUint16(14, 0x21, true);
    c.setUint32(16, crc, true);
    c.setUint32(20, d.length, true);
    c.setUint32(24, d.length, true);
    c.setUint16(28, n.length, true);
    c.setUint32(42, offset, true);

    isi.push(lokal.buffer, n, d);
    pusat.push(c.buffer, n);
    offset += 30 + n.length + d.length;
    panjangPusat += 46 + n.length;
  }

  const akhir = new DataView(new ArrayBuffer(22));
  akhir.setUint32(0, 0x06054b50, true);
  akhir.setUint16(8, files.length, true);
  akhir.setUint16(10, files.length, true);
  akhir.setUint32(12, panjangPusat, true);
  akhir.setUint32(16, offset, true);

  return new Blob([...isi, ...pusat, akhir.buffer], {
    type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  });
}

export function buatExcel(households: any[]): Blob {
  const baris: string[][] = [['No', ...KOLOM.map((k) => k[0])]];
  for (const h of households) {
    for (const r of h.residents?.length ? h.residents : [{}]) {
      baris.push([String(baris.length), ...KOLOM.map((k) => String(k[2](h, r) ?? ''))]);
    }
  }

  const rows = baris
    .map((b, y) => `<row r="${y + 1}">${b.map((v, x) =>
      `<c r="${huruf(x)}${y + 1}" t="inlineStr"${y === 0 ? ' s="1"' : ''}><is><t xml:space="preserve">${xml(v)}</t></is></c>`).join('')}</row>`)
    .join('');
  const lebar = [6, ...KOLOM.map((k) => k[1])]
    .map((w, i) => `<col min="${i + 1}" max="${i + 1}" width="${w}" customWidth="1"/>`).join('');
  const ujung = `${huruf(KOLOM.length)}${baris.length}`;

  const kepala = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>';
  const ns = 'http://schemas.openxmlformats.org';
  const tipe = 'application/vnd.openxmlformats-officedocument.spreadsheetml';

  return zip([
    ['[Content_Types].xml', `${kepala}<Types xmlns="${ns}/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="${tipe}.sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="${tipe}.worksheet+xml"/><Override PartName="/xl/styles.xml" ContentType="${tipe}.styles+xml"/></Types>`],
    ['_rels/.rels', `${kepala}<Relationships xmlns="${ns}/package/2006/relationships"><Relationship Id="rId1" Type="${ns}/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>`],
    ['xl/workbook.xml', `${kepala}<workbook xmlns="${ns}/spreadsheetml/2006/main" xmlns:r="${ns}/officeDocument/2006/relationships"><sheets><sheet name="Data Warga" sheetId="1" r:id="rId1"/></sheets></workbook>`],
    ['xl/_rels/workbook.xml.rels', `${kepala}<Relationships xmlns="${ns}/package/2006/relationships"><Relationship Id="rId1" Type="${ns}/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/><Relationship Id="rId2" Type="${ns}/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>`],
    ['xl/styles.xml', `${kepala}<styleSheet xmlns="${ns}/spreadsheetml/2006/main"><fonts count="2"><font><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="11"/><color rgb="FFFFFFFF"/><name val="Calibri"/></font></fonts><fills count="3"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="FF0F766E"/></patternFill></fill></fills><borders count="1"><border/></borders><cellStyleXfs count="1"><xf/></cellStyleXfs><cellXfs count="2"><xf xfId="0"/><xf xfId="0" fontId="1" fillId="2" applyFont="1" applyFill="1"/></cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>`],
    ['xl/worksheets/sheet1.xml', `${kepala}<worksheet xmlns="${ns}/spreadsheetml/2006/main"><sheetViews><sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews><cols>${lebar}</cols><sheetData>${rows}</sheetData><autoFilter ref="A1:${ujung}"/></worksheet>`],
  ]);
}

function simpan(blob: Blob, nama: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = nama;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10000);
}

const hariIni = () => new Date().toLocaleDateString('sv-SE');

// Setiap KK harus membawa anggotanya. Kalau daftar datang tanpa anggota, ambil dari detail KK (5 sekaligus).
async function lengkapi(list: any[]): Promise<any[]> {
  const hasil = [...list];
  for (let i = 0; i < hasil.length; i += 5) {
    await Promise.all(hasil.slice(i, i + 5).map(async (h, j) => {
      if (!h.residents?.length) hasil[i + j] = (await api.get(`/households/${h.id}`)).data;
    }));
  }
  return hasil;
}

// Semua warga, atau hanya KK yang cocok dengan pencarian
export async function unduhWarga(q: string) {
  try {
    const res = await api.get('/households', { params: { export: 1, q: q || undefined } });
    if (!res.data.length) return toast.error('Tidak ada data untuk diunduh.');
    simpan(buatExcel(await lengkapi(res.data)), `data-warga-${q ? 'pencarian-' : ''}${hariIni()}.xlsx`);
    toast.success('File Excel diunduh. Berisi data pribadi, simpan dengan aman.');
  } catch {
    toast.error('Gagal mengunduh data warga.');
  }
}

export async function unduhKK(id: number) {
  try {
    const { data } = await api.get(`/households/${id}`);
    const nama = String(data.head_name || 'keluarga').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
    simpan(buatExcel([data]), `kk-${nama}-${hariIni()}.xlsx`);
    toast.success('File Excel diunduh. Berisi data pribadi, simpan dengan aman.');
  } catch {
    toast.error('Gagal mengunduh data keluarga.');
  }
}
