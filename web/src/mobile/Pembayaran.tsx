import { useEffect, useState } from 'react';
import TombolKamera, { kecilkan } from '../components/TombolKamera';
import { useParams } from 'react-router-dom';
import { CheckCircle2, Copy, RefreshCw, Upload } from 'lucide-react';
import { api } from '../lib/api';
import SubscribeSuccessModal from '../components/SubscribeSuccessModal';
import Rangka from './Rangka';

const rupiah = (n: number) => 'Rp ' + n.toLocaleString('id-ID');

export default function Pembayaran() {
  const { token } = useParams();
  const [data, setData] = useState<any>(null);
  const [error, setError] = useState('');
  const [file, setFile] = useState<File | null>(null);
  const [uploading, setUploading] = useState(false);
  const [paying, setPaying] = useState(false);
  const [msg, setMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const [copied, setCopied] = useState('');
  const [done, setDone] = useState(false);

  const load = () => api.get(`/payment-status/${token}`).then((res) => setData(res.data)).catch(() => setError('Link pembayaran tidak ditemukan.'));
  useEffect(() => { load(); }, [token]);

  const copy = (key: string, text: string) => {
    navigator.clipboard.writeText(text).catch(() => {});
    setCopied(key);
    setTimeout(() => setCopied(''), 1500);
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

  const unggah = async () => {
    if (!file) { setMsg({ type: 'err', text: 'Pilih file bukti transfer terlebih dahulu.' }); return; }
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
    <Rangka judul="Pembayaran langganan" sub={data?.organization_name || 'Simpan halaman ini, bisa dibuka lagi kapan saja.'}>
      <div className="flex-1 space-y-4 overflow-y-auto px-6 pb-[calc(env(safe-area-inset-bottom)+1.5rem)] pt-6">
        {error && <p className="text-sm font-semibold text-red-600">{error}</p>}
        {!data && !error && <p className="py-6 text-center text-sm text-slate-400">Memuat...</p>}

        {data && (
          <>
            <div className="rounded-2xl bg-slate-50 p-4 text-sm">
              <p className="font-bold">{data.organization_name}</p>
              <p className="text-xs text-slate-500">RT {data.rt_number} / RW {data.rw_number}</p>
              <p className="mt-2 text-slate-700">Paket: <b>{data.plan?.name || 'Belum memilih'}</b>{price > 0 && <> - <b>{rupiah(price)}</b></>}</p>
            </div>

            {data.paid && (
              <div className="rounded-2xl bg-emerald-50 p-4 text-center">
                <CheckCircle2 className="mx-auto mb-2 text-emerald-600" size={32} />
                <p className="text-sm font-semibold text-emerald-800">Pembayaran lunas ({data.paid_method === 'manual' ? 'transfer' : 'online'}).</p>
                <p className="mt-1 text-xs text-emerald-700">Admin akan mengaktifkan akun dan mengirim data login.</p>
              </div>
            )}
            {data.registration_status === 'approved' && <p className="rounded-2xl bg-emerald-50 p-4 text-sm font-semibold text-emerald-800">Pendaftaran disetujui. Akun Anda sudah aktif, silakan masuk dengan data dari admin.</p>}
            {data.registration_status === 'rejected' && <p className="rounded-2xl bg-red-50 p-4 text-sm font-semibold text-red-700">Pendaftaran ditolak. Hubungi admin untuk informasi lebih lanjut.</p>}
            {open && !m?.online_enabled && !m?.manual_enabled && <p className="text-sm text-slate-500">Belum ada metode pembayaran yang tersedia. Hubungi admin.</p>}

            {open && m?.online_enabled && (
              <button onClick={bayar} disabled={paying} className="min-h-14 w-full rounded-2xl bg-amber-400 text-base font-bold text-teal-950 active:bg-amber-300 disabled:opacity-70">
                {paying ? 'Memproses...' : `Bayar online (${rupiah(price)})`}
              </button>
            )}

            {open && m?.manual_enabled && (
              <section className="space-y-4 rounded-2xl border border-slate-200 p-4">
                <p className="font-bold">Transfer manual</p>
                <div className="flex items-center justify-between rounded-xl bg-teal-50 px-4 py-3">
                  <span className="text-sm text-teal-800">Jumlah transfer</span>
                  <span className="text-2xl font-extrabold text-teal-800">{rupiah(price)}</span>
                </div>
                <dl className="space-y-3 text-sm">
                  <div className="flex justify-between gap-3"><dt className="text-slate-500">Bank</dt><dd className="font-semibold">{m.bank_name}</dd></div>
                  <div className="flex items-center justify-between gap-3">
                    <dt className="text-slate-500">No. rekening</dt>
                    <dd className="flex items-center gap-2">
                      <span className="font-mono text-base font-bold">{m.bank_account_number}</span>
                      <button type="button" onClick={() => copy('rek', m.bank_account_number)} className="inline-flex min-h-9 items-center rounded-lg border border-slate-200 px-3 text-xs font-semibold text-teal-700"><Copy size={12} className="mr-1" />{copied === 'rek' ? 'Tersalin' : 'Salin'}</button>
                    </dd>
                  </div>
                  <div className="flex justify-between gap-3"><dt className="text-slate-500">Atas nama</dt><dd className="font-semibold">{m.bank_account_holder}</dd></div>
                </dl>
                {m.manual_instructions && <p className="rounded-xl bg-slate-50 px-3 py-2 text-xs text-slate-600">{m.manual_instructions}</p>}
                {data.manual?.status === 'waiting' && <p className="rounded-xl bg-amber-50 px-3 py-2.5 text-xs font-semibold text-amber-700">Bukti transfer sudah terkirim dan sedang diperiksa admin. Anda bisa mengunggah ulang jika salah file.</p>}
                {data.manual?.status === 'rejected' && <p className="rounded-xl bg-red-50 px-3 py-2.5 text-xs font-semibold text-red-700">Bukti ditolak{data.manual.note ? `: ${data.manual.note}` : '.'} Silakan unggah bukti yang benar.</p>}

                <div className="space-y-3 border-t border-slate-100 pt-4">
                  <p className="text-sm font-semibold text-slate-700">Unggah bukti transfer</p>
                  <input id="proof-file" type="file" accept="image/jpeg,image/png,image/webp,application/pdf" className="hidden" onChange={async (e) => { const f = e.target.files?.[0]; setFile(f ? await kecilkan(f) : null); }} />
                  {!file ? (<>
                    <label htmlFor="proof-file" className="flex min-h-28 flex-col items-center justify-center rounded-2xl border-2 border-dashed border-slate-300 bg-slate-50 px-4 text-center active:bg-slate-100">
                      <Upload size={22} className="mb-2 text-slate-400" />
                      <span className="text-sm font-semibold text-slate-700">Ketuk untuk memilih foto atau file</span>
                      <span className="mt-0.5 text-xs text-slate-400">JPG, PNG, atau PDF, maksimal 4 MB</span>
                    </label>
                    <TombolKamera onFile={setFile} label="Foto bukti dengan kamera" />
                    </>
                  ) : (
                    <div className="flex items-center justify-between rounded-xl border border-slate-200 bg-slate-50 px-4 py-3">
                      <div className="min-w-0"><p className="truncate text-sm font-semibold">{file.name}</p><p className="text-xs text-slate-400">{(file.size / 1024 / 1024).toFixed(2)} MB</p></div>
                      <button type="button" onClick={() => setFile(null)} className="ml-3 min-h-9 shrink-0 px-2 text-sm font-semibold text-red-600">Hapus</button>
                    </div>
                  )}
                  <button type="button" onClick={unggah} disabled={uploading || !file} className="flex min-h-14 w-full items-center justify-center gap-2 rounded-2xl bg-teal-700 text-base font-bold text-white active:bg-teal-800 disabled:opacity-50">
                    <Upload size={18} />{uploading ? 'Mengunggah...' : 'Kirim bukti transfer'}
                  </button>
                </div>
              </section>
            )}

            {msg && <p className={`text-sm font-semibold ${msg.type === 'ok' ? 'text-emerald-700' : 'text-red-600'}`}>{msg.text}</p>}

            <div className="flex items-center justify-between border-t border-slate-100 pt-3 text-sm">
              <button onClick={() => copy('link', link)} className="inline-flex min-h-11 items-center font-semibold text-teal-700"><Copy size={14} className="mr-1.5" />{copied === 'link' ? 'Link tersalin' : 'Salin link halaman ini'}</button>
              <button onClick={load} className="inline-flex min-h-11 items-center font-semibold text-slate-500"><RefreshCw size={14} className="mr-1.5" />Perbarui</button>
            </div>
          </>
        )}
      </div>
      <SubscribeSuccessModal open={done} homePath="/" seconds={15} />
    </Rangka>
  );
}
