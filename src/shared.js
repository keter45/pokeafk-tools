// Utilitários compartilhados no escopo raiz do userscript (tiers, monitor, obs, settings e league-bridge).
const PAFK_SITE_BASE = 'https://keter45.github.io/pokeafk-tools/';
const PAFK_TIERLIST_URL = `${PAFK_SITE_BASE}tierlist.html`;
const PAFK_OBS_SETUP_URL = `${PAFK_SITE_BASE}obs-widget/`;

const PAFK_BRIDGE_KEYS = {
  LIGA_PREFIX: 'liga:',
  LIGA_PING: 'liga-at',
  COTACAO_KEY: 'cotacao',
  COTACAO_PING: 'cotacao-at',
  PRECO_PREFIX: 'preco:',
  PRECO_PING: 'preco-at',
};

function pafkOpenTab(url) {
  if (!url) return;
  if (typeof GM_openInTab === 'function') GM_openInTab(url, { active: true });
  else window.open(url, '_blank', 'noopener');
}

const pafkNameKey = value => String(value ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '')
  .toUpperCase().replace(/[^A-Z0-9♀♂]/g, '');

function pafkSpriteInfo(src) {
  const match = String(src ?? '').match(/\/mon\/(?:front|icon)\/(\d+)(s?)(?:-([a-z0-9-]+?))?(s?)\.png/i);
  if (!match) return null;
  return { dex: Number(match[1]), shiny: Boolean(match[2] || match[4]), form: match[3] || null };
}

function pafkParseCompactNum(value) {
  const raw = String(value ?? '').trim();
  const match = raw.match(/(-?[\d.]+(?:,\d+)?)\s*(mil|mi|bi|k|m|b|t)?/i);
  if (!match) return null;
  const unit = (match[2] ?? '').toLowerCase();
  const num = Number(match[1].replace(/\./g, '').replace(',', '.'));
  if (!Number.isFinite(num)) return null;
  const scale = { k: 1e3, mil: 1e3, m: 1e6, mi: 1e6, b: 1e9, bi: 1e9, t: 1e12 }[unit] ?? 1;
  return Math.round(num * scale);
}

function pafkFormatAge(timestamp, { prefix = '', days = true } = {}) {
  if (!timestamp) return '';
  const mins = Math.max(0, Math.round((Date.now() - timestamp) / 60000));
  if (mins < 1) return prefix ? `${prefix} agora` : 'agora';
  if (mins < 60) return `${prefix ? `${prefix} ` : ''}há ${mins} min`;
  const hours = Math.round(mins / 60);
  if (!days || hours < 24) return `${prefix ? `${prefix} ` : ''}há ${hours} h`;
  return `${prefix ? `${prefix} ` : ''}há ${Math.round(hours / 24)} d`;
}

function pafkReadAccountName(hud = document.querySelector('.hud.world-hud')) {
  if (!hud) return '';
  const el = hud.querySelector('.hud-trainer-name [translate="no"]') || hud.querySelector('.hud-trainer-name');
  return el?.textContent.replace(/\s+/g, ' ').trim() ?? '';
}

function pafkReadTrainerLevel(hud = document.querySelector('.hud.world-hud')) {
  const node = hud?.querySelector('.hud-trainer-level');
  const raw = (node?.getAttribute('aria-label') ?? node?.textContent ?? '').match(/\d+/)?.[0];
  return raw ? Number(raw) : null;
}

const pafkSpeciesName = dex => (typeof DEX !== 'undefined' && DEX[dex] ? DEX[dex].split(':')[0] : '') || null;
