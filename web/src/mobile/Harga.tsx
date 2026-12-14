import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Check, ChevronLeft } from 'lucide-react';
import { api } from '../lib/api';

const display = { fontFamily: "'Bricolage Grotesque', 'Plus Jakarta Sans', sans-serif" };
const rupiah = (n: number) => 'Rp ' + Math.round(n).toLocaleString('id-ID');
const labelFitur = (f: any) => f.label + (f.pivot?.quota ? ` (maks. ${f.pivot.quota} ${f.limit_label}${f.limit_unit === 'bulanan' ? ' / bulan' : ''})` : '');

// Layar Harga untuk HP. Data paket dan tautan ke pendaftaran sama dengan PricingPlans versi web.
export default function Harga({ tutup }: { tutup: () => void }) {
  const [plans, setPlans] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [tahunan, setTahunan] = useState(false);
  const [pilihId, setPilihId] = useState<number | null>(null);

  useEffect(() => {
    api.get('/plans')
      .then((res) => setPlans(res.data))
      .catch(() => setPlans([]))
      .finally(() => setLoading(false));
  }, []);

  const urut = [...plans].sort((a, b) => Number(!!b.is_featured) - Number(!!a.is_featured));
  const terpilih = urut.find((p) => p.id === pilihId) || urut[0];
  const adaHarga = plans.some((p) => Number(p.price) > 0);
  const tampil = (p: any) => { const b = Number(p.price) || 0; return tahunan ? (b * 10) / 12 : b; };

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
        <h1 className="text-[1.7rem] font-extrabold leading-[1.15] tracking-tight" style={display}>Pilih paket untuk RT Anda.</h1>
        <p className="mt-2 text-sm leading-6 text-teal-50/80">Warga tidak perlu berlangganan. Bayar tahunan dan hemat setara dua bulan.</p>
        {adaHarga && (
          <div role="group" aria-label="Periode tagihan" className="mt-5 flex rounded-full bg-white/10 p-1 text-sm font-semibold">
            {[false, true].map((t) => (
              <button key={String(t)} type="button" aria-pressed={tahunan === t} onClick={() => setTahunan(t)}
                className={`flex min-h-11 flex-1 items-center justify-center gap-1.5 rounded-full transition ${tahunan === t ? 'bg-white text-teal-900' : 'text-teal-100'}`}>
                {t ? 'Tahunan' : 'Bulanan'}
                {t && <span className="rounded-full bg-amber-400 px-2 py-0.5 text-[10px] font-bold text-teal-950">Hemat 2 bulan</span>}
              </button>
            ))}
          </div>
        )}
      </div>

      <div className="relative flex min-h-0 flex-1 flex-col rounded-t-3xl bg-slate-50 text-slate-800">
        <div className="flex-1 space-y-4 overflow-y-auto overscroll-contain px-5 pb-6 pt-6">
          {loading && <p className="py-10 text-center text-sm text-slate-400">Memuat paket...</p>}
          {!loading && plans.length === 0 && <p className="py-10 text-center text-sm text-slate-500">Paket belum tersedia. Silakan kembali lagi nanti.</p>}

          <div role="radiogroup" aria-label="Pilih paket" className="space-y-4">
            {urut.map((p) => {
              const on = terpilih?.id === p.id;
              const bulanan = Number(p.price) || 0;
              return (
                <div key={p.id} role="radio" aria-checked={on} tabIndex={0} onClick={() => setPilihId(p.id)}
                  onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); setPilihId(p.id); } }}
                  className={`cursor-pointer rounded-2xl border-2 p-5 outline-none transition ${on ? 'border-teal-700 bg-teal-50/70' : 'border-slate-200 bg-white'}`}>
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      {p.is_featured && <span className="mb-2 inline-block rounded-full bg-amber-400 px-2.5 py-0.5 text-xs font-bold text-teal-950">Paling dipilih</span>}
                      <h3 className="text-xl font-extrabold text-slate-900" style={display}>{p.name}</h3>
                      {p.description && <p className="mt-1 text-sm leading-6 text-slate-500">{p.description}</p>}
                    </div>
                    <span className={`mt-1 flex h-6 w-6 shrink-0 items-center justify-center rounded-full border-2 ${on ? 'border-teal-700 bg-teal-700' : 'border-slate-300'}`}>{on && <Check size={14} className="text-white" />}</span>
                  </div>

                  {bulanan > 0 ? (
                    <>
                      <p className="mt-4 flex items-baseline gap-x-2 whitespace-nowrap">
                        <span className="text-3xl font-extrabold text-teal-900" style={display}>{rupiah(tampil(p))}</span>
                        <span className="text-sm text-slate-400">/ bulan</span>
                      </p>
                      {tahunan && <p className="mt-1 text-sm font-semibold text-amber-600">Ditagih {rupiah(bulanan * 10)} per tahun</p>}
                    </>
                  ) : (
                    <p className="mt-4 text-lg font-bold text-slate-600">Harga akan diumumkan</p>
                  )}

                  <ul className="mt-4 space-y-2.5 border-t border-slate-200/70 pt-4 text-sm text-slate-700">
                    {(p.features || []).map((f: any) => (
                      <li key={f.key} className="flex items-start gap-2.5"><Check size={17} className="mt-0.5 shrink-0 text-teal-700" /><span>{labelFitur(f)}</span></li>
                    ))}
                    {(p.highlights || []).map((h: string) => (
                      <li key={h} className="flex items-start gap-2.5"><Check size={17} className="mt-0.5 shrink-0 text-teal-700" /><span>{h}</span></li>
                    ))}
                  </ul>
                </div>
              );
            })}
          </div>
        </div>

        <div className="shrink-0 border-t border-slate-200 bg-white px-5 pb-[calc(env(safe-area-inset-bottom)+0.75rem)] pt-3">
          {terpilih ? (
            <>
              <Link to={`/daftar?paket=${terpilih.slug}&periode=${tahunan ? 'tahunan' : 'bulanan'}`} className="flex min-h-14 items-center justify-center gap-2 rounded-2xl bg-amber-400 text-base font-bold text-teal-950 shadow-md shadow-amber-500/20 active:bg-amber-300">
                Daftar paket {terpilih.name} <ArrowRight size={18} />
              </Link>
              <p className="mt-2 text-center text-xs text-slate-500">Pembayaran dilakukan saat pendaftaran.</p>
            </>
          ) : (
            <div className="flex min-h-14 items-center justify-center rounded-2xl bg-slate-200 text-base font-bold text-slate-400">Paket belum tersedia</div>
          )}
        </div>
      </div>
    </div>
  );
}
