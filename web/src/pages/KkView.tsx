import { Check, ChevronDown, Copy, MapPin, Pencil, Printer } from 'lucide-react';
import { useState } from 'react';

// Warna status warga: Pindah = kuning-oranye, Meninggal Dunia = abu-abu, di luar daerah = ungu-biru.
const warnaStatus = (s: string) =>
  s === 'Pindah' ? 'bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-300'
  : s === 'Meninggal Dunia' ? 'bg-slate-200 text-slate-700 dark:bg-slate-700 dark:text-slate-200'
  : 'bg-indigo-100 text-indigo-700 dark:bg-indigo-900/30 dark:text-indigo-300';

type C = [string, (m: any) => string, string?];

const tgl = (d: string) => (d ? d.slice(0, 10).split('-').reverse().join('-') : '-');
const v = (x: any) => (x ? String(x) : '-');
const esc = (x: string) => x.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

const COL1: C[] = [
  ['Nama Lengkap', (m) => v(m.name) + (m.resident_status && m.resident_status !== 'Aktif' ? ` (${m.resident_status})` : '')],
  ['NIK', (m) => v(m.nik)],
  ['Jenis Kelamin', (m) => (m.gender ? String(m.gender).toUpperCase() : '-')],
  ['Tempat Lahir', (m) => v(m.birth_place)],
  ['Tanggal Lahir', (m) => tgl(m.birth_date)],
  ['Agama', (m) => v(m.religion)],
  ['Pendidikan', (m) => v(m.education)],
  ['Jenis Pekerjaan', (m) => v(m.occupation)],
];
const COL2: C[] = [
  ['Status Perkawinan', (m) => v(m.marital_status)],
  ['Tanggal Perkawinan / Perceraian', (m) => tgl(m.marriage_date)],
  ['Status Hubungan dalam Keluarga', (m) => v(m.relation)],
  ['Kewarganegaraan', (m) => v(m.citizenship)],
  ['No. Paspor', (m) => v(m.passport_number), 'Dokumen Imigrasi'],
  ['No. KITAS/KITAP', (m) => v(m.kitas_number), 'Dokumen Imigrasi'],
  ['Ayah', (m) => v(m.father_name), 'Nama Orang Tua'],
  ['Ibu', (m) => v(m.mother_name), 'Nama Orang Tua'],
];

const info = (h: any): [string, string][][] => [
  [['Nama Kepala Keluarga', v(h.head_name)], ['Alamat', v(h.address)], ['RT/RW', `${h.rt || '-'} / ${h.rw || '-'}`], ['Desa/Kelurahan', v(h.village)]],
  [['Kecamatan', v(h.district)], ['Kabupaten/Kota', v(h.city)], ['Kode Pos', v(h.postal_code)], ['Provinsi', v(h.province)]],
];

function head(cols: C[]) {
  const rs = cols.some((c) => c[2]) ? 2 : 1;
  const r1: { t: string; rs: number; cs: number }[] = [{ t: 'No', rs, cs: 1 }];
  const r2: string[] = [];
  const seen = new Set<string>();
  cols.forEach((c) => {
    if (!c[2]) r1.push({ t: c[0], rs, cs: 1 });
    else {
      r2.push(c[0]);
      if (!seen.has(c[2])) {
        seen.add(c[2]);
        r1.push({ t: c[2], rs: 1, cs: cols.filter((x) => x[2] === c[2]).length });
      }
    }
  });
  return { r1, r2, n: cols.length + 1 };
}

const MIN_ROWS = 0;

function cetak(h: any, members: any[]) {
  const tabel = (cols: C[]) => {
    const { r1, r2, n } = head(cols);
    const rows = Math.max(members.length, MIN_ROWS);
    let body = '';
    for (let i = 0; i < rows; i++) {
      const m = members[i];
      body += `<tr><td class="c">${i + 1}</td>${cols.map((c) => `<td>${m ? esc(c[1](m)) : '&nbsp;'}</td>`).join('')}</tr>`;
    }
    return `<table><thead>
      <tr>${r1.map((x) => `<th rowspan="${x.rs}" colspan="${x.cs}">${esc(x.t)}</th>`).join('')}</tr>
      ${r2.length ? `<tr>${r2.map((x) => `<th>${esc(x)}</th>`).join('')}</tr>` : ''}
      <tr class="nr">${Array.from({ length: n }, (_, i) => `<td>(${i + 1})</td>`).join('')}</tr>
    </thead><tbody>${body}</tbody></table>`;
  };
  const kol = (rows: [string, string][]) => `<table class="info">${rows.map((r) => `<tr><td class="k">${esc(r[0])}</td><td>: ${esc(r[1])}</td></tr>`).join('')}</table>`;
  const [a, b] = info(h);
  const w = window.open('', '_blank');
  if (!w) return;
  w.document.write(`<!doctype html><html><head><meta charset="utf-8"><title>Kartu Keluarga ${esc(h.kk_number || '')}</title><style>
    @page{size:A4 landscape;margin:12mm} body{font:11px Arial,sans-serif;color:#111}
    h1{text-align:center;font-size:18px;margin:0;letter-spacing:1px;text-decoration:underline} .no{text-align:center;font-weight:bold;margin:2px 0 10px;font-size:13px}
    .grid{display:flex;gap:24px;margin-bottom:10px} .grid>div{flex:1}
    table{width:100%;border-collapse:collapse;margin-bottom:10px} th,td{border:1px solid #444;padding:3px 5px;text-align:left} th{background:#eee;font-size:10px;text-align:center}
    tbody td{height:16px} .nr td{text-align:center;font-size:9px;background:#f7f7f7;padding:1px}
    .info td{border:0;padding:1px 3px} .k{width:150px} .c{text-align:center}
    .foot{display:flex;justify-content:space-between;margin-top:14px;font-size:11px;page-break-inside:avoid}
    .foot>div{width:32%;text-align:center} .sp{height:56px} .foot .l{text-align:left}
  </style></head><body>
    <h1>KARTU KELUARGA</h1><p class="no">No. ${esc(v(h.kk_number))}</p>
    <div class="grid"><div>${kol(a)}</div><div>${kol(b)}</div></div>
    ${tabel(COL1)}${tabel(COL2)}
    <div class="foot">
      <div class="l">Dikeluarkan tanggal : ${esc(tgl(h.issued_date))}</div>
      <div>KEPALA KELUARGA<div class="sp"></div><b>${esc(v(h.head_name))}</b></div>
    </div>
  </body></html>`);
  w.document.close();
  w.focus();
  setTimeout(() => w.print(), 300);
}

const umur = (d: string) => {
  if (!d) return '';
  const t = new Date(d);
  if (isNaN(+t)) return '';
  const n = new Date();
  let u = n.getFullYear() - t.getFullYear();
  if (n.getMonth() < t.getMonth() || (n.getMonth() === t.getMonth() && n.getDate() < t.getDate())) u--;
  return u >= 0 ? `${u} th` : '';
};

const DETAIL: [string, (m: any) => string][] = [
  ['Tempat, Tgl. Lahir', (m) => [m.birth_place, m.birth_date ? tgl(m.birth_date) : ''].filter(Boolean).join(', ')],
  ['Agama', (m) => m.religion || ''],
  ['Pendidikan', (m) => m.education || ''],
  ['Pekerjaan', (m) => m.occupation || ''],
  ['Status Perkawinan', (m) => [m.marital_status, m.marriage_date ? tgl(m.marriage_date) : ''].filter(Boolean).join(' · ')],
  ['Kewarganegaraan', (m) => m.citizenship || ''],
  ['No. Paspor', (m) => m.passport_number || ''],
  ['No. KITAS/KITAP', (m) => m.kitas_number || ''],
  ['Nama Ayah', (m) => m.father_name || ''],
  ['Nama Ibu', (m) => m.mother_name || ''],
];

const inisial = (nama: string) =>
  String(nama || '?').trim().split(/\s+/).slice(0, 2).map((k) => k.charAt(0)).join('').toUpperCase();

function Salin({ teks, label, terang }: { teks: string; label: string; terang?: boolean }) {
  const [sudah, setSudah] = useState(false);
  if (!teks) return null;
  return (
    <button
      type="button"
      aria-label={`Salin ${label}`}
      title={`Salin ${label}`}
      onClick={() => navigator.clipboard?.writeText(teks).then(() => { setSudah(true); setTimeout(() => setSudah(false), 1500); })}
      className={`inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg transition-colors ${terang ? 'bg-white/10 text-white hover:bg-white/20' : 'text-slate-400 hover:bg-slate-100 hover:text-teal-700 dark:hover:bg-slate-800'}`}
    >
      {sudah ? <Check size={15} /> : <Copy size={15} />}
    </button>
  );
}

function Anggota({ m }: { m: any }) {
  const rinci = DETAIL.map(([k, f]) => [k, f(m)] as [string, string]).filter(([, x]) => x);
  const ringkas = [m.gender ? String(m.gender) : '', umur(m.birth_date)].filter(Boolean).join(' · ');
  const warna = m.gender === 'Perempuan'
    ? 'bg-amber-100 text-amber-800 dark:bg-amber-900/40 dark:text-amber-300'
    : 'bg-teal-100 text-teal-800 dark:bg-teal-900/40 dark:text-teal-300';
  return (
    <details className="group overflow-hidden rounded-xl border border-slate-200 bg-white transition-shadow open:shadow-md dark:border-slate-700 dark:bg-slate-900">
      <summary className="flex cursor-pointer list-none items-center gap-3 px-4 py-3 hover:bg-slate-50 dark:hover:bg-slate-800/50 [&::-webkit-details-marker]:hidden">
        <span aria-hidden className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-sm font-bold ${warna}`}>{inisial(m.name)}</span>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
            <span className="font-semibold text-slate-800 dark:text-white">{v(m.name)}</span>
            {m.relation && <span className="rounded-full bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-600 dark:bg-slate-800 dark:text-slate-300">{m.relation}</span>}
            {m.resident_status && m.resident_status !== 'Aktif' && <span className={`rounded-full px-2 py-0.5 text-xs font-medium ${warnaStatus(m.resident_status)}`}>{m.resident_status}</span>}
          </div>
          <p className="mt-0.5 text-xs text-slate-500">
            <span className="font-mono">{v(m.nik)}</span>
            {ringkas && <span className="block sm:inline"><span className="hidden sm:inline"> · </span>{ringkas}</span>}
          </p>
        </div>
        <ChevronDown size={18} className="shrink-0 text-slate-400 transition-transform group-open:rotate-180" />
      </summary>
      <div className="border-t border-slate-100 bg-slate-50/60 px-4 py-4 dark:border-slate-800 dark:bg-slate-800/30">
        {m.nik && (
          <div className="mb-3 flex items-center justify-between gap-2 rounded-lg border border-slate-200 bg-white py-1.5 pl-3 pr-1.5 dark:border-slate-700 dark:bg-slate-900">
            <p className="text-xs text-slate-500">NIK <span className="ml-2 font-mono text-sm font-semibold text-slate-800 dark:text-white">{m.nik}</span></p>
            <Salin teks={m.nik} label="NIK" />
          </div>
        )}
        {rinci.length === 0 ? (
          <p className="text-sm text-slate-400">Belum ada data lain.</p>
        ) : (
          <dl className="grid gap-x-6 gap-y-3 text-sm sm:grid-cols-2 md:grid-cols-3">
            {rinci.map(([k, val]) => (
              <div key={k} className="min-w-0">
                <dt className="text-xs text-slate-400">{k}</dt>
                <dd className="break-words font-medium text-slate-800 dark:text-slate-100">{val}</dd>
              </div>
            ))}
          </dl>
        )}
      </div>
    </details>
  );
}

export default function KkView({ h, members, onEdit }: { h: any; members: any[]; onEdit: () => void }) {
  const wilayah: [string, string][] = [
    ['RT / RW', h.rt || h.rw ? `${h.rt || '-'} / ${h.rw || '-'}` : '-'],
    ['Desa/Kelurahan', v(h.village)],
    ['Kecamatan', v(h.district)],
    ['Kabupaten/Kota', v(h.city)],
    ['Provinsi', v(h.province)],
    ['Kode Pos', v(h.postal_code)],
  ];
  const aktif = members.filter((m) => !['Pindah', 'Meninggal Dunia'].includes(m.resident_status));
  const jumlah: [string, number][] = [
    ['Anggota aktif', aktif.length],
    ['Laki-laki', aktif.filter((m) => m.gender === 'Laki-laki').length],
    ['Perempuan', aktif.filter((m) => m.gender === 'Perempuan').length],
    ['Pindah', members.filter((m) => m.resident_status === 'Pindah').length],
    ['Meninggal Dunia', members.filter((m) => m.resident_status === 'Meninggal Dunia').length],
  ];

  return (
    <div className="space-y-5 p-4 sm:p-5">
      <div className="flex justify-end gap-2">
        <button type="button" onClick={() => cetak(h, members)} className="inline-flex flex-1 items-center justify-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 sm:flex-none"><Printer size={16} /> Cetak</button>
        <button type="button" onClick={onEdit} className="inline-flex flex-1 items-center justify-center gap-2 rounded-lg bg-teal-700 px-4 py-2.5 text-sm font-semibold text-white hover:bg-teal-800 sm:flex-none"><Pencil size={16} /> Ubah data</button>
      </div>
      <section className="overflow-hidden rounded-2xl border border-slate-200 dark:border-slate-700">
        <div className="bg-gradient-to-br from-teal-700 to-teal-900 p-5 text-white">
          <p className="text-xs font-semibold uppercase tracking-widest text-teal-100">Kartu Keluarga</p>
          <div className="mt-1 flex items-center gap-2">
            <p className="break-all font-mono text-2xl font-bold tracking-wide sm:text-2xl">{v(h.kk_number)}</p>
            <Salin teks={h.kk_number || ''} label="nomor KK" terang />
          </div>
          <p className="mt-4 text-xs text-teal-100">Kepala Keluarga</p>
          <p className="text-base font-bold">{v(h.head_name)}</p>
          <p className="mt-1 flex items-start gap-1.5 text-sm text-teal-50">
            <MapPin size={15} className="mt-0.5 shrink-0" /> {v(h.address)}
          </p>
        </div>
        <dl className="grid grid-cols-2 gap-x-6 gap-y-3 bg-white p-5 text-sm dark:bg-slate-900 sm:grid-cols-3">
          {wilayah.map(([k, val]) => (
            <div key={k} className="min-w-0">
              <dt className="text-xs text-slate-400">{k}</dt>
              <dd className="break-words font-semibold text-slate-800 dark:text-slate-100">{val}</dd>
            </div>
          ))}
        </dl>
      </section>

      <div className="grid grid-cols-3 gap-3">
        {jumlah.map(([k, n]) => (
          <div key={k} className="rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-center dark:border-slate-700 dark:bg-slate-900">
            <p className="text-2xl font-bold tabular-nums text-slate-800 dark:text-white">{n}</p>
            <p className="text-xs text-slate-500">{k}</p>
          </div>
        ))}
      </div>

      <section>
        <h3 className="mb-2 text-base font-bold text-slate-700 dark:text-slate-200">Anggota Keluarga</h3>
        <div className="space-y-2">
          {members.length === 0 && <p className="rounded-xl border border-dashed border-slate-300 py-8 text-center text-sm text-slate-400">Belum ada anggota.</p>}
          {members.map((m, i) => <Anggota key={m.key ?? i} m={m} />)}
        </div>
      </section>
    </div>
  );
}
