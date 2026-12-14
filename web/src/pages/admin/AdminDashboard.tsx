import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from 'recharts';
import { Wallet, Building2, ClipboardCheck, BadgeCheck, TrendingUp, TrendingDown, ArrowRight, Clock, ArrowUpRight } from 'lucide-react';
import { api } from '../../lib/api';

const rupiah = (n: number) => 'Rp ' + Math.round(n || 0).toLocaleString('id-ID');
const short = (n: number) =>
  n >= 1000000 ? `${+(n / 1000000).toFixed(1)} jt` : n >= 1000 ? `${Math.round(n / 1000)} rb` : String(n);
const fmtDate = (d?: string | null) =>
  d ? new Date(d).toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric' }) : '-';

const card = 'rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900';

const payTag: Record<string, { label: string; cls: string }> = {
  paid: { label: 'Lunas', cls: 'bg-emerald-100 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-300' },
  waiting: { label: 'Menunggu konfirmasi', cls: 'bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-300' },
  unpaid: { label: 'Belum bayar', cls: 'bg-slate-200 text-slate-600 dark:bg-slate-700 dark:text-slate-300' },
};

const regTag: Record<string, { label: string; cls: string }> = {
  pending: { label: 'Menunggu', cls: 'bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-300' },
  approved: { label: 'Disetujui', cls: 'bg-emerald-100 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-300' },
  rejected: { label: 'Ditolak', cls: 'bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-300' },
};

function StatCard({ icon: Icon, label, value, children }: { icon: any; label: string; value: string | number; children?: React.ReactNode }) {
  return (
    <div className={card}>
      <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-slate-500">
        <Icon size={16} /> {label}
      </div>
      <p className="mt-3 text-3xl font-extrabold text-slate-800 dark:text-white">{value}</p>
      <div className="mt-2 min-h-[1.5rem] text-xs text-slate-500">{children}</div>
    </div>
  );
}

function SectionHead({ title, to, label }: { title: string; to?: string; label?: string }) {
  return (
    <div className="mb-4 flex items-center justify-between">
      <h3 className="text-base font-bold text-slate-800 dark:text-white">{title}</h3>
      {to && (
        <Link to={to} className="inline-flex items-center text-xs font-semibold text-teal-700 hover:underline dark:text-teal-400">
          {label || 'Lihat semua'} <ArrowRight size={14} className="ml-1" />
        </Link>
      )}
    </div>
  );
}

export default function AdminDashboard() {
  const [data, setData] = useState<any>(null);
  const [error, setError] = useState(false);

  useEffect(() => {
    api.get('/admin/dashboard').then((res) => setData(res.data)).catch(() => setError(true));
  }, []);

  if (error) return <p className="text-sm text-red-600">Data dashboard gagal dimuat. Coba muat ulang halaman.</p>;
  if (!data) return <p className="text-sm text-slate-500">Memuat dashboard...</p>;

  const c = data.cards;
  const maxPlan = Math.max(1, ...data.by_plan.map((p: any) => p.total));

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-extrabold text-slate-800 dark:text-white">Dashboard Admin</h2>
        <p className="text-sm text-slate-500">Ringkasan pendapatan dan aktivitas seluruh RT yang berlangganan.</p>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard icon={Wallet} label="Pendapatan bulan ini" value={rupiah(c.revenue_month)}>
          {c.revenue_change === null ? (
            'Belum ada pembanding bulan lalu'
          ) : (
            <span className={`inline-flex items-center font-semibold ${c.revenue_change >= 0 ? 'text-emerald-600' : 'text-red-600'}`}>
              {c.revenue_change >= 0 ? <TrendingUp size={14} className="mr-1" /> : <TrendingDown size={14} className="mr-1" />}
              {c.revenue_change > 0 ? '+' : ''}{c.revenue_change}% dibanding bulan lalu
            </span>
          )}
        </StatCard>
        <StatCard icon={Wallet} label="Total pendapatan" value={rupiah(c.revenue_total)}>Seluruh pembayaran lunas</StatCard>
        <StatCard icon={Building2} label="RT aktif" value={c.active_tenants}>dari {c.total_tenants} RT terdaftar</StatCard>
        <StatCard icon={ClipboardCheck} label="Perlu tindakan" value={c.pending_registrations + (c.awaiting_confirmation > c.pending_registrations ? c.awaiting_confirmation - c.pending_registrations : 0)}>
          {c.pending_registrations} pendaftaran, {c.awaiting_confirmation} bukti transfer menunggu
        </StatCard>
      </div>

      <div className="grid gap-4 sm:grid-cols-3">
        <StatCard icon={Wallet} label="Saldo tersedia" value={rupiah(c.balance ?? 0)}>Uang masuk dikurangi penarikan</StatCard>
        <StatCard icon={ArrowUpRight} label="Total penarikan" value={rupiah(c.withdrawn_total ?? 0)}>Dicatat di menu Transaksi</StatCard>
        <StatCard icon={ArrowUpRight} label="Penarikan bulan ini" value={rupiah(c.withdrawn_month ?? 0)}>
          <Link to="/admin/transaksi" className="font-semibold text-teal-700 hover:underline dark:text-teal-400">Lihat transaksi</Link>
        </StatCard>
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        <div className={`${card} lg:col-span-2`}>
          <SectionHead title="Tren Pendapatan (6 Bulan Terakhir)" />
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={data.chart} margin={{ top: 5, right: 8, left: 0, bottom: 0 }}>
                <defs>
                  <linearGradient id="adminRev" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#0f766e" stopOpacity={0.3} />
                    <stop offset="95%" stopColor="#0f766e" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e2e8f0" />
                <XAxis dataKey="month" axisLine={false} tickLine={false} tick={{ fontSize: 12, fill: '#94a3b8' }} />
                <YAxis axisLine={false} tickLine={false} width={56} tick={{ fontSize: 12, fill: '#94a3b8' }} tickFormatter={(v: any) => short(Number(v))} />
                <Tooltip formatter={(v: any) => [rupiah(Number(v)), 'Pendapatan']} />
                <Area type="monotone" dataKey="revenue" stroke="#0f766e" strokeWidth={2} fill="url(#adminRev)" />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className={card}>
          <SectionHead title="Pendapatan per Paket" />
          {data.by_plan.length === 0 ? (
            <p className="text-sm text-slate-500">Belum ada pembayaran lunas.</p>
          ) : (
            <div className="space-y-4">
              {data.by_plan.map((p: any) => (
                <div key={p.name}>
                  <div className="mb-1 flex justify-between text-sm">
                    <span className="font-semibold text-slate-700 dark:text-slate-200">{p.name}</span>
                    <span className="text-slate-500">{rupiah(p.total)}</span>
                  </div>
                  <div className="h-2 rounded-full bg-slate-100 dark:bg-slate-800">
                    <div className="h-2 rounded-full bg-teal-700" style={{ width: `${Math.max(4, (p.total / maxPlan) * 100)}%` }} />
                  </div>
                  <p className="mt-1 text-xs text-slate-400">{p.count} pembayaran</p>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <div className={card}>
          <SectionHead title="Perlu Tindakan" to="/admin/pendaftaran" />
          {data.actions.length === 0 ? (
            <p className="text-sm text-slate-500">Tidak ada yang menunggu. Semua sudah diproses.</p>
          ) : (
            <ul className="divide-y divide-slate-100 dark:divide-slate-800">
              {data.actions.map((a: any, i: number) => (
                <li key={i}>
                  <Link to={a.to} className="flex items-center justify-between gap-3 py-3 hover:opacity-80">
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold text-slate-800 dark:text-white">{a.title}</p>
                      <p className="truncate text-xs text-slate-500">{a.sub}</p>
                    </div>
                    <span className={`shrink-0 rounded-full px-2.5 py-1 text-xs font-semibold ${payTag[a.pay]?.cls}`}>
                      {payTag[a.pay]?.label}
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className={card}>
          <SectionHead title="Langganan Segera Berakhir (30 Hari)" to="/admin/langganan" />
          {data.expiring.length === 0 ? (
            <p className="text-sm text-slate-500">Tidak ada langganan yang berakhir dalam 30 hari ke depan.</p>
          ) : (
            <ul className="divide-y divide-slate-100 dark:divide-slate-800">
              {data.expiring.map((s: any) => (
                <li key={s.id} className="flex items-center justify-between gap-3 py-3">
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold text-slate-800 dark:text-white">{s.tenant}</p>
                    <p className="truncate text-xs text-slate-500">{s.plan} · berakhir {fmtDate(s.ends_at)}</p>
                  </div>
                  <span className={`inline-flex shrink-0 items-center rounded-full px-2.5 py-1 text-xs font-semibold ${s.days_left <= 7 ? 'bg-red-100 text-red-700' : 'bg-amber-100 text-amber-700'}`}>
                    <Clock size={12} className="mr-1" />
                    {s.days_left <= 0 ? 'Hari ini' : `${s.days_left} hari lagi`}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>

      <div className={card}>
        <SectionHead title="Pendaftaran Terbaru" to="/admin/pendaftaran" />
        {data.recent.length === 0 ? (
          <p className="text-sm text-slate-500">Belum ada pendaftaran.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="text-xs uppercase tracking-wide text-slate-400">
                <tr>
                  <th className="pb-2 font-semibold">Tanggal</th>
                  <th className="pb-2 font-semibold">Organisasi</th>
                  <th className="pb-2 font-semibold">Paket</th>
                  <th className="pb-2 font-semibold">Pendaftaran</th>
                  <th className="pb-2 font-semibold">Pembayaran</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {data.recent.map((r: any) => (
                  <tr key={r.id}>
                    <td className="py-3 text-slate-500">{fmtDate(r.at)}</td>
                    <td className="py-3">
                      <p className="font-semibold text-slate-800 dark:text-white">{r.organization}</p>
                      <p className="text-xs text-slate-400">{r.rt}</p>
                    </td>
                    <td className="py-3 text-slate-600 dark:text-slate-300">{r.plan}</td>
                    <td className="py-3"><span className={`rounded-full px-2.5 py-1 text-xs font-semibold ${regTag[r.status]?.cls}`}>{regTag[r.status]?.label}</span></td>
                    <td className="py-3"><span className={`rounded-full px-2.5 py-1 text-xs font-semibold ${payTag[r.pay]?.cls}`}>{payTag[r.pay]?.label}</span></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <div className="grid gap-4 sm:grid-cols-3">
        <div className={card}>
          <p className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-slate-500"><Building2 size={16} /> Total RT terdaftar</p>
          <p className="mt-2 text-2xl font-extrabold text-slate-800 dark:text-white">{c.total_tenants}</p>
        </div>
        <div className={card}>
          <p className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-slate-500"><BadgeCheck size={16} /> Langganan kedaluwarsa</p>
          <p className="mt-2 text-2xl font-extrabold text-slate-800 dark:text-white">{c.expired_subscriptions}</p>
        </div>
        <div className={card}>
          <p className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-slate-500"><ClipboardCheck size={16} /> Pendaftaran ditolak</p>
          <p className="mt-2 text-2xl font-extrabold text-slate-800 dark:text-white">{c.rejected_registrations}</p>
        </div>
      </div>
    </div>
  );
}
