import { useEffect, useState } from 'react';
import { Download, Share, X } from 'lucide-react';
import { EVENT_BISA_PASANG, bisaPasangLangsung, iniIOS, pasangAplikasi, sudahTerpasang } from './pwa';

export default function KartuPasang({ bisaDitutup = false }: { bisaDitutup?: boolean }) {
  const [, segarkan] = useState(0);
  const [tutup, setTutup] = useState(() => bisaDitutup && localStorage.getItem('pasang-ditutup') === '1');
  useEffect(() => {
    const f = () => segarkan((n) => n + 1);
    window.addEventListener(EVENT_BISA_PASANG, f);
    window.addEventListener('appinstalled', f);
    return () => {
      window.removeEventListener(EVENT_BISA_PASANG, f);
      window.removeEventListener('appinstalled', f);
    };
  }, []);
  if (sudahTerpasang() || tutup) return null;

  return (
    <div className="relative rounded-2xl border border-teal-200 bg-teal-50 p-3.5">
      {bisaDitutup && (
        <button aria-label="Tutup" onClick={() => { localStorage.setItem('pasang-ditutup', '1'); setTutup(true); }} className="absolute right-2 top-2 p-2 text-teal-700"><X size={18} /></button>
      )}
      <p className="pr-8 font-bold text-teal-900">Pasang Wargaku di layar utama</p>
      <p className="mt-1 text-sm text-teal-800">Buka lebih cepat seperti aplikasi biasa.</p>
      {bisaPasangLangsung() ? (
        <button onClick={async () => { await pasangAplikasi(); segarkan((n) => n + 1); }} className="mt-3 flex w-full items-center justify-center gap-2 rounded-xl bg-teal-700 py-3 text-sm font-bold text-white"><Download size={18} /> Pasang aplikasi</button>
      ) : iniIOS() ? (
        <p className="mt-3 flex items-start gap-2 text-sm text-teal-900"><Share size={18} className="mt-0.5 shrink-0" /><span>Ketuk tombol <b>Bagikan</b> (kotak dengan panah ke atas) di Safari, lalu pilih <b>Tambah ke Layar Utama</b>.</span></p>
      ) : (
        <p className="mt-3 text-sm text-teal-900">Buka menu browser (titik tiga), lalu pilih <b>Instal aplikasi</b> atau <b>Tambahkan ke layar utama</b>.</p>
      )}
    </div>
  );
}
