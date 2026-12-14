import { useState } from 'react';
import { ArrowDownLeft, ArrowLeftRight, ArrowUpRight, Clock, Download, Plus, Search, Trash2, Wallet, X } from 'lucide-react';
import { STATUS, jumlahTampil, labelMetode, rupiah, tgl, useTransaksi, type Trx } from '../../lib/transaksi';
import { FormTarik, StatusPill } from '../../components/TransaksiUI';

const inputClass =
  'w-full px-4 py-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 focus:ring-2 focus:ring-teal-500 outline-none text-sm text-slate-800 dark:text-white';
const kartuClass = 'bg-white dark:bg-slate-900 rounded-xl shadow-sm border border-slate-200 dark:border-slate-800';

export default function AdminTransaksi() {
  const t = useTransaksi();
  const [buka, setBuka] = useState(false);
  const [pesan, setPesan] = useState<{ ok: boolean; teks: string } | null>(null);
  const s = t.sum;

  const kartu = [
    { label: 'Uang Masuk (Lunas)', nilai: rupiah(s?.total_in ?? 0), sub: `Bulan ini ${rupiah(s?.month_in ?? 0)}`, Ikon: ArrowDownLeft, warna: 'bg-emerald-50 dark:bg-emerald-900/30 text-emerald-700 dark:text-emerald-300' },
    { label: 'Total Penarikan', nilai: rupiah(s?.total_out ?? 0), sub: `Bulan ini ${rupiah(s?.month_out ?? 0)}`, Ikon: ArrowUpRight, warna: 'bg-red-50 dark:bg-red-900/30 text-red-600 dark:text-red-300' },
    { label: 'Saldo Tersedia', nilai: rupiah(s?.balance ?? 0), sub: 'Uang masuk dikurangi penarikan', Ikon: Wallet, warna: 'bg-teal-50 dark:bg-teal-900/30 text-teal-700 dark:text-teal-300' },
    { label: 'Belum Lunas', nilai: String(s?.pending ?? 0), sub: 'Menunggu pembayaran atau konfirmasi', Ikon: Clock, warna: 'bg-amber-50 dark:bg-amber-900/30 text-amber-700 dark:text-amber-300' },
  ];

  const hapus = async (r: Trx) => {
    if (!r.withdrawal_id) return;
    if (!window.confirm(`Hapus catatan ${r.ref} sebesar ${rupiah(r.amount)}? Saldo akan bertambah kembali.`)) return;
    const m = await t.hapus(r.withdrawal_id);
    setPesan(m ? { ok: false, teks: m } : { ok: true, teks: 'Catatan penarikan dihapus.' });
  };

  const ekspor = async () => {
    const m = await t.ekspor();
    if (m) setPesan({ ok: false, teks: m });
  };

  return (
    <div className="space-y-6 pb-10">
      <div className="flex items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-800 dark:text-white flex items-center">
            Transaksi <ArrowLeftRight className="ml-2 text-teal-500" size={20} />
          </h1>
          <p className="text-slate-500 dark:text-slate-400 mt-1 text-sm">Semua uang masuk dan penarikan dana Wargaku.</p>
        </div>
        <div className="flex gap-3">
          <button type="button" onClick={ekspor} className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 font-medium text-sm hover:bg-slate-50 dark:hover:bg-slate-800">
            <Download size={16} /> Ekspor Excel
          </button>
          <button type="button" onClick={() => setBuka(true)} className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-teal-700 text-white font-medium hover:bg-teal-800 text-sm">
            <Plus size={16} /> Catat Penarikan
          </button>
        </div>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {kartu.map((k) => (
          <div key={k.label} className={`${kartuClass} p-5`}>
            <div className="flex items-center gap-3">
              <div className={`p-2 rounded-lg ${k.warna}`}><k.Ikon size={20} /></div>
              <p className="text-xs font-semibold text-slate-500">{k.label}</p>
            </div>
            <p className="mt-3 text-xl font-bold text-slate-800 dark:text-white">{k.nilai}</p>
            <p className="mt-0.5 text-xs text-slate-500">{k.sub}</p>
          </div>
        ))}
      </div>

      <div className={`${kartuClass} p-5 grid grid-cols-2 lg:grid-cols-4 gap-3`}>
        <div className="relative col-span-2">
          <Search size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
          <input className={`${inputClass} pl-10`} placeholder="Cari order ID, nama, atau rekening" value={t.filter.q} onChange={(e) => t.ubah({ q: e.target.value })} />
        </div>
        <select className={inputClass} value={t.filter.type} onChange={(e) => t.ubah({ type: e.target.value })}>
          <option value="">Semua jenis</option>
          <option value="in">Uang masuk</option>
          <option value="out">Penarikan</option>
        </select>
        <select className={inputClass} value={t.filter.method} onChange={(e) => t.ubah({ method: e.target.value })}>
          <option value="">Semua metode</option>
          {t.methods.map((m) => <option key={m} value={m}>{labelMetode(m)}</option>)}
        </select>
        <select className={inputClass} value={t.filter.status} onChange={(e) => t.ubah({ status: e.target.value })}>
          <option value="">Semua status</option>
          {Object.entries(STATUS).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}
        </select>
        <input type="date" className={inputClass} value={t.filter.from} onChange={(e) => t.ubah({ from: e.target.value })} aria-label="Dari tanggal" />
        <input type="date" className={inputClass} value={t.filter.to} onChange={(e) => t.ubah({ to: e.target.value })} aria-label="Sampai tanggal" />
        <button type="button" onClick={t.reset} className="px-4 py-2.5 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 font-medium text-sm hover:bg-slate-50 dark:hover:bg-slate-800">
          Atur ulang
        </button>
      </div>

      {pesan && (
        <div className={`text-sm px-4 py-3 rounded-lg ${pesan.ok ? 'bg-emerald-50 text-emerald-700' : 'bg-red-50 text-red-600'}`}>{pesan.teks}</div>
      )}
      {t.error && <div className="text-sm px-4 py-3 rounded-lg bg-red-50 text-red-600">{t.error}</div>}

      <div className={`${kartuClass} overflow-hidden`}>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="text-left text-xs font-bold text-slate-400 uppercase tracking-wider">
                <th className="px-5 py-3">Tanggal</th>
                <th className="px-5 py-3">Transaksi</th>
                <th className="px-5 py-3">Metode</th>
                <th className="px-5 py-3">Status</th>
                <th className="px-5 py-3 text-right">Jumlah</th>
                <th className="px-5 py-3 w-10"></th>
              </tr>
            </thead>
            <tbody>
              {t.loading && t.rows.length === 0 && (
                <tr><td colSpan={6} className="px-5 py-10 text-center text-slate-400">Memuat...</td></tr>
              )}
              {!t.loading && t.rows.length === 0 && (
                <tr><td colSpan={6} className="px-5 py-10 text-center text-slate-400">Belum ada transaksi.</td></tr>
              )}
              {t.rows.map((r) => {
                const j = jumlahTampil(r);
                return (
                  <tr key={r.key} className="border-t border-slate-100 dark:border-slate-800">
                    <td className="px-5 py-3 whitespace-nowrap text-slate-600 dark:text-slate-300">{tgl(r.date)}</td>
                    <td className="px-5 py-3">
                      <div className="flex items-center gap-3">
                        <span className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full ${r.type === 'in' ? 'bg-emerald-50 dark:bg-emerald-900/30 text-emerald-600' : 'bg-red-50 dark:bg-red-900/30 text-red-600'}`}>
                          {r.type === 'in' ? <ArrowDownLeft size={16} /> : <ArrowUpRight size={16} />}
                        </span>
                        <div className="min-w-0">
                          <p className="font-semibold text-slate-800 dark:text-white">{r.name}</p>
                          <p className="text-xs text-slate-500">{r.ref} · {r.desc}</p>
                          {r.type === 'out' && (r.by || r.note) && (
                            <p className="text-xs text-slate-400">{[r.by ? `Dicatat oleh ${r.by}` : '', r.note || ''].filter(Boolean).join(' · ')}</p>
                          )}
                        </div>
                      </div>
                    </td>
                    <td className="px-5 py-3 text-slate-600 dark:text-slate-300">{labelMetode(r.method)}</td>
                    <td className="px-5 py-3"><StatusPill status={r.status} /></td>
                    <td className={`px-5 py-3 text-right font-bold whitespace-nowrap ${j.kelas}`}>{j.teks}</td>
                    <td className="px-5 py-3">
                      {r.withdrawal_id ? (
                        <button type="button" onClick={() => hapus(r)} aria-label="Hapus catatan penarikan" className="p-1.5 text-slate-400 hover:text-red-600">
                          <Trash2 size={16} />
                        </button>
                      ) : null}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        <div className="flex items-center justify-between border-t border-slate-100 dark:border-slate-800 px-5 py-3 text-sm text-slate-500">
          <span>{t.meta.total} transaksi · Halaman {t.page} dari {t.meta.last_page}</span>
          <div className="flex gap-2">
            <button type="button" disabled={t.page <= 1} onClick={() => t.setPage(t.page - 1)} className="px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 disabled:opacity-40">Sebelumnya</button>
            <button type="button" disabled={t.page >= t.meta.last_page} onClick={() => t.setPage(t.page + 1)} className="px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 disabled:opacity-40">Berikutnya</button>
          </div>
        </div>
      </div>

      {buka && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <div className={`${kartuClass} w-full max-w-md p-5 max-h-[90vh] overflow-y-auto`}>
            <div className="mb-4 flex items-center justify-between">
              <h2 className="text-lg font-bold text-slate-800 dark:text-white">Catat Penarikan</h2>
              <button type="button" onClick={() => setBuka(false)} aria-label="Tutup" className="p-1 text-slate-400 hover:text-slate-700"><X size={20} /></button>
            </div>
            <FormTarik
              saldo={s?.balance ?? 0}
              onCancel={() => setBuka(false)}
              onSubmit={async (f) => {
                const m = await t.tarik(f);
                if (!m) {
                  setBuka(false);
                  setPesan({ ok: true, teks: 'Penarikan berhasil dicatat.' });
                }
                return m;
              }}
            />
          </div>
        </div>
      )}
    </div>
  );
}
