import { Link } from 'react-router-dom';
import { ChevronLeft } from 'lucide-react';

export default function PageHeader({ title, desc }: { title: string; desc?: string }) {
  return (
    <div className="space-y-1.5">
      <Link to="/keuangan" className="inline-flex items-center gap-1 text-sm font-medium text-teal-700 hover:underline"><ChevronLeft size={16} /> Kembali ke Buku Kas</Link>
      <h1 className="text-2xl font-bold text-slate-800 dark:text-white">{title}</h1>
      {desc && <p className="text-sm text-slate-500">{desc}</p>}
    </div>
  );
}
