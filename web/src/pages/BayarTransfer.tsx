import { useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import { api } from '../lib/api';

const card = 'space-y-3 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm';
const inp = 'w-full rounded-xl border border-slate-300 px-3 py-2.5';
const btn = 'w-full rounded-xl bg-teal-700 py-3 font-semibold text-white disabled:opacity-50';
const rp = (n: number) => 'Rp ' + n.toLocaleString('id-ID');

export default function BayarTransfer() {
  const base = `/public/bayar/${useParams().token}`;
  const today = new Date().toLocaleDateString('sv-SE');
  const [info, setInfo] = useState<any>(null);
  const [f, setF] = useState({ house_no: '', period: today.slice(0, 7), date: today });
  const [found, setFound] = useState<any>(null);
  const [pick, setPick] = useState<number[]>([]);
  const [file, setFile] = useState<File | null>(null);
  const [msg, setMsg] = useState('');
  const [busy, setBusy] = useState(false);
  const fail = (e: any) => setMsg(e.response?.data?.message || 'Gagal. Coba lagi.');
  useEffect(() => { api.get(base).then((r) => setInfo(r.data)).catch(fail); }, []);
  const set = (k: string, v: string) => { setF({ ...f, [k]: v }); if (k !== 'date') setFound(null); };
  const check = async (e: React.FormEvent) => {
    e.preventDefault(); setMsg('');
    try { const r = await api.post(`${base}/cek`, f); setFound(r.data); setPick(r.data.items.map((i: any) => i.type_id)); } catch (err) { fail(err); }
  };
  const send = async (e: React.FormEvent) => {
    e.preventDefault(); setBusy(true); setMsg('');
    const fd = new FormData();
    Object.entries(f).forEach(([k, v]) => fd.append(k, v));
    pick.forEach((id) => fd.append('type_ids[]', String(id)));
    if (file) fd.append('proof', file);
    try { await api.post(base, fd); setFound(null); setMsg('Bukti terkirim. Menunggu diperiksa pengurus.'); } catch (err) { fail(err); }
    setBusy(false);
  };
  const total = found ? found.items.filter((i: any) => pick.includes(i.type_id)).reduce((s: number, i: any) => s + i.amount, 0) : 0;

  return (
    <div className="min-h-screen bg-gradient-to-b from-teal-50 to-slate-50 px-4 py-8 text-slate-800">
      <div className="mx-auto max-w-md space-y-4">
        <img src="/brand/logo.png" alt="Wargaku" className="mx-auto h-10" />
        <h1 className="text-center text-2xl font-bold">Bayar Iuran via Transfer</h1>
        {info && (
          <>
            <div className={card}>
              <p className="font-semibold">{info.tenant}</p>
              {info.bank ? <p>{info.bank.bank_name} <b className="text-base">{info.bank.account_no}</b><br />a.n. {info.bank.holder}</p> : <p>Rekening belum diisi pengurus.</p>}
            </div>
            <form onSubmit={check} className={card}>
              <input required className={inp} placeholder="Nomor rumah" value={f.house_no} onChange={(e) => set('house_no', e.target.value)} />
              <input required type="month" className={inp} value={f.period} onChange={(e) => set('period', e.target.value)} />
              <button className={btn}>Lihat tagihan</button>
            </form>
          </>
        )}
        {found && (found.items.length === 0 ? <p className={card}>{found.name}: bulan ini sudah lunas.</p> : (
          <form onSubmit={send} className={card}>
            <p className="font-bold">{found.name}</p>
            {found.items.map((i: any) => <label key={i.type_id} className="flex gap-3"><input type="checkbox" checked={pick.includes(i.type_id)} onChange={(e) => setPick(e.target.checked ? [...pick, i.type_id] : pick.filter((x) => x !== i.type_id))} /><span className="flex-1 capitalize">{i.name}</span><b>{rp(i.amount)}</b></label>)}
            <p className="text-base font-bold">Total transfer: {rp(total)}</p>
            <label className="block text-sm">Tanggal transfer<input required type="date" max={today} className={inp} value={f.date} onChange={(e) => set('date', e.target.value)} /></label>
            <label className="block text-sm">Bukti transfer (foto atau PDF, maks. 4 MB)<input required type="file" accept=".jpg,.jpeg,.png,.pdf" className={inp} onChange={(e) => setFile(e.target.files?.[0] || null)} /></label>
            <button disabled={busy || !total} className={btn}>{busy ? 'Mengirim...' : 'Kirim bukti'}</button>
          </form>
        ))}
        {msg && <p className={card}>{msg}</p>}
      </div>
    </div>
  );
}
