import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { CheckCircle2, Mail, MessageCircle } from 'lucide-react';

type Props = {
  open: boolean;
  email?: string;
  phone?: string;
  homePath?: string;
  seconds?: number;
};

export default function SubscribeSuccessModal({ open, email, phone, homePath = '/', seconds = 15 }: Props) {
  const navigate = useNavigate();
  const [left, setLeft] = useState(seconds);

  useEffect(() => {
    if (!open) return;
    setLeft(seconds);
    const t = setInterval(() => setLeft((v) => v - 1), 1000);
    return () => clearInterval(t);
  }, [open, seconds]);

  useEffect(() => {
    if (open && left <= 0) navigate(homePath, { replace: true });
  }, [open, left, homePath, navigate]);

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-sm">
      <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 text-center shadow-2xl dark:border-slate-800 dark:bg-slate-900">
        <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-full bg-emerald-100 text-emerald-600">
          <CheckCircle2 size={30} />
        </div>
        <h3 className="text-base font-bold text-slate-800 dark:text-white">Terima kasih, pendaftaran diterima</h3>
        <p className="mt-2 text-sm text-slate-500">
          Pembayaran atau bukti transfer Anda sudah masuk dan sedang diperiksa admin. Mohon tunggu konfirmasi persetujuan.
        </p>

        <div className="mt-5 space-y-2 rounded-xl bg-slate-50 p-4 text-left text-sm text-slate-600 dark:bg-slate-800 dark:text-slate-300">
          <p className="flex items-start">
            <Mail size={16} className="mr-2 mt-0.5 shrink-0 text-teal-600" />
            <span>Setelah disetujui, <b>email dan password login</b> dikirim ke {email ? <b>{email}</b> : 'email Anda'}. Cek juga folder spam.</span>
          </p>
          {phone && (
            <p className="flex items-start">
              <MessageCircle size={16} className="mr-2 mt-0.5 shrink-0 text-emerald-600" />
              <span>Admin juga dapat mengirim info akun lewat WhatsApp ke <b>{phone}</b>.</span>
            </p>
          )}
        </div>

        <button onClick={() => navigate(homePath, { replace: true })}
          className="mt-5 w-full rounded-lg bg-teal-700 px-4 py-2.5 text-sm font-bold text-white hover:bg-teal-800">
          Kembali ke Beranda
        </button>
        <p className="mt-2 text-xs text-slate-400">Otomatis kembali dalam {Math.max(left, 0)} detik</p>
      </div>
    </div>
  );
}
