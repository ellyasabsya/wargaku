import { useEffect, useState } from 'react';
import { api } from '../lib/api';
import { User, Mail, Lock, ShieldCheck, Save, KeyRound, Eye, EyeOff, Check, X, AlertTriangle, CalendarClock, Building2 } from 'lucide-react';

const input =
  'w-full pl-10 pr-10 py-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 focus:ring-2 focus:ring-teal-500 outline-none text-sm text-slate-800 dark:text-white';
const card = 'flex h-full flex-col rounded-2xl border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900';

const fmtDate = (d?: string | null) =>
  d ? new Date(d).toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric' }) : null;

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
        <Lock className="absolute left-3 top-2.5 text-slate-400" size={18} />
        <input type={show ? 'text' : 'password'} required autoComplete={autoComplete} value={value} onChange={(e) => onChange(e.target.value)} className={input} />
        <button type="button" onClick={() => setShow(!show)} className="absolute right-3 top-2.5 text-slate-400 hover:text-slate-600" aria-label="Tampilkan password">
          {show ? <EyeOff size={18} /> : <Eye size={18} />}
        </button>
      </div>
    </div>
  );
}

export default function Profil() {
  const [user, setUser] = useState<any>(() => JSON.parse(localStorage.getItem('user') || '{}'));
  const [sub, setSub] = useState<any>(null);

  const [profileData, setProfileData] = useState({ name: user.name || '', email: user.email || '' });
  const [profileMsg, setProfileMsg] = useState({ type: '', text: '' });
  const [passData, setPassData] = useState({ current_password: '', new_password: '', new_password_confirmation: '' });
  const [passMsg, setPassMsg] = useState({ type: '', text: '' });
  const [savingProfile, setSavingProfile] = useState(false);
  const [savingPass, setSavingPass] = useState(false);

  useEffect(() => {
    api.get('/subscription/current').then((r) => setSub(r.data)).catch(() => setSub(null));
    api.get('/profile').then((r) => {
      const next = { ...JSON.parse(localStorage.getItem('user') || '{}'), must_change_password: !!r.data.must_change_password };
      localStorage.setItem('user', JSON.stringify(next));
      setUser(next);
    }).catch(() => {});
  }, []);

  const role = user.roles?.[0]?.name || 'warga';
  const initial = (user.name || 'U').charAt(0).toUpperCase();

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
    <div className="w-full space-y-6 pb-10">
      {/* Kartu identitas */}
      <div className="flex flex-col items-start gap-5 rounded-2xl bg-gradient-to-br from-teal-700 to-emerald-700 p-6 text-white shadow-sm sm:flex-row sm:items-center">
        <div className="flex h-20 w-20 shrink-0 items-center justify-center rounded-full bg-white/20 text-3xl font-extrabold ring-4 ring-white/20">{initial}</div>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="truncate text-2xl font-bold">{user.name || 'Pengguna'}</h1>
            <span className="rounded-full bg-white/20 px-2.5 py-0.5 text-xs font-semibold capitalize">{role}</span>
          </div>
          <p className="mt-1 flex items-center text-sm text-teal-50"><Mail size={14} className="mr-1.5 shrink-0" /><span className="truncate">{user.email}</span></p>
          {sub?.plan && (
            <p className="mt-1 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-teal-50">
              <span className="flex items-center"><Building2 size={14} className="mr-1.5" />Paket {sub.plan}</span>
              {fmtDate(sub.ends_at) && <span className="flex items-center"><CalendarClock size={14} className="mr-1.5" />Aktif sampai {fmtDate(sub.ends_at)}</span>}
            </p>
          )}
        </div>
        <ShieldCheck size={36} className="hidden text-white/30 sm:block" />
      </div>

      <div className="grid grid-cols-1 items-stretch gap-6 md:grid-cols-2">
        {/* Informasi pribadi */}
        <div className={card}>
          <div className="mb-6 flex items-center space-x-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-full bg-teal-100 text-teal-600 dark:bg-teal-900/50 dark:text-teal-400"><User size={22} /></div>
            <div>
              <h2 className="text-lg font-bold text-slate-800 dark:text-white">Informasi Pribadi</h2>
              <p className="text-xs text-slate-500">Nama dan email untuk akun ini.</p>
            </div>
          </div>
          <Msg m={profileMsg} />
          <form onSubmit={handleUpdateProfile} className="flex flex-1 flex-col space-y-4">
            <div>
              <label className="mb-1 block text-sm font-semibold text-slate-700 dark:text-slate-300">Nama Lengkap</label>
              <div className="relative">
                <User className="absolute left-3 top-2.5 text-slate-400" size={18} />
                <input type="text" value={profileData.name} onChange={(e) => setProfileData({ ...profileData, name: e.target.value })} className={input} />
              </div>
            </div>
            <div>
              <label className="mb-1 block text-sm font-semibold text-slate-700 dark:text-slate-300">Alamat Email</label>
              <div className="relative">
                <Mail className="absolute left-3 top-2.5 text-slate-400" size={18} />
                <input type="email" value={profileData.email} onChange={(e) => setProfileData({ ...profileData, email: e.target.value })} className={input} />
              </div>
            </div>
            <div className="flex-1" />
            <button type="submit" disabled={savingProfile} className="flex w-full items-center justify-center rounded-lg bg-teal-700 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-teal-800 disabled:opacity-60">
              <Save size={16} className="mr-2" />{savingProfile ? 'Menyimpan...' : 'Simpan Perubahan'}
            </button>
          </form>
        </div>

        {/* Keamanan */}
        <div className={card}>
          <div className="mb-6 flex items-center space-x-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-full bg-amber-100 text-amber-600 dark:bg-amber-900/50 dark:text-amber-400"><KeyRound size={22} /></div>
            <div>
              <h2 className="text-lg font-bold text-slate-800 dark:text-white">Keamanan Akun</h2>
              <p className="text-xs text-slate-500">Ganti password Anda secara berkala.</p>
            </div>
          </div>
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
            <button type="submit" disabled={savingPass || (confirmFilled && !match)} className="flex w-full items-center justify-center rounded-lg bg-slate-800 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-slate-900 disabled:opacity-60 dark:bg-slate-700 dark:hover:bg-slate-600">
              <Lock size={16} className="mr-2" />{savingPass ? 'Menyimpan...' : 'Ganti Password'}
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
