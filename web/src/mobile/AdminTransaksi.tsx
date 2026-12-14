import { useState } from 'react';
import { ArrowDownLeft, ArrowUpRight, Download, Plus, Search, SlidersHorizontal, Trash2, X } from 'lucide-react';
import { STATUS, jumlahTampil, labelMetode, rupiah, tgl, useTransaksi, type Trx } from '../lib/transaksi';
import { FormTarik, StatusPill } from '../components/TransaksiUI';

const kolom = 'w-full rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm text-slate-800 outline-none focus:ring-2 focus:ring-teal-500';

export default function AdminTransaksi() {
  const t = useTransaksi();
  const [buka, setBuka] = useState(false);
  const [lebih, setLebih] = useState(false);
  const [pesan, setPesan] = useState<{ ok: boolean; teks: string } | null>(null);
  const s = t.sum;

  const chip = (v: string, nama: string) => (
    <button
      key={v}
      type="button"
      onClick={() => t.ubah({ type: v })}
      className={`shrink-0 rounded-full border px-4 py-2 text-sm font-semibold ${t.filter.type === v ? 'border-teal-700 bg-teal-700 text-white' : 'border-slate-200 bg-white text-slate-600'}`}
    >
      {nama}
    </button>
  );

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
    <div className="space-y-4 pb-6">
      <div className="rounded-2xl bg-gradient-to-b from-teal-500 to-teal-800 p-5 text-white shadow-lg shadow-teal-700/30">
        <p className="text-sm font-medium text-teal-100">Saldo Tersedia</p>
        <p className="mt-1 text-3xl font-extrabold">{rupiah(s?.balance ?? 0)}</p>
        <div className="mt-4 grid grid-cols-2 gap-3 text-sm">
          <div className="rounded-xl bg-white/15 px-3 py-2.5">
            <p className="flex items-center gap-1 text-xs text-teal-100"><ArrowDownLeft size={14} /> Uang masuk</p>
            <p className="mt-0.5 font-bold">{rupiah(s?.total_in ?? 0)}</p>
          </div>
          <div className="rounded-xl bg-white/15 px-3 py-2.5">
            <p className="flex items-center gap-1 text-xs text-teal-100"><ArrowUpRight size={14} /> Penarikan</p>
            <p className="mt-0.5 font-bold">{rupiah(s?.total_out ?? 0)}</p>
          </div>
        </div>
        {(s?.pending ?? 0) > 0 && <p className="mt-3 text-xs text-teal-100">{s?.pending} transaksi belum lunas</p>}
      </div>

      <div className="flex gap-3">
        <button type="button" onClick={() => setBuka(true)} className="flex flex-1 items-center justify-center gap-2 rounded-xl bg-teal-700 px-4 py-3 text-sm font-bold text-white active:bg-teal-800">
          <Plus size={18} /> Catat Penarikan
        </button>
        <button type="button" onClick={ekspor} aria-label="Ekspor Excel" className="flex items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm font-semibold text-slate-700 active:bg-slate-50">
          <Download size={18} /> Excel
        </button>
      </div>

      {pesan && (
        <div className={`rounded-xl px-4 py-3 text-sm ${pesan.ok ? 'bg-emerald-50 text-emerald-700' : 'bg-red-50 text-red-600'}`}>{pesan.teks}</div>
      )}
      {t.error && <div className="rounded-xl bg-red-50 px-4 py-3 text-sm text-red-600">{t.error}</div>}

      <div className="relative">
        <Search size={18} className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400" />
        <input className={`${kolom} pl-11`} placeholder="Cari order ID, nama, rekening" value={t.filter.q} onChange={(e) => t.ubah({ q: e.target.value })} />
      </div>

      <div className="-mx-4 flex gap-2 overflow-x-auto px-4 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
        {chip('', 'Semua')}
        {chip('in', 'Uang Masuk')}
        {chip('out', 'Penarikan')}
        <button type="button" onClick={() => setLebih(!lebih)} className={`flex shrink-0 items-center gap-1.5 rounded-full border px-4 py-2 text-sm font-semibold ${lebih ? 'border-teal-700 text-teal-700' : 'border-slate-200 bg-white text-slate-600'}`}>
          <SlidersHorizontal size={16} /> Filter
        </button>
      </div>

      {lebih && (
        <div className="grid grid-cols-2 gap-3 rounded-2xl border border-slate-200 bg-white p-4">
          <select className={kolom} value={t.filter.method} onChange={(e) => t.ubah({ method: e.target.value })}>
            <option value="">Semua metode</option>
            {t.methods.map((m) => <option key={m} value={m}>{labelMetode(m)}</option>)}
          </select>
          <select className={kolom} value={t.filter.status} onChange={(e) => t.ubah({ status: e.target.value })}>
            <option value="">Semua status</option>
            {Object.entries(STATUS).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}
          </select>
          <input type="date" className={kolom} value={t.filter.from} onChange={(e) => t.ubah({ from: e.target.value })} aria-label="Dari tanggal" />
          <input type="date" className={kolom} value={t.filter.to} onChange={(e) => t.ubah({ to: e.target.value })} aria-label="Sampai tanggal" />
          <button type="button" onClick={t.reset} className="col-span-2 rounded-xl border border-slate-200 px-4 py-3 text-sm font-semibold text-slate-600">Atur ulang filter</button>
        </div>
      )}

      <div className="space-y-3">
        {t.loading && t.rows.length === 0 && <p className="py-8 text-center text-sm text-slate-400">Memuat...</p>}
        {!t.loading && t.rows.length === 0 && <p className="py-8 text-center text-sm text-slate-400">Belum ada transaksi.</p>}
        {t.rows.map((r) => {
          const j = jumlahTampil(r);
          return (
            <div key={r.key} className="flex items-start gap-3 rounded-2xl border border-slate-200 bg-white p-3.5 shadow-sm">
              <span className={`mt-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-full ${r.type === 'in' ? 'bg-emerald-50 text-emerald-600' : 'bg-red-50 text-red-600'}`}>
                {r.type === 'in' ? <ArrowDownLeft size={20} /> : <ArrowUpRight size={20} />}
              </span>
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-bold text-slate-900">{r.name}</p>
                <p className="truncate text-xs text-slate-500">{r.desc}</p>
                <p className="truncate text-xs text-slate-400">{r.ref} · {labelMetode(r.method)}</p>
                <p className="text-xs text-slate-400">{tgl(r.date)}{r.type === 'out' && r.by ? ` · ${r.by}` : ''}</p>
                {r.type === 'out' && r.note && <p className="truncate text-xs text-slate-400">{r.note}</p>}
              </div>
              <div className="shrink-0 text-right">
                <p className={`text-sm font-extrabold ${j.kelas}`}>{j.teks}</p>
                <div className="mt-1"><StatusPill status={r.status} /></div>
                {r.withdrawal_id ? (
                  <button type="button" onClick={() => hapus(r)} aria-label="Hapus catatan penarikan" className="mt-1 p-1 text-slate-400 active:text-red-600">
                    <Trash2 size={16} />
                  </button>
                ) : null}
              </div>
            </div>
          );
        })}
      </div>

      {t.meta.last_page > 1 && (
        <div className="flex items-center justify-between text-sm text-slate-500">
          <button type="button" disabled={t.page <= 1} onClick={() => t.setPage(t.page - 1)} className="rounded-xl border border-slate-200 bg-white px-4 py-2.5 font-semibold disabled:opacity-40">Sebelumnya</button>
          <span>{t.page} / {t.meta.last_page}</span>
          <button type="button" disabled={t.page >= t.meta.last_page} onClick={() => t.setPage(t.page + 1)} className="rounded-xl border border-slate-200 bg-white px-4 py-2.5 font-semibold disabled:opacity-40">Berikutnya</button>
        </div>
      )}

      {buka && (
        <div className="fixed inset-0 z-50 flex items-end bg-black/40">
          <div className="max-h-[92vh] w-full overflow-y-auto rounded-t-3xl bg-white p-5 pb-[calc(1.25rem+env(safe-area-inset-bottom))]">
            <div className="mb-4 flex items-center justify-between">
              <h2 className="text-xl font-extrabold text-slate-900">Catat Penarikan</h2>
              <button type="button" onClick={() => setBuka(false)} aria-label="Tutup" className="flex h-10 w-10 items-center justify-center text-slate-500"><X size={22} /></button>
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
