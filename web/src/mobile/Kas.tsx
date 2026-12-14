import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowDownLeft, ArrowUpRight, ChevronLeft, ChevronRight, Download, HandCoins, Settings, Users, X } from 'lucide-react';
import { api } from '../lib/api';
import { toast } from '../lib/toast';
import TransferWarga from '../components/TransferWarga';
import LinkPenarik from '../components/LinkPenarik';
import Modal from '../components/Modal';

const rp = (n: number) => (n < 0 ? '-' : '') + 'Rp ' + Math.abs(Number(n) || 0).toLocaleString('id-ID');
const today = () => new Date().toLocaleDateString('sv-SE');
const inp = 'w-full rounded-xl border border-slate-300 bg-white px-4 py-3 text-base text-slate-800 outline-none focus:ring-2 focus:ring-teal-500';
const aksi = 'flex min-h-12 w-full items-center justify-center gap-2 rounded-xl border border-slate-300 bg-white px-3 text-sm font-semibold text-slate-700 active:bg-slate-50';
const KATEGORI: Record<string, string[]> = {
  in: ['Sumbangan', 'Iuran khusus', 'Saldo awal'],
  out: ['Kebersihan', 'Keamanan', 'Sosial', 'Perbaikan', 'Konsumsi'],
};

export default function Kas() {
  const [month, setMonth] = useState(today().slice(0, 7));
  const [data, setData] = useState<any>({ opening: 0, balance: 0, in: 0, out: 0, entries: [], funds: [] });
  const [form, setForm] = useState<any>(null);
  const [voiding, setVoiding] = useState<any>(null);
  const [petugas, setPetugas] = useState(false);
  const [setup, setSetup] = useState<any>(null);
  const [busy, setBusy] = useState(false);
  const fail = (e: any) => toast.error(e.response?.data?.message || 'Gagal. Coba lagi.');
  const load = () => api.get('/cash', { params: { month } }).then((r) => setData(r.data)).catch(fail);
  useEffect(() => { api.get('/cash/setup').then((r) => setSetup(r.data)).catch(() => {}); }, []);
  useEffect(() => { load(); }, [month]);

  const [y, m] = month.split('-').map(Number);
  const label = new Date(y, m - 1, 1).toLocaleDateString('id-ID', { month: 'long', year: 'numeric' });
  const shift = (d: number) => setMonth(new Date(y, m - 1 + d, 1).toLocaleDateString('sv-SE').slice(0, 7));

  let saldo = data.opening;
  const rows = [...data.entries].reverse().map((x: any) => {
    if (!x.voided_at) saldo += (x.type === 'in' ? 1 : -1) * Number(x.amount);
    return { ...x, saldo };
  }).reverse();

  const send = async (e: React.FormEvent, job: () => Promise<unknown>) => {
    e.preventDefault();
    setBusy(true);
    try { await job(); setForm(null); setVoiding(null); toast.success('Tersimpan.'); await load(); }
    catch (err) { fail(err); }
    setBusy(false);
  };
  const steps = (setup ? [
    ['Atur jenis iuran dan nominalnya', setup.types.length > 0],
    ['Isi nomor rumah tiap warga', setup.houses.length > 0 && setup.houses.every((h: any) => h.house_no)],
    ['Isi rekening RT (untuk warga yang transfer)', !!setup.bank],
  ] : []) as [string, boolean][];
  const open = (type: string) => setForm({ type, amount: '', note: '', date: today(), due_type_id: '', method: 'tunai' });

  return (
    <div className="space-y-4 pb-6">
      {steps.some((s) => !s[1]) && (
        <Link to="/keuangan/pengaturan" className="flex min-h-14 items-center gap-3 rounded-2xl border border-slate-200 bg-white px-4 py-2 active:bg-slate-50">
          <Settings size={20} className="shrink-0 text-teal-700" />
          <span className="min-w-0 flex-1">
            <b className="block text-sm text-slate-800">Lengkapi pengaturan iuran</b>
            <span className="block text-xs text-slate-500">{steps.filter((s) => !s[1]).length} langkah lagi</span>
          </span>
          <ChevronRight size={20} className="shrink-0 text-slate-400" />
        </Link>
      )}

      <div className="rounded-2xl bg-teal-700 p-5 text-white">
        <p className="text-sm text-teal-100">Saldo kas saat ini</p>
        <p className="mt-1 text-3xl font-bold tabular-nums">{rp(data.balance)}</p>
        <div className="mt-4 grid grid-cols-2 gap-3 border-t border-teal-600 pt-3 text-sm">
          <div><p className="text-teal-100">Masuk bulan ini</p><p className="font-bold tabular-nums">{rp(data.in)}</p></div>
          <div><p className="text-teal-100">Keluar bulan ini</p><p className="font-bold tabular-nums">{rp(data.out)}</p></div>
        </div>
      </div>

      <Link to="/tarik-kas" className="flex min-h-14 w-full items-center justify-center gap-2 rounded-2xl bg-teal-700 text-base font-bold text-white active:bg-teal-800"><HandCoins size={22} /> Warga Bayar Iuran</Link>

      <div className="grid grid-cols-2 gap-3">
        <button onClick={() => open('in')} className={aksi}><ArrowDownLeft size={18} className="text-emerald-600" /> Pemasukan Lain</button>
        <button onClick={() => open('out')} className={aksi}><ArrowUpRight size={18} className="text-red-600" /> Pengeluaran</button>
        <div className="[&>button]:min-h-12 [&>button]:w-full [&>button]:justify-center [&>button]:rounded-xl"><TransferWarga onChange={load} /></div>
        <button onClick={() => setPetugas(true)} className={aksi}><Users size={18} /> Tautan Petugas</button>
        <Link to="/keuangan/laporan" className={aksi}><Download size={18} /> Laporan</Link>
        <Link to="/keuangan/pengaturan" className={aksi}><Settings size={18} /> Atur Iuran</Link>
      </div>

      {data.funds.length > 1 && (
        <div className="divide-y divide-slate-100 rounded-2xl border border-slate-200 bg-white">
          {data.funds.map((f: any) => (
            <div key={f.id ?? 'lain'} className="flex items-center justify-between px-4 py-3 text-sm">
              <span className="font-semibold capitalize">{f.name}</span>
              <span className="font-bold tabular-nums">{rp(f.balance)}</span>
            </div>
          ))}
        </div>
      )}

      <div className="flex items-center justify-between rounded-2xl border border-slate-200 bg-white p-2">
        <button aria-label="Bulan sebelumnya" onClick={() => shift(-1)} className="flex h-11 w-11 items-center justify-center text-slate-600"><ChevronLeft size={22} /></button>
        <span className="font-semibold">{label}</span>
        <button aria-label="Bulan berikutnya" onClick={() => shift(1)} className="flex h-11 w-11 items-center justify-center text-slate-600"><ChevronRight size={22} /></button>
      </div>

      <div className="space-y-2">
        {rows.length === 0 && <p className="py-8 text-center text-sm text-slate-400">Belum ada transaksi bulan ini.</p>}
        {rows.map((x: any) => {
          const masuk = x.type === 'in';
          const isi = (
            <>
              <div className="min-w-0 flex-1">
                <p className="truncate font-semibold">{x.note}</p>
                <p className="truncate text-xs text-slate-500">
                  {x.date.split('-').reverse().join('/')} · {x.method === 'transfer' ? 'Transfer' : 'Tunai'}{x.collector ? ` · ${x.collector}` : ''}{x.no_bukti ? ` · ${x.no_bukti}` : ''}
                </p>
                {x.voided_at && <p className="text-xs text-slate-500">Dibatalkan: {x.void_reason}</p>}
              </div>
              <div className="shrink-0 text-right">
                <p className={`font-bold tabular-nums ${masuk ? 'text-emerald-600' : 'text-red-600'}`}>{masuk ? '+' : '-'}{rp(Number(x.amount))}</p>
                {!x.voided_at && <p className="text-xs tabular-nums text-slate-400">Saldo {rp(x.saldo)}</p>}
              </div>
            </>
          );
          const kelas = `flex w-full items-center gap-3 rounded-2xl border border-slate-200 bg-white px-4 py-3 text-left ${x.voided_at ? 'text-slate-400 line-through' : ''}`;
          return x.voided_at
            ? <div key={x.id} className={kelas}>{isi}</div>
            : <button key={x.id} onClick={() => setVoiding({ id: x.id, note: x.note, reason: '' })} className={`${kelas} active:bg-slate-50`}>{isi}</button>;
        })}
        {rows.length > 0 && <p className="pt-1 text-center text-xs text-slate-400">Ketuk transaksi untuk membatalkannya. Saldo awal bulan: {rp(data.opening)}</p>}
      </div>

      {petugas && (
        <Modal title="Tautan untuk petugas iuran" icon={<Users size={20} className="text-teal-600" />} onClose={() => setPetugas(false)}>
          <LinkPenarik />
        </Modal>
      )}

      {(form || voiding) && (
        <div className="fixed inset-0 z-50 flex items-end bg-slate-900/40" onClick={(e) => { if (e.target === e.currentTarget) { setForm(null); setVoiding(null); } }}>
          <form onSubmit={(e) => send(e, () => form ? api.post('/cash', form) : api.post(`/cash/${voiding.id}/void`, { reason: voiding.reason }))} className="max-h-[92%] w-full space-y-3 overflow-y-auto rounded-t-2xl bg-white p-5 pb-[calc(env(safe-area-inset-bottom)+1.25rem)]">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold">{voiding ? 'Batalkan transaksi' : form.type === 'in' ? 'Catat uang masuk' : 'Catat uang keluar'}</h3>
              <button type="button" aria-label="Tutup" onClick={() => { setForm(null); setVoiding(null); }} className="p-2 text-slate-400"><X size={22} /></button>
            </div>
            {voiding ? (
              <>
                <p className="text-sm text-slate-500">{voiding.note}</p>
                <input required placeholder="Alasan pembatalan" className={inp} value={voiding.reason} onChange={(e) => setVoiding({ ...voiding, reason: e.target.value })} />
              </>
            ) : (
              <>
                <input required inputMode="numeric" placeholder="Nominal (Rp)" className={`${inp} text-2xl font-bold`} value={form.amount ? Number(form.amount).toLocaleString('id-ID') : ''} onChange={(e) => setForm({ ...form, amount: e.target.value.replace(/\D/g, '').slice(0, 10) })} />
                <div className="flex flex-wrap gap-2">
                  {KATEGORI[form.type].map((k) => <button type="button" key={k} onClick={() => setForm({ ...form, note: k })} className={`rounded-full border px-4 py-2 text-sm font-semibold ${form.note === k ? 'border-teal-700 bg-teal-700 text-white' : 'border-slate-300 text-slate-600'}`}>{k}</button>)}
                </div>
                <input required placeholder="Keterangan" className={inp} value={form.note} onChange={(e) => setForm({ ...form, note: e.target.value })} />
                {data.funds.some((f: any) => f.id) && (
                  <select required className={inp} value={form.due_type_id} onChange={(e) => setForm({ ...form, due_type_id: e.target.value })}>
                    <option value="">{form.type === 'in' ? 'Masuk ke dana...' : 'Diambil dari dana...'}</option>
                    {data.funds.filter((f: any) => f.id).map((f: any) => <option key={f.id} value={f.id}>{f.name}</option>)}
                  </select>
                )}
                <select className={inp} value={form.method} onChange={(e) => setForm({ ...form, method: e.target.value })}><option value="tunai">Tunai</option><option value="transfer">Transfer</option></select>
                <input required type="date" className={inp} value={form.date} onChange={(e) => setForm({ ...form, date: e.target.value })} />
              </>
            )}
            <button disabled={busy} className="min-h-12 w-full rounded-xl bg-teal-700 text-base font-bold text-white disabled:opacity-60">{busy ? 'Menyimpan...' : voiding ? 'Batalkan transaksi' : 'Simpan'}</button>
          </form>
        </div>
      )}
    </div>
  );
}
