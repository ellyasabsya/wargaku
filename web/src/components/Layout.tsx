import PasswordBanner from './PasswordBanner';
import NotificationBell from './NotificationBell';
import { useState, useEffect } from 'react';
import { Outlet, NavLink, useNavigate, useLocation } from 'react-router-dom';
import { LayoutDashboard, Users, LogOut, Sun, Moon, Wallet, ChevronDown } from 'lucide-react';
import { api } from '../lib/api';
import { ClipboardCheck, Package, CreditCard, BadgeCheck, Inbox, Stamp, FilePenLine, CircleUserRound } from 'lucide-react';

import { ArrowLeftRight } from 'lucide-react';

export default function Layout() {
  const [badges, setBadges] = useState<Record<string, number>>({});
  useEffect(() => {
    const on = (e: Event) => setBadges((e as CustomEvent).detail || {});
    window.addEventListener('notif:update', on);
    return () => window.removeEventListener('notif:update', on);
  }, []);
  const markPath = async (path: string) => {
    if (!badges[path]) return;
    try { await api.post('/notifications/read-path', { path }); } catch { /* abaikan */ }
    window.dispatchEvent(new Event('notif:refresh'));
  };

  const navigate = useNavigate();
  const [sub, setSub] = useState<any>(null);

  useEffect(() => {
    api.get('/subscription/current').then((res) => setSub(res.data)).catch(() => {});
  }, []);

  const location = useLocation();
  useEffect(() => {
    // halaman tidak lagi dikunci; server yang menolak perubahan data
    if (Boolean(0) && !isAdmin && sub?.state === 'expired' && location.pathname !== '/langganan' && location.pathname !== '/profil') {
      navigate('/langganan');
    }
  }, [sub, location.pathname]);
  const [user, setUser] = useState(() => JSON.parse(localStorage.getItem('user') || '{}'));

  useEffect(() => {
    api.get('/me').then((res) => {
      localStorage.setItem('user', JSON.stringify(res.data));
      setUser(res.data);
    }).catch(() => {});
  }, []);
  
  const [isDark, setIsDark] = useState(() => {
    return localStorage.getItem('theme') === 'dark' || 
      (!localStorage.getItem('theme') && window.matchMedia('(prefers-color-scheme: dark)').matches);
  });

  useEffect(() => {
    if (isDark) {
      document.documentElement.classList.add('dark');
      localStorage.setItem('theme', 'dark');
    } else {
      document.documentElement.classList.remove('dark');
      localStorage.setItem('theme', 'light');
    }
  }, [isDark]);

  const handleLogout = () => {
    localStorage.removeItem('token');
    localStorage.removeItem('user');
    navigate('/');
  };

  const isAdmin = user.roles?.some((r: any) => r.name === 'super_admin');

  useEffect(() => {
    const tenantOnly = ['/dashboard', '/warga', '/keuangan', '/langganan'];
    if (isAdmin && tenantOnly.includes(location.pathname)) {
      navigate('/admin/dashboard', { replace: true });
    }
  }, [isAdmin, location.pathname]);
  const menuItems = [
    ...(isAdmin ? [
      { path: '/admin/dashboard', name: 'Dashboard', icon: LayoutDashboard },
      { path: '/admin/pendaftaran', name: 'Pendaftaran RT', icon: ClipboardCheck },
      { path: '/admin/paket', name: 'Kelola Paket', icon: Package },
      { path: '/admin/langganan', name: 'Langganan Aktif', icon: BadgeCheck },
      { path: '/admin/transaksi', name: 'Transaksi', icon: ArrowLeftRight },
      { path: '/admin/pembayaran', name: 'Pengaturan', icon: CreditCard },
    ] : [
      { path: '/dashboard', name: 'Dashboard', icon: LayoutDashboard },
      { path: '/warga', name: 'Data Warga', icon: Users },
      { path: '/surat-online/pengajuan', name: 'Pengajuan Online', icon: Inbox },
      { path: '/surat-online/kop', name: 'Kop & Penandatangan', icon: Stamp },
      { path: '/surat-online/template', name: 'Template Surat', icon: FilePenLine },
      { path: '/keuangan', name: 'Iuran & Kas', icon: Wallet },
    ]),
    { path: '/profil', name: 'Profil Saya', icon: CircleUserRound },
    ...(!isAdmin ? [{ path: '/langganan', name: 'Langganan Saya', icon: BadgeCheck }] : []),
  ];

  const featureByPath: Record<string, string> = {
    '/surat-online/kop': 'surat_template',
    '/surat-online/template': 'surat_template',
    '/surat-online/pengajuan': 'surat_template',
    '/dashboard': 'dashboard',
    '/warga': 'warga',
    '/keuangan': 'keuangan',
  };
  const locked: boolean = false;
  const visibleMenu = menuItems.filter((item) => !locked || item.path === '/langganan' || item.path === '/profil').filter((item) => !(isAdmin && item.path === '/profil')).filter(
    (item) => isAdmin || !featureByPath[item.path] || !user.entitlements || user.entitlements[featureByPath[item.path]]
  );

  return (
    <div className="flex h-screen bg-slate-50 dark:bg-slate-950 font-sans transition-colors duration-300">
      
      <aside className="w-60 bg-white dark:bg-slate-900 border-r border-slate-200 dark:border-slate-800 flex flex-col z-20 transition-colors duration-300">
        
        <div className="border-b border-slate-100 px-5 pb-4 pt-5 dark:border-slate-800">
          <img src="/brand/logo.png" alt="Wargaku" className="h-12 w-auto dark:brightness-0 dark:invert" />
          {!isAdmin && user.tenant_info?.rt_number && (
            <span className="mt-3 inline-flex items-center gap-1.5 rounded-full bg-teal-50 px-3 py-1 text-xs font-bold text-teal-800 dark:bg-teal-900/30 dark:text-teal-300">
              <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M3 11l9-8 9 8" /><path d="M5 10v10h14V10" /></svg>
              RT {user.tenant_info.rt_number}{user.tenant_info.rw_number ? ` / RW ${user.tenant_info.rw_number}` : ''}
            </span>
          )}
        </div>

        <nav className="flex-1 py-4 px-3 space-y-1 overflow-y-auto">
          
          {(() => {
            const adminGroups = [
              { label: 'Ringkasan', paths: ['/admin/dashboard'] },
              { label: 'Pelanggan', paths: ['/admin/pendaftaran', '/admin/langganan'] },
              { label: 'Produk & Pembayaran', paths: ['/admin/paket', '/admin/transaksi', '/admin/pembayaran'] },
            ];
            const known = adminGroups.flatMap((g) => g.paths);
            const grouped = isAdmin
              ? [
                  ...adminGroups.map((g) => ({ label: g.label, items: visibleMenu.filter((i) => g.paths.includes(i.path)) })),
                  { label: 'Lainnya', items: visibleMenu.filter((i) => !known.includes(i.path)) },
                ]
              : (() => {
              const tenantGroups = [
                { label: 'Menu Utama', paths: ['/dashboard', '/warga'] },
                { label: 'Layanan Surat', paths: ['/surat-online/pengajuan', '/surat-online/template', '/surat-online/kop'] },
                { label: 'Keuangan', paths: ['/keuangan'] },
                { label: 'Akun', paths: ['/profil', '/langganan'] },
              ];
              const tenantKnown = tenantGroups.flatMap((g) => g.paths);
              return [
                ...tenantGroups.map((g) => ({
                  label: g.label,
                  items: g.paths.map((p) => visibleMenu.find((i) => i.path === p)).filter(Boolean) as typeof visibleMenu,
                })),
                { label: 'Lainnya', items: visibleMenu.filter((i) => !tenantKnown.includes(i.path)) },
              ];
            })();

            return grouped.filter((g) => g.items.length > 0).map((g, gi) => (
              <div key={g.label} className={gi > 0 ? 'pt-3' : ''}>
                <p className="px-3 text-xs font-bold text-slate-400 uppercase tracking-wider mb-1.5 mt-2">{g.label}</p>
                <div className="space-y-1">
                  {g.items.map((item) => {
                    const n = badges[item.path] || 0;
                    return (
                      <NavLink
                        key={item.path}
                        to={item.path}
                        onClick={() => markPath(item.path)}
                        className={({ isActive }) =>
                          `flex items-center space-x-3 px-3 py-2.5 rounded-lg transition-all duration-200 text-sm font-medium ${
                            isActive
                              ? 'bg-teal-700 text-white shadow-sm'
                              : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-slate-900 dark:hover:text-white'
                          }`
                        }
                      >
                        <item.icon size={18} />
                        <span className="flex-1">{item.name}</span>
                        {n > 0 && (
                          <span className="ml-auto flex h-5 min-w-[1.25rem] items-center justify-center rounded-full bg-red-500 px-1.5 text-xs font-bold text-white">
                            {n > 99 ? '99+' : n}
                          </span>
                        )}
                      </NavLink>
                    );
                  })}
                </div>
              </div>
            ));
          })()}
        </nav>

        <div className="p-3 border-t border-slate-200 dark:border-slate-800">
           <button onClick={handleLogout} className="flex items-center space-x-3 px-3 py-2.5 w-full rounded-lg text-sm font-medium text-red-600 hover:bg-red-50 dark:hover:bg-red-500/10 transition-all">
              <LogOut size={18} />
              <span>Keluar Akun</span>
           </button>
        </div>
      </aside>

      <main className="flex-1 flex flex-col h-screen overflow-hidden">

        <header className="h-16 bg-white dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between px-6 z-10 transition-colors duration-300">
          <h2 className="text-base font-bold text-slate-800 dark:text-white">{location.pathname.startsWith('/surat-online') ? 'Layanan Surat' : location.pathname.startsWith('/keuangan') ? 'Keuangan' : location.pathname.startsWith('/admin') ? 'Panel Admin' : ['/profil', '/langganan'].includes(location.pathname) ? 'Akun' : 'Menu Utama'}</h2>

          <div className="flex items-center space-x-4">
            <button onClick={() => setIsDark(!isDark)} className="p-2 text-slate-500 hover:text-teal-600 transition-colors">
              {isDark ? <Sun size={20} /> : <Moon size={20} />}
            </button>
            
            <NotificationBell />

            <div className="flex items-center space-x-2 border-l border-slate-200 dark:border-slate-700 pl-4 ml-2">
              <div className="w-8 h-8 rounded-full bg-teal-100 dark:bg-teal-900 flex items-center justify-center text-teal-700 dark:text-teal-300 font-bold text-sm">
                {user.name?.charAt(0) || 'U'}
              </div>
              <div className="hidden sm:block">
                <p className="text-sm font-semibold text-slate-800 dark:text-white leading-tight">{user.name || 'User'}</p>
                <p className="text-xs text-slate-500 capitalize">{user.roles?.[0]?.name || 'Warga'}</p>
              </div>
              <ChevronDown size={14} className="text-slate-400" />
            </div>
          </div>
        </header>

        <div className="flex-1 overflow-auto p-6 bg-slate-50/50 dark:bg-slate-950/50">
          <div className="max-w-6xl mx-auto">
            {sub && (sub.state === 'expiring' || sub.state === 'expired') && (
              <div className={`mb-4 rounded-lg px-4 py-3 text-sm font-medium ${sub.state === 'expired' ? 'Langganan sudah berakhir. Data bisa dilihat dan diunduh, tetapi tidak bisa ditambah atau diubah sebelum diperpanjang.' : 'bg-amber-50 text-amber-800 border border-amber-200'}`}>
                {sub.state === 'expired'
                  ? 'Langganan sudah berakhir. Data bisa dilihat dan diunduh, tetapi tidak bisa ditambah atau diubah sebelum diperpanjang.'
                  : `Langganan paket ${sub.plan} berakhir ${sub.days_left === 0 ? 'hari ini' : `dalam ${sub.days_left} hari`} (${new Date(sub.ends_at).toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric' })}). Buka menu Langganan Saya untuk memperpanjang.`}
              </div>
            )}
            <PasswordBanner />
          <Outlet />
          </div>
        </div>
      </main>
    </div>
  );
}
