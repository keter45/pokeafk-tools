// ---- Onde o script está ----
// On the Liga guide page (GitHub Pages) only the bridge runs (src/league-bridge.js); the game modules run
// everywhere else that @match allows (the game, and local test pages).
const ON_GUIDE = !!document.querySelector('meta[name="pokeafk-guide"]');
const ON_GAME = !ON_GUIDE && location.hostname !== 'keter45.github.io';

// ---- Módulos ----
// Each part of the script can be turned off in the settings dialog (opened from the userscript
// manager's menu). The choice lives in GM_* storage (shared by every tab and container) and
// applies on the next page load.
const MODULES = {
  tiers: {
    label: 'Tiers, filtros do mercado e ficha',
    desc: 'Selos de tier, filtros no mercado, potencial no PC e Guia da Liga.',
  },
  monitor: {
    label: 'Monitor de contas',
    desc: 'Título e ícone da aba com o status, mais o painel Contas.',
  },
  obs: {
    label: 'Widget do OBS (live)',
    desc: 'Envia a hunt e os shinies desta conta para o OBS.',
  },
};
// Modules that start off until the player turns them on.
const MODULE_DEFAULTS = { obs: false };
const MODULES_KEY = 'modules';
const hasModuleStore = typeof GM_getValue === 'function' && typeof GM_setValue === 'function';

function readModules() {
  let saved = {};
  try {
    saved = (hasModuleStore ? GM_getValue(MODULES_KEY, {}) : {}) || {};
  } catch {}
  return Object.fromEntries(Object.keys(MODULES).map(id => [id, typeof saved[id] === 'boolean' ? saved[id] : MODULE_DEFAULTS[id] !== false]));
}

function saveModules(next) {
  if (!hasModuleStore) return false;
  try {
    GM_setValue(MODULES_KEY, next);
    return true;
  } catch {
    return false;
  }
}

const enabledModules = readModules();
const moduleEnabled = id => enabledModules[id] === true;

// Hooks registered by each active module so the settings dialog can control it live.
const settingsHooks = Object.create(null);
function registerSettingsHook(id, api) {
  settingsHooks[id] = api;
}

// ---- Atualização do script ----
const UPDATE_KEY = 'update:check';
const UPDATE_TTL = 6 * 60 * 60 * 1000;
const CURRENT_VERSION = (typeof GM_info === 'object' && GM_info?.script?.version) || SCRIPT_VERSION;
const UPDATE_URL = (typeof GM_info === 'object' && (GM_info?.script?.updateURL || GM_info?.script?.downloadURL)) || SCRIPT_UPDATE_URL;
const DOWNLOAD_URL = (typeof GM_info === 'object' && (GM_info?.script?.downloadURL || GM_info?.script?.updateURL)) || SCRIPT_DOWNLOAD_URL;

function compareVersions(left, right) {
  const a = String(left ?? '').split('.').map(part => parseInt(part, 10) || 0);
  const b = String(right ?? '').split('.').map(part => parseInt(part, 10) || 0);
  const len = Math.max(a.length, b.length);
  for (let i = 0; i < len; i++) {
    const diff = (a[i] ?? 0) - (b[i] ?? 0);
    if (diff !== 0) return diff;
  }
  return 0;
}

const hasNewVersion = remote => Boolean(remote && compareVersions(remote, CURRENT_VERSION) > 0);

function readUpdateCache() {
  if (!hasModuleStore) return null;
  try {
    const value = GM_getValue(UPDATE_KEY, null);
    return value && typeof value === 'object' ? value : null;
  } catch {
    return null;
  }
}

function writeUpdateCache(entry) {
  if (!hasModuleStore) return;
  try {
    GM_setValue(UPDATE_KEY, entry);
  } catch {}
}

function openScriptUpdate() {
  if (!DOWNLOAD_URL) return;
  if (typeof GM_openInTab === 'function') GM_openInTab(DOWNLOAD_URL, { active: true });
  else window.open(DOWNLOAD_URL, '_blank', 'noopener');
}

let updateMenuId = null;
let updateMenuVersion = null;
let updateChecking = false;
let updateError = '';
const updateListeners = new Set();

function notifyUpdateListeners() {
  for (const listener of updateListeners) {
    try { listener(); } catch {}
  }
}

function syncUpdateMenu(remoteVersion) {
  if (!ON_GAME || typeof GM_registerMenuCommand !== 'function') return;
  if (hasNewVersion(remoteVersion)) {
    if (updateMenuVersion === remoteVersion && updateMenuId !== null) return;
    if (updateMenuId !== null && typeof GM_unregisterMenuCommand === 'function') {
      try { GM_unregisterMenuCommand(updateMenuId); } catch {}
    }
    updateMenuVersion = remoteVersion;
    updateMenuId = GM_registerMenuCommand(`⬆ Atualizar para v${remoteVersion}`, openScriptUpdate);
  } else if (updateMenuId !== null) {
    if (typeof GM_unregisterMenuCommand === 'function') {
      try { GM_unregisterMenuCommand(updateMenuId); } catch {}
    }
    updateMenuId = null;
    updateMenuVersion = null;
  }
}

function getUpdateState() {
  const cache = readUpdateCache();
  const remote = cache?.version || null;
  return {
    current: CURRENT_VERSION,
    remote,
    hasUpdate: hasNewVersion(remote),
    checkedAt: cache?.checkedAt || 0,
    checking: updateChecking,
    error: updateError,
  };
}

let pendingUpdateCheck = null;
function checkForUpdate(force = false) {
  if (pendingUpdateCheck) return pendingUpdateCheck;
  const cached = readUpdateCache();
  if (!force && cached?.version && cached.checkedAt && Date.now() - cached.checkedAt < UPDATE_TTL) {
    syncUpdateMenu(cached.version);
    return Promise.resolve({ ok: true, ...getUpdateState() });
  }
  if (!UPDATE_URL || typeof GM_xmlhttpRequest !== 'function') {
    updateError = 'Verificação indisponível neste ambiente.';
    notifyUpdateListeners();
    return Promise.resolve({ ok: false, ...getUpdateState() });
  }
  updateChecking = true;
  updateError = '';
  notifyUpdateListeners();

  pendingUpdateCheck = new Promise(resolve => {
    const finish = (ok, version, error = '') => {
      updateChecking = false;
      pendingUpdateCheck = null;
      if (ok && version) {
        updateError = '';
        writeUpdateCache({ version, checkedAt: Date.now() });
        syncUpdateMenu(version);
      } else {
        updateError = error || 'Não foi possível verificar agora.';
      }
      notifyUpdateListeners();
      resolve({ ok, ...getUpdateState() });
    };
    const url = force ? `${UPDATE_URL}${UPDATE_URL.includes('?') ? '&' : '?'}_=${Date.now()}` : UPDATE_URL;
    try {
      GM_xmlhttpRequest({
        method: 'GET',
        url,
        headers: { Range: 'bytes=0-2047' },
        nocache: true,
        timeout: 8000,
        onload: response => {
          if (response.status >= 200 && response.status < 300) {
            const match = String(response.responseText ?? '').match(/\/\/\s*@version\s+(\S+)/);
            if (match?.[1]) return finish(true, match[1].trim());
          }
          finish(false, null, 'Não foi possível ler a versão remota.');
        },
        onerror: () => finish(false, null, 'Falha de conexão ao verificar atualização.'),
        ontimeout: () => finish(false, null, 'Tempo esgotado ao verificar atualização.'),
      });
    } catch {
      finish(false, null, 'Não foi possível verificar agora.');
    }
  });
  return pendingUpdateCheck;
}

if (ON_GAME && typeof GM_registerMenuCommand === 'function') {
  GM_registerMenuCommand('⚙ Configurações', () => openSettingsDialog());
  syncUpdateMenu(readUpdateCache()?.version);
  if (typeof GM_addValueChangeListener === 'function') {
    GM_addValueChangeListener(UPDATE_KEY, (_key, _oldVal, newVal) => {
      syncUpdateMenu(newVal?.version);
      notifyUpdateListeners();
    });
  }
  const initialCache = readUpdateCache();
  if (!initialCache?.checkedAt || Date.now() - initialCache.checkedAt >= UPDATE_TTL) {
    setTimeout(() => { checkForUpdate(false); }, 3500);
  }
}

// Lets the old separate scripts know this one is installed, so they stay quiet.
if (ON_GAME) document.documentElement.dataset.pokeTools = '';
