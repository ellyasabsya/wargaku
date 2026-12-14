const vv = window.visualViewport;
const root = document.documentElement;
function ukur() {
  const h = vv ? vv.height : window.innerHeight;
  const t = vv ? vv.offsetTop : 0;
  root.style.setProperty('--vvh', h + 'px');
  root.style.setProperty('--vvt', t + 'px');
  const terbuka = window.innerHeight - h > 120;
  if (terbuka) root.setAttribute('data-keyboard', '1'); else root.removeAttribute('data-keyboard');
}
if (vv) {
  vv.addEventListener('resize', ukur);
  vv.addEventListener('scroll', ukur);
}
window.addEventListener('resize', ukur);
window.addEventListener('orientationchange', () => setTimeout(ukur, 300));
ukur();
document.addEventListener('focusin', (e) => {
  const el = e.target as HTMLElement | null;
  if (!el || !/^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName)) return;
  if ((el as HTMLInputElement).type === 'checkbox' || (el as HTMLInputElement).type === 'radio') return;
  setTimeout(() => el.scrollIntoView({ block: 'center', behavior: 'smooth' }), 350);
});
export {};
