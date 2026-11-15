import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';

import Landing from './pages/Landing';
import ScrollToTop from './components/ScrollToTop';
import Layout from './components/Layout';
import Login from './pages/Login';
import Daftar from './pages/Daftar';
import AdminRoute from './components/AdminRoute';
import AdminDashboard from './pages/admin/AdminDashboard';
import Dashboard from './pages/Dashboard';
import DataWarga from './pages/DataWarga';
import SuratMenyurat from './pages/SuratMenyurat';
import Keuangan from './pages/Keuangan';
import Profil from './pages/Profil';
import AdminPlans from './pages/admin/AdminPlans';
import AdminRegistrations from './pages/admin/AdminRegistrations';
import AdminPaymentSettings from './pages/admin/AdminPaymentSettings';
import StatusPembayaran from './pages/StatusPembayaran';
import AdminSubscriptions from './pages/admin/AdminSubscriptions';
import Langganan from './pages/Langganan';
import KopSurat from './pages/surat/KopSurat';
import PengajuanList from './pages/surat/PengajuanList';
import PengajuanDetail from './pages/surat/PengajuanDetail';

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
        <Route path="/daftar" element={<Daftar />} />
        <Route path="/pembayaran/:token" element={<StatusPembayaran />} />

        <Route
          element={
            <ProtectedRoute>
              <Layout />
            </ProtectedRoute>
          }
        >
          <Route path="/dashboard" element={<Dashboard />} />
          <Route path="/warga" element={<DataWarga />} />
          <Route path="/surat" element={<SuratMenyurat />} />
          <Route path="/surat-online/kop" element={<KopSurat />} />
          <Route path="/surat-online/pengajuan" element={<PengajuanList />} />
          <Route path="/surat-online/pengajuan/:id" element={<PengajuanDetail />} />
          <Route path="/keuangan" element={<Keuangan />} />
          <Route path="/profil" element={<Profil />} />
          <Route path="/admin/dashboard" element={<AdminRoute><AdminDashboard /></AdminRoute>} />
          <Route path="/admin/paket" element={<AdminRoute><AdminPlans /></AdminRoute>} />
          <Route path="/admin/pendaftaran" element={<AdminRoute><AdminRegistrations /></AdminRoute>} />
          <Route path="/admin/pembayaran" element={<AdminRoute><AdminPaymentSettings /></AdminRoute>} />
          <Route path="/admin/langganan" element={<AdminRoute><AdminSubscriptions /></AdminRoute>} />
          <Route path="/langganan" element={<Langganan />} />
        </Route>

        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </BrowserRouter>
  );
}

export default App;
