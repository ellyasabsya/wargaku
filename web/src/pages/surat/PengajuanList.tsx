import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../../lib/api';
import Pagination, { type PageMeta } from '../../components/Pagination';
import { STATUS, STATUS_FILTERS } from './status';
import { Inbox, Link2, Search, ChevronDown } from 'lucide-react';
// wg-filter-tinggi
import InviteBox from './InviteBox';
import Modal from '../../components/Modal';

const DONE = ['disetujui', 'ditolak'];

const ago = (iso: string) => {
  const min = Math.floor((Date.now() - new Date(iso).getTime()) / 60000);
  if (min < 1) return 'baru saja';
  if (min < 60) return `${min} menit lalu`;
  if (min < 1440) return `${Math.floor(min / 60)} jam lalu`;
  return `${Math.floor(min / 1440)} hari lalu`;
};

const waitDays = (iso: string) => Math.floor((Date.now() - new Date(iso).getTime()) / 86400000);

function Card({ label, value, sub, tone = 'text-slate-800 dark:text-white', span = '' }: { label: string; value: React.ReactNode; sub?: React.ReactNode; tone?: string; span?: string }) {
  return (
    <div className={`bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 shadow-sm p-4 ${span}`}>
      <p className="text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">{label}</p>
      <p className={`mt-1 text-2xl font-bold ${tone}`}>{value}</p>
      {sub && <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">{sub}</p>}
    </div>
  );
}

export default function PengajuanList() {
  const [rows, setRows] = useState<any[]>([]);
  const [meta, setMeta] = useState<PageMeta | null>(null);
  const [page, setPage] = useState(1);
  const [status, setStatus] = useState('');
  const [q, setQ] = useState('');
  const [applied, setApplied] = useState('');
  const [error, setError] = useState('');
  const [stats, setStats] = useState<any>(null);
  const [share, setShare] = useState(false);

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
      .catch((e) => setError(e.response?.data?.message || 'Gagal memuat pengajuan.'));
  }, [page, status, applied]);

  useEffect(() => {
    const t = setTimeout(() => { setApplied(q.trim()); setPage(1); }, 400);
    return () => clearTimeout(t);
  }, [q]);

  const countOf = (key: string) => {
    if (!stats) return null;
    return key === '' ? stats.total : stats.by_status?.[key] ?? 0;
  };

  return (
    <div className="space-y-6 pb-10 w-full">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="flex items-center text-2xl font-bold text-slate-800 dark:text-white">
            <Inbox className="mr-2 text-teal-500" size={22} /> Pengajuan Online
          </h1>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">Pengajuan surat yang dikirim warga lewat tautan RT.</p>
        </div>
        <button onClick={() => setShare(true)} className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200">
          <Link2 size={16} /> Bagikan Tautan
        </button>
      </div>

      {share && (
        <Modal title="Tautan untuk warga" icon={<Link2 size={20} className="text-teal-600" />} onClose={() => setShare(false)}>
          <InviteBox />
        </Modal>
      )}

      {stats && (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <Card label="Perlu ditindaklanjuti" value={stats.pending} sub="Diajukan dan diproses" tone={stats.pending > 0 ? 'text-amber-600' : undefined} />
          <Card label="Perlu perbaikan" value={stats.by_status?.perlu_perbaikan ?? 0} sub="Menunggu warga memperbaiki" />
          <Card label="Disetujui bulan ini" value={stats.approved_month} tone="text-emerald-600" />
        </div>
      )}

      <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
        <div className="relative">
        <select
          value={status}
          onChange={(e) => { setStatus(e.target.value); setPage(1); }}
          className="h-10 w-full appearance-none rounded-lg border border-slate-200 bg-white pl-3 pr-9 text-sm font-semibold text-slate-700 outline-none focus:ring-2 focus:ring-teal-500 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 sm:w-auto"
        >
          {STATUS_FILTERS.map((f) => {
            const c = countOf(f.key);
            return <option key={f.key} value={f.key}>{f.label}{c !== null ? ` (${c})` : ''}</option>;
          })}
        </select>
        <ChevronDown size={16} className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-slate-400" />
        </div>
        <div className="relative flex-1 sm:max-w-sm">
          <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
          <input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Cari nama, nomor, atau NIK"
            className="h-10 w-full rounded-lg border border-slate-200 bg-white py-0 pl-9 pr-3 text-sm outline-none focus:ring-2 focus:ring-teal-500 dark:border-slate-700 dark:bg-slate-800"
          />
        </div>
      </div>

      {error && <p className="text-sm text-red-600">{error}</p>}

      <div className="bg-white dark:bg-slate-900 rounded-xl shadow-sm border border-slate-200 dark:border-slate-800 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-slate-50 dark:bg-slate-800/50 border-b border-slate-200 dark:border-slate-800 text-slate-500 dark:text-slate-400 text-xs uppercase tracking-wider">
                <th className="px-4 py-4 font-semibold">Nomor</th>
                <th className="px-4 py-4 font-semibold">Pemohon</th>
                <th className="px-4 py-4 font-semibold">Jenis Surat</th>
                <th className="px-4 py-4 font-semibold">Keperluan</th>
                <th className="px-4 py-4 font-semibold">Diajukan</th>
                <th className="px-4 py-4 font-semibold">Status</th>
                <th className="px-4 py-4 font-semibold text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {rows.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-6 py-12 text-center text-slate-400">Belum ada pengajuan.</td>
                </tr>
              ) : (
                rows.map((r) => {
                  const st = STATUS[r.status] || { label: r.status, cls: 'bg-slate-100 text-slate-600' };
                  const waiting = !DONE.includes(r.status) ? waitDays(r.created_at) : 0;
                  const keperluan = r.data?.keperluan || '-';
                  return (
                    <tr key={r.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/50 transition-colors">
                      <td className="px-4 py-4 font-mono text-xs text-slate-600 dark:text-slate-400 whitespace-nowrap">{r.submission_number}</td>
                      <td className="px-4 py-4">
                        <p className="font-semibold text-slate-800 dark:text-white">{r.applicant_name || '-'}</p>
                        <p className="font-mono text-xs text-slate-400">{r.nik || 'Tanpa NIK'}</p>
                        {r.resident_id && <p className="mt-0.5 text-xs font-semibold text-teal-700">Terverifikasi Data Warga</p>}
                      </td>
                      <td className="px-4 py-4 text-sm text-slate-700 dark:text-slate-300">{r.template?.name || '-'}</td>
                      <td className="px-4 py-4 text-sm text-slate-600 dark:text-slate-400 max-w-[220px] truncate" title={keperluan}>{keperluan}</td>
                      <td className="px-4 py-4 text-sm text-slate-600 dark:text-slate-400 whitespace-nowrap">
                        <p>{new Date(r.created_at).toLocaleString('id-ID', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' })}</p>
                        <p className="text-xs text-slate-400">{ago(r.created_at)}</p>
                      </td>
                      <td className="px-4 py-4 whitespace-nowrap">
                        <span className={`px-2.5 py-1 rounded-full text-xs font-bold ${st.cls}`}>{st.label}</span>
                        {waiting >= 2 && (
                          <p className={`mt-1 text-xs font-semibold ${waiting >= 5 ? 'text-red-600' : 'text-amber-600'}`}>Menunggu {waiting} hari</p>
                        )}
                      </td>
                      <td className="px-4 py-4 text-right">
                        <Link to={`/surat-online/pengajuan/${r.id}`} className="text-teal-600 hover:text-teal-800 text-sm font-medium hover:underline">
                          Buka
                        </Link>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
        <div className="px-4 pb-4"><Pagination meta={meta} onChange={setPage} /></div>
      </div>
    </div>
  );
}
