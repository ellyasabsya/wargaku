import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, ArrowRight, CheckCircle2, Mail } from 'lucide-react';
import { kirimTautanSandi } from '../lib/lupaSandi';

const inputClass =
  'w-full pl-10 pr-4 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white/50 dark:bg-slate-800/50 focus:bg-white dark:focus:bg-slate-800 focus:outline-none focus:ring-2 focus:ring-teal-500 focus:border-transparent transition-all text-sm text-slate-800 dark:text-white';

export default function LupaSandi() {
  const [email, setEmail] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [terkirim, setTerkirim] = useState(false);

  useEffect(() => {
    const t = localStorage.getItem('theme');
    const dark = t === 'dark' || (!t && window.matchMedia('(prefers-color-scheme: dark)').matches);
    document.documentElement.classList.toggle('dark', dark);
  }, []);

  const kirim = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setBusy(true);
    const m = await kirimTautanSandi(email.trim());
    setBusy(false);
    if (m) setError(m);
    else setTerkirim(true);
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-slate-50 dark:bg-slate-950 p-4 sm:p-8 font-sans">
      <div className="w-full max-w-[420px] bg-white dark:bg-slate-900 rounded-[2rem] p-8 sm:p-10 shadow-2xl dark:shadow-slate-900/50 border border-slate-200 dark:border-slate-800">
        <img src="/brand/logo.png" alt="Wargaku" className="mx-auto mb-8 h-12 w-auto dark:brightness-0 dark:invert" />

        {terkirim ? (
          <div className="text-center">
            <span className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-emerald-100 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-300">
              <CheckCircle2 size={28} />
            </span>
            <h2 className="mt-5 text-2xl font-bold text-slate-800 dark:text-white">Periksa email Anda</h2>
            <p className="mt-2 text-sm leading-6 text-slate-500 dark:text-slate-400">
              Jika <b>{email}</b> terdaftar, tautan untuk membuat sandi baru sudah dikirim. Tautan berlaku 60 menit. Cek juga folder spam.
            </p>
            <Link to="/login" className="mt-8 flex w-full items-center justify-center rounded-xl bg-teal-800 py-3 text-sm font-semibold text-white shadow-lg shadow-teal-500/30 hover:bg-teal-900">
              Kembali ke halaman masuk
            </Link>
            <button type="button" onClick={() => setTerkirim(false)} className="mt-4 text-sm font-semibold text-teal-700 hover:underline dark:text-teal-400">
              Kirim ulang
            </button>
          </div>
        ) : (
          <>
            <div className="mb-8 text-center">
              <h2 className="text-2xl font-bold text-slate-800 dark:text-white mb-1">Lupa Kata Sandi</h2>
              <p className="text-slate-500 dark:text-slate-400 text-sm">Masukkan email akun Anda. Kami kirim tautan untuk membuat sandi baru.</p>
            </div>

            {error && (
              <div className="bg-red-50 dark:bg-red-500/10 border border-red-200 dark:border-red-500/30 text-red-600 dark:text-red-400 p-3 rounded-xl mb-5 text-sm">
                <span className="font-bold mr-1">Gagal:</span> {error}
              </div>
            )}

            <form onSubmit={kirim} className="space-y-4">
              <div>
                <label className="block text-sm font-semibold text-slate-700 dark:text-slate-300 mb-1.5">Alamat Email</label>
                <div className="relative group">
                  <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                    <Mail className="h-4 w-4 text-slate-400 group-focus-within:text-teal-500 transition-colors" />
                  </div>
                  <input type="email" required value={email} autoComplete="email" onChange={(e) => setEmail(e.target.value)} className={inputClass} placeholder="nama@email.com" />
                </div>
              </div>
              <button type="submit" disabled={busy} className="w-full text-white font-semibold text-sm py-3 rounded-xl transition-all shadow-lg shadow-teal-500/30 flex justify-center items-center disabled:opacity-70 group bg-teal-800 hover:bg-teal-900">
                {busy ? 'Mengirim...' : (<>Kirim Tautan <ArrowRight size={16} className="ml-2 group-hover:translate-x-1 transition-transform" /></>)}
              </button>
            </form>

            <p className="mt-6 rounded-xl bg-slate-50 p-3 text-center text-xs leading-5 text-slate-500 dark:bg-slate-800/60 dark:text-slate-400">Lupa email akun Anda juga? <b>Hubungi admin Wargaku</b>, kami bantu cek email yang terdaftar.</p>

            <div className="mt-8 text-center">
              <Link to="/login" className="inline-flex items-center text-sm font-semibold text-teal-700 hover:underline dark:text-teal-400">
                <ArrowLeft size={14} className="mr-1.5" /> Kembali ke halaman masuk
              </Link>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
