import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Users, Home, FileText, Wallet, Receipt, Percent, ChevronRight } from 'lucide-react';
import { AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from 'recharts';
import { api } from '../lib/api';

const rp = (n: number) => (n < 0 ? '-' : '') + 'Rp ' + Math.abs(Number(n) || 0).toLocaleString('id-ID');
const card = 'rounded-xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900';
const ym = (y: number, m: number) => new Date(y, m, 1).toLocaleDateString('sv-SE').slice(0, 7);
const shortM = (p: string) => new Date(Number(p.slice(0, 4)), Number(p.slice(5)) - 1, 1).toLocaleDateString('id-ID', { month: 'short' });
const now = new Date();
const Y = now.getFullYear(), M = now.getMonth();

const Stat = ({ to, icon, t, v, sub, tone = '' }: { to: string; icon: any; t: string; v: string | number; sub?: string; tone?: string }) => (
  <Link to={to} className={`${card} block transition hover:border-teal-300`}>
    <div className="flex items-center justify-between text-slate-500 dark:text-slate-400">
      <span className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wide">{icon}{t}</span>
      <ChevronRight size={16} />
    </div>
    <p className={`mt-2 text-3xl font-bold tabular-nums text-slate-800 dark:text-white ${tone}`}>{v}</p>
    {sub && <p className="mt-1 text-xs text-slate-500">{sub}</p>}
  </Link>
);

export default function Dashboard() {
  const [s, setS] = useState<any>({ total_keluarga: 0, total_warga: 0, total_surat: 0 });
  const [cash, setCash] = useState<any>(null);
  const [trend, setTrend] = useState<any[]>([]);
  const [dues, setDues] = useState<any>(null);
  const [claims, setClaims] = useState<number>(0);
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
  const tasks = [
    { show: claims > 0, to: '/keuangan', t: `${claims} bukti transfer menunggu diperiksa`, hint: 'Buka Cek Transfer di Buku Kas' },
    { show: menunggak > 0, to: '/keuangan/laporan', t: `${menunggak} rumah belum bayar iuran bulan ini`, hint: 'Lihat Rekap Penagihan' },
    { show: !!letters, to: '/surat-online', t: `${letters} pengajuan surat menunggu`, hint: 'Buka Pengajuan Online' },
  ].filter((x) => x.show);

  return (
    <div className="space-y-5 pb-10">
      <div>
        <h1 className="text-2xl font-bold text-slate-800 dark:text-white">Ringkasan</h1>
        <p className="mt-1 text-sm text-slate-500">Kondisi lingkungan Anda hari ini. Ketuk kartu untuk membuka detailnya.</p>
      </div>

      <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
        <Stat to="/warga" icon={<Home size={16} />} t="Total KK" v={s.total_keluarga} />
        <Stat to="/warga" icon={<Users size={16} />} t="Total Warga" v={s.total_warga} />
        <Stat to="/surat-online" icon={<FileText size={16} />} t="Surat Terbit" v={s.total_surat} sub={letters ? `${letters} pengajuan menunggu` : undefined} />
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        <div className={`${card} lg:col-span-2`}>
          <div className="mb-4 flex items-center justify-between">
            <h3 className="text-base font-bold text-slate-800 dark:text-white">Uang masuk dan keluar, 6 bulan terakhir</h3>
            <Link to="/keuangan/laporan" className="text-xs font-semibold text-teal-700">Laporan</Link>
          </div>
          {trend.length === 0 ? <p className="py-16 text-center text-sm text-slate-400">Belum ada data keuangan.</p> : (
            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={trend} margin={{ top: 0, right: 0, left: 0, bottom: 0 }}>
                  <defs>
                    <linearGradient id="gMasuk" x1="0" y1="0" x2="0" y2="1"><stop offset="5%" stopColor="#10b981" stopOpacity={0.25} /><stop offset="95%" stopColor="#10b981" stopOpacity={0} /></linearGradient>
                    <linearGradient id="gKeluar" x1="0" y1="0" x2="0" y2="1"><stop offset="5%" stopColor="#ef4444" stopOpacity={0.2} /><stop offset="95%" stopColor="#ef4444" stopOpacity={0} /></linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e2e8f0" />
                  <XAxis dataKey="name" axisLine={false} tickLine={false} tick={{ fill: '#94a3b8', fontSize: 11 }} />
                  <YAxis axisLine={false} tickLine={false} width={70} tick={{ fill: '#94a3b8', fontSize: 11 }} tickFormatter={(v) => (v >= 1000000 ? v / 1000000 + ' jt' : v >= 1000 ? v / 1000 + ' rb' : v)} />
                  <Tooltip formatter={(v: any, n: any) => [rp(Number(v)), n === 'masuk' ? 'Masuk' : 'Keluar']} contentStyle={{ borderRadius: 8, border: 'none', fontSize: 12 }} />
                  <Area type="monotone" dataKey="masuk" stroke="#10b981" strokeWidth={2} fill="url(#gMasuk)" />
                  <Area type="monotone" dataKey="keluar" stroke="#ef4444" strokeWidth={2} fill="url(#gKeluar)" />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          )}
          <div className="mt-3 flex gap-4 text-xs text-slate-500">
            <span className="flex items-center gap-1"><i className="inline-block h-2 w-2 rounded-full bg-emerald-500" /> Masuk</span>
            <span className="flex items-center gap-1"><i className="inline-block h-2 w-2 rounded-full bg-red-500" /> Keluar</span>
          </div>
        </div>

        <div className={card}>
          <h3 className="mb-4 text-base font-bold text-slate-800 dark:text-white">Perlu tindakan</h3>
          {tasks.length === 0 ? (
            <p className="py-10 text-center text-sm text-slate-400">Tidak ada yang perlu ditindak. Semua beres.</p>
          ) : (
            <div className="space-y-2">
              {tasks.map((t) => (
                <Link key={t.t} to={t.to} className="flex items-center gap-3 rounded-lg border border-slate-200 p-3 hover:border-teal-300 dark:border-slate-700">
                  <div className="min-w-0 flex-1"><p className="text-sm font-semibold text-slate-800 dark:text-white">{t.t}</p><p className="text-xs text-slate-500">{t.hint}</p></div>
                  <ChevronRight size={16} className="text-slate-400" />
                </Link>
              ))}
            </div>
          )}
        </div>
      </div>

      {(cash || dues) && (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
          {cash && <Stat to="/keuangan" icon={<Wallet size={16} />} t="Saldo kas" v={rp(cash.balance)} sub={`Bulan ini: masuk ${rp(cash.in)}, keluar ${rp(cash.out)}`} />}
          {dues && <Stat to="/keuangan/laporan" icon={<Percent size={16} />} t="Iuran bulan ini" v={`${dues.percent}% lunas`} sub={`Terkumpul ${rp(dues.total_paid)} dari ${rp(dues.total_due)}`} />}
          <Stat to="/keuangan" icon={<Receipt size={16} />} t="Bukti transfer" v={claims} sub={claims ? 'Menunggu diperiksa' : 'Tidak ada yang menunggu'} tone={claims ? 'text-red-600' : ''} />
        </div>
      )}
    </div>
  );
}
