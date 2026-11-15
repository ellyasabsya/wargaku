import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../../lib/api';
import Pagination, { type PageMeta } from '../../components/Pagination';
import { STATUS, STATUS_FILTERS } from './status';
import { Inbox, Search } from 'lucide-react';

export default function PengajuanList() {
  const [rows, setRows] = useState<any[]>([]);
  const [meta, setMeta] = useState<PageMeta | null>(null);
  const [page, setPage] = useState(1);
  const [status, setStatus] = useState('');
  const [q, setQ] = useState('');
  const [applied, setApplied] = useState('');
  const [error, setError] = useState('');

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

  const search = (e: React.FormEvent) => {
    e.preventDefault();
    setPage(1);
    setApplied(q.trim());
  };

  return (
    <div className="space-y-6 pb-10 w-full">
      <div>
        <h1 className="text-2xl font-bold text-slate-800 dark:text-white flex items-center">
          <Inbox className="mr-2 text-teal-500" size={22} /> Pengajuan Online
        </h1>
        <p className="text-slate-500 dark:text-slate-400 mt-1 text-sm">Pengajuan surat yang dikirim warga lewat tautan RT.</p>
      </div>

      <div className="flex flex-col lg:flex-row gap-3 lg:items-center justify-between">
        <div className="flex flex-wrap gap-2">
          {STATUS_FILTERS.map((f) => (
            <button
              key={f.key}
              onClick={() => { setStatus(f.key); setPage(1); }}
              className={`px-3 py-1.5 rounded-lg text-sm font-semibold border transition-colors ${
                status === f.key
                  ? 'bg-teal-700 text-white border-teal-700'
                  : 'bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:bg-slate-100'
              }`}
            >
              {f.label}
            </button>
          ))}
        </div>
        <form onSubmit={search} className="flex gap-2">
          <div className="relative">
            <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="Nama, nomor, atau NIK"
              className="pl-9 pr-3 py-2 w-64 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm outline-none focus:ring-2 focus:ring-teal-500"
            />
          </div>
          <button className="px-4 py-2 rounded-lg bg-teal-700 text-white text-sm font-semibold hover:bg-teal-800">Cari</button>
        </form>
      </div>

      {error && <p className="text-sm text-red-600">{error}</p>}

      <div className="bg-white dark:bg-slate-900 rounded-xl shadow-sm border border-slate-200 dark:border-slate-800 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-slate-50 dark:bg-slate-800/50 border-b border-slate-200 dark:border-slate-800 text-slate-500 dark:text-slate-400 text-xs uppercase tracking-wider">
                <th className="px-6 py-4 font-semibold">Nomor</th>
                <th className="px-6 py-4 font-semibold">Pemohon</th>
                <th className="px-6 py-4 font-semibold">Tanggal</th>
                <th className="px-6 py-4 font-semibold">Status</th>
                <th className="px-6 py-4 font-semibold text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {rows.length === 0 ? (
                <tr>
                  <td colSpan={5} className="px-6 py-12 text-center text-slate-400">Belum ada pengajuan.</td>
                </tr>
              ) : (
                rows.map((r) => {
                  const st = STATUS[r.status] || { label: r.status, cls: 'bg-slate-100 text-slate-600' };
                  return (
                    <tr key={r.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/50 transition-colors">
                      <td className="px-6 py-4 font-mono text-sm text-slate-600 dark:text-slate-400">{r.submission_number}</td>
                      <td className="px-6 py-4 font-semibold text-slate-800 dark:text-white">{r.applicant_name || '-'}</td>
                      <td className="px-6 py-4 text-sm text-slate-600 dark:text-slate-400">
                        {new Date(r.created_at).toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric' })}
                      </td>
                      <td className="px-6 py-4">
                        <span className={`px-2.5 py-1 rounded-full text-xs font-bold ${st.cls}`}>{st.label}</span>
                      </td>
                      <td className="px-6 py-4 text-right">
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
