import { useState } from 'react';
import { CheckCircle2, Mail, MessageCircle, Copy, X, AlertTriangle } from 'lucide-react';

// 0812... atau 812... atau +62812... -> 62812...
const waNumber = (raw?: string) => {
  let n = (raw || '').replace(/\D/g, '');
  if (n.startsWith('0')) n = '62' + n.slice(1);
  else if (n.startsWith('8')) n = '62' + n;
  return n;
};

export default function ApprovalResultModal({ data, onClose }: { data: any; onClose: () => void }) {
  const [copied, setCopied] = useState(false);
  if (!data) return null;

  const reg = data.registration || {};
  const cred = data.credentials || {};
  const phone = waNumber(reg.phone);

  const message =
    `Halo ${reg.contact_name || ''},\n\n` +
    `Pendaftaran ${reg.organization_name || ''} di Wargaku sudah diaktifkan dan akun Anda siap dipakai` +
    (data.plan_name ? ` (paket ${data.plan_name})` : '') + `.\n\n` +
    `Email: ${cred.email}\n` +
    `Password sementara: ${cred.password}\n` +
    `Masuk di: ${data.login_url}\n\n` +
    `Demi keamanan, segera ganti password setelah login pertama lewat menu Profil Saya.`;

  const waLink = `https://wa.me/${phone}?text=${encodeURIComponent(message)}`;

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(message);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      alert('Gagal menyalin');
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-sm">
      <div className="w-full max-w-lg overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl dark:border-slate-800 dark:bg-slate-900">
        <div className="flex items-start justify-between border-b border-slate-100 p-5 dark:border-slate-800">
          <div>
            <h3 className="flex items-center text-base font-bold text-slate-800 dark:text-white">
              <CheckCircle2 size={20} className="mr-2 text-emerald-500" /> Akun diaktifkan
            </h3>
            <p className="mt-1 text-sm text-slate-500">{reg.organization_name}</p>
          </div>
          <button onClick={onClose} className="rounded-lg bg-slate-100 p-1.5 text-slate-400 hover:text-slate-600 dark:bg-slate-800">
            <X size={18} />
          </button>
        </div>

        <div className="space-y-4 p-5">
          {data.email_sent === false ? (
            <div className="flex items-start gap-2 rounded-lg bg-amber-50 p-3 text-sm text-amber-800">
              <AlertTriangle size={16} className="mt-0.5 shrink-0" />
              <span>Email ke <b>{cred.email}</b> gagal terkirim. Kirim lewat WhatsApp di bawah.</span>
            </div>
          ) : (
            <div className="flex items-start gap-2 rounded-lg bg-emerald-50 p-3 text-sm text-emerald-800">
              <Mail size={16} className="mt-0.5 shrink-0" />
              <span>Email akun sudah dikirim otomatis ke <b>{cred.email}</b>.</span>
            </div>
          )}

          <div>
            <p className="mb-1.5 text-xs font-semibold uppercase tracking-wide text-slate-500">Pesan yang akan dikirim</p>
            <pre className="max-h-56 overflow-auto whitespace-pre-wrap rounded-lg border border-slate-200 bg-slate-50 p-3 font-sans text-sm text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200">{message}</pre>
          </div>

          {phone ? (
            <a href={waLink} target="_blank" rel="noreferrer"
              className="flex w-full items-center justify-center rounded-lg bg-emerald-600 px-4 py-2.5 text-sm font-bold text-white hover:bg-emerald-700">
              <MessageCircle size={18} className="mr-2" /> Kirim via WhatsApp ke +{phone}
            </a>
          ) : (
            <p className="rounded-lg bg-red-50 p-3 text-sm text-red-700">Nomor HP pendaftar tidak ada atau tidak valid, jadi tombol WhatsApp tidak tersedia.</p>
          )}

          <div className="flex gap-3">
            <button onClick={copy} className="flex flex-1 items-center justify-center rounded-lg border border-slate-200 px-4 py-2 text-sm font-medium text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300">
              <Copy size={16} className="mr-2" /> {copied ? 'Tersalin' : 'Salin pesan'}
            </button>
            <button onClick={onClose} className="flex-1 rounded-lg bg-teal-700 px-4 py-2 text-sm font-medium text-white hover:bg-teal-800">Selesai</button>
          </div>
        </div>
      </div>
    </div>
  );
}
