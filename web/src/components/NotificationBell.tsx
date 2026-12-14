import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Bell, CheckCheck } from 'lucide-react';
import { api } from '../lib/api';

type Item = { id: string; title: string; body: string; to: string | null; kind: string; read: boolean; at: string };

const ago = (d: string) => {
  const s = Math.max(0, (Date.now() - new Date(d.replace(' ', 'T')).getTime()) / 1000);
  if (s < 60) return 'baru saja';
  if (s < 3600) return `${Math.floor(s / 60)} menit lalu`;
  if (s < 86400) return `${Math.floor(s / 3600)} jam lalu`;
  return `${Math.floor(s / 86400)} hari lalu`;
};

export default function NotificationBell() {
  const [open, setOpen] = useState(false);
  const [unread, setUnread] = useState(0);
  const [items, setItems] = useState<Item[]>([]);
  const ref = useRef<HTMLDivElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const navigate = useNavigate();

  const load = useCallback(async () => {
    try {
      const res = await api.get('/notifications');
      setUnread(res.data.unread);
      setItems(res.data.items);
      window.dispatchEvent(new CustomEvent('notif:update', { detail: res.data.unread_by_path || {} }));
    } catch {
      /* diam saja, dicoba lagi 30 detik berikutnya */
    }
  }, []);

  useEffect(() => {
    load();
    const t = setInterval(load, 30000);
    window.addEventListener('notif:refresh', load);
    return () => {
      clearInterval(t);
      window.removeEventListener('notif:refresh', load);
    };
  }, [load]);

  useEffect(() => {
    const close = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener('mousedown', close);
    return () => document.removeEventListener('mousedown', close);
  }, []);

  // Jaga panel tetap di dalam layar (HP sempit): geser kalau ada sisi yang keluar.
  useLayoutEffect(() => {
    if (!open) return;
    const fit = () => {
      const el = panelRef.current;
      if (!el) return;
      el.style.transform = '';
      const r = el.getBoundingClientRect();
      const vw = document.documentElement.clientWidth;
      const m = 12;
      let dx = 0;
      if (r.left < m) dx = m - r.left;
      else if (r.right > vw - m) dx = vw - m - r.right;
      if (dx) el.style.transform = `translateX(${dx}px)`;
    };
    fit();
    window.addEventListener('resize', fit);
    return () => window.removeEventListener('resize', fit);
  }, [open]);

  const openItem = async (n: Item) => {
    setOpen(false);
    if (!n.read) {
      try { await api.post(`/notifications/${n.id}/read`); } catch { /* abaikan */ }
      load();
    }
    if (n.to) navigate(n.to);
  };

  const readAll = async () => {
    try { await api.post('/notifications/read-all'); } catch { /* abaikan */ }
    load();
  };

  return (
    <div className="relative" ref={ref}>
      <button onClick={() => { setOpen(!open); if (!open) load(); }} className="relative p-2 text-slate-500 transition-colors hover:text-teal-600">
        <Bell size={20} />
        {unread > 0 && (
          <span className="absolute -right-0.5 -top-0.5 flex h-4 min-w-[1rem] items-center justify-center rounded-full bg-red-500 px-1 text-xs font-bold text-white">
            {unread > 99 ? '99+' : unread}
          </span>
        )}
      </button>

      {open && (
        <div ref={panelRef} className="absolute right-0 z-50 mt-2 w-80 max-w-[calc(100vw-1.5rem)] overflow-hidden rounded-xl border border-slate-200 bg-white shadow-lg dark:border-slate-700 dark:bg-slate-900">
          <div className="flex items-center justify-between border-b border-slate-100 px-4 py-3 dark:border-slate-800">
            <p className="text-sm font-bold text-slate-800 dark:text-white">Notifikasi</p>
            {unread > 0 && (
              <button onClick={readAll} className="inline-flex items-center text-xs font-semibold text-teal-700 hover:underline dark:text-teal-400">
                <CheckCheck size={14} className="mr-1" /> Tandai semua terbaca
              </button>
            )}
          </div>
          <div className="max-h-96 overflow-y-auto">
            {items.length === 0 ? (
              <p className="px-4 py-10 text-center text-sm text-slate-400">Belum ada notifikasi.</p>
            ) : (
              items.map((n) => (
                <button key={n.id} onClick={() => openItem(n)}
                  className={`flex w-full gap-3 border-b border-slate-50 px-4 py-3 text-left hover:bg-slate-50 dark:border-slate-800 dark:hover:bg-slate-800/60 ${n.read ? '' : 'bg-teal-50/50 dark:bg-teal-900/10'}`}>
                  <span className={`mt-1.5 h-2 w-2 shrink-0 rounded-full ${n.read ? 'bg-transparent' : 'bg-teal-600'}`} />
                  <span className="min-w-0">
                    <span className="block text-sm font-semibold text-slate-800 dark:text-white">{n.title}</span>
                    <span className="block text-xs text-slate-500">{n.body}</span>
                    <span className="mt-1 block text-xs text-slate-400">{ago(n.at)}</span>
                  </span>
                </button>
              ))
            )}
          </div>
        </div>
      )}
    </div>
  );
}
