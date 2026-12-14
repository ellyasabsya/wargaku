import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { ArrowRight, CheckCircle2 } from 'lucide-react';
import { api } from '../lib/api';
import Rangka from './Rangka';

const PROVINSI = ['Aceh', 'Sumatera Utara', 'Sumatera Barat', 'Riau', 'Kepulauan Riau', 'Jambi', 'Sumatera Selatan', 'Kepulauan Bangka Belitung', 'Bengkulu', 'Lampung', 'DKI Jakarta', 'Jawa Barat', 'Banten', 'Jawa Tengah', 'DI Yogyakarta', 'Jawa Timur', 'Bali', 'Nusa Tenggara Barat', 'Nusa Tenggara Timur', 'Kalimantan Barat', 'Kalimantan Tengah', 'Kalimantan Selatan', 'Kalimantan Timur', 'Kalimantan Utara', 'Sulawesi Utara', 'Gorontalo', 'Sulawesi Tengah', 'Sulawesi Barat', 'Sulawesi Selatan', 'Sulawesi Tenggara', 'Maluku', 'Maluku Utara', 'Papua', 'Papua Barat', 'Papua Barat Daya', 'Papua Selatan', 'Papua Tengah', 'Papua Pegunungan'];
const kosong = { organization_name: '', rt_number: '', rw_number: '', address: '', village: '', district: '', city: '', province: '', postal_code: '', contact_name: '', email: '', phone: '', plan_id: '' };
const NAMA = ['Pilih paket', 'Data RT', 'Wilayah', 'Pengurus'];
const inp = 'h-12 w-full rounded-xl border border-slate-300 bg-white px-4 text-slate-800 outline-none focus:border-teal-600 focus:ring-2 focus:ring-teal-500';
const rupiah = (n: number) => 'Rp ' + Number(n).toLocaleString('id-ID');

function Isian({ label, children }: { label: string; children: React.ReactNode }) {
  return <label className="block"><span className="mb-1.5 block text-sm font-semibold text-slate-700">{label}</span>{children}</label>;
}

export default function Daftar() {
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const [plans, setPlans] = useState<any[] | null>(null);
  const [form, setForm] = useState(kosong);
  const [langkah, setLangkah] = useState(0);
  const [loading, setLoading] = useState(false);
  const [errors, setErrors] = useState<string[]>([]);
  const [success, setSuccess] = useState('');
  const [regId, setRegId] = useState<number | null>(null);
  const [payPlan, setPayPlan] = useState<any>(null);
  const [methods, setMethods] = useState<any>(null);
  const [paying, setPaying] = useState(false);
  const [payMsg, setPayMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const area = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const slug = params.get('paket');
    api.get('/plans').then((res) => {
      setPlans(res.data);
      const found = res.data.find((p: any) => p.slug === slug) || res.data.find((p: any) => p.is_featured);
      if (found) setForm((f) => (f.plan_id ? f : { ...f, plan_id: String(found.id) }));
    }).catch(() => setPlans([]));
  }, [params]);
  useEffect(() => { area.current?.scrollTo(0, 0); }, [langkah]);

  const set = (key: string, value: string) => setForm((f) => ({ ...f, [key]: value }));

  const kirim = async () => {
    setLoading(true);
    setErrors([]);
    try {
      const res = await api.post('/registrations', { ...form, plan_id: form.plan_id ? Number(form.plan_id) : null });
      setSuccess(res.data.message);
      setRegId(res.data.id);
      if (res.data.token) { navigate('/pembayaran/' + res.data.token); return; }
      setPayPlan((plans || []).find((p) => String(p.id) === form.plan_id) || null);
      api.get('/payment-methods').then((m) => setMethods(m.data)).catch(() => setMethods(null));
      setForm(kosong);
    } catch (error: any) {
      const data = error.response?.data;
      setErrors(data?.errors ? (Object.values(data.errors).flat() as string[]) : [data?.message || 'Terjadi kesalahan. Coba lagi.']);
      area.current?.scrollTo(0, 0);
    } finally {
      setLoading(false);
    }
  };

  const lanjut = (e: React.FormEvent) => {
    e.preventDefault();
    if (langkah < 3) setLangkah(langkah + 1); else kirim();
  };

  const loadSnap = (clientKey: string, isProduction: boolean) =>
    new Promise<void>((resolve, reject) => {
      if ((window as any).snap) return resolve();
      const sc = document.createElement('script');
      sc.src = isProduction ? 'https://app.midtrans.com/snap/snap.js' : 'https://app.sandbox.midtrans.com/snap/snap.js';
      sc.setAttribute('data-client-key', clientKey);
      sc.onload = () => resolve();
      sc.onerror = () => reject(new Error('Gagal memuat Midtrans'));
      document.body.appendChild(sc);
    });

  const bayar = async () => {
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

  if (success) {
    return (
      <Rangka judul="Pendaftaran terkirim" sub="Selesaikan pembayaran agar akun aktif.">
        <div className="flex-1 space-y-4 overflow-y-auto px-6 pt-7">
          <div className="rounded-2xl bg-emerald-50 p-5 text-center">
            <CheckCircle2 className="mx-auto mb-3 text-emerald-600" size={40} />
            <p className="text-sm font-semibold text-emerald-800">{success}</p>
          </div>
          {methods?.online_enabled && payPlan?.price > 0 && (
            <button onClick={bayar} disabled={paying} className="min-h-14 w-full rounded-2xl bg-teal-700 text-base font-bold text-white active:bg-teal-800 disabled:opacity-70">
              {paying ? 'Memproses...' : `Bayar sekarang (${rupiah(payPlan.price)})`}
            </button>
          )}
          {methods?.manual_enabled && payPlan?.price > 0 && (
            <div className="rounded-2xl border border-slate-200 p-4 text-sm text-slate-700">
              <p className="font-bold">Atau transfer manual</p>
              <p className="mt-1">{methods.bank_name} - {methods.bank_account_number}</p>
              <p>a.n. {methods.bank_account_holder}</p>
              {methods.manual_instructions && <p className="mt-1 text-xs text-slate-500">{methods.manual_instructions}</p>}
            </div>
          )}
          {payMsg && <p className={`text-sm font-semibold ${payMsg.type === 'ok' ? 'text-emerald-700' : 'text-red-600'}`}>{payMsg.text}</p>}
        </div>
        <div className="shrink-0 px-6 pb-[calc(env(safe-area-inset-bottom)+1rem)] pt-3">
          <Link to="/" className="flex min-h-14 items-center justify-center rounded-2xl border border-slate-300 font-semibold text-slate-700">Kembali ke beranda</Link>
        </div>
      </Rangka>
    );
  }

  const tanpaPaket = langkah === 0 && !!plans && plans.length > 0 && !form.plan_id;
  const batang = (
    <div className="mt-4 flex gap-1.5">
      {NAMA.map((n, i) => <span key={n} className={`h-1.5 flex-1 rounded-full ${i <= langkah ? 'bg-amber-400' : 'bg-white/20'}`} />)}
    </div>
  );

  return (
    <Rangka judul="Daftar RT" sub={`Langkah ${langkah + 1} dari 4: ${NAMA[langkah]}`} atas={batang}
      balik={() => (langkah > 0 ? setLangkah(langkah - 1) : navigate('/'))}>
      <form onSubmit={lanjut} className="flex min-h-0 flex-1 flex-col">
        <div ref={area} className="flex-1 space-y-4 overflow-y-auto px-6 pt-6">
          {errors.length > 0 && <div className="rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-600">{errors.map((m) => <p key={m}>{m}</p>)}</div>}

          {langkah === 0 && (
            <>
              {plans === null && <p className="py-6 text-center text-sm text-slate-400">Memuat paket...</p>}
              {plans && plans.length === 0 && <p className="py-6 text-center text-sm text-slate-500">Paket belum tersedia. Silakan coba lagi nanti.</p>}
              {(plans || []).map((p) => {
                const on = form.plan_id === String(p.id);
                return (
                  <button type="button" key={p.id} onClick={() => set('plan_id', String(p.id))} className={`w-full rounded-2xl border-2 p-4 text-left ${on ? 'border-teal-700 bg-teal-50' : 'border-slate-200'}`}>
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <p className="font-bold">{p.name}{p.is_featured && <span className="ml-2 rounded-full bg-amber-400 px-2 py-0.5 align-middle text-xs font-bold text-teal-950">Paling dipilih</span>}</p>
                        {p.description && <p className="mt-0.5 text-sm text-slate-500">{p.description}</p>}
                      </div>
                      <span className={`mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full border-2 ${on ? 'border-teal-700 bg-teal-700' : 'border-slate-300'}`}>{on && <span className="h-2 w-2 rounded-full bg-white" />}</span>
                    </div>
                    <p className="mt-2 text-2xl font-extrabold text-teal-800">{Number(p.price) > 0 ? <>{rupiah(p.price)} <span className="text-sm font-normal text-slate-500">/ bulan</span></> : 'Harga akan diumumkan'}</p>
                  </button>
                );
              })}
            </>
          )}

          {langkah === 1 && (
            <>
              <Isian label="Nama organisasi / perumahan"><input required className={inp} value={form.organization_name} onChange={(e) => set('organization_name', e.target.value)} placeholder="Contoh: Perumahan Taman Indah" /></Isian>
              <div className="grid grid-cols-2 gap-3">
                <Isian label="RT"><input required inputMode="numeric" className={inp} value={form.rt_number} onChange={(e) => set('rt_number', e.target.value)} placeholder="03" /></Isian>
                <Isian label="RW"><input required inputMode="numeric" className={inp} value={form.rw_number} onChange={(e) => set('rw_number', e.target.value)} placeholder="05" /></Isian>
              </div>
              <Isian label="Alamat lengkap (jalan, blok, nomor)"><textarea required rows={3} className="w-full resize-none rounded-xl border border-slate-300 bg-white px-4 py-3 text-slate-800 outline-none focus:border-teal-600 focus:ring-2 focus:ring-teal-500" placeholder="Contoh: Jl. Melati Blok C No. 12" value={form.address} onChange={(e) => set('address', e.target.value)} /></Isian>
            </>
          )}

          {langkah === 2 && (
            <>
              <Isian label="Kelurahan / desa"><input required className={inp} value={form.village} onChange={(e) => set('village', e.target.value)} placeholder="Contoh: Sukamaju" /></Isian>
              <Isian label="Kecamatan"><input required className={inp} value={form.district} onChange={(e) => set('district', e.target.value)} placeholder="Contoh: Batam Kota" /></Isian>
              <Isian label="Kota / kabupaten"><input required className={inp} value={form.city} onChange={(e) => set('city', e.target.value)} placeholder="Contoh: Kota Batam" /></Isian>
              <Isian label="Provinsi">
                <select required className={inp} value={form.province} onChange={(e) => set('province', e.target.value)}>
                  <option value="">Pilih provinsi</option>
                  {PROVINSI.map((v) => <option key={v} value={v}>{v}</option>)}
                </select>
              </Isian>
              <Isian label="Kode pos"><input required inputMode="numeric" maxLength={5} className={inp} value={form.postal_code} onChange={(e) => set('postal_code', e.target.value.replace(/\D/g, ''))} placeholder="Contoh: 29444" /></Isian>
            </>
          )}

          {langkah === 3 && (
            <>
              <Isian label="Nama pengurus (penanggung jawab)"><input required className={inp} value={form.contact_name} onChange={(e) => set('contact_name', e.target.value)} /></Isian>
              <Isian label="Email"><input required type="email" inputMode="email" autoCapitalize="none" className={inp} value={form.email} onChange={(e) => set('email', e.target.value)} /></Isian>
              <Isian label="No. WhatsApp"><input required type="tel" inputMode="tel" className={inp} value={form.phone} onChange={(e) => set('phone', e.target.value)} placeholder="08xxxxxxxxxx" /></Isian>
            </>
          )}
          <div className="h-2" />
        </div>
        <div className="shrink-0 px-6 pb-[calc(env(safe-area-inset-bottom)+1rem)] pt-3">
          <button disabled={loading || tanpaPaket} className="flex min-h-14 w-full items-center justify-center gap-2 rounded-2xl bg-amber-400 text-base font-bold text-teal-950 active:bg-amber-300 disabled:opacity-50">
            {langkah < 3 ? <>Lanjut <ArrowRight size={18} /></> : loading ? 'Mengirim...' : 'Kirim pendaftaran'}
          </button>
        </div>
      </form>
    </Rangka>
  );
}
