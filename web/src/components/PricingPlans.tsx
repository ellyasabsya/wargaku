import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Check, ArrowRight } from 'lucide-react';
import type { CSSProperties } from 'react';
import { api } from '../lib/api';

const rupiah = (n: number) => 'Rp ' + Math.round(n).toLocaleString('id-ID');

export default function PricingPlans({ display }: { display?: CSSProperties }) {
  const [plans, setPlans] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [yearly, setYearly] = useState(false);

  useEffect(() => {
    api.get('/plans')
      .then((res) => setPlans(res.data))
      .catch(() => setPlans([]))
      .finally(() => setLoading(false));
  }, []);

  const hasPrice = plans.some((p) => p.price);

  return (
    <section id="harga" className="scroll-mt-20 bg-[#06302f] py-20 text-white">
      <div className="mx-auto max-w-6xl px-5">
        <div className="text-center">
          <h2 className="text-3xl font-extrabold tracking-tight sm:text-4xl" style={display}>Satu harga untuk satu RT.</h2>
          <p className="mx-auto mt-4 max-w-xl text-teal-100/80">Warga tidak perlu berlangganan. Bayar tahunan dan hemat setara dua bulan.</p>
          {hasPrice && (
            <div className="mx-auto mt-8 inline-flex rounded-full bg-white/10 p-1 text-sm font-semibold">
              <button onClick={() => setYearly(false)} className={`rounded-full px-5 py-2 transition ${!yearly ? 'bg-white text-teal-900' : 'text-teal-100'}`}>Bulanan</button>
              <button onClick={() => setYearly(true)} className={`rounded-full px-5 py-2 transition ${yearly ? 'bg-white text-teal-900' : 'text-teal-100'}`}>Tahunan</button>
            </div>
          )}
        </div>

        {loading && <p className="mt-12 text-center text-sm text-teal-100/60">Memuat paket...</p>}
        {!loading && plans.length === 0 && (
          <p className="mt-12 text-center text-sm text-teal-100/60">Paket belum tersedia. Silakan kembali lagi nanti.</p>
        )}

        <div className={`mt-12 grid gap-6 ${plans.length >= 3 ? 'md:grid-cols-3' : 'md:grid-cols-2'}`}>
          {plans.map((p) => {
            const monthly = Number(p.price) || 0;
            const shown = yearly ? (monthly * 10) / 12 : monthly;
            return (
              <article key={p.id} className={`relative flex flex-col rounded-2xl p-8 ${p.is_featured ? 'bg-white text-slate-800 ring-4 ring-amber-400' : 'bg-white/[0.06] ring-1 ring-white/15'}`}>
                {p.is_featured && <span className="absolute -top-3.5 left-8 rounded-full bg-amber-400 px-3 py-1 text-xs font-bold text-teal-950">Paling dipilih</span>}
                <h3 className="text-2xl font-extrabold" style={display}>{p.name}</h3>
                <p className={`mt-2 min-h-[3rem] text-sm leading-6 ${p.is_featured ? 'text-slate-500' : 'text-teal-100/70'}`}>{p.description}</p>

                {monthly > 0 ? (
                  <>
                    <p className="mt-6 flex items-baseline gap-x-2 whitespace-nowrap">
                      <span className="whitespace-nowrap text-3xl font-extrabold" style={display}>{rupiah(shown)}</span>
                      <span className={`whitespace-nowrap text-sm ${p.is_featured ? 'text-slate-400' : 'text-teal-100/60'}`}>/ bulan</span>
                    </p>
                    {yearly && <p className="mt-1 text-sm font-semibold text-amber-500">Ditagih {rupiah(monthly * 10)} per tahun</p>}
                  </>
                ) : (
                  <p className={`mt-6 text-lg font-bold ${p.is_featured ? 'text-slate-600' : 'text-teal-100'}`}>Harga akan diumumkan</p>
                )}

                <ul className="mt-7 flex-1 space-y-3 text-sm">
                  {(p.features || []).map((f: any) => (
                    <li key={f.key} className="flex items-start gap-2.5">
                      <Check size={17} className={`mt-0.5 shrink-0 ${p.is_featured ? 'text-teal-700' : 'text-amber-300'}`} />
                      <span>
                        {f.label}
                        {f.pivot?.quota ? ` (maks. ${f.pivot.quota} ${f.limit_label}${f.limit_unit === 'bulanan' ? ' / bulan' : ''})` : ''}
                      </span>
                    </li>
                  ))}
                  {(p.highlights || []).map((h: string) => (
                    <li key={h} className="flex items-start gap-2.5">
                      <Check size={17} className={`mt-0.5 shrink-0 ${p.is_featured ? 'text-teal-700' : 'text-amber-300'}`} />
                      <span>{h}</span>
                    </li>
                  ))}
                </ul>

                <Link
                  to={`/daftar?paket=${p.slug}&periode=${yearly ? 'tahunan' : 'bulanan'}`}
                  className={`mt-8 flex w-full items-center justify-center gap-2 whitespace-nowrap rounded-xl px-5 py-3.5 text-sm font-bold transition ${p.is_featured ? 'bg-teal-800 text-white hover:bg-teal-900' : 'bg-white text-teal-900 hover:bg-teal-50'}`}
                >Pilih paket ini <ArrowRight size={18} /></Link>
              </article>
            );
          })}
        </div>

        <p className="mt-8 text-center text-sm text-teal-100/60">Harga sudah termasuk semua fitur pada paket. Pembayaran dilakukan saat pendaftaran.</p>
      </div>
    </section>
  );
}
