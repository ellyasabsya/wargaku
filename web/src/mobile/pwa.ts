import { registerSW } from 'virtual:pwa-register';

export const EVENT_UPDATE = 'wargaku-update';
export const EVENT_BISA_PASANG = 'wargaku-bisa-pasang';

let terapkan: ((reload?: boolean) => Promise<void>) | null = null;
let adaUpdate = false;
let tunda: any = null;

export function mulaiPWA(hp: boolean) {
  terapkan = registerSW({
    onNeedRefresh() {
      adaUpdate = true;
      if (hp) window.dispatchEvent(new Event(EVENT_UPDATE));
      else terapkan?.(true); // desktop: perbarui otomatis
    },
  });
}

export const adaVersiBaru = () => adaUpdate;
export const pasangVersiBaru = () => terapkan?.(true);

window.addEventListener('beforeinstallprompt', (e) => {
  e.preventDefault();
  tunda = e;
  window.dispatchEvent(new Event(EVENT_BISA_PASANG));
});
window.addEventListener('appinstalled', () => { tunda = null; });

export const sudahTerpasang = () =>
  window.matchMedia('(display-mode: standalone), (display-mode: fullscreen)').matches || (navigator as any).standalone === true;
export const iniIOS = () => /iPhone|iPad|iPod/i.test(navigator.userAgent);
export const bisaPasangLangsung = () => !!tunda;
export async function pasangAplikasi(): Promise<boolean> {
  if (!tunda) return false;
  tunda.prompt();
  const hasil = await tunda.userChoice;
  tunda = null;
  return hasil.outcome === 'accepted';
}
