import { useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, CheckCircle2, Mail } from 'lucide-react';
import { kirimTautanSandi } from '../lib/lupaSandi';
import Rangka from './Rangka';

const isian = 'h-12 w-full rounded-xl border border-slate-300 bg-white pl-11 pr-4 text-slate-800 outline-none focus:border-teal-600 focus:ring-2 focus:ring-teal-500';

export default function LupaSandi() {
  const [email, setEmail] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [terkirim, setTerkirim] = useState(false);

  const kirim = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    const m = await kirimTautanSandi(email.trim());
    setLoading(false);
    if (m) setError(m);
    else setTerkirim(true);
  };

  return (
    <Rangka judul="Lupa kata sandi" sub="Kami kirim tautan untuk membuat sandi baru.">
      {terkirim ? (
        <div className="flex min-h-0 flex-1 flex-col">
          <div className="flex-1 overflow-y-auto px-6 pt-10 text-center">
            <span className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-emerald-100 text-emerald-700"><CheckCircle2 size={32} /></span>
            <h2 className="mt-5 text-xl font-extrabold text-slate-900">Periksa email Anda</h2>
            <p className="mt-2 text-sm leading-6 text-slate-500">Jika <b>{email}</b> terdaftar, tautan untuk membuat sandi baru sudah dikirim. Tautan berlaku 60 menit. Cek juga folder spam.</p>
          </div>
          <div className="shrink-0 space-y-3 px-6 pb-[calc(env(safe-area-inset-bottom)+1rem)] pt-3">
            <Link to="/login" className="flex min-h-14 w-full items-center justify-center rounded-2xl bg-amber-400 text-base font-bold text-teal-950 active:bg-amber-300">Kembali ke halaman masuk</Link>
            <button type="button" onClick={() => setTerkirim(false)} className="flex min-h-11 w-full items-center justify-center text-sm font-bold text-teal-700">Kirim ulang</button>
          </div>
        </div>
      ) : (
        <form onSubmit={kirim} className="flex min-h-0 flex-1 flex-col">
          <div className="flex-1 space-y-4 overflow-y-auto px-6 pt-7">
            {error && <div className="rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-600"><b>Gagal:</b> {error}</div>}
            <label className="block">
              <span className="mb-1.5 block text-sm font-semibold text-slate-700">Alamat email</span>
              <span className="relative block">
                <Mail size={18} className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-slate-400" />
                <input required type="email" inputMode="email" autoCapitalize="none" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="nama@email.com" className={isian} />
              </span>
            </label>
          </div>
          <div className="shrink-0 space-y-3 px-6 pb-[calc(env(safe-area-inset-bottom)+1rem)] pt-3">
            <button disabled={loading} className="flex min-h-14 w-full items-center justify-center gap-2 rounded-2xl bg-amber-400 text-base font-bold text-teal-950 active:bg-amber-300 disabled:opacity-70">
              {loading ? 'Mengirim...' : <>Kirim tautan <ArrowRight size={18} /></>}
            </button>
            <p className="rounded-xl bg-slate-50 p-3 text-center text-sm leading-5 text-slate-500">Lupa email akun Anda juga? <b>Hubungi admin Wargaku</b>, kami bantu cek email yang terdaftar.</p>
            <p className="text-center text-sm text-slate-500">Ingat sandi Anda? <Link to="/login" className="font-bold text-teal-700">Masuk</Link></p>
          </div>
        </form>
      )}
    </Rangka>
  );
}
