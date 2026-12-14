import { useEffect } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';

const PENGELOLA = 'wargaku indonesia';
const EMAIL = 'wargakuindonesia26@gmail.com';
const ALAMAT = '';
const DIPERBARUI = '10 Desember 2026';

const bagian: { judul: string; isi: string[] }[] = [
  {
    judul: '1. Siapa kami',
    isi: [
      'Wargaku adalah aplikasi administrasi lingkungan RT/RW yang dikelola oleh ' + PENGELOLA + (ALAMAT ? ', ' + ALAMAT : '') + '. Kebijakan ini menjelaskan data apa yang kami kumpulkan, untuk apa, dan hak Anda atas data tersebut.',
    ],
  },
  {
    judul: '2. Data yang kami kumpulkan',
    isi: [
      'Data akun: nama, alamat email, nomor telepon, dan kata sandi.',
      'Data warga dan kartu keluarga: nama, NIK, nomor KK, alamat, status KTP, dan data anggota keluarga yang dimasukkan pengurus RT/RW atau warga.',
      'Data pengajuan surat: isian formulir yang Anda kirim, seperti nama pemohon, keperluan, dan dokumen pendukung.',
      'Data iuran dan kas: catatan tagihan dan pembayaran iuran lingkungan.',
      'Data teknis: log akses server yang dipakai untuk keamanan dan perbaikan masalah.',
    ],
  },
  {
    judul: '3. Untuk apa data dipakai',
    isi: [
      'Mengelola data warga, memproses pengajuan surat, mencatat iuran dan kas, mengirim pemberitahuan, dan menyediakan fitur masuk ke akun.',
      'Kami tidak menjual data pribadi Anda dan tidak memakainya untuk iklan.',
    ],
  },
  {
    judul: '4. Siapa yang dapat melihat data',
    isi: [
      'Pengurus RT/RW di lingkungan Anda yang memiliki akun Wargaku dapat melihat data warga di lingkungan tersebut sesuai hak aksesnya.',
      'Pengelola Wargaku dapat mengakses data seperlunya untuk pemeliharaan sistem dan bantuan teknis.',
    ],
  },
  {
    judul: '5. Layanan pihak ketiga',
    isi: [
      'Midtrans: memproses pembayaran. Data yang dikirim sebatas yang diperlukan untuk transaksi.',
      'Layanan pengiriman email: mengirim tautan atur sandi dan pemberitahuan ke alamat email Anda.',
      'Google Gemini: ketika pengurus mengunggah foto kartu keluarga atau surat contoh, gambar tersebut dikirim ke layanan Google Gemini untuk dibaca otomatis menjadi isian formulir. Pengurus sebaiknya hanya mengunggah dokumen yang memang perlu dibaca.',
    ],
  },
  {
    judul: '6. Keamanan',
    isi: [
      'Koneksi ke Wargaku memakai HTTPS. Akses ke data dibatasi lewat akun dan peran pengguna. Meski begitu, tidak ada sistem yang aman sepenuhnya, jadi jaga kerahasiaan kata sandi Anda.',
    ],
  },
  {
    judul: '7. Lama penyimpanan',
    isi: [
      'Data disimpan selama akun atau lingkungan RT/RW Anda aktif memakai Wargaku. Setelah Anda meminta penghapusan, data dihapus dari sistem, kecuali data yang wajib kami simpan menurut hukum.',
    ],
  },
  {
    judul: '8. Hak Anda',
    isi: [
      'Anda berhak meminta akses, perbaikan, dan penghapusan data pribadi Anda, serta menarik persetujuan penggunaan data. Kirim permintaan ke email di bagian Kontak dan kami proses dalam 30 hari.',
      'Untuk menghapus akun beserta datanya, kirim email dari alamat yang terdaftar dengan subjek Hapus Akun Wargaku.',
    ],
  },
  {
    judul: '9. Perubahan kebijakan',
    isi: ['Jika kebijakan ini berubah, versi terbaru ditampilkan di halaman ini beserta tanggal pembaruannya.'],
  },
];

export default function Privasi() {
  useEffect(() => {
    const t = localStorage.getItem('theme');
    const dark = t === 'dark' || (!t && window.matchMedia('(prefers-color-scheme: dark)').matches);
    document.documentElement.classList.toggle('dark', dark);
    document.title = 'Kebijakan Privasi - Wargaku';
  }, []);

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950 px-4 py-8 sm:py-12 font-sans text-slate-700 dark:text-slate-300">
      <div className="mx-auto w-full max-w-2xl">
        <Link to="/" className="mb-6 inline-flex items-center gap-1.5 text-sm font-semibold text-teal-700 dark:text-teal-300">
          <ArrowLeft size={16} /> Kembali
        </Link>
        <article className="rounded-3xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 sm:p-10 shadow-sm">
          <img src="/brand/logo.png" alt="Wargaku" className="mb-6 h-10 w-auto dark:brightness-0 dark:invert" />
          <h1 className="text-2xl sm:text-3xl font-bold text-slate-900 dark:text-white">Kebijakan Privasi</h1>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">Terakhir diperbarui: {DIPERBARUI}</p>

          {bagian.map((b) => (
            <section key={b.judul} className="mt-7">
              <h2 className="text-lg font-bold text-slate-900 dark:text-white">{b.judul}</h2>
              <div className="mt-2 space-y-2 text-sm sm:text-base leading-relaxed">
                {b.isi.map((p) => <p key={p}>{p}</p>)}
              </div>
            </section>
          ))}

          <section className="mt-7">
            <h2 className="text-lg font-bold text-slate-900 dark:text-white">10. Kontak</h2>
            <p className="mt-2 text-sm sm:text-base leading-relaxed">
              Pertanyaan atau permintaan terkait data pribadi dapat dikirim ke{' '}
              <a href={'mailto:' + EMAIL} className="font-semibold text-teal-700 dark:text-teal-300 underline">{EMAIL}</a>.
            </p>
          </section>
        </article>
      </div>
    </div>
  );
}
