import { Link, useNavigate } from 'react-router-dom';
import { ChevronRight, KeyRound, LogOut, Smartphone, BadgeCheck } from 'lucide-react';
import { api } from '../lib/api';
import KartuPasang from './KartuPasang';
import { ambilUser } from './pengguna';

const baris = 'flex min-h-14 w-full items-center gap-3 px-4 text-left text-sm font-semibold text-slate-700';

export default function Akun() {
  const nav = useNavigate();
  const user = ambilUser();
  const ti = user.tenant_info;
  const rt = ti?.rt_number ? `RT ${ti.rt_number}${ti.rw_number ? ` / RW ${ti.rw_number}` : ''}` : '';

  const keluar = async () => {
    if (!window.confirm('Keluar dari akun ini?')) return;
    try { await api.post('/logout'); } catch { /* tetap keluar */ }
    localStorage.removeItem('token');
    localStorage.removeItem('user');
    nav('/login', { replace: true });
  };

  return (
    <div className="space-y-4 pb-6">
      <div className="flex items-center gap-4 rounded-2xl border border-slate-200 bg-white p-4">
        <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-full bg-teal-100 text-base font-bold text-teal-800">{user.name?.charAt(0) || 'U'}</div>
        <div className="min-w-0">
          <p className="truncate text-base font-bold">{user.name || 'Pengguna'}</p>
          <p className="truncate text-sm text-slate-500">{user.email}</p>
          {rt && <p className="mt-0.5 text-xs font-semibold text-teal-700">{rt}</p>}
        </div>
      </div>

      <details className="group rounded-2xl border border-slate-200 bg-white has-[>summary:only-child]:hidden">
        <summary className={`${baris} cursor-pointer list-none [&::-webkit-details-marker]:hidden`}><Smartphone size={20} className="text-slate-400" /><span className="flex-1">Pasang di layar utama</span><ChevronRight size={18} className="text-slate-300 group-open:rotate-90" /></summary>
        <KartuPasang />
      </details>

      <div className="divide-y divide-slate-100 overflow-hidden rounded-2xl border border-slate-200 bg-white">
        <Link to="/profil/ubah" className={baris}><KeyRound size={20} className="text-slate-400" /><span className="flex-1">Ubah profil dan password</span><ChevronRight size={18} className="text-slate-300" /></Link>
        <Link to="/langganan" className={baris}><BadgeCheck size={20} className="text-slate-400" /><span className="flex-1">Langganan saya</span><ChevronRight size={18} className="text-slate-300" /></Link>
      </div>

      <button onClick={keluar} className="flex min-h-14 w-full items-center justify-center gap-2 rounded-2xl border border-red-200 bg-white text-sm font-bold text-red-600"><LogOut size={20} /> Keluar</button>
    </div>
  );
}
