import { useEffect, useState } from 'react';
import { Ban } from 'lucide-react';
import { api } from '../lib/api';
import { toast } from '../lib/toast';
import LinkBox, { LocalNote } from './LinkBox';

const inp = 'min-w-0 flex-1 max-md:flex-none rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-white';

export default function LinkPenarik() {
  const [list, setList] = useState<any[]>([]);
  const [name, setName] = useState('');
  const load = () => api.get('/cash/links').then((r) => setList(r.data)).catch(() => {});
  useEffect(() => { load(); }, []);
  const run = async (job: () => Promise<unknown>) => {
    try { await job(); } catch { toast.error('Gagal. Coba lagi.'); }
    await load();
  };

  return (
    <div className="space-y-4">
      <p className="text-sm text-slate-500">Buat satu tautan untuk tiap petugas. Petugas membukanya di HP tanpa perlu login, lalu mencatat iuran tunai.</p>
      <LocalNote />
      {list.map((l) => {
        const url = `${window.location.origin}/tarik/${l.token}`;
        return (
          <div key={l.id} className="space-y-2 rounded-lg border border-slate-200 p-3 dark:border-slate-700">
            <div className="flex items-center justify-between">
              <p className="font-semibold">{l.name}</p>
              <button className="inline-flex items-center gap-1 text-sm text-red-600" onClick={() => confirm(`Cabut tautan ${l.name}?`) && run(() => api.delete(`/cash/links/${l.id}`))}><Ban size={14} /> Cabut</button>
            </div>
            <LinkBox url={url} message={`Halo ${l.name}, ini tautan untuk menerima iuran warga. Jangan diteruskan ke orang lain: ${url}`}
              onRenew={() => confirm(`Buat tautan baru untuk ${l.name}? Tautan lama tidak berlaku lagi.`) && run(async () => { await api.post('/cash/links', { name: l.name }); await api.delete(`/cash/links/${l.id}`); })} />
          </div>
        );
      })}
      <form className="flex gap-2 max-md:flex-col border-t border-slate-100 pt-4 dark:border-slate-800" onSubmit={(e) => { e.preventDefault(); run(async () => { await api.post('/cash/links', { name }); setName(''); }); }}>
        <input required maxLength={80} className={inp} placeholder="Nama petugas iuran" value={name} onChange={(e) => setName(e.target.value)} />
        <button className="rounded-lg bg-teal-700 px-4 py-2 text-sm font-semibold text-white">Buat tautan</button>
      </form>
    </div>
  );
}
