export type PageMeta = { current_page: number; last_page: number; total: number; from: number | null; to: number | null };

export default function Pagination({ meta, onChange }: { meta: PageMeta | null; onChange: (p: number) => void }) {
  if (!meta || meta.total === 0) return null;
  const { current_page: page, last_page: last } = meta;

  const pages: (number | string)[] = [];
  for (let i = 1; i <= last; i++) {
    if (i === 1 || i === last || Math.abs(i - page) <= 1) pages.push(i);
    else if (pages[pages.length - 1] !== '…') pages.push('…');
  }

  const btn = 'min-w-[2rem] rounded-lg px-2.5 py-1.5 text-sm font-semibold transition-colors';
  const idle = 'border border-slate-200 bg-white text-slate-600 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300';

  return (
    <div className="flex flex-col items-center justify-between gap-3 px-1 pt-4 sm:flex-row">
      <p className="text-xs text-slate-500">Menampilkan {meta.from}-{meta.to} dari {meta.total}</p>
      {last > 1 && (
        <div className="flex flex-wrap items-center gap-1">
          <button disabled={page <= 1} onClick={() => onChange(page - 1)} className={`${btn} ${idle} disabled:opacity-40`}>Sebelumnya</button>
          {pages.map((p, i) =>
            p === '…' ? (
              <span key={`e${i}`} className="px-1 text-slate-400">…</span>
            ) : (
              <button key={p} onClick={() => onChange(p as number)} className={`${btn} ${p === page ? 'bg-teal-700 text-white' : idle}`}>{p}</button>
            )
          )}
          <button disabled={page >= last} onClick={() => onChange(page + 1)} className={`${btn} ${idle} disabled:opacity-40`}>Berikutnya</button>
        </div>
      )}
    </div>
  );
}
