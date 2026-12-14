import { Link } from 'react-router-dom';
import { ChevronLeft } from 'lucide-react';
import BannerStatus from './BannerStatus';

const display = { fontFamily: "'Bricolage Grotesque', 'Plus Jakarta Sans', sans-serif" };
const tombol = 'flex h-11 w-11 items-center justify-center rounded-full text-white active:bg-white/10';

// Kerangka layar penuh: latar hijau tua, judul di atas, lembar putih di bawah.
export default function Rangka({ judul, sub, ke = '/', balik, atas, children }: {
  judul: string; sub?: string; ke?: string; balik?: () => void; atas?: React.ReactNode; children: React.ReactNode;
}) {
  return (
    <div className="fixed inset-x-0 top-[var(--vvt,0px)] h-[var(--vvh,100dvh)] flex flex-col overflow-hidden bg-[#06302f] text-white [&_input]:text-base [&_select]:text-base [&_textarea]:text-base">
      <div className="pointer-events-none absolute inset-0 opacity-[0.06]" style={{ backgroundImage: 'linear-gradient(#fff 1px, transparent 1px), linear-gradient(90deg, #fff 1px, transparent 1px)', backgroundSize: '40px 40px' }} />
      <div className="pointer-events-none absolute -right-20 -top-20 h-64 w-64 rounded-full bg-amber-400/20 blur-[80px]" />
      <div className="relative"><BannerStatus /></div>
      <header className="relative shrink-0 pt-[env(safe-area-inset-top)]">
        <div className="flex h-14 items-center justify-between px-2">
          {balik
            ? <button aria-label="Kembali" onClick={balik} className={tombol}><ChevronLeft size={24} /></button>
            : <Link aria-label="Kembali" to={ke} className={tombol}><ChevronLeft size={24} /></Link>}
          <img src="/brand/logo.png" alt="Wargaku" className="mr-3 h-8 w-auto brightness-0 invert" />
        </div>
      </header>
      <div className="relative shrink-0 px-6 pb-5 pt-1">
        <h1 className="text-2xl font-extrabold leading-tight" style={display}>{judul}</h1>
        {sub && <p className="mt-1 text-sm text-teal-100/80">{sub}</p>}
        {atas}
      </div>
      <div className="relative flex min-h-0 flex-1 flex-col rounded-t-3xl bg-white text-slate-800">{children}</div>
    </div>
  );
}
