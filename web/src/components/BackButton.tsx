import { useNavigate, useLocation } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';

type Props = { to?: string; fallback?: string; label?: string; className?: string; tone?: 'light' | 'dark' };

export default function BackButton({ to, fallback = '/', label = 'Kembali', className = '', tone = 'light' }: Props) {
  const navigate = useNavigate();
  const location = useLocation();

  const goBack = () => {
    if (to) navigate(to);
    else if (location.key !== 'default') navigate(-1);
    else navigate(fallback, { replace: true });
  };

  const color = tone === 'dark'
    ? 'text-slate-300 hover:text-white'
    : 'text-slate-500 hover:text-teal-700';

  return (
    <button
      type="button"
      onClick={goBack}
      className={`inline-flex items-center text-sm font-semibold ${color} ${className}`}
    >
      <ArrowLeft size={16} className="mr-1" /> {label}
    </button>
  );
}
