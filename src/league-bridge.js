// ---- Ponte do Guia da Liga ----
// Roda só na página do guia (GitHub Pages), nunca no jogo. Entrega à página os dados que
// src/tiers/league-export.js guardou por conta no armazenamento do Tampermonkey e manda de novo
// quando uma aba do jogo grava. O armazenamento é o mesmo em todas as abas e contêineres, então o
// guia recebe todas as contas abertas neste navegador.
const LIGA_PREFIX = 'liga:';
const LIGA_PING = 'liga-at';
const COTACAO_KEY = 'cotacao';
const COTACAO_PING = 'cotacao-at';

function ligaAccounts() {
  if (typeof GM_listValues !== 'function' || typeof GM_getValue !== 'function') return [];
  return GM_listValues().filter(key => key.startsWith(LIGA_PREFIX)).map(key => GM_getValue(key, null))
    .filter(data => data && data.type === 'pokeafk-liga' && typeof data.account === 'string');
}

// A JSON string crosses the userscript sandbox without wrapper objects.
function ligaSend() {
  window.postMessage({ source: 'pokeafk-tools', type: 'liga-sync', v: 1, accounts: JSON.stringify(ligaAccounts()) }, location.origin);
}

function cotacaoSend() {
  if (typeof GM_getValue !== 'function') return;
  const quote = GM_getValue(COTACAO_KEY, null);
  if (!quote || typeof quote !== 'object') return;
  window.postMessage({ source: 'pokeafk-tools', type: 'cotacao-sync', v: 1, quote: JSON.stringify(quote) }, location.origin);
}

window.addEventListener('message', event => {
  if (event.origin !== location.origin) return;
  const data = event.data;
  if (!data || data.source !== 'pokeafk-guide') return;
  if (data.type === 'liga-request') ligaSend();
  else if (data.type === 'cotacao-request') cotacaoSend();
});
if (typeof GM_addValueChangeListener === 'function') {
  GM_addValueChangeListener(LIGA_PING, () => ligaSend());
  GM_addValueChangeListener(COTACAO_PING, () => cotacaoSend());
}
ligaSend();
cotacaoSend();
