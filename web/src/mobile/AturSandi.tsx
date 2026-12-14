import { useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { ArrowRight, CheckCircle2, Eye, EyeOff, Lock } from 'lucide-react';
import { aturSandiBaru } from '../lib/lupaSandi';
import Rangka from './Rangka';

const isian = 'h-12 w-full rounded-xl border border-slate-300 bg-white pl-11 pr-12 text-slate-800 outline-none focus:border-teal-600 focus:ring-2 focus:ring-teal-500';
const tombolBawah = 'flex min-h-14 w-full items-center justify-center rounded-2xl bg-amber-400 text-base font-bold text-teal-950 active:bg-amber-300';
const kakiBawah = 'shrink-0 space-y-3 px-6 pb-[calc(env(safe-area-inset-bottom)+1rem)] pt-3';

export default function AturSandi() {
  const [params] = useSearchParams();
  const token = params.get('token') || '';
  const email = params.get('email') || '';
  const valid = !!token && !!email;

  const [password, setPassword] = useState('');
  const [ulang, setUlang] = useState('');
  const [lihat, setLihat] = useState(false);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [selesai, setSelesai] = useState(false);

  const simpan = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (password.length < 8) return setError('Kata sandi minimal 8 karakter.');
    if (password !== ulang) return setError('Konfirmasi kata sandi tidak sama.');
    setLoading(true);
    const m = await aturSandiBaru({ email, token, password, password_confirmation: ulang });
    setLoading(false);
    if (m) setError(m);
    else setSelesai(true);
  };

  if (!valid) {
    return (
      <Rangka judul="Tautan tidak lengkap" sub="Buka tautan langsung dari email Anda.">
        <div className="flex min-h-0 flex-1 flex-col">
          <div className="flex-1 px-6 pt-10 text-center text-sm leading-6 text-slate-500">Tautan ini tidak lengkap atau sudah rusak. Minta tautan baru untuk melanjutkan.</div>
          <div className={kakiBawah}><Link to="/lupa-sandi" className={tombolBawah}>Minta tautan baru</Link></div>
        </div>
      </Rangka>
    );
  }

  if (selesai) {
    return (
      <Rangka judul="Kata sandi diubah" sub="Silakan masuk dengan kata sandi baru.">
        <div className="flex min-h-0 flex-1 flex-col">
          <div className="flex-1 px-6 pt-10 text-center">
            <span className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-emerald-100 text-emerald-700"><CheckCircle2 size={32} /></span>
            <p className="mt-5 text-sm leading-6 text-slate-500">Kata sandi akun Anda sudah diperbarui.</p>
          </div>
          <div className={kakiBawah}><Link to="/login" className={tombolBawah}>Masuk ke akun</Link></div>
        </div>
      </Rangka>
    );
  }

  return (
    <Rangka judul="Buat kata sandi baru" sub={email}>
      <form onSubmit={simpan} className="flex min-h-0 flex-1 flex-col">
        <div className="flex-1 space-y-4 overflow-y-auto px-6 pt-7">
          {error && (
            <div className="rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-600">
              <b>Gagal:</b> {error}
              {/tidak valid|kedaluwarsa/i.test(error) && <> <Link to="/lupa-sandi" className="font-bold underline">Minta tautan baru</Link></>}
            </div>
          )}
          <label className="block">
            <span className="mb-1.5 block text-sm font-semibold text-slate-700">Kata sandi baru</span>
            <span className="relative block">
              <Lock size={18} className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-slate-400" />
              <input type={lihat ? 'text' : 'password'} autoComplete="new-password" value={password} onChange={(e) => setPassword(e.target.value)} placeholder="Minimal 8 karakter" className={isian} />
              <button type="button" aria-label={lihat ? 'Sembunyikan sandi' : 'Lihat sandi'} onClick={() => setLihat(!lihat)} className="absolute right-1 top-1/2 flex h-11 w-11 -translate-y-1/2 items-center justify-center text-slate-400">
                {lihat ? <EyeOff size={20} /> : <Eye size={20} />}
              </button>
            </span>
          </label>
          <label className="block">
            <span className="mb-1.5 block text-sm font-semibold text-slate-700">Ulangi kata sandi</span>
            <span className="relative block">
              <Lock size={18} className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-slate-400" />
              <input type={lihat ? 'text' : 'password'} autoComplete="new-password" value={ulang} onChange={(e) => setUlang(e.target.value)} placeholder="Ketik ulang kata sandi" className={isian} />
            </span>
          </label>
        </div>
        <div className={kakiBawah}>
          <button disabled={loading} className={`${tombolBawah} gap-2 disabled:opacity-70`}>
            {loading ? 'Menyimpan...' : <>Simpan kata sandi <ArrowRight size={18} /></>}
          </button>
        </div>
      </form>
    </Rangka>
  );
}
