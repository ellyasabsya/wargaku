import Privasi from './pages/Privasi';
import KontakAdmin from './components/KontakAdmin';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';

import Landing from './pages/Landing';
import ScrollToTop from './components/ScrollToTop';
import Layout from './components/Layout';
import Login from './pages/Login';
import LupaSandi from './pages/LupaSandi';
import AturSandi from './pages/AturSandi';
import Daftar from './pages/Daftar';
import AdminRoute from './components/AdminRoute';
import PublicForm from './pages/surat/PublicForm';
import PublicStatus from './pages/surat/PublicStatus';
import AdminDashboard from './pages/admin/AdminDashboard';
import Dashboard from './pages/Dashboard';
import DataWarga from './pages/DataWarga';
import Keuangan from './pages/Keuangan';
import PengaturanIuran from './pages/PengaturanIuran';
import Laporan from './pages/Laporan';
import BayarTransfer from './pages/BayarTransfer';
import TarikKas from './pages/TarikKas';
import Profil from './pages/Profil';
import AdminPlans from './pages/admin/AdminPlans';
import AdminRegistrations from './pages/admin/AdminRegistrations';
import AdminPaymentSettings from './pages/admin/AdminPaymentSettings';
import StatusPembayaran from './pages/StatusPembayaran';
import AdminSubscriptions from './pages/admin/AdminSubscriptions';
import AdminTransaksi from './pages/admin/AdminTransaksi';
import Langganan from './pages/Langganan';
import Verifikasi from './pages/Verifikasi';
import KopSurat from './pages/surat/KopSurat';
import PengajuanList from './pages/surat/PengajuanList';
import PengajuanDetail from './pages/surat/PengajuanDetail';
import TemplateList from './pages/surat/TemplateList';
import TemplateEditor from './pages/surat/TemplateEditor';

const ProtectedRoute = ({ children }: { children: React.ReactNode }) => {
  const token = localStorage.getItem('token');

  if (!token) {
    return <Navigate to="/login" replace />;
  }

  return <>{children}</>;
};

function App() {
  return (
    <BrowserRouter>
      <ScrollToTop />
      <Routes>
        <Route path="/" element={<Landing />} />
        <Route path="/login" element={<Login />} />
        <Route path="/lupa-sandi" element={<LupaSandi />} />
        <Route path="/privasi" element={<Privasi />} />
        <Route path="/atur-sandi" element={<AturSandi />} />
        <Route path="/daftar" element={<Daftar />} />
        <Route path="/pembayaran/:token" element={<StatusPembayaran />} />
        <Route path="/verifikasi" element={<Verifikasi />} />
        <Route path="/verifikasi/:kode" element={<Verifikasi />} />
        <Route path="/surat/status/:publicToken" element={<PublicStatus />} />
        <Route path="/tarik/:token" element={<TarikKas />} />
        <Route path="/bayar/:token" element={<BayarTransfer />} />
        <Route path="/surat/:token" element={<PublicForm />} />

        <Route
          element={
            <ProtectedRoute>
              <Layout />
            </ProtectedRoute>
          }
        >
          <Route path="/dashboard" element={<Dashboard />} />
          <Route path="/warga" element={<DataWarga />} />
          <Route path="/surat-online/kop" element={<KopSurat />} />
          <Route path="/surat-online/pengajuan" element={<PengajuanList />} />
          <Route path="/surat-online/pengajuan/:id" element={<PengajuanDetail />} />
          <Route path="/surat-online/template" element={<TemplateList />} />
          <Route path="/surat-online/template/baru" element={<TemplateEditor />} />
          <Route path="/surat-online/template/:id" element={<TemplateEditor />} />
          <Route path="/keuangan" element={<Keuangan />} />
          <Route path="/keuangan/laporan" element={<Laporan />} />
          <Route path="/keuangan/pengaturan" element={<PengaturanIuran />} />
          <Route path="/profil" element={<Profil />} />
          <Route path="/admin/dashboard" element={<AdminRoute><AdminDashboard /></AdminRoute>} />
          <Route path="/admin/paket" element={<AdminRoute><AdminPlans /></AdminRoute>} />
          <Route path="/admin/pendaftaran" element={<AdminRoute><AdminRegistrations /></AdminRoute>} />
          <Route path="/admin/pembayaran" element={<AdminRoute><><AdminPaymentSettings /><KontakAdmin /></></AdminRoute>} />
          <Route path="/admin/langganan" element={<AdminRoute><AdminSubscriptions /></AdminRoute>} />
          <Route path="/admin/transaksi" element={<AdminRoute><AdminTransaksi /></AdminRoute>} />
          <Route path="/langganan" element={<Langganan />} />
        </Route>

        <Route path="/tarik-kas" element={<ProtectedRoute><TarikKas /></ProtectedRoute>} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </BrowserRouter>
  );
}

export default App;
