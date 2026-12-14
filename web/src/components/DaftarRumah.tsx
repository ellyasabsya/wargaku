import { useEffect, useMemo, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight, Search } from 'lucide-react';
import { api } from '../lib/api';

type Props = {
  data: any;
  run: (job: () => Promise<unknown>) => Promise<void>;
  noteSave: (id: number, k: string, v: string, old: string) => unknown;
  hp?: boolean;
};

const UKURAN = [10, 20, 50];

const toggleIuran = (houseId: number, typeId: number, join: boolean) =>
  api.put(`/cash/houses/${houseId}`, { due_type_id: typeId, join });

function nomorHalaman(now: number, total: number): (number | '…')[] {
  if (total <= 7) return Array.from({ length: total }, (_, i) => i + 1);
  const kumpulan = Array.from(new Set([1, total, now - 1, now, now + 1]))
    .filter((n) => n >= 1 && n <= total)
    .sort((a, b) => a - b);
  const out: (number | '…')[] = [];
  kumpulan.forEach((n, i) => {
    if (i > 0 && n - kumpulan[i - 1] > 1) out.push('…');
    out.push(n);
  });
  return out;
}

function Baris({ h, types, run, noteSave, hp }: any) {
  const [catatan, setCatatan] = useState(!!h.note);
  const inp = `rounded-lg border border-slate-300 bg-transparent px-3 ${hp ? 'py-3 text-base' : 'py-2 text-sm'} dark:border-slate-700`;
  return (
    <div className="space-y-2 py-3 first:pt-0 last:pb-0">
      <div className="flex items-center justify-between gap-3">
        <div className="min-w-0">
          <b className="block truncate">{h.name}</b>
          <p className="truncate text-sm text-slate-500">{h.address}</p>
        </div>
        <input
          className={`${inp} w-28 shrink-0 ${h.house_no ? '' : '!border-amber-400'}`}
          placeholder="No. rumah"
          maxLength={20}
          defaultValue={h.house_no || ''}
          onBlur={(e) => noteSave(h.id, 'house_no', e.target.value, h.house_no || '')}
        />
      </div>
      <div className="flex flex-wrap items-center gap-2">
        {types.map((t: any) => {
          const on = !h.skip.includes(t.id);
          return (
            <button
              type="button"
              key={t.id}
              onClick={() => run(() => toggleIuran(h.id, t.id, !on))}
              className={`rounded-full border font-semibold ${hp ? 'min-h-10 px-4 text-sm' : 'px-3 py-1 text-xs'} ${on ? 'border-teal-700 bg-teal-700 text-white' : 'border-slate-300 text-slate-400 line-through'}`}
            >
              {t.name}
            </button>
          );
        })}
        {!catatan && (
          <button type="button" onClick={() => setCatatan(true)} className="px-1 text-xs font-semibold text-teal-700 hover:underline">
            + Catatan
          </button>
        )}
      </div>
      {catatan && (
        <input
          className={`${inp} w-full`}
          placeholder="Catatan untuk petugas"
          maxLength={150}
          autoFocus={!h.note}
          defaultValue={h.note || ''}
          onBlur={(e) => noteSave(h.id, 'note', e.target.value, h.note || '')}
        />
      )}
    </div>
  );
}

export default function DaftarRumah({ data, run, noteSave, hp }: Props) {
  const [q, setQ] = useState('');
  const [kosong, setKosong] = useState(false);
  const [ukuran, setUkuran] = useState(20);
  const [halaman, setHalaman] = useState(1);
  const atas = useRef<HTMLDivElement>(null);
  const mulai = useRef(true);
  const cari = q.trim().toLowerCase();
  const inp = `rounded-lg border border-slate-300 bg-transparent px-3 ${hp ? 'py-3 text-base' : 'py-2 text-sm'} dark:border-slate-700`;
  const belum = data.houses.filter((h: any) => !h.house_no).length;
  const banyak = data.houses.length > 8;

  const list = useMemo(
    () =>
      data.houses.filter(
        (h: any) =>
          (!kosong || !h.house_no) &&
          (!cari || [h.name, h.address, h.house_no].some((v) => String(v || '').toLowerCase().includes(cari)))
      ),
    [data.houses, cari, kosong]
  );

  const totalHal = Math.max(1, Math.ceil(list.length / ukuran));
  const aktif = Math.min(halaman, totalHal);
  const potong = list.slice((aktif - 1) * ukuran, aktif * ukuran);

  useEffect(() => {
    if (mulai.current) { mulai.current = false; return; }
    atas.current?.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
  }, [aktif, ukuran]);

  const ke = (n: number) => setHalaman(Math.min(Math.max(1, n), totalHal));
  const tbl = `inline-flex items-center justify-center rounded-lg border font-semibold ${hp ? 'min-h-10 min-w-10 px-3 text-sm' : 'h-8 min-w-8 px-2 text-xs'}`;

  return (
    <div className="space-y-3" ref={atas}>
      {banyak && (
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
          <div className="relative flex-1">
            <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              type="search"
              className={`${inp} w-full pl-9`}
              placeholder="Cari nama, alamat, atau no. rumah"
              value={q}
              onChange={(e) => { setQ(e.target.value); setHalaman(1); }}
            />
          </div>
          <button
            type="button"
            onClick={() => { setKosong(!kosong); setHalaman(1); }}
            className={`rounded-full border px-4 py-2 text-sm font-semibold ${kosong ? 'border-amber-500 bg-amber-500 text-white' : 'border-slate-300 text-slate-600 dark:text-slate-300'}`}
          >
            Belum bernomor ({belum})
          </button>
        </div>
      )}

      <div className="divide-y divide-slate-100 dark:divide-slate-800">
        {potong.map((h: any) => (
          <Baris key={h.id} h={h} types={data.types} run={run} noteSave={noteSave} hp={hp} />
        ))}
        {list.length === 0 && <p className="py-6 text-center text-sm text-slate-400">Tidak ada rumah yang cocok.</p>}
      </div>

      {banyak && list.length > 0 && (
        <div className="flex flex-col gap-3 border-t border-slate-100 pt-3 text-xs text-slate-500 sm:flex-row sm:items-center sm:justify-between dark:border-slate-800">
          <div className="flex items-center gap-3">
            <span>Menampilkan {(aktif - 1) * ukuran + 1}–{Math.min(aktif * ukuran, list.length)} dari {list.length} rumah</span>
            <label className="flex items-center gap-1">
              <select
                className="rounded-md border border-slate-300 bg-transparent px-1 py-1 dark:border-slate-700"
                value={ukuran}
                onChange={(e) => { setUkuran(Number(e.target.value)); setHalaman(1); }}
              >
                {UKURAN.map((u) => <option key={u} value={u}>{u}</option>)}
              </select>
              per halaman
            </label>
          </div>

          {totalHal > 1 && (
            <nav className="flex flex-wrap items-center gap-1" aria-label="Halaman">
              <button type="button" disabled={aktif === 1} onClick={() => ke(aktif - 1)} className={`${tbl} border-slate-300 disabled:opacity-40`} aria-label="Sebelumnya">
                <ChevronLeft size={16} />
              </button>
              {nomorHalaman(aktif, totalHal).map((n, i) =>
                n === '…' ? (
                  <span key={`t${i}`} className="px-1">…</span>
                ) : (
                  <button
                    type="button"
                    key={n}
                    onClick={() => ke(n)}
                    aria-current={n === aktif ? 'page' : undefined}
                    className={`${tbl} ${n === aktif ? 'border-teal-700 bg-teal-700 text-white' : 'border-slate-300'}`}
                  >
                    {n}
                  </button>
                )
              )}
              <button type="button" disabled={aktif === totalHal} onClick={() => ke(aktif + 1)} className={`${tbl} border-slate-300 disabled:opacity-40`} aria-label="Berikutnya">
                <ChevronRight size={16} />
              </button>
            </nav>
          )}
        </div>
      )}
    </div>
  );
}
