import KontakAdmin from '../components/KontakAdmin';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';

import Tamu from './Tamu';
import Privasi from '../pages/Privasi';
import Login from './Masuk';
import LupaSandi from './LupaSandi';
import AturSandi from './AturSandi';
import Daftar from './Daftar';
import StatusPembayaran from './Pembayaran';
import Verifikasi from '../pages/Verifikasi';
import PublicStatus from '../pages/surat/PublicStatus';
import PublicForm from '../pages/surat/PublicForm';
import TarikKas from '../pages/TarikKas';
import BayarTransfer from '../pages/BayarTransfer';

// Isi tab. Tahap 2 mengganti halaman desktop di bawah ini satu per satu
// dengan versi khusus HP (cukup ganti import dan elemen di Route).
import Dashboard from './Beranda';
import DataWarga from './Warga';
import PengajuanList from './Pengajuan';
import PengajuanDetail from '../pages/surat/PengajuanDetail';
import TemplateList from './TemplateSurat';
import TemplateEditor from './EditorTemplate';
import KopSurat from './KopSuratHP';
import Keuangan from './Kas';
import Laporan from './LaporanHP';
import PengaturanIuran from './PengaturanIuranHP';
import Profil from './ProfilHP';
import Langganan from './LanggananHP';

import MobileLayout from './MobileLayout';
import Akun from './Akun';
import AdminLayout from './AdminLayout';
import AdminDashboard from './AdminBeranda';
import AdminRegistrations from './AdminPendaftaran';
import AdminSubscriptions from './AdminLangganan';
import AdminTransaksi from './AdminTransaksi';
import AdminPlans from './AdminPaket';
import AdminPaymentSettings from './AdminPembayaran';
import { adalahAdmin } from './pengguna';

function Lindungi({ children }: { children: React.ReactNode }) {
  if (!localStorage.getItem('token')) return <Navigate to="/login" replace />;
  if (adalahAdmin()) return <Navigate to="/admin/dashboard" replace />;
  return <>{children}</>;
}

function LindungiAdmin({ children }: { children: React.ReactNode }) {
  if (!localStorage.getItem('token')) return <Navigate to="/login" replace />;
  if (!adalahAdmin()) return <Navigate to="/dashboard" replace />;
  return <>{children}</>;
}

// Alamat utama: sudah login langsung ke Beranda. Belum login: halaman utama.
function Awal() {
  if (localStorage.getItem('token')) return <Navigate to={adalahAdmin() ? '/admin/dashboard' : '/dashboard'} replace />;
  return <Tamu />;
}

// Halaman Kebijakan Privasi untuk HP: publik (tanpa login) dan bisa digulir.
function PrivasiHP() {
  return (
    <div data-privasi-hp="1" className="fixed inset-x-0 top-[var(--vvt,0px)] h-[var(--vvh,100dvh)] overflow-y-auto overscroll-contain">
      <Privasi />
    </div>
  );
}

export default function MobileApp() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<Awal />} />
        <Route path="/login" element={<Login />} />
        <Route path="/lupa-sandi" element={<LupaSandi />} />
        <Route path="/privasi" element={<PrivasiHP />} />
        <Route path="/atur-sandi" element={<AturSandi />} />
        <Route path="/daftar" element={<Daftar />} />
        <Route path="/pembayaran/:token" element={<StatusPembayaran />} />
        <Route path="/verifikasi" element={<Verifikasi />} />
        <Route path="/verifikasi/:kode" element={<Verifikasi />} />
        <Route path="/surat/status/:publicToken" element={<PublicStatus />} />
        <Route path="/tarik/:token" element={<TarikKas />} />
        <Route path="/bayar/:token" element={<BayarTransfer />} />
        <Route path="/surat/:token" element={<PublicForm />} />
        <Route path="/tarik-kas" element={<Lindungi><TarikKas /></Lindungi>} />

        <Route element={<Lindungi><MobileLayout /></Lindungi>}>
          <Route path="/dashboard" element={<Dashboard />} />
          <Route path="/warga" element={<DataWarga />} />
          <Route path="/surat-online/pengajuan" element={<PengajuanList />} />
          <Route path="/surat-online/pengajuan/:id" element={<PengajuanDetail />} />
          <Route path="/surat-online/template" element={<TemplateList />} />
          <Route path="/surat-online/template/baru" element={<TemplateEditor />} />
          <Route path="/surat-online/template/:id" element={<TemplateEditor />} />
          <Route path="/surat-online/kop" element={<KopSurat />} />
          <Route path="/keuangan" element={<Keuangan />} />
          <Route path="/keuangan/laporan" element={<Laporan />} />
          <Route path="/keuangan/pengaturan" element={<PengaturanIuran />} />
          <Route path="/profil" element={<Akun />} />
          <Route path="/profil/ubah" element={<Profil />} />
          <Route path="/langganan" element={<Langganan />} />
        </Route>

        <Route element={<LindungiAdmin><AdminLayout /></LindungiAdmin>}>
          <Route path="/admin/dashboard" element={<AdminDashboard />} />
          <Route path="/admin/pendaftaran" element={<AdminRegistrations />} />
          <Route path="/admin/langganan" element={<AdminSubscriptions />} />
          <Route path="/admin/transaksi" element={<AdminTransaksi />} />
          <Route path="/admin/paket" element={<AdminPlans />} />
          <Route path="/admin/pembayaran" element={<><AdminPaymentSettings /><KontakAdmin /></>} />
        </Route>
        <Route path="/admin/*" element={<Navigate to="/admin/dashboard" replace />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </BrowserRouter>
  );
}
