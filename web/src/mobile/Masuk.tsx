import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowRight, Eye, EyeOff, Lock, Mail } from 'lucide-react';
import { api } from '../lib/api';
import Rangka from './Rangka';

const isian = 'h-12 w-full rounded-xl border border-slate-300 bg-white pl-11 pr-4 text-slate-800 outline-none focus:border-teal-600 focus:ring-2 focus:ring-teal-500';

export default function Masuk() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [lihat, setLihat] = useState(false);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const navigate = useNavigate();

  const masuk = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const res = await api.post('/login', { email, password });
      localStorage.setItem('token', res.data.access_token);
      localStorage.setItem('user', JSON.stringify(res.data.user));
      navigate(res.data.user?.roles?.some((r: any) => r.name === 'super_admin') ? '/admin/dashboard' : '/dashboard');
    } catch (err: any) {
      setError(err.response?.data?.message || 'Email atau password salah.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <Rangka judul="Selamat datang kembali" sub="Masuk untuk mengelola RT Anda.">
      <form onSubmit={masuk} className="flex min-h-0 flex-1 flex-col">
        <div className="flex-1 space-y-4 overflow-y-auto px-6 pt-7">
          {error && <div className="rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-600"><b>Gagal:</b> {error}</div>}
          <label className="block">
            <span className="mb-1.5 block text-sm font-semibold text-slate-700">Alamat email</span>
            <span className="relative block">
              <Mail size={18} className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-slate-400" />
              <input required type="email" inputMode="email" autoCapitalize="none" autoComplete="username" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="nama@email.com" className={isian} />
            </span>
          </label>
          <label className="block">
            <span className="mb-1.5 flex items-center justify-between"><span className="text-sm font-semibold text-slate-700">Kata sandi</span><Link to="/lupa-sandi" className="flex min-h-9 items-center text-sm font-semibold text-teal-700">Lupa sandi?</Link></span>
            <span className="relative block">
              <Lock size={18} className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-slate-400" />
              <input required type={lihat ? 'text' : 'password'} autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} placeholder="Kata sandi" className={`${isian} pr-12`} />
              <button type="button" aria-label={lihat ? 'Sembunyikan sandi' : 'Lihat sandi'} onClick={() => setLihat(!lihat)} className="absolute right-1 top-1/2 flex h-11 w-11 -translate-y-1/2 items-center justify-center text-slate-400">
                {lihat ? <EyeOff size={20} /> : <Eye size={20} />}
              </button>
            </span>
          </label>
        </div>
        <div className="shrink-0 space-y-3 px-6 pb-[calc(env(safe-area-inset-bottom)+1rem)] pt-3">
          <button disabled={loading} className="flex min-h-14 w-full items-center justify-center gap-2 rounded-2xl bg-amber-400 text-base font-bold text-teal-950 active:bg-amber-300 disabled:opacity-70">
            {loading ? 'Memverifikasi...' : <>Masuk <ArrowRight size={18} /></>}
          </button>
          <p className="text-center text-sm text-slate-500">Belum punya akun? <Link to="/daftar" className="font-bold text-teal-700">Daftar sekarang</Link></p>
        </div>
      </form>
    </Rangka>
  );
}
