import { useEffect, useRef, useState } from 'react';
import { Link, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { ChevronLeft, CircleUserRound, Inbox, Home, Users, Wallet } from 'lucide-react';
import BannerStatus from './BannerStatus';
import NotificationBell from '../components/NotificationBell';
import { api } from '../lib/api';
import { ambilUser } from './pengguna';

const SURAT = [
  { to: '/surat-online/pengajuan', nama: 'Pengajuan' },
  { to: '/surat-online/template', nama: 'Template' },
  { to: '/surat-online/kop', nama: 'Kop' },
];

const TAB = [
  { to: '/dashboard', awal: ['/dashboard'], nama: 'Beranda', Ikon: Home, fitur: 'dashboard' },
  { to: '/warga', awal: ['/warga'], nama: 'Warga', Ikon: Users, fitur: 'warga' },
  { to: '/surat-online/pengajuan', awal: ['/surat-online'], nama: 'Surat', Ikon: Inbox, fitur: 'surat' },
  { to: '/keuangan', awal: ['/keuangan'], nama: 'Kas', Ikon: Wallet, fitur: 'keuangan' },
  { to: '/profil', awal: ['/profil', '/langganan'], nama: 'Akun', Ikon: CircleUserRound, fitur: '' },
];

function Lencana({ n }: { n: number }) {
  if (!(n > 0)) return null;
  return <span className="absolute -right-1.5 -top-1 flex h-4 min-w-[1rem] items-center justify-center rounded-full bg-red-500 px-1 text-[10px] font-bold text-white">{n > 99 ? '99+' : n}</span>;
}

export default function MobileLayout() {
  const { pathname } = useLocation();
  const nav = useNavigate();
  const [user, setUser] = useState<any>(ambilUser);
  useEffect(() => {
    api.get('/me').then((r) => { localStorage.setItem('user', JSON.stringify(r.data)); setUser(r.data); }).catch(() => {});
  }, []);
  const area = useRef<HTMLElement>(null);
  const [badges, setBadges] = useState<Record<string, number>>({});
  useEffect(() => {
    const on = (e: Event) => setBadges((e as CustomEvent).detail || {});
    window.addEventListener('notif:update', on);
    return () => window.removeEventListener('notif:update', on);
  }, []);
  const tandai = async (path: string) => {
    if (!badges[path]) return;
    try { await api.post('/notifications/read-path', { path }); } catch { /* abaikan */ }
    window.dispatchEvent(new Event('notif:refresh'));
  };
  useEffect(() => { area.current?.scrollTo(0, 0); }, [pathname]);

  const tabF = TAB.filter((t) => !t.fitur || !user.entitlements || user.entitlements[t.fitur]);
  const beranda = tabF.find((t) => t.to === '/dashboard');
  const lain = tabF.filter((t) => t.to !== '/dashboard');
  const tengahIdx = Math.floor(tabF.length / 2);
  const tab = beranda ? [...lain.slice(0, tengahIdx), beranda, ...lain.slice(tengahIdx)] : tabF;
  const aktif = TAB.find((t) => t.awal.some((a) => pathname.startsWith(a)));
  const diSurat = SURAT.some((s) => s.to === pathname);
  const akar = TAB.some((t) => pathname === t.to) || diSurat;
  const judulHalaman = akar && aktif && aktif.to !== '/dashboard' ? aktif.nama : '';
  const ti = user.tenant_info;
  const rt = ti?.rt_number ? `RT ${ti.rt_number}${ti.rw_number ? ` / RW ${ti.rw_number}` : ''}` : '';

  return (
    <div className="fixed inset-x-0 top-[var(--vvt,0px)] h-[var(--vvh,100dvh)] flex flex-col bg-slate-50 text-slate-800 [&_input]:text-base [&_select]:text-base [&_textarea]:text-base">
      <header className="shrink-0 border-b border-slate-200 bg-white pt-[env(safe-area-inset-top)]">
        <div className="flex h-14 items-center gap-2 px-4">
          {akar ? (
            <img src="/brand/logo-icon.png" alt="" className="h-9 w-9 object-contain" />
          ) : (
            <button aria-label="Kembali" onClick={() => nav(-1)} className="-ml-2 flex h-10 w-10 items-center justify-center text-slate-700"><ChevronLeft size={24} /></button>
          )}
          <h1 className="min-w-0 flex-1 truncate text-2xl font-extrabold tracking-tight" style={{ fontFamily: "'Bricolage Grotesque', 'Plus Jakarta Sans', sans-serif" }}>{akar ? 'Wargaku' : aktif?.nama || 'Wargaku'}</h1>
          {rt && <span className="shrink-0 rounded-full bg-teal-50 px-3 py-1 text-xs font-bold text-teal-800">{rt}</span>}
          <NotificationBell />
        </div>
      </header>

      <BannerStatus />

      <main ref={area} className="flex-1 overflow-y-auto overscroll-contain px-4 py-4 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
        {judulHalaman && (
          <h2 className="mb-4 px-1 text-2xl font-extrabold text-slate-900" style={{ fontFamily: "'Bricolage Grotesque', 'Plus Jakarta Sans', sans-serif" }}>{judulHalaman}</h2>
        )}
        {diSurat && (
          <div className="mb-4 grid grid-cols-3 gap-1 rounded-2xl bg-slate-200/70 p-1">
            {SURAT.map((s) => (
              <Link key={s.to} to={s.to} replace className={`flex min-h-11 items-center justify-center rounded-xl text-sm font-bold ${pathname === s.to ? 'bg-white text-teal-700 shadow-sm' : 'text-slate-500'}`}>{s.nama}</Link>
            ))}
          </div>
        )}
        <Outlet />
      </main>

      <nav className="relative z-10 shrink-0 border-t border-slate-200 bg-white pb-[env(safe-area-inset-bottom)]">
        <div className="grid" style={{ gridTemplateColumns: `repeat(${tab.length}, minmax(0, 1fr))` }}>
          {tab.map(({ to, nama, Ikon }) => {
            const on = aktif?.to === to;
            const tengah = to === '/dashboard' && tab.length >= 3;
            const n = badges[to] || 0;
            return (
              <Link key={to} to={to} onClick={() => tandai(to)} className="relative flex min-h-14 flex-col items-center justify-end gap-0.5 pb-1.5 text-xs font-semibold">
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
                <span className={on ? 'text-teal-700' : 'text-slate-500'}>{nama}</span>
              </Link>
            );
          })}
        </div>
      </nav>
    </div>
  );
}
