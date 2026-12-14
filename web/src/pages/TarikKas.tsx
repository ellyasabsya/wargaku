import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { CheckCircle2, ChevronLeft, ChevronRight, MapPin, Search, X } from 'lucide-react';
import { api } from '../lib/api';
import { toast } from '../lib/toast';

const rp = (n: number) => 'Rp ' + n.toLocaleString('id-ID');
const total = (a: any[]) => a.reduce((s, i) => s + i.amount, 0);
const card = 'rounded-2xl border border-slate-200 bg-white shadow-sm';
const title = (h: any) => (h.house_no ? `${h.house_no} - ` : '') + h.name;

export default function TarikKas() {
  const { token } = useParams();
  const base = `/public/tarik/${token}`;
  const date = new Date().toLocaleDateString('sv-SE');
  const [period, setPeriod] = useState(date.slice(0, 7));
  const [info, setInfo] = useState<any>({ houses: [], collector: JSON.parse(localStorage.getItem('user') || '{}').name || 'Pengurus' });
  const [openId, setOpenId] = useState<number | null>(null);
  const [pick, setPick] = useState<number[]>([]);
  const [q, setQ] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const fail = (e: any) => toast.error(e.response?.data?.message || 'Gagal. Periksa sinyal lalu coba lagi.');
  const load = () => api.get(token ? base : '/cash/collect', { params: { period } })
    .then((r) => { setError(''); setInfo((old: any) => token ? r.data : { ...old, houses: r.data }); })
    .catch((e) => setError(e.response?.data?.message || 'Gagal memuat. Periksa sinyal.'));
  useEffect(() => { setInfo((old: any) => ({ ...old, houses: [] })); load(); }, [period, token]);
  useEffect(() => { if (!token) api.get('/cash/transfers').then((r) => setInfo((o: any) => ({ ...o, transfer_token: r.data.token }))).catch(() => {}); }, [token]);

  const [y, m] = period.split('-').map(Number);
  const label = new Date(y, m - 1, 1).toLocaleDateString('id-ID', { month: 'long', year: 'numeric' });
  const shift = (d: number) => setPeriod(new Date(y, m - 1 + d, 1).toLocaleDateString('sv-SE').slice(0, 7));
  const billed = info.houses.filter((h: any) => h.items.length);
  const lunas = billed.filter((h: any) => h.items.every((i: any) => i.entry_id)).length;
  const house = info.houses.find((h: any) => h.id === openId);
  const chosen = house ? house.items.filter((i: any) => !i.entry_id && pick.includes(i.type_id)) : [];
  const run = async (job: () => Promise<unknown>) => {
    setBusy(true);
    try { await job(); } catch (e) { fail(e); }
    await load();
    setBusy(false);
  };
  const pay = () => run(async () => {
    await api.post(token ? base : '/cash/collect', { household_id: house.id, type_ids: chosen.map((i: any) => i.type_id), period, date, collector: info.collector, method: 'tunai' });
    toast.success(`${house.name} membayar ${rp(total(chosen))}.`);
    setOpenId(null);
  });
  const cancel = (id: number) => run(() => token ? api.post(`${base}/void/${id}`) : api.post(`/cash/${id}/void`, { reason: 'Salah ketuk' }));
  const saveNote = (note: string) => run(() => api.put(token ? `${base}/note/${house.id}` : `/cash/houses/${house.id}/note`, { note }));

  return (
    <div className="min-h-screen bg-gradient-to-b from-teal-50 via-slate-50 to-slate-50 text-slate-800">
      <div className="mx-auto max-w-2xl space-y-4 px-4 py-8">
        <img src="/brand/logo.png" alt="Wargaku" className="mx-auto h-10 w-auto" />
        <div className="text-center">
          <h1 className="text-2xl font-bold">Penerimaan Iuran</h1>
          <p className="mt-2 inline-flex items-center gap-1.5 rounded-full bg-white px-3 py-1 text-sm text-slate-600 shadow-sm ring-1 ring-slate-200">
            <MapPin size={14} className="text-teal-600" />{info.rt ? `${info.tenant}, RT ${info.rt} / RW ${info.rw}, ` : ''}Petugas: {info.collector || '-'}
          </p>
          {!token && <p className="mt-2"><Link to="/keuangan" className="text-sm font-semibold text-teal-700">Kembali ke Buku Kas</Link></p>}
        </div>
        {error ? <p className={`${card} p-5 text-center text-sm text-red-600`}>{error}</p> : (
          <>
            <div className={`${card} space-y-3 p-5`}>
              <div className="flex items-center justify-between">
                <button aria-label="Bulan sebelumnya" onClick={() => shift(-1)} className="rounded-xl border border-slate-300 p-2"><ChevronLeft size={18} /></button>
                <b>{label}</b>
                <button aria-label="Bulan berikutnya" onClick={() => shift(1)} className="rounded-xl border border-slate-300 p-2"><ChevronRight size={18} /></button>
              </div>
              <div className="h-2 rounded-full bg-slate-100"><div className="h-2 rounded-full bg-teal-700" style={{ width: `${billed.length ? (lunas / billed.length) * 100 : 0}%` }} /></div>
              <p className="text-center text-sm text-slate-500">{lunas} dari {billed.length} rumah lunas</p>
              <div className="flex items-center gap-2 rounded-xl border border-slate-300 px-3">
                <Search size={18} className="text-slate-400" />
                <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Cari nomor rumah atau nama" className="w-full py-2.5 outline-none" />
              </div>
            </div>
            {billed.length === 0 && <p className={`${card} p-5 text-center text-sm text-slate-500`}>Belum ada rumah yang ditagih. {!token ? <Link to="/keuangan/pengaturan" className="font-semibold text-teal-700">Atur iuran dulu</Link> : 'Hubungi pengurus.'}</p>}
            {billed.filter((h: any) => `${title(h)} ${h.address}`.toLowerCase().includes(q.toLowerCase())).map((h: any) => {
              const due = h.items.filter((i: any) => !i.entry_id);
              return (
                <button key={h.id} onClick={() => { setOpenId(h.id); setPick(due.map((i: any) => i.type_id)); }} className={`${card} flex w-full items-center gap-3 p-4 text-left`}>
                  <div className="min-w-0 flex-1"><p className="font-bold">{title(h)}</p><p className="truncate text-sm text-slate-500">{h.address}</p>{h.note && <p className="text-sm text-amber-700">{h.note}</p>}</div>
                  {due.length ? <><b className="text-teal-700">{rp(total(due))}</b><ChevronRight size={18} className="text-slate-400" /></> : <span className="flex items-center gap-1 text-sm font-semibold text-emerald-600"><CheckCircle2 size={18} /> Lunas</span>}
                </button>
              );
            })}
          </>
        )}
      </div>
      {house && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-slate-900/50 sm:items-center sm:p-4">
          <div className="w-full max-w-md space-y-3 rounded-t-2xl bg-white p-5 sm:rounded-2xl">
            <div className="flex items-start justify-between">
              <div><h2 className="text-base font-bold">{title(house)}</h2><p className="text-sm text-slate-500">{label}</p></div>
              <button aria-label="Tutup" onClick={() => setOpenId(null)}><X /></button>
            </div>
            {house.items.map((i: any) => i.entry_id ? (
              <div key={i.type_id} className="flex items-center justify-between rounded-xl bg-emerald-50 p-4">
                <span>{i.name}: lunas {rp(i.amount)}</span>
                {(!token || i.can_cancel) && <button disabled={busy} className="text-sm text-red-600 underline" onClick={() => confirm(`Batalkan ${i.name}?`) && cancel(i.entry_id)}>Batalkan</button>}
              </div>
            ) : (
              <label key={i.type_id} className="flex items-center gap-3 rounded-xl border border-slate-200 p-4">
                <input type="checkbox" className="h-6 w-6 accent-teal-700" checked={pick.includes(i.type_id)} onChange={(e) => setPick(e.target.checked ? [...pick, i.type_id] : pick.filter((x) => x !== i.type_id))} />
                <span className="flex-1 font-semibold">{i.name}</span><b>{rp(i.amount)}</b>
              </label>
            ))}
            <input key={house.id} maxLength={150} placeholder="Catatan (boleh kosong)" defaultValue={house.note || ''} onBlur={(e) => e.target.value !== (house.note || '') && saveNote(e.target.value)} className="w-full rounded-xl border border-slate-300 px-4 py-3" />
            {info.transfer_token && house.items.some((i: any) => !i.entry_id) && (
              <a target="_blank" rel="noreferrer" href={`https://wa.me/?text=${encodeURIComponent(`Halo, iuran ${label} bisa dibayar lewat transfer, lalu kirim buktinya di sini: ${window.location.origin}/bayar/${info.transfer_token}`)}`} className="block w-full rounded-xl border border-slate-300 py-3 text-center font-semibold text-slate-700">Warga mau transfer? Kirim tautan</a>
            )}
            {house.items.some((i: any) => !i.entry_id) && <button disabled={busy || !chosen.length} onClick={pay} className="w-full rounded-xl bg-teal-700 py-4 text-base font-bold text-white disabled:opacity-40">Terima tunai {rp(total(chosen))}</button>}
          </div>
        </div>
      )}
    </div>
  );
}
