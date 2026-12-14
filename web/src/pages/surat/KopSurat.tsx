import { useEffect, useState } from 'react';
import { api } from '../../lib/api';
import KopPreview, { KOP_DEFAULTS, type KopStyle } from './KopPreview';

type Form = Record<string, string>;

const SECTIONS: { title: string; fields: { key: string; label: string; wide?: boolean }[] }[] = [
  {
    title: 'Penandatangan',
    fields: [
      { key: 'signer_name', label: 'Nama Ketua RT' },
      { key: 'signer_title', label: 'Jabatan RT (boleh kosong)' },
      { key: 'rw_signer_name', label: 'Nama Ketua RW' },
      { key: 'rw_signer_title', label: 'Jabatan RW (boleh kosong)' },
    ],
  },
  {
    title: 'Wilayah',
    fields: [
      { key: 'rt_number', label: 'Nomor RT' },
      { key: 'rw_number', label: 'Nomor RW' },
      { key: 'address', label: 'Alamat', wide: true },
      { key: 'village', label: 'Kelurahan/Desa' },
      { key: 'district', label: 'Kecamatan' },
      { key: 'city', label: 'Kota/Kabupaten' },
      { key: 'province', label: 'Provinsi' },
      { key: 'postal_code', label: 'Kode pos' },
    ],
  },
];

const LABELS: Record<string, string> = {
  rt_number: 'Nomor RT',
  rw_number: 'Nomor RW',
  address: 'Alamat',
  signer_name: 'Nama Ketua RT',
  rw_signer_name: 'Nama Ketua RW',
};

const input =
  'w-full px-3 py-1.5 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-800 dark:text-white focus:ring-2 focus:ring-teal-500 outline-none';

function Seg<T extends string>({ label, value, options, onChange }: { label: string; value: T; options: { v: T; t: string }[]; onChange: (v: T) => void }) {
  return (
    <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300">
      {label}
      <select value={value} onChange={(e) => onChange(e.target.value as T)} className={`${input} mt-1 font-normal`}>
        {options.map((o) => <option key={o.v} value={o.v}>{o.t}</option>)}
      </select>
    </label>
  );
}

export default function KopSurat() {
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
    SECTIONS.forEach((s) => s.fields.forEach((f) => (next[f.key] = lh[f.key] ?? '')));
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

  const submit = async (e: React.FormEvent) => {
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

  if (loading) return <p className="text-slate-500">Memuat...</p>;

  const card = 'rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4';

  return (
    <div className="space-y-4 w-full">
      <h1 className="text-2xl font-bold text-slate-800 dark:text-white">Kop &amp; Penandatangan</h1>

      {missing.length > 0 && (
        <p className="rounded-lg border border-amber-200 bg-amber-50 px-4 py-2 text-sm text-amber-800 dark:border-amber-900/50 dark:bg-amber-900/20 dark:text-amber-300">
          <b>Lengkapi dulu:</b> {missing.map((m) => LABELS[m] || m).join(', ')}.
        </p>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 items-start">
        <form onSubmit={submit} className="space-y-3 min-w-0">
          {SECTIONS.map((s) => (
            <div key={s.title} className={card}>
              <h2 className="text-lg font-bold text-slate-700 dark:text-slate-200 mb-3">{s.title}</h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {s.fields.map((f) => (
                  <label key={f.key} className={`block text-xs font-semibold text-slate-600 dark:text-slate-300 ${f.wide ? 'sm:col-span-2' : ''}`}>
                    {f.label}
                    <input
                      type="text"
                      value={form[f.key] ?? ''}
                      onChange={(e) => { setForm({ ...form, [f.key]: e.target.value }); setSaved(false); }}
                      className={`${input} mt-1 font-normal`}
                    />
                  </label>
                ))}
              </div>
            </div>
          ))}

          <details className={card}>
            <summary className="cursor-pointer text-sm font-bold text-slate-700 dark:text-slate-200">Atur tampilan (opsional)</summary>
            <div className="mt-3 grid grid-cols-1 sm:grid-cols-2 gap-3">
              <Seg label="Model kop" value={style.model} onChange={(v) => set('model', v)}
                options={[{ v: 'resmi', t: 'Resmi' }, { v: 'ringkas', t: 'Ringkas' }]} />
              <Seg label="Posisi teks kop" value={style.align} onChange={(v) => set('align', v)}
                options={[{ v: 'center', t: 'Di tengah' }, { v: 'left', t: 'Rata kiri' }]} />
              <Seg label="Ukuran tulisan kop" value={style.scale} onChange={(v) => set('scale', v)}
                options={[{ v: 'small', t: 'Kecil' }, { v: 'normal', t: 'Normal' }, { v: 'large', t: 'Besar' }]} />
              <Seg label="Garis pemisah" value={style.line} onChange={(v) => set('line', v)}
                options={[{ v: 'none', t: 'Tanpa' }, { v: 'single', t: 'Tipis' }, { v: 'thick', t: 'Tebal' }, { v: 'double', t: 'Ganda' }]} />
              <Seg label="Ruang tanda tangan" value={style.sign_space} onChange={(v) => set('sign_space', v)}
                options={[{ v: 'small', t: 'Sempit' }, { v: 'normal', t: 'Normal' }, { v: 'large', t: 'Lebar' }]} />
              <Seg label="Gaya tanda tangan" value={style.sign_style} onChange={(v) => set('sign_style', v)}
                options={[{ v: 'formal', t: 'Formal (garis dan kurung)' }, { v: 'klasik', t: 'Klasik (nama digarisbawahi)' }]} />
              {style.model === 'ringkas' && (
                <Seg label="Baris nama organisasi" value={style.show_org ? 'ya' : 'tidak'} onChange={(v) => set('show_org', v === 'ya')}
                  options={[{ v: 'ya', t: 'Tampilkan' }, { v: 'tidak', t: 'Sembunyikan' }]} />
              )}
            </div>
          </details>

          <div className="sticky bottom-0 z-10 flex items-center gap-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-white/95 dark:bg-slate-900/95 p-3">
            <button type="submit" disabled={saving} className="px-6 py-2 rounded-lg bg-teal-700 text-white text-sm font-semibold hover:bg-teal-800 disabled:opacity-60">
              {saving ? 'Menyimpan...' : 'Simpan'}
            </button>
            {error && <p className="text-sm text-red-600">{error}</p>}
            {saved && <p className="text-sm text-teal-600">Tersimpan.</p>}
          </div>
        </form>

        <div className="min-w-0 lg:sticky lg:top-0 self-start">
          <KopPreview form={form} orgName={orgName} style={style} />
        </div>
      </div>
    </div>
  );
}
