import { useEffect, useState } from 'react';
import { Ban, Check, ChevronRight, Copy, MessageCircle, X } from 'lucide-react';
import { api } from '../lib/api';
import ApprovalResultModal from '../components/ApprovalResultModal';
import Pagination, { type PageMeta } from '../components/Pagination';

const display = { fontFamily: "'Bricolage Grotesque', 'Plus Jakarta Sans', sans-serif" };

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
const tglPendek = (s: string) => new Date(s).toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric' });
const nomorWA = (p?: string) => String(p || '').replace(/\D/g, '').replace(/^0/, '62');

const kotak = 'space-y-3 rounded-2xl border border-slate-200 p-4';
const tombolKecil = 'flex min-h-12 w-full items-center justify-center gap-2 rounded-xl px-4 text-sm font-bold disabled:opacity-60';

// Layar Pendaftaran RT untuk HP. Alamat API dan aturan sama dengan versi desktop.
export default function AdminPendaftaran() {
  const [items, setItems] = useState<any[]>([]);
  const [page, setPage] = useState(1);
  const [meta, setMeta] = useState<PageMeta | null>(null);
  const [counts, setCounts] = useState<Record<string, number>>({});
  const [filter, setFilter] = useState('all');
  const [selected, setSelected] = useState<any>(null);
  const [notes, setNotes] = useState('');
  const [startDate, setStartDate] = useState(todayISO());
  const [loading, setLoading] = useState(false);
  const [muat, setMuat] = useState(true);
  const [tersalin, setTersalin] = useState(false);
  const [approved, setApproved] = useState<any>(null);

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
    fetchItems().then(() => setMuat(false));
  }, [filter, page]);

  const pendingCount = counts.pending || 0;

  const openItem = (item: any) => {
    setSelected(item);
    setNotes(item.admin_notes || '');
    setStartDate(todayISO());
    setTersalin(false);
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

  const salinLink = () => {
    navigator.clipboard.writeText(`${window.location.origin}/pembayaran/${selected.public_token}`).catch(() => {});
    setTersalin(true);
    setTimeout(() => setTersalin(false), 1500);
  };

  const pending = selected?.status === 'pending';
  const wa = nomorWA(selected?.phone);

  return (
    <div className="space-y-4">
      {pendingCount > 0 && (
        <div className="rounded-2xl bg-amber-50 px-4 py-3">
          <p className="text-base font-bold text-amber-900" style={display}>{pendingCount} pendaftaran menunggu</p>
          {(counts.waiting || 0) > 0 && <p className="text-sm text-amber-700">{counts.waiting} bukti transfer perlu dicek</p>}
        </div>
      )}

      <select value={filter} onChange={(e) => { setFilter(e.target.value); setPage(1); }} aria-label="Saring pendaftaran"
        className="h-12 w-full rounded-xl border border-slate-200 bg-white px-4 text-base font-semibold text-slate-700 outline-none focus:border-teal-600">
        {filters.map((x) => (
          <option key={x.key} value={x.key}>{x.label}{x.key === 'waiting' && (counts.waiting || 0) > 0 ? ` (${counts.waiting})` : ''}</option>
        ))}
      </select>

      {muat ? (
        <p className="py-10 text-center text-sm text-slate-400">Memuat pendaftaran...</p>
      ) : items.length === 0 ? (
        <p className="rounded-2xl border border-dashed border-slate-300 py-12 text-center text-sm text-slate-400">Tidak ada pendaftaran.</p>
      ) : (
        <ul className="space-y-3">
          {items.map((r) => {
            const st = unified(r);
            const perlu = r.status === 'pending' && waitingManual(r);
            return (
              <li key={r.id}>
                <button type="button" onClick={() => openItem(r)}
                  className={`flex w-full items-center gap-3 rounded-2xl border bg-white p-4 text-left active:bg-slate-50 ${perlu ? 'border-sky-300 ring-2 ring-sky-100' : 'border-slate-200'}`}>
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-bold text-slate-900">{r.organization_name}</p>
                    <p className="truncate text-sm text-slate-500">RT {r.rt_number} / RW {r.rw_number} · {r.plan?.name || '-'}</p>
                    <p className="truncate text-xs text-slate-400">{r.contact_name} · {tglPendek(r.created_at)}</p>
                    <span className={`mt-2 inline-block rounded-full px-2.5 py-1 text-xs font-bold ${st.cls}`}>{st.label}</span>
                  </div>
                  <ChevronRight size={20} className="shrink-0 text-slate-300" />
                </button>
              </li>
            );
          })}
        </ul>
      )}

      <Pagination meta={meta} onChange={setPage} />

      {selected && (
        <div className="fixed inset-0 z-50 flex items-end bg-black/50" onClick={(e) => { if (e.target === e.currentTarget) setSelected(null); }}>
          <div role="dialog" aria-modal="true" aria-label="Detail pendaftaran" className="flex max-h-[92%] w-full flex-col rounded-t-3xl bg-white text-slate-800">
            <div className="shrink-0 px-5 pt-3">
              <div className="mx-auto mb-3 h-1.5 w-10 rounded-full bg-slate-200" />
              <div className="flex items-start justify-between gap-3 pb-3">
                <div className="min-w-0">
                  <h2 className="truncate text-lg font-extrabold" style={display}>{selected.organization_name}</h2>
                  <span className={`mt-1 inline-block rounded-full px-2.5 py-1 text-xs font-bold ${unified(selected).cls}`}>{unified(selected).label}</span>
                </div>
                <button aria-label="Tutup" onClick={() => setSelected(null)} className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-slate-100 text-slate-500 active:bg-slate-200"><X size={20} /></button>
              </div>
            </div>

            <div className={`flex-1 space-y-4 overflow-y-auto overscroll-contain border-t border-slate-100 px-5 pt-4 ${pending ? 'pb-4' : 'pb-[calc(env(safe-area-inset-bottom)+1.5rem)]'}`}>
              <dl className="space-y-2.5 text-sm">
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
                  <div key={label} className="flex gap-3">
                    <dt className="w-32 shrink-0 text-slate-500">{label}</dt>
                    <dd className="min-w-0 break-words font-medium text-slate-800">{value}</dd>
                  </div>
                ))}
              </dl>

              {wa && (
                <a href={`https://wa.me/${wa}`} target="_blank" rel="noreferrer" className={`${tombolKecil} border border-green-300 bg-green-50 text-green-700 active:bg-green-100`}>
                  <MessageCircle size={18} /> Hubungi lewat WhatsApp
                </a>
              )}

              {selected.public_token && pending && (
                <button type="button" onClick={salinLink} className={`${tombolKecil} border border-slate-300 text-teal-700 active:bg-slate-50`}>
                  <Copy size={16} /> {tersalin ? 'Tautan tersalin' : 'Salin tautan pembayaran'}
                </button>
              )}

              {pending && !isPaid(selected) && (
                <div className={kotak}>
                  <p className="font-bold">Pembayaran transfer</p>
                  <p className={`text-sm ${waitingManual(selected) ? 'font-semibold text-amber-600' : 'text-slate-500'}`}>
                    {waitingManual(selected) ? 'Bukti transfer sudah dikirim, menunggu konfirmasi.' : 'Belum ada bukti transfer dari pendaftar.'}
                  </p>
                  {manualPayment(selected)?.has_proof && (
                    <button type="button" onClick={viewProof} className={`${tombolKecil} border border-slate-300 text-slate-700 active:bg-slate-50`}>Lihat bukti transfer</button>
                  )}
                  <button type="button" onClick={() => payAction('confirm-payment')} disabled={loading} className={`${tombolKecil} bg-teal-700 text-white active:bg-teal-800`}>Konfirmasi lunas dan aktifkan akun</button>
                  {waitingManual(selected) && (
                    <button type="button" onClick={() => payAction('reject-payment')} disabled={loading} className={`${tombolKecil} bg-red-50 text-red-600 active:bg-red-100`}>Tolak bukti</button>
                  )}
                </div>
              )}

              {pending ? (
                <>
                  <div className={kotak}>
                    <p className="font-bold">Masa aktif langganan</p>
                    <label className="block text-sm">
                      <span className="mb-1 block text-slate-500">Mulai aktif</span>
                      <input type="date" value={startDate} onChange={(e) => setStartDate(e.target.value)} className="h-12 w-full rounded-xl border border-slate-300 bg-white px-4 outline-none focus:border-teal-600 focus:ring-2 focus:ring-teal-500" />
                    </label>
                    <div className="flex justify-between gap-3 text-sm">
                      <span className="text-slate-500">Berakhir</span>
                      <span className="text-right font-semibold">{endPreview(startDate, selected.plan?.billing_period)}</span>
                    </div>
                    <p className="text-xs text-slate-400">Dihitung dari periode paket. Berlaku saat akun diaktifkan.</p>
                  </div>
                  <label className="block text-sm">
                    <span className="mb-1.5 block font-bold">Catatan (wajib jika ditolak)</span>
                    <textarea value={notes} onChange={(e) => setNotes(e.target.value)} rows={3} className="w-full resize-none rounded-xl border border-slate-300 bg-white px-4 py-3 outline-none focus:border-teal-600 focus:ring-2 focus:ring-teal-500" />
                  </label>
                </>
              ) : (
                <>
                  {selected.status === 'approved' && (
                    <div className={kotak}>
                      <p className="font-bold">Akses akun</p>
                      <p className="text-sm text-slate-500">Pengurus belum menerima atau lupa password? Buat password baru dan kirim ulang lewat email dan WhatsApp.</p>
                      <button type="button" onClick={resendAccess} disabled={loading} className={`${tombolKecil} bg-teal-700 text-white active:bg-teal-800`}>Kirim ulang akses</button>
                    </div>
                  )}
                  {selected.admin_notes && (
                    <div className="text-sm">
                      <p className="text-slate-500">Catatan admin</p>
                      <p className="font-medium">{selected.admin_notes}</p>
                    </div>
                  )}
                </>
              )}
            </div>

            {pending && (
              <div className="grid shrink-0 grid-cols-2 gap-3 border-t border-slate-200 bg-white px-5 pb-[calc(env(safe-area-inset-bottom)+0.75rem)] pt-3">
                <button type="button" onClick={() => handleProcess('reject')} disabled={loading} className="flex min-h-14 items-center justify-center gap-2 rounded-2xl bg-red-600 text-base font-bold text-white active:bg-red-700 disabled:opacity-70">
                  <Ban size={18} /> Tolak
                </button>
                <button type="button" onClick={() => handleProcess('approve')} disabled={loading} className="flex min-h-14 items-center justify-center gap-2 rounded-2xl bg-emerald-600 text-base font-bold text-white active:bg-emerald-700 disabled:opacity-70">
                  <Check size={18} /> {loading ? 'Memproses...' : 'Setujui'}
                </button>
              </div>
            )}
          </div>
        </div>
      )}

      <ApprovalResultModal data={approved} onClose={() => setApproved(null)} />
    </div>
  );
}
