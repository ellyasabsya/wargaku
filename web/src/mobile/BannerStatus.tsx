import { useEffect, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { api } from '../lib/api';
import { adalahAdmin } from './pengguna';
import { EVENT_UPDATE, adaVersiBaru, pasangVersiBaru } from './pwa';

export default function BannerStatus() {
  const [online, setOnline] = useState(navigator.onLine);
  const [baru, setBaru] = useState(adaVersiBaru());
  const { pathname } = useLocation();
  const [habis, setHabis] = useState(false);
  const [must, setMust] = useState<boolean>(() => !!JSON.parse(localStorage.getItem('user') || '{}').must_change_password);

  // Status terbaru dari server setiap pindah halaman (sama seperti versi desktop)
  useEffect(() => {
    if (adalahAdmin() || !localStorage.getItem('token')) return;
    let alive = true;
    api.get('/subscription/current')
      .then((r) => { if (alive) setHabis(r.data?.state === 'expired'); })
      .catch(() => {});
    api.get('/profile')
      .then((r) => {
        if (!alive) return;
        const flag = !!r.data.must_change_password;
        const next = { ...JSON.parse(localStorage.getItem('user') || '{}'), must_change_password: flag };
        localStorage.setItem('user', JSON.stringify(next));
        setMust(flag);
      })
      .catch(() => {});
    return () => { alive = false; };
  }, [pathname]);

  useEffect(() => {
    const off = () => setMust(false);
    window.addEventListener('password-changed', off);
    return () => window.removeEventListener('password-changed', off);
  }, []);
  useEffect(() => {
    const on = () => setOnline(true), off = () => setOnline(false), upd = () => setBaru(true);
    window.addEventListener('online', on);
    window.addEventListener('offline', off);
    window.addEventListener(EVENT_UPDATE, upd);
    return () => {
      window.removeEventListener('online', on);
      window.removeEventListener('offline', off);
      window.removeEventListener(EVENT_UPDATE, upd);
    };
  }, []);
  return (
    <>
      {!online && <div className="bg-amber-100 px-4 py-2 text-sm font-semibold text-amber-900">Tidak ada koneksi internet. Data mungkin belum terbaru.</div>}
      {habis && !adalahAdmin() && !!localStorage.getItem('token') && (
        <Link to="/langganan" className="block bg-red-50 px-4 py-2.5 text-sm text-red-700">
          Langganan sudah berakhir. Data bisa dilihat dan diunduh, tetapi tidak bisa ditambah atau diubah sebelum diperpanjang. <b className="underline">Perpanjang</b>
        </Link>
      )}
      {must && !adalahAdmin() && (
        <div className="flex items-center gap-3 bg-amber-50 px-4 py-2.5 text-amber-900">
          <p className="flex-1 text-sm"><b>Password masih sementara.</b> Ganti demi keamanan.</p>
          {pathname !== '/profil/ubah' && (
            <Link to="/profil/ubah" className="flex min-h-11 shrink-0 items-center rounded-xl bg-amber-600 px-4 text-sm font-bold text-white active:bg-amber-700">Ganti password</Link>
          )}
        </div>
      )}
      {baru && <button onClick={() => pasangVersiBaru()} className="w-full bg-teal-700 px-4 py-2.5 text-sm font-semibold text-white">Versi baru tersedia. Ketuk untuk memperbarui.</button>}
    </>
  );
}
