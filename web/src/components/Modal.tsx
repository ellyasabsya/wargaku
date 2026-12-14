import { useEffect } from 'react';
import { X } from 'lucide-react';

export default function Modal({ title, icon, onClose, children }: { title: string; icon?: any; onClose: () => void; children: any }) {
  useEffect(() => {
    const esc = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', esc);
    return () => window.removeEventListener('keydown', esc);
  }, [onClose]);
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4 max-md:items-end max-md:p-0" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className="max-h-[90vh] w-full max-w-xl space-y-4 overflow-y-auto rounded-xl bg-white p-5 text-slate-800 shadow-xl dark:bg-slate-900 dark:text-white max-md:max-h-[92dvh] max-md:max-w-none max-md:rounded-b-none max-md:rounded-t-2xl max-md:pt-0 max-md:pb-[calc(env(safe-area-inset-bottom)+1.25rem)] max-md:[&_input]:min-h-12 max-md:[&_input]:text-base max-md:[&_button]:min-h-12 max-md:[&_button]:justify-center max-md:[&_a]:min-h-12 max-md:[&_a]:justify-center">
        <div className="flex items-center justify-between gap-3 max-md:sticky max-md:top-0 max-md:z-10 max-md:-mx-5 max-md:border-b max-md:border-slate-100 max-md:bg-white max-md:px-5 max-md:py-2 max-md:dark:border-slate-800 max-md:dark:bg-slate-900">
          <h3 className="flex items-center gap-2 text-base font-bold">{icon}{title}</h3>
          <button aria-label="Tutup" onClick={onClose} className="flex shrink-0 items-center rounded-lg p-1 text-slate-400 max-md:min-w-12 hover:bg-slate-100 hover:text-slate-600 dark:hover:bg-slate-800"><X size={20} /></button>
        </div>
        {children}
      </div>
    </div>
  );
}
