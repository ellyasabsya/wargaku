import { useEffect, useState } from 'react';
import { CalendarPlus, ChevronRight, X } from 'lucide-react';
import { api } from '../lib/api';
import Pagination, { type PageMeta } from '../components/Pagination';

const display = { fontFamily: "'Bricolage Grotesque', 'Plus Jakarta Sans', sans-serif" };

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

const sisa = (i: any) =>
  i.days_left === null || i.days_left === undefined ? '' : i.days_left >= 0 ? `${i.days_left} hari lagi` : `lewat ${-i.days_left} hari`;

const badge = (i: any) =>
  i.waiting_payment
    ? { label: 'Bukti transfer masuk', cls: 'bg-sky-100 text-sky-700' }
    : stateMap[i.state] || { label: '-', cls: 'bg-slate-200 text-slate-600' };

// Layar Langganan Aktif untuk HP. Alamat API dan aturan sama dengan versi desktop.
export default function AdminLangganan() {
  const [items, setItems] = useState<any[]>([]);
  const [filter, setFilter] = useState('all');
  const [page, setPage] = useState(1);
  const [meta, setMeta] = useState<PageMeta | null>(null);
  const [counts, setCounts] = useState<Record<string, number>>({});
  const [muat, setMuat] = useState(true);
  const [selected, setSelected] = useState<any>(null);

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
    load().finally(() => setMuat(false));
  }, [filter, page]);

  const extend = async (it: any) => {
    if (!confirm(`Perpanjang langganan ${it.tenant} satu periode?`)) return;
    try {
      await api.post(`/admin/subscriptions/${it.id}/extend`);
      setSelected(null);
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
      setSelected(null);
      load();
    } catch (e: any) {
      alert(e.response?.data?.message || 'Gagal menolak bukti');
    }
  };

  const expiring = counts.expiring || 0;
  const expired = counts.expired || 0;
  const soon = expiring + expired;

  return (
    <div className="space-y-4">
      {soon > 0 && (
        <div className="rounded-2xl bg-amber-50 px-4 py-3">
          <p className="text-base font-bold text-amber-900" style={display}>{soon} langganan perlu perhatian</p>
          <p className="text-sm text-amber-700">
            {[expiring > 0 ? `${expiring} segera habis` : '', expired > 0 ? `${expired} kedaluwarsa` : ''].filter(Boolean).join(', ')}
          </p>
        </div>
      )}

      <select value={filter} onChange={(e) => { setFilter(e.target.value); setPage(1); }} aria-label="Saring langganan"
        className="h-12 w-full rounded-xl border border-slate-200 bg-white px-4 text-base font-semibold text-slate-700 outline-none focus:border-teal-600">
        {filters.map((x) => (
          <option key={x.key} value={x.key}>{x.label}{counts[x.key] != null ? ` (${counts[x.key]})` : ''}</option>
        ))}
      </select>

      {muat ? (
        <p className="py-10 text-center text-sm text-slate-400">Memuat langganan...</p>
      ) : items.length === 0 ? (
        <p className="rounded-2xl border border-dashed border-slate-300 py-12 text-center text-sm text-slate-400">Tidak ada langganan.</p>
      ) : (
        <ul className="space-y-3">
          {items.map((i) => {
            const b = badge(i);
            return (
              <li key={i.id}>
                <button type="button" onClick={() => setSelected(i)}
                  className={`flex w-full items-center gap-3 rounded-2xl border bg-white p-4 text-left active:bg-slate-50 ${i.waiting_payment ? 'border-sky-300 ring-2 ring-sky-100' : 'border-slate-200'}`}>
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-bold text-slate-900">{i.tenant}</p>
                    <p className="truncate text-sm text-slate-500">
                      {i.rt_number ? `RT ${i.rt_number} / RW ${i.rw_number} · ` : ''}{i.plan}
                    </p>
                    <p className="truncate text-xs text-slate-400">
                      {i.state === 'unlimited' ? 'Tanpa batas waktu' : `Berakhir ${fmt(i.ends_at)}${sisa(i) ? ` · ${sisa(i)}` : ''}`}
                    </p>
                    <span className={`mt-2 inline-block rounded-full px-2.5 py-1 text-xs font-bold ${b.cls}`}>{b.label}</span>
                  </div>
                  <ChevronRight size={20} className="shrink-0 text-slate-300" />
                </button>
              </li>
            );
          })}
        </ul>
      )}

      <Pagination meta={meta} onChange={setPage} />

      {selected && (
        <div className="fixed inset-0 z-50 flex items-end bg-black/50" onClick={(e) => { if (e.target === e.currentTarget) setSelected(null); }}>
          <div role="dialog" aria-modal="true" aria-label="Detail langganan" className="flex max-h-[92%] w-full flex-col rounded-t-3xl bg-white text-slate-800">
            <div className="shrink-0 px-5 pt-3">
              <div className="mx-auto mb-3 h-1.5 w-10 rounded-full bg-slate-200" />
              <div className="flex items-start justify-between gap-3 pb-3">
                <div className="min-w-0">
                  <h2 className="truncate text-lg font-extrabold" style={display}>{selected.tenant}</h2>
                  <span className={`mt-1 inline-block rounded-full px-2.5 py-1 text-xs font-bold ${badge(selected).cls}`}>{badge(selected).label}</span>
                </div>
                <button aria-label="Tutup" onClick={() => setSelected(null)} className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-slate-100 text-slate-500 active:bg-slate-200"><X size={20} /></button>
              </div>
            </div>

            <div className="flex-1 overflow-y-auto overscroll-contain border-t border-slate-100 px-5 pt-4 pb-4">
              <dl className="space-y-2.5 text-sm">
                {[
                  ['RT / RW', selected.rt_number ? `${selected.rt_number} / ${selected.rw_number}` : '-'],
                  ['Pengurus', selected.contact_name || '-'],
                  ['Email', selected.email || '-'],
                  ['WhatsApp', selected.phone || '-'],
                  ['Paket', selected.plan || '-'],
                  ['Mulai', fmt(selected.starts_at)],
                  ['Berakhir', selected.state === 'unlimited' ? 'Tanpa batas' : `${fmt(selected.ends_at)}${sisa(selected) ? ` (${sisa(selected)})` : ''}`],
                  ['Status', stateMap[selected.state]?.label || '-'],
                ].map(([label, value]) => (
                  <div key={label} className="flex gap-3">
                    <dt className="w-24 shrink-0 text-slate-500">{label}</dt>
                    <dd className="min-w-0 break-words font-medium text-slate-800">{value}</dd>
                  </div>
                ))}
              </dl>
              {selected.waiting_payment && (
                <p className="mt-4 rounded-xl bg-sky-50 px-4 py-3 text-sm font-semibold text-sky-700">Bukti transfer sudah masuk dan menunggu konfirmasi.</p>
              )}
            </div>

            {selected.state !== 'unlimited' && (
              <div className="shrink-0 space-y-3 border-t border-slate-200 bg-white px-5 pb-[calc(env(safe-area-inset-bottom)+0.75rem)] pt-3">
                {selected.waiting_payment && (
                  <div className="grid grid-cols-2 gap-3">
                    <button type="button" onClick={() => viewProof(selected)} className="flex min-h-12 items-center justify-center rounded-xl border border-slate-300 text-sm font-bold text-slate-700 active:bg-slate-50">Lihat bukti</button>
                    <button type="button" onClick={() => rejectPay(selected)} className="flex min-h-12 items-center justify-center rounded-xl bg-red-50 text-sm font-bold text-red-600 active:bg-red-100">Tolak bukti</button>
                  </div>
                )}
                <button type="button" onClick={() => extend(selected)} className="flex min-h-14 w-full items-center justify-center gap-2 rounded-2xl bg-teal-700 text-base font-bold text-white active:bg-teal-800">
                  <CalendarPlus size={18} /> {selected.waiting_payment ? 'Konfirmasi lunas' : 'Perpanjang satu periode'}
                </button>
              </div>
            )}
            {selected.state === 'unlimited' && <div className="pb-[calc(env(safe-area-inset-bottom)+1rem)]" />}
          </div>
        </div>
      )}
    </div>
  );
}
