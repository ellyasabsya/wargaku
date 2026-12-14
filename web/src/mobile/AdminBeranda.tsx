import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Area, AreaChart, ResponsiveContainer, Tooltip, XAxis } from 'recharts';
import { ArrowUpRight, BadgeCheck, Building2, ChevronRight, ClipboardCheck, Clock, TrendingDown, TrendingUp, Wallet, XCircle } from 'lucide-react';
import { api } from '../lib/api';

const display = { fontFamily: "'Bricolage Grotesque', 'Plus Jakarta Sans', sans-serif" };
const rupiah = (n: number) => 'Rp ' + Math.round(n || 0).toLocaleString('id-ID');
const fmtDate = (d?: string | null) => (d ? new Date(d).toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric' }) : '-');
const kartu = 'rounded-2xl border border-slate-200 bg-white p-4';

const payTag: Record<string, { label: string; cls: string }> = {
  paid: { label: 'Lunas', cls: 'bg-emerald-100 text-emerald-700' },
  waiting: { label: 'Menunggu konfirmasi', cls: 'bg-blue-100 text-blue-700' },
  unpaid: { label: 'Belum bayar', cls: 'bg-slate-200 text-slate-600' },
};
const regTag: Record<string, { label: string; cls: string }> = {
  pending: { label: 'Menunggu', cls: 'bg-amber-100 text-amber-700' },
  approved: { label: 'Disetujui', cls: 'bg-emerald-100 text-emerald-700' },
  rejected: { label: 'Ditolak', cls: 'bg-red-100 text-red-700' },
};

function Kecil({ Ikon, t, v, sub, warna = 'text-slate-900' }: { Ikon: any; t: string; v: string | number; sub?: string; warna?: string }) {
  return (
    <div className={kartu}>
      <p className="flex items-center gap-1.5 text-xs font-semibold text-slate-500"><Ikon size={15} className="shrink-0" /><span className="truncate">{t}</span></p>
      <p className={`mt-2 truncate text-xl font-extrabold tabular-nums ${warna}`} style={display}>{v}</p>
      {sub && <p className="mt-0.5 truncate text-xs text-slate-400">{sub}</p>}
    </div>
  );
}

function Judul({ t, to, label = 'Lihat semua', lencana }: { t: string; to?: string; label?: string; lencana?: number }) {
  return (
    <div className="mb-3 flex items-center justify-between gap-3">
      <h2 className="flex items-center gap-2 text-base font-extrabold text-slate-900" style={display}>
        {t}
        {!!lencana && <span className="rounded-full bg-red-500 px-2 py-0.5 text-xs font-bold text-white">{lencana}</span>}
      </h2>
      {to && <Link to={to} className="flex min-h-9 items-center text-sm font-semibold text-teal-700">{label}<ChevronRight size={16} /></Link>}
    </div>
  );
}

// Dashboard admin untuk HP. Data dan alamat API sama dengan versi desktop.
export default function AdminBeranda() {
  const [data, setData] = useState<any>(null);
  const [error, setError] = useState(false);

  useEffect(() => {
    api.get('/admin/dashboard').then((res) => setData(res.data)).catch(() => setError(true));
  }, []);

  if (error) return <p className="py-10 text-center text-sm text-red-600">Data dashboard gagal dimuat. Tarik ke bawah atau muat ulang halaman.</p>;
  if (!data) return <p className="py-10 text-center text-sm text-slate-400">Memuat dashboard...</p>;

  const c = data.cards;
  const perlu = c.pending_registrations + (c.awaiting_confirmation > c.pending_registrations ? c.awaiting_confirmation - c.pending_registrations : 0);
  const maxPlan = Math.max(1, ...(data.by_plan || []).map((p: any) => p.total));
  const naik = c.revenue_change !== null && c.revenue_change >= 0;

  return (
    <div className="space-y-4">
      <section className="relative overflow-hidden rounded-3xl bg-[#06302f] p-5 text-white shadow-lg shadow-teal-900/20">
        <div className="pointer-events-none absolute -right-12 -top-12 h-44 w-44 rounded-full bg-amber-400/25 blur-[60px]" />
        <p className="relative flex items-center gap-2 text-sm text-teal-100"><Wallet size={16} /> Pendapatan bulan ini</p>
        <p className="relative mt-1 text-[2rem] font-extrabold leading-tight tabular-nums" style={display}>{rupiah(c.revenue_month)}</p>
        <div className="relative mt-3">
          {c.revenue_change === null ? (
            <span className="text-sm text-teal-100/80">Belum ada pembanding bulan lalu</span>
          ) : (
            <span className={`inline-flex items-center gap-1 rounded-full px-3 py-1 text-sm font-bold ${naik ? 'bg-emerald-400/20 text-emerald-200' : 'bg-red-400/20 text-red-200'}`}>
              {naik ? <TrendingUp size={15} /> : <TrendingDown size={15} />}
              {c.revenue_change > 0 ? '+' : ''}{c.revenue_change}% dari bulan lalu
            </span>
          )}
        </div>
      </section>

      <div className="grid grid-cols-2 gap-3">
        <Kecil Ikon={Wallet} t="Saldo tersedia" v={rupiah(c.balance ?? 0)} sub="Masuk dikurangi penarikan" warna="text-teal-700" />
        <Kecil Ikon={ArrowUpRight} t="Total penarikan" v={rupiah(c.withdrawn_total ?? 0)} sub={`Bulan ini ${rupiah(c.withdrawn_month ?? 0)}`} />
        <Kecil Ikon={Wallet} t="Total pendapatan" v={rupiah(c.revenue_total)} sub="Semua pembayaran lunas" />
        <Kecil Ikon={Building2} t="RT aktif" v={c.active_tenants} sub={`dari ${c.total_tenants} RT terdaftar`} />
        <Kecil Ikon={BadgeCheck} t="Langganan berakhir" v={c.expired_subscriptions} sub="Sudah kedaluwarsa" warna={c.expired_subscriptions > 0 ? 'text-amber-600' : 'text-slate-900'} />
        <Kecil Ikon={XCircle} t="Pendaftaran ditolak" v={c.rejected_registrations} />
      </div>

      <section className={kartu}>
        <Judul t="Perlu tindakan" to="/admin/pendaftaran" lencana={perlu} />
        <p className="-mt-2 mb-3 text-xs text-slate-500">{c.pending_registrations} pendaftaran, {c.awaiting_confirmation} bukti transfer menunggu</p>
        {(data.actions || []).length === 0 ? (
          <p className="flex items-center justify-center gap-2 py-3 text-sm text-slate-500"><ClipboardCheck size={18} className="text-emerald-600" /> Semua sudah diproses.</p>
        ) : (
          <ul className="space-y-2">
            {data.actions.map((a: any, i: number) => (
              <li key={i}>
                <Link to={a.to} className="flex min-h-14 items-center gap-3 rounded-xl border border-slate-200 px-3 py-2 active:bg-slate-50">
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-semibold">{a.title}</p>
                    <p className="truncate text-xs text-slate-500">{a.sub}</p>
                    {payTag[a.pay] && <span className={`mt-1 inline-block rounded-full px-2 py-0.5 text-xs font-semibold ${payTag[a.pay].cls}`}>{payTag[a.pay].label}</span>}
                  </div>
                  <ChevronRight size={18} className="shrink-0 text-slate-400" />
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className={kartu}>
        <Judul t="Tren pendapatan" />
        <p className="-mt-2 mb-2 text-xs text-slate-500">6 bulan terakhir</p>
        {(data.chart || []).length === 0 ? <p className="py-8 text-center text-sm text-slate-400">Belum ada data.</p> : (
          <div className="-mx-1 h-36">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={data.chart} margin={{ top: 4, right: 8, left: 8, bottom: 0 }}>
                <defs>
                  <linearGradient id="adminRevM" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#0f766e" stopOpacity={0.3} />
                    <stop offset="95%" stopColor="#0f766e" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <XAxis dataKey="month" axisLine={false} tickLine={false} tick={{ fill: '#94a3b8', fontSize: 12 }} />
                <Tooltip formatter={(v: any) => [rupiah(Number(v)), 'Pendapatan']} contentStyle={{ borderRadius: 12, border: 'none', fontSize: 12 }} />
                <Area type="monotone" dataKey="revenue" stroke="#0f766e" strokeWidth={2} fill="url(#adminRevM)" />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        )}
      </section>

      <section className={kartu}>
        <Judul t="Langganan segera berakhir" to="/admin/langganan" />
        <p className="-mt-2 mb-3 text-xs text-slate-500">Dalam 30 hari ke depan</p>
        {(data.expiring || []).length === 0 ? (
          <p className="py-2 text-center text-sm text-slate-500">Tidak ada yang berakhir dalam 30 hari.</p>
        ) : (
          <ul className="divide-y divide-slate-100">
            {data.expiring.map((s: any) => (
              <li key={s.id} className="flex items-center justify-between gap-3 py-3 first:pt-0 last:pb-0">
                <div className="min-w-0">
                  <p className="truncate text-sm font-semibold">{s.tenant}</p>
                  <p className="truncate text-xs text-slate-500">{s.plan} · {fmtDate(s.ends_at)}</p>
                </div>
                <span className={`inline-flex shrink-0 items-center gap-1 rounded-full px-2.5 py-1 text-xs font-semibold ${s.days_left <= 7 ? 'bg-red-100 text-red-700' : 'bg-amber-100 text-amber-700'}`}>
                  <Clock size={12} />{s.days_left <= 0 ? 'Hari ini' : `${s.days_left} hari`}
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className={kartu}>
        <Judul t="Pendaftaran terbaru" to="/admin/pendaftaran" />
        {(data.recent || []).length === 0 ? <p className="py-2 text-center text-sm text-slate-500">Belum ada pendaftaran.</p> : (
          <ul className="divide-y divide-slate-100">
            {data.recent.slice(0, 5).map((r: any) => (
              <li key={r.id} className="flex items-start justify-between gap-3 py-3 first:pt-0 last:pb-0">
                <div className="min-w-0">
                  <p className="truncate text-sm font-semibold">{r.organization}</p>
                  <p className="truncate text-xs text-slate-500">{r.rt} · {r.plan}</p>
                  <p className="text-xs text-slate-400">{fmtDate(r.at)}</p>
                </div>
                <div className="flex shrink-0 flex-col items-end gap-1">
                  {regTag[r.status] && <span className={`rounded-full px-2 py-0.5 text-xs font-semibold ${regTag[r.status].cls}`}>{regTag[r.status].label}</span>}
                  {payTag[r.pay] && <span className={`rounded-full px-2 py-0.5 text-xs font-semibold ${payTag[r.pay].cls}`}>{payTag[r.pay].label}</span>}
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className={kartu}>
        <Judul t="Pendapatan per paket" />
        {(data.by_plan || []).length === 0 ? <p className="py-2 text-center text-sm text-slate-500">Belum ada pembayaran lunas.</p> : (
          <div className="space-y-4">
            {data.by_plan.map((p: any) => (
              <div key={p.name}>
                <div className="mb-1 flex justify-between gap-3 text-sm">
                  <span className="truncate font-semibold text-slate-700">{p.name}</span>
                  <span className="shrink-0 tabular-nums text-slate-500">{rupiah(p.total)}</span>
                </div>
                <div className="h-2 rounded-full bg-slate-100"><div className="h-2 rounded-full bg-teal-700" style={{ width: `${Math.max(4, (p.total / maxPlan) * 100)}%` }} /></div>
                <p className="mt-1 text-xs text-slate-400">{p.count} pembayaran</p>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
