import { useEffect, useState } from 'react';
import { Receipt } from 'lucide-react';
import { api } from '../lib/api';
import { toast } from '../lib/toast';
import Modal from './Modal';
import LinkBox, { LocalNote } from './LinkBox';

const btn = 'inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200';
const small = 'rounded-lg border border-slate-300 px-3 py-2 text-sm font-semibold';

export default function TransferWarga({ onChange }: { onChange: () => void }) {
  const [d, setD] = useState<any>({ token: '', claims: [] });
  const [open, setOpen] = useState(false);
  const load = () => api.get('/cash/transfers').then((r) => setD(r.data)).catch(() => {});
  useEffect(() => { load(); }, []);
  const run = async (job: () => Promise<unknown>) => {
    try { await job(); onChange(); } catch (e: any) { toast.error(e.response?.data?.message || 'Gagal.'); }
    await load();
  };
  const url = `${window.location.origin}/bayar/${d.token}`;
  const proof = (id: number) => run(async () => { const r = await api.get(`/cash/transfers/${id}/proof`, { responseType: 'blob' }); window.open(URL.createObjectURL(r.data), '_blank'); });

  return (
    <>
      <button onClick={() => { setOpen(true); load(); }} className={btn}>
        <Receipt size={16} /> Cek Transfer{d.claims.length > 0 && <span className="rounded-full bg-red-500 px-2 text-xs text-white">{d.claims.length}</span>}
      </button>
      {open && (
        <Modal title="Bukti transfer warga" icon={<Receipt size={20} className="text-teal-600" />} onClose={() => setOpen(false)}>
          <p className="text-sm text-slate-500">Kirim tautan ini ke grup warga. Warga transfer, lalu mengirim buktinya lewat tautan. Anda tinggal memeriksa dan menyetujui.</p>
          <LocalNote />
          <LinkBox url={url} message={'Bayar iuran via transfer dan kirim bukti di sini: ' + url}
            onRenew={() => confirm('Tautan lama akan mati. Lanjutkan?') && run(() => api.post('/cash/transfers/link'))} />
          <div className="space-y-3 border-t border-slate-100 pt-4 dark:border-slate-800">
            <p className="font-semibold">Menunggu diperiksa</p>
            {d.claims.length === 0 && <p className="text-sm text-slate-500">Tidak ada bukti yang menunggu.</p>}
            {d.claims.map((c: any) => (
              <div key={c.id} className="space-y-2 rounded-lg border border-slate-200 p-3 text-sm dark:border-slate-700">
                <p><b>{c.house}</b>, iuran {c.period}, transfer {c.date}</p>
                <p>{c.items.map((i: any) => i.name).join(', ')}: <b>Rp {Number(c.total).toLocaleString('id-ID')}</b></p>
                <div className="flex gap-2 max-md:[&>button]:flex-1">
                  <button className={small} onClick={() => proof(c.id)}>Lihat bukti</button>
                  <button className={`${small} border-teal-700 bg-teal-700 text-white`} onClick={() => confirm('Uang sudah masuk di mutasi rekening?') && run(() => api.post(`/cash/transfers/${c.id}`, { approve: true }))}>Setujui</button>
                  <button className={`${small} text-red-600`} onClick={() => confirm('Tolak bukti ini?') && run(() => api.post(`/cash/transfers/${c.id}`, { approve: false }))}>Tolak</button>
                </div>
              </div>
            ))}
          </div>
        </Modal>
      )}
    </>
  );
}
