import BackButton from '../components/BackButton';
import { useEffect, useState } from 'react';
import { Link, useSearchParams, useNavigate } from 'react-router-dom';
import { CheckCircle2 } from 'lucide-react';
import { api } from '../lib/api';

const PROVINCES = [
  'Aceh',
  'Sumatera Utara',
  'Sumatera Barat',
  'Riau',
  'Kepulauan Riau',
  'Jambi',
  'Sumatera Selatan',
  'Kepulauan Bangka Belitung',
  'Bengkulu',
  'Lampung',
  'DKI Jakarta',
  'Jawa Barat',
  'Banten',
  'Jawa Tengah',
  'DI Yogyakarta',
  'Jawa Timur',
  'Bali',
  'Nusa Tenggara Barat',
  'Nusa Tenggara Timur',
  'Kalimantan Barat',
  'Kalimantan Tengah',
  'Kalimantan Selatan',
  'Kalimantan Timur',
  'Kalimantan Utara',
  'Sulawesi Utara',
  'Gorontalo',
  'Sulawesi Tengah',
  'Sulawesi Barat',
  'Sulawesi Selatan',
  'Sulawesi Tenggara',
  'Maluku',
  'Maluku Utara',
  'Papua',
  'Papua Barat',
  'Papua Barat Daya',
  'Papua Selatan',
  'Papua Tengah',
  'Papua Pegunungan',
];

const emptyForm = {
  organization_name: '',
  rt_number: '',
  rw_number: '',
  address: '',
  village: '',
  district: '',
  city: '',
  province: '',
  postal_code: '',
  contact_name: '',
  email: '',
  phone: '',
  plan_id: '',
};

const inputClass =
  'block w-full h-11 px-4 rounded-lg border border-slate-200 bg-white focus:ring-2 focus:ring-teal-500 focus:border-teal-500 outline-none text-sm text-slate-800 placeholder-slate-400';

const textareaClass =
  'block w-full px-4 py-3 rounded-lg border border-slate-200 bg-white focus:ring-2 focus:ring-teal-500 focus:border-teal-500 outline-none text-sm text-slate-800 placeholder-slate-400 resize-none';

const selectClass =
  "block w-full h-11 px-4 pr-10 rounded-lg border border-slate-200 bg-white focus:ring-2 focus:ring-teal-500 focus:border-teal-500 outline-none text-sm text-slate-800 appearance-none bg-[url('data:image/svg+xml;utf8,<svg xmlns=%22http://www.w3.org/2000/svg%22 width=%2216%22 height=%2216%22 viewBox=%220 0 24 24%22 fill=%22none%22 stroke=%22%2364748b%22 stroke-width=%222%22 stroke-linecap=%22round%22 stroke-linejoin=%22round%22><polyline points=%226 9 12 15 18 9%22/></svg>')] bg-no-repeat bg-[right_0.9rem_center]";

export default function Daftar() {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const [plans, setPlans] = useState<any[]>([]);
  const [form, setForm] = useState(emptyForm);
  const [loading, setLoading] = useState(false);
  const [errors, setErrors] = useState<string[]>([]);
  const [success, setSuccess] = useState('');
  const [regId, setRegId] = useState<number | null>(null);
  const [payPlan, setPayPlan] = useState<any>(null);
  const [methods, setMethods] = useState<any>(null);
  const [paying, setPaying] = useState(false);
  const [payMsg, setPayMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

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
      setRegId(res.data.id);
      if (res.data.token) {
        navigate('/pembayaran/' + res.data.token);
        return;
      }
      setPayPlan(plans.find((p) => String(p.id) === form.plan_id) || null);
      api.get('/payment-methods').then((m) => setMethods(m.data)).catch(() => setMethods(null));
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

  const loadSnap = (clientKey: string, isProduction: boolean) =>
    new Promise<void>((resolve, reject) => {
      if ((window as any).snap) return resolve();
      const sc = document.createElement('script');
      sc.src = isProduction
        ? 'https://app.midtrans.com/snap/snap.js'
        : 'https://app.sandbox.midtrans.com/snap/snap.js';
      sc.setAttribute('data-client-key', clientKey);
      sc.onload = () => resolve();
      sc.onerror = () => reject(new Error('Gagal memuat Midtrans'));
      document.body.appendChild(sc);
    });

  const handlePay = async () => {
    if (!regId) return;
    setPaying(true);
    setPayMsg(null);
    try {
      const res = await api.post(`/registrations/${regId}/pay`);
      await loadSnap(res.data.client_key, res.data.is_production);
      (window as any).snap.pay(res.data.snap_token, {
        onSuccess: () => setPayMsg({ type: 'ok', text: 'Pembayaran berhasil. Admin akan segera mengaktifkan akun Anda.' }),
        onPending: () => setPayMsg({ type: 'ok', text: 'Menunggu pembayaran Anda diselesaikan.' }),
        onError: () => setPayMsg({ type: 'err', text: 'Pembayaran gagal. Silakan coba lagi.' }),
        onClose: () => setPayMsg({ type: 'err', text: 'Popup ditutup sebelum pembayaran selesai.' }),
      });
    } catch (error: any) {
      setPayMsg({ type: 'err', text: error.response?.data?.message || error.message || 'Gagal memulai pembayaran.' });
    } finally {
      setPaying(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#06302f] pb-10" style={{ backgroundImage: 'radial-gradient(60rem 30rem at 85% 0%, rgba(245,190,30,0.10), transparent 60%), linear-gradient(rgba(255,255,255,0.035) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,0.035) 1px, transparent 1px)', backgroundSize: 'auto, 44px 44px, 44px 44px' }}>
      <header className="mx-auto flex h-16 max-w-6xl items-center justify-between px-5">
        <BackButton tone="dark" />
        <Link to="/"><img src="/brand/logo.png" alt="Wargaku" className="h-10 w-auto brightness-0 invert" /></Link>
      </header>

      <div className="mx-auto px-4 pt-4 max-w-2xl">
        
        <div className="rounded-3xl border border-slate-200 bg-white p-8 shadow-sm">
          <div className="mb-6 flex items-center gap-3">
            <div>
              <h1 className="text-2xl font-extrabold text-slate-900">Pendaftaran Organisasi RT</h1>
              <p className="text-sm text-slate-500">Lengkapi data berikut. Akun Anda akan aktif setelah pembayaran dikonfirmasi.</p>
            </div>
          </div>

          {success ? (
            <div className="rounded-2xl bg-emerald-50 p-6 text-center">
              <CheckCircle2 className="mx-auto mb-3 text-emerald-600" size={40} />
              <p className="text-sm font-semibold text-emerald-800">{success}</p>
              {methods?.online_enabled && payPlan?.price > 0 && (
                <div className="mt-5">
                  <button onClick={handlePay} disabled={paying} className="w-full rounded-xl bg-teal-700 py-3 text-sm font-bold text-white hover:bg-teal-800 disabled:opacity-70">
                    {paying ? 'Memproses...' : `Bayar Sekarang (Rp ${Number(payPlan.price).toLocaleString('id-ID')})`}
                  </button>
                </div>
              )}
              {methods?.manual_enabled && payPlan?.price > 0 && (
                <div className="mt-4 rounded-xl bg-white p-4 text-left text-sm text-slate-700">
                  <p className="font-bold">Atau transfer manual</p>
                  <p>{methods.bank_name} - {methods.bank_account_number}</p>
                  <p>a.n. {methods.bank_account_holder}</p>
                  {methods.manual_instructions && <p className="mt-1 text-xs text-slate-500">{methods.manual_instructions}</p>}
                </div>
              )}
              {payMsg && (
                <p className={`mt-3 text-sm font-semibold ${payMsg.type === 'ok' ? 'text-emerald-700' : 'text-red-600'}`}>{payMsg.text}</p>
              )}
              <Link to="/" className="mt-5 inline-block text-sm font-bold text-teal-700 hover:underline">Kembali ke beranda</Link>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-5">
              {errors.length > 0 && (
                <div className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-600">
                  {errors.map((m) => <p key={m}>{m}</p>)}
                </div>
              )}

              <div>
                <label className="mb-1.5 block text-sm font-semibold text-slate-700">Nama Organisasi / Perumahan</label>
                <input required className={inputClass} value={form.organization_name} onChange={(e) => set('organization_name', e.target.value)} placeholder="Contoh: Perumahan Taman Indah" />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="mb-1.5 block text-sm font-semibold text-slate-700">RT</label>
                  <input required className={inputClass} value={form.rt_number} onChange={(e) => set('rt_number', e.target.value)} placeholder="03" />
                </div>
                <div>
                  <label className="mb-1.5 block text-sm font-semibold text-slate-700">RW</label>
                  <input required className={inputClass} value={form.rw_number} onChange={(e) => set('rw_number', e.target.value)} placeholder="05" />
                </div>
              </div>

              <div>
                <label className="mb-1.5 block text-sm font-semibold text-slate-700">Alamat Lengkap (jalan, blok, nomor)</label>
                <textarea required rows={3} className={textareaClass} placeholder="Contoh: Jl. Melati Blok C No. 12" value={form.address} onChange={(e) => set('address', e.target.value)} />
              </div>

              <div className="grid gap-5 sm:grid-cols-2">
                <div>
                  <label className="mb-1.5 block text-sm font-semibold text-slate-700">Kelurahan / Desa</label>
                  <input required className={inputClass} value={form.village} onChange={(e) => set('village', e.target.value)} placeholder="Contoh: Sukamaju" />
                </div>
                <div>
                  <label className="mb-1.5 block text-sm font-semibold text-slate-700">Kecamatan</label>
                  <input required className={inputClass} value={form.district} onChange={(e) => set('district', e.target.value)} placeholder="Contoh: Batam Kota" />
                </div>
                <div>
                  <label className="mb-1.5 block text-sm font-semibold text-slate-700">Kota / Kabupaten</label>
                  <input required className={inputClass} value={form.city} onChange={(e) => set('city', e.target.value)} placeholder="Contoh: Kota Batam" />
                </div>
                <div>
                  <label className="mb-1.5 block text-sm font-semibold text-slate-700">Provinsi</label>
                  <select required className={selectClass} value={form.province} onChange={(e) => set('province', e.target.value)}>
                    <option value="">Pilih provinsi</option>
                    {PROVINCES.map((v) => <option key={v} value={v}>{v}</option>)}
                  </select>
                </div>
                <div>
                  <label className="mb-1.5 block text-sm font-semibold text-slate-700">Kode Pos</label>
                  <input required inputMode="numeric" maxLength={5} className={inputClass} value={form.postal_code} onChange={(e) => set('postal_code', e.target.value.replace(/\D/g, ''))} placeholder="Contoh: 29444" />
                </div>
              </div>

              <div>
                <label className="mb-1.5 block text-sm font-semibold text-slate-700">Nama Pengurus (Penanggung Jawab)</label>
                <input required className={inputClass} value={form.contact_name} onChange={(e) => set('contact_name', e.target.value)} />
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className="mb-1.5 block text-sm font-semibold text-slate-700">Email</label>
                  <input required type="email" className={inputClass} value={form.email} onChange={(e) => set('email', e.target.value)} />
                </div>
                <div>
                  <label className="mb-1.5 block text-sm font-semibold text-slate-700">No. WhatsApp</label>
                  <input required className={inputClass} value={form.phone} onChange={(e) => set('phone', e.target.value)} placeholder="08xxxxxxxxxx" />
                </div>
              </div>

              <div>
                <label className="mb-1.5 block text-sm font-semibold text-slate-700">Paket Langganan</label>
                <select className={selectClass} value={form.plan_id} onChange={(e) => set('plan_id', e.target.value)}>
                  <option value="">Pilih paket</option>
                  {plans.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
                </select>
              </div>

              <button type="submit" disabled={loading} className="mt-2 h-12 w-full rounded-xl bg-teal-800 text-sm font-bold text-white hover:bg-teal-900 disabled:opacity-70">
                {loading ? 'Mengirim...' : 'Kirim Pendaftaran'}
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
