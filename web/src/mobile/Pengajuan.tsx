import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ChevronRight, Link2, Search, X } from 'lucide-react';
import { api } from '../lib/api';
import Pagination, { type PageMeta } from '../components/Pagination';
import { STATUS, STATUS_FILTERS } from '../pages/surat/status';
import InviteBox from '../pages/surat/InviteBox';

const display = { fontFamily: "'Bricolage Grotesque', 'Plus Jakarta Sans', sans-serif" };
const DONE = ['disetujui', 'ditolak'];

const ago = (iso: string) => {
  const min = Math.floor((Date.now() - new Date(iso).getTime()) / 60000);
  if (min < 1) return 'baru saja';
  if (min < 60) return `${min} menit lalu`;
  if (min < 1440) return `${Math.floor(min / 60)} jam lalu`;
  return `${Math.floor(min / 1440)} hari lalu`;
};
const waitDays = (iso: string) => Math.floor((Date.now() - new Date(iso).getTime()) / 86400000);

// Layar Pengajuan Surat untuk HP. Alamat API dan aturan sama dengan versi desktop.
export default function Pengajuan() {
  const [rows, setRows] = useState<any[]>([]);
  const [meta, setMeta] = useState<PageMeta | null>(null);
  const [page, setPage] = useState(1);
  const [status, setStatus] = useState('');
  const [q, setQ] = useState('');
  const [applied, setApplied] = useState('');
  const [error, setError] = useState('');
  const [stats, setStats] = useState<any>(null);
  const [share, setShare] = useState(false);
  const [muat, setMuat] = useState(true);

  useEffect(() => {
    api.get('/letter-submissions/stats').then((res) => setStats(res.data)).catch(() => setStats(null));
  }, []);

  useEffect(() => {
    const params: Record<string, string | number> = { page };
    if (status) params.status = status;
    if (applied) params.q = applied;
    api
      .get('/letter-submissions', { params })
      .then((res) => {
        const list = res.data.data || [];
        if (list.length === 0 && page > 1) {
          setPage(page - 1);
          return;
        }
        setRows(list);
        setMeta(res.data.meta);
        setError('');
      })
      .catch((e) => setError(e.response?.data?.message || 'Gagal memuat pengajuan.'))
      .finally(() => setMuat(false));
  }, [page, status, applied]);

  useEffect(() => {
    const t = setTimeout(() => { setApplied(q.trim()); setPage(1); }, 400);
    return () => clearTimeout(t);
  }, [q]);

  const countOf = (key: string) => {
    if (!stats) return null;
    return key === '' ? stats.total : stats.by_status?.[key] ?? 0;
  };

  const pending = stats?.pending ?? 0;
  const perbaikan = stats?.by_status?.perlu_perbaikan ?? 0;

  return (
    <div className="space-y-4">
      {(pending > 0 || perbaikan > 0) && (
        <div className="rounded-2xl bg-amber-50 px-4 py-3">
          <p className="text-base font-bold text-amber-900" style={display}>
            {pending > 0 ? `${pending} pengajuan perlu ditindaklanjuti` : `${perbaikan} pengajuan perlu perbaikan`}
          </p>
          {pending > 0 && perbaikan > 0 && <p className="text-sm text-amber-700">{perbaikan} menunggu warga memperbaiki</p>}
        </div>
      )}

      <div className="relative">
        <Search size={18} className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400" />
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Cari nama, nomor, atau NIK" aria-label="Cari pengajuan"
          className="h-12 w-full rounded-xl border border-slate-200 bg-white pl-11 pr-4 text-base outline-none focus:border-teal-600" />
      </div>

      <select value={status} onChange={(e) => { setStatus(e.target.value); setPage(1); }} aria-label="Saring status"
        className="h-12 w-full rounded-xl border border-slate-200 bg-white px-4 text-base font-semibold text-slate-700 outline-none focus:border-teal-600">
        {STATUS_FILTERS.map((f) => {
          const c = countOf(f.key);
          return <option key={f.key} value={f.key}>{f.label}{c !== null ? ` (${c})` : ''}</option>;
        })}
      </select>

      {error && <p className="rounded-2xl bg-red-50 px-4 py-3 text-sm font-semibold text-red-600">{error}</p>}

      {muat ? (
        <p className="py-10 text-center text-sm text-slate-400">Memuat pengajuan...</p>
      ) : rows.length === 0 ? (
        <p className="rounded-2xl border border-dashed border-slate-300 py-12 text-center text-sm text-slate-400">Belum ada pengajuan.</p>
      ) : (
        <ul className="space-y-3">
          {rows.map((r) => {
            const st = STATUS[r.status] || { label: r.status, cls: 'bg-slate-100 text-slate-600' };
            const waiting = !DONE.includes(r.status) ? waitDays(r.created_at) : 0;
            return (
              <li key={r.id}>
                <Link to={`/surat-online/pengajuan/${r.id}`} className="flex items-center gap-3 rounded-2xl border border-slate-200 bg-white p-4 active:bg-slate-50">
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-bold text-slate-900">{r.applicant_name || '-'}</p>
                    <p className="truncate text-sm text-slate-500">{r.template?.name || '-'}</p>
                    <p className="truncate text-xs text-slate-400">{r.data?.keperluan || '-'}</p>
                    <p className="truncate font-mono text-xs text-slate-400">{r.submission_number} · {ago(r.created_at)}</p>
                    <div className="mt-2 flex flex-wrap items-center gap-2">
                      <span className={`inline-block rounded-full px-2.5 py-1 text-xs font-bold ${st.cls}`}>{st.label}</span>
                      {waiting >= 2 && <span className={`text-xs font-semibold ${waiting >= 5 ? 'text-red-600' : 'text-amber-600'}`}>Menunggu {waiting} hari</span>}
                    </div>
                  </div>
                  <ChevronRight size={20} className="shrink-0 text-slate-300" />
                </Link>
              </li>
            );
          })}
        </ul>
      )}

      <Pagination meta={meta} onChange={setPage} />

      <div className="sticky bottom-3 z-10">
        <button type="button" onClick={() => setShare(true)}
          className="flex min-h-14 w-full items-center justify-center gap-2 rounded-2xl bg-teal-700 text-base font-bold text-white shadow-lg active:bg-teal-800">
          <Link2 size={20} /> Bagikan tautan
        </button>
      </div>

      {share && (
        <div className="fixed inset-0 z-50 flex items-end bg-black/50" onClick={(e) => { if (e.target === e.currentTarget) setShare(false); }}>
          <div role="dialog" aria-modal="true" aria-label="Tautan untuk warga" className="flex max-h-[92%] w-full flex-col rounded-t-3xl bg-white text-slate-800">
            <div className="shrink-0 px-5 pt-3">
              <div className="mx-auto mb-3 h-1.5 w-10 rounded-full bg-slate-200" />
              <div className="flex items-center justify-between gap-3 pb-3">
                <h2 className="truncate text-base font-extrabold" style={display}>Tautan untuk warga</h2>
                <button type="button" aria-label="Tutup" onClick={() => setShare(false)} className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-slate-100 text-slate-500 active:bg-slate-200"><X size={20} /></button>
              </div>
            </div>
            <div className="flex-1 overflow-y-auto overscroll-contain border-t border-slate-100 px-5 pb-[calc(env(safe-area-inset-bottom)+1.25rem)] pt-4">
              <InviteBox />
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
