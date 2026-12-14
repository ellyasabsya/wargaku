import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Check, ChevronDown, ChevronLeft, FileText, LockKeyhole, LogIn, ScanLine, Sparkles, Users, Wallet } from 'lucide-react';
import Harga from './Harga';
import BannerStatus from './BannerStatus';

const display = { fontFamily: "'Bricolage Grotesque', 'Plus Jakarta Sans', sans-serif" };

const FITUR = [
  { Ikon: Users, t: 'Data warga rapi', d: 'Semua KK dan anggota keluarga dalam satu daftar yang cepat dicari.', w: 'bg-teal-100 text-teal-800' },
  { Ikon: ScanLine, t: 'Scan KK', d: 'Foto kartu keluarga, formulir terisi sendiri. Tinggal cek dan simpan.', w: 'bg-sky-100 text-sky-700' },
  { Ikon: FileText, t: 'Surat tanpa antre', d: 'Warga mengajukan dari HP, RT menyetujui, PDF langsung siap.', w: '' },
  { Ikon: Wallet, t: 'Iuran dan kas transparan', d: 'Lihat siapa yang sudah lunas, siapa yang belum, dan saldo kas hari ini.', w: 'bg-emerald-100 text-emerald-700' },
  { Ikon: LockKeyhole, t: 'Data tiap RT terpisah', d: 'Setiap RT punya ruang data sendiri dan tidak tercampur dengan RT lain.', w: 'bg-violet-100 text-violet-700' },
];

const LANGKAH = [
  ['Buat akun RT', 'Isi nama RT dan data pengurus, kurang dari dua menit.'],
  ['Pilih paket dan bayar', 'Pilih paket yang sesuai, lalu selesaikan pembayaran.'],
  ['Mulai kelola', 'Akun aktif otomatis. Tambahkan warga dan mulai tagih iuran.'],
];
const FAQ = [
  ['Siapa yang berlangganan?', 'Pengurus RT. Satu langganan untuk satu RT, warga tidak perlu membayar apa pun.'],
  ['Bagaimana cara mulai?', 'Ketuk Daftar, buat akun, pilih paket, lalu bayar. Akun aktif setelah pembayaran terkonfirmasi.'],
  ['Apakah perlu memasang aplikasi?', 'Tidak wajib. Wargaku berjalan di browser dan bisa dipasang ke layar utama HP seperti aplikasi.'],
  ['Bisakah berhenti kapan saja?', 'Bisa. Langganan tidak diperpanjang otomatis jika Anda tidak melanjutkan, dan data tetap bisa diunduh.'],
  ['Apakah data warga aman?', 'Data tiap RT dipisahkan secara ketat dan hanya dapat dibuka oleh pengurus yang berwenang.'],
];
const JAMINAN = ['Akun aktif setelah bayar', 'Warga tidak perlu bayar', 'Tanpa pasang aplikasi'];

function Fitur({ tutup }: { tutup: () => void }) {
  const unggulan = FITUR.find((x) => x.t === 'Surat tanpa antre')!;
  const lain = FITUR.filter((x) => x !== unggulan);
  return (
    <div className="absolute inset-0 z-50 flex flex-col overflow-hidden bg-[#06302f] text-white">
      <div className="pointer-events-none absolute inset-0 opacity-[0.06]" style={{ backgroundImage: 'linear-gradient(#fff 1px, transparent 1px), linear-gradient(90deg, #fff 1px, transparent 1px)', backgroundSize: '40px 40px' }} />
      <div className="pointer-events-none absolute -right-20 -top-20 h-64 w-64 rounded-full bg-amber-400/20 blur-[80px]" />
      <header className="relative shrink-0 pt-[env(safe-area-inset-top)]">
        <div className="flex h-14 items-center justify-between px-2">
          <button aria-label="Kembali" onClick={tutup} className="flex h-11 w-11 items-center justify-center rounded-full text-white active:bg-white/10"><ChevronLeft size={24} /></button>
          <img src="/brand/logo.png" alt="Wargaku" className="mr-3 h-8 w-auto brightness-0 invert" />
        </div>
      </header>
      <div className="relative shrink-0 px-6 pb-6 pt-1">
        <p className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-white/5 px-3 py-1 text-xs text-teal-100"><Sparkles size={13} className="text-amber-300" /> Dibuat khusus untuk pengurus RT</p>
        <h1 className="mt-3 text-[1.7rem] font-extrabold leading-[1.15] tracking-tight" style={display}>Semua urusan RT, dari satu HP.</h1>
        <p className="mt-2 text-sm leading-6 text-teal-50/80">Lima fitur yang bikin pengurus lebih tenang dan warga lebih cepat terlayani.</p>
      </div>

      <div className="relative flex min-h-0 flex-1 flex-col rounded-t-3xl bg-slate-50 text-slate-800">
        <div className="flex-1 space-y-3 overflow-y-auto overscroll-contain px-5 pb-6 pt-6">
          <div className="relative overflow-hidden rounded-3xl bg-[#06302f] p-5 text-white shadow-lg shadow-teal-900/20">
            <div className="pointer-events-none absolute -right-10 -top-10 h-36 w-36 rounded-full bg-amber-400/25 blur-[50px]" />
            <div className="relative flex items-center justify-between">
              <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-amber-400 text-teal-950"><unggulan.Ikon size={24} /></span>
              <span className="rounded-full bg-amber-400 px-2.5 py-1 text-xs font-bold text-teal-950">Unggulan</span>
            </div>
            <p className="relative mt-4 text-xl font-extrabold" style={display}>{unggulan.t}</p>
            <p className="relative mt-1 text-sm leading-6 text-teal-50/80">{unggulan.d}</p>
            <div className="relative mt-4 flex flex-wrap items-center gap-2 text-xs font-semibold">
              {['Warga mengajukan', 'RT menyetujui', 'PDF siap'].map((x) => (
                <span key={x} className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-3 py-1.5"><Check size={13} className="text-amber-300" />{x}</span>
              ))}
            </div>
          </div>

          {lain.map(({ Ikon, t, d, w }) => (
            <div key={t} className="flex gap-4 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
              <span className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl ${w}`}><Ikon size={22} /></span>
              <div className="min-w-0"><p className="font-bold text-slate-900">{t}</p><p className="mt-0.5 text-sm leading-6 text-slate-500">{d}</p></div>
            </div>
          ))}

          <h2 className="px-1 pt-5 text-lg font-extrabold text-slate-900" style={display}>Mulai dalam tiga langkah</h2>
          <ol className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
            {LANGKAH.map(([t, d], i) => (
              <li key={t} className="flex gap-4">
                <div className="flex flex-col items-center">
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-amber-400 font-extrabold text-teal-950" style={display}>{i + 1}</span>
                  {i < LANGKAH.length - 1 && <span className="my-1 w-0.5 flex-1 rounded bg-amber-300" />}
                </div>
                <div className={i < LANGKAH.length - 1 ? 'pb-5' : ''}>
                  <p className="font-bold text-slate-900">{t}</p>
                  <p className="mt-0.5 text-sm leading-6 text-slate-500">{d}</p>
                </div>
              </li>
            ))}
          </ol>

          <div className="flex flex-wrap justify-center gap-x-4 gap-y-2 pt-3 text-xs font-semibold text-slate-500">
            {JAMINAN.map((x) => <span key={x} className="inline-flex items-center gap-1.5"><Check size={14} className="text-teal-700" />{x}</span>)}
          </div>
        </div>

        <div className="shrink-0 border-t border-slate-200 bg-white px-5 pb-[calc(env(safe-area-inset-bottom)+0.75rem)] pt-3">
          <Link to="/daftar" className="flex min-h-14 items-center justify-center gap-2 rounded-2xl bg-amber-400 text-base font-bold text-teal-950 shadow-md shadow-amber-500/20 active:bg-amber-300">Daftar sekarang <ArrowRight size={18} /></Link>
          <p className="mt-2 text-center text-sm text-slate-500">Sudah punya akun? <Link to="/login" className="font-bold text-teal-700">Masuk</Link></p>
        </div>
      </div>
    </div>
  );
}

function Bantuan({ tutup }: { tutup: () => void }) {
  const [buka, setBuka] = useState<number | null>(0);
  return (
    <div className="absolute inset-0 z-50 flex flex-col overflow-hidden bg-[#06302f] text-white">
      <div className="pointer-events-none absolute inset-0 opacity-[0.06]" style={{ backgroundImage: 'linear-gradient(#fff 1px, transparent 1px), linear-gradient(90deg, #fff 1px, transparent 1px)', backgroundSize: '40px 40px' }} />
      <div className="pointer-events-none absolute -right-20 -top-20 h-64 w-64 rounded-full bg-amber-400/20 blur-[80px]" />
      <header className="relative shrink-0 pt-[env(safe-area-inset-top)]">
        <div className="flex h-14 items-center justify-between px-2">
          <button aria-label="Kembali" onClick={tutup} className="flex h-11 w-11 items-center justify-center rounded-full text-white active:bg-white/10"><ChevronLeft size={24} /></button>
          <img src="/brand/logo.png" alt="Wargaku" className="mr-3 h-8 w-auto brightness-0 invert" />
        </div>
      </header>
      <div className="relative shrink-0 px-6 pb-6 pt-1">
        <h1 className="text-[1.7rem] font-extrabold leading-[1.15] tracking-tight" style={display}>Ada yang ingin ditanyakan?</h1>
        <p className="mt-2 text-sm leading-6 text-teal-50/80">Jawaban singkat untuk {FAQ.length} pertanyaan yang paling sering diajukan pengurus RT.</p>
      </div>

      <div className="relative flex min-h-0 flex-1 flex-col rounded-t-3xl bg-slate-50 text-slate-800">
        <div className="flex-1 space-y-3 overflow-y-auto overscroll-contain px-5 pb-6 pt-6">
          {FAQ.map(([q, a], i) => {
            const on = buka === i;
            return (
              <div key={q} className={`overflow-hidden rounded-2xl border-2 transition-colors ${on ? 'border-teal-700 bg-teal-50/70' : 'border-slate-200 bg-white'}`}>
                <button type="button" onClick={() => setBuka(on ? null : i)} aria-expanded={on} className="flex min-h-16 w-full items-center gap-3 px-4 py-3 text-left">
                  <span className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-sm font-extrabold ${on ? 'bg-amber-400 text-teal-950' : 'bg-slate-100 text-slate-500'}`} style={display}>{i + 1}</span>
                  <span className="flex-1 font-bold text-slate-900">{q}</span>
                  <ChevronDown size={20} className={`shrink-0 text-teal-700 transition-transform ${on ? 'rotate-180' : ''}`} />
                </button>
                <div aria-hidden={!on} className={`grid transition-[grid-template-rows] duration-200 ${on ? 'grid-rows-[1fr]' : 'grid-rows-[0fr]'}`}>
                  <div className="overflow-hidden">
                    <p className="pb-4 pl-[3.75rem] pr-4 text-sm leading-6 text-slate-600">{a}</p>
                  </div>
                </div>
              </div>
            );
          })}
        </div>

        <div className="shrink-0 border-t border-slate-200 bg-white px-5 pb-[calc(env(safe-area-inset-bottom)+0.75rem)] pt-3">
          <Link to="/daftar" className="flex min-h-14 items-center justify-center gap-2 rounded-2xl bg-amber-400 text-base font-bold text-teal-950 shadow-md shadow-amber-500/20 active:bg-amber-300">Daftar sekarang <ArrowRight size={18} /></Link>
          <p className="mt-2 text-center text-sm text-slate-500">Sudah punya akun? <Link to="/login" className="font-bold text-teal-700">Masuk</Link></p>
        </div>
      </div>
    </div>
  );
}

export default function Tamu() {
  useEffect(() => {
    const m = document.querySelector('meta[name="theme-color"]');
    m?.setAttribute('content', '#06302f');
    return () => m?.setAttribute('content', '#ffffff');
  }, []);
  const [lembar, setLembar] = useState<'fitur' | 'harga' | 'bantuan' | null>(null);
  const judul = { fitur: 'Fitur', harga: 'Harga', bantuan: 'Bantuan' };

  return (
    <div className="fixed inset-x-0 top-[var(--vvt,0px)] h-[var(--vvh,100dvh)] flex flex-col overflow-hidden bg-[#06302f] text-white">
      <div className="pointer-events-none absolute inset-0 opacity-[0.06]" style={{ backgroundImage: 'linear-gradient(#fff 1px, transparent 1px), linear-gradient(90deg, #fff 1px, transparent 1px)', backgroundSize: '40px 40px' }} />
      <div className="pointer-events-none absolute -right-20 -top-20 h-72 w-72 rounded-full bg-amber-400/20 blur-[90px]" />
      <BannerStatus />

      <main className="relative flex flex-1 flex-col px-6 pb-[calc(env(safe-area-inset-bottom)+1.25rem)] pt-[calc(env(safe-area-inset-top)+1.5rem)]">
        <div className="flex flex-1 flex-col items-center justify-center text-center">
          <img src="/brand/logo.png" alt="Wargaku" className="h-14 w-auto brightness-0 invert" />
          <h1 className="mt-10 text-3xl font-extrabold leading-[1.15] tracking-tight" style={display}>Urusan warga selesai, tanpa buku catatan.</h1>
          <p className="mt-4 max-w-xs text-base leading-7 text-teal-50/80">Data warga, surat, dan iuran RT dalam satu aplikasi.</p>
        </div>

        <Link to="/daftar" className="flex min-h-14 items-center justify-center gap-2 rounded-2xl bg-amber-400 text-base font-bold text-teal-950 shadow-lg shadow-black/20 active:bg-amber-300">Daftar &amp; berlangganan <ArrowRight size={18} /></Link>
        <Link to="/login" className="mt-3 flex min-h-14 items-center justify-center gap-2 rounded-2xl border border-white/40 text-base font-semibold active:bg-white/10"><LogIn size={18} /> Masuk</Link>

        <div className="mt-4 flex items-center justify-center text-sm font-semibold text-teal-100">
          {(['fitur', 'harga', 'bantuan'] as const).map((k, i) => (
            <span key={k} className="flex items-center">
              {i > 0 && <span className="text-white/25">|</span>}
              <button onClick={() => setLembar(k)} className="min-h-11 px-5 active:text-white">{judul[k]}</button>
            </span>
          ))}
        </div>
              <Link to="/privasi" aria-label="Buka Kebijakan Privasi Wargaku" className="flex min-h-11 items-center justify-center text-xs font-semibold text-teal-100/70 underline underline-offset-2 active:text-white">Kebijakan Privasi</Link>
      </main>

      {lembar === 'fitur' && <Fitur tutup={() => setLembar(null)} />}
      {lembar === 'harga' && <Harga tutup={() => setLembar(null)} />}

      {lembar === 'bantuan' && <Bantuan tutup={() => setLembar(null)} />}
    </div>
  );
}
