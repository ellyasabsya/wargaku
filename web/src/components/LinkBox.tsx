import { Copy, MessageCircle, RefreshCw } from 'lucide-react';
import { toast } from '../lib/toast';

const btn = 'inline-flex items-center gap-2 max-md:min-h-12 max-md:justify-center max-md:rounded-xl rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200';

export function LocalNote() {
  if (window.location.hostname !== 'localhost') return null;
  return <p className="rounded-lg bg-amber-50 px-3 py-2 text-xs text-amber-800">Tautan ini baru bisa dibuka di komputer ini. Untuk dikirim ke HP, aplikasi perlu dionlinekan.</p>;
}

export default function LinkBox({ url, message, onRenew }: { url: string; message: string; onRenew: () => void }) {
  return (
    <div className="space-y-2">
      <input readOnly value={url} onFocus={(e) => e.target.select()} className="w-full rounded-lg border border-slate-300 bg-slate-50 px-3 py-2 font-mono text-xs max-md:min-h-12 max-md:rounded-xl text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200" />
      <div className="flex flex-wrap gap-2 max-md:grid max-md:grid-cols-2">
        <button className={btn} onClick={() => navigator.clipboard.writeText(url).then(() => toast.success('Tautan disalin.')).catch(() => toast.error('Blok tautannya lalu salin manual.'))}><Copy size={16} /> Salin</button>
        <a className={`${btn} max-md:order-first max-md:col-span-2 max-md:min-h-14 max-md:justify-center max-md:rounded-2xl max-md:border-teal-700 max-md:bg-teal-700 max-md:text-base max-md:text-white max-md:hover:bg-teal-800 max-md:dark:bg-teal-700`} target="_blank" rel="noreferrer" href={`https://wa.me/?text=${encodeURIComponent(message)}`}><MessageCircle size={16} /> Bagikan WhatsApp</a>
        <button className={btn} onClick={onRenew}><RefreshCw size={16} /> Buat tautan baru</button>
      </div>
    </div>
  );
}
