import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../lib/api';
import { toast } from '../lib/toast';
import { Check, ChevronDown } from 'lucide-react';
import RekeningRT from '../components/RekeningRT';
import DaftarRumah from '../components/DaftarRumah';

const inp = 'rounded-lg border border-slate-300 bg-transparent px-3 py-3 text-base dark:border-slate-700';
const btn = 'min-h-12 rounded-xl bg-teal-700 px-4 text-base font-semibold text-white';

const Langkah = ({ n, t, d, ok, buka, onBuka, children }: { n: number; t: string; d: string; ok: boolean; buka: boolean; onBuka: () => void; children: any }) => (
  <section className="rounded-2xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900 dark:text-slate-200">
    <button type="button" onClick={onBuka} aria-expanded={buka} className="flex min-h-16 w-full items-center gap-3 px-4 py-3 text-left">
      <span className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-sm font-bold ${ok ? 'bg-teal-700 text-white' : 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300'}`}>{ok ? <Check size={16} /> : n}</span>
      <span className="min-w-0 flex-1"><b className="block text-base">{t}</b><span className="block text-xs text-slate-500">{d}</span></span>
      <ChevronDown size={20} className={`shrink-0 text-slate-400 transition ${buka ? 'rotate-180' : ''}`} />
    </button>
    <div className={buka ? 'space-y-4 border-t border-slate-100 p-4 dark:border-slate-800' : 'hidden'}>{children}</div>
  </section>
);

export default function PengaturanIuran() {
  const [data, setData] = useState<any>({ types: [], houses: [] });
  const [baru, setBaru] = useState({ name: '', amount: '' });
  const saved = useRef<Record<number, string>>({});
  const [buka, setBuka] = useState<number | null>(null);
  const rumahLengkap = (d: any) => d.houses.length > 0 && d.houses.every((h: any) => h.house_no);
  const lipat = (n: number) => ({ buka: buka === n, onBuka: () => setBuka(buka === n ? 0 : n) });
  const key = (t: any) => JSON.stringify([t.name, Number(t.amount), !!t.is_active]);
  const load = () => api.get('/cash/setup').then((r) => {
    saved.current = Object.fromEntries(r.data.types.map((t: any) => [t.id, key(t)]));
    setData(r.data);
    setBuka((v) => v ?? (!r.data.types.length ? 1 : !rumahLengkap(r.data) ? 2 : !r.data.bank ? 3 : 0));
  });
  useEffect(() => { load(); }, []);
  const run = async (job: () => Promise<unknown>) => {
    try { await job(); toast.success('Tersimpan.'); } catch (e: any) { toast.error(e.response?.data?.message || 'Gagal menyimpan.'); }
    await load();
  };
  const edit = (id: number, k: string, v: any) => setData({ ...data, types: data.types.map((t: any) => t.id === id ? { ...t, [k]: v } : t) });
  const save = (t: any) => {
    if (saved.current[t.id] === key(t) || !t.name || !(Number(t.amount) > 0)) return;
    run(() => api.put(`/cash/types/${t.id}`, { name: t.name, amount: Number(t.amount), is_active: !!t.is_active }));
  };
  const noteSave = (id: number, k: string, v: string, old: string) => v !== old && run(() => api.put(`/cash/houses/${id}/note`, { [k]: v }));

  return (
    <div className="space-y-4 pb-6">
      <p className="text-sm text-slate-500">Cukup diisi sekali. Ketuk langkah untuk membukanya.</p>

      <Langkah n={1} t="Jenis iuran" d={data.types.length ? `${data.types.length} jenis iuran` : 'Nama dan nominal per bulan'} ok={data.types.length > 0} {...lipat(1)}>
        <div className="space-y-3">
          {data.types.map((t: any) => (
            <div key={t.id} className="grid grid-cols-2 items-center gap-2 sm:grid-cols-[1fr_10rem_auto_auto]">
              <input className={`${inp} col-span-2 sm:col-span-1`} value={t.name} onChange={(e) => edit(t.id, 'name', e.target.value)} onBlur={() => save(t)} />
              <div className="flex items-center gap-2"><span className="text-sm text-slate-500">Rp</span><input className={`${inp} w-full`} type="number" inputMode="numeric" value={t.amount} onChange={(e) => edit(t.id, 'amount', e.target.value)} onBlur={() => save(t)} /></div>
              <label className="flex min-h-11 items-center gap-2 text-sm"><input type="checkbox" className="h-5 w-5 accent-teal-700" checked={!!t.is_active} onChange={(e) => { edit(t.id, 'is_active', e.target.checked); save({ ...t, is_active: e.target.checked }); }} /> Dipakai</label>
              <button className="min-h-11 justify-self-end px-2 text-sm font-semibold text-red-600 hover:underline" onClick={() => confirm(`Hapus ${t.name}?`) && run(() => api.delete(`/cash/types/${t.id}`))}>Hapus</button>
            </div>
          ))}
        </div>
        <form className={`grid grid-cols-2 gap-2 sm:grid-cols-[1fr_10rem_auto] ${data.types.length ? 'border-t border-slate-100 pt-4 dark:border-slate-800' : '!mt-0'}`} onSubmit={(e) => { e.preventDefault(); run(async () => { await api.post('/cash/types', { name: baru.name, amount: Number(baru.amount), is_active: true }); setBaru({ name: '', amount: '' }); }); }}>
          <input required className={`${inp} col-span-2 sm:col-span-1`} placeholder="Tambah iuran baru" value={baru.name} onChange={(e) => setBaru({ ...baru, name: e.target.value })} />
          <input required type="number" inputMode="numeric" min="1" className={inp} placeholder="Nominal" value={baru.amount} onChange={(e) => setBaru({ ...baru, amount: e.target.value })} />
          <button className={btn}>Tambah</button>
        </form>
      </Langkah>

      <Langkah n={2} t="Rumah warga" d={data.houses.length ? `${data.houses.filter((h: any) => h.house_no).length} dari ${data.houses.length} sudah bernomor` : 'Belum ada rumah'} ok={rumahLengkap(data)} {...lipat(2)}>
        {data.houses.length > 0 && <p className="text-xs text-slate-500">Ketuk nama iuran untuk menyalakan atau mematikannya.</p>}
        {data.houses.length === 0 ? <p className="text-sm">Belum ada rumah. <Link to="/warga" className="text-teal-700 underline">Tambahkan di Data Warga</Link>.</p> : (
          <DaftarRumah data={data} run={run} noteSave={noteSave} hp />
        )}
      </Langkah>

      <Langkah n={3} t="Rekening RT" d="Untuk warga yang membayar lewat transfer" ok={!!data.bank} {...lipat(3)}>
        <RekeningRT bare />
      </Langkah>
    </div>
  );
}
