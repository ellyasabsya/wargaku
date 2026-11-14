import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { ShieldCheck, CheckCircle2, ArrowLeft } from 'lucide-react';
import { api } from '../lib/api';

const emptyForm = {
  organization_name: '',
  rt_number: '',
  rw_number: '',
  address: '',
  contact_name: '',
  email: '',
  phone: '',
  plan_id: '',
};

const inputClass =
  'w-full px-4 py-2.5 rounded-lg border border-slate-200 bg-white focus:ring-2 focus:ring-teal-500 outline-none text-sm text-slate-800';

export default function Daftar() {
  const [searchParams] = useSearchParams();
  const [plans, setPlans] = useState<any[]>([]);
  const [form, setForm] = useState(emptyForm);
  const [loading, setLoading] = useState(false);
  const [errors, setErrors] = useState<string[]>([]);
  const [success, setSuccess] = useState('');

  useEffect(() => {
    const slug = searchParams.get('paket');
    api.get('/plans').then((res) => {
      setPlans(res.data);
      const found = res.data.find((p: any) => p.slug === slug);
      if (found) setForm((f) => ({ ...f, plan_id: String(found.id) }));
    });
  }, [searchParams]);

  const set = (key: string, value: string) => setForm((f) => ({ ...f, [key]: value }));

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setErrors([]);
    try {
      const res = await api.post('/registrations', {
        ...form,
        plan_id: form.plan_id ? Number(form.plan_id) : null,
      });
      setSuccess(res.data.message);
      setForm(emptyForm);
    } catch (error: any) {
      const data = error.response?.data;
      if (data?.errors) {
        setErrors(Object.values(data.errors).flat() as string[]);
      } else {
        setErrors([data?.message || 'Terjadi kesalahan. Coba lagi.']);
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 py-10 px-4">
      <div className="mx-auto max-w-2xl">
        <Link to="/" className="mb-6 inline-flex items-center text-sm font-semibold text-slate-500 hover:text-teal-700">
          <ArrowLeft size={16} className="mr-1" /> Kembali ke beranda
        </Link>

        <div className="rounded-3xl border border-slate-200 bg-white p-8 shadow-sm">
          <div className="mb-6 flex items-center gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-gradient-to-br from-teal-600 to-emerald-600 text-white">
              <ShieldCheck size={24} />
            </div>
            <div>
              <h1 className="text-xl font-extrabold text-slate-900">Pendaftaran Organisasi RT</h1>
              <p className="text-sm text-slate-500">Isi data berikut. Admin akan memeriksa dan mengaktifkan akun Anda.</p>
            </div>
          </div>

          {success ? (
            <div className="rounded-2xl bg-emerald-50 p-6 text-center">
              <CheckCircle2 className="mx-auto mb-3 text-emerald-600" size={40} />
              <p className="text-sm font-semibold text-emerald-800">{success}</p>
              <Link to="/" className="mt-5 inline-block text-sm font-bold text-teal-700 hover:underline">Kembali ke beranda</Link>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-4">
              {errors.length > 0 && (
                <div className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-600">
                  {errors.map((m) => <p key={m}>{m}</p>)}
                </div>
              )}

              <div>
                <label className="mb-1 block text-sm font-semibold text-slate-700">Nama Organisasi / Perumahan</label>
                <input required className={inputClass} value={form.organization_name} onChange={(e) => set('organization_name', e.target.value)} placeholder="Contoh: Perumahan Taman Indah" />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="mb-1 block text-sm font-semibold text-slate-700">RT</label>
                  <input required className={inputClass} value={form.rt_number} onChange={(e) => set('rt_number', e.target.value)} placeholder="03" />
                </div>
                <div>
                  <label className="mb-1 block text-sm font-semibold text-slate-700">RW</label>
                  <input required className={inputClass} value={form.rw_number} onChange={(e) => set('rw_number', e.target.value)} placeholder="05" />
                </div>
              </div>

              <div>
                <label className="mb-1 block text-sm font-semibold text-slate-700">Alamat Lengkap</label>
                <textarea required className={`${inputClass} h-20 resize-none`} value={form.address} onChange={(e) => set('address', e.target.value)} />
              </div>

              <div>
                <label className="mb-1 block text-sm font-semibold text-slate-700">Nama Pengurus (Penanggung Jawab)</label>
                <input required className={inputClass} value={form.contact_name} onChange={(e) => set('contact_name', e.target.value)} />
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-sm font-semibold text-slate-700">Email</label>
                  <input required type="email" className={inputClass} value={form.email} onChange={(e) => set('email', e.target.value)} />
                </div>
                <div>
                  <label className="mb-1 block text-sm font-semibold text-slate-700">No. WhatsApp</label>
                  <input required className={inputClass} value={form.phone} onChange={(e) => set('phone', e.target.value)} placeholder="08xxxxxxxxxx" />
                </div>
              </div>

              <div>
                <label className="mb-1 block text-sm font-semibold text-slate-700">Paket</label>
                <select className={inputClass} value={form.plan_id} onChange={(e) => set('plan_id', e.target.value)}>
                  <option value="">Belum memilih</option>
                  {plans.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
                </select>
              </div>

              <button type="submit" disabled={loading} className="w-full rounded-xl bg-teal-700 py-3 text-sm font-bold text-white hover:bg-teal-800 disabled:opacity-70">
                {loading ? 'Mengirim...' : 'Kirim Pendaftaran'}
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
