// ---- Onde o script está ----
// On the Liga guide page (GitHub Pages) only the bridge runs (src/league-bridge.js); the game modules run
// everywhere else that @match allows (the game, and local test pages).
const ON_GUIDE = !!document.querySelector('meta[name="pokeafk-guide"]');
const ON_GAME = !ON_GUIDE && location.hostname !== 'keter45.github.io';

// ---- Módulos ----
// Each part of the script can be turned off in the userscript manager's menu. The choice lives in
// the manager's storage (shared by every tab and container) and applies on the next page load.
const MODULES = {
  tiers: 'Tiers, filtros do mercado e ficha',
  monitor: 'Monitor de contas',
  obs: 'Widget do OBS (live)',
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

const enabledModules = readModules();
const moduleEnabled = id => enabledModules[id] === true;

if (ON_GAME && hasModuleStore && typeof GM_registerMenuCommand === 'function') {
  for (const [id, label] of Object.entries(MODULES)) {
    const on = moduleEnabled(id);
    GM_registerMenuCommand(`${on ? '✅' : '⬜'} ${label}`, () => {
      const next = { ...readModules(), [id]: !on };
      GM_setValue(MODULES_KEY, next);
      const verb = on ? 'desligado' : 'ligado';
      if (confirm(`${label}: ${verb}. Recarregar a página para aplicar?`)) location.reload();
    });
  }
}

// Lets the old separate scripts know this one is installed, so they stay quiet.
if (ON_GAME) document.documentElement.dataset.pokeTools = '';
