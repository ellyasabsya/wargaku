import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { ArrowRight, CheckCircle2, Eye, EyeOff, Lock } from 'lucide-react';
import { aturSandiBaru } from '../lib/lupaSandi';

const inputClass =
  'w-full pl-10 pr-10 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white/50 dark:bg-slate-800/50 focus:bg-white dark:focus:bg-slate-800 focus:outline-none focus:ring-2 focus:ring-teal-500 focus:border-transparent transition-all text-sm text-slate-800 dark:text-white';

export default function AturSandi() {
  const [params] = useSearchParams();
  const token = params.get('token') || '';
  const email = params.get('email') || '';
  const valid = !!token && !!email;

  const [password, setPassword] = useState('');
  const [ulang, setUlang] = useState('');
  const [lihat, setLihat] = useState(false);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [selesai, setSelesai] = useState(false);

  useEffect(() => {
    const t = localStorage.getItem('theme');
    const dark = t === 'dark' || (!t && window.matchMedia('(prefers-color-scheme: dark)').matches);
    document.documentElement.classList.toggle('dark', dark);
  }, []);

  const simpan = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (password.length < 8) return setError('Kata sandi minimal 8 karakter.');
    if (password !== ulang) return setError('Konfirmasi kata sandi tidak sama.');
    setBusy(true);
    const m = await aturSandiBaru({ email, token, password, password_confirmation: ulang });
    setBusy(false);
    if (m) setError(m);
    else setSelesai(true);
  };

  const tombol = 'mt-8 flex w-full items-center justify-center rounded-xl bg-teal-800 py-3 text-sm font-semibold text-white shadow-lg shadow-teal-500/30 hover:bg-teal-900';

  return (
    <div className="min-h-screen flex items-center justify-center bg-slate-50 dark:bg-slate-950 p-4 sm:p-8 font-sans">
      <div className="w-full max-w-[420px] bg-white dark:bg-slate-900 rounded-[2rem] p-8 sm:p-10 shadow-2xl dark:shadow-slate-900/50 border border-slate-200 dark:border-slate-800">
        <img src="/brand/logo.png" alt="Wargaku" className="mx-auto mb-8 h-12 w-auto dark:brightness-0 dark:invert" />

        {!valid && (
          <div className="text-center">
            <h2 className="text-2xl font-bold text-slate-800 dark:text-white">Tautan tidak lengkap</h2>
            <p className="mt-2 text-sm leading-6 text-slate-500 dark:text-slate-400">Buka tautan langsung dari email, atau minta tautan baru.</p>
            <Link to="/lupa-sandi" className={tombol}>Minta tautan baru</Link>
          </div>
        )}

        {valid && selesai && (
          <div className="text-center">
            <span className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-emerald-100 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-300">
              <CheckCircle2 size={28} />
            </span>
            <h2 className="mt-5 text-2xl font-bold text-slate-800 dark:text-white">Kata sandi sudah diubah</h2>
            <p className="mt-2 text-sm leading-6 text-slate-500 dark:text-slate-400">Silakan masuk dengan kata sandi yang baru.</p>
            <Link to="/login" className={tombol}>Masuk ke akun</Link>
          </div>
        )}

        {valid && !selesai && (
          <>
            <div className="mb-8 text-center">
              <h2 className="text-2xl font-bold text-slate-800 dark:text-white mb-1">Buat Kata Sandi Baru</h2>
              <p className="text-slate-500 dark:text-slate-400 text-sm">Akun: <b>{email}</b></p>
            </div>

            {error && (
              <div className="bg-red-50 dark:bg-red-500/10 border border-red-200 dark:border-red-500/30 text-red-600 dark:text-red-400 p-3 rounded-xl mb-5 text-sm">
                <span className="font-bold mr-1">Gagal:</span> {error}
                {/tidak valid|kedaluwarsa/i.test(error) && (
                  <> <Link to="/lupa-sandi" className="font-semibold underline">Minta tautan baru</Link></>
                )}
              </div>
            )}

            <form onSubmit={simpan} className="space-y-4">
              <div>
                <label className="block text-sm font-semibold text-slate-700 dark:text-slate-300 mb-1.5">Kata Sandi Baru</label>
                <div className="relative group">
                  <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                    <Lock className="h-4 w-4 text-slate-400 group-focus-within:text-teal-500 transition-colors" />
                  </div>
                  <input type={lihat ? 'text' : 'password'} value={password} autoComplete="new-password" onChange={(e) => setPassword(e.target.value)} className={inputClass} placeholder="Minimal 8 karakter" />
                  <button type="button" onClick={() => setLihat(!lihat)} aria-label={lihat ? 'Sembunyikan sandi' : 'Lihat sandi'} className="absolute inset-y-0 right-0 pr-3 flex items-center text-slate-400 hover:text-teal-600 transition-colors">
                    {lihat ? <EyeOff size={16} /> : <Eye size={16} />}
                  </button>
                </div>
              </div>
              <div>
                <label className="block text-sm font-semibold text-slate-700 dark:text-slate-300 mb-1.5">Ulangi Kata Sandi</label>
                <div className="relative group">
                  <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                    <Lock className="h-4 w-4 text-slate-400 group-focus-within:text-teal-500 transition-colors" />
                  </div>
                  <input type={lihat ? 'text' : 'password'} value={ulang} autoComplete="new-password" onChange={(e) => setUlang(e.target.value)} className={inputClass} placeholder="Ketik ulang kata sandi" />
                </div>
              </div>
              <button type="submit" disabled={busy} className="w-full text-white font-semibold text-sm py-3 rounded-xl transition-all shadow-lg shadow-teal-500/30 flex justify-center items-center mt-2 disabled:opacity-70 group bg-teal-800 hover:bg-teal-900">
                {busy ? 'Menyimpan...' : (<>Simpan Kata Sandi <ArrowRight size={16} className="ml-2 group-hover:translate-x-1 transition-transform" /></>)}
              </button>
            </form>
          </>
        )}
      </div>
    </div>
  );
}
