import BackButton from '../components/BackButton';
import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { CheckCircle2, Copy, Upload, RefreshCw } from 'lucide-react';
import { api } from '../lib/api';
import SubscribeSuccessModal from '../components/SubscribeSuccessModal';

const rupiah = (n: number) => 'Rp ' + n.toLocaleString('id-ID');

export default function StatusPembayaran() {
  const { token } = useParams();
  const [data, setData] = useState<any>(null);
  const [error, setError] = useState('');
  const [file, setFile] = useState<File | null>(null);
  const [uploading, setUploading] = useState(false);
  const [paying, setPaying] = useState(false);
  const [msg, setMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const [copied, setCopied] = useState('');
  const [done, setDone] = useState(false);

  const load = () =>
    api
      .get(`/payment-status/${token}`)
      .then((res) => setData(res.data))
      .catch(() => setError('Link pembayaran tidak ditemukan.'));

  useEffect(() => {
    load();
  }, [token]);

  const copy = (key: string, text: string) => {
    navigator.clipboard.writeText(text);
    setCopied(key);
    setTimeout(() => setCopied(''), 1500);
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
    setPaying(true);
    setMsg(null);
    try {
      const res = await api.post(`/payment-status/${token}/snap`);
      await loadSnap(res.data.client_key, res.data.is_production);
      (window as any).snap.pay(res.data.snap_token, {
        onSuccess: () => { setDone(true); setTimeout(load, 3000); },
        onPending: () => setMsg({ type: 'ok', text: 'Menunggu pembayaran Anda diselesaikan.' }),
        onError: () => setMsg({ type: 'err', text: 'Pembayaran gagal. Silakan coba lagi.' }),
        onClose: () => setMsg({ type: 'err', text: 'Popup ditutup sebelum pembayaran selesai.' }),
      });
    } catch (e: any) {
      setMsg({ type: 'err', text: e.response?.data?.message || e.message || 'Gagal memulai pembayaran.' });
    } finally {
      setPaying(false);
    }
  };

  const handleUpload = async () => {
    if (!file) {
      setMsg({ type: 'err', text: 'Pilih file bukti transfer terlebih dahulu.' });
      return;
    }
    setUploading(true);
    setMsg(null);
    try {
      const fd = new FormData();
      fd.append('proof', file);
      const res = await api.post(`/payment-status/${token}/proof`, fd, { headers: { 'Content-Type': 'multipart/form-data' } });
      setMsg({ type: 'ok', text: res.data.message });
      setDone(true);
      setFile(null);
      load();
    } catch (e: any) {
      const errs = e.response?.data?.errors;
      const first = errs ? (Object.values(errs)[0] as string[])[0] : null;
      setMsg({ type: 'err', text: first || e.response?.data?.message || 'Gagal mengunggah bukti.' });
    } finally {
      setUploading(false);
    }
  };

  const link = `${window.location.origin}/pembayaran/${token}`;
  const price = data?.plan?.price || 0;
  const open = data && data.registration_status === 'pending' && !data.paid && price > 0;
  const m = data?.methods;

  return (
    <div className="min-h-screen bg-[#06302f] pb-10" style={{ backgroundImage: 'radial-gradient(60rem 30rem at 85% 0%, rgba(245,190,30,0.10), transparent 60%), linear-gradient(rgba(255,255,255,0.035) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,0.035) 1px, transparent 1px)', backgroundSize: 'auto, 44px 44px, 44px 44px' }}>
      <header className="mx-auto flex h-16 max-w-6xl items-center justify-between px-5">
        <BackButton to="/" label="Kembali ke beranda" tone="dark" />
        <Link to="/"><img src="/brand/logo.png" alt="Wargaku" className="h-10 w-auto brightness-0 invert" /></Link>
      </header>

      <div className="mx-auto px-4 pt-4 max-w-xl space-y-4">
                <div className="rounded-3xl border border-slate-200 bg-white p-8 shadow-sm">
          <div className="mb-5 flex items-center gap-3">
            <div>
              <h1 className="text-2xl font-extrabold text-slate-900">Pembayaran Langganan</h1>
              <p className="text-sm text-slate-500">Simpan halaman ini, Anda bisa membukanya lagi kapan saja.</p>
            </div>
          </div>

          {error && <p className="text-sm font-semibold text-red-600">{error}</p>}
          {!data && !error && <p className="text-sm text-slate-400">Memuat...</p>}

          {data && (
            <div className="space-y-5">
              <div className="rounded-xl bg-slate-50 p-4 text-sm">
                <p className="font-bold text-slate-800">{data.organization_name}</p>
                <p className="text-xs text-slate-500">RT {data.rt_number} / RW {data.rw_number}</p>
                <p className="mt-2 text-slate-700">
                  Paket: <span className="font-semibold">{data.plan?.name || 'Belum memilih'}</span>
                  {price > 0 && <> - <span className="font-semibold">{rupiah(price)}</span></>}
                </p>
              </div>

              {data.paid && (
                <div className="rounded-xl bg-emerald-50 p-4 text-center">
                  <CheckCircle2 className="mx-auto mb-2 text-emerald-600" size={32} />
                  <p className="text-sm font-semibold text-emerald-800">
                    Pembayaran lunas ({data.paid_method === 'manual' ? 'transfer' : 'online'}).
                  </p>
                  <p className="mt-1 text-xs text-emerald-700">Admin akan mengaktifkan akun dan mengirim data login.</p>
                </div>
              )}

              {data.registration_status === 'approved' && (
                <p className="rounded-xl bg-emerald-50 p-4 text-sm font-semibold text-emerald-800">Pendaftaran disetujui. Akun Anda sudah aktif, silakan login dengan data dari admin.</p>
              )}
              {data.registration_status === 'rejected' && (
                <p className="rounded-xl bg-red-50 p-4 text-sm font-semibold text-red-700">Pendaftaran ditolak. Hubungi admin untuk informasi lebih lanjut.</p>
              )}

              {open && !m?.online_enabled && !m?.manual_enabled && (
                <p className="text-sm text-slate-500">Belum ada metode pembayaran yang tersedia. Hubungi admin.</p>
              )}

              {open && m?.online_enabled && (
                <button onClick={handlePay} disabled={paying} className="h-12 w-full rounded-xl bg-teal-800 text-sm font-bold text-white hover:bg-teal-900 disabled:opacity-70">
                  {paying ? 'Memproses...' : `Bayar Online (${rupiah(price)})`}
                </button>
              )}

              {open && m?.manual_enabled && (
                <div className="rounded-2xl border border-slate-200 bg-white p-5 space-y-5">
                  <p className="text-base font-bold text-slate-800">Transfer Manual</p>

                  <div className="rounded-xl bg-teal-50 px-4 py-3 flex items-center justify-between">
                    <span className="text-sm text-teal-800">Jumlah yang harus ditransfer</span>
                    <span className="text-2xl font-extrabold text-teal-800">{rupiah(price)}</span>
                  </div>

                  <dl className="grid grid-cols-[110px_1fr] gap-x-4 gap-y-3 text-sm">
                    <dt className="text-slate-500">Bank</dt>
                    <dd className="font-semibold text-slate-800">{m.bank_name}</dd>

                    <dt className="text-slate-500">No. Rekening</dt>
                    <dd className="flex items-center gap-3">
                      <span className="font-mono text-base font-bold tracking-wide text-slate-900">{m.bank_account_number}</span>
                      <button type="button" onClick={() => copy('rek', m.bank_account_number)} className="inline-flex items-center rounded-md border border-slate-200 px-2 py-1 text-xs font-semibold text-teal-700 hover:bg-teal-50">
                        <Copy size={12} className="mr-1" />{copied === 'rek' ? 'Tersalin' : 'Salin'}
                      </button>
                    </dd>

                    <dt className="text-slate-500">Atas nama</dt>
                    <dd className="font-semibold text-slate-800">{m.bank_account_holder}</dd>
                  </dl>

                  {m.manual_instructions && (
                    <p className="rounded-lg bg-slate-50 px-3 py-2 text-xs text-slate-600">{m.manual_instructions}</p>
                  )}

                  {data.manual?.status === 'waiting' && (
                    <p className="rounded-lg bg-amber-50 px-3 py-2.5 text-xs font-semibold text-amber-700">Bukti transfer sudah terkirim dan sedang diperiksa admin. Anda bisa mengunggah ulang jika salah file.</p>
                  )}
                  {data.manual?.status === 'rejected' && (
                    <p className="rounded-lg bg-red-50 px-3 py-2.5 text-xs font-semibold text-red-700">Bukti ditolak{data.manual.note ? `: ${data.manual.note}` : '.'} Silakan unggah bukti yang benar.</p>
                  )}

                  <div className="border-t border-slate-100 pt-5 space-y-3">
                    <p className="text-sm font-semibold text-slate-700">Unggah bukti transfer</p>

                    <input id="proof-file" type="file" accept="image/jpeg,image/png,image/webp,application/pdf" className="hidden" onChange={(e) => setFile(e.target.files?.[0] || null)} />

                    {!file ? (
                      <label htmlFor="proof-file" className="flex cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed border-slate-300 bg-slate-50 px-4 py-6 text-center hover:border-teal-500 hover:bg-teal-50/40">
                        <Upload size={22} className="mb-2 text-slate-400" />
                        <span className="text-sm font-semibold text-slate-700">Klik untuk memilih file</span>
                        <span className="mt-0.5 text-xs text-slate-400">JPG, PNG, atau PDF, maksimal 4 MB</span>
                      </label>
                    ) : (
                      <div className="flex items-center justify-between rounded-xl border border-slate-200 bg-slate-50 px-4 py-3">
                        <div className="min-w-0">
                          <p className="truncate text-sm font-semibold text-slate-800">{file.name}</p>
                          <p className="text-xs text-slate-400">{(file.size / 1024 / 1024).toFixed(2)} MB</p>
                        </div>
                        <button type="button" onClick={() => setFile(null)} className="ml-3 shrink-0 text-xs font-semibold text-red-600 hover:underline">Hapus</button>
                      </div>
                    )}

                    <button type="button" onClick={handleUpload} disabled={uploading || !file} className="inline-flex h-12 w-full items-center justify-center rounded-xl bg-teal-800 text-sm font-bold text-white hover:bg-teal-900 disabled:cursor-not-allowed disabled:opacity-50">
                      <Upload size={16} className="mr-2" />{uploading ? 'Mengunggah...' : 'Kirim Bukti Transfer'}
                    </button>
                  </div>
                </div>
              )}

              {msg && <p className={`text-sm font-semibold ${msg.type === 'ok' ? 'text-emerald-700' : 'text-red-600'}`}>{msg.text}</p>}

              <div className="flex items-center justify-between border-t border-slate-100 pt-4 text-xs">
                <button onClick={() => copy('link', link)} className="inline-flex items-center font-semibold text-teal-700 hover:underline"><Copy size={12} className="mr-1" />{copied === 'link' ? 'Link tersalin' : 'Salin link halaman ini'}</button>
                <button onClick={load} className="inline-flex items-center font-semibold text-slate-500 hover:text-teal-700"><RefreshCw size={12} className="mr-1" />Perbarui status</button>
              </div>
            </div>
          )}
        </div>
        
      </div>
      <SubscribeSuccessModal open={done} homePath="/" seconds={15} />
    </div>
  );
}
