import { useEffect, useState } from 'react';
import { api } from '../lib/api';
import { User, Mail, Lock, Save, Eye, EyeOff, Check, X, ChevronDown } from 'lucide-react';

const input =
  'w-full pl-10 pr-12 py-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 focus:ring-2 focus:ring-teal-500 outline-none text-base text-slate-800 dark:text-white';
const card = 'flex h-full flex-col rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900';

function Msg({ m }: { m: { type: string; text: string } }) {
  if (!m.text) return null;
  const ok = m.type === 'success';
  return (
    <div className={`mb-4 flex items-start gap-2 rounded-lg p-3 text-sm ${ok ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-900/20 dark:text-emerald-300' : 'bg-red-50 text-red-700 dark:bg-red-900/20 dark:text-red-300'}`}>
      {ok ? <Check size={16} className="mt-0.5 shrink-0" /> : <X size={16} className="mt-0.5 shrink-0" />}
      <span>{m.text}</span>
    </div>
  );
}

function PasswordField({ label, value, onChange, autoComplete }: { label: string; value: string; onChange: (v: string) => void; autoComplete: string }) {
  const [show, setShow] = useState(false);
  return (
    <div>
      <label className="mb-1 block text-sm font-semibold text-slate-700 dark:text-slate-300">{label}</label>
      <div className="relative">
        <Lock className="absolute left-3 top-3.5 text-slate-400" size={18} />
        <input type={show ? 'text' : 'password'} required autoComplete={autoComplete} value={value} onChange={(e) => onChange(e.target.value)} className={input} />
        <button type="button" onClick={() => setShow(!show)} className="absolute inset-y-0 right-0 flex w-12 items-center justify-center text-slate-400" aria-label="Tampilkan password">
          {show ? <EyeOff size={18} /> : <Eye size={18} />}
        </button>
      </div>
    </div>
  );
}

export default function Profil() {
  const [user, setUser] = useState<any>(() => JSON.parse(localStorage.getItem('user') || '{}'));
  const [buka, setBuka] = useState(() => (user.must_change_password ? 'sandi' : 'info'));

  const [profileData, setProfileData] = useState({ name: user.name || '', email: user.email || '' });
  const [profileMsg, setProfileMsg] = useState({ type: '', text: '' });
  const [passData, setPassData] = useState({ current_password: '', new_password: '', new_password_confirmation: '' });
  const [passMsg, setPassMsg] = useState({ type: '', text: '' });
  const [savingProfile, setSavingProfile] = useState(false);
  const [savingPass, setSavingPass] = useState(false);

  useEffect(() => {
    api.get('/profile').then((r) => {
      const next = { ...JSON.parse(localStorage.getItem('user') || '{}'), must_change_password: !!r.data.must_change_password };
      localStorage.setItem('user', JSON.stringify(next));
      setUser(next);
    }).catch(() => {});
  }, []);

  const pw = passData.new_password;
  const rules = [
    { ok: pw.length >= 8, label: 'Minimal 8 karakter' },
    { ok: /[a-z]/.test(pw) && /[A-Z]/.test(pw), label: 'Huruf besar dan kecil' },
    { ok: /\d/.test(pw), label: 'Mengandung angka' },
  ];
  const score = rules.filter((r) => r.ok).length;
  const strength = pw ? ['Lemah', 'Lemah', 'Sedang', 'Kuat'][score] : '';
  const barColor = score >= 3 ? 'bg-emerald-500' : score === 2 ? 'bg-amber-500' : 'bg-red-500';
  const confirmFilled = passData.new_password_confirmation.length > 0;
  const match = passData.new_password === passData.new_password_confirmation;

  const handleUpdateProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingProfile(true);
    setProfileMsg({ type: '', text: '' });
    try {
      const res = await api.put('/profile', profileData);
      localStorage.setItem('user', JSON.stringify(res.data.user));
      setUser(res.data.user);
      setProfileMsg({ type: 'success', text: 'Profil berhasil diperbarui.' });
    } catch (error: any) {
      setProfileMsg({ type: 'error', text: error.response?.data?.message || 'Gagal memperbarui profil.' });
    } finally {
      setSavingProfile(false);
    }
  };

  const handleUpdatePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!match) {
      setPassMsg({ type: 'error', text: 'Konfirmasi password belum sama.' });
      return;
    }
    setSavingPass(true);
    setPassMsg({ type: '', text: '' });
    try {
      await api.put('/profile/password', passData);
      const next = { ...user, must_change_password: false };
      localStorage.setItem('user', JSON.stringify(next));
      setUser(next);
      setPassMsg({ type: 'success', text: 'Password berhasil diubah.' });
      window.dispatchEvent(new Event('password-changed'));
      setPassData({ current_password: '', new_password: '', new_password_confirmation: '' });
    } catch (error: any) {
      const errs = error.response?.data?.errors;
      const first = errs ? (Object.values(errs)[0] as string[])[0] : null;
      setPassMsg({ type: 'error', text: first || error.response?.data?.message || 'Gagal mengubah password.' });
    } finally {
      setSavingPass(false);
    }
  };

  return (
    <div className="w-full space-y-4 pb-6">
      <div className="grid grid-cols-1 gap-4">
        {/* Informasi pribadi */}
        <div className={card}>
          <button type="button" onClick={() => setBuka(buka === 'info' ? '' : 'info')} aria-expanded={buka === 'info'} className="flex min-h-12 w-full items-center gap-3 text-left">
            <span className="min-w-0 flex-1">
              <b className="block text-base text-slate-800 dark:text-white">Informasi pribadi</b>
              <span className="block truncate text-xs text-slate-500">{user.name} · {user.email}</span>
            </span>
            <ChevronDown size={20} className={`shrink-0 text-slate-400 ${buka === 'info' ? 'rotate-180' : ''}`} />
          </button>
          <div className={buka === 'info' ? 'mt-4' : 'hidden'}>
          <Msg m={profileMsg} />
          <form onSubmit={handleUpdateProfile} className="flex flex-1 flex-col space-y-4">
            <div>
              <label className="mb-1 block text-sm font-semibold text-slate-700 dark:text-slate-300">Nama Lengkap</label>
              <div className="relative">
                <User className="absolute left-3 top-3.5 text-slate-400" size={18} />
                <input type="text" value={profileData.name} onChange={(e) => setProfileData({ ...profileData, name: e.target.value })} className={input} />
              </div>
            </div>
            <div>
              <label className="mb-1 block text-sm font-semibold text-slate-700 dark:text-slate-300">Alamat Email</label>
              <div className="relative">
                <Mail className="absolute left-3 top-3.5 text-slate-400" size={18} />
                <input type="email" value={profileData.email} onChange={(e) => setProfileData({ ...profileData, email: e.target.value })} className={input} />
              </div>
            </div>
            <div className="flex-1" />
            <button type="submit" disabled={savingProfile} className="flex w-full items-center justify-center min-h-14 rounded-2xl bg-teal-700 text-base font-semibold text-white transition-colors hover:bg-teal-800 disabled:opacity-60">
              <Save size={16} className="mr-2" />{savingProfile ? 'Menyimpan...' : 'Simpan Perubahan'}
            </button>
          </form>
          </div>
        </div>

        {/* Keamanan */}
        <div className={card}>
          <button type="button" onClick={() => setBuka(buka === 'sandi' ? '' : 'sandi')} aria-expanded={buka === 'sandi'} className="flex min-h-12 w-full items-center gap-3 text-left">
            <span className="min-w-0 flex-1">
              <b className="block text-base text-slate-800 dark:text-white">Ganti password</b>
              <span className="block truncate text-xs text-slate-500">{user.must_change_password ? 'Password masih sementara' : 'Ganti secara berkala'}</span>
            </span>
            <ChevronDown size={20} className={`shrink-0 text-slate-400 ${buka === 'sandi' ? 'rotate-180' : ''}`} />
          </button>
          <div className={buka === 'sandi' ? 'mt-4' : 'hidden'}>
          <Msg m={passMsg} />
          <form onSubmit={handleUpdatePassword} className="flex flex-1 flex-col space-y-4">
            <PasswordField label="Password Saat Ini" autoComplete="current-password" value={passData.current_password} onChange={(v) => setPassData({ ...passData, current_password: v })} />
            <div>
              <PasswordField label="Password Baru" autoComplete="new-password" value={passData.new_password} onChange={(v) => setPassData({ ...passData, new_password: v })} />
              {pw && (
                <div className="mt-2">
                  <div className="flex gap-1">
                    {[1, 2, 3].map((i) => <div key={i} className={`h-1.5 flex-1 rounded-full ${i <= score ? barColor : 'bg-slate-200 dark:bg-slate-700'}`} />)}
                  </div>
                  <p className="mt-1 text-xs font-semibold text-slate-500">Kekuatan: {strength}</p>
                </div>
              )}
              <ul className="mt-2 space-y-1">
                {rules.map((r) => (
                  <li key={r.label} className={`flex items-center text-xs ${r.ok ? 'text-emerald-600' : 'text-slate-400'}`}>
                    {r.ok ? <Check size={13} className="mr-1.5" /> : <X size={13} className="mr-1.5" />}{r.label}
                  </li>
                ))}
              </ul>
            </div>
            <div>
              <PasswordField label="Konfirmasi Password Baru" autoComplete="new-password" value={passData.new_password_confirmation} onChange={(v) => setPassData({ ...passData, new_password_confirmation: v })} />
              {confirmFilled && (
                <p className={`mt-1 text-xs font-semibold ${match ? 'text-emerald-600' : 'text-red-600'}`}>{match ? 'Password cocok.' : 'Password belum sama.'}</p>
              )}
            </div>
            <div className="flex-1" />
            <button type="submit" disabled={savingPass || (confirmFilled && !match)} className="flex w-full items-center justify-center min-h-14 rounded-2xl bg-slate-800 text-base font-semibold text-white transition-colors hover:bg-slate-900 disabled:opacity-60 dark:bg-slate-700 dark:hover:bg-slate-600">
              <Lock size={16} className="mr-2" />{savingPass ? 'Menyimpan...' : 'Ganti Password'}
            </button>
          </form>
          </div>
        </div>
      </div>
    </div>
  );
}
