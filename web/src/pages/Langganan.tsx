import { useEffect, useRef, useState } from 'react';
import { api } from '../lib/api';
import { BadgeCheck, Copy, Check, Upload, FileText, X, CalendarDays, Landmark, CreditCard, AlertTriangle } from 'lucide-react';

const rupiah = (n: number) => 'Rp ' + n.toLocaleString('id-ID');
const fmt = (d?: string | null) =>
  d ? new Date(d).toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric' }) : '-';
const fileSize = (b: number) => (b < 1024 * 1024 ? `${Math.ceil(b / 1024)} KB` : `${(b / 1024 / 1024).toFixed(1)} MB`);

const MAX_SIZE = 4 * 1024 * 1024;
const OK_TYPES = ['image/jpeg', 'image/png', 'image/webp', 'application/pdf'];

const stateMap: Record<string, { label: string; cls: string; bar: string }> = {
  active: { label: 'Aktif', cls: 'bg-emerald-100 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-300', bar: 'bg-teal-500' },
  expiring: { label: 'Segera habis', cls: 'bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-300', bar: 'bg-amber-500' },
  expired: { label: 'Kedaluwarsa', cls: 'bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-300', bar: 'bg-red-500' },
  unlimited: { label: 'Tanpa batas', cls: 'bg-slate-200 text-slate-600 dark:bg-slate-700 dark:text-slate-300', bar: 'bg-slate-400' },
};

const card = 'rounded-2xl border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900';

export default function Langganan() {
  const [d, setD] = useState<any>(null);
  const [error, setError] = useState('');
  const [file, setFile] = useState<File | null>(null);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const [copied, setCopied] = useState(false);
  const [drag, setDrag] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  const load = () =>
    api.get('/subscription/renewal').then((r) => setD(r.data)).catch(() => setError('Data langganan tidak ditemukan.'));

  useEffect(() => { load(); }, []);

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

  const payOnline = async () => {
    setBusy(true);
    setMsg(null);
    try {
      const res = await api.post('/subscription/renewal/snap');
      await loadSnap(res.data.client_key, res.data.is_production);
      (window as any).snap.pay(res.data.snap_token, {
        onSuccess: () => {
          setMsg({ type: 'ok', text: 'Pembayaran berhasil. Langganan diperpanjang sebentar lagi, halaman akan dimuat ulang.' });
          setTimeout(() => (window.location.href = '/dashboard'), 4000);
        },
        onPending: () => setMsg({ type: 'ok', text: 'Menunggu pembayaran Anda diselesaikan.' }),
        onError: () => setMsg({ type: 'err', text: 'Pembayaran gagal. Silakan coba lagi.' }),
        onClose: () => setMsg({ type: 'err', text: 'Popup ditutup sebelum pembayaran selesai.' }),
      });
    } catch (e: any) {
      setMsg({ type: 'err', text: e.response?.data?.message || e.message || 'Gagal memulai pembayaran.' });
    } finally {
      setBusy(false);
    }
  };

  const pickFile = (f: File | null) => {
    if (!f) return;
    if (!OK_TYPES.includes(f.type)) { setMsg({ type: 'err', text: 'Format file harus JPG, PNG, atau PDF.' }); return; }
    if (f.size > MAX_SIZE) { setMsg({ type: 'err', text: 'Ukuran file maksimal 4 MB.' }); return; }
    setMsg(null);
    setFile(f);
  };

  const clearFile = () => {
    setFile(null);
    if (inputRef.current) inputRef.current.value = '';
  };

  const upload = async () => {
    if (!file) { setMsg({ type: 'err', text: 'Pilih file bukti transfer terlebih dahulu.' }); return; }
    setBusy(true);
    setMsg(null);
    try {
      const fd = new FormData();
      fd.append('proof', file);
      const res = await api.post('/subscription/renewal/proof', fd, { headers: { 'Content-Type': 'multipart/form-data' } });
      setMsg({ type: 'ok', text: res.data.message });
      clearFile();
      load();
    } catch (e: any) {
      const errs = e.response?.data?.errors;
      const first = errs ? (Object.values(errs)[0] as string[])[0] : null;
      setMsg({ type: 'err', text: first || e.response?.data?.message || 'Gagal mengunggah bukti.' });
    } finally {
      setBusy(false);
    }
  };

  const m = d?.methods;
  const st = d ? stateMap[d.state] : null;
  const total = d?.starts_at && d?.ends_at
    ? Math.max(1, Math.round((new Date(d.ends_at).getTime() - new Date(d.starts_at).getTime()) / 86400000))
    : null;
  const pct = total !== null && d?.days_left !== null && d?.days_left !== undefined
    ? Math.max(0, Math.min(100, Math.round((d.days_left / total) * 100)))
    : null;
  const hasDays = d?.days_left !== null && d?.days_left !== undefined;
  const tone: Record<string, string> = {
    active: 'from-teal-700 to-emerald-700',
    expiring: 'from-amber-600 to-orange-600',
    expired: 'from-red-700 to-rose-700',
    unlimited: 'from-slate-700 to-slate-800',
  };
  const solo = !!m && !m.manual_enabled;

  return (
    <div className="w-full space-y-6 pb-10">
      <div>
        <h1 className="flex items-center text-2xl font-bold text-slate-800 dark:text-white">
          Langganan Saya <BadgeCheck className="ml-2 text-teal-500" size={20} />
        </h1>
        <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">Lihat masa aktif dan perpanjang paket Anda.</p>
      </div>

      {error && <p className="text-sm font-semibold text-red-600">{error}</p>}
      {!d && !error && <p className="text-sm text-slate-400">Memuat...</p>}

      {msg && (
        <div className={`flex items-start gap-2 rounded-xl p-3 text-sm font-semibold ${msg.type === 'ok' ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-900/20 dark:text-emerald-300' : 'bg-red-50 text-red-700 dark:bg-red-900/20 dark:text-red-300'}`}>
          {msg.type === 'ok' ? <Check size={16} className="mt-0.5 shrink-0" /> : <AlertTriangle size={16} className="mt-0.5 shrink-0" />}
          <span>{msg.text}</span>
        </div>
      )}

      {d && st && (
        <>
          <section className={`overflow-hidden rounded-2xl bg-gradient-to-br ${tone[d.state] || tone.active} text-white shadow-sm`}>
            <div className="grid gap-6 p-6 lg:grid-cols-[1fr_auto] lg:items-center lg:p-8">
              <div>
                <div className="flex items-center gap-3">
                  <p className="text-xs font-semibold uppercase tracking-wide text-white/80">Paket Anda</p>
                  <span className="rounded-full bg-white/90 px-3 py-1 text-xs font-bold text-slate-800">{st.label}</span>
                </div>
                <p className="mt-2 text-3xl font-extrabold">{d.plan}</p>
                <div className="mt-6 flex flex-wrap gap-x-12 gap-y-4">
                  <div>
                    <p className="flex items-center text-xs text-white/75"><CalendarDays size={13} className="mr-1.5" />Mulai aktif</p>
                    <p className="mt-0.5 text-base font-semibold">{fmt(d.starts_at)}</p>
                  </div>
                  <div>
                    <p className="flex items-center text-xs text-white/75"><CalendarDays size={13} className="mr-1.5" />Berakhir</p>
                    <p className="mt-0.5 text-base font-semibold">{d.ends_at ? fmt(d.ends_at) : 'Tanpa batas'}</p>
                  </div>
                </div>
              </div>
              {hasDays && (
                <div className="rounded-2xl bg-white/15 px-10 py-6 text-center">
                  <p className="text-6xl font-extrabold leading-none tabular-nums">{Math.abs(d.days_left)}</p>
                  <p className="mt-2 text-sm text-white/85">{d.days_left >= 0 ? 'hari tersisa' : 'hari lewat masa aktif'}</p>
                </div>
              )}
            </div>
            {pct !== null && (
              <div className="bg-black/10 px-6 py-4 lg:px-8">
                <div className="h-2.5 w-full overflow-hidden rounded-full bg-white/25">
                  <div className="h-full rounded-full bg-white" style={{ width: `${pct}%` }} />
                </div>
                <div className="mt-2 flex justify-between text-xs text-white/80">
                  <span>{fmt(d.starts_at)}</span>
                  <span>{d.days_left >= 0 ? `Sisa ${d.days_left} dari ${total} hari` : `Lewat ${-d.days_left} hari`}</span>
                  <span>{fmt(d.ends_at)}</span>
                </div>
              </div>
            )}
          </section>

          {d.state === 'expired' && (
            <p className="rounded-xl bg-red-50 p-4 text-sm font-semibold text-red-700 dark:bg-red-900/20 dark:text-red-300">
              Akses ke fitur dikunci sampai langganan diperpanjang.
            </p>
          )}
          {d.state === 'expiring' && (
            <p className="rounded-xl bg-amber-50 p-4 text-sm font-semibold text-amber-700 dark:bg-amber-900/20 dark:text-amber-300">
              Langganan segera habis. Perpanjang sekarang supaya akses tidak terputus.
            </p>
          )}

          {!d.can_renew ? (
            <p className={`${card} text-sm text-slate-500 dark:text-slate-400`}>
              Paket ini tidak punya masa aktif yang bisa diperpanjang. Hubungi admin bila perlu bantuan.
            </p>
          ) : (
            <div className={`grid items-start gap-6 ${solo ? '' : 'lg:grid-cols-2'}`}>
              <div className={card}>
                <p className="text-base font-bold text-slate-800 dark:text-white">Perpanjang satu periode</p>
                <div className={solo ? 'mt-4 grid gap-4 lg:grid-cols-[minmax(0,1fr)_18rem] lg:items-stretch' : 'mt-4 space-y-4'}>
                  <div className="grid grid-cols-2 gap-3">
                    <div className="rounded-xl bg-slate-50 p-4 dark:bg-slate-800">
                      <p className="text-xs text-slate-500 dark:text-slate-400">Biaya</p>
                      <p className="mt-1 text-2xl font-extrabold text-slate-800 dark:text-white">{rupiah(d.price)}</p>
                    </div>
                    <div className="rounded-xl bg-slate-50 p-4 dark:bg-slate-800">
                      <p className="text-xs text-slate-500 dark:text-slate-400">Aktif baru sampai</p>
                      <p className="mt-1 text-xl font-bold text-teal-700 dark:text-teal-400">{fmt(d.next_ends_at)}</p>
                    </div>
                  </div>
                  {m.online_enabled && (
                    <button onClick={payOnline} disabled={busy} className="flex w-full items-center justify-center rounded-xl bg-teal-700 py-3.5 text-sm font-bold text-white transition-colors hover:bg-teal-800 disabled:opacity-60">
                      <CreditCard size={16} className="mr-2" />{busy ? 'Memproses...' : `Bayar Online (${rupiah(d.price)})`}
                    </button>
                  )}
                </div>
                {!m.online_enabled && !m.manual_enabled && (
                  <p className="mt-4 text-sm text-slate-500">Belum ada metode pembayaran yang tersedia. Hubungi admin.</p>
                )}
                {m.online_enabled && m.manual_enabled && (
                  <p className="mt-3 text-center text-xs text-slate-400">atau bayar lewat transfer manual di samping</p>
                )}
              </div>

              {m.manual_enabled && (
                <div className={card}>
                  <div className="mb-5 flex items-center space-x-3">
                    <div className="flex h-11 w-11 items-center justify-center rounded-full bg-teal-100 text-teal-600 dark:bg-teal-900/50 dark:text-teal-400"><Landmark size={22} /></div>
                    <div>
                      <h2 className="text-base font-bold text-slate-800 dark:text-white">Transfer Manual</h2>
                      <p className="text-xs text-slate-500">Transfer lalu unggah bukti pembayaran.</p>
                    </div>
                  </div>

                  <dl className="divide-y divide-slate-100 rounded-xl border border-slate-200 text-sm dark:divide-slate-800 dark:border-slate-700">
                    <div className="flex items-center justify-between px-4 py-2.5">
                      <dt className="text-slate-500 dark:text-slate-400">Bank</dt>
                      <dd className="font-semibold text-slate-800 dark:text-white">{m.bank_name}</dd>
                    </div>
                    <div className="flex items-center justify-between gap-3 px-4 py-2.5">
                      <dt className="text-slate-500 dark:text-slate-400">No. Rekening</dt>
                      <dd className="flex items-center gap-2">
                        <span className="font-mono font-semibold text-slate-800 dark:text-white">{m.bank_account_number}</span>
                        <button
                          onClick={() => { navigator.clipboard.writeText(m.bank_account_number); setCopied(true); setTimeout(() => setCopied(false), 1500); }}
                          className="inline-flex items-center rounded-md bg-teal-50 px-2 py-1 text-xs font-semibold text-teal-700 hover:bg-teal-100 dark:bg-teal-900/30 dark:text-teal-300"
                        >
                          {copied ? <Check size={12} className="mr-1" /> : <Copy size={12} className="mr-1" />}{copied ? 'Tersalin' : 'Salin'}
                        </button>
                      </dd>
                    </div>
                    <div className="flex items-center justify-between px-4 py-2.5">
                      <dt className="text-slate-500 dark:text-slate-400">Atas nama</dt>
                      <dd className="font-semibold text-slate-800 dark:text-white">{m.bank_account_holder}</dd>
                    </div>
                    <div className="flex items-center justify-between px-4 py-2.5">
                      <dt className="text-slate-500 dark:text-slate-400">Jumlah</dt>
                      <dd className="text-base font-extrabold text-teal-700 dark:text-teal-400">{rupiah(d.price)}</dd>
                    </div>
                  </dl>

                  {m.manual_instructions && <p className="mt-3 text-xs text-slate-500 dark:text-slate-400">{m.manual_instructions}</p>}

                  {d.manual?.status === 'waiting' && (
                    <p className="mt-4 rounded-lg bg-amber-50 p-3 text-xs font-semibold text-amber-700 dark:bg-amber-900/20 dark:text-amber-300">
                      Bukti sudah terkirim dan sedang diperiksa admin. Anda bisa mengunggah ulang jika salah file.
                    </p>
                  )}
                  {d.manual?.status === 'rejected' && (
                    <p className="mt-4 rounded-lg bg-red-50 p-3 text-xs font-semibold text-red-700 dark:bg-red-900/20 dark:text-red-300">
                      Bukti ditolak{d.manual.note ? `: ${d.manual.note}` : '.'} Silakan unggah bukti yang benar.
                    </p>
                  )}

                  <p className="mb-2 mt-5 text-sm font-semibold text-slate-700 dark:text-slate-300">Unggah bukti transfer</p>
                  <label
                    onDragOver={(e) => { e.preventDefault(); setDrag(true); }}
                    onDragLeave={() => setDrag(false)}
                    onDrop={(e) => { e.preventDefault(); setDrag(false); pickFile(e.dataTransfer.files?.[0] || null); }}
                    className={`flex cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed px-4 py-8 text-center transition-colors ${drag ? 'border-teal-500 bg-teal-50 dark:bg-teal-900/20' : 'border-slate-300 hover:border-teal-400 dark:border-slate-700'}`}
                  >
                    <Upload size={26} className="text-slate-400" />
                    <p className="mt-2 text-sm font-semibold text-slate-700 dark:text-slate-200">Klik atau tarik file ke sini</p>
                    <p className="mt-0.5 text-xs text-slate-400">JPG, PNG, atau PDF, maksimal 4 MB</p>
                    <input ref={inputRef} type="file" accept="image/jpeg,image/png,image/webp,application/pdf" onChange={(e) => pickFile(e.target.files?.[0] || null)} className="hidden" />
                  </label>

                  {file && (
                    <div className="mt-3 flex items-center gap-3 rounded-xl bg-slate-50 p-3 dark:bg-slate-800">
                      <FileText size={20} className="shrink-0 text-teal-600" />
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-semibold text-slate-800 dark:text-white">{file.name}</p>
                        <p className="text-xs text-slate-400">{fileSize(file.size)}</p>
                      </div>
                      <button type="button" onClick={clearFile} aria-label="Hapus file" className="text-slate-400 hover:text-red-500"><X size={18} /></button>
                    </div>
                  )}

                  <button onClick={upload} disabled={busy || !file} className="mt-4 flex w-full items-center justify-center rounded-xl bg-slate-800 py-3 text-sm font-bold text-white transition-colors hover:bg-slate-900 disabled:cursor-not-allowed disabled:opacity-50 dark:bg-slate-700 dark:hover:bg-slate-600">
                    <Upload size={16} className="mr-2" />{busy ? 'Mengunggah...' : 'Kirim Bukti Transfer'}
                  </button>
                </div>
              )}
            </div>
          )}
        </>
      )}
    </div>
  );
}
