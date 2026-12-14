import { useState } from 'react';
import { Link } from 'react-router-dom';

export const SAH_TEXT = 'Surat ini sah apabila telah ditandatangani dan dibubuhi cap basah oleh Pengurus RT atau RW.';

const KEY = 'wargaku:pengajuan-surat';
type Tersimpan = { token: string; nomor: string; waktu: number };

function baca(): Tersimpan[] {
  try {
    const v = JSON.parse(localStorage.getItem(KEY) || '[]');
    return Array.isArray(v) ? v.filter((x) => x && typeof x.token === 'string') : [];
  } catch {
    return [];
  }
}

export function simpanPengajuan(d: any) {
  if (!d || !d.public_token) return;
  try {
    const rest = baca().filter((x) => x.token !== d.public_token);
    rest.unshift({ token: d.public_token, nomor: String(d.submission_number || ''), waktu: Date.now() });
    localStorage.setItem(KEY, JSON.stringify(rest.slice(0, 10)));
  } catch { /* penyimpanan browser tidak tersedia */ }
}

export function PengajuanTersimpan() {
  const [items] = useState<Tersimpan[]>(baca);
  if (items.length === 0) return null;
  return (
    <div className="mt-2 text-xs">
      <span>Pengajuan Anda sebelumnya di perangkat ini: </span>
      {items.map((x, i) => (
        <span key={x.token}>
          {i > 0 && ' · '}
          <Link to={`/surat/status/${x.token}`} className="font-mono font-semibold underline">
            {x.nomor || 'Lihat status'}
          </Link>
        </span>
      ))}
    </div>
  );
}

type Tahap = 'done' | 'active' | 'warn' | 'todo';

export function ProgresPengajuan({ status }: { status: string }) {
  const akhir = status === 'disetujui' ? 'ok' : status === 'ditolak' ? 'no' : status === 'perlu_perbaikan' ? 'fix' : null;
  const steps: { label: string; state: Tahap }[] = [
    { label: 'Diajukan', state: 'done' },
    { label: 'Diperiksa RT', state: akhir ? 'done' : 'active' },
    {
      label: akhir === 'ok' ? 'Disetujui' : akhir === 'no' ? 'Ditolak' : akhir === 'fix' ? 'Perlu perbaikan' : 'Hasil',
      state: akhir === 'ok' ? 'done' : akhir ? 'warn' : 'todo',
    },
  ];
  const dot: Record<Tahap, string> = {
    done: 'bg-teal-700 text-white',
    active: 'bg-amber-400 text-white',
    warn: 'bg-red-500 text-white',
    todo: 'bg-slate-200 text-slate-500',
  };
  return (
    <ol className="flex items-start justify-between gap-2">
      {steps.map((s, i) => (
        <li key={s.label} className="flex flex-1 flex-col items-center text-center">
          <span className={`flex h-7 w-7 items-center justify-center rounded-full text-xs font-bold ${dot[s.state]}`}>{i + 1}</span>
          <span className={`mt-1 text-xs ${s.state === 'todo' ? 'text-slate-400' : 'font-semibold text-slate-700'}`}>{s.label}</span>
        </li>
      ))}
    </ol>
  );
}
