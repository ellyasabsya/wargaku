import { useEffect, useState } from 'react';
import { api } from '../../lib/api';
import ApprovalResultModal from '../../components/ApprovalResultModal';
import Pagination, { type PageMeta } from '../../components/Pagination';
import { ClipboardCheck, X, Check, Ban, Copy } from 'lucide-react';

const statusMap: Record<string, { label: string; cls: string }> = {
  pending: { label: 'Menunggu', cls: 'bg-amber-100 text-amber-700' },
  approved: { label: 'Disetujui', cls: 'bg-emerald-100 text-emerald-700' },
  rejected: { label: 'Ditolak', cls: 'bg-red-100 text-red-700' },
};

const filters = [
  { key: 'all', label: 'Semua' },
  { key: 'unpaid', label: 'Belum bayar' },
  { key: 'waiting', label: 'Perlu verifikasi' },
  { key: 'approved', label: 'Aktif' },
  { key: 'rejected', label: 'Ditolak' },
];

const paidPayment = (r: any) => (r.payments || []).find((p: any) => p.status === 'paid');
const isPaid = (r: any) => !!paidPayment(r);
const manualPayment = (r: any) => (r.payments || []).filter((p: any) => p.method === 'manual').slice(-1)[0];
const waitingManual = (r: any) => manualPayment(r)?.status === 'waiting';
const payBadge = (r: any) =>
  paidPayment(r)
    ? { label: paidPayment(r).method === 'manual' ? 'Lunas (Transfer)' : 'Lunas', cls: 'bg-teal-100 text-teal-700' }
    : waitingManual(r)
    ? { label: 'Menunggu konfirmasi', cls: 'bg-sky-100 text-sky-700' }
    : { label: 'Belum bayar', cls: 'bg-slate-200 text-slate-600' };
const payLabel = (r: any) =>
  paidPayment(r)
    ? (paidPayment(r).method === 'manual' ? 'Lunas (Transfer)' : 'Lunas (Midtrans)')
    : waitingManual(r)
    ? 'Menunggu konfirmasi (bukti terkirim)'
    : 'Belum bayar';

const unified = (r: any) =>
  r.status === 'approved'
    ? { label: 'Aktif', cls: 'bg-emerald-100 text-emerald-700' }
    : r.status === 'rejected'
    ? { label: 'Ditolak', cls: 'bg-red-100 text-red-700' }
    : isPaid(r)
    ? { label: 'Lunas, menunggu aktivasi', cls: 'bg-teal-100 text-teal-700' }
    : waitingManual(r)
    ? { label: 'Perlu verifikasi', cls: 'bg-sky-100 text-sky-700' }
    : { label: 'Belum bayar', cls: 'bg-slate-200 text-slate-600' };

const todayISO = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};

const fmtDate = (d: Date) => d.toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric' });

const endPreview = (start: string, period?: string) => {
  if (!start) return '-';
  const d = new Date(start + 'T00:00:00');
  if (period === 'monthly') d.setMonth(d.getMonth() + 1);
  else if (period === 'yearly') d.setFullYear(d.getFullYear() + 1);
  else return 'Tanpa batas (sekali bayar)';
  return fmtDate(d);
};

export default function AdminRegistrations() {
  const [items, setItems] = useState<any[]>([]);
  const [page, setPage] = useState(1);
  const [meta, setMeta] = useState<PageMeta | null>(null);
  const [counts, setCounts] = useState<Record<string, number>>({});
  const [filter, setFilter] = useState('all');
  const [selected, setSelected] = useState<any>(null);
  const [notes, setNotes] = useState('');
  const [startDate, setStartDate] = useState(todayISO());
  const [loading, setLoading] = useState(false);
  const [approved, setApproved] = useState<any>(null);
  const [credentials, setCredentials] = useState<{ email: string; password: string } | null>(null);

  const fetchItems = async (): Promise<any[]> => {
    try {
      const res = await api.get('/admin/registrations', {
        params: { page, ...(filter !== 'all' ? { status: filter } : {}) },
      });
      const list = res.data.data || [];
      if (list.length === 0 && page > 1) {
        setPage(page - 1);
        return [];
      }
      setItems(list);
      setMeta(res.data.meta);
      setCounts(res.data.counts || {});
      return list;
    } catch (error) {
      console.error('Gagal mengambil pendaftaran', error);
      return [];
    }
  };

  useEffect(() => {
    fetchItems();
  }, [filter, page]);

  const visible = items;
  const pendingCount = counts.pending || 0;

  const openItem = (item: any) => {
    setSelected(item);
    setNotes(item.admin_notes || '');
    setStartDate(todayISO());
  };

  const handleProcess = async (kind: 'approve' | 'reject') => {
    if (!selected) return;
    if (kind === 'reject' && !notes.trim()) {
      alert('Isi alasan penolakan terlebih dahulu.');
      return;
    }
    setLoading(true);
    if (kind === 'approve' && !isPaid(selected) && !confirm('Pembayaran belum lunas. Setujui tanpa pembayaran?')) {
      setLoading(false);
      return;
    }
    try {
      const res = await api.post(`/admin/registrations/${selected.id}/${kind}`, { admin_notes: notes, starts_at: startDate, force: kind === 'approve' && !isPaid(selected) });
      if (kind === 'approve') {
        setApproved(res.data);
        if (res.data.email_sent === false) alert('Pendaftaran disetujui, tetapi email gagal terkirim. Kirim email dan password secara manual.');
      }
      setSelected(null);
      setNotes('');
      fetchItems();
    } catch (error: any) {
      alert(error.response?.data?.message || 'Gagal memproses pendaftaran');
    } finally {
      setLoading(false);
    }
  };

  const payAction = async (kind: 'confirm-payment' | 'reject-payment') => {
    if (!selected) return;
    let note = '';
    if (kind === 'reject-payment') {
      note = prompt('Alasan bukti transfer ditolak?') || '';
      if (!note.trim()) return;
    } else if (!confirm('Konfirmasi lunas? Akun pengurus akan langsung dibuat dan data login dikirim ke email pendaftar.')) {
      return;
    }
    setLoading(true);
    try {
      const res = await api.post(`/admin/registrations/${selected.id}/${kind}`, { note, starts_at: startDate });
      if (res.data?.credentials) {
        setApproved(res.data);
        setSelected(null);
        fetchItems();
      } else {
        const list = await fetchItems();
        setSelected(list.find((x: any) => x.id === selected.id) || null);
      }
    } catch (error: any) {
      alert(error.response?.data?.message || 'Gagal memproses pembayaran');
    } finally {
      setLoading(false);
    }
  };

  const viewProof = async () => {
    if (!selected) return;
    try {
      const res = await api.get(`/admin/registrations/${selected.id}/proof`, { responseType: 'blob' });
      window.open(URL.createObjectURL(res.data), '_blank');
    } catch (error) {
      alert('Bukti tidak bisa dibuka');
    }
  };

  const resendAccess = async () => {
    if (!selected) return;
    if (!confirm('Buat password baru dan kirim ulang akses ke pengurus? Password lama tidak berlaku lagi.')) return;
    setLoading(true);
    try {
      const res = await api.post(`/admin/registrations/${selected.id}/resend-access`);
      setApproved(res.data);
      setSelected(null);
    } catch (error: any) {
      alert(error.response?.data?.message || 'Gagal mengirim ulang akses');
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
          {pendingCount} pendaftaran belum selesai ({counts.waiting || 0} perlu verifikasi bukti transfer).
        </p>
      </div>

      <div className="flex gap-2 flex-wrap">
        {filters.map((f) => (
          <button
            key={f.key}
            onClick={() => { setFilter(f.key); setPage(1); }}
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
                  <span className={`text-xs font-bold px-2.5 py-1 rounded-full ${unified(r).cls}`}>{unified(r).label}</span>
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
        <div className="px-4 pb-4"><Pagination meta={meta} onChange={setPage} /></div>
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
                ['Kelurahan / Desa', selected.village || '-'],
                ['Kecamatan', selected.district || '-'],
                ['Kota / Kabupaten', selected.city || '-'],
                ['Provinsi', selected.province || '-'],
                ['Kode Pos', selected.postal_code || '-'],
                ['Pengurus', selected.contact_name],
                ['Email', selected.email],
                ['WhatsApp', selected.phone],
                ['Paket', selected.plan?.name || '-'],
                ['Pembayaran', payLabel(selected)],
              ].map(([label, value]) => (
                <div key={label} className="flex">
                  <span className="w-28 shrink-0 text-slate-500">{label}</span>
                  <span className="font-medium text-slate-800 dark:text-white">{value}</span>
                </div>
              ))}

              {selected.public_token && selected.status === 'pending' && (
                <div className="flex">
                  <span className="w-28 shrink-0 text-slate-500">Link bayar</span>
                  <button onClick={() => navigator.clipboard.writeText(`${window.location.origin}/pembayaran/${selected.public_token}`)} className="font-medium text-teal-600 hover:underline">Salin link pembayaran</button>
                </div>
              )}

              {selected.status === 'pending' && !isPaid(selected) && (
                <div className="rounded-lg border border-slate-200 dark:border-slate-700 p-3 space-y-2">
                  <p className="font-semibold text-slate-700 dark:text-slate-300">Pembayaran transfer</p>
                  <p className={`text-xs ${waitingManual(selected) ? 'text-amber-600' : 'text-slate-500'}`}>
                    {waitingManual(selected) ? 'Bukti transfer sudah dikirim, menunggu konfirmasi.' : 'Belum ada bukti transfer dari pendaftar.'}
                  </p>
                  <div className="flex flex-wrap gap-2">
                    {manualPayment(selected)?.has_proof && (
                      <button onClick={viewProof} className="px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-200">Lihat bukti</button>
                    )}
                    <button onClick={() => payAction('confirm-payment')} disabled={loading} className="px-3 py-1.5 rounded-lg bg-teal-700 text-white text-xs font-medium hover:bg-teal-800 disabled:opacity-70">Konfirmasi lunas & aktifkan akun</button>
                    {waitingManual(selected) && (
                      <button onClick={() => payAction('reject-payment')} disabled={loading} className="px-3 py-1.5 rounded-lg bg-red-50 text-red-600 text-xs font-medium hover:bg-red-100 disabled:opacity-70">Tolak bukti</button>
                    )}
                  </div>
                </div>
              )}

              {selected.status === 'pending' ? (
                <>
                  <div className="pt-2">
                    <div className="mb-4 rounded-lg border border-slate-200 dark:border-slate-700 p-3 space-y-2">
                      <p className="font-semibold text-slate-700 dark:text-slate-300">Masa aktif langganan</p>
                      <div className="flex items-center gap-3">
                        <label className="w-28 shrink-0 text-slate-500">Mulai aktif</label>
                        <input type="date" value={startDate} onChange={(e) => setStartDate(e.target.value)} className="px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-800 dark:text-white text-sm" />
                      </div>
                      <div className="flex items-center gap-3">
                        <span className="w-28 shrink-0 text-slate-500">Berakhir</span>
                        <span className="font-medium text-slate-800 dark:text-white">{endPreview(startDate, selected.plan?.billing_period)}</span>
                      </div>
                      <p className="text-xs text-slate-400">Dihitung dari periode paket. Berlaku saat akun diaktifkan.</p>
                    </div>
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
                <>
                  {selected.status === 'approved' && (
                    <div className="rounded-lg border border-slate-200 dark:border-slate-700 p-3 space-y-2">
                      <p className="font-semibold text-slate-700 dark:text-slate-300">Akses akun</p>
                      <p className="text-xs text-slate-500">Pengurus belum menerima atau lupa password? Buat password baru dan kirim ulang lewat email dan WhatsApp.</p>
                      <button onClick={resendAccess} disabled={loading} className="px-3 py-1.5 rounded-lg bg-teal-700 text-white text-xs font-medium hover:bg-teal-800 disabled:opacity-70">Kirim ulang akses</button>
                    </div>
                  )}
                  {selected.admin_notes && (
                    <div className="pt-2">
                      <p className="text-slate-500">Catatan admin</p>
                      <p className="font-medium text-slate-800 dark:text-white">{selected.admin_notes}</p>
                    </div>
                  )}
                </>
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
      <ApprovalResultModal data={approved} onClose={() => setApproved(null)} />
    </div>
  );
}
