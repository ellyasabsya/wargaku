import { useEffect, useRef, useState } from 'react';
import { Link, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { BadgeCheck, ChevronLeft, ClipboardCheck, LayoutDashboard, LogOut, Settings, Package, ArrowLeftRight } from 'lucide-react';
import NotificationBell from '../components/NotificationBell';
import BannerStatus from './BannerStatus';
import { api } from '../lib/api';

// Urutan tab: Dashboard di tengah dan menonjol.
const TAB = [
  { to: '/admin/pendaftaran', nama: 'Pendaftaran', judul: 'Pendaftaran RT', Ikon: ClipboardCheck, tengah: false },
  { to: '/admin/langganan', nama: 'Langganan', judul: 'Langganan Aktif', Ikon: BadgeCheck, tengah: false },
  { to: '/admin/dashboard', nama: 'Dashboard', judul: 'Wargaku', Ikon: LayoutDashboard, tengah: true },
  { to: '/admin/paket', nama: 'Paket', judul: 'Kelola Paket', Ikon: Package, tengah: false },
];
const BAYAR = '/admin/pembayaran';

function Lencana({ n }: { n: number }) {
  if (!(n > 0)) return null;
  return <span className="absolute -right-1.5 -top-1 flex h-4 min-w-[1rem] items-center justify-center rounded-full bg-red-500 px-1 text-[10px] font-bold text-white">{n > 99 ? '99+' : n}</span>;
}

// Kerangka admin untuk HP: kepala ringkas, isi halaman, navbar bawah dengan tombol tengah menonjol.
export default function AdminLayout() {
  const { pathname } = useLocation();
  const nav = useNavigate();
  const [badges, setBadges] = useState<Record<string, number>>({});
  const area = useRef<HTMLElement>(null);

  useEffect(() => {
    const on = (e: Event) => setBadges((e as CustomEvent).detail || {});
    window.addEventListener('notif:update', on);
    return () => window.removeEventListener('notif:update', on);
  }, []);
  useEffect(() => { area.current?.scrollTo(0, 0); }, [pathname]);

  const tandai = async (path: string) => {
    if (!badges[path]) return;
    try { await api.post('/notifications/read-path', { path }); } catch { /* abaikan */ }
    window.dispatchEvent(new Event('notif:refresh'));
  };
  const keluar = () => {
    localStorage.removeItem('token');
    localStorage.removeItem('user');
    nav('/');
  };

  const diTransaksi = pathname.startsWith('/admin/transaksi');
  const diPaket = pathname.startsWith('/admin/paket');
  const aktif = diTransaksi ? TAB.find((t) => t.to === '/admin/paket') : TAB.find((t) => pathname.startsWith(t.to));
  const diBayar = pathname.startsWith(BAYAR);
  const judul = aktif || diBayar ? 'Wargaku' : 'Admin';
  const judulHalaman = diBayar ? 'Pengaturan' : diTransaksi ? 'Transaksi' : aktif && aktif.to !== '/admin/dashboard' ? aktif.judul : '';
  const lainnyaOn = diBayar;

  return (
    <div className="fixed inset-x-0 top-[var(--vvt,0px)] h-[var(--vvh,100dvh)] flex flex-col bg-slate-50 text-slate-800 [&_input]:text-base [&_select]:text-base [&_textarea]:text-base">
      <header className="shrink-0 border-b border-slate-200 bg-white pt-[env(safe-area-inset-top)]">
        <div className="flex h-14 items-center gap-2 px-4">
          {aktif || diBayar ? (
            <img src="/brand/logo-icon.png" alt="" className="h-9 w-9 object-contain" />
          ) : (
            <Link aria-label="Kembali" to="/admin/dashboard" className="-ml-2 flex h-10 w-10 items-center justify-center text-slate-700"><ChevronLeft size={24} /></Link>
          )}
          <h1 className="min-w-0 flex-1 truncate text-xl font-extrabold tracking-tight" style={{ fontFamily: "'Bricolage Grotesque', 'Plus Jakarta Sans', sans-serif" }}>{judul}</h1>
          <span className="shrink-0 rounded-full bg-amber-100 px-3 py-1 text-xs font-bold text-amber-800">Admin</span>
          <NotificationBell />
          <button type="button" onClick={keluar} aria-label="Keluar akun" className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-red-600 active:bg-red-50"><LogOut size={20} /></button>
        </div>
      </header>

      <BannerStatus />

      <main ref={area} className="flex-1 overflow-y-auto overscroll-contain px-4 pb-8 pt-4 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
        {judulHalaman && (
          <h2 className="mb-4 px-1 text-2xl font-extrabold text-slate-900" style={{ fontFamily: "'Bricolage Grotesque', 'Plus Jakarta Sans', sans-serif" }}>{judulHalaman}</h2>
        )}
        {(diPaket || diTransaksi) && (
          <div className="mb-4 grid grid-cols-2 gap-1 rounded-xl bg-slate-200/70 p-1 text-sm font-bold">
            <Link to="/admin/paket" replace className={`flex min-h-10 items-center justify-center rounded-lg transition ${diPaket ? 'bg-white text-teal-700 shadow-sm' : 'text-slate-500'}`}>Paket</Link>
            <Link to="/admin/transaksi" replace className={`flex min-h-10 items-center justify-center gap-1.5 rounded-lg transition ${diTransaksi ? 'bg-white text-teal-700 shadow-sm' : 'text-slate-500'}`}><ArrowLeftRight size={16} />Transaksi</Link>
          </div>
        )}
        <Outlet />
      </main>

      <nav className="relative z-10 shrink-0 border-t border-slate-200 bg-white pb-[env(safe-area-inset-bottom)]">
        <div className="grid grid-cols-5">
          {TAB.map(({ to, nama, Ikon, tengah }) => {
            const on = aktif?.to === to;
            const n = badges[to] || 0;
            return (
              <Link key={to} to={to} onClick={() => tandai(to)} className="relative flex min-h-14 min-w-0 flex-col items-center justify-end gap-0.5 px-0.5 pb-1.5 text-[11px] font-semibold">
                {tengah ? (
                  <span className="relative -mt-7 flex h-14 w-14 items-center justify-center rounded-full bg-gradient-to-b from-teal-500 to-teal-800 text-white shadow-lg shadow-teal-700/40 ring-4 ring-white transition active:scale-95">
                    <Ikon size={26} strokeWidth={2.25} />
                    <Lencana n={n} />
                  </span>
                ) : (
                  <span className={`relative flex h-8 w-14 items-center justify-center rounded-full transition ${on ? 'bg-teal-100 text-teal-700' : 'text-slate-500'}`}>
                    <Ikon size={22} strokeWidth={on ? 2.5 : 2} />
                    <span className="absolute right-2 top-0"><Lencana n={n} /></span>
                  </span>
                )}
                <span className={`max-w-full truncate ${on ? 'text-teal-700' : 'text-slate-500'}`}>{nama === 'Pendaftaran' ? 'Daftar' : nama}</span>
              </Link>
            );
          })}
          <Link to={BAYAR} onClick={() => tandai(BAYAR)} className="relative flex min-h-14 min-w-0 flex-col items-center justify-end gap-0.5 px-0.5 pb-1.5 text-[11px] font-semibold">
            <span className={`relative flex h-8 w-14 items-center justify-center rounded-full transition ${lainnyaOn ? 'bg-teal-100 text-teal-700' : 'text-slate-500'}`}>
              <Settings size={22} strokeWidth={lainnyaOn ? 2.5 : 2} />
              <span className="absolute right-2 top-0"><Lencana n={badges[BAYAR] || 0} /></span>
            </span>
            <span className={`max-w-full truncate ${lainnyaOn ? 'text-teal-700' : 'text-slate-500'}`}>Setelan</span>
          </Link>
        </div>
      </nav>

    </div>
  );
}
