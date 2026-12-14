import { useEffect, useRef, useState } from 'react';
import type { PointerEvent as Sentuh } from 'react';
import { createRoot } from 'react-dom/client';
import { Headphones } from 'lucide-react';
import { api } from './lib/api';

const PESAN = 'Halo Admin Wargaku, saya butuh bantuan.';

type Titik = { x: number; y: number };
const KUNCI = 'wa-posisi';

// jaga tombol tetap di dalam layar
function batasi(p: Titik): Titik {
  const maks = 72;
  return {
    x: Math.min(Math.max(4, p.x), Math.max(4, window.innerWidth - maks)),
    y: Math.min(Math.max(4, p.y), Math.max(4, window.innerHeight - maks)),
  };
}

function posisiTersimpan(): Titik | null {
  try {
    const p = JSON.parse(localStorage.getItem(KUNCI) || 'null');
    return typeof p?.x === 'number' && typeof p?.y === 'number' ? p : null;
  } catch { return null; }
}

function TombolWA() {
  const [no, setNo] = useState('');
  const [, setTik] = useState('');
  const [titik, setTitik] = useState<Titik | null>(posisiTersimpan);
  const awal = useRef<{ px: number; py: number; x: number; y: number } | null>(null);
  const digeser = useRef(false);

  const mulai = (e: Sentuh<HTMLAnchorElement>) => {
    if (e.button !== 0) return;
    const r = e.currentTarget.getBoundingClientRect();
    awal.current = { px: e.clientX, py: e.clientY, x: r.left, y: r.top };
    digeser.current = false;
    e.currentTarget.setPointerCapture(e.pointerId);
  };
  const gerak = (e: Sentuh<HTMLAnchorElement>) => {
    const a = awal.current;
    if (!a) return;
    const dx = e.clientX - a.px, dy = e.clientY - a.py;
    if (!digeser.current && Math.hypot(dx, dy) < 8) return;
    digeser.current = true;
    setTitik(batasi({ x: a.x + dx, y: a.y + dy }));
  };
  const lepas = (e: Sentuh<HTMLAnchorElement>) => {
    if (awal.current && digeser.current) {
      const a = awal.current;
      try { localStorage.setItem(KUNCI, JSON.stringify(batasi({ x: a.x + e.clientX - a.px, y: a.y + e.clientY - a.py }))); } catch { /* abaikan */ }
    }
    awal.current = null;
  };

  useEffect(() => {
    const muat = () => { api.get('/support-contact').then((r) => setNo(r.data?.whatsapp || '')).catch(() => {}); };
    muat();
    window.addEventListener('wa-admin', muat);
    // ikuti perpindahan halaman
    const t = window.setInterval(() => setTik(location.pathname + warnaTema()), 500);
    return () => { window.removeEventListener('wa-admin', muat); window.clearInterval(t); };
  }, []);

  if (!no || location.pathname.startsWith('/admin')) return null;
  // Di layar depan tamu diletakkan lebih rendah agar tidak menutupi tombol Masuk
  const tamu = location.pathname === '/' && warnaTema() === '#06302f';
  const posisi = tamu ? 'bottom-[calc(env(safe-area-inset-bottom)+1.25rem)] right-2' : 'bottom-[calc(env(safe-area-inset-bottom)+5.5rem)] right-3';

  return (
    <a href={`https://wa.me/${no}?text=${encodeURIComponent(PESAN)}`} target="_blank" rel="noreferrer"
      aria-label="Chat WhatsApp Admin" title="Chat WhatsApp Admin (bisa digeser)"
      draggable={false} onPointerDown={mulai} onPointerMove={gerak} onPointerUp={lepas} onPointerCancel={() => { awal.current = null; }}
      onClick={(e) => { if (digeser.current) { e.preventDefault(); digeser.current = false; } }}
      style={titik ? { left: batasi(titik).x, top: batasi(titik).y, right: 'auto', bottom: 'auto', touchAction: 'none' } : { touchAction: 'none' }}
      className={`fixed z-40 select-none flex h-14 w-14 items-center justify-center rounded-full border-[3px] border-white bg-gradient-to-br from-amber-400 to-orange-600 text-white shadow-xl shadow-orange-600/30 ring-2 ring-orange-300/60 transition-transform active:scale-95 lg:bottom-6 lg:right-6 lg:h-16 lg:w-16 lg:hover:scale-105 print:hidden ${posisi}`}>
      <Headphones size={26} />
      <span className="absolute right-0 top-0 h-3.5 w-3.5 rounded-full border-2 border-white bg-green-500" />
    </a>
  );
}

function warnaTema() {
  return document.querySelector('meta[name="theme-color"]')?.getAttribute('content') || '';
}

const wadah = document.createElement('div');
document.body.appendChild(wadah);
createRoot(wadah).render(<TombolWA />);
