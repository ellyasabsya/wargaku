import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowDownLeft, ArrowUpRight, ChevronLeft, ChevronRight, HandCoins, X } from 'lucide-react';
import { api } from '../lib/api';
import { toast } from '../lib/toast';
import { Check, Download, Settings, Users } from 'lucide-react';
import TransferWarga from '../components/TransferWarga';
import LinkPenarik from '../components/LinkPenarik';
import Modal from '../components/Modal';

const rp = (n: number) => (n < 0 ? '-' : '') + 'Rp ' + Math.abs(n).toLocaleString('id-ID');
const today = () => new Date().toLocaleDateString('sv-SE');
const card = 'rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900';
const inp = 'w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-800 outline-none focus:ring-2 focus:ring-teal-500 dark:border-slate-700 dark:bg-slate-800 dark:text-white';
const btn = 'inline-flex items-center gap-2 rounded-lg px-4 py-2 text-sm font-semibold';
const plain = `${btn} border border-slate-300 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200`;
const KATEGORI: Record<string, string[]> = {
  in: ['Sumbangan', 'Iuran khusus', 'Saldo awal'],
  out: ['Kebersihan', 'Keamanan', 'Sosial', 'Perbaikan', 'Konsumsi'],
};

export default function Keuangan() {
  const [month, setMonth] = useState(today().slice(0, 7));
  const [data, setData] = useState<any>({ opening: 0, balance: 0, in: 0, out: 0, entries: [], funds: [], transfer_in: 0 });
  const [form, setForm] = useState<any>(null);
  const [voiding, setVoiding] = useState<any>(null);
  const [petugas, setPetugas] = useState(false);
  const [setup, setSetup] = useState<any>(null);
  useEffect(() => { api.get('/cash/setup').then((r) => setSetup(r.data)).catch(() => {}); }, []);
  const [busy, setBusy] = useState(false);
  const fail = (e: any) => toast.error(e.response?.data?.message || 'Gagal. Coba lagi.');
  const load = () => api.get('/cash', { params: { month } }).then((r) => setData(r.data)).catch(fail);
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
    <div className="space-y-5 pb-10">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-bold text-slate-800 dark:text-white">Buku Kas RT</h1>
        <div className="flex gap-2">
          <TransferWarga onChange={load} />
          <button onClick={() => setPetugas(true)} className={plain}><Users size={16} /> Tautan Petugas</button>
          <Link to="/keuangan/laporan" className={plain}><Download size={16} /> Laporan</Link>
          <Link to="/keuangan/pengaturan" className={plain}><Settings size={16} /> Atur Iuran</Link>
        </div>
      </div>

      {steps.some((s) => !s[1]) && (
        <div className={`${card} space-y-2 !border-teal-200 !bg-teal-50 p-4`}>
          <p className="font-bold text-teal-800">Mulai dari sini</p>
          {steps.map(([t, ok], i) => (
            <Link key={t} to="/keuangan/pengaturan" className="flex items-center gap-3 text-sm text-slate-700">
              <span className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-xs font-bold ${ok ? 'bg-teal-700 text-white' : 'bg-white ring-1 ring-slate-300'}`}>{ok ? <Check size={14} /> : i + 1}</span>
              <span className={ok ? 'text-slate-400 line-through' : 'font-semibold'}>{t}</span>
            </Link>
          ))}
        </div>
      )}

      <div className={`${card} grid divide-y divide-slate-200 dark:divide-slate-800 sm:grid-cols-3 sm:divide-x sm:divide-y-0`}>
        {[['Saldo kas saat ini', data.balance, 'text-slate-900 dark:text-white'], [`Masuk, ${label}`, data.in, 'text-emerald-600'], [`Keluar, ${label}`, data.out, 'text-red-600']].map(([t, v, warna]: any) => (
          <div key={t} className="px-5 py-3"><p className="text-xs text-slate-500">{t}</p><p className={`text-2xl font-bold tabular-nums ${warna}`}>{rp(v)}</p></div>
        ))}
      </div>

      {data.funds.length > 0 && (
        <div className={`${card} overflow-x-auto`}>
          <table className="w-full text-sm tabular-nums text-slate-700 dark:text-slate-200">
            <thead className="text-xs text-slate-500"><tr>{['Dana', 'Saldo awal', 'Penerimaan', 'Pengeluaran', 'Saldo akhir'].map((h, i) => <th key={h} className={`px-4 py-2 ${i ? 'text-right' : 'text-left'}`}>{h}</th>)}</tr></thead>
            <tbody>{data.funds.map((f: any) => (
              <tr key={f.id ?? 'lain'} className="border-t border-slate-100 dark:border-slate-800"><td className="px-4 py-2 font-semibold capitalize">{f.name}</td><td className="px-4 text-right">{rp(f.balance - f.in + f.out)}</td><td className="px-4 text-right">{rp(f.in)}</td><td className="px-4 text-right">{rp(f.out)}</td><td className="px-4 text-right font-bold">{rp(f.balance)}</td></tr>
            ))}</tbody>
          </table>
        </div>
      )}

      <div className={card}>
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 p-3 dark:border-slate-800">
          <div className="flex items-center gap-2">
            <button aria-label="Bulan sebelumnya" onClick={() => shift(-1)} className="rounded-lg border border-slate-300 p-1.5 text-slate-600 dark:border-slate-700 dark:text-slate-300"><ChevronLeft size={16} /></button>
            <span className="w-32 text-center text-sm font-semibold text-slate-700 dark:text-slate-200">{label}</span>
            <button aria-label="Bulan berikutnya" onClick={() => shift(1)} className="rounded-lg border border-slate-300 p-1.5 text-slate-600 dark:border-slate-700 dark:text-slate-300"><ChevronRight size={16} /></button>
          </div>
          <div className="flex flex-wrap gap-2">
            <Link to="/tarik-kas" title="Warga bayar langsung ke petugas, tinggal pilih rumahnya" className={`${btn} bg-teal-700 text-white hover:bg-teal-800`}><HandCoins size={16} /> Warga Bayar Iuran</Link>
            <button onClick={() => open('in')} className={plain}><ArrowDownLeft size={16} className="text-emerald-600" /> Pemasukan Lain</button>
            <button onClick={() => open('out')} className={plain}><ArrowUpRight size={16} className="text-red-600" /> Pengeluaran</button>
          </div>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm tabular-nums text-slate-700 dark:text-slate-200">
            <thead className="bg-slate-50 text-slate-500 dark:bg-slate-800/50"><tr>{['Tanggal', 'No. Bukti', 'Uraian', 'Debit (masuk)', 'Kredit (keluar)', 'Saldo', ''].map((h, i) => <th key={i} className={`px-3 py-2 ${i > 2 ? 'text-right' : 'text-left'}`}>{h}</th>)}</tr></thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              <tr className="font-semibold"><td colSpan={5} className="px-3 py-2">Saldo awal</td><td className="px-3 text-right">{rp(data.opening)}</td><td /></tr>
              {[...rows].reverse().map((x: any) => (
                <tr key={x.id} className={x.voided_at ? 'text-slate-400 line-through' : ''}>
                  <td className="whitespace-nowrap px-3 py-2">{x.date.split('-').reverse().join('/')}</td>
                  <td className="whitespace-nowrap px-3">{x.no_bukti}</td>
                  <td className="px-3 py-2">{x.note}<p className="text-xs text-slate-400">{x.method === 'transfer' ? 'Transfer' : 'Tunai'}{x.collector ? `, petugas ${x.collector}` : ''}{x.voided_at ? `, dibatalkan: ${x.void_reason}` : ''}</p></td>
                  <td className="whitespace-nowrap px-3 text-right">{x.type === 'in' ? rp(Number(x.amount)) : '-'}</td>
                  <td className="whitespace-nowrap px-3 text-right">{x.type === 'out' ? rp(Number(x.amount)) : '-'}</td>
                  <td className="whitespace-nowrap px-3 text-right font-semibold">{x.voided_at ? '' : rp(x.saldo)}</td>
                  <td className="px-3 text-right">{!x.voided_at && <button onClick={() => setVoiding({ id: x.id, note: x.note, reason: '' })} className="text-xs text-slate-400 hover:text-red-600">Batalkan</button>}</td>
                </tr>
              ))}
              <tr className="bg-slate-50 font-bold dark:bg-slate-800/50"><td colSpan={3} className="px-3 py-2">Jumlah dan saldo akhir</td><td className="px-3 text-right">{rp(data.in)}</td><td className="px-3 text-right">{rp(data.out)}</td><td className="px-3 text-right">{rp(data.opening + data.in - data.out)}</td><td /></tr>
            </tbody>
          </table>
        </div>
      </div>

      {petugas && (
        <Modal title="Tautan untuk petugas iuran" icon={<Users size={20} className="text-teal-600" />} onClose={() => setPetugas(false)}>
          <LinkPenarik />
        </Modal>
      )}

      {(form || voiding) && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4">
          <form onSubmit={(e) => send(e, () => form ? api.post('/cash', form) : api.post(`/cash/${voiding.id}/void`, { reason: voiding.reason }))} className={`${card} w-full max-w-md space-y-4 p-5 shadow-xl`}>
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-slate-800 dark:text-white">{voiding ? 'Batalkan transaksi' : form.type === 'in' ? 'Catat uang masuk' : 'Catat uang keluar'}</h3>
              <button type="button" aria-label="Tutup" onClick={() => { setForm(null); setVoiding(null); }} className="text-slate-400"><X size={20} /></button>
            </div>
            {voiding ? (
              <>
                <p className="text-sm text-slate-500">{voiding.note}</p>
                <input required autoFocus placeholder="Alasan pembatalan" className={inp} value={voiding.reason} onChange={(e) => setVoiding({ ...voiding, reason: e.target.value })} />
              </>
            ) : (
              <>
                <input required autoFocus inputMode="numeric" placeholder="Nominal (Rp)" className={`${inp} text-2xl font-bold`} value={form.amount ? Number(form.amount).toLocaleString('id-ID') : ''} onChange={(e) => setForm({ ...form, amount: e.target.value.replace(/\D/g, '').slice(0, 10) })} />
                <div className="flex flex-wrap gap-2">
                  {KATEGORI[form.type].map((k) => <button type="button" key={k} onClick={() => setForm({ ...form, note: k })} className={`rounded-full border px-3 py-1 text-xs font-semibold ${form.note === k ? 'border-teal-700 bg-teal-700 text-white' : 'border-slate-300 text-slate-600 dark:border-slate-700 dark:text-slate-300'}`}>{k}</button>)}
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
            <button disabled={busy} className={`${btn} w-full justify-center bg-teal-700 text-white disabled:opacity-60`}>{busy ? 'Menyimpan...' : voiding ? 'Batalkan transaksi' : 'Simpan'}</button>
          </form>
        </div>
      )}
    </div>
  );
}
