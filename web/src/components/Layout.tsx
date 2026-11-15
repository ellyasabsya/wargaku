import PasswordBanner from './PasswordBanner';
import NotificationBell from './NotificationBell';
import { useState, useEffect } from 'react';
import { Outlet, NavLink, useNavigate, useLocation } from 'react-router-dom';
import { LayoutDashboard, Users, FileText, LogOut, Search, Sun, Moon, Wallet, ChevronDown, User } from 'lucide-react';
import { api } from '../lib/api';
import { ClipboardCheck, Package, CreditCard, BadgeCheck } from 'lucide-react';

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
    if (!isAdmin && sub?.state === 'expired' && location.pathname !== '/langganan' && location.pathname !== '/profil') {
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
    const tenantOnly = ['/dashboard', '/warga', '/surat', '/keuangan', '/langganan'];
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
      { path: '/admin/pembayaran', name: 'Pengaturan Pembayaran', icon: CreditCard },
    ] : [
      { path: '/dashboard', name: 'Dashboard', icon: LayoutDashboard },
      { path: '/warga', name: 'Data Warga', icon: Users },
      { path: '/surat', name: 'Surat Menyurat', icon: FileText },
      { path: '/surat-online/pengajuan', name: 'Pengajuan Online', icon: FileText },
      { path: '/surat-online/kop', name: 'Kop & Penandatangan', icon: FileText },
      { path: '/keuangan', name: 'Iuran & Kas', icon: Wallet },
    ]),
    { path: '/profil', name: 'Profil Saya', icon: User },
    ...(!isAdmin ? [{ path: '/langganan', name: 'Langganan Saya', icon: BadgeCheck }] : []),
  ];

  const featureByPath: Record<string, string> = {
    '/surat-online/kop': 'surat_template',
    '/surat-online/pengajuan': 'surat_template',
    '/dashboard': 'dashboard',
    '/warga': 'warga',
    '/surat': 'surat',
    '/keuangan': 'keuangan',
  };
  const locked = !isAdmin && sub?.state === 'expired';
  const visibleMenu = menuItems.filter((item) => !locked || item.path === '/langganan' || item.path === '/profil').filter((item) => !(isAdmin && item.path === '/profil')).filter(
    (item) => isAdmin || !featureByPath[item.path] || !user.entitlements || user.entitlements[featureByPath[item.path]]
  );

  return (
    <div className="flex h-screen bg-slate-50 dark:bg-slate-950 font-sans transition-colors duration-300">
      
      <aside className="w-60 bg-white dark:bg-slate-900 border-r border-slate-200 dark:border-slate-800 flex flex-col z-20 transition-colors duration-300">
        
        <div className="h-16 flex items-center px-6">
          <div>
            <img src="/brand/logo.png" alt="Wargaku" className="h-10 w-auto dark:brightness-0 dark:invert" />
            {!isAdmin && <p className="text-[10px] text-slate-500 uppercase tracking-widest font-semibold">RT 03 / RW 05</p>}
          </div>
        </div>
        
        <nav className="flex-1 py-4 px-3 space-y-1 overflow-y-auto">
          
          {(() => {
            const adminGroups = [
              { label: 'Ringkasan', paths: ['/admin/dashboard'] },
              { label: 'Pelanggan', paths: ['/admin/pendaftaran', '/admin/langganan'] },
              { label: 'Produk & Pembayaran', paths: ['/admin/paket', '/admin/pembayaran'] },
            ];
            const known = adminGroups.flatMap((g) => g.paths);
            const grouped = isAdmin
              ? [
                  ...adminGroups.map((g) => ({ label: g.label, items: visibleMenu.filter((i) => g.paths.includes(i.path)) })),
                  { label: 'Lainnya', items: visibleMenu.filter((i) => !known.includes(i.path)) },
                ]
              : [{ label: 'Menu Utama', items: visibleMenu }];

            return grouped.filter((g) => g.items.length > 0).map((g, gi) => (
              <div key={g.label} className={gi > 0 ? 'pt-3' : ''}>
                <p className="px-3 text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-1.5 mt-2">{g.label}</p>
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
                          <span className="ml-auto flex h-5 min-w-[1.25rem] items-center justify-center rounded-full bg-red-500 px-1.5 text-[10px] font-bold text-white">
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
          <h2 className="text-lg font-bold text-slate-800 dark:text-white">Web Dashboard</h2>

          <div className="flex items-center space-x-4">
            <div className="hidden md:flex items-center bg-slate-100 dark:bg-slate-800 rounded-md px-3 py-1.5 w-64 border border-transparent focus-within:border-teal-500 transition-all">
              <Search size={16} className="text-slate-400 mr-2" />
              <input type="text" placeholder="Cari..." className="bg-transparent border-none outline-none text-sm w-full text-slate-700 dark:text-slate-200 placeholder-slate-500" />
            </div>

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
                <p className="text-[11px] text-slate-500 capitalize">{user.roles?.[0]?.name || 'Warga'}</p>
              </div>
              <ChevronDown size={14} className="text-slate-400" />
            </div>
          </div>
        </header>

        <div className="flex-1 overflow-auto p-6 bg-slate-50/50 dark:bg-slate-950/50">
          <div className="max-w-6xl mx-auto">
            {sub && (sub.state === 'expiring' || sub.state === 'expired') && (
              <div className={`mb-4 rounded-lg px-4 py-3 text-sm font-medium ${sub.state === 'expired' ? 'bg-red-50 text-red-700 border border-red-200' : 'bg-amber-50 text-amber-800 border border-amber-200'}`}>
                {sub.state === 'expired'
                  ? `Langganan paket ${sub.plan} sudah berakhir pada ${new Date(sub.ends_at).toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric' })}. Buka menu Langganan Saya untuk memperpanjang.`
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
