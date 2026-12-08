// Substitutos de GM_* para testes locais: o armazenamento fica no localStorage (prefixo pafk-gm:),
// que as abas da mesma origem compartilham, e o evento storage faz o papel de GM_addValueChangeListener.
(() => {
  const P = 'pafk-gm:';
  const listeners = new Map();
  window.GM_getValue = (k, d) => { const v = localStorage.getItem(P + k); return v === null ? d : JSON.parse(v); };
  window.GM_setValue = (k, v) => localStorage.setItem(P + k, JSON.stringify(v));
  window.GM_deleteValue = k => localStorage.removeItem(P + k);
  window.GM_listValues = () => Object.keys(localStorage).filter(k => k.startsWith(P)).map(k => k.slice(P.length));
  window.GM_addValueChangeListener = (k, fn) => { listeners.set(k, fn); return 1; };
  addEventListener('storage', e => {
    if (!e.key?.startsWith(P)) return;
    const key = e.key.slice(P.length);
    listeners.get(key)?.(key, null, e.newValue && JSON.parse(e.newValue), true);
  });
  window.GM_registerMenuCommand = () => 0;
  window.GM_openInTab = () => 0;
})();
