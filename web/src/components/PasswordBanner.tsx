import { useEffect, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { AlertTriangle } from 'lucide-react';
import { api } from '../lib/api';

export default function PasswordBanner() {
  const [must, setMust] = useState<boolean>(() => !!JSON.parse(localStorage.getItem('user') || '{}').must_change_password);
  const { pathname } = useLocation();

  // Ambil status terbaru dari server setiap pindah halaman
  useEffect(() => {
    let alive = true;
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

  // Hilang seketika setelah password berhasil diganti
  useEffect(() => {
    const off = () => setMust(false);
    window.addEventListener('password-changed', off);
    return () => window.removeEventListener('password-changed', off);
  }, []);

  if (!must) return null;

  return (
    <div className="mb-4 flex items-center gap-3 rounded-lg border border-amber-200 bg-amber-50 px-4 py-2 text-sm text-amber-900 dark:border-amber-800 dark:bg-amber-900/20 dark:text-amber-200">
      <AlertTriangle size={18} className="shrink-0" />
      <div className="flex-1">
        <p><b>Password Anda masih sementara.</b> Ganti demi keamanan akun.</p>
      </div>
      {pathname !== '/profil' && (
        <Link to="/profil" className="shrink-0 rounded-lg bg-amber-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-amber-700">
          Ganti sekarang
        </Link>
      )}
    </div>
  );
}
