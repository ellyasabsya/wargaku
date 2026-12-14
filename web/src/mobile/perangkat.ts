const KUNCI = 'tampilan';
const BATAS = 768; // px: di bawah ini tampilan HP, di atasnya desktop

// Tampilan ditentukan otomatis dari lebar layar. Pilihan lama yang tersimpan dibersihkan.
try {
  localStorage.removeItem(KUNCI);
  sessionStorage.removeItem(KUNCI);
} catch { /* abaikan */ }

const kueri = () => window.matchMedia(`(max-width: ${BATAS - 1}px)`);

export function adalahHP(): boolean {
  try { return kueri().matches; } catch { return false; }
}

// Kalau lebar layar melewati batas, muat ulang supaya pindah tampilan otomatis.
if (typeof window !== 'undefined' && typeof window.matchMedia === 'function') {
  const awal = adalahHP();
  kueri().addEventListener('change', () => {
    if (adalahHP() !== awal) window.location.reload();
  });
}

// Tidak dipakai lagi (pindah tampilan sekarang otomatis). Dibiarkan agar import lama tidak putus.
export function pakaiDesktop() {
  window.location.reload();
}
