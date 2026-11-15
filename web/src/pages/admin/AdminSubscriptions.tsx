import { useEffect, useState } from 'react';
import { api } from '../../lib/api';
import Pagination, { type PageMeta } from '../../components/Pagination';
import { BadgeCheck, CalendarPlus } from 'lucide-react';

const stateMap: Record<string, { label: string; cls: string }> = {
  active: { label: 'Aktif', cls: 'bg-emerald-100 text-emerald-700' },
  expiring: { label: 'Segera habis', cls: 'bg-amber-100 text-amber-700' },
  expired: { label: 'Kedaluwarsa', cls: 'bg-red-100 text-red-700' },
  unlimited: { label: 'Tanpa batas', cls: 'bg-slate-200 text-slate-600' },
};

const filters = [
  { key: 'all', label: 'Semua' },
  { key: 'active', label: 'Aktif' },
  { key: 'expiring', label: 'Segera habis' },
  { key: 'expired', label: 'Kedaluwarsa' },
];

const fmt = (d?: string | null) =>
  d ? new Date(d).toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric' }) : '-';

export default function AdminSubscriptions() {
  const [items, setItems] = useState<any[]>([]);
  const [filter, setFilter] = useState('all');
  const [page, setPage] = useState(1);
  const [meta, setMeta] = useState<PageMeta | null>(null);
  const [counts, setCounts] = useState<Record<string, number>>({});

  const load = () =>
    api
      .get('/admin/subscriptions', { params: { page, ...(filter !== 'all' ? { state: filter } : {}) } })
      .then((res) => {
        const list = res.data.data || [];
        if (list.length === 0 && page > 1) {
          setPage(page - 1);
          return;
        }
        setItems(list);
        setMeta(res.data.meta);
        setCounts(res.data.counts || {});
      })
      .catch(() => setItems([]));

  useEffect(() => {
    load();
  }, [filter, page]);

  const extend = async (it: any) => {
    if (!confirm(`Perpanjang langganan ${it.tenant} satu periode?`)) return;
    try {
      await api.post(`/admin/subscriptions/${it.id}/extend`);
      load();
    } catch (e: any) {
      alert(e.response?.data?.message || 'Gagal memperpanjang');
    }
  };

  const viewProof = async (it: any) => {
    try {
      const res = await api.get(`/admin/subscriptions/${it.id}/proof`, { responseType: 'blob' });
      window.open(URL.createObjectURL(res.data), '_blank');
    } catch (e) {
      alert('Bukti tidak bisa dibuka');
    }
  };

  const rejectPay = async (it: any) => {
    const note = prompt('Alasan bukti transfer ditolak?') || '';
    if (!note.trim()) return;
    try {
      await api.post(`/admin/subscriptions/${it.id}/reject-payment`, { note });
      load();
    } catch (e: any) {
      alert(e.response?.data?.message || 'Gagal menolak bukti');
    }
  };

  const soon = (counts.expiring || 0) + (counts.expired || 0);
  const visible = items;

  return (
    <div className="space-y-6 pb-10">
      <div>
        <h1 className="text-2xl font-bold text-slate-800 dark:text-white flex items-center">
          Langganan Aktif <BadgeCheck className="ml-2 text-teal-500" size={20} />
        </h1>
        <p className="text-slate-500 dark:text-slate-400 mt-1 text-sm">
          {counts.all ?? 0} RT berlangganan, {soon} perlu perhatian (segera habis atau kedaluwarsa).
        </p>
      </div>

      <div className="flex gap-2 flex-wrap">
        {filters.map((f) => (
          <button key={f.key} onClick={() => { setFilter(f.key); setPage(1); }}
            className={`px-4 py-1.5 rounded-full text-sm font-semibold ${filter === f.key ? 'bg-teal-700 text-white' : 'bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'}`}>
            {f.label}
          </button>
        ))}
      </div>

      <div className="bg-white dark:bg-slate-900 rounded-xl shadow-sm border border-slate-200 dark:border-slate-800 overflow-x-auto">
        <table className="w-full text-left border-collapse">
          <thead>
            <tr className="bg-slate-50 dark:bg-slate-800/50 border-b border-slate-200 dark:border-slate-800 text-slate-500 text-xs uppercase tracking-wider">
              <th className="px-6 py-4 font-semibold">Organisasi</th>
              <th className="px-6 py-4 font-semibold">Pengurus</th>
              <th className="px-6 py-4 font-semibold">Paket</th>
              <th className="px-6 py-4 font-semibold">Mulai</th>
              <th className="px-6 py-4 font-semibold">Berakhir</th>
              <th className="px-6 py-4 font-semibold">Status</th>
              <th className="px-6 py-4 font-semibold text-right">Aksi</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
            {visible.length === 0 && (
              <tr><td colSpan={7} className="px-6 py-12 text-center text-slate-400">Tidak ada data.</td></tr>
            )}
            {visible.map((i) => (
              <tr key={i.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/50">
                <td className="px-6 py-4">
                  <p className="font-semibold text-slate-800 dark:text-white text-sm">{i.tenant}</p>
                  {i.rt_number && <p className="text-xs text-slate-400">RT {i.rt_number} / RW {i.rw_number}</p>}
                </td>
                <td className="px-6 py-4 text-sm text-slate-600 dark:text-slate-300">
                  {i.contact_name}
                  <p className="text-xs text-slate-400">{i.email}</p>
                  {i.phone && <p className="text-xs text-slate-400">{i.phone}</p>}
                </td>
                <td className="px-6 py-4 text-sm text-slate-600 dark:text-slate-300">{i.plan}</td>
                <td className="px-6 py-4 text-sm text-slate-500">{fmt(i.starts_at)}</td>
                <td className="px-6 py-4 text-sm text-slate-500">
                  {fmt(i.ends_at)}
                  {i.days_left !== null && (
                    <p className="text-xs text-slate-400">{i.days_left >= 0 ? `${i.days_left} hari lagi` : `lewat ${-i.days_left} hari`}</p>
                  )}
                </td>
                <td className="px-6 py-4">
                  <span className={`text-xs font-bold px-2.5 py-1 rounded-full ${stateMap[i.state]?.cls}`}>{stateMap[i.state]?.label}</span>
                  {i.waiting_payment && <span className="ml-1.5 text-xs font-bold px-2.5 py-1 rounded-full bg-sky-100 text-sky-700">Bukti transfer masuk</span>}
                </td>
                <td className="px-6 py-4 text-right">
                  <div className="flex flex-col items-end gap-1">
                    {i.waiting_payment && (
                      <div className="flex gap-3 text-sm font-medium">
                        <button onClick={() => viewProof(i)} className="text-slate-600 hover:underline">Lihat bukti</button>
                        <button onClick={() => rejectPay(i)} className="text-red-600 hover:underline">Tolak</button>
                      </div>
                    )}
                    {i.state !== 'unlimited' && (
                      <button onClick={() => extend(i)} className="inline-flex items-center text-teal-600 hover:text-teal-800 text-sm font-medium hover:underline">
                        <CalendarPlus size={14} className="mr-1" />{i.waiting_payment ? 'Konfirmasi lunas' : 'Perpanjang'}
                      </button>
                    )}
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        <div className="px-4 pb-4"><Pagination meta={meta} onChange={setPage} /></div>
      </div>
    </div>
  );
}
