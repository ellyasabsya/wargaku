import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ChevronRight, FileText, Home, Users } from 'lucide-react';
import { Area, AreaChart, ResponsiveContainer, XAxis } from 'recharts';
import { api } from '../lib/api';

const rp = (n: number) => (n < 0 ? '-' : '') + 'Rp ' + Math.abs(Number(n) || 0).toLocaleString('id-ID');
const ym = (y: number, m: number) => new Date(y, m, 1).toLocaleDateString('sv-SE').slice(0, 7);
const shortM = (p: string) => new Date(Number(p.slice(0, 4)), Number(p.slice(5)) - 1, 1).toLocaleDateString('id-ID', { month: 'short' });
const now = new Date();
const Y = now.getFullYear(), M = now.getMonth();
const kartu = 'rounded-2xl border border-slate-200 bg-white p-4';

export default function Beranda() {
  const [s, setS] = useState<any>({ total_keluarga: 0, total_warga: 0, total_surat: 0 });
  const [cash, setCash] = useState<any>(null);
  const [trend, setTrend] = useState<any[]>([]);
  const [dues, setDues] = useState<any>(null);
  const [claims, setClaims] = useState(0);
  const [letters, setLetters] = useState<number | null>(null);

  useEffect(() => {
    api.get('/dashboard').then((r) => setS(r.data)).catch(() => {});
    api.get('/cash', { params: { month: ym(Y, M) } }).then((r) => setCash(r.data)).catch(() => {});
    api.get('/cash/report/ledger', { params: { from: ym(Y, M - 5), to: ym(Y, M) } }).then((r) => {
      const by: Record<string, { masuk: number; keluar: number }> = {};
      for (let i = 5; i >= 0; i--) by[ym(Y, M - i)] = { masuk: 0, keluar: 0 };
      (r.data.entries || []).forEach((e: any) => {
        if (e.voided_at) return;
        const k = String(e.date).slice(0, 7);
        if (by[k]) by[k][e.type === 'in' ? 'masuk' : 'keluar'] += Number(e.amount);
      });
      setTrend(Object.entries(by).map(([k, v]) => ({ name: shortM(k), ...v })));
    }).catch(() => {});
    api.get('/cash/report/dues', { params: { from: ym(Y, M), to: ym(Y, M) } }).then((r) => setDues(r.data)).catch(() => {});
    api.get('/cash/transfers').then((r) => setClaims((r.data.claims || []).length)).catch(() => {});
    api.get('/letter-submissions/stats').then((r) => {
      const d = r.data || {};
      const v = d.pending ?? d.menunggu ?? d.submitted ?? d.new;
      setLetters(typeof v === 'number' ? v : null);
    }).catch(() => {});
  }, []);

  const menunggak = dues ? dues.rows.filter((r: any) => r.due > r.paid).length : 0;
  const tugas = [
    { show: claims > 0, to: '/keuangan', t: `${claims} bukti transfer menunggu diperiksa`, hint: 'Buka Kas, lalu Cek Transfer' },
    { show: !!letters, to: '/surat-online/pengajuan', t: `${letters} pengajuan surat menunggu`, hint: 'Buka daftar pengajuan' },
    { show: menunggak > 0, to: '/keuangan/laporan', t: `${menunggak} rumah belum bayar iuran bulan ini`, hint: 'Lihat rekap penagihan' },
  ].filter((x) => x.show);
  const persen = Math.min(100, Math.max(0, Number(dues?.percent) || 0));

  return (
    <div className="space-y-4 pb-6">
      <Link to="/keuangan" className="block rounded-2xl bg-teal-700 p-5 text-white">
        <p className="text-sm text-teal-100">Saldo kas</p>
        <p className="mt-1 text-3xl font-bold tabular-nums">{cash ? rp(cash.balance) : '...'}</p>
        {cash && <p className="mt-2 text-sm text-teal-100">Bulan ini: masuk {rp(cash.in)}, keluar {rp(cash.out)}</p>}
      </Link>

      <div className={kartu}>
        <h2 className="mb-3 text-base font-bold">Perlu tindakan</h2>
        {tugas.length === 0 ? <p className="py-3 text-center text-sm text-slate-400">Tidak ada yang perlu ditindak. Semua beres.</p> : (
          <div className="space-y-2">
            {tugas.map((t) => (
              <Link key={t.t} to={t.to} className="flex min-h-14 items-center gap-3 rounded-xl border border-slate-200 px-3 py-2 active:bg-slate-50">
                <div className="min-w-0 flex-1"><p className="text-sm font-semibold">{t.t}</p><p className="text-xs text-slate-500">{t.hint}</p></div>
                <ChevronRight size={18} className="shrink-0 text-slate-400" />
              </Link>
            ))}
          </div>
        )}
      </div>

      {dues && (
        <Link to="/keuangan/laporan" className={`${kartu} block`}>
          <div className="flex items-baseline justify-between">
            <h2 className="text-base font-bold">Iuran bulan ini</h2>
            <span className="text-2xl font-bold tabular-nums text-teal-700">{dues.percent}%<span className="ml-1 text-sm font-semibold"> lunas</span></span>
          </div>
          <div className="mt-3 h-2.5 overflow-hidden rounded-full bg-slate-100"><div className="h-full rounded-full bg-teal-600" style={{ width: `${persen}%` }} /></div>
          <p className="mt-2 text-sm text-slate-500">Terkumpul {rp(dues.total_paid)} dari {rp(dues.total_due)}</p>
        </Link>
      )}

      <div className="grid grid-cols-3 gap-3">
        {[
          { to: '/warga', Ikon: Home, t: 'KK', v: s.total_keluarga },
          { to: '/warga', Ikon: Users, t: 'Warga', v: s.total_warga },
          { to: '/surat-online/pengajuan', Ikon: FileText, t: 'Surat terbit', v: s.total_surat },
        ].map(({ to, Ikon, t, v }) => (
          <Link key={t} to={to} className={`${kartu} text-center`}>
            <Ikon size={18} className="mx-auto text-slate-400" />
            <p className="mt-1 text-2xl font-bold tabular-nums">{v}</p>
            <p className="text-xs text-slate-500">{t}</p>
          </Link>
        ))}
      </div>

      <div className={kartu}>
        <div className="mb-2 flex items-center justify-between">
          <h2 className="text-base font-bold">Uang masuk dan keluar</h2>
          <span className="flex gap-3 text-xs text-slate-500">
            <span className="flex items-center gap-1"><i className="inline-block h-2 w-2 rounded-full bg-emerald-500" />Masuk</span>
            <span className="flex items-center gap-1"><i className="inline-block h-2 w-2 rounded-full bg-red-500" />Keluar</span>
          </span>
        </div>
        {trend.length === 0 ? <p className="py-8 text-center text-sm text-slate-400">Belum ada data keuangan.</p> : (
          <div className="h-36 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={trend} margin={{ top: 4, right: 8, left: 8, bottom: 0 }}>
                <XAxis dataKey="name" axisLine={false} tickLine={false} tick={{ fill: '#94a3b8', fontSize: 12 }} />
                <Area type="monotone" dataKey="masuk" stroke="#10b981" strokeWidth={2} fill="#10b981" fillOpacity={0.15} />
                <Area type="monotone" dataKey="keluar" stroke="#ef4444" strokeWidth={2} fill="#ef4444" fillOpacity={0.1} />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        )}
      </div>
    </div>
  );
}
