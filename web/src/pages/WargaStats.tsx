import { useEffect, useState } from 'react';
import { api } from '../lib/api';

type Item = { label: string; count: number };
const COLORS = ['#0f766e', '#f59e0b', '#6366f1', '#ef4444', '#06b6d4', '#a855f7'];
const GREY = '#cbd5e1';
const colorOf = (label: string, i: number) => (label === 'Belum diisi' ? GREY : COLORS[i % COLORS.length]);

function Box({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 shadow-sm p-4">
      <p className="text-base font-semibold text-slate-800 dark:text-white mb-3">{title}</p>
      {children}
    </div>
  );
}

function Num({ label, value, sub, tone = 'text-slate-800 dark:text-white' }: { label: string; value: number; sub?: string; tone?: string }) {
  return (
    <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 shadow-sm p-4">
      <p className="text-xs font-semibold text-slate-500 dark:text-slate-400">{label}</p>
      <p className={`mt-1 text-2xl font-bold ${tone}`}>{value}</p>
      {sub && <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">{sub}</p>}
    </div>
  );
}

function Donut({ data }: { data: Item[] }) {
  const total = data.reduce((a, d) => a + d.count, 0);
  const r = 38;
  const C = 2 * Math.PI * r;
  let acc = 0;
  return (
    <div className="flex items-center gap-4">
      <svg viewBox="0 0 100 100" className="w-24 h-24 sm:w-28 sm:h-28 shrink-0 -rotate-90">
        <circle cx="50" cy="50" r={r} fill="none" stroke="#e2e8f0" strokeWidth="14" />
        {total > 0 && data.map((d, i) => {
          const len = (d.count / total) * C;
          const el = (
            <circle key={d.label} cx="50" cy="50" r={r} fill="none" stroke={colorOf(d.label, i)} strokeWidth="14"
              strokeDasharray={`${len} ${C - len}`} strokeDashoffset={-acc} />
          );
          acc += len;
          return el;
        })}
      </svg>
      <ul className="text-sm space-y-1 min-w-0 flex-1">
        {data.map((d, i) => (
          <li key={d.label} className="flex items-center gap-2">
            <span className="w-2.5 h-2.5 rounded-full shrink-0" style={{ background: colorOf(d.label, i) }} />
            <span className="text-slate-600 dark:text-slate-300 truncate">{d.label}</span>
            <span className="ml-auto whitespace-nowrap font-semibold text-slate-800 dark:text-white pl-2">
              {d.count}{total > 0 && <span className="font-normal text-xs text-slate-400"> ({Math.round((d.count / total) * 100)}%)</span>}
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}

function Bars({ data }: { data: Item[] }) {
  const max = Math.max(1, ...data.map((d) => d.count));
  return (
    <div className="space-y-2">
      {data.map((d, i) => (
        <div key={d.label}>
          <div className="flex justify-between text-sm mb-0.5">
            <span className="text-slate-600 dark:text-slate-300">{d.label}</span>
            <span className="font-semibold text-slate-800 dark:text-white">{d.count}</span>
          </div>
          <div className="h-2 rounded-full bg-slate-100 dark:bg-slate-800">
            <div className="h-2 rounded-full" style={{ width: `${(d.count / max) * 100}%`, background: colorOf(d.label, i) }} />
          </div>
        </div>
      ))}
    </div>
  );
}

export default function WargaStats({ refreshKey = 0 }: { refreshKey?: number }) {
  const [s, setS] = useState<any>(null);

  useEffect(() => {
    api.get('/households/stats').then((r) => setS(r.data)).catch(() => setS(null));
  }, [refreshKey]);

  if (!s) return null;
  const inc = s.incomplete;
  const warn = inc.kk_no_number + inc.kk_no_member + inc.no_housing + inc.no_ktp;

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <Num label="Jumlah KK" value={s.households} />
        <Num label="Warga aktif" value={s.residents} sub={`${s.wna} WNA`} />
        <Num label="Di luar daerah" value={s.away} sub="Belajar, bekerja, dinas" tone="text-indigo-600" />
        <Num label="Pindah / meninggal" value={s.moved_month + s.died_month} sub={`${s.moved_month} pindah, ${s.died_month} meninggal bulan ini`} tone="text-amber-600" />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
        <Box title="Status tempat tinggal"><Donut data={s.housing} /></Box>
        <Box title="Status KTP"><Donut data={s.ktp} /></Box>
        <Box title="Jenis kelamin"><Donut data={s.gender} /></Box>
        <Box title="Kelompok umur"><Bars data={s.ages} /></Box>
        <Box title="Status warga di RT (Pindah dan Meninggal tidak dihitung aktif)"><Bars data={s.status} /></Box>
        <Box title="Kelengkapan data">
          {warn === 0 ? (
            <p className="text-sm text-emerald-600 font-semibold">Semua data sudah lengkap.</p>
          ) : (
            <ul className="text-sm space-y-1.5 text-slate-600 dark:text-slate-300">
              {inc.kk_no_number > 0 && <li><b className="text-amber-600">{inc.kk_no_number}</b> KK belum punya nomor</li>}
              {inc.kk_no_member > 0 && <li><b className="text-amber-600">{inc.kk_no_member}</b> KK belum punya anggota</li>}
              {inc.no_housing > 0 && <li><b className="text-amber-600">{inc.no_housing}</b> warga belum diisi status tempat tinggal</li>}
              {inc.no_ktp > 0 && <li><b className="text-amber-600">{inc.no_ktp}</b> warga belum diisi status KTP</li>}
            </ul>
          )}
        </Box>
      </div>
    </div>
  );
}
