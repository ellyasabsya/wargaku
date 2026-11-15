import { useEffect, useState } from 'react';
import { api } from '../../lib/api';
import { AlertTriangle, CheckCircle2, FileText } from 'lucide-react';

type Form = Record<string, string>;

const SECTIONS: { title: string; fields: { key: string; label: string; wide?: boolean }[] }[] = [
  {
    title: 'Wilayah RT/RW',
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
  {
    title: 'Penandatangan RT',
    fields: [
      { key: 'signer_name', label: 'Nama Ketua RT' },
      { key: 'signer_title', label: 'Jabatan (mis. Ketua RT 003)' },
    ],
  },
  {
    title: 'Penandatangan RW (Mengetahui)',
    fields: [
      { key: 'rw_signer_name', label: 'Nama Ketua RW' },
      { key: 'rw_signer_title', label: 'Jabatan (mis. Ketua RW 002)' },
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
  'w-full px-4 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-800 dark:text-white focus:ring-2 focus:ring-teal-500 outline-none';

export default function KopSurat() {
  const [form, setForm] = useState<Form>({});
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
    setMissing(data.missing || []);
  };

  useEffect(() => {
    api
      .get('/letterhead')
      .then((res) => apply(res.data))
      .catch((e) => setError(e.response?.data?.message || 'Gagal memuat data.'))
      .finally(() => setLoading(false));
  }, []);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setSaved(false);
    setError('');
    try {
      const payload: Record<string, string | null> = {};
      Object.entries(form).forEach(([k, v]) => (payload[k] = v.trim() === '' ? null : v.trim()));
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

  return (
    <div className="space-y-6 pb-10 w-full">
      <div>
        <h1 className="text-2xl font-bold text-slate-800 dark:text-white flex items-center">
          <FileText className="mr-2 text-teal-500" size={22} /> Kop & Penandatangan Surat
        </h1>
        <p className="text-slate-500 dark:text-slate-400 mt-1 text-sm">
          Data ini dipakai di kop dan tanda tangan setiap surat yang diterbitkan.
        </p>
      </div>

      {missing.length > 0 ? (
        <div className="flex items-start gap-3 rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-800 dark:border-amber-900/50 dark:bg-amber-900/20 dark:text-amber-300">
          <AlertTriangle size={18} className="mt-0.5 shrink-0" />
          <div>
            <p className="font-semibold">Surat belum bisa disetujui.</p>
            <p>Lengkapi dulu: {missing.map((m) => LABELS[m] || m).join(', ')}.</p>
          </div>
        </div>
      ) : (
        <div className="flex items-center gap-3 rounded-xl border border-teal-200 bg-teal-50 p-4 text-sm text-teal-800 dark:border-teal-900/50 dark:bg-teal-900/20 dark:text-teal-300">
          <CheckCircle2 size={18} /> Data kop dan penandatangan sudah lengkap.
        </div>
      )}

      <form onSubmit={submit} className="space-y-6">
        {SECTIONS.map((s) => (
          <div key={s.title} className="bg-white dark:bg-slate-900 rounded-xl shadow-sm border border-slate-200 dark:border-slate-800 p-6">
            <h2 className="text-sm font-bold uppercase tracking-wide text-slate-600 dark:text-slate-300 mb-4">{s.title}</h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {s.fields.map((f) => (
                <div key={f.key} className={f.wide ? 'sm:col-span-2 lg:col-span-3' : ''}>
                  <label className="block text-sm font-semibold text-slate-700 dark:text-slate-300 mb-1">{f.label}</label>
                  <input
                    type="text"
                    value={form[f.key] ?? ''}
                    onChange={(e) => setForm({ ...form, [f.key]: e.target.value })}
                    className={input}
                  />
                </div>
              ))}
            </div>
          </div>
        ))}

        {error && <p className="text-sm text-red-600">{error}</p>}
        {saved && <p className="text-sm text-teal-600">Tersimpan.</p>}

        <button
          type="submit"
          disabled={saving}
          className="px-6 py-2.5 rounded-lg bg-teal-700 text-white font-semibold hover:bg-teal-800 disabled:opacity-60"
        >
          {saving ? 'Menyimpan...' : 'Simpan'}
        </button>
      </form>
    </div>
  );
}
