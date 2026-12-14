import { useEffect, useState } from 'react';
import type { FormEvent, ReactNode } from 'react';
import { ChevronDown } from 'lucide-react';
import { api } from '../lib/api';
import KopPreview, { KOP_DEFAULTS, type KopStyle } from '../pages/surat/KopPreview';

const display = { fontFamily: "'Bricolage Grotesque', 'Plus Jakarta Sans', sans-serif" };

type Form = Record<string, string>;
type Bidang = { key: string; label: string; angka?: boolean };

const PENANDATANGAN: Bidang[] = [
  { key: 'signer_name', label: 'Nama Ketua RT' },
  { key: 'signer_title', label: 'Jabatan RT (boleh kosong)' },
  { key: 'rw_signer_name', label: 'Nama Ketua RW' },
  { key: 'rw_signer_title', label: 'Jabatan RW (boleh kosong)' },
];
const WILAYAH: Bidang[] = [
  { key: 'rt_number', label: 'Nomor RT', angka: true },
  { key: 'rw_number', label: 'Nomor RW', angka: true },
  { key: 'address', label: 'Alamat' },
  { key: 'village', label: 'Kelurahan/Desa' },
  { key: 'district', label: 'Kecamatan' },
  { key: 'city', label: 'Kota/Kabupaten' },
  { key: 'province', label: 'Provinsi' },
  { key: 'postal_code', label: 'Kode pos', angka: true },
];
const SEMUA = [...PENANDATANGAN, ...WILAYAH];

const LABELS: Record<string, string> = {
  rt_number: 'Nomor RT',
  rw_number: 'Nomor RW',
  address: 'Alamat',
  signer_name: 'Nama Ketua RT',
  rw_signer_name: 'Nama Ketua RW',
};

const inputCls = 'w-full rounded-xl border border-slate-300 bg-white px-4 py-3 text-base text-slate-800 outline-none focus:border-teal-600 focus:ring-2 focus:ring-teal-500';
const labelCls = 'mb-1.5 block text-sm font-bold text-slate-700';

function Bagian({ judul, ket, awal = false, children }: { judul: string; ket?: string; awal?: boolean; children: ReactNode }) {
  const [buka, setBuka] = useState(awal);
  return (
    <section className="rounded-2xl border border-slate-200 bg-white">
      <button type="button" onClick={() => setBuka((v) => !v)} aria-expanded={buka} className="flex min-h-14 w-full items-center gap-3 px-4 text-left">
        <span className="min-w-0 flex-1">
          <b className="block text-base" style={display}>{judul}</b>
          {ket && <span className="block truncate text-xs text-slate-500">{ket}</span>}
        </span>
        <ChevronDown size={20} className={`shrink-0 text-slate-400 transition ${buka ? 'rotate-180' : ''}`} />
      </button>
      {buka && <div className="space-y-4 border-t border-slate-100 p-4">{children}</div>}
    </section>
  );
}

function Pilih<T extends string>({ label, value, options, onChange }: { label: string; value: T; options: { v: T; t: string }[]; onChange: (v: T) => void }) {
  return (
    <div>
      <label className={labelCls}>{label}</label>
      <select value={value} onChange={(e) => onChange(e.target.value as T)} className={inputCls}>
        {options.map((o) => <option key={o.v} value={o.v}>{o.t}</option>)}
      </select>
    </div>
  );
}

// Layar Kop dan Penandatangan untuk HP. Alamat API dan aturan sama dengan versi desktop.
export default function KopSuratHP() {
  const [form, setForm] = useState<Form>({});
  const [style, setStyle] = useState<KopStyle>(KOP_DEFAULTS);
  const [orgName, setOrgName] = useState('');
  const [missing, setMissing] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState('');

  const apply = (data: any) => {
    const lh = data.letterhead || {};
    const next: Form = {};
    SEMUA.forEach((f) => (next[f.key] = lh[f.key] ?? ''));
    setForm(next);
    setOrgName(lh.name || '');
    setStyle({ ...KOP_DEFAULTS, ...(data.style || {}) });
    setMissing(data.missing || []);
  };

  useEffect(() => {
    api
      .get('/letterhead')
      .then((res) => apply(res.data))
      .catch((e) => setError(e.response?.data?.message || 'Gagal memuat data.'))
      .finally(() => setLoading(false));
  }, []);

  const set = <K extends keyof KopStyle>(k: K, v: KopStyle[K]) => {
    setStyle((s) => ({ ...s, [k]: v }));
    setSaved(false);
  };

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setSaved(false);
    setError('');
    try {
      const payload: Record<string, any> = {};
      Object.entries(form).forEach(([k, v]) => (payload[k] = v.trim() === '' ? null : v.trim()));
      payload.style = style;
      const res = await api.put('/letterhead', payload);
      apply(res.data);
      setSaved(true);
    } catch (err: any) {
      const errors = err.response?.data?.errors;
      setError(errors ? (Object.values(errors).flat() as string[]).join(' ') : err.response?.data?.message || 'Gagal menyimpan.');
    } finally {
      setSaving(false);
    }
  };

  if (loading) return <p className="py-10 text-center text-sm text-slate-400">Memuat data kop...</p>;

  const isi = (b: Bidang) => (
    <div key={b.key}>
      <label className={labelCls}>{b.label}</label>
      <input
        type="text"
        inputMode={b.angka ? 'numeric' : undefined}
        value={form[b.key] ?? ''}
        onChange={(e) => { setForm({ ...form, [b.key]: e.target.value }); setSaved(false); }}
        className={inputCls}
      />
    </div>
  );

  const rt = form.rt_number?.trim();
  const rw = form.rw_number?.trim();

  return (
    <form onSubmit={submit} className="space-y-4">
      {missing.length > 0 && (
        <div className="rounded-2xl bg-amber-50 px-4 py-3">
          <p className="text-base font-bold text-amber-900" style={display}>Lengkapi dulu</p>
          <p className="text-sm text-amber-700">{missing.map((m) => LABELS[m] || m).join(', ')}</p>
        </div>
      )}

      <Bagian judul="Penandatangan" awal={missing.some((m) => m.includes('signer'))}
        ket={form.signer_name?.trim() ? `Ketua RT: ${form.signer_name.trim()}` : 'Ketua RT: belum diisi'}>
        {PENANDATANGAN.map(isi)}
      </Bagian>

      <Bagian judul="Wilayah" awal={missing.some((m) => ['rt_number', 'rw_number', 'address'].includes(m))}
        ket={rt || rw ? `RT ${rt || '-'} / RW ${rw || '-'}` : 'Belum diisi'}>
        {WILAYAH.map(isi)}
      </Bagian>

      <Bagian judul="Tampilan kop" ket="Opsional">
        <Pilih label="Model kop" value={style.model} onChange={(v) => set('model', v)}
          options={[{ v: 'resmi', t: 'Resmi' }, { v: 'ringkas', t: 'Ringkas' }]} />
        <Pilih label="Posisi teks kop" value={style.align} onChange={(v) => set('align', v)}
          options={[{ v: 'center', t: 'Di tengah' }, { v: 'left', t: 'Rata kiri' }]} />
        <Pilih label="Ukuran tulisan kop" value={style.scale} onChange={(v) => set('scale', v)}
          options={[{ v: 'small', t: 'Kecil' }, { v: 'normal', t: 'Normal' }, { v: 'large', t: 'Besar' }]} />
        <Pilih label="Garis pemisah" value={style.line} onChange={(v) => set('line', v)}
          options={[{ v: 'none', t: 'Tanpa' }, { v: 'single', t: 'Tipis' }, { v: 'thick', t: 'Tebal' }, { v: 'double', t: 'Ganda' }]} />
        <Pilih label="Ruang tanda tangan" value={style.sign_space} onChange={(v) => set('sign_space', v)}
          options={[{ v: 'small', t: 'Sempit' }, { v: 'normal', t: 'Normal' }, { v: 'large', t: 'Lebar' }]} />
        <Pilih label="Gaya tanda tangan" value={style.sign_style} onChange={(v) => set('sign_style', v)}
          options={[{ v: 'formal', t: 'Formal (garis dan kurung)' }, { v: 'klasik', t: 'Klasik (nama digarisbawahi)' }]} />
        {style.model === 'ringkas' && (
          <Pilih label="Baris nama organisasi" value={style.show_org ? 'ya' : 'tidak'} onChange={(v) => set('show_org', v === 'ya')}
            options={[{ v: 'ya', t: 'Tampilkan' }, { v: 'tidak', t: 'Sembunyikan' }]} />
        )}
      </Bagian>

      <Bagian judul="Pratinjau kop" ket="Lihat hasilnya di surat">
        <div className="overflow-x-auto"><KopPreview form={form} orgName={orgName} style={style} /></div>
      </Bagian>

      <div className="sticky bottom-0 -mx-4 -mb-4 space-y-2 border-t border-slate-200 bg-white px-4 pb-[calc(env(safe-area-inset-bottom)+0.75rem)] pt-3">
        {error && <p role="alert" className="rounded-xl bg-red-50 px-4 py-2 text-sm font-semibold text-red-600">{error}</p>}
        {saved && <p role="status" className="rounded-xl bg-emerald-50 px-4 py-2 text-sm font-semibold text-emerald-700">Tersimpan.</p>}
        <button type="submit" disabled={saving} className="flex min-h-14 w-full items-center justify-center rounded-2xl bg-teal-700 text-base font-bold text-white active:bg-teal-800 disabled:opacity-60">
          {saving ? 'Menyimpan...' : 'Simpan'}
        </button>
      </div>
    </form>
  );
}
