import { useEffect, useState } from 'react';
import { Download, Printer } from 'lucide-react';
import { api } from '../lib/api';

const rp = (n: number) => (n < 0 ? '-' : '') + 'Rp ' + Math.abs(Number(n) || 0).toLocaleString('id-ID');
const card = 'rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900';
const inp = 'rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-800 dark:border-slate-700 dark:bg-slate-800 dark:text-white';
const btn = 'inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200';
const th = 'px-4 py-3 text-xs font-semibold text-slate-500';
const ym = (y: number, m: number) => new Date(y, m, 1).toLocaleDateString('sv-SE').slice(0, 7);
const longM = (p: string) => new Date(Number(p.slice(0, 4)), Number(p.slice(5)) - 1, 1).toLocaleDateString('id-ID', { month: 'long', year: 'numeric' });
const shortM = (p: string) => new Date(Number(p.slice(0, 4)), Number(p.slice(5)) - 1, 1).toLocaleDateString('id-ID', { month: 'short', year: '2-digit' });
const rangeLabel = (a: string, b: string) => (a === b ? longM(a) : `${longM(a)} sampai ${longM(b)}`);
const tgl = (d: string) => String(d).slice(0, 10).split('-').reverse().join('/');

const now = new Date();
const Y = now.getFullYear(), M = now.getMonth();
const PRESET: Record<string, [string, string]> = {
  bulan_ini: [ym(Y, M), ym(Y, M)],
  bulan_lalu: [ym(Y, M - 1), ym(Y, M - 1)],
  tiga: [ym(Y, M - 2), ym(Y, M)],
  enam: [ym(Y, M - 5), ym(Y, M)],
  tahun_ini: [ym(Y, 0), ym(Y, M)],
  tahun_lalu: [ym(Y - 1, 0), ym(Y - 1, 11)],
};
const PRESET_NAME: [string, string][] = [
  ['bulan_ini', 'Bulan ini'], ['bulan_lalu', 'Bulan lalu'], ['tiga', '3 bulan terakhir'], ['enam', '6 bulan terakhir'],
  ['tahun_ini', 'Tahun ini'], ['tahun_lalu', 'Tahun lalu'], ['custom', 'Pilih sendiri'],
];

const unduh = (nama: string, rows: (string | number)[][]) => {
  const body = rows.map((r) => r.map((c) => {
    const s = String(c ?? '');
    return /[";\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
  }).join(';')).join('\r\n');
  const url = URL.createObjectURL(new Blob(['\ufeff' + body], { type: 'text/csv;charset=utf-8' }));
  const a = document.createElement('a');
  a.href = url; a.download = nama; a.click();
  URL.revokeObjectURL(url);
};

const Stat = ({ t, v, c = 'text-slate-900 dark:text-white', children }: { t: string; v: string; c?: string; children?: any }) => (
  <div className={`${card} p-4`}>
    <p className="text-xs text-slate-500">{t}</p>
    <p className={`mt-1 text-2xl font-bold tabular-nums ${c}`}>{v}</p>
    {children}
  </div>
);
const Judul = ({ t, d }: { t: string; d?: string }) => (
  <div className="pt-2"><h3 className="font-bold text-slate-800 dark:text-white text-base">{t}</h3>{d && <p className="text-xs text-slate-500">{d}</p>}</div>
);
const Badge = ({ tone, children }: { tone: 'ok' | 'bad' | 'warn'; children: any }) => (
  <span className={`inline-block whitespace-nowrap rounded-full px-2.5 py-1 text-xs font-semibold ${tone === 'ok' ? 'bg-emerald-50 text-emerald-700' : tone === 'bad' ? 'bg-red-50 text-red-700' : 'bg-amber-50 text-amber-700'}`}>{children}</span>
);

const Ringkas = ({ judul, nilai, ket, baris, children }: { judul: string; nilai: string; ket: string; baris: [string, string, string][]; children?: any }) => (
  <div className="rounded-2xl bg-teal-700 p-5 text-white print:hidden">
    <p className="text-sm text-teal-100">{judul} · {ket}</p>
    <p className="mt-1 text-3xl font-bold tabular-nums">{nilai}</p>
    {children}
    <dl className="mt-4 space-y-1 border-t border-teal-600 pt-3 text-sm">
      {baris.map(([k, v]) => <div key={k} className="flex justify-between gap-3"><dt className="text-teal-100">{k}</dt><dd className="font-bold tabular-nums">{v}</dd></div>)}
    </dl>
  </div>
);
const daftar = `${card} divide-y divide-slate-100 !rounded-2xl print:hidden dark:divide-slate-800`;
const kosong = 'px-4 py-8 text-center text-sm text-slate-400';

export default function Laporan() {
  const [tab, setTab] = useState<'ledger' | 'dues'>('ledger');
  const [preset, setPreset] = useState('bulan_ini');
  const [range, setRange] = useState<[string, string]>(PRESET.bulan_ini);
  const [raw, setData] = useState<any>(null);
  const data = raw && raw._tab === tab ? raw : null;
  const [err, setErr] = useState('');
  const [onlyArrears, setOnlyArrears] = useState(false);
  const [from, to] = range;

  useEffect(() => {
    let dead = false;
    setData(null); setErr('');
    if (from > to) { setErr('Bulan awal harus sebelum bulan akhir.'); return; }
    api.get(`/cash/report/${tab}`, { params: { from, to } })
      .then((r) => !dead && setData({ ...r.data, _tab: tab }))
      .catch((e) => !dead && setErr(e.response?.data?.message || 'Gagal memuat laporan.'));
    return () => { dead = true; };
  }, [tab, from, to]);

  const pick = (k: string) => { setPreset(k); if (k !== 'custom') setRange(PRESET[k]); };
  const label = rangeLabel(from, to);
  const file = `${tab === 'ledger' ? 'laporan-keuangan' : 'rekap-penagihan'}-${from}-${to}.csv`;

  const download = () => {
    if (!data) return;
    if (tab === 'ledger') {
      unduh(file, [
        ['LAPORAN KEUANGAN RT'], ['Periode', label], [],
        ['Saldo awal', data.opening], ['Total masuk', data.in], ['Total keluar', data.out], ['Saldo akhir', data.closing], [],
        ['REKAP PER DANA'], ['Dana', 'Saldo awal', 'Penerimaan', 'Pengeluaran', 'Saldo akhir'],
        ...data.funds.map((f: any) => [f.name, f.opening, f.in, f.out, f.closing]), [],
        ['BUKU KAS'], ['Tanggal', 'No. Bukti', 'Uraian', 'Metode', 'Petugas', 'Debit (masuk)', 'Kredit (keluar)', 'Saldo', 'Status'],
        ['', '', 'Saldo awal', '', '', '', '', data.opening, ''],
        ...data.entries.map((x: any) => [tgl(x.date), x.no_bukti, x.note, x.method === 'transfer' ? 'Transfer' : 'Tunai', x.collector || '',
          x.type === 'in' ? Number(x.amount) : '', x.type === 'out' ? Number(x.amount) : '', x.saldo ?? '', x.voided_at ? 'Dibatalkan: ' + (x.void_reason || '') : '']),
        ['', '', 'Jumlah dan saldo akhir', '', '', data.in, data.out, data.closing, ''],
      ]);
    } else {
      unduh(file, [
        ['REKAP PENAGIHAN IURAN'], ['Periode', label], [],
        ['Total tagihan', data.total_due], ['Terkumpul', data.total_paid], ['Tunggakan', data.arrears], ['Persen lunas', data.percent + '%'], [],
        ['No. Rumah', 'Nama', 'Alamat', ...data.months.map((p: string) => 'Tunggakan ' + shortM(p)), 'Total tagihan', 'Total dibayar', 'Tunggakan'],
        ...data.rows.map((r: any) => [r.house_no || '', r.name, r.address,
          ...data.months.map((p: string) => (r.months[p] ? r.months[p].due - r.months[p].paid : 0)), r.due, r.paid, r.due - r.paid]), [],
        ['REKAP PER JENIS IURAN'], ['Iuran', 'Tagihan', 'Terkumpul', 'Tunggakan'],
        ...data.types.map((t: any) => [t.name, t.due, t.paid, t.due - t.paid]),
      ]);
    }
  };

  const rows = data && tab === 'dues' ? data.rows.filter((r: any) => !onlyArrears || r.due > r.paid) : [];
  const single = data && tab === 'dues' && data.months.length === 1;

  return (
    <div id="laporan" className="space-y-4">
      <style>{`@media print { body * { visibility: hidden; } #laporan, #laporan * { visibility: visible; } #laporan { position: absolute; left: 0; top: 0; width: 100%; max-width: none; } .no-print { display: none !important; } @page { size: A4 landscape; margin: 12mm; } }`}</style>

      <div className="no-print grid grid-cols-2 gap-1 rounded-2xl bg-slate-100 p-1 dark:bg-slate-800">
        {([['ledger', 'Keuangan'], ['dues', 'Penagihan']] as const).map(([k, v]) => (
          <button key={k} onClick={() => setTab(k)} aria-pressed={tab === k} className={`min-h-11 rounded-xl text-sm font-bold ${tab === k ? 'bg-white text-teal-800 shadow-sm dark:bg-slate-900 dark:text-teal-400' : 'text-slate-500'}`}>{v}</button>
        ))}
      </div>

      <div className="no-print space-y-2">
        <select aria-label="Periode" className={`${inp} min-h-12 w-full !rounded-xl !text-base`} value={preset} onChange={(e) => pick(e.target.value)}>
          {PRESET_NAME.map(([k, v]) => <option key={k} value={k}>{v}</option>)}
        </select>
        {preset === 'custom' && (
          <div className="grid grid-cols-2 gap-2">
            <label className="text-xs text-slate-500">Dari<input type="month" className={`${inp} mt-1 min-h-12 w-full min-w-0 !text-base`} value={from} max={to} onChange={(e) => e.target.value && setRange([e.target.value, to])} /></label>
            <label className="text-xs text-slate-500">Sampai<input type="month" className={`${inp} mt-1 min-h-12 w-full min-w-0 !text-base`} value={to} min={from} onChange={(e) => e.target.value && setRange([from, e.target.value])} /></label>
          </div>
        )}
      </div>

      <div className="hidden print:block">
        <h2 className="text-base font-bold">{tab === 'ledger' ? 'Laporan Keuangan' : 'Rekap Penagihan Iuran'}</h2>
        <p className="text-sm">{label}</p>
      </div>

      {err && <p className={`${card} p-5 text-center text-sm text-red-600`}>{err}</p>}
      {!err && !data && <p className="text-sm text-slate-500">Memuat...</p>}

      {data && tab === 'ledger' && (
        <>
          <Ringkas judul="Saldo akhir" ket={label} nilai={rp(data.closing)}
            baris={[['Saldo awal', rp(data.opening), ''], ['Total masuk', rp(data.in), ''], ['Total keluar', rp(data.out), '']]} />
          <div className="hidden gap-3 print:grid print:grid-cols-4">
            <Stat t="Saldo awal" v={rp(data.opening)} />
            <Stat t="Total masuk" v={rp(data.in)} c="text-emerald-600" />
            <Stat t="Total keluar" v={rp(data.out)} c="text-red-600" />
            <Stat t="Saldo akhir" v={rp(data.closing)} />
          </div>

          {data.funds.length > 0 && (
            <>
              <Judul t="Ringkasan per dana" d="Uang masuk dan keluar dikelompokkan menurut jenis dana." />
              <div className={daftar}>
                {data.funds.map((f: any) => (
                  <div key={f.id} className="px-4 py-3 text-sm tabular-nums">
                    <p className="flex justify-between gap-3 font-bold capitalize"><span>{f.name}</span><span>{rp(f.closing)}</span></p>
                    <p className="mt-0.5 text-xs text-slate-500">Awal {rp(f.opening)} · <span className="text-emerald-600">Masuk {rp(f.in)}</span> · <span className="text-red-600">Keluar {rp(f.out)}</span></p>
                  </div>
                ))}
              </div>
              <div className={`${card} hidden overflow-x-auto print:block`}>
                <table className="w-full text-sm tabular-nums text-slate-700 dark:text-slate-200">
                  <thead className="bg-slate-50 dark:bg-slate-800/50"><tr>{['Dana', 'Saldo awal', 'Masuk', 'Keluar', 'Saldo akhir'].map((h, i) => <th key={h} className={`${th} ${i ? 'text-right' : 'text-left'}`}>{h}</th>)}</tr></thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800">{data.funds.map((f: any) => (
                    <tr key={f.id}><td className="px-4 py-3 font-semibold capitalize">{f.name}</td><td className="px-4 text-right">{rp(f.opening)}</td><td className="px-4 text-right text-emerald-600">{rp(f.in)}</td><td className="px-4 text-right text-red-600">{rp(f.out)}</td><td className="px-4 text-right font-bold">{rp(f.closing)}</td></tr>
                  ))}</tbody>
                </table>
              </div>
            </>
          )}

          <Judul t="Catatan transaksi" d="Urut dari tanggal terlama, lengkap dengan saldo berjalan." />
          <div className={daftar}>
            {data.entries.length === 0 && <p className={kosong}>Belum ada transaksi pada periode ini.</p>}
            {data.entries.map((x: any) => (
              <div key={x.id} className={`flex gap-3 px-4 py-3 tabular-nums ${x.voided_at ? 'text-slate-400' : ''}`}>
                <div className="min-w-0 flex-1">
                  <p className={`break-words text-sm font-semibold ${x.voided_at ? 'line-through' : ''}`}>{x.note}</p>
                  <p className="text-xs text-slate-500">{tgl(x.date)} · {x.method === 'transfer' ? 'Transfer' : 'Tunai'}{x.collector ? ` · ${x.collector}` : ''}</p>
                  <p className="text-xs text-slate-400">{x.no_bukti}</p>
                  {x.voided_at && <p className="text-xs text-red-600">Dibatalkan: {x.void_reason}</p>}
                </div>
                <div className="shrink-0 text-right">
                  <p className={`text-sm font-bold ${x.voided_at ? 'line-through' : x.type === 'in' ? 'text-emerald-600' : 'text-red-600'}`}>{x.type === 'in' ? '+' : '-'}{rp(Number(x.amount))}</p>
                  {x.saldo != null && <p className="text-xs text-slate-500">Saldo {rp(x.saldo)}</p>}
                </div>
              </div>
            ))}
          </div>
          <div className={`${card} hidden overflow-x-auto print:block`}>
            <table className="w-full text-sm tabular-nums text-slate-700 dark:text-slate-200">
              <thead className="bg-slate-50 dark:bg-slate-800/50"><tr>{['Tanggal', 'No. Bukti', 'Uraian', 'Masuk (Debit)', 'Keluar (Kredit)', 'Saldo'].map((h, i) => <th key={h} className={`${th} ${i > 2 ? 'text-right' : 'text-left'}`}>{h}</th>)}</tr></thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                <tr className="bg-slate-50/60 text-slate-500 dark:bg-slate-800/30"><td colSpan={5} className="px-4 py-3 font-semibold">Saldo awal</td><td className="px-4 text-right font-semibold">{rp(data.opening)}</td></tr>
                {data.entries.length === 0 && <tr><td colSpan={6} className="px-4 py-10 text-center text-slate-400">Belum ada transaksi pada periode ini.</td></tr>}
                {data.entries.map((x: any) => (
                  <tr key={x.id} className={x.voided_at ? 'text-slate-400 line-through' : 'hover:bg-slate-50/60 dark:hover:bg-slate-800/30'}>
                    <td className="whitespace-nowrap px-4 py-3">{tgl(x.date)}</td>
                    <td className="whitespace-nowrap px-4 text-slate-500">{x.no_bukti}</td>
                    <td className="px-4 py-3">{x.note}<p className="text-xs text-slate-400">{x.method === 'transfer' ? 'Transfer' : 'Tunai'}{x.collector ? `, petugas ${x.collector}` : ''}{x.voided_at ? `, dibatalkan: ${x.void_reason}` : ''}</p></td>
                    <td className={`whitespace-nowrap px-4 text-right ${x.type === 'in' && !x.voided_at ? 'font-semibold text-emerald-600' : 'text-slate-300'}`}>{x.type === 'in' ? rp(Number(x.amount)) : '-'}</td>
                    <td className={`whitespace-nowrap px-4 text-right ${x.type === 'out' && !x.voided_at ? 'font-semibold text-red-600' : 'text-slate-300'}`}>{x.type === 'out' ? rp(Number(x.amount)) : '-'}</td>
                    <td className="whitespace-nowrap px-4 text-right font-semibold">{x.saldo == null ? '' : rp(x.saldo)}</td>
                  </tr>
                ))}
                <tr className="bg-slate-50 font-bold dark:bg-slate-800/50"><td colSpan={3} className="px-4 py-3">Jumlah dan saldo akhir</td><td className="px-4 text-right text-emerald-600">{rp(data.in)}</td><td className="px-4 text-right text-red-600">{rp(data.out)}</td><td className="px-4 text-right">{rp(data.closing)}</td></tr>
              </tbody>
            </table>
          </div>
        </>
      )}

      {data && tab === 'dues' && (data.months.length === 0 ? (
        <p className={`${card} p-6 text-center text-sm text-slate-500`}>Periode ini belum dimulai, jadi belum ada tagihan.</p>
      ) : (
        <>
          <Ringkas judul="Terkumpul" ket={label} nilai={rp(data.total_paid)}
            baris={[['Total tagihan', rp(data.total_due), ''], ['Tunggakan', rp(data.arrears), ''], ['Sudah lunas', `${data.percent}%`, '']]}>
            <div className="mt-3 h-2 rounded-full bg-teal-900/40"><div className="h-2 rounded-full bg-white" style={{ width: `${data.percent}%` }} /></div>
          </Ringkas>
          <div className="hidden gap-3 print:grid print:grid-cols-4">
            <Stat t="Total tagihan" v={rp(data.total_due)} />
            <Stat t="Terkumpul" v={rp(data.total_paid)} c="text-emerald-600" />
            <Stat t="Tunggakan" v={rp(data.arrears)} c={data.arrears ? 'text-red-600' : 'text-slate-900 dark:text-white'} />
            <Stat t="Sudah lunas" v={`${data.percent}%`}>
              <div className="mt-2 h-2 rounded-full bg-slate-100"><div className="h-2 rounded-full bg-teal-700" style={{ width: `${data.percent}%` }} /></div>
            </Stat>
          </div>

          <div className="flex flex-wrap items-end justify-between gap-2">
            <Judul t="Status per rumah" d={single ? 'Siapa yang sudah dan belum membayar.' : 'Tanda ✓ berarti lunas.'} />
            <div className="no-print grid w-full grid-cols-2 gap-1 rounded-xl bg-slate-100 p-1 text-sm font-semibold dark:bg-slate-800">
              {([[false, 'Semua'], [true, 'Menunggak']] as const).map(([v, t]) => (
                <button key={t} onClick={() => setOnlyArrears(v)} className={`min-h-10 rounded-lg ${onlyArrears === v ? 'bg-white text-teal-800 shadow-sm' : 'text-slate-500'}`}>{t}</button>
              ))}
            </div>
          </div>

          <div className={daftar}>
            {rows.length === 0 && <p className={kosong}>{onlyArrears ? 'Tidak ada tunggakan. Semua rumah sudah lunas.' : 'Belum ada data tagihan.'}</p>}
            {rows.map((r: any) => {
              const sisa = r.due - r.paid;
              return (
                <div key={r.id} className="space-y-2 px-4 py-3 tabular-nums">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="text-sm font-bold">{r.house_no ? `${r.house_no} - ` : ''}{r.name}</p>
                      {r.address && <p className="truncate text-xs text-slate-400">{r.address}</p>}
                    </div>
                    {sisa <= 0 ? <Badge tone="ok">Lunas</Badge> : r.paid === 0 ? <Badge tone="bad">Belum bayar</Badge> : <Badge tone="warn">Kurang</Badge>}
                  </div>
                  <p className="text-xs text-slate-500">Tagihan {rp(r.due)} · Dibayar {rp(r.paid)}{sisa > 0 && <b className="text-red-600"> · Sisa {rp(sisa)}</b>}</p>
                  {!single && (
                    <div className="flex flex-wrap gap-1">
                      {data.months.map((p: string) => {
                        const m = r.months[p];
                        const lunas = m && m.due && m.paid >= m.due;
                        return <span key={p} className={`rounded-md px-2 py-0.5 text-xs ${!m || !m.due ? 'bg-slate-100 text-slate-400' : lunas ? 'bg-emerald-50 text-emerald-700' : 'bg-red-50 text-red-700'}`}>{shortM(p)} {!m || !m.due ? '-' : lunas ? '✓' : rp(m.due - m.paid)}</span>;
                      })}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
          <div className={`${card} hidden overflow-x-auto print:block`}>
            <table className="w-full text-sm tabular-nums text-slate-700 dark:text-slate-200">
              <thead className="bg-slate-50 dark:bg-slate-800/50">
                <tr>
                  <th className={`${th} text-left`}>Rumah</th>
                  {single ? <><th className={`${th} text-right`}>Tagihan</th><th className={`${th} text-right`}>Dibayar</th><th className={`${th} text-right`}>Status</th></> : <>
                    {data.months.map((p: string) => <th key={p} className={`${th} whitespace-nowrap text-center`}>{shortM(p)}</th>)}
                    <th className={`${th} text-right`}>Tunggakan</th>
                  </>}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {rows.length === 0 && <tr><td colSpan={data.months.length + 4} className="px-4 py-10 text-center text-slate-400">{onlyArrears ? 'Tidak ada tunggakan. Semua rumah sudah lunas.' : 'Belum ada data tagihan.'}</td></tr>}
                {rows.map((r: any) => {
                  const sisa = r.due - r.paid;
                  return (
                    <tr key={r.id} className="hover:bg-slate-50/60 dark:hover:bg-slate-800/30">
                      <td className="px-4 py-3"><b>{r.house_no ? `${r.house_no} - ` : ''}{r.name}</b>{r.address && <p className="text-xs text-slate-400">{r.address}</p>}</td>
                      {single ? <>
                        <td className="whitespace-nowrap px-4 text-right">{rp(r.due)}</td>
                        <td className="whitespace-nowrap px-4 text-right">{rp(r.paid)}</td>
                        <td className="whitespace-nowrap px-4 text-right">{sisa <= 0 ? <Badge tone="ok">Lunas</Badge> : r.paid === 0 ? <Badge tone="bad">Belum bayar {rp(sisa)}</Badge> : <Badge tone="warn">Kurang {rp(sisa)}</Badge>}</td>
                      </> : <>
                        {data.months.map((p: string) => {
                          const m = r.months[p];
                          return <td key={p} className="whitespace-nowrap px-4 text-center">{!m || !m.due ? <span className="text-slate-300">-</span> : m.paid >= m.due ? <span className="font-bold text-emerald-600">✓</span> : <span className="text-red-600">{rp(m.due - m.paid)}</span>}</td>;
                        })}
                        <td className="whitespace-nowrap px-4 text-right">{sisa <= 0 ? <Badge tone="ok">Lunas</Badge> : <span className="font-semibold text-red-600">{rp(sisa)}</span>}</td>
                      </>}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          <Judul t="Per jenis iuran" />
          <div className={daftar}>
            {data.types.map((v: any) => (
              <div key={v.name} className="px-4 py-3 text-sm tabular-nums">
                <p className="flex justify-between gap-3 font-bold capitalize"><span>{v.name}</span><span className="text-emerald-600">{rp(v.paid)}</span></p>
                <p className="mt-0.5 text-xs text-slate-500">Tagihan {rp(v.due)} · <span className={v.due > v.paid ? 'text-red-600' : ''}>Tunggakan {rp(v.due - v.paid)}</span></p>
              </div>
            ))}
          </div>
          <div className={`${card} hidden overflow-x-auto print:block`}>
            <table className="w-full text-sm tabular-nums text-slate-700 dark:text-slate-200">
              <thead className="bg-slate-50 dark:bg-slate-800/50"><tr>{['Jenis iuran', 'Tagihan', 'Terkumpul', 'Tunggakan'].map((h, i) => <th key={h} className={`${th} ${i ? 'text-right' : 'text-left'}`}>{h}</th>)}</tr></thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">{data.types.map((t: any) => (
                <tr key={t.name}><td className="px-4 py-3 font-semibold capitalize">{t.name}</td><td className="px-4 text-right">{rp(t.due)}</td><td className="px-4 text-right text-emerald-600">{rp(t.paid)}</td><td className={`px-4 text-right font-bold ${t.due > t.paid ? 'text-red-600' : ''}`}>{rp(t.due - t.paid)}</td></tr>
              ))}</tbody>
            </table>
          </div>
        </>
      ))}

      <div className="no-print sticky bottom-0 -mx-4 -mb-4 grid grid-cols-2 gap-3 border-t border-slate-200 bg-white px-4 py-3 dark:border-slate-800 dark:bg-slate-900">
        <button className={`${btn} min-h-12 justify-center !rounded-xl`} disabled={!data} onClick={download}><Download size={18} /> Unduh Excel</button>
        <button className={`${btn} min-h-12 justify-center !rounded-xl`} disabled={!data} onClick={() => window.print()}><Printer size={18} /> Cetak / PDF</button>
      </div>
    </div>
  );
}
