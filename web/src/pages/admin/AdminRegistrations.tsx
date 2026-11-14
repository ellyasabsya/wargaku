import { useEffect, useState } from 'react';
import { api } from '../../lib/api';
import { ClipboardCheck, X, Check, Ban, Copy } from 'lucide-react';

const statusMap: Record<string, { label: string; cls: string }> = {
  pending: { label: 'Menunggu', cls: 'bg-amber-100 text-amber-700' },
  approved: { label: 'Disetujui', cls: 'bg-emerald-100 text-emerald-700' },
  rejected: { label: 'Ditolak', cls: 'bg-red-100 text-red-700' },
};

const filters = [
  { key: 'all', label: 'Semua' },
  { key: 'pending', label: 'Menunggu' },
  { key: 'approved', label: 'Disetujui' },
  { key: 'rejected', label: 'Ditolak' },
];

export default function AdminRegistrations() {
  const [items, setItems] = useState<any[]>([]);
  const [filter, setFilter] = useState('pending');
  const [selected, setSelected] = useState<any>(null);
  const [notes, setNotes] = useState('');
  const [loading, setLoading] = useState(false);
  const [credentials, setCredentials] = useState<{ email: string; password: string } | null>(null);

  const fetchItems = async () => {
    try {
      const res = await api.get('/admin/registrations');
      setItems(res.data);
    } catch (error) {
      console.error('Gagal mengambil pendaftaran', error);
    }
  };

  useEffect(() => {
    fetchItems();
  }, []);

  const visible = items.filter((i) => filter === 'all' || i.status === filter);
  const pendingCount = items.filter((i) => i.status === 'pending').length;

  const openItem = (item: any) => {
    setSelected(item);
    setNotes(item.admin_notes || '');
  };

  const handleProcess = async (kind: 'approve' | 'reject') => {
    if (!selected) return;
    if (kind === 'reject' && !notes.trim()) {
      alert('Isi alasan penolakan terlebih dahulu.');
      return;
    }
    setLoading(true);
    try {
      const res = await api.post(`/admin/registrations/${selected.id}/${kind}`, { admin_notes: notes });
      if (kind === 'approve') setCredentials(res.data.credentials);
      setSelected(null);
      setNotes('');
      fetchItems();
    } catch (error: any) {
      alert(error.response?.data?.message || 'Gagal memproses pendaftaran');
    } finally {
      setLoading(false);
    }
  };

  const copyCredentials = () => {
    if (!credentials) return;
    navigator.clipboard.writeText(`Email: ${credentials.email}\nPassword: ${credentials.password}`);
  };

  return (
    <div className="space-y-6 pb-10">
      <div>
        <h1 className="text-2xl font-bold text-slate-800 dark:text-white flex items-center">
          Pendaftaran RT <ClipboardCheck className="ml-2 text-teal-500" size={20} />
        </h1>
        <p className="text-slate-500 dark:text-slate-400 mt-1 text-sm">
          {pendingCount} pendaftaran menunggu persetujuan.
        </p>
      </div>

      <div className="flex gap-2 flex-wrap">
        {filters.map((f) => (
          <button
            key={f.key}
            onClick={() => setFilter(f.key)}
            className={`px-4 py-1.5 rounded-full text-sm font-semibold ${filter === f.key ? 'bg-teal-700 text-white' : 'bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'}`}
          >
            {f.label}
          </button>
        ))}
      </div>

      <div className="bg-white dark:bg-slate-900 rounded-xl shadow-sm border border-slate-200 dark:border-slate-800 overflow-x-auto">
        <table className="w-full text-left border-collapse">
          <thead>
            <tr className="bg-slate-50 dark:bg-slate-800/50 border-b border-slate-200 dark:border-slate-800 text-slate-500 text-xs uppercase tracking-wider">
              <th className="px-6 py-4 font-semibold">Tanggal</th>
              <th className="px-6 py-4 font-semibold">Organisasi</th>
              <th className="px-6 py-4 font-semibold">Pengurus</th>
              <th className="px-6 py-4 font-semibold">Paket</th>
              <th className="px-6 py-4 font-semibold">Status</th>
              <th className="px-6 py-4 font-semibold text-right">Aksi</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
            {visible.length === 0 && (
              <tr><td colSpan={6} className="px-6 py-12 text-center text-slate-400">Tidak ada pendaftaran.</td></tr>
            )}
            {visible.map((r) => (
              <tr key={r.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/50">
                <td className="px-6 py-4 text-sm text-slate-500">{new Date(r.created_at).toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric' })}</td>
                <td className="px-6 py-4">
                  <p className="font-semibold text-slate-800 dark:text-white text-sm">{r.organization_name}</p>
                  <p className="text-xs text-slate-400">RT {r.rt_number} / RW {r.rw_number}</p>
                </td>
                <td className="px-6 py-4 text-sm text-slate-600 dark:text-slate-300">
                  {r.contact_name}
                  <p className="text-xs text-slate-400">{r.email}</p>
                </td>
                <td className="px-6 py-4 text-sm text-slate-600 dark:text-slate-300">{r.plan?.name || '-'}</td>
                <td className="px-6 py-4">
                  <span className={`text-xs font-bold px-2.5 py-1 rounded-full ${statusMap[r.status]?.cls}`}>{statusMap[r.status]?.label}</span>
                </td>
                <td className="px-6 py-4 text-right">
                  <button onClick={() => openItem(r)} className="text-teal-600 hover:text-teal-800 text-sm font-medium hover:underline">
                    {r.status === 'pending' ? 'Proses' : 'Detail'}
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {selected && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-sm">
          <div className="bg-white dark:bg-slate-900 rounded-2xl shadow-2xl w-full max-w-lg max-h-[90vh] overflow-auto border border-slate-200 dark:border-slate-800">
            <div className="flex justify-between items-center p-5 border-b border-slate-100 dark:border-slate-800">
              <h3 className="text-xl font-bold text-slate-800 dark:text-white">Detail Pendaftaran</h3>
              <button onClick={() => setSelected(null)} className="text-slate-400 hover:text-red-500 bg-slate-100 dark:bg-slate-800 p-1.5 rounded-lg"><X size={20} /></button>
            </div>
            <div className="p-6 space-y-3 text-sm">
              {[
                ['Organisasi', selected.organization_name],
                ['RT / RW', `${selected.rt_number} / ${selected.rw_number}`],
                ['Alamat', selected.address],
                ['Pengurus', selected.contact_name],
                ['Email', selected.email],
                ['WhatsApp', selected.phone],
                ['Paket', selected.plan?.name || '-'],
              ].map(([label, value]) => (
                <div key={label} className="flex">
                  <span className="w-28 shrink-0 text-slate-500">{label}</span>
                  <span className="font-medium text-slate-800 dark:text-white">{value}</span>
                </div>
              ))}

              {selected.status === 'pending' ? (
                <>
                  <div className="pt-2">
                    <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1.5">Catatan (wajib jika ditolak)</label>
                    <textarea value={notes} onChange={(e) => setNotes(e.target.value)} className="w-full px-4 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 focus:ring-2 focus:ring-teal-500 outline-none h-20 resize-none text-slate-800 dark:text-white" />
                  </div>
                  <div className="flex space-x-3 pt-2">
                    <button onClick={() => handleProcess('reject')} disabled={loading} className="flex-1 flex items-center justify-center space-x-1 px-4 py-2.5 rounded-lg bg-red-600 text-white font-medium hover:bg-red-700 disabled:opacity-70">
                      <Ban size={16} /><span>Tolak</span>
                    </button>
                    <button onClick={() => handleProcess('approve')} disabled={loading} className="flex-1 flex items-center justify-center space-x-1 px-4 py-2.5 rounded-lg bg-emerald-600 text-white font-medium hover:bg-emerald-700 disabled:opacity-70">
                      <Check size={16} /><span>{loading ? 'Memproses...' : 'Setujui'}</span>
                    </button>
                  </div>
                </>
              ) : (
                selected.admin_notes && (
                  <div className="pt-2">
                    <p className="text-slate-500">Catatan admin</p>
                    <p className="font-medium text-slate-800 dark:text-white">{selected.admin_notes}</p>
                  </div>
                )
              )}
            </div>
          </div>
        </div>
      )}

      {credentials && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm">
          <div className="bg-white dark:bg-slate-900 rounded-2xl shadow-2xl w-full max-w-sm p-6 border border-slate-200 dark:border-slate-800">
            <h3 className="text-lg font-bold text-slate-800 dark:text-white">Akun pengurus dibuat</h3>
            <p className="text-sm text-slate-500 mt-1">Kirim data login ini ke pengurus. Password hanya tampil sekali.</p>
            <div className="mt-4 rounded-lg bg-slate-50 dark:bg-slate-800 p-4 font-mono text-sm text-slate-800 dark:text-white space-y-1">
              <p>Email: {credentials.email}</p>
              <p>Password: {credentials.password}</p>
            </div>
            <div className="mt-4 flex space-x-3">
              <button onClick={copyCredentials} className="flex-1 flex items-center justify-center space-x-1 px-4 py-2 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 text-sm font-medium">
                <Copy size={14} /><span>Salin</span>
              </button>
              <button onClick={() => setCredentials(null)} className="flex-1 px-4 py-2 rounded-lg bg-teal-700 text-white text-sm font-medium hover:bg-teal-800">Selesai</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
