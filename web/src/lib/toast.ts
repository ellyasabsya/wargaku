type Kind = 'success' | 'error' | 'info';

const COLORS: Record<Kind, { bg: string; icon: string }> = {
  success: { bg: '#0f766e', icon: '✓' },
  error: { bg: '#dc2626', icon: '!' },
  info: { bg: '#334155', icon: 'i' },
};

function host(): HTMLElement {
  let el = document.getElementById('app-toast-host');
  if (!el) {
    el = document.createElement('div');
    el.id = 'app-toast-host';
    el.style.cssText =
      'position:fixed;top:calc(env(safe-area-inset-top,0px) + 12px);right:16px;z-index:99999;display:flex;flex-direction:column;gap:8px;max-width:min(380px,calc(100vw - 32px));pointer-events:none;';
    document.body.appendChild(el);
  }
  return el;
}

function show(kind: Kind, message: string, ms = 3500) {
  if (!message) return;
  const c = COLORS[kind];
  const t = document.createElement('div');
  t.setAttribute('role', kind === 'error' ? 'alert' : 'status');
  t.style.cssText = `display:flex;align-items:flex-start;gap:10px;padding:12px 14px;border-radius:12px;color:#fff;background:${c.bg};box-shadow:0 8px 24px rgba(0,0,0,.18);font:500 14px/1.4 system-ui,sans-serif;pointer-events:auto;cursor:pointer;opacity:0;transform:translateY(-8px);transition:opacity .2s,transform .2s;`;

  const ic = document.createElement('span');
  ic.textContent = c.icon;
  ic.style.cssText = 'flex:none;width:20px;height:20px;border-radius:50%;background:rgba(255,255,255,.25);display:flex;align-items:center;justify-content:center;font-weight:700;font-size:12px;';
  const tx = document.createElement('span');
  tx.textContent = message;
  tx.style.cssText = 'flex:1;word-break:break-word;';
  t.append(ic, tx);

  const close = () => {
    t.style.opacity = '0';
    t.style.transform = 'translateY(-8px)';
    setTimeout(() => t.remove(), 200);
  };
  t.onclick = close;

  const h = host();
  h.appendChild(t);
  while (h.children.length > 4) h.firstElementChild?.remove();
  requestAnimationFrame(() => {
    t.style.opacity = '1';
    t.style.transform = 'translateY(0)';
  });
  setTimeout(close, kind === 'error' ? Math.max(ms, 5500) : ms);
}

export const toast = {
  success: (m: string) => show('success', m),
  error: (m: string) => show('error', m),
  info: (m: string) => show('info', m),
};
