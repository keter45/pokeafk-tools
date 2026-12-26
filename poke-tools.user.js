// ==UserScript==
// @name         PokeAFK Tools
// @namespace    pokeafk-tools
// @version      2.16.0
// @description  Ferramentas para o pokeAFK só de leitura: filtros no mercado, tiers no mapa e na ficha, recomendações de builds, potencial no PC, monitor de contas, Guia da Liga com os dados da conta, histórico de preços do mercado e widget do OBS para lives. Não clica nem aperta teclas no jogo.
// @homepageURL  https://github.com/keter45/pokeafk-tools
// @supportURL   https://github.com/keter45/pokeafk-tools/issues
// @updateURL    https://raw.githubusercontent.com/keter45/pokeafk-tools/main/poke-tools.user.js
// @downloadURL  https://raw.githubusercontent.com/keter45/pokeafk-tools/main/poke-tools.user.js
// @match        https://pokeafk.io/*
// @match        https://keter45.github.io/pokeafk-tools/*
// @run-at       document-idle
// @sandbox      JavaScript
// @grant        GM_getValue
// @grant        GM_setValue
// @grant        GM_deleteValue
// @grant        GM_listValues
// @grant        GM_addValueChangeListener
// @grant        GM_registerMenuCommand
// @grant        GM_unregisterMenuCommand
// @grant        GM_xmlhttpRequest
// @grant        GM_openInTab
// @grant        GM_info
// @connect      127.0.0.1
// @connect      raw.githubusercontent.com
// @noframes
// ==/UserScript==

// Gerado por build-userscript.mjs a partir de src/. Não edite este arquivo: edite src/ e rode
// node scripts/build-userscript.mjs.
(() => {
  'use strict';

  // Metadados lidos de src/meta.js no build.
  const SCRIPT_VERSION = "2.16.0";
  const SCRIPT_UPDATE_URL = "https://raw.githubusercontent.com/keter45/pokeafk-tools/main/poke-tools.user.js";
  const SCRIPT_DOWNLOAD_URL = "https://raw.githubusercontent.com/keter45/pokeafk-tools/main/poke-tools.user.js";

  // ==== src/shared.js ====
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

  // ==== src/settings.js ====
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
    pafkOpenTab(DOWNLOAD_URL);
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

  // ==== src/settings-dialog.js ====
  // ---- Janela de configurações do PokeAFK Tools ----
  // Montada sob demanda quando o usuário abre "⚙ Configurações" no menu do Tampermonkey:
  // fora disso, não acrescenta nenhum elemento nem folha de estilo à página do jogo.
  let settingsDialog = null;
  let settingsStyleInstalled = false;
  let obsPollTimer = 0;
  let obsResetConfirmUntil = 0;

  function installSettingsStyles() {
    if (settingsStyleInstalled) return;
    settingsStyleInstalled = true;
    const style = document.createElement('style');
    style.id = 'pafk-settings-style';
    style.dataset.pafk = '';
    style.textContent = `
      #pafk-settings-dialog {
        --ps-bg: #f6f9ff;
        --ps-surface: #ffffff;
        --ps-border: #c9d8ef;
        --ps-border-soft: #e0e9f7;
        --ps-fg: #152964;
        --ps-muted: #50628a;
        --ps-accent: #1958b8;
        --ps-accent-hover: #144796;
        --ps-accent-soft: #e8f0fd;
        --ps-ok: #157347;
        --ps-ok-bg: #eaf7ee;
        --ps-ok-border: #a3d5b3;
        --ps-warn: #9a5700;
        --ps-warn-bg: #fff5e0;
        --ps-warn-border: #efc46d;
        --ps-err: #b42318;
        --ps-err-bg: #fef0ef;
        --ps-err-border: #f0b4ae;
        --ps-switch-off: #b8c7df;
        --ps-switch-on: #1958b8;
        padding: 0;
        margin: auto;
        border: 1px solid var(--ps-border);
        border-radius: 14px;
        background: var(--ps-bg);
        color: var(--ps-fg);
        width: min(468px, calc(100vw - 24px));
        max-height: min(86vh, 700px);
        overflow: hidden;
        box-shadow: 0 18px 48px rgb(10 24 62 / .28);
        font: 13px/1.45 system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif;
      }
      :root[data-theme="dark"] #pafk-settings-dialog {
        --ps-bg: #121a2b;
        --ps-surface: #1a243a;
        --ps-border: #2e3e61;
        --ps-border-soft: #253351;
        --ps-fg: #eaf0ff;
        --ps-muted: #9eb0d4;
        --ps-accent: #5294ff;
        --ps-accent-hover: #70a7ff;
        --ps-accent-soft: #1d2f52;
        --ps-ok: #5cd69a;
        --ps-ok-bg: #132d23;
        --ps-ok-border: #225c42;
        --ps-warn: #f5c156;
        --ps-warn-bg: #31250e;
        --ps-warn-border: #6e5018;
        --ps-err: #ff857a;
        --ps-err-bg: #361719;
        --ps-err-border: #732b2f;
        --ps-switch-off: #3c4d70;
        --ps-switch-on: #5294ff;
        box-shadow: 0 20px 54px rgb(0 0 0 / .6);
      }
      #pafk-settings-dialog::backdrop {
        background: rgb(9 18 42 / .56);
        backdrop-filter: blur(2px);
      }
      #pafk-settings-dialog[open] { display: flex; flex-direction: column; }
      #pafk-settings-dialog [hidden] { display: none !important; }
      #pafk-settings-dialog *, #pafk-settings-dialog *::before, #pafk-settings-dialog *::after { box-sizing: border-box; }
      #pafk-settings-dialog :focus-visible { outline: 2px solid var(--ps-accent); outline-offset: 2px; }

      .pafk-set-shell {
        display: flex;
        flex-direction: column;
        max-height: min(86vh, 700px);
        width: 100%;
      }
      .pafk-set-head {
        display: flex;
        align-items: center;
        gap: 8px;
        padding: 14px 16px;
        background: var(--ps-surface);
        border-bottom: 1px solid var(--ps-border-soft);
      }
      .pafk-set-head h2 {
        margin: 0;
        font-size: 16px;
        font-weight: 800;
        letter-spacing: -.01em;
      }
      .pafk-set-ver {
        padding: 2px 7px;
        border-radius: 999px;
        background: var(--ps-accent-soft);
        color: var(--ps-accent);
        font-size: 11px;
        font-weight: 700;
        font-variant-numeric: tabular-nums;
      }
      .pafk-set-close {
        margin-inline-start: auto;
        width: 32px;
        height: 32px;
        border: 1px solid transparent;
        border-radius: 8px;
        background: transparent;
        color: var(--ps-muted);
        font: inherit;
        font-size: 16px;
        line-height: 1;
        cursor: pointer;
        display: inline-flex;
        align-items: center;
        justify-content: center;
      }
      .pafk-set-close:hover { background: var(--ps-accent-soft); color: var(--ps-fg); }

      .pafk-set-body {
        padding: 14px 16px 16px;
        overflow: auto;
        display: flex;
        flex-direction: column;
        gap: 12px;
        overscroll-behavior: contain;
      }

      /* Update bar */
      .pafk-set-update {
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        gap: 8px 10px;
        padding: 10px 12px;
        border-radius: 10px;
        border: 1px solid var(--ps-border-soft);
        background: var(--ps-surface);
      }
      .pafk-set-update[data-state="update"] {
        border-color: var(--ps-warn-border);
        background: var(--ps-warn-bg);
      }
      .pafk-set-update[data-state="error"] {
        border-color: var(--ps-err-border);
        background: var(--ps-err-bg);
      }
      .pafk-set-update-info {
        display: flex;
        align-items: center;
        gap: 8px;
        flex: 1 1 180px;
        min-width: 0;
      }
      .pafk-set-update-text {
        display: flex;
        flex-direction: column;
        min-width: 0;
      }
      .pafk-set-update-text b { font-size: 13px; font-weight: 700; }
      .pafk-set-update-text small { font-size: 11px; color: var(--ps-muted); }
      .pafk-set-update[data-state="update"] .pafk-set-update-text b { color: var(--ps-warn); }
      .pafk-set-update[data-state="error"] .pafk-set-update-text b { color: var(--ps-err); }
      .pafk-set-update-actions { display: flex; align-items: center; gap: 6px; margin-inline-start: auto; }

      /* Status dot */
      .pafk-set-dot {
        width: 9px;
        height: 9px;
        border-radius: 999px;
        flex: 0 0 auto;
        background: var(--ps-muted);
      }
      .pafk-set-dot[data-tone="ok"] { background: var(--ps-ok); }
      .pafk-set-dot[data-tone="warn"] { background: var(--ps-warn); }
      .pafk-set-dot[data-tone="err"] { background: var(--ps-err); }
      .pafk-set-dot[data-tone="info"] { background: var(--ps-accent); }

      /* Module cards */
      .pafk-set-card {
        border: 1px solid var(--ps-border-soft);
        border-radius: 12px;
        background: var(--ps-surface);
        padding: 12px 14px;
        display: flex;
        flex-direction: column;
        gap: 10px;
      }
      .pafk-set-card-head {
        display: flex;
        align-items: flex-start;
        justify-content: space-between;
        gap: 12px;
      }
      .pafk-set-card-title {
        display: flex;
        flex-direction: column;
        gap: 2px;
        min-width: 0;
      }
      .pafk-set-card-title strong {
        font-size: 14px;
        font-weight: 700;
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        gap: 6px;
      }
      .pafk-set-card-title p {
        margin: 0;
        font-size: 12px;
        color: var(--ps-muted);
      }
      .pafk-set-pending {
        font-size: 10px;
        font-weight: 700;
        padding: 1px 6px;
        border-radius: 999px;
        background: var(--ps-warn-bg);
        color: var(--ps-warn);
        border: 1px solid var(--ps-warn-border);
      }
      .pafk-set-card-body {
        border-top: 1px solid var(--ps-border-soft);
        padding-top: 10px;
        display: flex;
        flex-direction: column;
        gap: 10px;
      }

      /* Switch */
      .pafk-set-switch {
        position: relative;
        flex: 0 0 auto;
        width: 42px;
        height: 24px;
        padding: 0;
        border: 0;
        border-radius: 999px;
        background: var(--ps-switch-off);
        cursor: pointer;
        transition: background-color 140ms ease;
      }
      .pafk-set-switch::after {
        content: "";
        position: absolute;
        top: 3px;
        left: 3px;
        width: 18px;
        height: 18px;
        border-radius: 999px;
        background: #fff;
        box-shadow: 0 1px 3px rgb(0 0 0 / .24);
        transition: transform 140ms ease;
      }
      .pafk-set-switch[aria-checked="true"] { background: var(--ps-switch-on); }
      .pafk-set-switch[aria-checked="true"]::after { transform: translateX(18px); }

      /* Controls */
      .pafk-set-field {
        display: flex;
        flex-direction: column;
        gap: 4px;
      }
      .pafk-set-field label {
        font-size: 12px;
        font-weight: 700;
        display: flex;
        align-items: center;
        gap: 6px;
      }
      .pafk-set-tag {
        font-weight: 600;
        font-size: 11px;
        padding: 1px 6px;
        border-radius: 6px;
        background: var(--ps-accent-soft);
        color: var(--ps-accent);
      }
      .pafk-set-row {
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        gap: 6px;
      }
      .pafk-set-row input[type="text"],
      .pafk-set-row input[type="password"],
      .pafk-set-row input[type="number"] {
        flex: 1 1 150px;
        min-width: 0;
        height: 34px;
        padding: 0 10px;
        border: 1px solid var(--ps-border);
        border-radius: 8px;
        background: var(--ps-bg);
        color: var(--ps-fg);
        font: inherit;
      }
      .pafk-set-row input[type="number"] { flex: 0 1 110px; font-variant-numeric: tabular-nums; }
      .pafk-set-row input:disabled { opacity: .6; cursor: not-allowed; }

      .pafk-set-btn {
        height: 34px;
        padding: 0 12px;
        border: 1px solid var(--ps-border);
        border-radius: 8px;
        background: var(--ps-bg);
        color: var(--ps-fg);
        font: inherit;
        font-size: 12px;
        font-weight: 700;
        cursor: pointer;
        display: inline-flex;
        align-items: center;
        justify-content: center;
        gap: 5px;
        white-space: nowrap;
        transition: background-color 120ms ease, border-color 120ms ease;
      }
      .pafk-set-btn:hover:not(:disabled) { background: var(--ps-accent-soft); border-color: var(--ps-accent); }
      .pafk-set-btn:disabled { opacity: .52; cursor: not-allowed; }
      .pafk-set-btn[data-variant="primary"] {
        background: var(--ps-accent);
        border-color: var(--ps-accent);
        color: #fff;
      }
      .pafk-set-btn[data-variant="primary"]:hover:not(:disabled) {
        background: var(--ps-accent-hover);
        border-color: var(--ps-accent-hover);
      }
      .pafk-set-btn[data-variant="danger"] {
        border-color: var(--ps-err-border);
        background: var(--ps-err-bg);
        color: var(--ps-err);
      }
      .pafk-set-btn[data-variant="ghost"] {
        border-color: transparent;
        background: transparent;
        color: var(--ps-muted);
        padding-inline: 8px;
      }
      .pafk-set-btn[data-variant="ghost"]:hover:not(:disabled) {
        background: var(--ps-accent-soft);
        color: var(--ps-fg);
      }

      .pafk-set-status {
        display: flex;
        align-items: center;
        gap: 8px;
        padding: 7px 10px;
        border-radius: 8px;
        font-size: 12px;
        border: 1px solid var(--ps-border-soft);
        background: var(--ps-bg);
      }
      .pafk-set-status[data-tone="ok"] { background: var(--ps-ok-bg); border-color: var(--ps-ok-border); color: var(--ps-ok); }
      .pafk-set-status[data-tone="warn"] { background: var(--ps-warn-bg); border-color: var(--ps-warn-border); color: var(--ps-warn); }
      .pafk-set-status[data-tone="err"] { background: var(--ps-err-bg); border-color: var(--ps-err-border); color: var(--ps-err); }
      .pafk-set-status span { flex: 1 1 auto; min-width: 0; }

      .pafk-set-msg {
        min-height: 16px;
        font-size: 11px;
        color: var(--ps-muted);
      }
      .pafk-set-msg:empty { display: none; }
      .pafk-set-msg[data-tone="ok"] { color: var(--ps-ok); font-weight: 600; }
      .pafk-set-msg[data-tone="err"] { color: var(--ps-err); font-weight: 600; }

      .pafk-set-adv {
        border-top: 1px dashed var(--ps-border-soft);
        padding-top: 8px;
      }
      .pafk-set-adv summary {
        cursor: pointer;
        font-size: 12px;
        font-weight: 700;
        color: var(--ps-muted);
        user-select: none;
      }
      .pafk-set-adv summary:hover { color: var(--ps-fg); }
      .pafk-set-adv-body {
        margin-top: 8px;
        display: flex;
        flex-direction: column;
        gap: 8px;
      }
      .pafk-set-radios {
        display: flex;
        flex-wrap: wrap;
        gap: 12px;
        font-size: 12px;
      }
      .pafk-set-radios label {
        display: inline-flex;
        align-items: center;
        gap: 5px;
        cursor: pointer;
        font-weight: 600;
      }
      .pafk-set-radios input { accent-color: var(--ps-accent); }

      /* Sticky reload bar */
      .pafk-set-foot {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 10px;
        padding: 10px 16px;
        background: var(--ps-warn-bg);
        border-top: 1px solid var(--ps-warn-border);
        color: var(--ps-warn);
        font-size: 12px;
        font-weight: 700;
      }
    `;
    document.head.append(style);
  }

  const formatCheckedAge = timestamp => pafkFormatAge(timestamp, { prefix: 'Verificado', days: false });

  function setInlineMessage(element, text, tone = '') {
    element.textContent = text;
    if (tone) element.dataset.tone = tone;
    else delete element.dataset.tone;
  }

  function createSettingsDialog() {
    installSettingsStyles();
    const dialog = document.createElement('dialog');
    dialog.id = 'pafk-settings-dialog';
    dialog.dataset.pafk = '';
    dialog.setAttribute('aria-labelledby', 'pafk-set-title');
    dialog.innerHTML = `
      <div class="pafk-set-shell">
        <header class="pafk-set-head">
          <h2 id="pafk-set-title">PokeAFK Tools</h2>
          <span class="pafk-set-ver" data-set-ver></span>
          <button type="button" class="pafk-set-close" data-set-close aria-label="Fechar">✕</button>
        </header>
        <div class="pafk-set-body">
          <section class="pafk-set-update" data-set-update aria-live="polite">
            <div class="pafk-set-update-info">
              <i class="pafk-set-dot" data-upd-dot aria-hidden="true"></i>
              <div class="pafk-set-update-text">
                <b data-upd-title></b>
                <small data-upd-sub></small>
              </div>
            </div>
            <div class="pafk-set-update-actions">
              <button type="button" class="pafk-set-btn" data-variant="primary" data-upd-install hidden>⬆ Atualizar</button>
              <button type="button" class="pafk-set-btn" data-upd-check>Verificar</button>
            </div>
          </section>

          <section class="pafk-set-card" data-mod-card="tiers">
            <div class="pafk-set-card-head">
              <div class="pafk-set-card-title">
                <strong id="pafk-mod-lbl-tiers"><span>${MODULES.tiers.label}</span><span class="pafk-set-pending" data-mod-pending="tiers" hidden>Requer recarregar</span></strong>
                <p>${MODULES.tiers.desc}</p>
              </div>
              <button type="button" role="switch" class="pafk-set-switch" data-mod-switch="tiers" aria-labelledby="pafk-mod-lbl-tiers" aria-checked="false"></button>
            </div>
            <div class="pafk-set-card-body" data-mod-body="tiers" hidden>
              <div class="pafk-set-row">
                <button type="button" class="pafk-set-btn" data-tiers-liga>Abrir Guia da Liga ↗</button>
                <button type="button" class="pafk-set-btn" data-tiers-site>Abrir Tier list ↗</button>
                <button type="button" class="pafk-set-btn" data-tiers-prices>Histórico de preços ↗</button>
              </div>
              <div class="pafk-set-card-head" data-price-share-row hidden>
                <div class="pafk-set-card-title">
                  <strong id="pafk-lbl-price-share"><span>Base de preços compartilhada</span></strong>
                  <p>Envia as vendas que você abre no Histórico geral do mercado (Pokémon, IV, preço e data, sem nomes de jogadores) e usa as que outros enviaram. O servidor guarda um código embaralhado da sua conexão, para contar confirmações.</p>
                </div>
                <button type="button" role="switch" class="pafk-set-switch" data-price-share aria-labelledby="pafk-lbl-price-share" aria-checked="false"></button>
              </div>
              <small class="pafk-set-msg" role="status" data-price-msg></small>
            </div>
          </section>

          <section class="pafk-set-card" data-mod-card="monitor">
            <div class="pafk-set-card-head">
              <div class="pafk-set-card-title">
                <strong id="pafk-mod-lbl-monitor"><span>${MODULES.monitor.label}</span><span class="pafk-set-pending" data-mod-pending="monitor" hidden>Requer recarregar</span></strong>
                <p>${MODULES.monitor.desc}</p>
              </div>
              <button type="button" role="switch" class="pafk-set-switch" data-mod-switch="monitor" aria-labelledby="pafk-mod-lbl-monitor" aria-checked="false"></button>
            </div>
            <div class="pafk-set-card-body" data-mod-body="monitor" hidden>
              <form class="pafk-set-field" data-mon-nick-form>
                <label for="pafk-set-nick">Apelido desta conta <span class="pafk-set-tag" data-mon-account hidden></span></label>
                <div class="pafk-set-row">
                  <input id="pafk-set-nick" type="text" maxlength="24" placeholder="Usar nome da conta" autocomplete="off" data-mon-nick>
                  <button type="submit" class="pafk-set-btn" data-mon-nick-save>Salvar</button>
                </div>
                <small class="pafk-set-msg" role="status" data-mon-msg></small>
              </form>
              <div class="pafk-set-row">
                <button type="button" class="pafk-set-btn" data-mon-panel></button>
                <button type="button" class="pafk-set-btn" data-variant="ghost" data-mon-reset-pos>Voltar posição padrão</button>
              </div>
            </div>
          </section>

          <section class="pafk-set-card" data-mod-card="obs">
            <div class="pafk-set-card-head">
              <div class="pafk-set-card-title">
                <strong id="pafk-mod-lbl-obs"><span>${MODULES.obs.label}</span><span class="pafk-set-pending" data-mod-pending="obs" hidden>Requer recarregar</span></strong>
                <p>${MODULES.obs.desc}</p>
              </div>
              <button type="button" role="switch" class="pafk-set-switch" data-mod-switch="obs" aria-labelledby="pafk-mod-lbl-obs" aria-checked="false"></button>
            </div>
            <div class="pafk-set-card-body" data-mod-body="obs" hidden>
              <div class="pafk-set-status" data-obs-status>
                <i class="pafk-set-dot" data-obs-dot aria-hidden="true"></i>
                <span data-obs-status-text></span>
              </div>
              <form class="pafk-set-field" data-obs-pass-form>
                <label for="pafk-set-obs-pass">Senha do servidor WebSocket do OBS</label>
                <div class="pafk-set-row">
                  <input id="pafk-set-obs-pass" type="password" placeholder="Vazio se a autenticação estiver desligada" autocomplete="off" data-obs-pass>
                  <button type="button" class="pafk-set-btn" data-variant="ghost" data-obs-pass-toggle>Mostrar</button>
                  <button type="submit" class="pafk-set-btn">Salvar</button>
                </div>
                <small class="pafk-set-msg" role="status" data-obs-msg></small>
              </form>
              <div class="pafk-set-row">
                <button type="button" class="pafk-set-btn" data-obs-test>Testar conexão</button>
                <button type="button" class="pafk-set-btn" data-obs-setup>Como colocar na live ↗</button>
                <button type="button" class="pafk-set-btn" data-obs-reset-hunt>Zerar hunt atual</button>
              </div>
              <details class="pafk-set-adv" data-obs-adv>
                <summary>Avançado: servidor próprio (Node)</summary>
                <form class="pafk-set-adv-body" data-obs-adv-form>
                  <div class="pafk-set-radios" role="radiogroup" aria-label="Modo de envio do widget">
                    <label><input type="radio" name="obs-transport" value="obs"> Direto ao OBS (recomendado)</label>
                    <label><input type="radio" name="obs-transport" value="node"> Servidor próprio</label>
                  </div>
                  <div class="pafk-set-row" data-obs-port-row hidden>
                    <label for="pafk-set-obs-port" style="font-size:12px;font-weight:700">Porta</label>
                    <input id="pafk-set-obs-port" type="number" min="1" max="65535" step="1" data-obs-port>
                    <button type="submit" class="pafk-set-btn">Aplicar</button>
                  </div>
                  <small class="pafk-set-msg" role="status" data-obs-adv-msg></small>
                </form>
              </details>
            </div>
          </section>
        </div>
        <footer class="pafk-set-foot" data-set-reload-bar hidden>
          <span>Recarregue a página para aplicar mudanças nos módulos.</span>
          <button type="button" class="pafk-set-btn" data-variant="primary" data-set-reload>Recarregar agora</button>
        </footer>
      </div>
    `;

    const q = sel => dialog.querySelector(sel);
    q('[data-set-ver]').textContent = `v${CURRENT_VERSION}`;

    const renderUpdate = () => {
      const state = getUpdateState();
      const box = q('[data-set-update]');
      const dot = q('[data-upd-dot]');
      const title = q('[data-upd-title]');
      const sub = q('[data-upd-sub]');
      const installBtn = q('[data-upd-install]');
      const checkBtn = q('[data-upd-check]');

      if (state.checking) {
        delete box.dataset.state;
        dot.dataset.tone = 'info';
        title.textContent = 'Verificando atualização…';
        sub.textContent = `Versão instalada: v${state.current}`;
        installBtn.hidden = true;
        checkBtn.disabled = true;
        checkBtn.textContent = 'Verificando…';
        return;
      }
      checkBtn.disabled = false;
      if (state.hasUpdate) {
        box.dataset.state = 'update';
        dot.dataset.tone = 'warn';
        title.textContent = `Nova versão v${state.remote} disponível`;
        sub.textContent = `Instalada: v${state.current} · Clique em Atualizar para instalar no Tampermonkey.`;
        installBtn.hidden = false;
        installBtn.textContent = `⬆ Atualizar para v${state.remote}`;
        checkBtn.textContent = 'Verificar';
        return;
      }
      if (state.error) {
        box.dataset.state = 'error';
        dot.dataset.tone = 'err';
        title.textContent = state.error;
        sub.textContent = state.checkedAt ? formatCheckedAge(state.checkedAt) : `Versão instalada: v${state.current}`;
        installBtn.hidden = true;
        checkBtn.textContent = 'Tentar de novo';
        return;
      }
      delete box.dataset.state;
      dot.dataset.tone = 'ok';
      title.textContent = 'Script atualizado';
      sub.textContent = state.checkedAt ? formatCheckedAge(state.checkedAt) : `Versão v${state.current}`;
      installBtn.hidden = true;
      checkBtn.textContent = 'Verificar';
    };

    const renderModules = () => {
      const saved = readModules();
      let dirty = false;
      for (const id of Object.keys(MODULES)) {
        const sw = q(`[data-mod-switch="${id}"]`);
        const pending = q(`[data-mod-pending="${id}"]`);
        const body = q(`[data-mod-body="${id}"]`);
        const isOn = saved[id] === true;
        const changed = isOn !== moduleEnabled(id);
        if (changed) dirty = true;
        sw.setAttribute('aria-checked', String(isOn));
        pending.hidden = !changed;
        body.hidden = !(moduleEnabled(id) && Boolean(settingsHooks[id]));
      }
      q('[data-set-reload-bar]').hidden = !dirty;
    };

    const renderMonitor = () => {
      const hook = settingsHooks.monitor;
      if (!hook) return;
      const state = hook.getState();
      const tag = q('[data-mon-account]');
      const input = q('[data-mon-nick]');
      const saveBtn = q('[data-mon-nick-save]');
      const panelBtn = q('[data-mon-panel]');
      const msg = q('[data-mon-msg]');

      if (state.name) {
        tag.textContent = state.name;
        tag.hidden = false;
        input.disabled = false;
        saveBtn.disabled = false;
        if (document.activeElement !== input) input.value = state.nick;
        if (msg.dataset.hint === 'login') setInlineMessage(msg, '');
      } else {
        tag.hidden = true;
        input.value = '';
        input.disabled = true;
        saveBtn.disabled = true;
        msg.dataset.hint = 'login';
        setInlineMessage(msg, 'Entre no jogo para definir um apelido para esta conta.');
      }
      panelBtn.textContent = state.panelOpen ? 'Esconder painel de contas' : 'Mostrar painel de contas';
    };

    const renderObs = () => {
      const hook = settingsHooks.obs;
      if (!hook) return;
      const state = hook.getState();
      const statusEl = q('[data-obs-status]');
      const dotEl = q('[data-obs-dot]');
      const textEl = q('[data-obs-status-text]');
      const passForm = q('[data-obs-pass-form]');
      const passInput = q('[data-obs-pass]');
      const resetBtn = q('[data-obs-reset-hunt]');
      const portRow = q('[data-obs-port-row]');
      const portInput = q('[data-obs-port]');

      let tone = 'info';
      let label = '';
      if (state.transport === 'node') {
        if (state.failures > 0) {
          tone = 'err';
          label = `Sem resposta do servidor próprio em 127.0.0.1:${state.port}. Ele está rodando?`;
        } else {
          tone = 'ok';
          label = `Enviando para o servidor próprio em 127.0.0.1:${state.port}.`;
        }
      } else if (state.ready) {
        tone = 'ok';
        label = `Conectado ao OBS${state.version ? ` (v${state.version})` : ''}${state.account ? ` · ${state.account}` : ''}.`;
      } else if (state.error) {
        tone = 'err';
        label = state.error;
      } else {
        tone = 'warn';
        label = 'Conectando ao OBS…';
      }
      statusEl.dataset.tone = tone;
      dotEl.dataset.tone = tone;
      textEl.textContent = label;

      passForm.hidden = state.transport === 'node';
      if (document.activeElement !== passInput) passInput.value = state.password;

      const now = Date.now();
      if (!state.account || !state.place) {
        obsResetConfirmUntil = 0;
        resetBtn.disabled = true;
        delete resetBtn.dataset.variant;
        resetBtn.textContent = 'Zerar hunt atual';
        resetBtn.title = 'Abra o Analisador de caça numa hunt primeiro.';
      } else {
        resetBtn.disabled = false;
        resetBtn.title = `Zerar tempo, abates, shinies e AFK Balls de "${state.place}"`;
        if (obsResetConfirmUntil > now) {
          resetBtn.dataset.variant = 'danger';
          resetBtn.textContent = `Confirmar zerar "${state.place}"?`;
        } else {
          delete resetBtn.dataset.variant;
          resetBtn.textContent = 'Zerar hunt atual';
        }
      }

      for (const radio of dialog.querySelectorAll('input[name="obs-transport"]')) {
        radio.checked = radio.value === state.transport;
      }
      portRow.hidden = state.transport !== 'node';
      if (document.activeElement !== portInput) portInput.value = String(state.port);
    };

    const renderPrices = () => {
      const state = settingsHooks.tiers?.getPrices?.();
      q('[data-price-share-row]').hidden = !state?.available;
      if (!state?.available) return;
      q('[data-price-share]').setAttribute('aria-checked', String(state.sharing));
      setInlineMessage(q('[data-price-msg]'), state.sharing ? state.error : '', state.error ? 'err' : '');
    };

    const renderAll = () => {
      renderUpdate();
      renderModules();
      renderPrices();
      renderMonitor();
      renderObs();
    };

    // Backdrop click & close button
    dialog.addEventListener('click', event => {
      if (event.target === dialog) dialog.close();
    });
    q('[data-set-close]').addEventListener('click', () => dialog.close());
    dialog.addEventListener('close', () => {
      clearTimeout(obsPollTimer);
      obsPollTimer = 0;
      obsResetConfirmUntil = 0;
    });

    // Update actions
    q('[data-upd-install]').addEventListener('click', () => openScriptUpdate());
    q('[data-upd-check]').addEventListener('click', () => { checkForUpdate(true); });
    updateListeners.add(() => { if (dialog.open) renderUpdate(); });

    // Module toggles
    for (const sw of dialog.querySelectorAll('[data-mod-switch]')) {
      sw.addEventListener('click', () => {
        const id = sw.dataset.modSwitch;
        const current = readModules();
        saveModules({ ...current, [id]: !current[id] });
        renderModules();
      });
    }
    q('[data-set-reload]').addEventListener('click', () => location.reload());

    // Tiers quick links
    q('[data-tiers-liga]').addEventListener('click', () => {
      settingsHooks.tiers?.openLeagueGuide?.();
    });
    q('[data-tiers-site]').addEventListener('click', () => {
      pafkOpenTab(PAFK_SITE_BASE);
    });

    q('[data-tiers-prices]').addEventListener('click', () => {
      pafkOpenTab(`${PAFK_TIERLIST_URL}#precos`);
    });
    q('[data-price-share]').addEventListener('click', () => {
      const hook = settingsHooks.tiers;
      if (!hook) return;
      hook.setSharing(!hook.getPrices().sharing);
      renderPrices();
    });

    // Monitor actions
    q('[data-mon-nick-form]').addEventListener('submit', event => {
      event.preventDefault();
      const hook = settingsHooks.monitor;
      if (!hook) return;
      const value = q('[data-mon-nick]').value;
      const saved = hook.setNick(value);
      const msg = q('[data-mon-msg]');
      delete msg.dataset.hint;
      setInlineMessage(msg, saved ? 'Apelido salvo.' : 'Apelido removido.', 'ok');
      renderMonitor();
    });
    q('[data-mon-panel]').addEventListener('click', () => {
      settingsHooks.monitor?.togglePanel?.();
      renderMonitor();
    });
    q('[data-mon-reset-pos]').addEventListener('click', () => {
      settingsHooks.monitor?.resetPosition?.();
      const msg = q('[data-mon-msg]');
      delete msg.dataset.hint;
      setInlineMessage(msg, 'Posição do painel restaurada.', 'ok');
    });

    // OBS actions
    q('[data-obs-pass-toggle]').addEventListener('click', event => {
      const input = q('[data-obs-pass]');
      const show = input.type === 'password';
      input.type = show ? 'text' : 'password';
      event.currentTarget.textContent = show ? 'Ocultar' : 'Mostrar';
    });
    q('[data-obs-pass-form]').addEventListener('submit', event => {
      event.preventDefault();
      const hook = settingsHooks.obs;
      if (!hook) return;
      hook.setPassword(q('[data-obs-pass]').value);
      setInlineMessage(q('[data-obs-msg]'), 'Senha salva. Reconectando ao OBS…', 'ok');
      renderObs();
      clearTimeout(obsPollTimer);
      obsPollTimer = setTimeout(() => { if (dialog.open) renderObs(); }, 1600);
    });
    q('[data-obs-test]').addEventListener('click', () => {
      const hook = settingsHooks.obs;
      if (!hook) return;
      hook.testConnection();
      renderObs();
      clearTimeout(obsPollTimer);
      obsPollTimer = setTimeout(() => { if (dialog.open) renderObs(); }, 1600);
    });
    q('[data-obs-setup]').addEventListener('click', () => {
      settingsHooks.obs?.openSetup?.();
    });
    q('[data-obs-reset-hunt]').addEventListener('click', () => {
      const hook = settingsHooks.obs;
      if (!hook) return;
      const now = Date.now();
      if (obsResetConfirmUntil <= now) {
        obsResetConfirmUntil = now + 5000;
        renderObs();
        setTimeout(() => { if (dialog.open && Date.now() >= obsResetConfirmUntil) renderObs(); }, 5100);
        return;
      }
      obsResetConfirmUntil = 0;
      const place = hook.resetHunt();
      setInlineMessage(q('[data-obs-msg]'), place ? `Hunt "${place}" zerada.` : 'Nenhuma hunt ativa.', place ? 'ok' : 'err');
      renderObs();
    });

    for (const radio of dialog.querySelectorAll('input[name="obs-transport"]')) {
      radio.addEventListener('change', () => {
        const hook = settingsHooks.obs;
        if (!hook) return;
        const mode = radio.value;
        const msg = q('[data-obs-adv-msg]');
        if (mode === 'obs') {
          hook.setTransport('obs');
          setInlineMessage(msg, 'Envio direto ao OBS ativado.', 'ok');
          renderObs();
          clearTimeout(obsPollTimer);
          obsPollTimer = setTimeout(() => { if (dialog.open) renderObs(); }, 1600);
        } else {
          q('[data-obs-port-row]').hidden = false;
          setInlineMessage(msg, 'Informe a porta do servidor (padrão 8790) e clique em Aplicar.');
        }
      });
    }
    q('[data-obs-adv-form]').addEventListener('submit', event => {
      event.preventDefault();
      const hook = settingsHooks.obs;
      if (!hook) return;
      const mode = dialog.querySelector('input[name="obs-transport"]:checked')?.value || 'obs';
      const msg = q('[data-obs-adv-msg]');
      if (mode === 'obs') {
        hook.setTransport('obs');
        setInlineMessage(msg, 'Envio direto ao OBS ativado.', 'ok');
        renderObs();
        return;
      }
      const portNum = Number(q('[data-obs-port]').value);
      if (!Number.isInteger(portNum) || portNum <= 0 || portNum >= 65536) {
        setInlineMessage(msg, 'Porta inválida. Use um número inteiro entre 1 e 65535.', 'err');
        return;
      }
      hook.setTransport('node', portNum);
      setInlineMessage(msg, `Servidor próprio configurado na porta ${portNum}.`, 'ok');
      renderObs();
    });

    dialog._renderAll = renderAll;
    document.body.append(dialog);
    return dialog;
  }

  function openSettingsDialog() {
    if (!settingsDialog || !settingsDialog.isConnected) {
      settingsDialog = createSettingsDialog();
    }
    settingsDialog._renderAll();
    if (!settingsDialog.open) settingsDialog.showModal();
  }

  // ==== src/data/guide.js ====
  // Gerado por build-data.mjs a partir de pokepedia-data.json e competitive-data.json. Não edite à mão.
  const MARKET_GUIDE = /* GUIDE_DATA_START */ {
    "species": {
      "1": {"finals":[3],"variants":["3-mega"]},
      "2": {"finals":[3],"variants":["3-mega"]},
      "3": {"finals":[3],"variants":["3-mega"]},
      "4": {"finals":[6],"variants":["6-mega-x","6-mega-y"]},
      "5": {"finals":[6],"variants":["6-mega-x","6-mega-y"]},
      "6": {"finals":[6],"variants":["6-mega-x","6-mega-y"]},
      "7": {"finals":[9],"variants":["9-mega"]},
      "8": {"finals":[9],"variants":["9-mega"]},
      "9": {"finals":[9],"variants":["9-mega"]},
      "10": {"finals":[12]},
      "11": {"finals":[12]},
      "12": {"finals":[12]},
      "13": {"finals":[15],"variants":["15-mega"]},
      "14": {"finals":[15],"variants":["15-mega"]},
      "15": {"finals":[15],"variants":["15-mega"]},
      "16": {"finals":[18],"variants":["18-mega"]},
      "17": {"finals":[18],"variants":["18-mega"]},
      "18": {"finals":[18],"variants":["18-mega"]},
      "19": {"finals":[20]},
      "20": {"finals":[20]},
      "21": {"finals":[22]},
      "22": {"finals":[22]},
      "23": {"finals":[24]},
      "24": {"finals":[24]},
      "25": {"finals":[26]},
      "26": {"finals":[26]},
      "27": {"finals":[28]},
      "28": {"finals":[28]},
      "29": {"finals":[31]},
      "30": {"finals":[31]},
      "31": {"finals":[31]},
      "32": {"finals":[34]},
      "33": {"finals":[34]},
      "34": {"finals":[34]},
      "35": {"finals":[36]},
      "36": {"finals":[36]},
      "37": {"finals":[38]},
      "38": {"finals":[38]},
      "39": {"finals":[40]},
      "40": {"finals":[40]},
      "41": {"finals":[169]},
      "42": {"finals":[169]},
      "43": {"finals":[45,182]},
      "44": {"finals":[45,182]},
      "45": {"finals":[45]},
      "46": {"finals":[47]},
      "47": {"finals":[47]},
      "48": {"finals":[49]},
      "49": {"finals":[49]},
      "50": {"finals":[51]},
      "51": {"finals":[51]},
      "52": {"finals":[53]},
      "53": {"finals":[53]},
      "54": {"finals":[55]},
      "55": {"finals":[55]},
      "56": {"finals":[57]},
      "57": {"finals":[57]},
      "58": {"finals":[59]},
      "59": {"finals":[59]},
      "60": {"finals":[62,186]},
      "61": {"finals":[62,186]},
      "62": {"finals":[62]},
      "63": {"finals":[65],"variants":["65-mega"]},
      "64": {"finals":[65],"variants":["65-mega"]},
      "65": {"finals":[65],"variants":["65-mega"]},
      "66": {"finals":[68]},
      "67": {"finals":[68]},
      "68": {"finals":[68]},
      "69": {"finals":[71]},
      "70": {"finals":[71]},
      "71": {"finals":[71]},
      "72": {"finals":[73]},
      "73": {"finals":[73]},
      "74": {"finals":[76]},
      "75": {"finals":[76]},
      "76": {"finals":[76]},
      "77": {"finals":[78]},
      "78": {"finals":[78]},
      "79": {"finals":[80,199],"variants":["80-mega"]},
      "80": {"finals":[80],"variants":["80-mega"]},
      "81": {"finals":[462]},
      "82": {"finals":[462]},
      "83": {"finals":[83]},
      "84": {"finals":[85]},
      "85": {"finals":[85]},
      "86": {"finals":[87]},
      "87": {"finals":[87]},
      "88": {"finals":[89]},
      "89": {"finals":[89]},
      "90": {"finals":[91]},
      "91": {"finals":[91]},
      "92": {"finals":[94],"variants":["94-mega"]},
      "93": {"finals":[94],"variants":["94-mega"]},
      "94": {"finals":[94],"variants":["94-mega"]},
      "95": {"finals":[208],"variants":["208-mega"]},
      "96": {"finals":[97]},
      "97": {"finals":[97]},
      "98": {"finals":[99]},
      "99": {"finals":[99]},
      "100": {"finals":[101]},
      "101": {"finals":[101]},
      "102": {"finals":[103]},
      "103": {"finals":[103]},
      "104": {"finals":[105]},
      "105": {"finals":[105]},
      "106": {"finals":[106]},
      "107": {"finals":[107]},
      "108": {"finals":[463]},
      "109": {"finals":[110]},
      "110": {"finals":[110]},
      "111": {"finals":[464]},
      "112": {"finals":[464]},
      "113": {"finals":[242]},
      "114": {"finals":[465]},
      "115": {"finals":[115],"variants":["115-mega"]},
      "116": {"finals":[230]},
      "117": {"finals":[230]},
      "118": {"finals":[119]},
      "119": {"finals":[119]},
      "120": {"finals":[121]},
      "121": {"finals":[121]},
      "122": {"finals":[122]},
      "123": {"finals":[212],"variants":["212-mega"]},
      "124": {"finals":[124]},
      "125": {"finals":[466]},
      "126": {"finals":[467]},
      "127": {"finals":[127],"variants":["127-mega"]},
      "128": {"finals":[128]},
      "129": {"finals":[130],"variants":["130-mega"]},
      "130": {"finals":[130],"variants":["130-mega"]},
      "131": {"finals":[131]},
      "132": {"finals":[132]},
      "133": {"finals":[135,134,136,196,197,470,471]},
      "134": {"finals":[134]},
      "135": {"finals":[135]},
      "136": {"finals":[136]},
      "137": {"finals":[474]},
      "138": {"finals":[139]},
      "139": {"finals":[139]},
      "140": {"finals":[141]},
      "141": {"finals":[141]},
      "142": {"finals":[142],"variants":["142-mega"]},
      "143": {"finals":[143]},
      "144": {"finals":[144]},
      "145": {"finals":[145]},
      "146": {"finals":[146]},
      "147": {"finals":[149]},
      "148": {"finals":[149]},
      "149": {"finals":[149]},
      "150": {"finals":[150]},
      "151": {"finals":[151]},
      "152": {"finals":[154]},
      "153": {"finals":[154]},
      "154": {"finals":[154]},
      "155": {"finals":[157]},
      "156": {"finals":[157]},
      "157": {"finals":[157]},
      "158": {"finals":[160]},
      "159": {"finals":[160]},
      "160": {"finals":[160]},
      "161": {"finals":[162]},
      "162": {"finals":[162]},
      "163": {"finals":[164]},
      "164": {"finals":[164]},
      "165": {"finals":[166]},
      "166": {"finals":[166]},
      "167": {"finals":[168]},
      "168": {"finals":[168]},
      "169": {"finals":[169]},
      "170": {"finals":[171]},
      "171": {"finals":[171]},
      "172": {"finals":[26]},
      "173": {"finals":[36]},
      "174": {"finals":[40]},
      "175": {"finals":[468]},
      "176": {"finals":[468]},
      "177": {"finals":[178]},
      "178": {"finals":[178]},
      "179": {"finals":[181],"variants":["181-mega"]},
      "180": {"finals":[181],"variants":["181-mega"]},
      "181": {"finals":[181],"variants":["181-mega"]},
      "182": {"finals":[182]},
      "183": {"finals":[184]},
      "184": {"finals":[184]},
      "185": {"finals":[185]},
      "186": {"finals":[186]},
      "187": {"finals":[189]},
      "188": {"finals":[189]},
      "189": {"finals":[189]},
      "190": {"finals":[424]},
      "191": {"finals":[192]},
      "192": {"finals":[192]},
      "193": {"finals":[469]},
      "194": {"finals":[195]},
      "195": {"finals":[195]},
      "196": {"finals":[196]},
      "197": {"finals":[197]},
      "198": {"finals":[430]},
      "199": {"finals":[199]},
      "200": {"finals":[429]},
      "201": {"finals":[201]},
      "202": {"finals":[202]},
      "203": {"finals":[203]},
      "204": {"finals":[205]},
      "205": {"finals":[205]},
      "206": {"finals":[206]},
      "207": {"finals":[472]},
      "208": {"finals":[208],"variants":["208-mega"]},
      "209": {"finals":[210]},
      "210": {"finals":[210]},
      "211": {"finals":[211]},
      "212": {"finals":[212],"variants":["212-mega"]},
      "213": {"finals":[213]},
      "214": {"finals":[214],"variants":["214-mega"]},
      "215": {"finals":[461]},
      "216": {"finals":[217]},
      "217": {"finals":[217]},
      "218": {"finals":[219]},
      "219": {"finals":[219]},
      "220": {"finals":[473]},
      "221": {"finals":[473]},
      "222": {"finals":[222]},
      "223": {"finals":[224]},
      "224": {"finals":[224]},
      "225": {"finals":[225]},
      "226": {"finals":[226]},
      "227": {"finals":[227]},
      "228": {"finals":[229],"variants":["229-mega"]},
      "229": {"finals":[229],"variants":["229-mega"]},
      "230": {"finals":[230]},
      "231": {"finals":[232]},
      "232": {"finals":[232]},
      "233": {"finals":[474]},
      "234": {"finals":[234]},
      "235": {"finals":[235]},
      "236": {"finals":[107,106,237]},
      "237": {"finals":[237]},
      "238": {"finals":[124]},
      "239": {"finals":[466]},
      "240": {"finals":[467]},
      "241": {"finals":[241]},
      "242": {"finals":[242]},
      "243": {"finals":[243]},
      "244": {"finals":[244]},
      "245": {"finals":[245]},
      "246": {"finals":[248],"variants":["248-mega"]},
      "247": {"finals":[248],"variants":["248-mega"]},
      "248": {"finals":[248],"variants":["248-mega"]},
      "249": {"finals":[249]},
      "250": {"finals":[250]},
      "251": {"finals":[251]},
      "252": {"finals":[254],"variants":["254-mega"]},
      "253": {"finals":[254],"variants":["254-mega"]},
      "254": {"finals":[254],"variants":["254-mega"]},
      "255": {"finals":[257],"variants":["257-mega"]},
      "256": {"finals":[257],"variants":["257-mega"]},
      "257": {"finals":[257],"variants":["257-mega"]},
      "258": {"finals":[260],"variants":["260-mega"]},
      "259": {"finals":[260],"variants":["260-mega"]},
      "260": {"finals":[260],"variants":["260-mega"]},
      "261": {"finals":[262]},
      "262": {"finals":[262]},
      "263": {"finals":[264]},
      "264": {"finals":[264]},
      "265": {"finals":[267,269]},
      "266": {"finals":[267]},
      "267": {"finals":[267]},
      "268": {"finals":[269]},
      "269": {"finals":[269]},
      "270": {"finals":[272]},
      "271": {"finals":[272]},
      "272": {"finals":[272]},
      "273": {"finals":[275]},
      "274": {"finals":[275]},
      "275": {"finals":[275]},
      "276": {"finals":[277]},
      "277": {"finals":[277]},
      "278": {"finals":[279]},
      "279": {"finals":[279]},
      "280": {"finals":[282,475],"variants":["282-mega"]},
      "281": {"finals":[282,475],"variants":["282-mega"]},
      "282": {"finals":[282],"variants":["282-mega"]},
      "283": {"finals":[284]},
      "284": {"finals":[284]},
      "285": {"finals":[286]},
      "286": {"finals":[286]},
      "287": {"finals":[289]},
      "288": {"finals":[289]},
      "289": {"finals":[289]},
      "290": {"finals":[291,292]},
      "291": {"finals":[291]},
      "292": {"finals":[292]},
      "293": {"finals":[295]},
      "294": {"finals":[295]},
      "295": {"finals":[295]},
      "296": {"finals":[297]},
      "297": {"finals":[297]},
      "298": {"finals":[184]},
      "299": {"finals":[476]},
      "300": {"finals":[301]},
      "301": {"finals":[301]},
      "302": {"finals":[302],"variants":["302-mega"]},
      "303": {"finals":[303],"variants":["303-mega"]},
      "304": {"finals":[306],"variants":["306-mega"]},
      "305": {"finals":[306],"variants":["306-mega"]},
      "306": {"finals":[306],"variants":["306-mega"]},
      "307": {"finals":[308],"variants":["308-mega"]},
      "308": {"finals":[308],"variants":["308-mega"]},
      "309": {"finals":[310],"variants":["310-mega"]},
      "310": {"finals":[310],"variants":["310-mega"]},
      "311": {"finals":[311]},
      "312": {"finals":[312]},
      "313": {"finals":[313]},
      "314": {"finals":[314]},
      "315": {"finals":[407]},
      "316": {"finals":[317]},
      "317": {"finals":[317]},
      "318": {"finals":[319],"variants":["319-mega"]},
      "319": {"finals":[319],"variants":["319-mega"]},
      "320": {"finals":[321]},
      "321": {"finals":[321]},
      "322": {"finals":[323],"variants":["323-mega"]},
      "323": {"finals":[323],"variants":["323-mega"]},
      "324": {"finals":[324]},
      "325": {"finals":[326]},
      "326": {"finals":[326]},
      "327": {"finals":[327]},
      "328": {"finals":[330]},
      "329": {"finals":[330]},
      "330": {"finals":[330]},
      "331": {"finals":[332]},
      "332": {"finals":[332]},
      "333": {"finals":[334],"variants":["334-mega"]},
      "334": {"finals":[334],"variants":["334-mega"]},
      "335": {"finals":[335]},
      "336": {"finals":[336]},
      "337": {"finals":[337]},
      "338": {"finals":[338]},
      "339": {"finals":[340]},
      "340": {"finals":[340]},
      "341": {"finals":[342]},
      "342": {"finals":[342]},
      "343": {"finals":[344]},
      "344": {"finals":[344]},
      "345": {"finals":[346]},
      "346": {"finals":[346]},
      "347": {"finals":[348]},
      "348": {"finals":[348]},
      "349": {"finals":[350]},
      "350": {"finals":[350]},
      "351": {"finals":[351]},
      "352": {"finals":[352]},
      "353": {"finals":[354],"variants":["354-mega"]},
      "354": {"finals":[354],"variants":["354-mega"]},
      "355": {"finals":[477]},
      "356": {"finals":[477]},
      "357": {"finals":[357]},
      "358": {"finals":[358]},
      "359": {"finals":[359],"variants":["359-mega"]},
      "360": {"finals":[202]},
      "361": {"finals":[362,478],"variants":["362-mega"]},
      "362": {"finals":[362],"variants":["362-mega"]},
      "363": {"finals":[365]},
      "364": {"finals":[365]},
      "365": {"finals":[365]},
      "366": {"finals":[367,368]},
      "367": {"finals":[367]},
      "368": {"finals":[368]},
      "369": {"finals":[369]},
      "370": {"finals":[370]},
      "371": {"finals":[373],"variants":["373-mega"]},
      "372": {"finals":[373],"variants":["373-mega"]},
      "373": {"finals":[373],"variants":["373-mega"]},
      "374": {"finals":[376],"variants":["376-mega"]},
      "375": {"finals":[376],"variants":["376-mega"]},
      "376": {"finals":[376],"variants":["376-mega"]},
      "377": {"finals":[377]},
      "378": {"finals":[378]},
      "379": {"finals":[379]},
      "380": {"finals":[380]},
      "381": {"finals":[381]},
      "382": {"finals":[382]},
      "383": {"finals":[383]},
      "384": {"finals":[384]},
      "385": {"finals":[385]},
      "386": {"finals":[386]},
      "387": {"finals":[389]},
      "388": {"finals":[389]},
      "389": {"finals":[389]},
      "390": {"finals":[392]},
      "391": {"finals":[392]},
      "392": {"finals":[392]},
      "393": {"finals":[395]},
      "394": {"finals":[395]},
      "395": {"finals":[395]},
      "396": {"finals":[398]},
      "397": {"finals":[398]},
      "398": {"finals":[398]},
      "399": {"finals":[400]},
      "400": {"finals":[400]},
      "401": {"finals":[402]},
      "402": {"finals":[402]},
      "403": {"finals":[405]},
      "404": {"finals":[405]},
      "405": {"finals":[405]},
      "406": {"finals":[407]},
      "407": {"finals":[407]},
      "408": {"finals":[409]},
      "409": {"finals":[409]},
      "410": {"finals":[411]},
      "411": {"finals":[411]},
      "412": {"finals":[413,414]},
      "413": {"finals":[413]},
      "414": {"finals":[414]},
      "415": {"finals":[416]},
      "416": {"finals":[416]},
      "417": {"finals":[417]},
      "418": {"finals":[419]},
      "419": {"finals":[419]},
      "420": {"finals":[421]},
      "421": {"finals":[421]},
      "422": {"finals":[423]},
      "423": {"finals":[423]},
      "424": {"finals":[424]},
      "425": {"finals":[426]},
      "426": {"finals":[426]},
      "427": {"finals":[428]},
      "428": {"finals":[428]},
      "429": {"finals":[429]},
      "430": {"finals":[430]},
      "431": {"finals":[432]},
      "432": {"finals":[432]},
      "433": {"finals":[358]},
      "434": {"finals":[435]},
      "435": {"finals":[435]},
      "436": {"finals":[437]},
      "437": {"finals":[437]},
      "438": {"finals":[185]},
      "439": {"finals":[122]},
      "440": {"finals":[242]},
      "441": {"finals":[441]},
      "442": {"finals":[442]},
      "443": {"finals":[445]},
      "444": {"finals":[445]},
      "445": {"finals":[445]},
      "446": {"finals":[143]},
      "447": {"finals":[448]},
      "448": {"finals":[448]},
      "449": {"finals":[450]},
      "450": {"finals":[450]},
      "451": {"finals":[452]},
      "452": {"finals":[452]},
      "453": {"finals":[454]},
      "454": {"finals":[454]},
      "455": {"finals":[455]},
      "456": {"finals":[457]},
      "457": {"finals":[457]},
      "458": {"finals":[226]},
      "459": {"finals":[460]},
      "460": {"finals":[460]},
      "461": {"finals":[461]},
      "462": {"finals":[462]},
      "463": {"finals":[463]},
      "464": {"finals":[464]},
      "465": {"finals":[465]},
      "466": {"finals":[466]},
      "467": {"finals":[467]},
      "468": {"finals":[468]},
      "469": {"finals":[469]},
      "470": {"finals":[470]},
      "471": {"finals":[471]},
      "472": {"finals":[472]},
      "473": {"finals":[473]},
      "474": {"finals":[474]},
      "475": {"finals":[475]},
      "476": {"finals":[476]},
      "477": {"finals":[477]},
      "478": {"finals":[478]},
      "479": {"finals":[479]},
      "480": {"finals":[480]},
      "481": {"finals":[481]},
      "482": {"finals":[482]},
      "483": {"finals":[483]},
      "484": {"finals":[484]},
      "485": {"finals":[485]},
      "486": {"finals":[486]},
      "487": {"finals":[487]},
      "488": {"finals":[488]},
      "489": {"finals":[489]},
      "490": {"finals":[490]},
      "491": {"finals":[491]},
      "492": {"finals":[492]},
      "493": {"finals":[493]}
    },
    "profiles": {
      "3": {"id":3,"name":"Venusaur","stats":{"hp":80,"atk":82,"def":83,"spa":100,"spd":100,"spe":80},"pve":{"tier":"A","score":71.8,"role":"mixed","priority":["spa","atk"],"natures":["Brave","Lonely","Naughty"],"moves":["Razor Leaf","Seed Bomb","Petal Dance","Leaf Storm"],"fillers":["Razor Leaf","Seed Bomb","Leaf Storm"],"note":"XP e ₽ por hora em hunts viáveis de Kanto a Sinnoh, em faixas de 25 níveis.","alts":[{"name":"SolarBeam","reason":"área"},{"name":"Sludge Bomb","reason":"área"},{"name":"Synthesis","reason":"cura"},{"name":"Take Down","reason":"cobertura"}],"targets":[{"types":["rock","ground"]},{"types":["fighting"]},{"types":["rock"]}]},"pvp":{"tier":"S","score":84.9,"role":"special","priority":["spa","def"],"natures":["Bold","Lax","Modest"],"moves":["Petal Dance","Synthesis","Sleep Powder","Leaf Storm"],"note":"Duelo de referência: 87,4/100 (perfil especial). Gen 3: UUBL; set \"Disabler\" com 4/4 golpes por nível.","smogon":{"tier":"UUBL","covered":4,"slots":4}},"boss":{"tier":"A","score":67,"role":"special","priority":["spa"],"natures":["Mild","Modest","Rash"],"moves":["Petal Dance","Growth","Energy Ball","SolarBeam"],"note":"Dano estimado por segundo contra um alvo só (boss): 168,7, com golpe de reforço mantido ativo."},"general":{"tier":"S","score":74.6}},
      "6": {"id":6,"name":"Charizard","stats":{"hp":78,"atk":84,"def":78,"spa":109,"spd":85,"spe":100},"pve":{"tier":"A","score":77.2,"role":"special","priority":["spa"],"natures":["Modest","Mild","Rash"],"moves":["Flamethrower","Wing Attack","Air Slash","Heat Wave"],"note":"XP e ₽ por hora em hunts viáveis de Kanto a Sinnoh, em faixas de 25 níveis.","targets":[{"types":["grass","poison"]},{"types":["grass","ice"]},{"types":["bug","poison"]}]},"pvp":{"tier":"B","score":65,"role":"mixed","priority":["spa","atk","hp","spd"],"natures":["Gentle","Lax","Mild"],"moves":["Flamethrower","Flare Blitz","Wing Attack","Heat Wave"],"note":"Duelo de referência: 73/100 (perfil misto). Gen 3: OU; set \"Mixed Attacker\" com 0/4 golpes por nível (faltam Fire Blast, Hidden Power Grass, Substitute / Dragon Claw, Focus Punch / Beat Up).","smogon":{"tier":"OU","covered":0,"slots":4}},"boss":{"tier":"A","score":60.7,"role":"mixed","priority":["spa","atk","spe"],"natures":["Mild","Rash","Lonely"],"moves":["Flare Blitz","Flamethrower","Wing Attack","Heat Wave"],"note":"Dano estimado por segundo contra um alvo só (boss): 153."},"general":{"tier":"A","score":67.6}},
      "9": {"id":9,"name":"Blastoise","stats":{"hp":79,"atk":83,"def":100,"spa":85,"spd":105,"spe":78},"pve":{"tier":"B","score":64.3,"role":"special","priority":["spa"],"natures":["Mild","Rash","Modest"],"moves":["Surf","Aqua Tail","Skull Bash","Waterfall"],"note":"XP e ₽ por hora em hunts viáveis de Kanto a Sinnoh, em faixas de 25 níveis.","targets":[{"types":["fighting"]},{"types":["normal"]},{"types":["normal","flying"]}]},"pvp":{"tier":"A","score":68.5,"role":"mixed","priority":["spa","atk","hp","def"],"natures":["Lax","Gentle","Naive"],"moves":["Bite","Surf","Rain Dance","Dive"],"note":"Duelo de referência: 73,6/100 (perfil misto). Gen 3: UU; set \"Standard\" com 2/4 golpes por nível (faltam Ice Beam, Rest).","smogon":{"tier":"UU","covered":2,"slots":4}},"boss":{"tier":"B","score":45.6,"role":"mixed","priority":["atk","spa","spe"],"natures":["Lonely","Naughty","Brave"],"moves":["Skull Bash","Surf","Waterfall","Rain Dance"],"note":"Dano estimado por segundo contra um alvo só (boss): 114,9, com golpe de reforço mantido ativo."},"general":{"tier":"B","score":59.5}},
      "12": {"id":12,"name":"Butterfree","stats":{"hp":60,"atk":45,"def":50,"spa":80,"spd":80,"spe":70},"pve":{"tier":"D","score":41.3,"role":"special","priority":["spa"],"natures":["Mild","Modest","Rash"],"moves":["Bug Buzz","Bug Bite","Silver Wind","Swift"],"fillers":["Swift"],"note":"XP e ₽ por hora em hunts viáveis de Kanto a Sinnoh, em faixas de 25 níveis.","alts":[{"name":"Psybeam","reason":"área"},{"name":"Gust","reason":"área"},{"name":"Tailwind","reason":"reforço"},{"name":"Harden","reason":"reforço"}],"targets":[{"types":["grass"]},{"types":["ground","psychic"]},{"types":["grass","dark"]}]},"pvp":{"tier":"D","score":27,"role":"special","priority":["spa","hp","def","spd"],"natures":["Relaxed","Sassy","Quiet"],"moves":["Bug Buzz","Psybeam","Confusion","Silver Wind"],"note":"Duelo de referência: 28,8/100 (perfil especial). Gen 3: ZU; set \"Double Powder\" com 2/4 golpes por nível (faltam Psychic, Hidden Power Fire).","smogon":{"tier":"ZU","covered":2,"slots":4}},"boss":{"tier":"D","score":29.3,"role":"mixed","priority":["spa","atk","spe"],"natures":["Mild","Rash","Quiet"],"moves":["Gust","Bug Bite","Bug Buzz","Tailwind"],"note":"Dano estimado por segundo contra um alvo só (boss): 73,7, com golpe de reforço mantido ativo."},"general":{"tier":"D","score":32.5}},
      "15": {"id":15,"name":"Beedrill","stats":{"hp":65,"atk":80,"def":40,"spa":45,"spd":80,"spe":75},"pve":{"tier":"D","score":40.7,"role":"physical","priority":["atk"],"natures":["Adamant","Lonely","Naughty"],"moves":["Bug Bite","Poison Jab","Twineedle","Assurance"],"fillers":["Assurance"],"note":"XP e ₽ por hora em hunts viáveis de Kanto a Sinnoh, em faixas de 25 níveis.","alts":[{"name":"Pin Missile","reason":"área"},{"name":"Agility","reason":"reforço"},{"name":"Harden","reason":"reforço"},{"name":"Swift","reason":"cobertura"}],"targets":[{"types":["grass"]},{"types":["rock","grass"]},{"types":["psychic"]}]},"pvp":{"tier":"D","score":38.9,"role":"physical","priority":["atk","spe"],"natures":["Adamant","Jolly","Naughty"],"moves":["Bug Bite","Poison Jab","Agility","Assurance"],"note":"Duelo de referência: 44,1/100 (perfil físico). Gen 3: ZU; set \"Choice Band\" com 1/4 golpes por nível (faltam Sludge Bomb, Hidden Power Bug / Hidden Power Rock, Brick Break).","smogon":{"tier":"ZU","covered":1,"slots":4}},"boss":{"tier":"C","score":38.5,"role":"physical","priority":["atk","spe"],"natures":["Adamant","Lonely","Naughty"],"moves":["Bug Bite","Poison Jab","Twineedle","Agility"],"note":"Dano estimado por segundo contra um alvo só (boss): 96,9, com golpe de reforço mantido ativo."},"general":{"tier":"D","score":39.4}},
      "18": {"id":18,"name":"Pidgeot","stats":{"hp":83,"atk":80,"def":75,"spa":70,"spd":70,"spe":91},"pve":{"tier":"B","score":58.9,"role":"mixed","priority":["spa","atk","spe"],"natures":["Lonely","Naughty","Mild"],"moves":["Gust","Wing Attack","Air Slash","Fly"],"note":"XP e ₽ por hora em hunts viáveis de Kanto a Sinnoh, em faixas de 25 níveis.","targets":[{"types":["fighting"]},{"types":["poison","fighting"]},{"types":["bug","flying"]}]},"pvp":{"tier":"C","score":47.6,"role":"mixed","priority":["spa","atk","spd"],"natures":["Sassy","Quiet","Gentle"],"moves":["Wing Attack","Swift","Roost","FeatherDance"],"note":"Duelo de referência: 52,7/100 (perfil misto). Gen 3: NU; set \"All-out Attacker\" com 1/4 golpes por nível (faltam Double-Edge, Aerial Ace / Hidden Power Flying, Hidden Power Ground / Return / Toxic / Facade).","smogon":{"tier":"NU","covered":1,"slots":4}},"boss":{"tier":"C","score":35,"role":"mixed","priority":["atk","spa","spe"],"natures":["Hasty","Naive","Lonely"],"moves":["Quick Attack","Wing Attack","Swift","Agility"],"note":"Dano estimado por segundo contra um alvo só (boss): 88,1, com golpe de reforço mantido ativo."},"general":{"tier":"C","score":47.2}},
      "20": {"id":20,"name":"Raticate","stats":{"hp":55,"atk":81,"def":60,"spa":50,"spd":70,"spe":97},"pve":{"tier":"D","score":41.2,"role":"physical","priority":["atk","spe"],"natures":["Adamant","Lonely","Naughty"],"moves":["Crunch","Bite","Hyper Fang","Strength"],"fillers":["Bite"],"note":"XP e ₽ por hora em hunts viáveis de Kanto a Sinnoh, em faixas de 25 níveis.","alts":[{"name":"Mud-Slap","reason":"cobertura"},{"name":"Rock Smash","reason":"cobertura"},{"name":"Sucker Punch","reason":"dano"},{"name":"Assurance","reason":"dano"}],"targets":[{"types":["bug"]},{"types":["water"]},{"types":["psychic"]}]},"pvp":{"tier":"C","score":46.1,"role":"physical","priority":["atk","hp"],"natures":["Adamant","Brave","Naughty"],"moves":["Double-Edge","Hyper Fang","Super Fang","Bite"],"note":"Duelo de referência: 48,4/100 (perfil físico). Gen 3: NU; set \"Choice Band\" com 2/4 golpes por nível (faltam Shadow Ball, Hidden Power Ground).","smogon":{"tier":"NU","covered":2,"slots":4}},"boss":{"tier":"A","score":55.1,"role":"physical","priority":["atk","spe"],"natures":["Adamant","Lonely","Naughty"],"moves":["Double-Edge","Hyper Fang","Strength","Sucker Punch"],"fillers":["Sucker Punch"],"note":"Dano estimado por segundo contra um alvo só (boss): 138,7.","alts":[{"name":"Crunch","reason":"cobertura"},{"name":"Assurance","reason":"cobertura"},{"name":"Swift","reason":"dano"},{"name":"Quick Attack","reason":"dano"}]},"general":{"tier":"C","score":47.5}},
      "22": {"id":22,"name":"Fearow","stats":{"hp":65,"atk":90,"def":65,"spa":61,"spd":61,"spe":100},"pve":{"tier":"B","score":66,"role":"physical","priority":["atk"],"natures":["Adamant","Lonely","Naughty"],"moves":["Aerial Ace","Pluck","Fly","Assurance"],"fillers":["Assurance"],"note":"XP e ₽ por hora em hunts viáveis de Kanto a Sinnoh, em faixas de 25 níveis.","alts":[{"name":"Roost","reason":"cura"},{"name":"Swift","reason":"cobertura"},{"name":"Agility","reason":"reforço"},{"name":"Fury Attack","reason":"cobertura"}],"targets":[{"types":["fighting"]},{"types":["normal"]},{"types":["grass","poison"]}]},"pvp":{"tier":"C","score":54.7,"role":"physical","priority":["atk","spe","hp","def"],"natures":["Adamant","Jolly","Hasty"],"moves":["Drill Peck","Agility","Roost","Aerial Ace"],"note":"Duelo de referência: 59,5/100 (perfil físico). Gen 3: RUBL; set \"Choice Band\" com 1/4 golpes por nível (faltam Quick Attack, Return, Hidden Power Ground).","smogon":{"tier":"RUBL","covered":1,"slots":4}},"boss":{"tier":"A","score":56.7,"role":"physical","priority":["atk","spe"],"natures":["Adamant","Lonely","Naughty"],"moves":["Drill Peck","Aerial Ace","Pluck","Agility"],"note":"Dano estimado por segundo contra um alvo só (boss): 142,8, com golpe de reforço mantido ativo."},"general":{"tier":"B","score":59.1}},
      "24": {"id":24,"name":"Arbok","stats":{"hp":60,"atk":85,"def":69,"spa":65,"spd":79,"spe":80},"pve":{"tier":"D","score":42.4,"role":"physical","priority":["atk"],"natures":["Adamant","Lonely","Naughty"],"moves":["Gunk Shot","Crunch","Fire Fang","Thunder Fang"],"note":"XP e ₽ por hora em hunts viáveis de Kanto a Sinnoh, em faixas de 25 níveis.","targets":[{"types":["bug","flying"]},{"types":["water"]},{"types":["psychic"]}]},"pvp":{"tier":"C","score":54,"role":"physical","priority":["atk","hp","def","spd"],"natures":["Impish","Relaxed","Careful"],"moves":["Crunch","Strength","Glare","Screech"],"note":"Duelo de referência: 59,2/100 (perfil físico). Gen 3: PU; set \"Offensive\" com 2/4 golpes por nível (faltam Sludge Bomb, Earthquake).","smogon":{"tier":"PU","covered":2,"slots":4}},"boss":{"tier":"D","score":32.9,"role":"physical","priority":["atk","spe"],"natures":["Adamant","Lonely","Naughty"],"moves":["Bite","Crunch","Strength","Gunk Shot"],"note":"Dano estimado por segundo contra um alvo só (boss): 82,9."},"general":{"tier":"C","score":43.1}},
      "26": {"id":26,"name":"Raichu","stats":{"hp":60,"atk":90,"def":55,"spa":90,"spd":80,"spe":100},"pve":{"tier":"A","score":77.1,"role":"special","priority":["spa","spe"],"natures":["Mild","Modest","Rash"],"moves":["Thunderbolt","ThunderShock","Discharge","Thunder"],"note":"XP e ₽ por hora em hunts viáveis de Kanto a Sinnoh, em faixas de 25 níveis.","targets":[{"types":["water","flying"]},{"types":["normal","flying"]},{"types":["water"]}]},"pvp":{"tier":"A","score":66.7,"role":"special","priority":["spa","hp","def","spd"],"natures":["Sassy","Relaxed","Quiet"],"moves":["Thunderbolt","Nasty Plot","Thunder","Thunder Wave"],"note":"Duelo de referência: 72,9/100 (perfil especial). Gen 3: RU; set \"Wish\" com 2/4 golpes por nível (faltam Hidden Power Grass / Hidden Power Ice, Wish).","smogon":{"tier":"RU","covered":2,"slots":4}},"boss":{"tier":"S","score":72.2,"role":"special","priority":["spa","spe"],"natures":["Mild","Modest","Rash"],"moves":["Thunderbolt","Nasty Plot","Thunder","ThunderShock"],"note":"Dano estimado por segundo contra um alvo só (boss): 181,8, com golpe de reforço mantido ativo."},"general":{"tier":"S","score":72}},
      "28": {"id":28,"name":"Sandslash","stats":{"hp":75,"atk":100,"def":110,"spa":45,"spd":55,"spe":65},"pve":{"tier":"D","score":35.5,"role":"physical","priority":["atk","spe"],"natures":["Brave","Adamant","Lonely"],"moves":["Rollout","Slash","Strength","Crush Claw"],"note":"XP e ₽ por hora em hunts viáveis de Kanto a Sinnoh, em faixas de 25 níveis.","targets":[{"types":["electric"]},{"types":["bug","flying"]},{"types":["water"]}]},"pvp":{"tier":"D","score":40.9,"role":"physical","priority":["atk","hp","def","spd"],"natures":["Impish","Lax","Careful"],"moves":["Slash","Metal Claw","Sand-Attack","Defense Curl"],"note":"Duelo de referência: 40,3/100 (perfil físico). Gen 3: UU; set \"Swords Dance\" com 2/4 golpes por nível (faltam Earthquake, Swords Dance).","smogon":{"tier":"UU","covered":2,"slots":4}},"boss":{"tier":"C","score":33.8,"role":"physical","priority":["atk","spe"],"natures":["Adamant","Lonely","Naughty"],"moves":["Slash","Metal Claw","Fury Swipes","Strength"],"fillers":["Fury Swipes"],"note":"Dano estimado por segundo contra um alvo só (boss): 85,2.","alts":[{"name":"Defense Curl","reason":"reforço"},{"name":"Rollout","reason":"cobertura"},{"name":"Sand Tomb","reason":"cobertura"},{"name":"Sand-Attack","reason":"utilidade"}]},"general":{"tier":"D","score":36.7}},
      "31": {"id":31,"name":"Nidoqueen","stats":{"hp":90,"atk":82,"def":87,"spa":75,"spd":85,"spe":76},"pve":{"tier":"C","score":57,"role":"mixed","priority":["spa","atk"],"natures":["Mild","Rash","Quiet"],"moves":["Surf","Earth Power","Double Kick","Crunch"],"fillers":["Crunch"],"note":"XP e ₽ por hora em hunts viáveis de Kanto a Sinnoh, em faixas de 25 níveis.","alts":[{"name":"Body Slam","reason":"cobertura"},{"name":"Strength","reason":"cobertura"},{"name":"Flatter","reason":"utilidade"}],"targets":[{"types":["electric"]},{"types":["steel","rock"]},{"types":["water"]}]},"pvp":{"tier":"B","score":56.7,"role":"physical","priority":["atk","hp","spd","def"],"natures":["Careful","Adamant","Impish"],"moves":["Double Kick","Body Slam","Bite","Tail Whip"],"note":"Duelo de referência: 61,6/100 (perfil físico). Gen 3: UU; set \"Choice Band\" com 1/4 golpes por nível (faltam Earthquake, Shadow Ball, Sludge Bomb).","smogon":{"tier":"UU","covered":1,"slots":4}},"boss":{"tier":"D","score":32.9,"role":"mixed","priority":["atk","spa","spe"],"natures":["Lonely","Naughty","Hasty"],"moves":["Body Slam","Crunch","Poison Fang","Earth Power"],"note":"Dano estimado por segundo contra um alvo só (boss): 82,9."},"general":{"tier":"C","score":48.9}},
      "34": {"id":34,"name":"Nidoking","stats":{"hp":81,"atk":92,"def":77,"spa":85,"spd":75,"spe":85},"pve":{"tier":"B","score":64.9,"role":"special","priority":["spa"],"natures":["Mild","Rash","Quiet"],"moves":["Poison Jab","Surf","Earth Power","Confusion"],"note":"XP e ₽ por hora em hunts viáveis de Kanto a Sinnoh, em faixas de 25 níveis.","targets":[{"types":["fighting"]},{"types":["electric"]},{"types":["rock"]}]},"pvp":{"tier":"C","score":51.2,"role":"mixed","priority":["atk","spa","hp","def"],"natures":["Relaxed","Lax","Sassy"],"moves":["Double Kick","Poison Jab","Flatter","Surf"],"note":"Duelo de referência: 57,2/100 (perfil misto). Gen 3: UU; set \"Standard\" com 0/4 golpes por nível (faltam Earthquake, Megahorn, Shadow Ball, Ice Beam).","smogon":{"tier":"UU","covered":0,"slots":4}},"boss":{"tier":"C","score":43,"role":"physical","priority":["atk"],"natures":["Lonely","Naughty","Brave"],"moves":["Thrash","Horn Attack","Poison Jab","Earth Power"],"fillers":["Horn Attack","Earth Power"],"note":"Dano estimado por segundo contra um alvo só (boss): 108,2.","alts":[{"name":"Surf","reason":"cobertura"},{"name":"Flatter","reason":"utilidade"}]},"general":{"tier":"C","score":53}},
      "36": {"id":36,"name":"Clefable","stats":{"hp":95,"atk":70,"def":73,"spa":85,"spd":90,"spe":60},"pve":{"tier":"D","score":38,"role":"special","priority":["spa","atk"],"natures":["Hasty","Naive","Timid"],"moves":["Strength","Moonblast","Moonlight","Minimize"],"fillers":["Moonlight","Minimize"],"note":"XP e ₽ por hora em hunts viáveis de Kanto a Sinnoh, em faixas de 25 níveis.","alts":[{"name":"Defense Curl","reason":"reforço"},{"name":"Cosmic Power","reason":"reforço"},{"name":"Light Screen","reason":"utilidade"},{"name":"Sing","reason":"utilidade"}],"targets":[{"types":["fighting"]},{"types":["dragon","ground"]},{"types":["bug"]}]},"pvp":{"tier":"A","score":69.8,"role":"special","priority":["spa","spe","def","hp"],"natures":["Mild","Timid","Bold"],"moves":["Moonblast","Moonlight","Magical Leaf","Charm"],"note":"Duelo de referência: 77,3/100 (perfil especial). Gen 3: RU; set \"Cosmic Power Staller\" com 2/4 golpes por nível (faltam Rest, Seismic Toss).","smogon":{"tier":"RU","covered":2,"slots":4}},"boss":{"tier":"C","score":36.9,"role":"mixed","priority":["spa","atk"],"natures":["Lonely","Naughty","Quiet"],"moves":["Moonblast","Strength","Meteor Mash","Moonlight"],"fillers":["Moonlight"],"note":"Dano estimado por segundo contra um alvo só (boss): 93.","alts":[{"name":"Minimize","reason":"reforço"},{"name":"Defense Curl","reason":"reforço"},{"name":"Light Screen","reason":"utilidade"},{"name":"Sing","reason":"utilidade"}]},"general":{"tier":"C","score":48.2}},
      "38": {"id":38,"name":"Ninetales","stats":{"hp":73,"atk":76,"def":75,"spa":81,"spd":100,"spe":100},"pve":{"tier":"C","score":55.1,"role":"special","priority":["spa"],"natures":["Mild","Modest","Rash"],"moves":["Flamethrower","Ember","Quick Attack","Payback"],"note":"XP e ₽ por hora em hunts viáveis de Kanto a Sinnoh, em faixas de 25 níveis.","targets":[{"types":["grass","ice"]},{"types":["bug","grass"]},{"types":["bug","flying"]}]},"pvp":{"tier":"A","score":66.5,"role":"special","priority":["spa","hp","def","spd"],"natures":["Relaxed","Sassy","Bold"],"moves":["Extrasensory","Flamethrower","Nasty Plot","Ember"],"note":"Duelo de referência: 72,4/100 (perfil especial). Gen 3: RU; set \"Grudge\" com 2/4 golpes por nível (faltam Fire Blast, Hidden Power Grass / Substitute).","smogon":{"tier":"RU","covered":2,"slots":4}},"boss":{"tier":"A","score":67.1,"role":"special","priority":["spa","spe"],"natures":["Mild","Modest","Rash"],"moves":["Extrasensory","Ember","Flamethrower","Nasty Plot"],"note":"Dano estimado por segundo contra um alvo só (boss): 169,1, com golpe de reforço mantido ativo."},"general":{"tier":"A","score":62.9}},
      "40": {"id":40,"name":"Wigglytuff","stats":{"hp":140,"atk":70,"def":45,"spa":75,"spd":50,"spe":45},"pve":{"tier":"D","score":43.6,"role":"mixed","priority":["spa","atk","spe"],"natures":["Quiet","Mild","Rash"],"moves":["Hyper Voice","Play Rough","Body Slam","Strength"],"note":"XP e ₽ por hora em hunts viáveis de Kanto a Sinnoh, em faixas de 25 níveis.","targets":[{"types":["fighting"]},{"types":["normal"]},{"types":["bug","flying"]}]},"pvp":{"tier":"C","score":47.5,"role":"physical","priority":["atk","hp","def","spe"],"natures":["Relaxed","Impish","Jolly"],"moves":["Body Slam","Strength","Play Rough","Charm"],"note":"Duelo de referência: 54,1/100 (perfil físico). Gen 3: PU; set \"Offensive Sub\" com 1/4 golpes por nível (faltam Shadow Ball, Substitute, Seismic Toss / Focus Punch / Fire Blast).","smogon":{"tier":"PU","covered":1,"slots":4}},"boss":{"tier":"C","score":39.7,"role":"physical","priority":["atk","spe"],"natures":["Lonely","Naughty","Brave"],"moves":["Double-Edge","Body Slam","Hyper Voice","Rest"],"fillers":["Rest"],"note":"Dano estimado por segundo contra um alvo só (boss): 100,1.","alts":[{"name":"Defense Curl","reason":"reforço"},{"name":"Sing","reason":"utilidade"},{"name":"Sweet Kiss","reason":"utilidade"}]},"general":{"tier":"C","score":43.6}},
      "45": {"id":45,"name":"Vileplume","stats":{"hp":75,"atk":80,"def":85,"spa":100,"spd":90,"spe":50},"pve":{"tier":"A","score":71.8,"role":"mixed","priority":["spa","atk"],"natures":["Lonely","Naughty","Mild"],"moves":["Petal Dance","Energy Ball","Moonblast","Mega Drain"],"fillers":["Energy Ball","Moonblast","Mega Drain"],"note":"XP e ₽ por hora em hunts viáveis de Kanto a Sinnoh, em faixas de 25 níveis.","alts":[{"name":"Razor Leaf","reason":"área"},{"name":"Acid","reason":"área"},{"name":"Moonlight","reason":"cura"},{"name":"Natural Gift","reason":"cobertura"}],"targets":[{"types":["rock","ground"]},{"types":["fighting"]},{"types":["rock"]}]},"pvp":{"tier":"A","score":75,"role":"special","priority":["spa","hp","def","spd"],"natures":["Bold","Calm","Modest"],"moves":["Petal Dance","Moonlight","Stun Spore","Absorb"],"note":"Duelo de referência: 80/100 (perfil especial). Gen 3: UU; set \"Cleric\" com 3/4 golpes por nível (faltam Sludge Bomb / Hidden Power Grass).","smogon":{"tier":"UU","covered":3,"slots":4}},"boss":{"tier":"B","score":51.4,"role":"special","priority":["spa"],"natures":["Mild","Modest","Rash"],"moves":["Petal Dance","Moonblast","Energy Ball","Natural Gift"],"fillers":["Moonblast","Energy Ball","Natural Gift"],"note":"Dano estimado por segundo contra um alvo só (boss): 129,5.","alts":[{"name":"Moonlight","reason":"cura"},{"name":"Acid","reason":"cobertura"},{"name":"Stun Spore","reason":"utilidade"},{"name":"Sleep Powder","reason":"utilidade"}]},"general":{"tier":"A","score":66.1}},
      "47": {"id":47,"name":"Parasect","stats":{"hp":60,"atk":95,"def":80,"spa":60,"spd":80,"spe":30},"pve":{"tier":"C","score":45.9,"role":"physical","priority":["atk"],"natures":["Adamant","Lonely","Naughty"],"moves":["X-Scissor","Giga Drain","Energy Ball","Growth"],"fillers":["Growth"],"note":"XP e ₽ por hora em hunts viáveis de Kanto a Sinnoh, em faixas de 25 níveis.","alts":[{"name":"Stun Spore","reason":"utilidade"},{"name":"Spore","reason":"utilidade"}],"targets":[{"types":["water"]},{"types":["normal"]},{"types":["ground","psychic"]}]},"pvp":{"tier":"D","score":29.3,"role":"mixed","priority":["atk","spa","hp","def"],"natures":["Lax","Gentle","Mild"],"moves":["Stun Spore","X-Scissor","Energy Ball","Giga Drain"],"note":"Duelo de referência: 31/100 (perfil misto). Gen 3: ZU; set \"Special Attacker\" com 3/4 golpes por nível (faltam Hidden Power Ice / Hidden Power Fire).","smogon":{"tier":"ZU","covered":3,"slots":4}},"boss":{"tier":"C","score":36.6,"role":"mixed","priority":["spa","atk","spe"],"natures":["Mild","Rash","Lonely"],"moves":["Growth","X-Scissor","Energy Ball","Giga Drain"],"note":"Dano estimado por segundo contra um alvo só (boss): 92,2, com golpe de reforço mantido ativo."},"general":{"tier":"D","score":37.3}},
      "49": {"id":49,"name":"Venomoth","stats":{"hp":70,"atk":65,"def":60,"spa":90,"spd":75,"spe":90},"pve":{"tier":"B","score":58.5,"role":"special","priority":["spa"],"natures":["Mild","Modest","Rash"],"moves":["Gust","Bug Buzz","Psychic","Silver Wind"],"note":"XP e ₽ por hora em hunts viáveis de Kanto a Sinnoh, em faixas de 25 níveis.","targets":[{"types":["fighting"]},{"types":["poison","fighting"]},{"types":["bug"]}]},"pvp":{"tier":"C","score":48.6,"role":"special","priority":["spa","hp","def","spd"],"natures":["Bold","Modest","Calm"],"moves":["Bug Buzz","Psybeam","Stun Spore","Silver Wind"],"note":"Duelo de referência: 52/100 (perfil especial). Gen 3: NU; set \"Lead Support\" com 2/4 golpes por nível (faltam Baton Pass, Substitute).","smogon":{"tier":"NU","covered":2,"slots":4}},"boss":{"tier":"D","score":31.8,"role":"special","priority":["spa","spe"],"natures":["Mild","Rash","Modest"],"moves":["Bug Buzz","Psybeam","Poison Fang","Swift"],"note":"Dano estimado por segundo contra um alvo só (boss): 80,1."},"general":{"tier":"C","score":46.3}},
      "51": {"id":51,"name":"Dugtrio","stats":{"hp":35,"atk":80,"def":50,"spa":50,"spd":70,"spe":120},"pve":{"tier":"A","score":72,"role":"mixed","priority":["atk","spa"],"natures":["Brave","Lonely","Naughty"],"moves":["Earthquake","Dig","Earth Power","Mud Bomb"],"fillers":["Mud Bomb"],"note":"XP e ₽ por hora em hunts viáveis de Kanto a Sinnoh, em faixas de 25 níveis.","alts":[{"name":"Tri Attack","reason":"área"},{"name":"Night Slash","reason":"área"},{"name":"Sucker Punch","reason":"cobertura"},{"name":"Slash","reason":"cobertura"}],"targets":[{"types":["poison","fighting"]},{"types":["normal"]},{"types":["rock","steel"]}]},"pvp":{"tier":"D","score":33.2,"role":"physical","priority":["atk","hp","def"],"natures":["Impish","Adamant","Lonely"],"moves":["Earthquake","Slash","Sand-Attack","Dig"],"note":"Duelo de referência: 31,6/100 (perfil físico). Gen 3: UU (sem Arena Trap no jogo); set \"Choice Band\" com 1/4 golpes por nível (faltam Hidden Power Bug, Aerial Ace, Rock Slide / Beat Up / Sunny Day).","smogon":{"tier":"UU","covered":1,"slots":4}},"boss":{"tier":"C","score":36.1,"role":"physical","priority":["atk"],"natures":["Adamant","Lonely","Naughty"],"moves":["Slash","Earthquake","Dig","Night Slash"],"note":"Dano estimado por segundo contra um alvo só (boss): 91."},"general":{"tier":"C","score":47.1}},
      "53": {"id":53,"name":"Persian","stats":{"hp":65,"atk":70,"def":60,"spa":65,"spd":65,"spe":115},"pve":{"tier":"D","score":35.7,"role":"physical","priority":["atk","spa"],"natures":["Mild","Rash","Lonely"],"moves":["Bite","Slash","Power Gem","Night Slash"],"note":"XP e ₽ por hora em hunts viáveis de Kanto a Sinnoh, em faixas de 25 níveis.","targets":[{"types":["ground","psychic"]},{"types":["psychic"]},{"types":["bug","ghost"]}]},"pvp":{"tier":"D","score":39.5,"role":"physical","priority":["atk","hp","spd"],"natures":["Adamant","Careful","Impish"],"moves":["Slash","Growl","Screech","Assurance"],"note":"Duelo de referência: 41,9/100 (perfil físico). Gen 3: RU; set \"Choice Band\" com 1/4 golpes por nível (faltam Return / Double-Edge, Hidden Power Ground / Hidden Power Fighting, Shadow Ball).","smogon":{"tier":"RU","covered":1,"slots":4}},"boss":{"tier":"C","score":40.4,"role":"mixed","priority":["atk","spa","spe"],"natures":["Lonely","Naughty","Mild"],"moves":["Slash","Fury Swipes","Swift","Nasty Plot"],"note":"Dano estimado por segundo contra um alvo só (boss): 101,7, com golpe de reforço mantido ativo."},"general":{"tier":"D","score":38.5}},
      "55": {"id":55,"name":"Golduck","stats":{"hp":80,"atk":82,"def":78,"spa":95,"spd":80,"spe":85},"pve":{"tier":"B","score":58.9,"role":"special","priority":["spa","spe"],"natures":["Mild","Quiet","Rash"],"moves":["Surf","Water Gun","Hydro Pump","Dive"],"note":"XP e ₽ por hora em hunts viáveis de Kanto a Sinnoh, em faixas de 25 níveis.","targets":[{"types":["fighting"]},{"types":["fire"]},{"types":["normal","flying"]}]},"pvp":{"tier":"B","score":58.4,"role":"mixed","priority":["spa","atk","hp","def"],"natures":["Relaxed","Lax","Sassy"],"moves":["Surf","Waterfall","Zen Headbutt","Confusion"],"note":"Duelo de referência: 61/100 (perfil misto). Gen 3: UU; set \"Calm Mind\" com 2/4 golpes por nível (faltam Calm Mind, Psychic).","smogon":{"tier":"UU","covered":2,"slots":4}},"boss":{"tier":"C","score":43.3,"role":"mixed","priority":["spa","atk"],"natures":["Mild","Rash","Lonely"],"moves":["Surf","Waterfall","Zen Headbutt","Hydro Pump"],"note":"Dano estimado por segundo contra um alvo só (boss): 109,1."},"general":{"tier":"C","score":53.5}},
      "57": {"id":57,"name":"Primeape","stats":{"hp":65,"atk":105,"def":60,"spa":60,"spd":70,"spe":95},"pve":{"tier":"C","score":52,"role":"physical","priority":["atk"],"natures":["Adamant","Lonely","Naughty"],"moves":["Cross Chop","Thrash","Assurance","Low Kick"],"fillers":["Cross Chop","Assurance","Low Kick"],"note":"XP e ₽ por hora em hunts viáveis de Kanto a Sinnoh, em faixas de 25 níveis.","alts":[{"name":"Karate Chop","reason":"cobertura"},{"name":"Fling","reason":"cobertura"},{"name":"Swift","reason":"dano"},{"name":"Fury Swipes","reason":"dano"}],"targets":[{"types":["normal"]},{"types":["bug"]},{"types":["water"]}]},"pvp":{"tier":"A","score":70.1,"role":"physical","priority":["atk","hp","spd"],"natures":["Careful","Sassy","Gentle"],"moves":["Thrash","Karate Chop","Assurance","Screech"],"note":"Duelo de referência: 79,6/100 (perfil físico). Gen 3: RU; set \"Choice Band\" com 1/4 golpes por nível (faltam Focus Punch / Earthquake, Rock Slide, Hidden Power Ghost / Hidden Power Flying).","smogon":{"tier":"RU","covered":1,"slots":4}},"boss":{"tier":"B","score":50.4,"role":"physical","priority":["atk"],"natures":["Adamant","Lonely","Naughty"],"moves":["Thrash","Low Kick","Close Combat","Cross Chop"],"note":"Dano estimado por segundo contra um alvo só (boss): 127."},"general":{"tier":"B","score":57.5}},
      "59": {"id":59,"name":"Arcanine","stats":{"hp":90,"atk":110,"def":80,"spa":100,"spd":80,"spe":95},"pve":{"tier":"A","score":71,"role":"special","priority":["spa","atk","spe"],"natures":["Mild","Modest","Rash"],"moves":["Flamethrower","Flame Wheel","Heat Wave","Fire Fang"],"note":"XP e ₽ por hora em hunts viáveis de Kanto a Sinnoh, em faixas de 25 níveis.","targets":[{"types":["grass","ice"]},{"types":["bug","poison"]},{"types":["bug","grass"]}]},"pvp":{"tier":"A","score":68.5,"role":"mixed","priority":["spa","atk","hp","spd"],"natures":["Gentle","Lax","Sassy"],"moves":["Bite","Flamethrower","Crunch","Heat Wave"],"note":"Duelo de referência: 72,9/100 (perfil misto). Gen 3: UU; set \"Mixed Attacker\" com 2/4 golpes por nível (faltam Fire Blast, Hidden Power Ground).","smogon":{"tier":"UU","covered":2,"slots":4}},"boss":{"tier":"A","score":67.1,"role":"mixed","priority":["atk","spa","spe"],"natures":["Lonely","Naughty","Hasty"],"moves":["Flame Wheel","Flare Blitz","Flamethrower","Heat Wave"],"note":"Dano estimado por segundo contra um alvo só (boss): 169."},"general":{"tier":"A","score":68.9}},
      "62": {"id":62,"name":"Poliwrath","stats":{"hp":90,"atk":85,"def":95,"spa":70,"spd":90,"spe":70},"pve":{"tier":"C","score":53.2,"role":"special","priority":["spa"],"natures":["Mild","Modest","Quiet"],"moves":["Surf","BubbleBeam","Wake-Up Slap","Dive"],"note":"XP e ₽ por hora em hunts viáveis de Kanto a Sinnoh, em faixas de 25 níveis.","targets":[{"types":["fighting"]},{"types":["fire"]},{"types":["rock","steel"]}]},"pvp":{"tier":"B","score":58.5,"role":"mixed","priority":["atk","spa","hp","def"],"natures":["Relaxed","Sassy","Brave"],"moves":["Body Slam","Surf","Wake-Up Slap","Hypnosis"],"note":"Duelo de referência: 65,4/100 (perfil misto). Gen 3: RU; set \"Belly Drum\" com 1/4 golpes por nível (faltam Substitute, Brick Break, Hidden Power Ghost / Hidden Power Rock / Return).","smogon":{"tier":"RU","covered":1,"slots":4}},"boss":{"tier":"C","score":43.9,"role":"mixed","priority":["spa","atk"],"natures":["Mild","Quiet","Rash"],"moves":["BubbleBeam","Surf","Waterfall","Rain Dance"],"note":"Dano estimado por segundo contra um alvo só (boss): 110,6, com golpe de reforço mantido ativo."},"general":{"tier":"C","score":51.9}},
      "65": {"id":65,"name":"Alakazam","stats":{"hp":55,"atk":50,"def":45,"spa":135,"spd":85,"spe":120},"pve":{"tier":"S","score":80.6,"role":"special","priority":["spa"],"natures":["Mild","Rash","Modest"],"moves":["Psychic","Psybeam","Confusion","Psycho Cut"],"fillers":["Psybeam","Confusion","Psycho Cut"],"note":"XP e ₽ por hora em hunts viáveis de Kanto a Sinnoh, em faixas de 25 níveis.","alts":[{"name":"Recover","reason":"cura"},{"name":"Calm Mind","reason":"reforço"},{"name":"Reflect","reason":"utilidade"},{"name":"Kinesis","reason":"utilidade"}],"targets":[{"types":["poison","fighting"]},{"types":["grass","poison"]},{"types":["ice"]}]},"pvp":{"tier":"B","score":57.3,"role":"special","priority":["spa","hp","def"],"natures":["Bold","Lax","Relaxed"],"moves":["Psybeam","Psychic","Confusion","Calm Mind"],"note":"Duelo de referência: 54,6/100 (perfil especial). Gen 3: UUBL; set \"Calm Mind Sweeper\" com 3/4 golpes por nível (faltam Fire Punch).","smogon":{"tier":"UUBL","covered":3,"slots":4}},"boss":{"tier":"A","score":64.5,"role":"special","priority":["spa"],"natures":["Mild","Modest","Rash"],"moves":["Psybeam","Psychic","Confusion","Calm Mind"],"note":"Dano estimado por segundo contra um alvo só (boss): 162,6, com golpe de reforço mantido ativo."},"general":{"tier":"A","score":67.5}},
      "68": {"id":68,"name":"Machamp","stats":{"hp":90,"atk":130,"def":80,"spa":65,"spd":85,"spe":55},"pve":{"tier":"C","score":53.9,"role":"physical","priority":["atk"],"natures":["Adamant","Lonely","Naughty"],"moves":["Low Kick","Wake-Up Slap","Karate Chop","Cross Chop"],"note":"XP e ₽ por hora em hunts viáveis de Kanto a Sinnoh, em faixas de 25 níveis.","targets":[{"types":["rock","steel"]},{"types":["normal"]},{"types":["ice"]}]},"pvp":{"tier":"B","score":58.3,"role":"physical","priority":["atk","hp","def"],"natures":["Adamant","Lonely","Naughty"],"moves":["Strength","Low Kick","Cross Chop","Leer"],"note":"Duelo de referência: 63/100 (perfil físico). Gen 3: UUBL; set \"Bulk Up\" com 1/4 golpes por nível (faltam Bulk Up, Rock Slide, Hidden Power Ghost / Hidden Power Bug).","smogon":{"tier":"UUBL","covered":1,"slots":4}},"boss":{"tier":"B","score":49.2,"role":"physical","priority":["atk","spe"],"natures":["Adamant","Lonely","Naughty"],"moves":["Submission","Low Kick","Vital Throw","Cross Chop"],"note":"Dano estimado por segundo contra um alvo só (boss): 123,9."},"general":{"tier":"C","score":53.8}},
      "71": {"id":71,"name":"Victreebel","stats":{"hp":80,"atk":105,"def":65,"spa":100,"spd":60,"spe":70},"pve":{"tier":"B","score":59.5,"role":"mixed","priority":["atk","spa"],"natures":["Mild","Rash","Lonely"],"moves":["Razor Leaf","Leaf Blade","Leaf Storm","Vine Whip"],"note":"XP e ₽ por hora em hunts viáveis de Kanto a Sinnoh, em faixas de 25 níveis.","targets":[{"types":["water"]},{"types":["water","ground"]},{"types":["ground"]}]},"pvp":{"tier":"B","score":57.6,"role":"mixed","priority":["spa","atk","hp","spd"],"natures":["Sassy","Relaxed","Gentle"],"moves":["Leaf Storm","Power Whip","Growth","Acid"],"note":"Duelo de referência: 64,1/100 (perfil misto). Gen 3: RU; set \"Swords Dance\" com 1/4 golpes por nível (faltam Swords Dance, Sludge Bomb, Hidden Power Ground).","smogon":{"tier":"RU","covered":1,"slots":4}},"boss":{"tier":"S","score":77.5,"role":"mixed","priority":["atk","spa"],"natures":["Lonely","Naughty","Brave"],"moves":["Leaf Blade","Growth","Energy Ball","Power Whip"],"note":"Dano estimado por segundo contra um alvo só (boss): 195,3, com golpe de reforço mantido ativo."},"general":{"tier":"A","score":64.9}},
      "73": {"id":73,"name":"Tentacruel","stats":{"hp":80,"atk":70,"def":65,"spa":80,"spd":120,"spe":100},"pve":{"tier":"B","score":58.2,"role":"special","priority":["spa"],"natures":["Mild","Rash","Modest"],"moves":["Surf","Waterfall","BubbleBeam","Poison Jab"],"note":"XP e ₽ por hora em hunts viáveis de Kanto a Sinnoh, em faixas de 25 níveis.","targets":[{"types":["fighting"]},{"types":["fire"]},{"types":["bug","flying"]}]},"pvp":{"tier":"A","score":67.2,"role":"mixed","priority":["atk","spa","hp","def"],"natures":["Relaxed","Sassy","Lax"],"moves":["Poison Jab","Surf","Screech","Barrier"],"note":"Duelo de referência: 71,6/100 (perfil misto). Gen 3: UU; set \"Mirror Coat\" com 2/4 golpes por nível (faltam Giga Drain / Toxic, Mirror Coat).","smogon":{"tier":"UU","covered":2,"slots":4}},"boss":{"tier":"B","score":46.2,"role":"mixed","priority":["spa","atk","spe"],"natures":["Mild","Rash","Lonely"],"moves":["Poison Jab","Surf","BubbleBeam","Waterfall"],"note":"Dano estimado por segundo contra um alvo só (boss): 116,5."},"general":{"tier":"B","score":57.2}},
      "76": {"id":76,"name":"Golem","stats":{"hp":80,"atk":110,"def":130,"spa":55,"spd":65,"spe":45},"pve":{"tier":"S","score":81.1,"role":"physical","priority":["atk"],"natures":["Adamant","Brave","Lonely"],"moves":["Earthquake","Stone Edge","Rock Blast","Defense Curl"],"fillers":["Defense Curl"],"note":"XP e ₽ por hora em hunts viáveis de Kanto a Sinnoh, em faixas de 25 níveis.","alts":[{"name":"Rock Polish","reason":"reforço"},{"name":"Strength","reason":"cobertura"},{"name":"Rock Throw","reason":"dano"}],"targets":[{"types":["normal"]},{"types":["electric"]},{"types":["poison","fighting"]}]},"pvp":{"tier":"C","score":55.1,"role":"physical","priority":["atk","hp","def","spd"],"natures":["Impish","Adamant","Careful"],"moves":["Rock Polish","Rock Blast","Earthquake","Stone Edge"],"note":"Duelo de referência: 55,2/100 (perfil físico). Gen 3: UU; set \"Choice Band\" com 3/4 golpes por nível (faltam Rock Slide / Hidden Power Rock).","smogon":{"tier":"UU","covered":3,"slots":4}},"boss":{"tier":"B","score":48.5,"role":"physical","priority":["atk"],"natures":["Adamant","Lonely","Naughty"],"moves":["Double-Edge","Rock Blast","Earthquake","Stone Edge"],"note":"Dano estimado por segundo contra um alvo só (boss): 122,2."},"general":{"tier":"B","score":61.6}},
      "78": {"id":78,"name":"Rapidash","stats":{"hp":65,"atk":100,"def":70,"spa":80,"spd":80,"spe":105},"pve":{"tier":"A","score":70.7,"role":"physical","priority":["atk","spa"],"natures":["Lonely","Naughty","Mild"],"moves":["Flame Wheel","Bounce","Fire Blast","Stomp"],"note":"XP e ₽ por hora em hunts viáveis de Kanto a Sinnoh, em faixas de 25 níveis.","targets":[{"types":["grass","ice"]},{"types":["bug","grass"]},{"types":["bug","flying"]}]},"pvp":{"tier":"B","score":57.5,"role":"physical","priority":["atk","hp","spa","spd"],"natures":["Adamant","Naughty","Brave"],"moves":["Flame Wheel","Agility","Ember","Poison Jab"],"note":"Duelo de referência: 61,4/100 (perfil físico). Gen 3: RU; set \"Baton Pass\" com 2/4 golpes por nível (faltam Baton Pass, Hidden Power Grass / Hidden Power Ice).","smogon":{"tier":"RU","covered":2,"slots":4}},"boss":{"tier":"A","score":59.2,"role":"physical","priority":["atk"],"natures":["Adamant","Lonely","Naughty"],"moves":["Flame Wheel","Flare Blitz","Take Down","Agility"],"note":"Dano estimado por segundo contra um alvo só (boss): 149,1, com golpe de reforço mantido ativo."},"general":{"tier":"B","score":62.5}},
      "80": {"id":80,"name":"Slowbro","stats":{"hp":95,"atk":75,"def":110,"spa":100,"spd":80,"spe":30},"pve":{"tier":"B","score":68.3,"role":"special","priority":["spa"],"natures":["Mild","Modest","Rash"],"moves":["Psychic","Water Gun","Zen Headbutt","Headbutt"],"fillers":["Water Gun"],"note":"XP e ₽ por hora em hunts viáveis de Kanto a Sinnoh, em faixas de 25 níveis.","alts":[{"name":"Dive","reason":"área"},{"name":"Curse","reason":"reforço"},{"name":"Withdraw","reason":"reforço"},{"name":"Mud-Slap","reason":"cobertura"}],"targets":[{"types":["poison","fighting"]},{"types":["bug","flying"]},{"types":["water"]}]},"pvp":{"tier":"B","score":61.8,"role":"special","priority":["spa","hp","def","spd"],"natures":["Timid","Calm","Naive"],"moves":["Surf","Zen Headbutt","Amnesia","Confusion"],"note":"Duelo de referência: 64,7/100 (perfil especial). Gen 3: UUBL; set \"Defensive\" com 2/4 golpes por nível (faltam Rest, Calm Mind / Thunder Wave).","smogon":{"tier":"UUBL","covered":2,"slots":4}},"boss":{"tier":"C","score":36,"role":"mixed","priority":["spa","atk","spe"],"natures":["Mild","Rash","Hasty"],"moves":["Surf","Zen Headbutt","Psychic","Confusion"],"note":"Dano estimado por segundo contra um alvo só (boss): 90,7."},"general":{"tier":"B","score":55.4}},
      "83": {"id":83,"name":"Farfetch'd","stats":{"hp":52,"atk":65,"def":55,"spa":58,"spd":62,"spe":60},"pve":{"tier":"D","score":41.5,"role":"special","priority":["spa","spe"],"natures":["Mild","Modest","Rash"],"moves":["Air Cutter","Fly","Slash","Air Slash"],"note":"XP e ₽ por hora em hunts viáveis de Kanto a Sinnoh, em faixas de 25 níveis.","targets":[{"types":["bug","flying"]},{"types":["bug"]},{"types":["ground","psychic"]}]},"pvp":{"tier":"D","score":29.9,"role":"physical","priority":["atk"],"natures":["Adamant","Lonely","Naughty"],"moves":["Swords Dance","Peck","Agility","Poison Jab"],"note":"Duelo de referência: 31/100 (perfil físico). Gen 3: ZU; set \"Knock Off\" com 4/4 golpes por nível.","smogon":{"tier":"ZU","covered":4,"slots":4}},"boss":{"tier":"B","score":51.7,"role":"physical","priority":["atk"],"natures":["Adamant","Lonely","Naughty"],"moves":["Slash","Cut","Agility","Swords Dance"],"note":"Dano estimado por segundo contra um alvo só (boss): 130,2, com golpe de reforço mantido ativo."},"general":{"tier":"D","score":41}},
      "85": {"id":85,"name":"Dodrio","stats":{"hp":60,"atk":110,"def":70,"spa":60,"spd":60,"spe":100},"pve":{"tier":"B","score":67.1,"role":"physical","priority":["atk"],"natures":["Adamant","Lonely","Naughty"],"moves":["Drill Peck","Pluck","Fly","Double Hit"],"fillers":["Double Hit"],"note":"XP e ₽ por hora em hunts viáveis de Kanto a Sinnoh, em faixas de 25 níveis.","alts":[{"name":"Tri Attack","reason":"área"},{"name":"Uproar","reason":"área"},{"name":"Swift","reason":"cobertura"},{"name":"Quick Attack","reason":"cobertura"}],"targets":[{"types":["fighting"]},{"types":["normal"]},{"types":["bug","flying"]}]},"pvp":{"tier":"B","score":60.1,"role":"physical","priority":["atk","hp","spd","def"],"natures":["Adamant","Brave","Naughty"],"moves":["Drill Peck","Double Hit","Quick Attack","Agility"],"note":"Duelo de referência: 61,4/100 (perfil físico). Gen 3: UUBL; set \"Choice Band\" com 2/4 golpes por nível (faltam Return, Hidden Power Ground / Hidden Power Fighting).","smogon":{"tier":"UUBL","covered":2,"slots":4}},"boss":{"tier":"A","score":61.1,"role":"physical","priority":["atk","spe"],"natures":["Adamant","Lonely","Naughty"],"moves":["Drill Peck","Pluck","Quick Attack","Agility"],"note":"Dano estimado por segundo contra um alvo só (boss): 153,8, com golpe de reforço mantido ativo."},"general":{"tier":"B","score":62.8}},
      "87": {"id":87,"name":"Dewgong","stats":{"hp":90,"atk":70,"def":80,"spa":70,"spd":95,"spe":70},"pve":{"tier":"C","score":55.7,"role":"special","priority":["spa"],"natures":["Mild","Modest","Quiet"],"moves":["Headbutt","Aurora Beam","Ice Shard","Ice Beam"],"note":"XP e ₽ por hora em hunts viáveis de Kanto a Sinnoh, em faixas de 25 níveis.","targets":[{"types":["ground","dragon"]},{"types":["normal","flying"]},{"types":["dragon","flying"]}]},"pvp":{"tier":"B","score":57.1,"role":"mixed","priority":["spa","atk","hp"],"natures":["Rash","Mild","Gentle"],"moves":["Surf","Ice Beam","Aqua Tail","Ice Shard"],"note":"Duelo de referência: 60,8/100 (perfil misto). Gen 3: NU; set \"Specially Defensive\" com 3/4 golpes por nível (faltam Sleep Talk).","smogon":{"tier":"NU","covered":3,"slots":4}},"boss":{"tier":"C","score":38.6,"role":"mixed","priority":["spa","atk"],"natures":["Mild","Rash","Quiet"],"moves":["Surf","Aurora Beam","Ice Beam","Ice Shard"],"note":"Dano estimado por segundo contra um alvo só (boss): 97,2."},"general":{"tier":"C","score":50.5}},
      "89": {"id":89,"name":"Muk","stats":{"hp":105,"atk":105,"def":75,"spa":65,"spd":100,"spe":50},"pve":{"tier":"C","score":54.8,"role":"mixed","priority":["atk","spa"],"natures":["Mild","Rash","Lonely"],"moves":["Sludge","Gunk Shot","Sludge Bomb","Fling"],"fillers":["Fling"],"note":"XP e ₽ por hora em hunts viáveis de Kanto a Sinnoh, em faixas de 25 níveis.","alts":[{"name":"Harden","reason":"reforço"},{"name":"Minimize","reason":"reforço"},{"name":"Strength","reason":"cobertura"}],"targets":[{"types":["grass","ice"]},{"types":["grass"]},{"types":["water"]}]},"pvp":{"tier":"C","score":54.6,"role":"physical","priority":["atk","hp","spd","def"],"natures":["Jolly","Careful","Impish"],"moves":["Fling","Acid Armor","Strength","Screech"],"note":"Duelo de referência: 59,4/100 (perfil físico). Gen 3: UU; set \"Standard\" com 1/4 golpes por nível (faltam Ice Punch, Explosion, Hidden Power Ghost / Hidden Power Grass).","smogon":{"tier":"UU","covered":1,"slots":4}},"boss":{"tier":"C","score":33.8,"role":"mixed","priority":["atk","spa","spe"],"natures":["Lonely","Naughty","Mild"],"moves":["Strength","Sludge","Gunk Shot","Sludge Bomb"],"note":"Dano estimado por segundo contra um alvo só (boss): 85,2."},"general":{"tier":"C","score":47.7}},
      "91": {"id":91,"name":"Cloyster","stats":{"hp":50,"atk":95,"def":180,"spa":85,"spd":45,"spe":70},"pve":{"tier":"B","score":62.7,"role":"special","priority":["spa"],"natures":["Mild","Modest","Rash"],"moves":["Aurora Beam","Ice Beam","Ice Shard","Clamp"],"fillers":["Clamp"],"note":"XP e ₽ por hora em hunts viáveis de Kanto a Sinnoh, em faixas de 25 níveis.","alts":[{"name":"Surf","reason":"área"},{"name":"Dive","reason":"área"},{"name":"Spike Cannon","reason":"cobertura"},{"name":"Withdraw","reason":"reforço"}],"targets":[{"types":["ground","flying"]},{"types":["ground","dragon"]},{"types":["bug","flying"]}]},"pvp":{"tier":"B","score":57.6,"role":"mixed","priority":["spa","atk"],"natures":["Quiet","Brave","Rash"],"moves":["Surf","Aurora Beam","Ice Beam","Ice Shard"],"note":"Duelo de referência: 55,4/100 (perfil misto). Gen 3: OU; set \"Spiker\" com 3/4 golpes por nível (faltam Explosion).","smogon":{"tier":"OU","covered":3,"slots":4}},"boss":{"tier":"B","score":45.9,"role":"mixed","priority":["spa","atk"],"natures":["Mild","Rash","Quiet"],"moves":["Surf","Aurora Beam","Ice Shard","Ice Beam"],"note":"Dano estimado por segundo contra um alvo só (boss): 115,7."},"general":{"tier":"B","score":55.4}},
      "94": {"id":94,"name":"Gengar","stats":{"hp":60,"atk":65,"def":60,"spa":130,"spd":75,"spe":110},"pve":{"tier":"B","score":58.5,"role":"mixed","priority":["spa","atk"],"natures":["Mild","Rash","Lonely"],"moves":["Shadow Ball","Sludge Bomb","Dark Pulse","Shadow Punch"],"note":"XP e ₽ por hora em hunts viáveis de Kanto a Sinnoh, em faixas de 25 níveis.","targets":[{"types":["fighting"]},{"types":["fire"]},{"types":["psychic","fairy"]}]},"pvp":{"tier":"S","score":75.8,"role":"special","priority":["spa","hp","def"],"natures":["Relaxed","Sassy","Brave"],"moves":["Shadow Ball","Hypnosis","Dark Pulse","Dream Eater"],"note":"Duelo de referência: 75,6/100 (perfil especial). Gen 3: OU; set \"Utility\" com 3/4 golpes por nível (faltam Ice Punch / Taunt / Explosion / Focus Punch).","smogon":{"tier":"OU","covered":3,"slots":4}},"boss":{"tier":"A","score":59,"role":"special","priority":["spa"],"natures":["Mild","Rash","Modest"],"moves":["Shadow Ball","Shadow Punch","Sludge Bomb","Dark Pulse"],"note":"Dano estimado por segundo contra um alvo só (boss): 148,7."},"general":{"tier":"A","score":64.4}},
      "97": {"id":97,"name":"Hypno","stats":{"hp":85,"atk":73,"def":70,"spa":73,"spd":115,"spe":67},"pve":{"tier":"B","score":59.3,"role":"mixed","priority":["spa","atk"],"natures":["Mild","Rash","Lonely"],"moves":["Psychic","Psybeam","Zen Headbutt","Confusion"],"fillers":["Zen Headbutt"],"note":"XP e ₽ por hora em hunts viáveis de Kanto a Sinnoh, em faixas de 25 níveis.","alts":[{"name":"Meditate","reason":"reforço"},{"name":"Nasty Plot","reason":"reforço"},{"name":"Hypnosis","reason":"utilidade"}],"targets":[{"types":["fighting"]},{"types":["poison","fighting"]},{"types":["grass","poison"]}]},"pvp":{"tier":"C","score":45.9,"role":"special","priority":["spa","hp","spd"],"natures":["Calm","Gentle","Modest"],"moves":["Nasty Plot","Psybeam","Confusion","Psychic"],"note":"Duelo de referência: 50/100 (perfil especial). Gen 3: RU; set \"Support\" com 1/4 golpes por nível (faltam Thunder Wave / Toxic, Wish, Reflect / Protect / Counter).","smogon":{"tier":"RU","covered":1,"slots":4}},"boss":{"tier":"B","score":47.6,"role":"special","priority":["spa"],"natures":["Mild","Rash","Modest"],"moves":["Zen Headbutt","Psybeam","Psychic","Nasty Plot"],"note":"Dano estimado por segundo contra um alvo só (boss): 120, com golpe de reforço mantido ativo."},"general":{"tier":"C","score":50.9}},
      "99": {"id":99,"name":"Kingler","stats":{"hp":55,"atk":130,"def":115,"spa":50,"spd":50,"spe":75},"pve":{"tier":"B","score":58.3,"role":"special","priority":["spa","atk"],"natures":["Mild","Rash","Lonely"],"moves":["Surf","BubbleBeam","Dive","Stomp"],"note":"XP e ₽ por hora em hunts viáveis de Kanto a Sinnoh, em faixas de 25 níveis.","targets":[{"types":["normal"]},{"types":["normal","flying"]},{"types":["fire","ground"]}]},"pvp":{"tier":"C","score":52.4,"role":"physical","priority":["atk","hp"],"natures":["Adamant","Naughty","Lonely"],"moves":["Crabhammer","Slam","Stomp","Dive"],"note":"Duelo de referência: 59,9/100 (perfil físico). Gen 3: PU; set \"Swords Dance\" com 1/4 golpes por nível (faltam Swords Dance, Double-Edge / Return, Hidden Power Ghost / Substitute).","smogon":{"tier":"PU","covered":1,"slots":4}},"boss":{"tier":"A","score":55.2,"role":"physical","priority":["atk","spe"],"natures":["Adamant","Lonely","Naughty"],"moves":["Metal Claw","Crabhammer","Strength","Dive"],"note":"Dano estimado por segundo contra um alvo só (boss): 139,1."},"general":{"tier":"B","score":55.3}},
      "101": {"id":101,"name":"Electrode","stats":{"hp":60,"atk":50,"def":70,"spa":80,"spd":80,"spe":140},"pve":{"tier":"S","score":80.9,"role":"mixed","priority":["spa","atk"],"natures":["Mild","Rash","Quiet"],"moves":["Spark","Discharge","Gyro Ball","Swift"],"fillers":["Gyro Ball","Swift"],"note":"XP e ₽ por hora em hunts viáveis de Kanto a Sinnoh, em faixas de 25 níveis.","alts":[{"name":"Charge Beam","reason":"área"},{"name":"Tackle","reason":"cobertura"},{"name":"Rollout","reason":"cobertura"},{"name":"Light Screen","reason":"utilidade"}],"targets":[{"types":["water","flying"]},{"types":["normal","flying"]},{"types":["water"]}]},"pvp":{"tier":"C","score":49.8,"role":"mixed","priority":["spa","atk","hp"],"natures":["Quiet","Sassy","Rash"],"moves":["Spark","Discharge","Swift","Light Screen"],"note":"Duelo de referência: 52,8/100 (perfil misto). Gen 3: UU; set \"Substitute\" com 1/4 golpes por nível (faltam Thunderbolt, Substitute, Hidden Power Ice / Toxic).","smogon":{"tier":"UU","covered":1,"slots":4}},"boss":{"tier":"A","score":68.8,"role":"special","priority":["spa"],"natures":["Mild","Quiet","Rash"],"moves":["Discharge","Swift","Charge Beam","Gyro Ball"],"note":"Dano estimado por segundo contra um alvo só (boss): 173,3."},"general":{"tier":"A","score":66.5}},
      "103": {"id":103,"name":"Exeggutor","stats":{"hp":95,"atk":95,"def":85,"spa":125,"spd":65,"spe":55},"pve":{"tier":"C","score":57.6,"role":"mixed","priority":["spa","atk"],"natures":["Brave","Lonely","Naughty"],"moves":["Bullet Seed","Seed Bomb","Egg Bomb","Leaf Storm"],"note":"XP e ₽ por hora em hunts viáveis de Kanto a Sinnoh, em faixas de 25 níveis.","targets":[{"types":["fighting"]},{"types":["normal"]},{"types":["water"]}]},"pvp":{"tier":"B","score":60.3,"role":"mixed","priority":["spa","atk","hp","def"],"natures":["Lax","Rash","Naughty"],"moves":["Wood Hammer","Confusion","Stun Spore","Leaf Storm"],"note":"Duelo de referência: 60,4/100 (perfil misto). Gen 3: UUBL; set \"Double Powder\" com 3/4 golpes por nível (faltam Explosion).","smogon":{"tier":"UUBL","covered":3,"slots":4}},"boss":{"tier":"B","score":54.4,"role":"mixed","priority":["spa","atk"],"natures":["Mild","Rash","Quiet"],"moves":["Energy Ball","SolarBeam","Wood Hammer","Confusion"],"note":"Dano estimado por segundo contra um alvo só (boss): 137,1."},"general":{"tier":"B","score":57.4}},
      "105": {"id":105,"name":"Marowak","stats":{"hp":60,"atk":80,"def":110,"spa":50,"spd":80,"spe":45},"pve":{"tier":"C","score":50.3,"role":"physical","priority":["atk","spe"],"natures":["Adamant","Lonely","Naughty"],"moves":["Bone Club","Bonemerang","Bone Rush","Thrash"],"note":"XP e ₽ por hora em hunts viáveis de Kanto a Sinnoh, em faixas de 25 níveis.","targets":[{"types":["rock","steel"]},{"types":["normal"]},{"types":["water"]}]},"pvp":{"tier":"C","score":47,"role":"physical","priority":["atk","hp","spd","def"],"natures":["Adamant","Brave","Lonely"],"moves":["Double-Edge","Bonemerang","Tail Whip","Bone Rush"],"note":"Duelo de referência: 49,3/100 (perfil físico). Gen 3: NU (sem Thick Club (itens equipados não existem no jogo)); set \"Swords Dance\" com 2/4 golpes por nível (faltam Swords Dance, Rock Slide).","smogon":{"tier":"NU","covered":2,"slots":4}},"boss":{"tier":"C","score":37.2,"role":"physical","priority":["atk"],"natures":["Adamant","Lonely","Naughty"],"moves":["Thrash","Bone Rush","Double-Edge","Bonemerang"],"fillers":["Bone Rush","Double-Edge"],"note":"Dano estimado por segundo contra um alvo só (boss): 93,7.","alts":[{"name":"Bone Club","reason":"dano"},{"name":"Fling","reason":"cobertura"},{"name":"Rock Smash","reason":"cobertura"},{"name":"Headbutt","reason":"dano"}]},"general":{"tier":"C","score":44.8}},
      "106": {"id":106,"name":"Hitmonlee","stats":{"hp":50,"atk":120,"def":53,"spa":35,"spd":110,"spe":87},"pve":{"tier":"C","score":53.1,"role":"physical","priority":["atk"],"natures":["Adamant","Lonely","Naughty"],"moves":["Mega Kick","Rolling Kick","Blaze Kick","Feint"],"note":"XP e ₽ por hora em hunts viáveis de Kanto a Sinnoh, em faixas de 25 níveis.","targets":[{"types":["normal"]},{"types":["grass","poison"]},{"types":["ice"]}]},"pvp":{"tier":"B","score":59.6,"role":"physical","priority":["atk","hp","spd","def"],"natures":["Careful","Sassy","Impish"],"moves":["Jump Kick","Meditate","Rolling Kick","Feint"],"fillers":["Feint"],"note":"Duelo de referência: 63,2/100 (perfil físico). Gen 3: UU; set \"Reversal\" com 2/4 golpes por nível (faltam Bulk Up / Focus Punch, Hidden Power Ghost).","alts":[{"name":"Blaze Kick","reason":"cobertura"},{"name":"Swift","reason":"cobertura"},{"name":"Rock Smash","reason":"dano"}],"smogon":{"tier":"UU","covered":2,"slots":4}},"boss":{"tier":"S","score":88.2,"role":"physical","priority":["atk","spe"],"natures":["Adamant","Lonely","Naughty"],"moves":["Hi Jump Kick","Jump Kick","Meditate","Close Combat"],"note":"Dano estimado por segundo contra um alvo só (boss): 222,2, com golpe de reforço mantido ativo."},"general":{"tier":"A","score":67}},
      "107": {"id":107,"name":"Hitmonchan","stats":{"hp":50,"atk":105,"def":79,"spa":35,"spd":110,"spe":76},"pve":{"tier":"D","score":41.6,"role":"physical","priority":["atk","spe"],"natures":["Adamant","Lonely","Naughty"],"moves":["Mach Punch","Sky Uppercut","Close Combat","Fire Punch"],"note":"XP e ₽ por hora em hunts viáveis de Kanto a Sinnoh, em faixas de 25 níveis.","targets":[{"types":["rock","steel"]},{"types":["bug"]},{"types":["rock","grass"]}]},"pvp":{"tier":"C","score":47.8,"role":"physical","priority":["atk","hp","def"],"natures":["Impish","Adamant","Lonely"],"moves":["Sky Uppercut","Bullet Punch","Fire Punch","ThunderPunch"],"note":"Duelo de referência: 51,1/100 (perfil físico). Gen 3: NU; set \"All-out Attacker\" com 2/4 golpes por nível (faltam Hidden Power Ghost / Hidden Power Flying / Rock Slide, Rock Slide / Earthquake / Bulk Up).","smogon":{"tier":"NU","covered":2,"slots":4}},"boss":{"tier":"B","score":46.6,"role":"physical","priority":["atk"],"natures":["Adamant","Lonely","Naughty"],"moves":["Mach Punch","Sky Uppercut","Agility","Close Combat"],"note":"Dano estimado por segundo contra um alvo só (boss): 117,4, com golpe de reforço mantido ativo."},"general":{"tier":"C","score":45.3}},
      "110": {"id":110,"name":"Weezing","stats":{"hp":65,"atk":90,"def":120,"spa":85,"spd":70,"spe":60},"pve":{"tier":"D","score":32.7,"role":"mixed","priority":["atk","spa","spe"],"natures":["Mild","Rash","Hasty"],"moves":["Sludge","Double Hit","Smog","Assurance"],"note":"XP e ₽ por hora em hunts viáveis de Kanto a Sinnoh, em faixas de 25 níveis.","targets":[{"types":["normal","flying"]},{"types":["water"]},{"types":["dark"]}]},"pvp":{"tier":"D","score":40.6,"role":"physical","priority":["atk"],"natures":["Adamant","Lonely","Careful"],"moves":["Assurance","Double Hit","Gyro Ball","Smokescreen"],"note":"Duelo de referência: 38,2/100 (perfil físico). Gen 3: UU (sem Levitate no jogo); set \"Offensive\" com 2/4 golpes por nível (faltam Sludge Bomb, Flamethrower / Fire Blast).","smogon":{"tier":"UU","covered":2,"slots":4}},"boss":{"tier":"D","score":28.9,"role":"mixed","priority":["atk","spa","spe"],"natures":["Lonely","Naughty","Hasty"],"moves":["Sludge","Gyro Ball","Assurance","Double Hit"],"fillers":["Gyro Ball"],"note":"Dano estimado por segundo contra um alvo só (boss): 72,8.","alts":[{"name":"Smokescreen","reason":"utilidade"},{"name":"Tackle","reason":"dano"},{"name":"Smog","reason":"dano"}]},"general":{"tier":"D","score":34.1}},
      "115": {"id":115,"name":"Kangaskhan","stats":{"hp":105,"atk":95,"def":80,"spa":40,"spd":80,"spe":90},"pve":{"tier":"C","score":48.5,"role":"mixed","priority":["atk","spa","spe"],"natures":["Mild","Rash","Hasty"],"moves":["Strength","Dizzy Punch","Crunch","Double Hit"],"note":"XP e ₽ por hora em hunts viáveis de Kanto a Sinnoh, em faixas de 25 níveis.","targets":[{"types":["normal"]},{"types":["bug","flying"]},{"types":["bug"]}]},"pvp":{"tier":"B","score":62.6,"role":"physical","priority":["atk","hp","def","spd"],"natures":["Relaxed","Sassy","Impish"],"moves":["Leer","Strength","Bite","Dizzy Punch"],"note":"Duelo de referência: 65,8/100 (perfil físico). Gen 3: UU; set \"Reversal\" com 2/4 golpes por nível (faltam Return, Shadow Ball).","smogon":{"tier":"UU","covered":2,"slots":4}},"boss":{"tier":"B","score":48.2,"role":"physical","priority":["atk","spe"],"natures":["Adamant","Lonely","Naughty"],"moves":["Mega Punch","Strength","Double Hit","Dizzy Punch"],"note":"Dano estimado por segundo contra um alvo só (boss): 121,5."},"general":{"tier":"C","score":53.1}},
      "119": {"id":119,"name":"Seaking","stats":{"hp":80,"atk":92,"def":65,"spa":65,"spd":80,"spe":68},"pve":{"tier":"C","score":48.7,"role":"mixed","priority":["spa","atk"],"natures":["Mild","Rash","Quiet"],"moves":["Surf","Dive","Waterfall","Aqua Ring"],"fillers":["Aqua Ring"],"note":"XP e ₽ por hora em hunts viáveis de Kanto a Sinnoh, em faixas de 25 níveis.","alts":[{"name":"Agility","reason":"reforço"},{"name":"Supersonic","reason":"utilidade"}],"targets":[{"types":["fire"]},{"types":["bug","flying"]},{"types":["bug"]}]},"pvp":{"tier":"B","score":57.9,"role":"physical","priority":["atk","spe","def"],"natures":["Jolly","Impish","Hasty"],"moves":["Waterfall","Aqua Ring","Poison Jab","Dive"],"note":"Duelo de referência: 64,4/100 (perfil físico). Gen 3: ZU; set \"Flail\" com 3/4 golpes por nível (faltam Substitute / Endure).","smogon":{"tier":"ZU","covered":3,"slots":4}},"boss":{"tier":"C","score":38.7,"role":"mixed","priority":["atk","spa"],"natures":["Lonely","Naughty","Mild"],"moves":["Horn Attack","Waterfall","Surf","Agility"],"note":"Dano estimado por segundo contra um alvo só (boss): 97,4, com golpe de reforço mantido ativo."},"general":{"tier":"C","score":48.4}},
      "121": {"id":121,"name":"Starmie","stats":{"hp":60,"atk":75,"def":85,"spa":100,"spd":85,"spe":115},"pve":{"tier":"B","score":62.7,"role":"special","priority":["spa"],"natures":["Mild","Modest","Rash"],"moves":["Surf","BubbleBeam","Water Gun","Power Gem"],"note":"XP e ₽ por hora em hunts viáveis de Kanto a Sinnoh, em faixas de 25 níveis.","targets":[{"types":["fighting"]},{"types":["fire"]},{"types":["bug","flying"]}]},"pvp":{"tier":"B","score":65.1,"role":"mixed","priority":["spa","atk","hp","spd"],"natures":["Quiet","Rash","Mild"],"moves":["Surf","Power Gem","Recover","Waterfall"],"note":"Duelo de referência: 62,5/100 (perfil misto). Gen 3: OU; set \"Defensive\" com 3/4 golpes por nível (faltam Thunder Wave / Psychic / Thunderbolt / Ice Beam).","smogon":{"tier":"OU","covered":3,"slots":4}},"boss":{"tier":"B","score":50.3,"role":"special","priority":["spa"],"natures":["Mild","Rash","Modest"],"moves":["Surf","BubbleBeam","Waterfall","Hydro Pump"],"note":"Dano estimado por segundo contra um alvo só (boss): 126,6."},"general":{"tier":"B","score":59.4}},
      "122": {"id":122,"name":"Mr. Mime","stats":{"hp":40,"atk":45,"def":65,"spa":100,"spd":120,"spe":90},"pve":{"tier":"A","score":80.3,"role":"special","priority":["spa","spe"],"natures":["Mild","Modest","Quiet"],"moves":["Dazzling Gleam","Psychic","Psybeam","Confusion"],"fillers":["Psybeam","Confusion"],"note":"XP e ₽ por hora em hunts viáveis de Kanto a Sinnoh, em faixas de 25 níveis.","alts":[{"name":"Barrier","reason":"reforço"},{"name":"Meditate","reason":"reforço"},{"name":"DoubleSlap","reason":"cobertura"},{"name":"Mud-Slap","reason":"cobertura"}],"targets":[{"types":["poison","fighting"]},{"types":["bug"]},{"types":["ground","dragon"]}]},"pvp":{"tier":"C","score":52.1,"role":"special","priority":["spa","hp","spd"],"natures":["Mild","Modest","Calm"],"moves":["Psybeam","Psychic","Dazzling Gleam","Light Screen"],"note":"Duelo de referência: 50,5/100 (perfil especial). Gen 3: RU; set \"Encore + Baton Pass\" com 4/4 golpes por nível.","smogon":{"tier":"RU","covered":4,"slots":4}},"boss":{"tier":"C","score":42.9,"role":"special","priority":["spa","spe"],"natures":["Mild","Modest","Rash"],"moves":["Psybeam","Psychic","Dazzling Gleam","Confusion"],"note":"Dano estimado por segundo contra um alvo só (boss): 108."},"general":{"tier":"B","score":58.4}},
      "124": {"id":124,"name":"Jynx","stats":{"hp":65,"atk":50,"def":35,"spa":115,"spd":95,"spe":95},"pve":{"tier":"S","score":81.2,"role":"special","priority":["spa","spe"],"natures":["Mild","Quiet","Rash"],"moves":["Powder Snow","Psychic","Blizzard","Draining Kiss"],"note":"XP e ₽ por hora em hunts viáveis de Kanto a Sinnoh, em faixas de 25 níveis.","targets":[{"types":["normal"]},{"types":["poison","fighting"]},{"types":["grass","poison"]}]},"pvp":{"tier":"A","score":68.9,"role":"special","priority":["spa","hp","def","spd"],"natures":["Bold","Relaxed","Calm"],"moves":["Lovely Kiss","Psychic","Fake Tears","Blizzard"],"note":"Duelo de referência: 70/100 (perfil especial). Gen 3: UUBL; set \"Fake Tears\" com 3/4 golpes por nível (faltam Ice Beam).","smogon":{"tier":"UUBL","covered":3,"slots":4}},"boss":{"tier":"C","score":42.3,"role":"special","priority":["spa"],"natures":["Mild","Modest","Rash"],"moves":["Powder Snow","Psychic","Wring Out","Confusion"],"note":"Dano estimado por segundo contra um alvo só (boss): 106,6."},"general":{"tier":"A","score":64.1}},
      "127": {"id":127,"name":"Pinsir","stats":{"hp":65,"atk":125,"def":100,"spa":55,"spd":70,"spe":85},"pve":{"tier":"B","score":59.1,"role":"physical","priority":["atk","spe"],"natures":["Adamant","Lonely","Naughty"],"moves":["Thrash","X-Scissor","Superpower","Brick Break"],"fillers":["Superpower","Brick Break"],"note":"XP e ₽ por hora em hunts viáveis de Kanto a Sinnoh, em faixas de 25 níveis.","alts":[{"name":"Harden","reason":"reforço"},{"name":"Swords Dance","reason":"reforço"},{"name":"Strength","reason":"dano"}],"targets":[{"types":["fighting"]},{"types":["normal"]},{"types":["bug"]}]},"pvp":{"tier":"S","score":78.7,"role":"physical","priority":["atk","hp","spd","def"],"natures":["Careful","Sassy","Impish"],"moves":["Thrash","Swords Dance","X-Scissor","Superpower"],"fillers":["X-Scissor","Superpower"],"note":"Duelo de referência: 89/100 (perfil físico). Gen 3: UU; set \"Swords Dance\" com 1/4 golpes por nível (faltam Earthquake, Hidden Power Bug, Rock Slide).","alts":[{"name":"Brick Break","reason":"cobertura"},{"name":"Vital Throw","reason":"cobertura"},{"name":"Harden","reason":"reforço"},{"name":"ViceGrip","reason":"dano"}],"smogon":{"tier":"UU","covered":1,"slots":4}},"boss":{"tier":"S","score":91.8,"role":"physical","priority":["atk"],"natures":["Adamant","Lonely","Naughty"],"moves":["Thrash","Swords Dance","Submission","X-Scissor"],"note":"Dano estimado por segundo contra um alvo só (boss): 231,3, com golpe de reforço mantido ativo."},"general":{"tier":"S","score":76.5}},
      "128": {"id":128,"name":"Tauros","stats":{"hp":75,"atk":100,"def":95,"spa":40,"spd":70,"spe":110},"pve":{"tier":"A","score":73.1,"role":"physical","priority":["atk","spa","spe"],"natures":["Lonely","Naughty","Adamant"],"moves":["Giga Impact","Zen Headbutt","Payback","Horn Attack"],"fillers":["Zen Headbutt","Payback"],"note":"XP e ₽ por hora em hunts viáveis de Kanto a Sinnoh, em faixas de 25 níveis.","alts":[{"name":"Surf","reason":"área"},{"name":"Rest","reason":"cura"},{"name":"Strength","reason":"dano"},{"name":"Tackle","reason":"dano"}],"targets":[{"types":["normal"]},{"types":["fighting"]},{"types":["grass","poison"]}]},"pvp":{"tier":"A","score":67.3,"role":"physical","priority":["atk","hp","spd","def"],"natures":["Careful","Sassy","Impish"],"moves":["Thrash","Rest","Scary Face","Take Down"],"fillers":["Take Down"],"note":"Duelo de referência: 76/100 (perfil físico). Gen 3: UUBL; set \"Choice Band\" com 0/4 golpes por nível (faltam Return, Earthquake, Hidden Power Ghost, Double-Edge).","alts":[{"name":"Payback","reason":"cobertura"},{"name":"Zen Headbutt","reason":"cobertura"},{"name":"Horn Attack","reason":"dano"},{"name":"Strength","reason":"dano"}],"smogon":{"tier":"UUBL","covered":0,"slots":4}},"boss":{"tier":"A","score":67.1,"role":"physical","priority":["atk"],"natures":["Adamant","Lonely","Naughty"],"moves":["Thrash","Horn Attack","Take Down","Payback"],"fillers":["Payback"],"note":"Dano estimado por segundo contra um alvo só (boss): 168,9.","alts":[{"name":"Rest","reason":"cura"},{"name":"Zen Headbutt","reason":"cobertura"},{"name":"Pursuit","reason":"cobertura"},{"name":"Strength","reason":"dano"}]},"general":{"tier":"A","score":69.2}},
      "130": {"id":130,"name":"Gyarados","stats":{"hp":95,"atk":125,"def":79,"spa":60,"spd":100,"spe":81},"pve":{"tier":"A","score":70.5,"role":"mixed","priority":["spa","atk","spe"],"natures":["Mild","Rash","Quiet"],"moves":["Ice Fang","Surf","Dive","Aqua Tail"],"note":"XP e ₽ por hora em hunts viáveis de Kanto a Sinnoh, em faixas de 25 níveis.","targets":[{"types":["fire"]},{"types":["fighting"]},{"types":["normal"]}]},"pvp":{"tier":"A","score":70.2,"role":"physical","priority":["atk","hp","def","spd"],"natures":["Impish","Relaxed","Careful"],"moves":["Thrash","Bite","Hyper Beam","Ice Fang"],"fillers":["Bite","Hyper Beam"],"note":"Duelo de referência: 75,5/100 (perfil físico). Gen 3: OU; set \"Standard\" com 1/4 golpes por nível (faltam Hidden Power Flying / Hidden Power Rock, Earthquake, Double-Edge / Taunt / Thunder Wave).","alts":[{"name":"Waterfall","reason":"cobertura"},{"name":"Twister","reason":"cobertura"},{"name":"Tackle","reason":"dano"},{"name":"Strength","reason":"dano"}],"smogon":{"tier":"OU","covered":1,"slots":4}},"boss":{"tier":"A","score":71.7,"role":"physical","priority":["atk"],"natures":["Brave","Adamant","Lonely"],"moves":["Thrash","Waterfall","Aqua Tail","Dragon Dance"],"note":"Dano estimado por segundo contra um alvo só (boss): 180,5, com golpe de reforço mantido ativo."},"general":{"tier":"A","score":70.8}},
      "131": {"id":131,"name":"Lapras","stats":{"hp":130,"atk":85,"def":80,"spa":85,"spd":95,"spe":60},"pve":{"tier":"B","score":59.2,"role":"special","priority":["spa"],"natures":["Mild","Modest","Rash"],"moves":["Surf","Ice Beam","Ice Shard","Hydro Pump"],"note":"XP e ₽ por hora em hunts viáveis de Kanto a Sinnoh, em faixas de 25 níveis.","targets":[{"types":["ground","flying"]},{"types":["dragon","ground"]},{"types":["normal","flying"]}]},"pvp":{"tier":"A","score":70.6,"role":"special","priority":["spa","hp","spd","def"],"natures":["Calm","Sassy","Bold"],"moves":["Surf","Waterfall","Ice Beam","Sing"],"note":"Duelo de referência: 75,5/100 (perfil especial). Gen 3: UU; set \"Offensive Utility\" com 2/4 golpes por nível (faltam Thunderbolt, Heal Bell / Roar).","smogon":{"tier":"UU","covered":2,"slots":4}},"boss":{"tier":"B","score":46.2,"role":"mixed","priority":["atk","spa"],"natures":["Lonely","Naughty","Mild"],"moves":["Surf","Waterfall","Ice Shard","Rain Dance"],"note":"Dano estimado por segundo contra um alvo só (boss): 116,3, com golpe de reforço mantido ativo."},"general":{"tier":"B","score":58.7}},
      "132": {"id":132,"name":"Ditto","stats":{"hp":48,"atk":48,"def":48,"spa":48,"spd":48,"spe":48},"pve":{"tier":"D","score":0,"role":"support","priority":["hp","def","spd"],"natures":[],"moves":[],"note":"Os golpes naturais não causam dano mensurável (Transform, Sketch, Counter ou Present), então a nota fica em zero."},"pvp":{"tier":"D","score":4.8,"role":"support","priority":["hp","def","spd"],"natures":[],"moves":[],"note":"Os golpes naturais não causam dano mensurável (Transform, Sketch, Counter ou Present), então a nota fica em zero.","smogon":{"tier":"ZU","covered":1,"slots":1}},"boss":{"tier":"D","score":0,"role":"support","priority":["hp","def","spd"],"natures":[],"moves":[],"note":"Os golpes naturais não causam dano mensurável (Transform, Sketch, Counter ou Present), então a nota fica em zero."},"general":{"tier":"D","score":1.6}},
      "134": {"id":134,"name":"Vaporeon","stats":{"hp":130,"atk":65,"def":60,"spa":110,"spd":95,"spe":65},"pve":{"tier":"C","score":56.1,"role":"special","priority":["spa","spe"],"natures":["Mild","Modest","Rash"],"moves":["Surf","Water Gun","Aurora Beam","Hydro Pump"],"note":"XP e ₽ por hora em hunts viáveis de Kanto a Sinnoh, em faixas de 25 níveis.","targets":[{"types":["fighting"]},{"types":["ground"]},{"types":["fire"]}]},"pvp":{"tier":"A","score":71.8,"role":"mixed","priority":["spa","atk","hp","spe"],"natures":["Hasty","Rash","Naive"],"moves":["Surf","Bite","Aqua Ring","Acid Armor"],"note":"Duelo de referência: 76,5/100 (perfil misto). Gen 3: UUBL; set \"Substitute + WishPass\" com 2/4 golpes por nível (faltam Substitute, Wish).","smogon":{"tier":"UUBL","covered":2,"slots":4}},"boss":{"tier":"B","score":44.8,"role":"special","priority":["spa"],"natures":["Mild","Modest","Rash"],"moves":["Surf","Aurora Beam","Trump Card","Hydro Pump"],"note":"Dano estimado por segundo contra um alvo só (boss): 112,8."},"general":{"tier":"B","score":57.6}},
      "135": {"id":135,"name":"Jolteon","stats":{"hp":65,"atk":65,"def":60,"spa":110,"spd":95,"spe":130},"pve":{"tier":"S","score":85.3,"role":"special","priority":["spa"],"natures":["Mild","Modest","Rash"],"moves":["Discharge","ThunderShock","Trump Card","Last Resort"],"fillers":["Last Resort"],"note":"XP e ₽ por hora em hunts viáveis de Kanto a Sinnoh, em faixas de 25 níveis.","alts":[{"name":"Agility","reason":"reforço"},{"name":"Thunder Wave","reason":"utilidade"},{"name":"Sand-Attack","reason":"utilidade"},{"name":"Thunder Fang","reason":"dano"}],"targets":[{"types":["water","flying"]},{"types":["fighting"]},{"types":["normal","flying"]}]},"pvp":{"tier":"B","score":65.5,"role":"special","priority":["spa","hp","spe","def"],"natures":["Quiet","Modest","Mild"],"moves":["Thunder","Bite","Trump Card","Discharge"],"note":"Duelo de referência: 67,1/100 (perfil especial). Gen 3: OU; set \"Standard\" com 2/4 golpes por nível (faltam Thunderbolt, Hidden Power Ice / Hidden Power Grass).","smogon":{"tier":"OU","covered":2,"slots":4}},"boss":{"tier":"B","score":47.1,"role":"special","priority":["spa","spe"],"natures":["Mild","Modest","Rash"],"moves":["ThunderShock","Thunder","Trump Card","Discharge"],"note":"Dano estimado por segundo contra um alvo só (boss): 118,7."},"general":{"tier":"A","score":66}},
      "136": {"id":136,"name":"Flareon","stats":{"hp":65,"atk":130,"def":60,"spa":95,"spd":110,"spe":65},"pve":{"tier":"A","score":73.8,"role":"special","priority":["spa"],"natures":["Mild","Rash","Modest"],"moves":["Flamethrower","Lava Plume","Fire Fang","Sand-Attack"],"fillers":["Sand-Attack"],"note":"XP e ₽ por hora em hunts viáveis de Kanto a Sinnoh, em faixas de 25 níveis.","alts":[{"name":"Ember","reason":"dano"},{"name":"Last Resort","reason":"cobertura"},{"name":"Fire Spin","reason":"área"},{"name":"Smog","reason":"área"}],"targets":[{"types":["bug","flying"]},{"types":["grass","ice"]},{"types":["bug","grass"]}]},"pvp":{"tier":"B","score":58.9,"role":"mixed","priority":["atk","spa","hp","def"],"natures":["Lonely","Lax","Naughty"],"moves":["Flamethrower","Tackle","Fire Fang","Last Resort"],"note":"Duelo de referência: 67,2/100 (perfil misto). Gen 3: NU; set \"Mixed Attacker\" com 1/4 golpes por nível (faltam Double-Edge, Fire Blast / Overheat, Hidden Power Grass / Hidden Power Electric).","smogon":{"tier":"NU","covered":1,"slots":4}},"boss":{"tier":"B","score":49.9,"role":"mixed","priority":["atk","spa","spe"],"natures":["Lonely","Naughty","Mild"],"moves":["Take Down","Flamethrower","Fire Fang","Last Resort"],"note":"Dano estimado por segundo contra um alvo só (boss): 125,7."},"general":{"tier":"B","score":60.9}},
      "139": {"id":139,"name":"Omastar","stats":{"hp":70,"atk":60,"def":125,"spa":115,"spd":70,"spe":55},"pve":{"tier":"B","score":62.2,"role":"special","priority":["spa"],"natures":["Mild","Modest","Rash"],"moves":["Surf","Water Gun","Brine","Hydro Pump"],"note":"XP e ₽ por hora em hunts viáveis de Kanto a Sinnoh, em faixas de 25 níveis.","targets":[{"types":["ground","flying"]},{"types":["normal"]},{"types":["rock"]}]},"pvp":{"tier":"C","score":55.8,"role":"special","priority":["spa","hp","spd"],"natures":["Gentle","Calm","Lax"],"moves":["Surf","Bite","Mud Shot","Dive"],"note":"Duelo de referência: 58,5/100 (perfil especial). Gen 3: UU; set \"Defensive Spikes\" com 2/4 golpes por nível (faltam Spikes, Toxic / Ice Beam).","smogon":{"tier":"UU","covered":2,"slots":4}},"boss":{"tier":"C","score":43.9,"role":"special","priority":["spa"],"natures":["Mild","Modest","Rash"],"moves":["Surf","Water Gun","Brine","Hydro Pump"],"note":"Dano estimado por segundo contra um alvo só (boss): 110,6."},"general":{"tier":"B","score":54}},
      "141": {"id":141,"name":"Kabutops","stats":{"hp":60,"atk":115,"def":105,"spa":65,"spd":70,"spe":80},"pve":{"tier":"B","score":57.7,"role":"mixed","priority":["spa","atk"],"natures":["Mild","Rash","Hasty"],"moves":["Surf","Aqua Jet","Dive","Night Slash"],"note":"XP e ₽ por hora em hunts viáveis de Kanto a Sinnoh, em faixas de 25 níveis.","targets":[{"types":["normal"]},{"types":["normal","flying"]},{"types":["fire","ground"]}]},"pvp":{"tier":"C","score":49.6,"role":"physical","priority":["atk","hp","def"],"natures":["Impish","Lax","Adamant"],"moves":["Slash","Waterfall","Sand-Attack","Dive"],"note":"Duelo de referência: 54/100 (perfil físico). Gen 3: RU; set \"Swords Dance + Flail\" com 1/4 golpes por nível (faltam Flail, Swords Dance, Rock Slide).","smogon":{"tier":"RU","covered":1,"slots":4}},"boss":{"tier":"B","score":45.9,"role":"mixed","priority":["atk","spa","spe"],"natures":["Lonely","Naughty","Hasty"],"moves":["Slash","Waterfall","Surf","Dive"],"note":"Dano estimado por segundo contra um alvo só (boss): 115,6."},"general":{"tier":"C","score":51.1}},
      "142": {"id":142,"name":"Aerodactyl","stats":{"hp":80,"atk":105,"def":65,"spa":60,"spd":75,"spe":130},"pve":{"tier":"A","score":69,"role":"physical","priority":["atk","spe"],"natures":["Adamant","Brave","Lonely"],"moves":["Wing Attack","Giga Impact","Fly","Bite"],"note":"XP e ₽ por hora em hunts viáveis de Kanto a Sinnoh, em faixas de 25 níveis.","targets":[{"types":["fighting"]},{"types":["normal"]},{"types":["grass","poison"]}]},"pvp":{"tier":"B","score":62.9,"role":"physical","priority":["atk","hp","spd"],"natures":["Adamant","Careful","Naughty"],"moves":["Wing Attack","Iron Head","Crunch","Supersonic"],"note":"Duelo de referência: 66,2/100 (perfil físico). Gen 3: OU; set \"Choice Band\" com 1/4 golpes por nível (faltam Earthquake, Hidden Power Rock, Double-Edge).","smogon":{"tier":"OU","covered":1,"slots":4}},"boss":{"tier":"B","score":49.4,"role":"physical","priority":["atk"],"natures":["Adamant","Lonely","Naughty"],"moves":["Wing Attack","Take Down","Crunch","Agility"],"note":"Dano estimado por segundo contra um alvo só (boss): 124,5, com golpe de reforço mantido ativo."},"general":{"tier":"B","score":60.4}},
      "143": {"id":143,"name":"Snorlax","stats":{"hp":160,"atk":110,"def":65,"spa":65,"spd":110,"spe":30},"pve":{"tier":"A","score":72,"role":"mixed","priority":["atk","spa","spe"],"natures":["Mild","Rash","Lonely"],"moves":["Giga Impact","Body Slam","Headbutt","Hyper Beam"],"fillers":["Hyper Beam"],"note":"XP e ₽ por hora em hunts viáveis de Kanto a Sinnoh, em faixas de 25 níveis.","alts":[{"name":"Surf","reason":"área"},{"name":"Rest","reason":"cura"},{"name":"Crunch","reason":"cobertura"},{"name":"Amnesia","reason":"reforço"}],"targets":[{"types":["water","flying"]},{"types":["normal"]},{"types":["fighting"]}]},"pvp":{"tier":"S","score":77.4,"role":"physical","priority":["atk","def","hp","spe"],"natures":["Impish","Lax","Jolly"],"moves":["Body Slam","Rest","Headbutt","Defense Curl"],"note":"Duelo de referência: 77/100 (perfil físico). Gen 3: OU; set \"Amnesia CurseLax\" com 3/4 golpes por nível (faltam Curse).","smogon":{"tier":"OU","covered":3,"slots":4}},"boss":{"tier":"C","score":42,"role":"physical","priority":["atk","spe"],"natures":["Adamant","Lonely","Naughty"],"moves":["Body Slam","Strength","Crunch","Headbutt"],"fillers":["Crunch","Headbutt"],"note":"Dano estimado por segundo contra um alvo só (boss): 105,8.","alts":[{"name":"Rest","reason":"cura"},{"name":"Amnesia","reason":"reforço"},{"name":"Defense Curl","reason":"reforço"},{"name":"Surf","reason":"cobertura"}]},"general":{"tier":"A","score":63.8}},
      "144": {"id":144,"name":"Articuno","stats":{"hp":90,"atk":85,"def":100,"spa":95,"spd":125,"spe":85},"pve":{"tier":"A","score":78.1,"role":"special","priority":["spa"],"natures":["Mild","Modest","Rash"],"moves":["Ice Shard","Powder Snow","Ice Beam","Blizzard"],"note":"XP e ₽ por hora em hunts viáveis de Kanto a Sinnoh, em faixas de 25 níveis.","targets":[{"types":["ground","flying"]},{"types":["grass","ground"]},{"types":["ground","dragon"]}]},"pvp":{"tier":"A","score":67.4,"role":"special","priority":["spa","hp","spe","spd"],"natures":["Quiet","Mild","Modest"],"moves":["Gust","Ice Beam","Roost","Reflect"],"note":"Duelo de referência: 71/100 (perfil especial). Gen 3: UUBL; set \"Heal Bell\" com 2/4 golpes por nível (faltam Rest, Heal Bell).","smogon":{"tier":"UUBL","covered":2,"slots":4}},"boss":{"tier":"C","score":40.1,"role":"mixed","priority":["spa","atk"],"natures":["Mild","Rash","Quiet"],"moves":["Gust","Ice Beam","Ice Shard","Blizzard"],"note":"Dano estimado por segundo contra um alvo só (boss): 101,1."},"general":{"tier":"B","score":61.9}},
      "145": {"id":145,"name":"Zapdos","stats":{"hp":90,"atk":90,"def":85,"spa":125,"spd":90,"spe":100},"pve":{"tier":"S","score":86,"role":"special","priority":["spa","spe","atk"],"natures":["Mild","Rash","Modest"],"moves":["ThunderShock","Drill Peck","Discharge","Pluck"],"fillers":["ThunderShock"],"note":"XP e ₽ por hora em hunts viáveis de Kanto a Sinnoh, em faixas de 25 níveis.","alts":[{"name":"Fly","reason":"área"},{"name":"Roost","reason":"cura"},{"name":"AncientPower","reason":"cobertura"},{"name":"Agility","reason":"reforço"}],"targets":[{"types":["bug","flying"]},{"types":["fighting"]},{"types":["normal","flying"]}]},"pvp":{"tier":"S","score":83.8,"role":"mixed","priority":["atk","spa","hp","def"],"natures":["Lax","Gentle","Naive"],"moves":["ThunderShock","Drill Peck","Thunder Wave","Roost"],"note":"Duelo de referência: 89/100 (perfil misto). Gen 3: OU; set \"Mixed\" com 2/4 golpes por nível (faltam Thunderbolt, Hidden Power Grass / Hidden Power Fighting).","smogon":{"tier":"OU","covered":2,"slots":4}},"boss":{"tier":"A","score":58.3,"role":"mixed","priority":["atk","spa","spe"],"natures":["Lonely","Naughty","Mild"],"moves":["Drill Peck","Pluck","Thunder","Discharge"],"note":"Dano estimado por segundo contra um alvo só (boss): 146,9."},"general":{"tier":"S","score":76}},
      "146": {"id":146,"name":"Moltres","stats":{"hp":90,"atk":100,"def":90,"spa":125,"spd":85,"spe":90},"pve":{"tier":"A","score":78.2,"role":"special","priority":["spa"],"natures":["Modest","Mild","Rash"],"moves":["Flamethrower","Heat Wave","Wing Attack","Air Slash"],"note":"XP e ₽ por hora em hunts viáveis de Kanto a Sinnoh, em faixas de 25 níveis.","targets":[{"types":["bug","flying"]},{"types":["grass","ice"]},{"types":["bug","poison"]}]},"pvp":{"tier":"A","score":74.5,"role":"special","priority":["spa","hp","spd","def"],"natures":["Lax","Calm","Bold"],"moves":["Flamethrower","Wing Attack","Heat Wave","Air Slash"],"note":"Duelo de referência: 81,7/100 (perfil especial). Gen 3: OU; set \"Standard\" com 1/4 golpes por nível (faltam Hidden Power Grass, Will-O-Wisp, Roar / Overheat).","smogon":{"tier":"OU","covered":1,"slots":4}},"boss":{"tier":"A","score":57.6,"role":"mixed","priority":["spa","atk"],"natures":["Mild","Quiet","Rash"],"moves":["Flamethrower","Wing Attack","Heat Wave","Sky Attack"],"note":"Dano estimado por segundo contra um alvo só (boss): 145,1."},"general":{"tier":"A","score":70.1}},
      "149": {"id":149,"name":"Dragonite","stats":{"hp":91,"atk":134,"def":95,"spa":100,"spd":100,"spe":80},"pve":{"tier":"A","score":71.8,"role":"mixed","priority":["atk","spa"],"natures":["Lonely","Naughty","Brave"],"moves":["Fly","Wing Attack","Dragon Rush","Aqua Tail"],"fillers":["Dragon Rush"],"note":"XP e ₽ por hora em hunts viáveis de Kanto a Sinnoh, em faixas de 25 níveis.","alts":[{"name":"Roost","reason":"cura"},{"name":"Agility","reason":"reforço"},{"name":"Strength","reason":"cobertura"},{"name":"Thunder Wave","reason":"utilidade"}],"targets":[{"types":["grass","poison"]},{"types":["fighting"]},{"types":["normal"]}]},"pvp":{"tier":"S","score":79.8,"role":"physical","priority":["atk"],"natures":["Adamant","Brave","Lonely"],"moves":["Outrage","Leer","Hyper Beam","Wing Attack"],"fillers":["Hyper Beam","Wing Attack"],"note":"Duelo de referência: 91,6/100 (perfil físico). Gen 3: UUBL; set \"Standard Dragon Dance\" com 0/4 golpes por nível (faltam Hidden Power Flying, Earthquake, Dragon Dance, Thunder / Thunderbolt / Ice Beam).","alts":[{"name":"Roost","reason":"cura"},{"name":"Aqua Tail","reason":"cobertura"},{"name":"Slam","reason":"cobertura"},{"name":"Dragon Rush","reason":"dano"}],"smogon":{"tier":"UUBL","covered":0,"slots":4}},"boss":{"tier":"A","score":71.7,"role":"physical","priority":["atk"],"natures":["Adamant","Lonely","Naughty"],"moves":["Outrage","Aqua Tail","Dragon Rush","Wing Attack"],"fillers":["Dragon Rush"],"note":"Dano estimado por segundo contra um alvo só (boss): 180,6.","alts":[{"name":"Roost","reason":"cura"},{"name":"Slam","reason":"cobertura"},{"name":"Swift","reason":"cobertura"},{"name":"Thunder Wave","reason":"utilidade"}]},"general":{"tier":"S","score":74.4}},
      "150": {"id":150,"name":"Mewtwo","stats":{"hp":106,"atk":110,"def":90,"spa":154,"spd":90,"spe":130},"pve":{"tier":"S","score":89.3,"role":"special","priority":["spa","atk"],"natures":["Modest","Mild","Quiet"],"moves":["Psychic","Psycho Cut","Swift","Confusion"],"note":"XP e ₽ por hora em hunts viáveis de Kanto a Sinnoh, em faixas de 25 níveis.","targets":[{"types":["normal"]},{"types":["poison","fighting"]},{"types":["water"]}]},"pvp":{"tier":"S","score":79.4,"role":"special","priority":["spa","hp","def","spd"],"natures":["Bold","Relaxed","Calm"],"moves":["Recover","Amnesia","Aura Sphere","Confusion"],"note":"Duelo de referência: 81,7/100 (perfil especial). Gen 3: Uber; set \"Calm Mind MonoAttacker\" com 2/4 golpes por nível (faltam Taunt, Calm Mind).","smogon":{"tier":"Uber","covered":2,"slots":4}},"boss":{"tier":"B","score":52.8,"role":"special","priority":["spa"],"natures":["Mild","Modest","Quiet"],"moves":["Psychic","Swift","Aura Sphere","Confusion"],"note":"Dano estimado por segundo contra um alvo só (boss): 133,1."},"general":{"tier":"S","score":73.8}},
      "151": {"id":151,"name":"Mew","stats":{"hp":100,"atk":100,"def":100,"spa":100,"spd":100,"spe":100},"pve":{"tier":"A","score":75.2,"role":"special","priority":["spa","atk"],"natures":["Mild","Rash","Modest"],"moves":["Powder Snow","Razor Leaf","Psychic","Gust"],"note":"XP e ₽ por hora em hunts viáveis de Kanto a Sinnoh, em faixas de 25 níveis.","targets":[{"types":["poison","fighting"]},{"types":["normal","flying"]},{"types":["water"]}]},"pvp":{"tier":"A","score":73.5,"role":"special","priority":["spa","hp","spd","def"],"natures":["Calm","Sassy","Bold"],"moves":["Psychic","Surf","Nasty Plot","Aura Sphere"],"fillers":["Aura Sphere"],"note":"Duelo de referência: 82,1/100 (perfil especial). Gen 3: Uber; set \"Lum Berry Explosion Lead\" com 0/4 golpes por nível (faltam Thunder Wave, Thunder, Fire Blast / Taunt, Explosion).","alts":[{"name":"AncientPower","reason":"cobertura"},{"name":"Swift","reason":"cobertura"},{"name":"Confusion","reason":"dano"},{"name":"Water Gun","reason":"dano"}],"smogon":{"tier":"Uber","covered":0,"slots":4}},"boss":{"tier":"A","score":59.5,"role":"special","priority":["spa"],"natures":["Mild","Modest","Quiet"],"moves":["Aura Sphere","Nasty Plot","Surf","Psychic"],"note":"Dano estimado por segundo contra um alvo só (boss): 149,9, com golpe de reforço mantido ativo."},"general":{"tier":"A","score":69.4}},
      "154": {"id":154,"name":"Meganium","stats":{"hp":80,"atk":82,"def":100,"spa":83,"spd":100,"spe":80},"pve":{"tier":"B","score":61.5,"role":"mixed","priority":["spa","atk"],"natures":["Mild","Rash","Quiet"],"moves":["Petal Dance","Energy Ball","SolarBeam","Leaf Storm"],"fillers":["Energy Ball","SolarBeam","Leaf Storm"],"note":"XP e ₽ por hora em hunts viáveis de Kanto a Sinnoh, em faixas de 25 níveis.","alts":[{"name":"Razor Leaf","reason":"área"},{"name":"Synthesis","reason":"cura"},{"name":"Body Slam","reason":"cobertura"},{"name":"Natural Gift","reason":"cobertura"}],"targets":[{"types":["fighting"]},{"types":["water"]},{"types":["ground","psychic"]}]},"pvp":{"tier":"B","score":61.4,"role":"mixed","priority":["spa","atk","hp","spd"],"natures":["Naughty","Brave","Rash"],"moves":["Energy Ball","Body Slam","Mud-Slap","Synthesis"],"note":"Duelo de referência: 64,6/100 (perfil misto). Gen 3: RU; set \"Standard\" com 3/4 golpes por nível (faltam Leech Seed).","smogon":{"tier":"RU","covered":3,"slots":4}},"boss":{"tier":"B","score":46.2,"role":"special","priority":["spa"],"natures":["Mild","Modest","Rash"],"moves":["Petal Dance","Body Slam","Energy Ball","SolarBeam"],"fillers":["Body Slam","Energy Ball"],"note":"Dano estimado por segundo contra um alvo só (boss): 116,5.","alts":[{"name":"Synthesis","reason":"cura"},{"name":"Reflect","reason":"utilidade"},{"name":"Light Screen","reason":"utilidade"}]},"general":{"tier":"B","score":56.4}},
      "157": {"id":157,"name":"Typhlosion","stats":{"hp":78,"atk":84,"def":78,"spa":109,"spd":85,"spe":100},"pve":{"tier":"A","score":80.4,"role":"special","priority":["spa"],"natures":["Mild","Rash","Modest"],"moves":["Flamethrower","Lava Plume","Ember","Flame Wheel"],"fillers":["Flame Wheel"],"note":"XP e ₽ por hora em hunts viáveis de Kanto a Sinnoh, em faixas de 25 níveis.","alts":[{"name":"Gyro Ball","reason":"área"},{"name":"Swift","reason":"cobertura"},{"name":"Quick Attack","reason":"cobertura"},{"name":"Smokescreen","reason":"utilidade"}],"targets":[{"types":["bug","flying"]},{"types":["grass","ice"]},{"types":["poison","bug"]}]},"pvp":{"tier":"B","score":61.6,"role":"special","priority":["spa","hp","spd","def"],"natures":["Calm","Sassy","Bold"],"moves":["Flame Wheel","Flamethrower","Mud-Slap","Lava Plume"],"note":"Duelo de referência: 66,6/100 (perfil especial). Gen 3: UUBL; set \"Special Sweeper\" com 1/4 golpes por nível (faltam Substitute, Sunny Day, Hidden Power Grass / Thunder Punch).","smogon":{"tier":"UUBL","covered":1,"slots":4}},"boss":{"tier":"B","score":52.3,"role":"mixed","priority":["spa","atk","spe"],"natures":["Mild","Rash","Lonely"],"moves":["Flame Wheel","Flamethrower","Double-Edge","Lava Plume"],"note":"Dano estimado por segundo contra um alvo só (boss): 131,7."},"general":{"tier":"A","score":64.8}},
      "160": {"id":160,"name":"Feraligatr","stats":{"hp":85,"atk":105,"def":100,"spa":79,"spd":83,"spe":78},"pve":{"tier":"B","score":68.6,"role":"special","priority":["spa","spe"],"natures":["Mild","Rash","Modest"],"moves":["Surf","Aqua Tail","Slash","Dive"],"note":"XP e ₽ por hora em hunts viáveis de Kanto a Sinnoh, em faixas de 25 níveis.","targets":[{"types":["fighting"]},{"types":["normal"]},{"types":["rock"]}]},"pvp":{"tier":"A","score":68.8,"role":"physical","priority":["atk","hp","def"],"natures":["Impish","Lax","Careful"],"moves":["Bite","Waterfall","Screech","Superpower"],"note":"Duelo de referência: 77/100 (perfil físico). Gen 3: UU; set \"Physical Sweeper\" com 1/4 golpes por nível (faltam Earthquake, Hidden Power Flying / Rock Slide, Swords Dance).","smogon":{"tier":"UU","covered":1,"slots":4}},"boss":{"tier":"B","score":47.6,"role":"physical","priority":["atk"],"natures":["Adamant","Lonely","Naughty"],"moves":["Thrash","Crunch","Hydro Pump","Aqua Tail"],"note":"Dano estimado por segundo contra um alvo só (boss): 120."},"general":{"tier":"B","score":61.7}},
      "162": {"id":162,"name":"Furret","stats":{"hp":85,"atk":76,"def":64,"spa":45,"spd":55,"spe":90},"pve":{"tier":"D","score":36.2,"role":"mixed","priority":["spa","atk"],"natures":["Mild","Rash","Hasty"],"moves":["Strength","Fury Swipes","Quick Attack","Slam"],"fillers":["Quick Attack"],"note":"XP e ₽ por hora em hunts viáveis de Kanto a Sinnoh, em faixas de 25 níveis.","alts":[{"name":"Surf","reason":"área"},{"name":"Rest","reason":"cura"},{"name":"Sucker Punch","reason":"cobertura"},{"name":"Defense Curl","reason":"reforço"}],"targets":[{"types":["bug","flying"]},{"types":["bug"]},{"types":["water"]}]},"pvp":{"tier":"D","score":36.3,"role":"physical","priority":["atk","hp","spd"],"natures":["Adamant","Brave","Lonely"],"moves":["Slam","Strength","Amnesia","Fury Swipes"],"note":"Duelo de referência: 39/100 (perfil físico). Gen 3: PU; set \"Wallbreaker\" com 1/4 golpes por nível (faltam Double-Edge / Return, Shadow Ball, Brick Break).","smogon":{"tier":"PU","covered":1,"slots":4}},"boss":{"tier":"C","score":36,"role":"physical","priority":["atk","spe"],"natures":["Lonely","Naughty","Adamant"],"moves":["Slam","Strength","Fury Swipes","Hyper Voice"],"note":"Dano estimado por segundo contra um alvo só (boss): 90,7."},"general":{"tier":"D","score":36.2}},
      "164": {"id":164,"name":"Noctowl","stats":{"hp":100,"atk":50,"def":50,"spa":76,"spd":96,"spe":70},"pve":{"tier":"C","score":44.1,"role":"special","priority":["spa","spe"],"natures":["Mild","Rash","Hasty"],"moves":["Air Slash","Swift","Fly","Peck"],"note":"XP e ₽ por hora em hunts viáveis de Kanto a Sinnoh, em faixas de 25 níveis.","targets":[{"types":["fighting"]},{"types":["bug","grass"]},{"types":["bug","flying"]}]},"pvp":{"tier":"C","score":51.3,"role":"special","priority":["spa","hp","def","spd"],"natures":["Modest","Quiet","Rash"],"moves":["Reflect","Moonblast","Roost","Swift"],"note":"Duelo de referência: 58,5/100 (perfil especial). Gen 3: ZU; set \"Specially Defensive\" com 2/4 golpes por nível (faltam Psychic, Whirlwind).","smogon":{"tier":"ZU","covered":2,"slots":4}},"boss":{"tier":"D","score":32.1,"role":"mixed","priority":["spa","atk","spe"],"natures":["Mild","Rash","Hasty"],"moves":["Take Down","Moonblast","Swift","Air Slash"],"note":"Dano estimado por segundo contra um alvo só (boss): 80,8."},"general":{"tier":"C","score":42.5}},
      "166": {"id":166,"name":"Ledian","stats":{"hp":55,"atk":35,"def":50,"spa":55,"spd":110,"spe":85},"pve":{"tier":"D","score":17.6,"role":"special","priority":["spa","spe"],"natures":["Mild","Rash","Quiet"],"moves":["Bug Buzz","Comet Punch","Swift","Agility"],"fillers":["Agility"],"note":"XP e ₽ por hora em hunts viáveis de Kanto a Sinnoh, em faixas de 25 níveis.","alts":[{"name":"Light Screen","reason":"utilidade"},{"name":"Reflect","reason":"utilidade"}],"targets":[{"types":["ground","psychic"]},{"types":["grass","dark"]},{"types":["bug","ground"]}]},"pvp":{"tier":"D","score":25.5,"role":"special","priority":["spa","hp","def"],"natures":["Quiet","Mild","Relaxed"],"moves":["Light Screen","Bug Buzz","Mach Punch","Swift"],"note":"Duelo de referência: 26,8/100 (perfil especial). Gen 3: ZU; set \"Dual Screens\" com 3/4 golpes por nível (faltam Substitute).","smogon":{"tier":"ZU","covered":3,"slots":4}},"boss":{"tier":"D","score":22.2,"role":"mixed","priority":["spa","atk","spe"],"natures":["Hasty","Naive","Mild"],"moves":["Double-Edge","Bug Buzz","Swift","Comet Punch"],"note":"Dano estimado por segundo contra um alvo só (boss): 55,8."},"general":{"tier":"D","score":21.8}},
      "168": {"id":168,"name":"Ariados","stats":{"hp":70,"atk":90,"def":70,"spa":60,"spd":60,"spe":40},"pve":{"tier":"D","score":41.2,"role":"mixed","priority":["atk","spa"],"natures":["Brave","Lonely","Naughty"],"moves":["Pin Missile","Psychic","Bug Bite","Leech Life"],"note":"XP e ₽ por hora em hunts viáveis de Kanto a Sinnoh, em faixas de 25 níveis.","targets":[{"types":["grass","ice"]},{"types":["poison","fighting"]},{"types":["grass"]}]},"pvp":{"tier":"D","score":40.9,"role":"physical","priority":["atk","hp","spd"],"natures":["Careful","Adamant","Naughty"],"moves":["Bug Bite","Poison Jab","Agility","Sucker Punch"],"note":"Duelo de referência: 46,4/100 (perfil físico). Gen 3: ZU; set \"Baton Pass\" com 2/4 golpes por nível (faltam Sludge Bomb, Baton Pass).","smogon":{"tier":"ZU","covered":2,"slots":4}},"boss":{"tier":"C","score":34.6,"role":"physical","priority":["atk","spe"],"natures":["Adamant","Lonely","Naughty"],"moves":["Bug Bite","Poison Jab","Pin Missile","Agility"],"note":"Dano estimado por segundo contra um alvo só (boss): 87,2, com golpe de reforço mantido ativo."},"general":{"tier":"D","score":38.9}},
      "169": {"id":169,"name":"Crobat","stats":{"hp":85,"atk":90,"def":80,"spa":70,"spd":80,"spe":130},"pve":{"tier":"A","score":69.9,"role":"mixed","priority":["atk","spa","spe"],"natures":["Mild","Rash","Hasty"],"moves":["Fly","Wing Attack","Cross Poison","Air Slash"],"note":"XP e ₽ por hora em hunts viáveis de Kanto a Sinnoh, em faixas de 25 níveis.","targets":[{"types":["grass","poison"]},{"types":["fighting"]},{"types":["normal"]}]},"pvp":{"tier":"B","score":61.3,"role":"physical","priority":["atk","spe","hp"],"natures":["Jolly","Naive","Hasty"],"moves":["Cross Poison","Wing Attack","Screech","Poison Fang"],"note":"Duelo de referência: 68,9/100 (perfil físico). Gen 3: UUBL; set \"Choice Band\" com 0/4 golpes por nível (faltam Sludge Bomb, Aerial Ace, Hidden Power Ground / Hidden Power Fighting, Shadow Ball).","smogon":{"tier":"UUBL","covered":0,"slots":4}},"boss":{"tier":"C","score":41.8,"role":"mixed","priority":["atk","spa","spe"],"natures":["Lonely","Naughty","Hasty"],"moves":["Wing Attack","Air Cutter","Poison Fang","Cross Poison"],"note":"Dano estimado por segundo contra um alvo só (boss): 105,4."},"general":{"tier":"B","score":57.7}},
      "171": {"id":171,"name":"Lanturn","stats":{"hp":125,"atk":58,"def":58,"spa":76,"spd":76,"spe":67},"pve":{"tier":"A","score":78.1,"role":"mixed","priority":["spa","atk","spe"],"natures":["Mild","Rash","Quiet"],"moves":["Spark","Discharge","BubbleBeam","Hydro Pump"],"fillers":["BubbleBeam","Hydro Pump"],"note":"XP e ₽ por hora em hunts viáveis de Kanto a Sinnoh, em faixas de 25 níveis.","alts":[{"name":"Surf","reason":"área"},{"name":"Water Gun","reason":"área"},{"name":"Aqua Ring","reason":"cura"},{"name":"Take Down","reason":"cobertura"}],"targets":[{"types":["water","flying"]},{"types":["water"]},{"types":["normal","flying"]}]},"pvp":{"tier":"A","score":70.1,"role":"mixed","priority":["spa","atk","hp","def"],"natures":["Mild","Relaxed","Sassy"],"moves":["BubbleBeam","Spark","Thunder Wave","Aqua Ring"],"note":"Duelo de referência: 73,3/100 (perfil misto). Gen 3: UU; set \"Parafusion\" com 3/4 golpes por nível (faltam Thunderbolt).","smogon":{"tier":"UU","covered":3,"slots":4}},"boss":{"tier":"C","score":36.7,"role":"special","priority":["spa"],"natures":["Mild","Modest","Rash"],"moves":["Surf","BubbleBeam","Discharge","Hydro Pump"],"note":"Dano estimado por segundo contra um alvo só (boss): 92,5."},"general":{"tier":"B","score":61.6}},
      "178": {"id":178,"name":"Xatu","stats":{"hp":65,"atk":75,"def":70,"spa":95,"spd":70,"spe":95},"pve":{"tier":"A","score":73.2,"role":"mixed","priority":["spa","atk"],"natures":["Mild","Rash","Quiet"],"moves":["Psychic","Peck","Fly","Ominous Wind"],"fillers":["Ominous Wind"],"note":"XP e ₽ por hora em hunts viáveis de Kanto a Sinnoh, em faixas de 25 níveis.","alts":[{"name":"Wish","reason":"cura"},{"name":"Tailwind","reason":"reforço"},{"name":"Swift","reason":"cobertura"},{"name":"Confuse Ray","reason":"utilidade"}],"targets":[{"types":["poison","fighting"]},{"types":["bug"]},{"types":["water"]}]},"pvp":{"tier":"D","score":41.9,"role":"mixed","priority":["spa","atk","hp","spe"],"natures":["Quiet","Relaxed","Sassy"],"moves":["Peck","Psychic","Confuse Ray","Wish"],"note":"Duelo de referência: 42,4/100 (perfil misto). Gen 3: RU; set \"Baton Pass\" com 2/4 golpes por nível (faltam Baton Pass, Calm Mind).","smogon":{"tier":"RU","covered":2,"slots":4}},"boss":{"tier":"D","score":32.4,"role":"mixed","priority":["spa","atk","spe"],"natures":["Mild","Rash","Lonely"],"moves":["Peck","Psychic","Swift","Tailwind"],"note":"Dano estimado por segundo contra um alvo só (boss): 81,7, com golpe de reforço mantido ativo."},"general":{"tier":"C","score":49.2}},
      "181": {"id":181,"name":"Ampharos","stats":{"hp":90,"atk":75,"def":75,"spa":115,"spd":90,"spe":55},"pve":{"tier":"S","score":87.2,"role":"special","priority":["spa"],"natures":["Mild","Modest","Quiet"],"moves":["Discharge","Dazzling Gleam","Tackle","Swift"],"fillers":["Tackle","Swift"],"note":"XP e ₽ por hora em hunts viáveis de Kanto a Sinnoh, em faixas de 25 níveis.","alts":[{"name":"Strength","reason":"cobertura"},{"name":"Light Screen","reason":"utilidade"},{"name":"Thunder Wave","reason":"utilidade"},{"name":"Rock Smash","reason":"cobertura"}],"targets":[{"types":["water","flying"]},{"types":["normal","flying"]},{"types":["bug","flying"]}]},"pvp":{"tier":"B","score":63,"role":"special","priority":["spa","spe","hp"],"natures":["Timid","Modest","Naive"],"moves":["ThunderShock","Thunder","Discharge","Light Screen"],"note":"Duelo de referência: 67/100 (perfil especial). Gen 3: UU; set \"Focus Punch\" com 2/4 golpes por nível (faltam Focus Punch, Thunderbolt).","smogon":{"tier":"UU","covered":2,"slots":4}},"boss":{"tier":"C","score":41.4,"role":"special","priority":["spa","spe"],"natures":["Mild","Modest","Rash"],"moves":["ThunderShock","Thunder","Discharge","Dazzling Gleam"],"note":"Dano estimado por segundo contra um alvo só (boss): 104,2."},"general":{"tier":"A","score":63.9}},
      "182": {"id":182,"name":"Bellossom","stats":{"hp":75,"atk":80,"def":85,"spa":90,"spd":100,"spe":50},"pve":{"tier":"B","score":65,"role":"special","priority":["spa","atk","spe"],"natures":["Lonely","Naughty","Mild"],"moves":["Petal Dance","SolarBeam","Energy Ball","Magical Leaf"],"fillers":["SolarBeam","Energy Ball","Magical Leaf"],"note":"XP e ₽ por hora em hunts viáveis de Kanto a Sinnoh, em faixas de 25 níveis.","alts":[{"name":"Razor Leaf","reason":"área"},{"name":"Moonlight","reason":"cura"},{"name":"Moonblast","reason":"cobertura"},{"name":"Natural Gift","reason":"cobertura"}],"targets":[{"types":["rock","ground"]},{"types":["water"]},{"types":["ice","water"]}]},"pvp":{"tier":"A","score":70,"role":"special","priority":["spa","hp","def","spd"],"natures":["Bold","Calm","Modest"],"moves":["Petal Dance","Stun Spore","Moonlight","Magical Leaf"],"note":"Duelo de referência: 78,9/100 (perfil especial). Gen 3: NU; set \"Specially Defensive\" com 3/4 golpes por nível (faltam Giga Drain / Hidden Power Grass).","smogon":{"tier":"NU","covered":3,"slots":4}},"boss":{"tier":"B","score":48.6,"role":"special","priority":["spa"],"natures":["Mild","Modest","Rash"],"moves":["Petal Dance","Magical Leaf","Energy Ball","SolarBeam"],"fillers":["Magical Leaf","Energy Ball"],"note":"Dano estimado por segundo contra um alvo só (boss): 122,4.","alts":[{"name":"Moonlight","reason":"cura"},{"name":"Moonblast","reason":"cobertura"}]},"general":{"tier":"B","score":61.2}},
      "184": {"id":184,"name":"Azumarill","stats":{"hp":100,"atk":50,"def":80,"spa":50,"spd":80,"spe":50},"pve":{"tier":"C","score":45,"role":"special","priority":["spa","atk"],"natures":["Mild","Rash","Modest"],"moves":["Surf","BubbleBeam","Water Gun","Aqua Tail"],"fillers":["Water Gun"],"note":"XP e ₽ por hora em hunts viáveis de Kanto a Sinnoh, em faixas de 25 níveis.","alts":[{"name":"Play Rough","reason":"cobertura"},{"name":"Aqua Ring","reason":"cura"},{"name":"Dive","reason":"área"},{"name":"Defense Curl","reason":"reforço"}],"targets":[{"types":["fire"]},{"types":["ground","psychic"]},{"types":["dark"]}]},"pvp":{"tier":"C","score":53.9,"role":"mixed","priority":["spa","atk","hp","def"],"natures":["Quiet","Brave","Mild"],"moves":["Surf","Mud-Slap","Play Rough","Aqua Ring"],"note":"Duelo de referência: 59,9/100 (perfil misto). Gen 3: NU (sem Huge Power no jogo); set \"Choice Band\" com 1/4 golpes por nível (faltam Focus Punch, Return, Hidden Power Ghost).","smogon":{"tier":"NU","covered":1,"slots":4}},"boss":{"tier":"D","score":30.7,"role":"mixed","priority":["atk","spa","spe"],"natures":["Mild","Rash","Lonely"],"moves":["Surf","Play Rough","Waterfall","Rain Dance"],"note":"Dano estimado por segundo contra um alvo só (boss): 77,3, com golpe de reforço mantido ativo."},"general":{"tier":"C","score":43.2}},
      "185": {"id":185,"name":"Sudowoodo","stats":{"hp":70,"atk":100,"def":115,"spa":30,"spd":65,"spe":30},"pve":{"tier":"B","score":59.9,"role":"physical","priority":["atk"],"natures":["Adamant","Lonely","Naughty"],"moves":["Low Kick","Hammer Arm","Rock Slide","Rock Tomb"],"note":"XP e ₽ por hora em hunts viáveis de Kanto a Sinnoh, em faixas de 25 níveis.","targets":[{"types":["normal"]},{"types":["bug","flying"]},{"types":["rock","grass"]}]},"pvp":{"tier":"D","score":32.7,"role":"physical","priority":["atk","hp"],"natures":["Adamant","Brave","Naughty"],"moves":["Double-Edge","Faint Attack","Rock Throw","Wood Hammer"],"note":"Duelo de referência: 33,3/100 (perfil físico). Gen 3: NU; set \"Choice Band\" com 2/4 golpes por nível (faltam Earthquake, Focus Punch / Brick Break).","smogon":{"tier":"NU","covered":2,"slots":4}},"boss":{"tier":"C","score":36.5,"role":"physical","priority":["atk","spe"],"natures":["Adamant","Lonely","Naughty"],"moves":["Double-Edge","Hammer Arm","Wood Hammer","Rock Slide"],"fillers":["Hammer Arm"],"note":"Dano estimado por segundo contra um alvo só (boss): 91,9.","alts":[{"name":"Sucker Punch","reason":"cobertura"},{"name":"Low Kick","reason":"cobertura"},{"name":"Rock Throw","reason":"dano"},{"name":"Rock Tomb","reason":"dano"}]},"general":{"tier":"C","score":43}},
      "186": {"id":186,"name":"Politoed","stats":{"hp":90,"atk":75,"def":75,"spa":90,"spd":100,"spe":70},"pve":{"tier":"C","score":56.1,"role":"special","priority":["spa"],"natures":["Mild","Modest","Quiet"],"moves":["Surf","BubbleBeam","Water Gun","Hydro Pump"],"note":"XP e ₽ por hora em hunts viáveis de Kanto a Sinnoh, em faixas de 25 níveis.","targets":[{"types":["fighting"]},{"types":["fire"]},{"types":["steel","rock"]}]},"pvp":{"tier":"B","score":61.7,"role":"special","priority":["spa","hp","def","spd"],"natures":["Sassy","Relaxed","Calm"],"moves":["Surf","Body Slam","Hydro Pump","Hypnosis"],"note":"Duelo de referência: 66,9/100 (perfil especial). Gen 3: RU; set \"Special Attacker + Hypnosis\" com 2/4 golpes por nível (faltam Ice Beam, Hidden Power Grass / Counter).","smogon":{"tier":"RU","covered":2,"slots":4}},"boss":{"tier":"B","score":48.6,"role":"mixed","priority":["spa","atk"],"natures":["Mild","Quiet","Rash"],"moves":["Surf","BubbleBeam","Waterfall","Rain Dance"],"note":"Dano estimado por segundo contra um alvo só (boss): 122,3, com golpe de reforço mantido ativo."},"general":{"tier":"B","score":55.5}},
      "189": {"id":189,"name":"Jumpluff","stats":{"hp":75,"atk":55,"def":70,"spa":55,"spd":85,"spe":110},"pve":{"tier":"D","score":41,"role":"mixed","priority":["spa","atk"],"natures":["Lonely","Naughty","Mild"],"moves":["Bullet Seed","Energy Ball","Mega Drain","Bounce"],"note":"XP e ₽ por hora em hunts viáveis de Kanto a Sinnoh, em faixas de 25 níveis.","targets":[{"types":["water"]},{"types":["ground","psychic"]},{"types":["dark"]}]},"pvp":{"tier":"D","score":42,"role":"special","priority":["spa","hp","def"],"natures":["Sassy","Bold","Quiet"],"moves":["U-turn","Energy Ball","Fairy Wind","Stun Spore"],"note":"Duelo de referência: 43,2/100 (perfil especial). Gen 3: RUBL; set \"SubSeed\" com 2/4 golpes por nível (faltam Substitute, Encore).","smogon":{"tier":"RUBL","covered":2,"slots":4}},"boss":{"tier":"D","score":26.3,"role":"mixed","priority":["spa","atk"],"natures":["Mild","Rash","Lonely"],"moves":["Bullet Seed","Energy Ball","Mega Drain","Bounce"],"note":"Dano estimado por segundo contra um alvo só (boss): 66,2."},"general":{"tier":"D","score":36.4}},
      "192": {"id":192,"name":"Sunflora","stats":{"hp":75,"atk":75,"def":55,"spa":105,"spd":85,"spe":30},"pve":{"tier":"B","score":60.9,"role":"mixed","priority":["spa","atk"],"natures":["Mild","Rash","Lonely"],"moves":["Petal Dance","SolarBeam","Leaf Storm","Seed Bomb"],"fillers":["SolarBeam","Leaf Storm","Seed Bomb"],"note":"XP e ₽ por hora em hunts viáveis de Kanto a Sinnoh, em faixas de 25 níveis.","alts":[{"name":"Razor Leaf","reason":"área"},{"name":"Synthesis","reason":"cura"},{"name":"Growth","reason":"reforço"},{"name":"Pound","reason":"cobertura"}],"targets":[{"types":["rock"]},{"types":["water"]},{"types":["ice","water"]}]},"pvp":{"tier":"C","score":55.4,"role":"special","priority":["spa","hp","def","spd"],"natures":["Bold","Relaxed","Calm"],"moves":["Petal Dance","Synthesis","Leaf Storm","SolarBeam"],"fillers":["Leaf Storm","SolarBeam"],"note":"Duelo de referência: 63,9/100 (perfil especial). Gen 3: ZU; set \"Bulky\" com 3/4 golpes por nível (faltam Hidden Power Ice).","alts":[{"name":"Pound","reason":"cobertura"},{"name":"Cut","reason":"cobertura"},{"name":"Energy Ball","reason":"dano"},{"name":"Seed Bomb","reason":"dano"}],"smogon":{"tier":"ZU","covered":3,"slots":4}},"boss":{"tier":"A","score":65.7,"role":"special","priority":["spa"],"natures":["Mild","Modest","Rash"],"moves":["Petal Dance","Energy Ball","SolarBeam","Growth"],"fillers":["Energy Ball"],"note":"Dano estimado por segundo contra um alvo só (boss): 165,4, com golpe de reforço mantido ativo.","alts":[{"name":"Synthesis","reason":"cura"},{"name":"Pound","reason":"cobertura"},{"name":"Cut","reason":"cobertura"},{"name":"GrassWhistle","reason":"utilidade"}]},"general":{"tier":"B","score":60.7}},
      "195": {"id":195,"name":"Quagsire","stats":{"hp":95,"atk":85,"def":85,"spa":65,"spd":65,"spe":35},"pve":{"tier":"A","score":74.2,"role":"mixed","priority":["spa","atk"],"natures":["Mild","Rash","Lonely"],"moves":["Earthquake","Mud Shot","Slam","Amnesia"],"fillers":["Mud Shot","Slam","Amnesia"],"note":"XP e ₽ por hora em hunts viáveis de Kanto a Sinnoh, em faixas de 25 níveis.","alts":[{"name":"Surf","reason":"área"},{"name":"Waterfall","reason":"cobertura"},{"name":"Strength","reason":"cobertura"},{"name":"Yawn","reason":"utilidade"}],"targets":[{"types":["rock","steel"]},{"types":["poison","fighting"]},{"types":["water"]}]},"pvp":{"tier":"C","score":55.1,"role":"mixed","priority":["atk","spa","hp","def"],"natures":["Hasty","Mild","Naive"],"moves":["Amnesia","Waterfall","Mud Bomb","Mud Shot"],"note":"Duelo de referência: 55,2/100 (perfil misto). Gen 3: UU; set \"Counter\" com 3/4 golpes por nível (faltam Counter).","smogon":{"tier":"UU","covered":3,"slots":4}},"boss":{"tier":"C","score":37.1,"role":"mixed","priority":["atk","spa","spe"],"natures":["Lonely","Naughty","Mild"],"moves":["Waterfall","Surf","Rain Dance","Earthquake"],"note":"Dano estimado por segundo contra um alvo só (boss): 93,5, com golpe de reforço mantido ativo."},"general":{"tier":"B","score":55.5}},
      "196": {"id":196,"name":"Espeon","stats":{"hp":65,"atk":65,"def":60,"spa":130,"spd":95,"spe":110},"pve":{"tier":"A","score":80.2,"role":"special","priority":["spa"],"natures":["Mild","Rash","Modest"],"moves":["Psychic","Psybeam","Take Down","Swift"],"fillers":["Psybeam","Take Down","Swift"],"note":"XP e ₽ por hora em hunts viáveis de Kanto a Sinnoh, em faixas de 25 níveis.","alts":[{"name":"Last Resort","reason":"cobertura"},{"name":"Morning Sun","reason":"cura"},{"name":"Trump Card","reason":"cobertura"},{"name":"Sand-Attack","reason":"utilidade"}],"targets":[{"types":["poison","fighting"]},{"types":["grass","poison"]},{"types":["rock","grass"]}]},"pvp":{"tier":"B","score":60.8,"role":"special","priority":["spa","def"],"natures":["Bold","Modest","Quiet"],"moves":["Psybeam","Psychic","Sand-Attack","Morning Sun"],"note":"Duelo de referência: 62/100 (perfil especial). Gen 3: UUBL; set \"EspyJump\" com 2/4 golpes por nível (faltam Calm Mind, Substitute).","smogon":{"tier":"UUBL","covered":2,"slots":4}},"boss":{"tier":"B","score":52.7,"role":"special","priority":["spa"],"natures":["Mild","Rash","Modest"],"moves":["Psybeam","Psychic","Take Down","Swift"],"note":"Dano estimado por segundo contra um alvo só (boss): 132,8."},"general":{"tier":"A","score":64.6}},
      "197": {"id":197,"name":"Umbreon","stats":{"hp":95,"atk":65,"def":110,"spa":60,"spd":130,"spe":65},"pve":{"tier":"C","score":45.1,"role":"physical","priority":["atk","spe","spa"],"natures":["Hasty","Naive","Mild"],"moves":["Bite","Faint Attack","Dark Pulse","Assurance"],"fillers":["Dark Pulse"],"note":"XP e ₽ por hora em hunts viáveis de Kanto a Sinnoh, em faixas de 25 níveis.","alts":[{"name":"Last Resort","reason":"cobertura"},{"name":"Moonlight","reason":"cura"},{"name":"Trump Card","reason":"cobertura"},{"name":"Confuse Ray","reason":"utilidade"}],"targets":[{"types":["ghost"]},{"types":["psychic"]},{"types":["ghost","flying"]}]},"pvp":{"tier":"A","score":71,"role":"physical","priority":["atk","hp","spd","def"],"natures":["Lax","Naive","Careful"],"moves":["Bite","Growl","Moonlight","Screech"],"note":"Duelo de referência: 75,1/100 (perfil físico). Gen 3: UUBL; set \"Mean Look + Baton Pass\" com 3/4 golpes por nível (faltam Taunt).","smogon":{"tier":"UUBL","covered":3,"slots":4}},"boss":{"tier":"D","score":31.2,"role":"mixed","priority":["atk","spa","spe"],"natures":["Lonely","Naughty","Hasty"],"moves":["Bite","Assurance","Dark Pulse","Last Resort"],"note":"Dano estimado por segundo contra um alvo só (boss): 78,6."},"general":{"tier":"C","score":49.1}},
      "199": {"id":199,"name":"Slowking","stats":{"hp":95,"atk":75,"def":80,"spa":100,"spd":110,"spe":30},"pve":{"tier":"A","score":69,"role":"special","priority":["spa"],"natures":["Mild","Modest","Quiet"],"moves":["Power Gem","Psychic","Water Gun","Zen Headbutt"],"fillers":["Water Gun"],"note":"XP e ₽ por hora em hunts viáveis de Kanto a Sinnoh, em faixas de 25 níveis.","alts":[{"name":"Dive","reason":"área"},{"name":"Trump Card","reason":"cobertura"},{"name":"Headbutt","reason":"cobertura"},{"name":"Curse","reason":"reforço"}],"targets":[{"types":["poison","fighting"]},{"types":["bug","flying"]},{"types":["bug"]}]},"pvp":{"tier":"A","score":66.8,"role":"special","priority":["spa","hp","def","spe"],"natures":["Bold","Relaxed","Timid"],"moves":["Surf","Nasty Plot","Psychic","Power Gem"],"fillers":["Power Gem"],"note":"Duelo de referência: 71,8/100 (perfil especial). Gen 3: UU; set \"Calm Mind\" com 2/4 golpes por nível (faltam Calm Mind, Rest).","alts":[{"name":"Trump Card","reason":"cobertura"},{"name":"Headbutt","reason":"cobertura"},{"name":"Yawn","reason":"utilidade"},{"name":"Zen Headbutt","reason":"dano"}],"smogon":{"tier":"UU","covered":2,"slots":4}},"boss":{"tier":"A","score":56.8,"role":"special","priority":["spa","spe"],"natures":["Mild","Modest","Rash"],"moves":["Surf","Nasty Plot","Psychic","Water Gun"],"note":"Dano estimado por segundo contra um alvo só (boss): 143,1, com golpe de reforço mantido ativo."},"general":{"tier":"A","score":64.2}},
      "201": {"id":201,"name":"Unown","stats":{"hp":48,"atk":72,"def":48,"spa":72,"spd":48,"spe":48},"pve":{"tier":"D","score":0,"role":"support","priority":["hp","def","spd"],"natures":[],"moves":["Hidden Power"],"note":"Os golpes naturais não causam dano mensurável (Transform, Sketch, Counter ou Present), então a nota fica em zero."},"pvp":{"tier":"D","score":1.9,"role":"support","priority":["hp","def","spd"],"natures":[],"moves":["Hidden Power"],"note":"Os golpes naturais não causam dano mensurável (Transform, Sketch, Counter ou Present), então a nota fica em zero.","smogon":{"tier":"ZU","covered":0,"slots":1}},"boss":{"tier":"D","score":0,"role":"support","priority":["hp","def","spd"],"natures":[],"moves":["Hidden Power"],"note":"Os golpes naturais não causam dano mensurável (Transform, Sketch, Counter ou Present), então a nota fica em zero."},"general":{"tier":"D","score":0.6}},
      "202": {"id":202,"name":"Wobbuffet","stats":{"hp":190,"atk":33,"def":58,"spa":33,"spd":58,"spe":33},"pve":{"tier":"D","score":0,"role":"support","priority":["hp","def","spd"],"natures":[],"moves":["Safeguard","Charm","Encore"],"note":"Os golpes naturais não causam dano mensurável (Transform, Sketch, Counter ou Present), então a nota fica em zero."},"pvp":{"tier":"D","score":14.4,"role":"support","priority":["hp","def","spd"],"natures":[],"moves":["Safeguard","Charm","Encore"],"note":"Os golpes naturais não causam dano mensurável (Transform, Sketch, Counter ou Present), então a nota fica em zero.","smogon":{"tier":"UU","covered":4,"slots":4}},"boss":{"tier":"D","score":0,"role":"support","priority":["hp","def","spd"],"natures":[],"moves":["Safeguard","Charm","Encore"],"note":"Os golpes naturais não causam dano mensurável (Transform, Sketch, Counter ou Present), então a nota fica em zero."},"general":{"tier":"D","score":4.8}},
      "203": {"id":203,"name":"Girafarig","stats":{"hp":70,"atk":80,"def":65,"spa":90,"spd":65,"spe":85},"pve":{"tier":"C","score":55.4,"role":"mixed","priority":["atk","spa","spe"],"natures":["Hasty","Naive","Mild"],"moves":["Psybeam","Stomp","Zen Headbutt","Confusion"],"note":"XP e ₽ por hora em hunts viáveis de Kanto a Sinnoh, em faixas de 25 níveis.","targets":[{"types":["fighting"]},{"types":["poison","fighting"]},{"types":["ground","psychic"]}]},"pvp":{"tier":"C","score":52.7,"role":"mixed","priority":["spa","atk","hp","def"],"natures":["Relaxed","Sassy","Quiet"],"moves":["Agility","Swift","Psybeam","Crunch"],"note":"Duelo de referência: 55,1/100 (perfil misto). Gen 3: UU; set \"WishPasser\" com 2/4 golpes por nível (faltam Wish, Substitute).","smogon":{"tier":"UU","covered":2,"slots":4}},"boss":{"tier":"C","score":41.3,"role":"mixed","priority":["atk","spa"],"natures":["Brave","Lonely","Naughty"],"moves":["Agility","Zen Headbutt","Stomp","Psybeam"],"note":"Dano estimado por segundo contra um alvo só (boss): 104,1, com golpe de reforço mantido ativo."},"general":{"tier":"C","score":49.8}},
      "205": {"id":205,"name":"Forretress","stats":{"hp":75,"atk":90,"def":140,"spa":60,"spd":60,"spe":40},"pve":{"tier":"D","score":40.4,"role":"physical","priority":["atk"],"natures":["Adamant","Lonely","Naughty"],"moves":["Bug Bite","Strength","Payback","Mirror Shot"],"note":"XP e ₽ por hora em hunts viáveis de Kanto a Sinnoh, em faixas de 25 níveis.","targets":[{"types":["grass","ice"]},{"types":["electric"]},{"types":["grass"]}]},"pvp":{"tier":"C","score":52.9,"role":"mixed","priority":["atk","spa","hp","spd"],"natures":["Lax","Naughty","Rash"],"moves":["Strength","Payback","Natural Gift","Mirror Shot"],"fillers":["Natural Gift"],"note":"Duelo de referência: 45,9/100 (perfil misto). Gen 3: OU; set \"Standard\" com 4/4 golpes por nível.","alts":[{"name":"Rock Smash","reason":"cobertura"},{"name":"Swift","reason":"dano"},{"name":"Tackle","reason":"dano"}],"smogon":{"tier":"OU","covered":4,"slots":4}},"boss":{"tier":"D","score":31.7,"role":"physical","priority":["atk"],"natures":["Adamant","Lonely","Naughty"],"moves":["Bug Bite","Double-Edge","Gyro Ball","Protect"],"fillers":["Gyro Ball","Protect"],"note":"Dano estimado por segundo contra um alvo só (boss): 79,8.","alts":[{"name":"Payback","reason":"cobertura"},{"name":"Take Down","reason":"dano"},{"name":"Strength","reason":"dano"}]},"general":{"tier":"D","score":41.7}},
      "206": {"id":206,"name":"Dunsparce","stats":{"hp":100,"atk":70,"def":70,"spa":65,"spd":65,"spe":45},"pve":{"tier":"D","score":26.2,"role":"physical","priority":["atk","spe"],"natures":["Brave","Quiet","Relaxed"],"moves":["AncientPower","Strength","Rollout","Dig"],"note":"XP e ₽ por hora em hunts viáveis de Kanto a Sinnoh, em faixas de 25 níveis.","targets":[{"types":["bug","flying"]},{"types":["water"]},{"types":["bug","ghost"]}]},"pvp":{"tier":"D","score":39,"role":"physical","priority":["atk","hp"],"natures":["Adamant","Brave","Impish"],"moves":["Roost","Strength","Pursuit","Screech"],"note":"Duelo de referência: 44,1/100 (perfil físico). Gen 3: PUBL; set \"Paraflinch\" com 0/4 golpes por nível (faltam Headbutt, Thunder Wave / Body Slam, Shadow Ball, Rock Slide).","smogon":{"tier":"PUBL","covered":0,"slots":4}},"boss":{"tier":"D","score":33.3,"role":"physical","priority":["atk","spe"],"natures":["Lonely","Naughty","Adamant"],"moves":["Take Down","Strength","AncientPower","Roost"],"fillers":["Roost"],"note":"Dano estimado por segundo contra um alvo só (boss): 84.","alts":[{"name":"Defense Curl","reason":"reforço"},{"name":"Yawn","reason":"utilidade"},{"name":"Glare","reason":"utilidade"}]},"general":{"tier":"D","score":32.8}},
      "208": {"id":208,"name":"Steelix","stats":{"hp":75,"atk":85,"def":200,"spa":55,"spd":65,"spe":30},"pve":{"tier":"D","score":39.3,"role":"physical","priority":["atk","spe"],"natures":["Adamant","Lonely","Naughty"],"moves":["Iron Tail","Stone Edge","Rock Tomb","Rock Throw"],"note":"XP e ₽ por hora em hunts viáveis de Kanto a Sinnoh, em faixas de 25 níveis.","targets":[{"types":["grass","ice"]},{"types":["bug","flying"]},{"types":["water"]}]},"pvp":{"tier":"A","score":67.4,"role":"physical","priority":["atk","hp","spd","def"],"natures":["Careful","Impish","Gentle"],"moves":["Iron Tail","Crunch","Rock Polish","Stone Edge"],"note":"Duelo de referência: 71,6/100 (perfil físico). Gen 3: UUBL; set \"Choice Band\" com 2/4 golpes por nível (faltam Earthquake, Explosion).","smogon":{"tier":"UUBL","covered":2,"slots":4}},"boss":{"tier":"C","score":34.8,"role":"physical","priority":["atk","spe"],"natures":["Adamant","Lonely","Naughty"],"moves":["Iron Tail","Double-Edge","Rock Polish","Crunch"],"note":"Dano estimado por segundo contra um alvo só (boss): 87,7, com golpe de reforço mantido ativo."},"general":{"tier":"C","score":47.2}},
      "210": {"id":210,"name":"Granbull","stats":{"hp":90,"atk":120,"def":75,"spa":60,"spd":60,"spe":45},"pve":{"tier":"C","score":43.8,"role":"physical","priority":["atk","spe"],"natures":["Hasty","Jolly","Naive"],"moves":["Strength","Ice Fang","Play Rough","Crunch"],"note":"XP e ₽ por hora em hunts viáveis de Kanto a Sinnoh, em faixas de 25 níveis.","targets":[{"types":["fighting"]},{"types":["dragon","ground"]},{"types":["bug"]}]},"pvp":{"tier":"C","score":53.7,"role":"physical","priority":["atk","hp","def","spd"],"natures":["Impish","Careful","Jolly"],"moves":["Play Rough","Crunch","Charm","Payback"],"note":"Duelo de referência: 60,5/100 (perfil físico). Gen 3: UU; set \"Offensive Utility\" com 0/4 golpes por nível (faltam Return / Body Slam, Focus Punch / Earthquake, Shadow Ball, Heal Bell / Rest).","smogon":{"tier":"UU","covered":0,"slots":4}},"boss":{"tier":"C","score":40.7,"role":"physical","priority":["atk","spe"],"natures":["Adamant","Lonely","Naughty"],"moves":["Crunch","Take Down","Play Rough","Payback"],"fillers":["Crunch"],"note":"Dano estimado por segundo contra um alvo só (boss): 102,6.","alts":[{"name":"Thunder Fang","reason":"cobertura"},{"name":"Ice Fang","reason":"cobertura"},{"name":"Headbutt","reason":"dano"},{"name":"Bite","reason":"dano"}]},"general":{"tier":"C","score":46.1}},
      "211": {"id":211,"name":"Qwilfish","stats":{"hp":65,"atk":95,"def":75,"spa":55,"spd":55,"spe":85},"pve":{"tier":"B","score":61.3,"role":"mixed","priority":["spa","atk","spe"],"natures":["Mild","Rash","Hasty"],"moves":["Surf","Poison Jab","Dive","Aqua Tail"],"note":"XP e ₽ por hora em hunts viáveis de Kanto a Sinnoh, em faixas de 25 níveis.","targets":[{"types":["fighting"]},{"types":["normal"]},{"types":["bug","flying"]}]},"pvp":{"tier":"C","score":55.7,"role":"physical","priority":["atk","hp","spd"],"natures":["Adamant","Brave","Naughty"],"moves":["Poison Jab","Waterfall","Aqua Tail","Dive"],"note":"Duelo de referência: 57,6/100 (perfil físico). Gen 3: UU; set \"Spiker\" com 2/4 golpes por nível (faltam Sludge Bomb, Destiny Bond / Self-Destruct).","smogon":{"tier":"UU","covered":2,"slots":4}},"boss":{"tier":"B","score":47.4,"role":"physical","priority":["atk"],"natures":["Adamant","Lonely","Naughty"],"moves":["Poison Jab","Take Down","Waterfall","Aqua Tail"],"note":"Dano estimado por segundo contra um alvo só (boss): 119,5."},"general":{"tier":"B","score":54.8}},
      "212": {"id":212,"name":"Scizor","stats":{"hp":70,"atk":130,"def":100,"spa":55,"spd":80,"spe":65},"pve":{"tier":"B","score":66.5,"role":"physical","priority":["atk"],"natures":["Adamant","Lonely","Naughty"],"moves":["X-Scissor","Wing Attack","Iron Head","Night Slash"],"fillers":["Night Slash"],"note":"XP e ₽ por hora em hunts viáveis de Kanto a Sinnoh, em faixas de 25 níveis.","alts":[{"name":"Agility","reason":"reforço"},{"name":"Swords Dance","reason":"reforço"},{"name":"Metal Claw","reason":"dano"},{"name":"Bullet Punch","reason":"dano"}],"targets":[{"types":["grass","poison"]},{"types":["grass","ice"]},{"types":["normal"]}]},"pvp":{"tier":"S","score":80.2,"role":"physical","priority":["atk","hp","spd","def"],"natures":["Careful","Sassy","Impish"],"moves":["Swords Dance","Iron Head","Night Slash","X-Scissor"],"fillers":["Night Slash"],"note":"Duelo de referência: 87,4/100 (perfil físico). Gen 3: UUBL; set \"Swords Dance\" com 2/4 golpes por nível (faltam Silver Wind, Hidden Power Rock).","alts":[{"name":"Razor Wind","reason":"cobertura"},{"name":"Air Slash","reason":"cobertura"},{"name":"Metal Claw","reason":"dano"},{"name":"Bullet Punch","reason":"dano"}],"smogon":{"tier":"UUBL","covered":2,"slots":4}},"boss":{"tier":"S","score":100,"role":"physical","priority":["atk","spe"],"natures":["Adamant","Lonely","Naughty"],"moves":["Metal Claw","Swords Dance","Iron Head","Agility"],"note":"Dano estimado por segundo contra um alvo só (boss): 251,9, com golpe de reforço mantido ativo."},"general":{"tier":"S","score":82.2}},
      "213": {"id":213,"name":"Shuckle","stats":{"hp":20,"atk":10,"def":230,"spa":10,"spd":230,"spe":5},"pve":{"tier":"D","score":7.7,"role":"physical","priority":["atk"],"natures":["Adamant","Brave","Lonely"],"moves":["Bug Bite","Constrict","Wrap","Mud-Slap"],"fillers":["Constrict","Wrap","Mud-Slap"],"note":"XP e ₽ por hora em hunts viáveis de Kanto a Sinnoh, em faixas de 25 níveis.","alts":[{"name":"Rest","reason":"cura"},{"name":"Withdraw","reason":"reforço"},{"name":"Strength","reason":"cobertura"},{"name":"Rock Smash","reason":"cobertura"}],"targets":[{"types":["ground","psychic"]},{"types":["bug","ghost"]},{"types":["psychic"]}]},"pvp":{"tier":"D","score":12.9,"role":"physical","priority":["atk"],"natures":["Adamant","Brave","Lonely"],"moves":["Bug Bite","Rest","Constrict","Wrap"],"fillers":["Constrict","Wrap"],"note":"Duelo de referência: 9,7/100 (perfil físico). Gen 3: PU; set \"Mixed Wall\" com 3/4 golpes por nível (faltam Toxic).","alts":[{"name":"Strength","reason":"cobertura"},{"name":"Mud-Slap","reason":"cobertura"}],"smogon":{"tier":"PU","covered":3,"slots":4}},"boss":{"tier":"D","score":5.8,"role":"physical","priority":["atk"],"natures":["Adamant","Brave","Lonely"],"moves":["Bug Bite","Constrict","Wrap","Mud-Slap"],"fillers":["Constrict","Wrap","Mud-Slap"],"note":"Dano estimado por segundo contra um alvo só (boss): 14,5.","alts":[{"name":"Rest","reason":"cura"},{"name":"Withdraw","reason":"reforço"},{"name":"Strength","reason":"cobertura"},{"name":"Rock Smash","reason":"cobertura"}]},"general":{"tier":"D","score":8.8}},
      "214": {"id":214,"name":"Heracross","stats":{"hp":80,"atk":125,"def":75,"spa":40,"spd":95,"spe":85},"pve":{"tier":"C","score":54.6,"role":"physical","priority":["atk","spe"],"natures":["Adamant","Lonely","Naughty"],"moves":["Brick Break","Megahorn","Aerial Ace","Close Combat"],"note":"XP e ₽ por hora em hunts viáveis de Kanto a Sinnoh, em faixas de 25 níveis.","targets":[{"types":["grass","ice"]},{"types":["grass"]},{"types":["normal"]}]},"pvp":{"tier":"A","score":73.2,"role":"physical","priority":["atk","hp","def","spd"],"natures":["Impish","Relaxed","Careful"],"moves":["Brick Break","Megahorn","Leer","Close Combat"],"fillers":["Megahorn"],"note":"Duelo de referência: 73,2/100 (perfil físico). Gen 3: OU; set \"Standard\" com 3/4 golpes por nível (faltam Rock Slide).","alts":[{"name":"Take Down","reason":"cobertura"},{"name":"Night Slash","reason":"cobertura"},{"name":"Rock Smash","reason":"dano"}],"smogon":{"tier":"OU","covered":3,"slots":4}},"boss":{"tier":"A","score":64.7,"role":"physical","priority":["atk"],"natures":["Adamant","Lonely","Naughty"],"moves":["Brick Break","Take Down","Megahorn","Close Combat"],"note":"Dano estimado por segundo contra um alvo só (boss): 163."},"general":{"tier":"A","score":64.2}},
      "217": {"id":217,"name":"Ursaring","stats":{"hp":90,"atk":130,"def":75,"spa":75,"spd":75,"spe":55},"pve":{"tier":"B","score":68.3,"role":"physical","priority":["atk"],"natures":["Adamant","Lonely","Naughty"],"moves":["Thrash","Slash","Scratch","Hammer Arm"],"fillers":["Slash","Scratch","Hammer Arm"],"note":"XP e ₽ por hora em hunts viáveis de Kanto a Sinnoh, em faixas de 25 níveis.","alts":[{"name":"Rest","reason":"cura"},{"name":"Play Rough","reason":"cobertura"},{"name":"Faint Attack","reason":"cobertura"},{"name":"Swift","reason":"dano"}],"targets":[{"types":["normal"]},{"types":["fighting"]},{"types":["electric"]}]},"pvp":{"tier":"S","score":78.4,"role":"physical","priority":["atk","hp","spd","def"],"natures":["Careful","Sassy","Impish"],"moves":["Thrash","Leer","Hammer Arm","Slash"],"fillers":["Hammer Arm","Slash"],"note":"Duelo de referência: 90,7/100 (perfil físico). Gen 3: UUBL; set \"Choice Band\" com 0/4 golpes por nível (faltam Return, Earthquake, Hidden Power Ghost, Focus Punch / Sleep Talk).","alts":[{"name":"Rest","reason":"cura"},{"name":"Play Rough","reason":"cobertura"},{"name":"Faint Attack","reason":"cobertura"},{"name":"Swift","reason":"dano"}],"smogon":{"tier":"UUBL","covered":0,"slots":4}},"boss":{"tier":"S","score":79.3,"role":"physical","priority":["atk"],"natures":["Adamant","Lonely","Naughty"],"moves":["Thrash","Rest","Leer","Fake Tears"],"fillers":["Rest","Leer","Fake Tears"],"note":"Dano estimado por segundo contra um alvo só (boss): 199,7.","alts":[{"name":"Play Rough","reason":"cobertura"},{"name":"Slash","reason":"dano"},{"name":"Strength","reason":"dano"}]},"general":{"tier":"S","score":75.3}},
      "219": {"id":219,"name":"Magcargo","stats":{"hp":50,"atk":50,"def":120,"spa":80,"spd":80,"spe":30},"pve":{"tier":"B","score":67.2,"role":"special","priority":["spa"],"natures":["Mild","Modest","Quiet"],"moves":["Lava Plume","Earth Power","AncientPower","Rock Slide"],"fillers":["AncientPower","Rock Slide"],"note":"XP e ₽ por hora em hunts viáveis de Kanto a Sinnoh, em faixas de 25 níveis.","alts":[{"name":"Smog","reason":"área"},{"name":"Rock Throw","reason":"cobertura"},{"name":"Harden","reason":"reforço"},{"name":"Amnesia","reason":"reforço"}],"targets":[{"types":["grass","ice"]},{"types":["electric"]},{"types":["bug"]}]},"pvp":{"tier":"D","score":40,"role":"special","priority":["spa","hp"],"natures":["Quiet","Modest","Mild"],"moves":["Flamethrower","Lava Plume","Amnesia","Earth Power"],"note":"Duelo de referência: 45,8/100 (perfil especial). Gen 3: ZU; set \"Specially Defensive\" com 2/4 golpes por nível (faltam Rest, Sleep Talk).","smogon":{"tier":"ZU","covered":2,"slots":4}},"boss":{"tier":"D","score":29.6,"role":"special","priority":["spa","spe"],"natures":["Mild","Modest","Rash"],"moves":["Flamethrower","Lava Plume","Earth Power","AncientPower"],"note":"Dano estimado por segundo contra um alvo só (boss): 74,5."},"general":{"tier":"C","score":45.6}},
      "222": {"id":222,"name":"Corsola","stats":{"hp":55,"atk":55,"def":85,"spa":65,"spd":85,"spe":35},"pve":{"tier":"C","score":50.7,"role":"special","priority":["spa"],"natures":["Mild","Modest","Rash"],"moves":["Surf","Rock Blast","Power Gem","Earth Power"],"note":"XP e ₽ por hora em hunts viáveis de Kanto a Sinnoh, em faixas de 25 níveis.","targets":[{"types":["fire"]},{"types":["bug","flying"]},{"types":["steel","rock"]}]},"pvp":{"tier":"D","score":26.7,"role":"special","priority":["spa","hp","spd","def"],"natures":["Calm","Brave","Relaxed"],"moves":["Surf","Harden","Mud-Slap","Recover"],"note":"Duelo de referência: 27,7/100 (perfil especial). Gen 3: ZU; set \"Calm Mind\" com 3/4 golpes por nível (faltam Calm Mind).","smogon":{"tier":"ZU","covered":3,"slots":4}},"boss":{"tier":"D","score":26.3,"role":"special","priority":["spa","spe"],"natures":["Mild","Rash","Modest"],"moves":["Surf","BubbleBeam","Rock Blast","Power Gem"],"note":"Dano estimado por segundo contra um alvo só (boss): 66,2."},"general":{"tier":"D","score":34.6}},
      "224": {"id":224,"name":"Octillery","stats":{"hp":75,"atk":105,"def":75,"spa":105,"spd":75,"spe":45},"pve":{"tier":"C","score":57.2,"role":"special","priority":["spa","spe"],"natures":["Mild","Modest","Rash"],"moves":["Surf","BubbleBeam","Water Gun","Dive"],"note":"XP e ₽ por hora em hunts viáveis de Kanto a Sinnoh, em faixas de 25 níveis.","targets":[{"types":["fighting"]},{"types":["fire"]},{"types":["rock","steel"]}]},"pvp":{"tier":"C","score":52.3,"role":"mixed","priority":["spa","atk","hp","def"],"natures":["Lax","Gentle","Mild"],"moves":["Surf","Waterfall","Dive","Mud-Slap"],"fillers":["Mud-Slap"],"note":"Duelo de referência: 56,7/100 (perfil misto). Gen 3: NU; set \"Baton Pass Receiver\" com 2/4 golpes por nível (faltam Hidden Power Electric, Substitute).","alts":[{"name":"Constrict","reason":"cobertura"},{"name":"Octazooka","reason":"dano"}],"smogon":{"tier":"NU","covered":2,"slots":4}},"boss":{"tier":"B","score":44.7,"role":"mixed","priority":["spa","atk","spe"],"natures":["Mild","Rash","Hasty"],"moves":["Surf","BubbleBeam","Waterfall","Gunk Shot"],"fillers":["Gunk Shot"],"note":"Dano estimado por segundo contra um alvo só (boss): 112,6.","alts":[{"name":"Ice Beam","reason":"cobertura"},{"name":"Wring Out","reason":"cobertura"},{"name":"Octazooka","reason":"dano"},{"name":"Water Gun","reason":"dano"}]},"general":{"tier":"C","score":51.4}},
      "225": {"id":225,"name":"Delibird","stats":{"hp":45,"atk":55,"def":45,"spa":65,"spd":45,"spe":75},"pve":{"tier":"D","score":7.9,"role":"mixed","priority":["atk","spa"],"natures":["Brave","Lonely","Naughty"],"moves":["Fly","Mud-Slap","Swift"],"fillers":["Swift"],"note":"XP e ₽ por hora em hunts viáveis de Kanto a Sinnoh, em faixas de 25 níveis.","warn":["Só 3 golpes: a espécie não tem outros golpes por nível (HMs e TMs só entram quando rendem)."],"targets":[{"types":["bug","ghost"]},{"types":["ground","psychic"]},{"types":["bug","water"]}]},"pvp":{"tier":"D","score":7.6,"role":"special","priority":["spa"],"natures":["Mild","Modest","Rash"],"moves":["Swift","Mud-Slap","Fly"],"note":"Duelo de referência: 6,8/100 (perfil especial). Gen 3: ZU; set \"Substitute + 3 Attacks\" com 0/4 golpes por nível (faltam Substitute, Aerial Ace, Ice Beam, Hidden Power Ground).","warn":["Só 3 golpes: a espécie não tem outros golpes por nível (HMs e TMs só entram quando rendem)."],"smogon":{"tier":"ZU","covered":0,"slots":4}},"boss":{"tier":"D","score":11.6,"role":"mixed","priority":["spa","atk"],"natures":["Mild","Quiet","Rash"],"moves":["Swift","Fly","Mud-Slap"],"note":"Dano estimado por segundo contra um alvo só (boss): 29,1.","warn":["Só 3 golpes: a espécie não tem outros golpes por nível (HMs e TMs só entram quando rendem)."]},"general":{"tier":"D","score":9}},
      "226": {"id":226,"name":"Mantine","stats":{"hp":65,"atk":40,"def":70,"spa":80,"spd":140,"spe":70},"pve":{"tier":"C","score":54.1,"role":"special","priority":["spa"],"natures":["Mild","Modest","Quiet"],"moves":["Surf","Water Pulse","Wing Attack","Bounce"],"note":"XP e ₽ por hora em hunts viáveis de Kanto a Sinnoh, em faixas de 25 níveis.","targets":[{"types":["fighting"]},{"types":["fire"]},{"types":["bug","flying"]}]},"pvp":{"tier":"C","score":54.8,"role":"special","priority":["spa","def"],"natures":["Bold","Timid","Modest"],"moves":["Surf","BubbleBeam","Aqua Ring","Supersonic"],"note":"Duelo de referência: 61/100 (perfil especial). Gen 3: RU; set \"Hazer\" com 1/4 golpes por nível (faltam Ice Beam, Haze, Toxic).","smogon":{"tier":"RU","covered":1,"slots":4}},"boss":{"tier":"C","score":35.4,"role":"special","priority":["spa"],"natures":["Mild","Rash","Modest"],"moves":["Surf","BubbleBeam","Water Pulse","Bounce"],"note":"Dano estimado por segundo contra um alvo só (boss): 89,2."},"general":{"tier":"C","score":48.1}},
      "227": {"id":227,"name":"Skarmory","stats":{"hp":65,"atk":80,"def":140,"spa":40,"spd":70,"spe":70},"pve":{"tier":"C","score":52.4,"role":"mixed","priority":["atk","spa"],"natures":["Mild","Rash","Hasty"],"moves":["Air Slash","Fly","Peck","Night Slash"],"note":"XP e ₽ por hora em hunts viáveis de Kanto a Sinnoh, em faixas de 25 níveis.","targets":[{"types":["fighting"]},{"types":["poison","fighting"]},{"types":["bug","flying"]}]},"pvp":{"tier":"A","score":71.5,"role":"physical","priority":["atk","hp","spd","def"],"natures":["Careful","Impish","Adamant"],"moves":["Steel Wing","Peck","Leer","Agility"],"note":"Duelo de referência: 76,8/100 (perfil físico). Gen 3: UU (sem Spikes nem troca no duelo); set \"Defensive Spikes\" com 2/4 golpes por nível (faltam Whirlwind / Roar, Toxic / Taunt).","smogon":{"tier":"UU","covered":2,"slots":4}},"boss":{"tier":"D","score":33,"role":"physical","priority":["atk","spe"],"natures":["Adamant","Lonely","Naughty"],"moves":["Steel Wing","Peck","Slash","Agility"],"note":"Dano estimado por segundo contra um alvo só (boss): 83,2, com golpe de reforço mantido ativo."},"general":{"tier":"C","score":52.3}},
      "229": {"id":229,"name":"Houndoom","stats":{"hp":75,"atk":90,"def":50,"spa":110,"spd":80,"spe":95},"pve":{"tier":"B","score":63.9,"role":"special","priority":["spa","spe"],"natures":["Mild","Rash","Modest"],"moves":["Flamethrower","Bite","Faint Attack","Fire Fang"],"note":"XP e ₽ por hora em hunts viáveis de Kanto a Sinnoh, em faixas de 25 níveis.","targets":[{"types":["ghost"]},{"types":["grass","ice"]},{"types":["bug","grass"]}]},"pvp":{"tier":"A","score":66.8,"role":"special","priority":["spa"],"natures":["Modest","Quiet","Rash"],"moves":["Faint Attack","Ember","Flamethrower","Nasty Plot"],"note":"Duelo de referência: 67,4/100 (perfil especial). Gen 3: UUBL; set \"Pursuit\" com 3/4 golpes por nível (faltam Will-O-Wisp / Toxic).","smogon":{"tier":"UUBL","covered":3,"slots":4}},"boss":{"tier":"S","score":74.2,"role":"special","priority":["spa","spe"],"natures":["Mild","Rash","Modest"],"moves":["Nasty Plot","Crunch","Flamethrower","Ember"],"note":"Dano estimado por segundo contra um alvo só (boss): 186,8, com golpe de reforço mantido ativo."},"general":{"tier":"A","score":68.3}},
      "230": {"id":230,"name":"Kingdra","stats":{"hp":75,"atk":95,"def":95,"spa":95,"spd":95,"spe":85},"pve":{"tier":"B","score":65.1,"role":"special","priority":["spa","spe"],"natures":["Mild","Modest","Quiet"],"moves":["Surf","BubbleBeam","Brine","Dragon Pulse"],"note":"XP e ₽ por hora em hunts viáveis de Kanto a Sinnoh, em faixas de 25 níveis.","targets":[{"types":["fighting"]},{"types":["fire"]},{"types":["rock"]}]},"pvp":{"tier":"A","score":69.9,"role":"special","priority":["spa","hp","def","spd"],"natures":["Bold","Calm","Modest"],"moves":["Surf","BubbleBeam","Dragon Pulse","Dive"],"note":"Duelo de referência: 74,6/100 (perfil especial). Gen 3: UUBL; set \"Rain Dance Sweeper\" com 2/4 golpes por nível (faltam Rain Dance, Ice Beam).","smogon":{"tier":"UUBL","covered":2,"slots":4}},"boss":{"tier":"B","score":49.3,"role":"mixed","priority":["spa","atk"],"natures":["Mild","Rash","Quiet"],"moves":["Surf","BubbleBeam","Waterfall","Dragon Pulse"],"note":"Dano estimado por segundo contra um alvo só (boss): 124,2."},"general":{"tier":"B","score":61.4}},
      "232": {"id":232,"name":"Donphan","stats":{"hp":90,"atk":120,"def":120,"spa":60,"spd":60,"spe":50},"pve":{"tier":"S","score":86.6,"role":"physical","priority":["atk"],"natures":["Adamant","Lonely","Naughty"],"moves":["Earthquake","Giga Impact","Assurance","Fire Fang"],"fillers":["Assurance","Fire Fang"],"note":"XP e ₽ por hora em hunts viáveis de Kanto a Sinnoh, em faixas de 25 níveis.","alts":[{"name":"Rapid Spin","reason":"área"},{"name":"Thunder Fang","reason":"cobertura"},{"name":"Defense Curl","reason":"reforço"},{"name":"Rollout","reason":"cobertura"}],"targets":[{"types":["normal"]},{"types":["electric"]},{"types":["poison","fighting"]}]},"pvp":{"tier":"B","score":61.1,"role":"physical","priority":["atk","hp","spd","def"],"natures":["Jolly","Hasty","Naive"],"moves":["Strength","Earthquake","Assurance","Growl"],"note":"Duelo de referência: 64/100 (perfil físico). Gen 3: UUBL; set \"Tank\" com 2/4 golpes por nível (faltam Hidden Power Rock, Rest).","smogon":{"tier":"UUBL","covered":2,"slots":4}},"boss":{"tier":"B","score":49.3,"role":"physical","priority":["atk","spe"],"natures":["Adamant","Lonely","Naughty"],"moves":["Double-Edge","Take Down","Earthquake","Last Resort"],"note":"Dano estimado por segundo contra um alvo só (boss): 124,2."},"general":{"tier":"A","score":65.7}},
      "234": {"id":234,"name":"Stantler","stats":{"hp":73,"atk":95,"def":62,"spa":85,"spd":65,"spe":85},"pve":{"tier":"C","score":46.5,"role":"physical","priority":["atk","spe"],"natures":["Adamant","Lonely","Naughty"],"moves":["Stomp","Zen Headbutt","Astonish","Swift"],"note":"XP e ₽ por hora em hunts viáveis de Kanto a Sinnoh, em faixas de 25 níveis.","targets":[{"types":["water"]},{"types":["ground","psychic"]},{"types":["psychic"]}]},"pvp":{"tier":"C","score":51.8,"role":"physical","priority":["atk","hp","def"],"natures":["Adamant","Impish","Brave"],"moves":["Leer","Astonish","Stomp","Zen Headbutt"],"note":"Duelo de referência: 54/100 (perfil físico). Gen 3: RU; set \"Calm Mind\" com 2/4 golpes por nível (faltam Thunderbolt, Psychic / Hidden Power Ice).","smogon":{"tier":"RU","covered":2,"slots":4}},"boss":{"tier":"B","score":45.2,"role":"mixed","priority":["atk","spa","spe"],"natures":["Brave","Lonely","Naughty"],"moves":["Take Down","Calm Mind","Stomp","Swift"],"note":"Dano estimado por segundo contra um alvo só (boss): 113,8, com golpe de reforço mantido ativo."},"general":{"tier":"C","score":47.8}},
      "235": {"id":235,"name":"Smeargle","stats":{"hp":55,"atk":20,"def":35,"spa":20,"spd":45,"spe":75},"pve":{"tier":"D","score":0,"role":"support","priority":["hp","def","spd"],"natures":[],"moves":[],"note":"Os golpes naturais não causam dano mensurável (Transform, Sketch, Counter ou Present), então a nota fica em zero."},"pvp":{"tier":"D","score":5,"role":"support","priority":["hp","def","spd"],"natures":[],"moves":[],"note":"Os golpes naturais não causam dano mensurável (Transform, Sketch, Counter ou Present), então a nota fica em zero.","smogon":{"tier":"UUBL","covered":0,"slots":4}},"boss":{"tier":"D","score":0,"role":"support","priority":["hp","def","spd"],"natures":[],"moves":[],"note":"Os golpes naturais não causam dano mensurável (Transform, Sketch, Counter ou Present), então a nota fica em zero."},"general":{"tier":"D","score":1.7}},
      "237": {"id":237,"name":"Hitmontop","stats":{"hp":50,"atk":95,"def":95,"spa":35,"spd":110,"spe":70},"pve":{"tier":"C","score":46.1,"role":"physical","priority":["atk"],"natures":["Adamant","Brave","Lonely"],"moves":["Rolling Kick","Strength","Triple Kick","Agility"],"fillers":["Agility"],"note":"XP e ₽ por hora em hunts viáveis de Kanto a Sinnoh, em faixas de 25 níveis.","alts":[{"name":"Detect","reason":"utilidade"},{"name":"Rock Smash","reason":"dano"}],"targets":[{"types":["normal"]},{"types":["water"]},{"types":["dark"]}]},"pvp":{"tier":"D","score":41.3,"role":"physical","priority":["atk","hp","spd"],"natures":["Careful","Gentle","Adamant"],"moves":["Strength","Rolling Kick","Agility","Feint"],"note":"Duelo de referência: 41/100 (perfil físico). Gen 3: UU; set \"Counter\" com 2/4 golpes por nível (faltam Brick Break / High Jump Kick, Hidden Power Ghost).","smogon":{"tier":"UU","covered":2,"slots":4}},"boss":{"tier":"D","score":32.6,"role":"physical","priority":["atk"],"natures":["Adamant","Lonely","Naughty"],"moves":["Strength","Close Combat","Rolling Kick","Pursuit"],"note":"Dano estimado por segundo contra um alvo só (boss): 82."},"general":{"tier":"D","score":40}},
      "241": {"id":241,"name":"Miltank","stats":{"hp":95,"atk":80,"def":105,"spa":40,"spd":70,"spe":100},"pve":{"tier":"C","score":50,"role":"mixed","priority":["atk","spa"],"natures":["Lonely","Naughty","Hasty"],"moves":["Stomp","Body Slam","Wake-Up Slap","Strength"],"note":"XP e ₽ por hora em hunts viáveis de Kanto a Sinnoh, em faixas de 25 níveis.","targets":[{"types":["normal"]},{"types":["ground","psychic"]},{"types":["psychic"]}]},"pvp":{"tier":"A","score":70.7,"role":"physical","priority":["atk","hp","spd","def"],"natures":["Brave","Lonely","Adamant"],"moves":["Body Slam","Strength","Milk Drink","Growl"],"note":"Duelo de referência: 71,6/100 (perfil físico). Gen 3: UUBL; set \"Curse\" com 3/4 golpes por nível (faltam Curse).","smogon":{"tier":"UUBL","covered":3,"slots":4}},"boss":{"tier":"B","score":46.7,"role":"physical","priority":["atk","spe"],"natures":["Adamant","Lonely","Naughty"],"moves":["Body Slam","Play Rough","Strength","Stomp"],"fillers":["Play Rough"],"note":"Dano estimado por segundo contra um alvo só (boss): 117,6.","alts":[{"name":"Milk Drink","reason":"cura"},{"name":"Zen Headbutt","reason":"cobertura"},{"name":"Gyro Ball","reason":"cobertura"},{"name":"Defense Curl","reason":"reforço"}]},"general":{"tier":"B","score":55.8}},
      "242": {"id":242,"name":"Blissey","stats":{"hp":255,"atk":10,"def":10,"spa":75,"spd":135,"spe":55},"pve":{"tier":"D","score":5.6,"role":"mixed","priority":["atk","spa"],"natures":["Mild","Rash","Lonely"],"moves":["Disarming Voice","Fling","Mud-Slap","Softboiled"],"fillers":["Softboiled"],"note":"XP e ₽ por hora em hunts viáveis de Kanto a Sinnoh, em faixas de 25 níveis.","alts":[{"name":"Minimize","reason":"reforço"},{"name":"Defense Curl","reason":"reforço"},{"name":"Light Screen","reason":"utilidade"},{"name":"Sing","reason":"utilidade"}],"targets":[{"types":["bug","ghost"]},{"types":["rock","ground"]},{"types":["water"]}]},"pvp":{"tier":"C","score":48.6,"role":"special","priority":["spa","hp","spd","def"],"natures":["Gentle","Calm","Modest"],"moves":["Mud-Slap","Fling","Softboiled","Disarming Voice"],"note":"Duelo de referência: 48,2/100 (perfil especial). Gen 3: UU (sem Natural Cure nem troca no duelo); set \"Blissey\" com 2/4 golpes por nível (faltam Toxic, Heal Bell).","smogon":{"tier":"UU","covered":2,"slots":4}},"boss":{"tier":"D","score":13.7,"role":"physical","priority":["atk","spe","spa"],"natures":["Lonely","Naughty","Adamant"],"moves":["Double-Edge","Strength","Disarming Voice","Egg Bomb"],"fillers":["Egg Bomb"],"note":"Dano estimado por segundo contra um alvo só (boss): 34,4.","alts":[{"name":"Softboiled","reason":"cura"},{"name":"Minimize","reason":"reforço"},{"name":"Defense Curl","reason":"reforço"},{"name":"Light Screen","reason":"utilidade"}]},"general":{"tier":"D","score":22.6}},
      "243": {"id":243,"name":"Raikou","stats":{"hp":90,"atk":85,"def":75,"spa":115,"spd":100,"spe":115},"pve":{"tier":"S","score":91.4,"role":"mixed","priority":["spa","atk"],"natures":["Mild","Quiet","Rash"],"moves":["Spark","Discharge","Thunder Fang","ThunderShock"],"fillers":["Thunder Fang","ThunderShock"],"note":"XP e ₽ por hora em hunts viáveis de Kanto a Sinnoh, em faixas de 25 níveis.","alts":[{"name":"Crunch","reason":"cobertura"},{"name":"Extrasensory","reason":"cobertura"},{"name":"Calm Mind","reason":"reforço"},{"name":"Reflect","reason":"utilidade"}],"targets":[{"types":["water","flying"]},{"types":["normal","flying"]},{"types":["bug","flying"]}]},"pvp":{"tier":"A","score":73.8,"role":"special","priority":["spa","hp"],"natures":["Modest","Quiet","Rash"],"moves":["ThunderShock","Extrasensory","Calm Mind","Discharge"],"note":"Duelo de referência: 76,5/100 (perfil especial). Gen 3: OU; set \"Calm Mind Sweeper\" com 2/4 golpes por nível (faltam Thunderbolt, Hidden Power Grass / Hidden Power Ice).","smogon":{"tier":"OU","covered":2,"slots":4}},"boss":{"tier":"A","score":65.7,"role":"special","priority":["spa"],"natures":["Mild","Modest","Rash"],"moves":["ThunderShock","Extrasensory","Thunder","Calm Mind"],"note":"Dano estimado por segundo contra um alvo só (boss): 165,4, com golpe de reforço mantido ativo."},"general":{"tier":"S","score":77}},
      "244": {"id":244,"name":"Entei","stats":{"hp":115,"atk":115,"def":85,"spa":90,"spd":75,"spe":100},"pve":{"tier":"S","score":83.9,"role":"special","priority":["spa"],"natures":["Mild","Quiet","Rash"],"moves":["Flamethrower","Lava Plume","Extrasensory","Fire Blast"],"fillers":["Extrasensory"],"note":"XP e ₽ por hora em hunts viáveis de Kanto a Sinnoh, em faixas de 25 níveis.","alts":[{"name":"Stomp","reason":"área"},{"name":"Fire Spin","reason":"área"},{"name":"Calm Mind","reason":"reforço"},{"name":"Swift","reason":"cobertura"}],"targets":[{"types":["bug","flying"]},{"types":["grass","ice"]},{"types":["bug","poison"]}]},"pvp":{"tier":"A","score":71,"role":"special","priority":["spa","hp","def","spd"],"natures":["Relaxed","Sassy","Brave"],"moves":["Extrasensory","Flamethrower","Ember","Calm Mind"],"note":"Duelo de referência: 75/100 (perfil especial). Gen 3: UUBL; set \"SubCM\" com 2/4 golpes por nível (faltam Substitute, Hidden Power Grass).","smogon":{"tier":"UUBL","covered":2,"slots":4}},"boss":{"tier":"A","score":56.3,"role":"special","priority":["spa","spe","atk"],"natures":["Mild","Rash","Modest"],"moves":["Extrasensory","Flamethrower","Calm Mind","Fire Fang"],"note":"Dano estimado por segundo contra um alvo só (boss): 141,9, com golpe de reforço mantido ativo."},"general":{"tier":"A","score":70.4}},
      "245": {"id":245,"name":"Suicune","stats":{"hp":100,"atk":75,"def":115,"spa":90,"spd":115,"spe":85},"pve":{"tier":"B","score":62.9,"role":"special","priority":["spa","spe"],"natures":["Mild","Modest","Rash"],"moves":["Surf","Waterfall","BubbleBeam","Hydro Pump"],"note":"XP e ₽ por hora em hunts viáveis de Kanto a Sinnoh, em faixas de 25 níveis.","targets":[{"types":["fighting"]},{"types":["fire"]},{"types":["rock"]}]},"pvp":{"tier":"S","score":79.1,"role":"special","priority":["spa","hp","def","spd"],"natures":["Modest","Quiet","Rash"],"moves":["Surf","Calm Mind","Bite","Extrasensory"],"note":"Duelo de referência: 80/100 (perfil especial). Gen 3: OU; set \"Substitute\" com 3/4 golpes por nível (faltam Substitute).","smogon":{"tier":"OU","covered":3,"slots":4}},"boss":{"tier":"B","score":52.7,"role":"special","priority":["spa"],"natures":["Mild","Modest","Rash"],"moves":["Surf","BubbleBeam","Extrasensory","Calm Mind"],"note":"Dano estimado por segundo contra um alvo só (boss): 132,8, com golpe de reforço mantido ativo."},"general":{"tier":"A","score":64.9}},
      "248": {"id":248,"name":"Tyranitar","stats":{"hp":100,"atk":134,"def":110,"spa":95,"spd":100,"spe":61},"pve":{"tier":"S","score":82.5,"role":"physical","priority":["atk","spe"],"natures":["Lonely","Naughty","Brave"],"moves":["Rock Slide","Bite","Payback","Earthquake"],"fillers":["Payback"],"note":"XP e ₽ por hora em hunts viáveis de Kanto a Sinnoh, em faixas de 25 níveis.","alts":[{"name":"Stone Edge","reason":"área"},{"name":"Dark Pulse","reason":"área"},{"name":"Thunder Fang","reason":"cobertura"},{"name":"Fire Fang","reason":"cobertura"}],"targets":[{"types":["fire"]},{"types":["normal"]},{"types":["poison","fighting"]}]},"pvp":{"tier":"S","score":83.4,"role":"physical","priority":["atk","hp","spd","def"],"natures":["Careful","Sassy","Impish"],"moves":["Thrash","Screech","Payback","Stone Edge"],"fillers":["Payback","Stone Edge"],"note":"Duelo de referência: 88,7/100 (perfil físico). Gen 3: OU; set \"Fast Dragon Dance\" com 2/4 golpes por nível (faltam Dragon Dance, Hidden Power Bug / Hidden Power Grass / Ice Beam).","alts":[{"name":"Dark Pulse","reason":"cobertura"},{"name":"Crunch","reason":"cobertura"},{"name":"Hyper Beam","reason":"dano"},{"name":"Strength","reason":"dano"}],"smogon":{"tier":"OU","covered":2,"slots":4}},"boss":{"tier":"A","score":62.9,"role":"physical","priority":["atk","spe"],"natures":["Adamant","Lonely","Naughty"],"moves":["Bite","Crunch","Payback","Stone Edge"],"note":"Dano estimado por segundo contra um alvo só (boss): 158,4."},"general":{"tier":"S","score":76.3}},
      "249": {"id":249,"name":"Lugia","stats":{"hp":106,"atk":90,"def":130,"spa":90,"spd":154,"spe":110},"pve":{"tier":"B","score":62.7,"role":"special","priority":["spa"],"natures":["Mild","Rash","Modest"],"moves":["Aeroblast","Surf","Fly","Extrasensory"],"note":"XP e ₽ por hora em hunts viáveis de Kanto a Sinnoh, em faixas de 25 níveis.","targets":[{"types":["grass","poison"]},{"types":["fighting"]},{"types":["poison","fighting"]}]},"pvp":{"tier":"S","score":80.5,"role":"special","priority":["spa","hp","def","atk"],"natures":["Bold","Calm","Timid"],"moves":["Extrasensory","Recover","Gust","Punishment"],"fillers":["Punishment"],"note":"Duelo de referência: 83,1/100 (perfil especial). Gen 3: Uber; set \"Great Wall\" com 2/4 golpes por nível (faltam Reflect, Toxic).","alts":[{"name":"Dragon Rush","reason":"cobertura"},{"name":"Swift","reason":"cobertura"},{"name":"Fly","reason":"dano"}],"smogon":{"tier":"Uber","covered":2,"slots":4}},"boss":{"tier":"B","score":50.7,"role":"special","priority":["spa"],"natures":["Mild","Modest","Rash"],"moves":["Extrasensory","AncientPower","Surf","Aeroblast"],"note":"Dano estimado por segundo contra um alvo só (boss): 127,7."},"general":{"tier":"A","score":64.6}},
      "250": {"id":250,"name":"Ho-Oh","stats":{"hp":106,"atk":130,"def":90,"spa":110,"spd":154,"spe":90},"pve":{"tier":"A","score":78.5,"role":"mixed","priority":["spa","atk"],"natures":["Mild","Rash","Quiet"],"moves":["Gust","Fly","Extrasensory","Fire Blast"],"note":"XP e ₽ por hora em hunts viáveis de Kanto a Sinnoh, em faixas de 25 níveis.","targets":[{"types":["bug","flying"]},{"types":["grass","ice"]},{"types":["bug","grass"]}]},"pvp":{"tier":"S","score":79.8,"role":"physical","priority":["atk","hp","def"],"natures":["Impish","Careful","Jolly"],"moves":["Sunny Day","Gust","Brave Bird","Sacred Fire"],"note":"Duelo de referência: 82,3/100 (perfil físico). Gen 3: Uber; set \"Special Attacker\" com 2/4 golpes por nível (faltam Calm Mind, Thunderbolt / Thunder).","smogon":{"tier":"Uber","covered":2,"slots":4}},"boss":{"tier":"B","score":51.3,"role":"mixed","priority":["atk","spa"],"natures":["Lonely","Naughty","Brave"],"moves":["Extrasensory","Brave Bird","Natural Gift","Sacred Fire"],"note":"Dano estimado por segundo contra um alvo só (boss): 129,1."},"general":{"tier":"A","score":69.9}},
      "251": {"id":251,"name":"Celebi","stats":{"hp":100,"atk":100,"def":100,"spa":100,"spd":100,"spe":100},"pve":{"tier":"C","score":51.7,"role":"special","priority":["spa"],"natures":["Mild","Modest","Rash"],"moves":["Leaf Storm","Energy Ball","Magical Leaf","Confusion"],"note":"XP e ₽ por hora em hunts viáveis de Kanto a Sinnoh, em faixas de 25 níveis.","targets":[{"types":["fighting"]},{"types":["rock"]},{"types":["water"]}]},"pvp":{"tier":"A","score":72.2,"role":"special","priority":["spa","hp","def","spd"],"natures":["Lax","Naive","Naughty"],"moves":["Energy Ball","Cut","Magical Leaf","Recover"],"note":"Duelo de referência: 68,1/100 (perfil especial). Gen 3: OU; set \"Utility\" com 4/4 golpes por nível.","smogon":{"tier":"OU","covered":4,"slots":4}},"boss":{"tier":"C","score":44.1,"role":"special","priority":["spa","spe"],"natures":["Mild","Modest","Rash"],"moves":["Energy Ball","Magical Leaf","Natural Gift","Confusion"],"note":"Dano estimado por segundo contra um alvo só (boss): 111."},"general":{"tier":"B","score":56}},
      "254": {"id":254,"name":"Sceptile","stats":{"hp":70,"atk":85,"def":65,"spa":105,"spd":85,"spe":120},"pve":{"tier":"B","score":65.2,"role":"mixed","priority":["spa","atk"],"natures":["Mild","Rash","Quiet"],"moves":["Leaf Blade","Leaf Storm","Energy Ball","Giga Drain"],"note":"XP e ₽ por hora em hunts viáveis de Kanto a Sinnoh, em faixas de 25 níveis.","targets":[{"types":["water"]},{"types":["ground","psychic"]},{"types":["water","ground"]}]},"pvp":{"tier":"B","score":59,"role":"physical","priority":["atk","hp","def","spd"],"natures":["Relaxed","Sassy","Impish"],"moves":["Leaf Blade","Screech","Giga Drain","Agility"],"note":"Duelo de referência: 63,9/100 (perfil físico). Gen 3: UUBL; set \"SubSeed\" com 1/4 golpes por nível (faltam Leech Seed, Substitute, Hidden Power Ice / Hidden Power Fire).","smogon":{"tier":"UUBL","covered":1,"slots":4}},"boss":{"tier":"B","score":53.7,"role":"mixed","priority":["atk","spa","spe"],"natures":["Lonely","Naughty","Mild"],"moves":["Leaf Blade","Energy Ball","Slam","Giga Drain"],"note":"Dano estimado por segundo contra um alvo só (boss): 135,3."},"general":{"tier":"B","score":59.3}},
      "257": {"id":257,"name":"Blaziken","stats":{"hp":80,"atk":120,"def":70,"spa":110,"spd":70,"spe":80},"pve":{"tier":"B","score":62.9,"role":"mixed","priority":["spa","atk","spe"],"natures":["Hasty","Naive","Mild"],"moves":["Flamethrower","Ember","Fire Punch","Blaze Kick"],"note":"XP e ₽ por hora em hunts viáveis de Kanto a Sinnoh, em faixas de 25 níveis.","targets":[{"types":["grass","ice"]},{"types":["bug","grass"]},{"types":["bug"]}]},"pvp":{"tier":"A","score":68.1,"role":"mixed","priority":["atk","spa","hp","spd"],"natures":["Sassy","Relaxed","Gentle"],"moves":["Sky Uppercut","Ember","Flamethrower","Blaze Kick"],"fillers":["Ember"],"note":"Duelo de referência: 75,1/100 (perfil misto). Gen 3: UUBL; set \"Mixed Sweeper\" com 1/4 golpes por nível (faltam Swords Dance / Focus Punch, Rock Slide, Fire Blast / Overheat).","alts":[{"name":"Brave Bird","reason":"cobertura"},{"name":"Slash","reason":"cobertura"},{"name":"Fire Punch","reason":"dano"},{"name":"Fire Spin","reason":"dano"}],"smogon":{"tier":"UUBL","covered":1,"slots":4}},"boss":{"tier":"S","score":87.6,"role":"physical","priority":["atk"],"natures":["Adamant","Lonely","Naughty"],"moves":["Flare Blitz","Sky Uppercut","Bulk Up","Double Kick"],"note":"Dano estimado por segundo contra um alvo só (boss): 220,6, com golpe de reforço mantido ativo."},"general":{"tier":"S","score":72.9}},
      "260": {"id":260,"name":"Swampert","stats":{"hp":100,"atk":110,"def":90,"spa":85,"spd":90,"spe":60},"pve":{"tier":"S","score":85.2,"role":"mixed","priority":["spa","atk"],"natures":["Mild","Rash","Quiet"],"moves":["Earthquake","Muddy Water","Hammer Arm","Take Down"],"fillers":["Take Down"],"note":"XP e ₽ por hora em hunts viáveis de Kanto a Sinnoh, em faixas de 25 níveis.","alts":[{"name":"Hydro Pump","reason":"área"},{"name":"Mud Bomb","reason":"área"},{"name":"Tackle","reason":"cobertura"},{"name":"Strength","reason":"cobertura"}],"targets":[{"types":["normal"]},{"types":["poison","fighting"]},{"types":["electric"]}]},"pvp":{"tier":"S","score":75.8,"role":"mixed","priority":["spa","atk","hp","def"],"natures":["Lax","Gentle","Naughty"],"moves":["Muddy Water","Surf","Earthquake","Hydro Pump"],"note":"Duelo de referência: 77/100 (perfil misto). Gen 3: OU; set \"Standard Defensive\" com 3/4 golpes por nível (faltam Ice Beam).","smogon":{"tier":"OU","covered":3,"slots":4}},"boss":{"tier":"B","score":51.4,"role":"mixed","priority":["atk","spa"],"natures":["Lonely","Naughty","Mild"],"moves":["Waterfall","Surf","Muddy Water","Earthquake"],"note":"Dano estimado por segundo contra um alvo só (boss): 129,6."},"general":{"tier":"A","score":70.8}},
      "262": {"id":262,"name":"Mightyena","stats":{"hp":70,"atk":90,"def":70,"spa":60,"spd":60,"spe":70},"pve":{"tier":"C","score":45.4,"role":"physical","priority":["atk","spe"],"natures":["Hasty","Jolly","Naive"],"moves":["Bite","Crunch","Assurance","Sucker Punch"],"fillers":["Bite"],"note":"XP e ₽ por hora em hunts viáveis de Kanto a Sinnoh, em faixas de 25 níveis.","alts":[{"name":"Take Down","reason":"cobertura"},{"name":"Play Rough","reason":"cobertura"},{"name":"Howl","reason":"reforço"},{"name":"Swagger","reason":"utilidade"}],"targets":[{"types":["psychic"]},{"types":["water"]},{"types":["ghost"]}]},"pvp":{"tier":"C","score":45.8,"role":"physical","priority":["atk","hp","spd"],"natures":["Careful","Adamant","Naughty"],"moves":["Crunch","Bite","Howl","Sucker Punch"],"note":"Duelo de referência: 50,8/100 (perfil físico). Gen 3: PU; set \"Bulky Heal Bell\" com 2/4 golpes por nível (faltam Heal Bell, Rest / Protect).","smogon":{"tier":"PU","covered":2,"slots":4}},"boss":{"tier":"A","score":57.4,"role":"physical","priority":["atk"],"natures":["Adamant","Lonely","Naughty"],"moves":["Bite","Crunch","Assurance","Howl"],"note":"Dano estimado por segundo contra um alvo só (boss): 144,5, com golpe de reforço mantido ativo."},"general":{"tier":"C","score":49.5}},
      "264": {"id":264,"name":"Linoone","stats":{"hp":78,"atk":70,"def":61,"spa":50,"spd":61,"spe":100},"pve":{"tier":"D","score":39.9,"role":"mixed","priority":["spa","atk"],"natures":["Mild","Rash","Hasty"],"moves":["Strength","Slash","Headbutt","Play Rough"],"fillers":["Play Rough"],"note":"XP e ₽ por hora em hunts viáveis de Kanto a Sinnoh, em faixas de 25 níveis.","alts":[{"name":"Pin Missile","reason":"área"},{"name":"Surf","reason":"área"},{"name":"Rest","reason":"cura"},{"name":"Fling","reason":"cobertura"}],"targets":[{"types":["bug","flying"]},{"types":["bug"]},{"types":["water"]}]},"pvp":{"tier":"C","score":44.2,"role":"physical","priority":["atk","hp"],"natures":["Adamant","Brave","Lonely"],"moves":["Belly Drum","Strength","Headbutt","Play Rough"],"note":"Duelo de referência: 42,7/100 (perfil físico). Gen 3: UUBL; set \"Substitute + Flail\" com 2/4 golpes por nível (faltam Substitute / Endure, Shadow Ball).","warn":["Belly Drum gasta 50% da vida a cada uso; na luta, só rende com a vida acima da metade."],"smogon":{"tier":"UUBL","covered":2,"slots":4}},"boss":{"tier":"C","score":40.9,"role":"physical","priority":["atk","spe"],"natures":["Adamant","Lonely","Naughty"],"moves":["Play Rough","Slash","Strength","Headbutt"],"fillers":["Play Rough"],"note":"Dano estimado por segundo contra um alvo só (boss): 103,1.","alts":[{"name":"Rest","reason":"cura"},{"name":"Fling","reason":"cobertura"},{"name":"Pin Missile","reason":"cobertura"},{"name":"Sand-Attack","reason":"utilidade"}]},"general":{"tier":"D","score":41.7}},
      "267": {"id":267,"name":"Beautifly","stats":{"hp":60,"atk":70,"def":50,"spa":90,"spd":50,"spe":65},"pve":{"tier":"C","score":50.5,"role":"special","priority":["spa"],"natures":["Mild","Modest","Rash"],"moves":["Bug Bite","Bug Buzz","Silver Wind","Giga Drain"],"note":"XP e ₽ por hora em hunts viáveis de Kanto a Sinnoh, em faixas de 25 níveis.","targets":[{"types":["psychic"]},{"types":["grass"]},{"types":["ground","psychic"]}]},"pvp":{"tier":"D","score":30.6,"role":"mixed","priority":["spa","atk"],"natures":["Quiet","Mild","Hasty"],"moves":["Bug Bite","Gust","Giga Drain","Silver Wind"],"note":"Duelo de referência: 33,1/100 (perfil misto). Gen 3: ZU; set \"Paralyzer\" com 3/4 golpes por nível (faltam Substitute).","smogon":{"tier":"ZU","covered":3,"slots":4}},"boss":{"tier":"D","score":33.4,"role":"mixed","priority":["spa","atk"],"natures":["Mild","Rash","Lonely"],"moves":["Bug Bite","Gust","Bug Buzz","Silver Wind"],"note":"Dano estimado por segundo contra um alvo só (boss): 84,1."},"general":{"tier":"D","score":38.2}},
      "269": {"id":269,"name":"Dustox","stats":{"hp":60,"atk":50,"def":70,"spa":50,"spd":90,"spe":65},"pve":{"tier":"D","score":35.5,"role":"special","priority":["spa","spe"],"natures":["Mild","Modest","Rash"],"moves":["Bug Buzz","Bug Bite","Silver Wind","Moonlight"],"fillers":["Moonlight"],"note":"XP e ₽ por hora em hunts viáveis de Kanto a Sinnoh, em faixas de 25 níveis.","alts":[{"name":"Harden","reason":"reforço"},{"name":"Protect","reason":"utilidade"},{"name":"Light Screen","reason":"utilidade"}],"targets":[{"types":["grass"]},{"types":["ground","psychic"]},{"types":["psychic"]}]},"pvp":{"tier":"D","score":30.3,"role":"special","priority":["spa","hp","def"],"natures":["Modest","Mild","Quiet"],"moves":["Bug Buzz","Psybeam","Light Screen","Silver Wind"],"note":"Duelo de referência: 31,7/100 (perfil especial). Gen 3: ZU; set \"Specially Defensive\" com 3/4 golpes por nível (faltam Sludge Bomb / Psychic).","smogon":{"tier":"ZU","covered":3,"slots":4}},"boss":{"tier":"D","score":21.5,"role":"mixed","priority":["spa","atk","spe"],"natures":["Mild","Rash","Quiet"],"moves":["Bug Bite","Bug Buzz","Psybeam","Silver Wind"],"note":"Dano estimado por segundo contra um alvo só (boss): 54,1."},"general":{"tier":"D","score":29.1}},
      "272": {"id":272,"name":"Ludicolo","stats":{"hp":80,"atk":70,"def":70,"spa":90,"spd":100,"spe":70},"pve":{"tier":"C","score":56,"role":"special","priority":["spa"],"natures":["Mild","Rash","Quiet"],"moves":["Surf","Energy Ball","BubbleBeam","Hydro Pump"],"note":"XP e ₽ por hora em hunts viáveis de Kanto a Sinnoh, em faixas de 25 níveis.","targets":[{"types":["fighting"]},{"types":["fire"]},{"types":["rock","steel"]}]},"pvp":{"tier":"B","score":59.9,"role":"special","priority":["spa","hp","def","spd"],"natures":["Modest","Bold","Naughty"],"moves":["Surf","Energy Ball","BubbleBeam","Hydro Pump"],"note":"Duelo de referência: 62,8/100 (perfil especial). Gen 3: UUBL; set \"Rain Dance Sweeper\" com 2/4 golpes por nível (faltam Ice Beam, Leech Seed / Hidden Power Grass).","smogon":{"tier":"UUBL","covered":2,"slots":4}},"boss":{"tier":"B","score":49.1,"role":"special","priority":["spa"],"natures":["Mild","Modest","Quiet"],"moves":["Surf","Energy Ball","BubbleBeam","Rain Dance"],"note":"Dano estimado por segundo contra um alvo só (boss): 123,8, com golpe de reforço mantido ativo."},"general":{"tier":"B","score":55}},
      "275": {"id":275,"name":"Shiftry","stats":{"hp":90,"atk":100,"def":60,"spa":90,"spd":60,"spe":80},"pve":{"tier":"C","score":44.4,"role":"mixed","priority":["spa","atk"],"natures":["Mild","Rash","Quiet"],"moves":["Faint Attack","Extrasensory","Energy Ball","Strength"],"fillers":["Extrasensory"],"note":"XP e ₽ por hora em hunts viáveis de Kanto a Sinnoh, em faixas de 25 níveis.","alts":[{"name":"Razor Wind","reason":"área"},{"name":"Synthesis","reason":"cura"},{"name":"Growth","reason":"reforço"},{"name":"Harden","reason":"reforço"}],"targets":[{"types":["psychic"]},{"types":["water"]},{"types":["ground","psychic"]}]},"pvp":{"tier":"C","score":54.1,"role":"mixed","priority":["spa","atk","hp","spd"],"natures":["Rash","Lax","Quiet"],"moves":["Faint Attack","Extrasensory","Energy Ball","Synthesis"],"note":"Duelo de referência: 59/100 (perfil misto). Gen 3: RU; set \"Choice Band\" com 2/4 golpes por nível (faltam Brick Break, Shadow Ball).","smogon":{"tier":"RU","covered":2,"slots":4}},"boss":{"tier":"A","score":55.7,"role":"mixed","priority":["spa","atk","spe"],"natures":["Hasty","Naive","Lonely"],"moves":["Faint Attack","Extrasensory","Energy Ball","Growth"],"note":"Dano estimado por segundo contra um alvo só (boss): 140,2, com golpe de reforço mantido ativo."},"general":{"tier":"C","score":51.4}},
      "277": {"id":277,"name":"Swellow","stats":{"hp":60,"atk":85,"def":60,"spa":50,"spd":50,"spe":125},"pve":{"tier":"C","score":52.2,"role":"physical","priority":["atk"],"natures":["Lonely","Naughty","Brave"],"moves":["Wing Attack","Pluck","Fly","Aerial Ace"],"note":"XP e ₽ por hora em hunts viáveis de Kanto a Sinnoh, em faixas de 25 níveis.","targets":[{"types":["bug","flying"]},{"types":["bug"]},{"types":["water"]}]},"pvp":{"tier":"D","score":42.3,"role":"physical","priority":["atk","hp","def"],"natures":["Adamant","Lonely","Relaxed"],"moves":["Pluck","Aerial Ace","Agility","Double Team"],"note":"Duelo de referência: 43,4/100 (perfil físico). Gen 3: NU (sem Guts no jogo); set \"Endeavor\" com 2/4 golpes por nível (faltam Substitute, Baton Pass).","smogon":{"tier":"NU","covered":2,"slots":4}},"boss":{"tier":"B","score":48.9,"role":"physical","priority":["atk"],"natures":["Adamant","Lonely","Naughty"],"moves":["Pluck","Aerial Ace","Wing Attack","Agility"],"note":"Dano estimado por segundo contra um alvo só (boss): 123,1, com golpe de reforço mantido ativo."},"general":{"tier":"C","score":47.8}},
      "279": {"id":279,"name":"Pelipper","stats":{"hp":60,"atk":50,"def":100,"spa":85,"spd":70,"spe":65},"pve":{"tier":"B","score":57.7,"role":"special","priority":["spa"],"natures":["Quiet","Mild","Modest"],"moves":["Surf","Fly","Air Slash","Water Gun"],"note":"XP e ₽ por hora em hunts viáveis de Kanto a Sinnoh, em faixas de 25 níveis.","targets":[{"types":["fighting"]},{"types":["fire"]},{"types":["bug","flying"]}]},"pvp":{"tier":"C","score":51.5,"role":"special","priority":["spa","hp","def"],"natures":["Modest","Hasty","Bold"],"moves":["Surf","Air Slash","Roost","Mud-Slap"],"note":"Duelo de referência: 57,7/100 (perfil especial). Gen 3: NU; set \"Defensive\" com 1/4 golpes por nível (faltam Ice Beam / Toxic, Rest, Sleep Talk).","smogon":{"tier":"NU","covered":1,"slots":4}},"boss":{"tier":"C","score":35.7,"role":"special","priority":["spa"],"natures":["Mild","Modest","Rash"],"moves":["Surf","Water Gun","Air Slash","Hydro Pump"],"note":"Dano estimado por segundo contra um alvo só (boss): 90."},"general":{"tier":"C","score":48.3}},
      "282": {"id":282,"name":"Gardevoir","stats":{"hp":68,"atk":65,"def":65,"spa":125,"spd":115,"spe":80},"pve":{"tier":"S","score":89.1,"role":"special","priority":["spa"],"natures":["Mild","Modest","Rash"],"moves":["Dazzling Gleam","Psychic","Disarming Voice","Confusion"],"fillers":["Disarming Voice","Confusion"],"note":"XP e ₽ por hora em hunts viáveis de Kanto a Sinnoh, em faixas de 25 níveis.","alts":[{"name":"Magical Leaf","reason":"cobertura"},{"name":"Double Team","reason":"reforço"},{"name":"Calm Mind","reason":"reforço"},{"name":"Mud-Slap","reason":"cobertura"}],"targets":[{"types":["normal"]},{"types":["poison","fighting"]},{"types":["ground","dragon"]}]},"pvp":{"tier":"S","score":78.9,"role":"special","priority":["spa","hp","def","spd"],"natures":["Bold","Modest","Lax"],"moves":["Hypnosis","Moonblast","Confusion","Draining Kiss"],"note":"Duelo de referência: 82,5/100 (perfil especial). Gen 3: UUBL; set \"Trapper\" com 3/4 golpes por nível (faltam Mean Look).","smogon":{"tier":"UUBL","covered":3,"slots":4}},"boss":{"tier":"S","score":79.5,"role":"special","priority":["spa"],"natures":["Mild","Modest","Rash"],"moves":["Moonblast","Psychic","Dazzling Gleam","Calm Mind"],"note":"Dano estimado por segundo contra um alvo só (boss): 200,2, com golpe de reforço mantido ativo."},"general":{"tier":"S","score":82.5}},
      "284": {"id":284,"name":"Masquerain","stats":{"hp":70,"atk":60,"def":62,"spa":80,"spd":82,"spe":60},"pve":{"tier":"C","score":48.4,"role":"special","priority":["spa"],"natures":["Mild","Modest","Rash"],"moves":["Bug Buzz","Air Slash","Silver Wind","Agility"],"fillers":["Agility"],"note":"XP e ₽ por hora em hunts viáveis de Kanto a Sinnoh, em faixas de 25 níveis.","alts":[{"name":"Stun Spore","reason":"utilidade"},{"name":"BubbleBeam","reason":"área"},{"name":"Ominous Wind","reason":"área"},{"name":"Swift","reason":"cobertura"}],"targets":[{"types":["fighting"]},{"types":["grass"]},{"types":["water"]}]},"pvp":{"tier":"D","score":33.8,"role":"special","priority":["spa","hp","spd"],"natures":["Modest","Mild","Rash"],"moves":["Bug Buzz","Gust","Stun Spore","Silver Wind"],"note":"Duelo de referência: 38,2/100 (perfil especial). Gen 3: ZU; set \"Defensive\" com 1/4 golpes por nível (faltam Toxic, Hydro Pump, Ice Beam).","smogon":{"tier":"ZU","covered":1,"slots":4}},"boss":{"tier":"D","score":29.6,"role":"special","priority":["spa"],"natures":["Mild","Modest","Rash"],"moves":["Gust","Bug Buzz","Air Slash","Ominous Wind"],"note":"Dano estimado por segundo contra um alvo só (boss): 74,6."},"general":{"tier":"D","score":37.3}},
      "286": {"id":286,"name":"Breloom","stats":{"hp":60,"atk":130,"def":80,"spa":60,"spd":60,"spe":70},"pve":{"tier":"B","score":61.1,"role":"physical","priority":["atk","spe","spa"],"natures":["Hasty","Jolly","Naive"],"moves":["Giga Drain","Seed Bomb","Force Palm","Energy Ball"],"note":"XP e ₽ por hora em hunts viáveis de Kanto a Sinnoh, em faixas de 25 níveis.","targets":[{"types":["rock","ground"]},{"types":["water"]},{"types":["fighting"]}]},"pvp":{"tier":"B","score":62.9,"role":"physical","priority":["atk","hp","def","spd"],"natures":["Adamant","Impish","Careful"],"moves":["Force Palm","Stun Spore","Seed Bomb","Headbutt"],"note":"Duelo de referência: 62,6/100 (perfil físico). Gen 3: OU; set \"Spore\" com 3/4 golpes por nível (faltam Focus Punch).","smogon":{"tier":"OU","covered":3,"slots":4}},"boss":{"tier":"A","score":69.6,"role":"physical","priority":["atk"],"natures":["Adamant","Lonely","Naughty"],"moves":["Sky Uppercut","Force Palm","Growth","Seed Bomb"],"note":"Dano estimado por segundo contra um alvo só (boss): 175,3, com golpe de reforço mantido ativo."},"general":{"tier":"A","score":64.5}},
      "289": {"id":289,"name":"Slaking","stats":{"hp":110,"atk":130,"def":100,"spa":95,"spd":65,"spe":70},"pve":{"tier":"B","score":66.4,"role":"physical","priority":["atk"],"natures":["Adamant","Lonely","Naughty"],"moves":["Slash","Hammer Arm","Faint Attack","Play Rough"],"fillers":["Faint Attack"],"note":"XP e ₽ por hora em hunts viáveis de Kanto a Sinnoh, em faixas de 25 níveis.","alts":[{"name":"Uproar","reason":"área"},{"name":"Slack Off","reason":"cura"},{"name":"Fling","reason":"cobertura"},{"name":"Punishment","reason":"cobertura"}],"targets":[{"types":["normal"]},{"types":["ice"]},{"types":["water"]}]},"pvp":{"tier":"S","score":76.6,"role":"physical","priority":["atk","def"],"natures":["Impish","Relaxed","Lax"],"moves":["Slack Off","Faint Attack","Focus Punch","Amnesia"],"note":"Duelo de referência: 83,4/100 (perfil físico). Gen 3: OU (sem Truant no jogo); set \"Choice Band\" com 1/4 golpes por nível (faltam Double-Edge, Shadow Ball, Hyper Beam / Earthquake).","smogon":{"tier":"OU","covered":1,"slots":4}},"boss":{"tier":"A","score":60.7,"role":"physical","priority":["atk","spe"],"natures":["Adamant","Lonely","Naughty"],"moves":["Slash","Play Rough","Strength","Focus Punch"],"note":"Dano estimado por segundo contra um alvo só (boss): 152,9."},"general":{"tier":"A","score":67.9}},
      "291": {"id":291,"name":"Ninjask","stats":{"hp":61,"atk":90,"def":45,"spa":50,"spd":50,"spe":160},"pve":{"tier":"B","score":59.7,"role":"physical","priority":["atk","spe"],"natures":["Lonely","Naughty","Hasty"],"moves":["X-Scissor","Bug Bite","Leech Life","Slash"],"note":"XP e ₽ por hora em hunts viáveis de Kanto a Sinnoh, em faixas de 25 níveis.","targets":[{"types":["normal"]},{"types":["grass"]},{"types":["water"]}]},"pvp":{"tier":"D","score":40.6,"role":"physical","priority":["atk","hp","def","spd"],"natures":["Impish","Careful","Lax"],"moves":["Bug Bite","Swords Dance","X-Scissor","Metal Claw"],"note":"Duelo de referência: 43,3/100 (perfil físico). Gen 3: NU (sem Speed Boost nem Baton Pass no jogo); set \"Swords Dance\" com 1/4 golpes por nível (faltam Silver Wind, Aerial Ace, Hidden Power Ground).","smogon":{"tier":"NU","covered":1,"slots":4}},"boss":{"tier":"S","score":83.1,"role":"physical","priority":["atk"],"natures":["Adamant","Lonely","Naughty"],"moves":["Bug Bite","Slash","Swords Dance","X-Scissor"],"note":"Dano estimado por segundo contra um alvo só (boss): 209,4, com golpe de reforço mantido ativo."},"general":{"tier":"B","score":61.1}},
      "292": {"id":292,"name":"Shedinja","stats":{"hp":1,"atk":90,"def":45,"spa":30,"spd":30,"spe":40},"pve":{"tier":"D","score":17.2,"role":"physical","priority":["atk","spe"],"natures":["Hasty","Jolly","Naive"],"moves":["Shadow Sneak","Dig","Metal Claw","Shadow Ball"],"fillers":["Shadow Ball"],"note":"XP e ₽ por hora em hunts viáveis de Kanto a Sinnoh, em faixas de 25 níveis.","alts":[{"name":"Gust","reason":"área"},{"name":"Harden","reason":"reforço"},{"name":"Fury Swipes","reason":"cobertura"},{"name":"Scratch","reason":"cobertura"}],"targets":[{"types":["rock","grass"]},{"types":["water"]},{"types":["fighting","psychic"]}]},"pvp":{"tier":"D","score":12.2,"role":"physical","priority":["atk"],"natures":["Adamant","Brave","Lonely"],"moves":["Shadow Sneak","Metal Claw","Dig","Fury Swipes"],"fillers":["Dig","Fury Swipes"],"note":"Duelo de referência: 9,7/100 (perfil físico). Gen 3: ZU (sem Wonder Guard no jogo); set \"The Shed\" com 1/4 golpes por nível (faltam Swords Dance / Baton Pass, Hidden Power Fighting, Protect / Toxic / Silver Wind).","alts":[{"name":"Scratch","reason":"cobertura"},{"name":"False Swipe","reason":"cobertura"},{"name":"Shadow Ball","reason":"dano"}],"smogon":{"tier":"ZU","covered":1,"slots":4}},"boss":{"tier":"D","score":22.4,"role":"physical","priority":["atk"],"natures":["Adamant","Lonely","Naughty"],"moves":["Metal Claw","Fury Swipes","Scratch","False Swipe"],"fillers":["Fury Swipes","Scratch","False Swipe"],"note":"Dano estimado por segundo contra um alvo só (boss): 56,4.","alts":[{"name":"Harden","reason":"reforço"},{"name":"Leech Life","reason":"cobertura"},{"name":"Gust","reason":"cobertura"},{"name":"Confuse Ray","reason":"utilidade"}]},"general":{"tier":"D","score":17.3}},
      "295": {"id":295,"name":"Exploud","stats":{"hp":104,"atk":91,"def":63,"spa":91,"spd":63,"spe":68},"pve":{"tier":"C","score":50.4,"role":"mixed","priority":["spa","atk","spe"],"natures":["Mild","Rash","Lonely"],"moves":["Stomp","Hyper Voice","Fire Fang","Thunder Fang"],"note":"XP e ₽ por hora em hunts viáveis de Kanto a Sinnoh, em faixas de 25 níveis.","targets":[{"types":["bug","flying"]},{"types":["ground","psychic"]},{"types":["psychic"]}]},"pvp":{"tier":"C","score":54.1,"role":"physical","priority":["atk","hp","def","spd"],"natures":["Impish","Careful","Adamant"],"moves":["Strength","Crunch","Howl","Screech"],"note":"Duelo de referência: 62,2/100 (perfil físico). Gen 3: RU; set \"Mixed Attacker\" com 0/4 golpes por nível (faltam Return, Shadow Ball / Earthquake, Substitute / Earthquake, Flamethrower / Fire Blast / Overheat).","smogon":{"tier":"RU","covered":0,"slots":4}},"boss":{"tier":"B","score":51.7,"role":"physical","priority":["atk","spe"],"natures":["Adamant","Lonely","Naughty"],"moves":["Strength","Stomp","Crunch","Howl"],"note":"Dano estimado por segundo contra um alvo só (boss): 130,3, com golpe de reforço mantido ativo."},"general":{"tier":"C","score":52.1}},
      "297": {"id":297,"name":"Hariyama","stats":{"hp":144,"atk":120,"def":60,"spa":40,"spd":60,"spe":50},"pve":{"tier":"C","score":49.3,"role":"physical","priority":["atk","spa"],"natures":["Mild","Rash","Lonely"],"moves":["Vital Throw","Wake-Up Slap","Force Palm","Arm Thrust"],"fillers":["Arm Thrust"],"note":"XP e ₽ por hora em hunts viáveis de Kanto a Sinnoh, em faixas de 25 níveis.","alts":[{"name":"Brine","reason":"área"},{"name":"Surf","reason":"área"},{"name":"Belly Drum","reason":"reforço"},{"name":"Tackle","reason":"cobertura"}],"targets":[{"types":["steel","rock"]},{"types":["normal"]},{"types":["ice"]}]},"pvp":{"tier":"B","score":60.7,"role":"physical","priority":["atk","hp","def","spd"],"natures":["Impish","Relaxed","Careful"],"moves":["Belly Drum","Close Combat","Vital Throw","Force Palm"],"fillers":["Vital Throw","Force Palm"],"note":"Duelo de referência: 66,1/100 (perfil físico). Gen 3: UUBL; set \"Offensive\" com 1/4 golpes por nível (faltam Cross Chop / Focus Punch, Brick Break / Rock Slide, Hidden Power Bug / Hidden Power Ghost / Rock Slide).","warn":["Belly Drum gasta 50% da vida a cada uso; na luta, só rende com a vida acima da metade."],"alts":[{"name":"Brine","reason":"cobertura"},{"name":"Surf","reason":"cobertura"},{"name":"Sand-Attack","reason":"utilidade"},{"name":"Wake-Up Slap","reason":"dano"}],"smogon":{"tier":"UUBL","covered":1,"slots":4}},"boss":{"tier":"B","score":47.6,"role":"physical","priority":["atk"],"natures":["Adamant","Lonely","Naughty"],"moves":["Force Palm","Wake-Up Slap","Vital Throw","Close Combat"],"note":"Dano estimado por segundo contra um alvo só (boss): 119,8."},"general":{"tier":"C","score":52.5}},
      "301": {"id":301,"name":"Delcatty","stats":{"hp":70,"atk":65,"def":65,"spa":55,"spd":55,"spe":70},"pve":{"tier":"D","score":28.2,"role":"physical","priority":["atk","spe"],"natures":["Hasty","Jolly","Naive"],"moves":["Play Rough","Strength","Faint Attack","Wake-Up Slap"],"note":"XP e ₽ por hora em hunts viáveis de Kanto a Sinnoh, em faixas de 25 níveis.","targets":[{"types":["ground","psychic"]},{"types":["psychic"]},{"types":["bug","ghost"]}]},"pvp":{"tier":"D","score":29.2,"role":"physical","priority":["atk","spe"],"natures":["Relaxed","Impish","Lax"],"moves":["Double-Edge","Strength","Charm","Sing"],"note":"Duelo de referência: 32,5/100 (perfil físico). Gen 3: ZU; set \"Special Wall\" com 1/4 golpes por nível (faltam Body Slam / Hidden Power Grass, Wish, Protect).","smogon":{"tier":"ZU","covered":1,"slots":4}},"boss":{"tier":"C","score":37.5,"role":"physical","priority":["atk","spe"],"natures":["Lonely","Naughty","Adamant"],"moves":["Double-Edge","Strength","Swift","Play Rough"],"fillers":["Play Rough"],"note":"Dano estimado por segundo contra um alvo só (boss): 94,4.","alts":[{"name":"Faint Attack","reason":"cobertura"},{"name":"Wake-Up Slap","reason":"cobertura"},{"name":"Sing","reason":"utilidade"},{"name":"Covet","reason":"dano"}]},"general":{"tier":"D","score":31.6}},
      "302": {"id":302,"name":"Sableye","stats":{"hp":50,"atk":75,"def":75,"spa":65,"spd":65,"spe":50},"pve":{"tier":"C","score":47.1,"role":"physical","priority":["atk","spa"],"natures":["Mild","Rash","Quiet"],"moves":["Faint Attack","Punishment","Shadow Claw","Shadow Ball"],"note":"XP e ₽ por hora em hunts viáveis de Kanto a Sinnoh, em faixas de 25 níveis.","targets":[{"types":["fighting"]},{"types":["normal"]},{"types":["psychic","fairy"]}]},"pvp":{"tier":"D","score":37.4,"role":"mixed","priority":["spa","atk","hp"],"natures":["Mild","Lonely","Rash"],"moves":["Faint Attack","Shadow Ball","Confuse Ray","Zen Headbutt"],"note":"Duelo de referência: 39,2/100 (perfil misto). Gen 3: NU; set \"Wall\" com 2/4 golpes por nível (faltam Toxic, Recover).","smogon":{"tier":"NU","covered":2,"slots":4}},"boss":{"tier":"D","score":31.9,"role":"mixed","priority":["atk","spa"],"natures":["Lonely","Naughty","Mild"],"moves":["Punishment","Zen Headbutt","Shadow Claw","Shadow Ball"],"fillers":["Punishment","Zen Headbutt"],"note":"Dano estimado por segundo contra um alvo só (boss): 80,3.","alts":[{"name":"Faint Attack","reason":"cobertura"},{"name":"Power Gem","reason":"cobertura"},{"name":"Detect","reason":"utilidade"},{"name":"Confuse Ray","reason":"utilidade"}]},"general":{"tier":"D","score":38.8}},
      "303": {"id":303,"name":"Mawile","stats":{"hp":50,"atk":85,"def":85,"spa":55,"spd":55,"spe":50},"pve":{"tier":"D","score":39.6,"role":"physical","priority":["atk"],"natures":["Lonely","Naughty","Mild"],"moves":["Fairy Wind","Iron Head","Play Rough","Crunch"],"note":"XP e ₽ por hora em hunts viáveis de Kanto a Sinnoh, em faixas de 25 níveis.","targets":[{"types":["fighting"]},{"types":["psychic","fairy"]},{"types":["ghost"]}]},"pvp":{"tier":"C","score":50.8,"role":"physical","priority":["atk","spe","hp"],"natures":["Jolly","Hasty","Impish"],"moves":["Iron Head","Bite","Iron Defense","Stockpile"],"note":"Duelo de referência: 59/100 (perfil físico). Gen 3: PU; set \"Defensive\" com 1/4 golpes por nível (faltam Seismic Toss / Hidden Power Steel, Toxic, Protect).","smogon":{"tier":"PU","covered":1,"slots":4}},"boss":{"tier":"C","score":34.5,"role":"physical","priority":["atk"],"natures":["Adamant","Lonely","Naughty"],"moves":["Iron Head","Sucker Punch","Play Rough","Crunch"],"fillers":["Sucker Punch"],"note":"Dano estimado por segundo contra um alvo só (boss): 86,9.","alts":[{"name":"Iron Defense","reason":"reforço"},{"name":"Stockpile","reason":"reforço"},{"name":"ViceGrip","reason":"cobertura"},{"name":"Astonish","reason":"cobertura"}]},"general":{"tier":"D","score":41.6}},
      "306": {"id":306,"name":"Aggron","stats":{"hp":70,"atk":110,"def":180,"spa":60,"spd":60,"spe":50},"pve":{"tier":"A","score":75,"role":"mixed","priority":["atk","spa"],"natures":["Lonely","Naughty","Brave"],"moves":["Metal Burst","Iron Head","Metal Claw","Iron Tail"],"fillers":["Iron Head","Iron Tail"],"note":"XP e ₽ por hora em hunts viáveis de Kanto a Sinnoh, em faixas de 25 níveis.","alts":[{"name":"Double-Edge","reason":"cobertura"},{"name":"Surf","reason":"área"},{"name":"Take Down","reason":"cobertura"},{"name":"Harden","reason":"reforço"}],"targets":[{"types":["grass","ice"]},{"types":["ice","ghost"]},{"types":["normal"]}]},"pvp":{"tier":"B","score":57,"role":"physical","priority":["atk","hp","spd"],"natures":["Careful","Gentle","Jolly"],"moves":["Iron Head","Mud-Slap","Iron Defense","Metal Burst"],"note":"Duelo de referência: 61,3/100 (perfil físico). Gen 3: RU; set \"Choice Band\" com 2/4 golpes por nível (faltam Earthquake, Rock Slide).","smogon":{"tier":"RU","covered":2,"slots":4}},"boss":{"tier":"B","score":48.8,"role":"physical","priority":["atk"],"natures":["Adamant","Lonely","Naughty"],"moves":["Metal Claw","Iron Head","Double-Edge","Metal Burst"],"note":"Dano estimado por segundo contra um alvo só (boss): 122,9."},"general":{"tier":"B","score":60.3}},
      "308": {"id":308,"name":"Medicham","stats":{"hp":60,"atk":60,"def":75,"spa":60,"spd":75,"spe":80},"pve":{"tier":"D","score":29.3,"role":"physical","priority":["atk"],"natures":["Adamant","Lonely","Naughty"],"moves":["Hi Jump Kick","Force Palm","Confusion","ThunderPunch"],"note":"XP e ₽ por hora em hunts viáveis de Kanto a Sinnoh, em faixas de 25 níveis.","targets":[{"types":["fighting"]},{"types":["rock","grass"]},{"types":["grass","dark"]}]},"pvp":{"tier":"C","score":42.7,"role":"physical","priority":["atk","hp","def"],"natures":["Adamant","Impish","Careful"],"moves":["Hi Jump Kick","Force Palm","Recover","Confusion"],"note":"Duelo de referência: 46/100 (perfil físico). Gen 3: NU (sem Pure Power no jogo); set \"Choice Band\" com 1/4 golpes por nível (faltam Shadow Ball, Rock Slide, Fake Out / Focus Punch).","smogon":{"tier":"NU","covered":1,"slots":4}},"boss":{"tier":"C","score":39.9,"role":"physical","priority":["atk","spe"],"natures":["Adamant","Lonely","Naughty"],"moves":["Hi Jump Kick","Force Palm","Fire Punch","Meditate"],"note":"Dano estimado por segundo contra um alvo só (boss): 100,4, com golpe de reforço mantido ativo."},"general":{"tier":"D","score":37.3}},
      "310": {"id":310,"name":"Manectric","stats":{"hp":70,"atk":75,"def":60,"spa":105,"spd":60,"spe":105},"pve":{"tier":"S","score":90.6,"role":"mixed","priority":["spa","atk"],"natures":["Mild","Rash","Lonely"],"moves":["Spark","Discharge","Quick Attack","Fire Fang"],"fillers":["Quick Attack","Fire Fang"],"note":"XP e ₽ por hora em hunts viáveis de Kanto a Sinnoh, em faixas de 25 níveis.","alts":[{"name":"Bite","reason":"cobertura"},{"name":"Howl","reason":"reforço"},{"name":"Swift","reason":"cobertura"},{"name":"Thunder Wave","reason":"utilidade"}],"targets":[{"types":["water","flying"]},{"types":["normal","flying"]},{"types":["bug","flying"]}]},"pvp":{"tier":"C","score":52,"role":"mixed","priority":["atk","spa","hp","def"],"natures":["Quiet","Mild","Rash"],"moves":["Bite","Thunder","Thunder Fang","Thunder Wave"],"note":"Duelo de referência: 58,7/100 (perfil misto). Gen 3: RUBL; set \"Special Sweeper\" com 0/4 golpes por nível (faltam Thunderbolt, Substitute, Crunch, Hidden Power Ice / Hidden Power Grass).","smogon":{"tier":"RUBL","covered":0,"slots":4}},"boss":{"tier":"B","score":45,"role":"mixed","priority":["atk","spa"],"natures":["Lonely","Naughty","Brave"],"moves":["Thunder","Spark","Strength","Howl"],"note":"Dano estimado por segundo contra um alvo só (boss): 113,4, com golpe de reforço mantido ativo."},"general":{"tier":"B","score":62.5}},
      "311": {"id":311,"name":"Plusle","stats":{"hp":60,"atk":50,"def":40,"spa":85,"spd":75,"spe":95},"pve":{"tier":"A","score":79.8,"role":"mixed","priority":["spa","atk"],"natures":["Lonely","Naughty","Mild"],"moves":["Spark","Discharge","Last Resort","Quick Attack"],"fillers":["Last Resort","Quick Attack"],"note":"XP e ₽ por hora em hunts viáveis de Kanto a Sinnoh, em faixas de 25 níveis.","alts":[{"name":"Agility","reason":"reforço"},{"name":"Nasty Plot","reason":"reforço"},{"name":"Swift","reason":"cobertura"},{"name":"Mud-Slap","reason":"cobertura"}],"targets":[{"types":["water","flying"]},{"types":["water"]},{"types":["bug","flying"]}]},"pvp":{"tier":"B","score":58.9,"role":"special","priority":["spa","hp","def","spd"],"natures":["Bold","Relaxed","Calm"],"moves":["Thunder","Discharge","Nasty Plot","Fake Tears"],"note":"Duelo de referência: 65,2/100 (perfil especial). Gen 3: NU; set \"Special Attacker\" com 2/4 golpes por nível (faltam Thunderbolt, Hidden Power Ice / Hidden Power Grass).","smogon":{"tier":"NU","covered":2,"slots":4}},"boss":{"tier":"B","score":54,"role":"special","priority":["spa"],"natures":["Mild","Modest","Rash"],"moves":["Thunder","Nasty Plot","Discharge","Swift"],"note":"Dano estimado por segundo contra um alvo só (boss): 136, com golpe de reforço mantido ativo."},"general":{"tier":"A","score":64.2}},
      "312": {"id":312,"name":"Minun","stats":{"hp":60,"atk":40,"def":50,"spa":75,"spd":85,"spe":95},"pve":{"tier":"A","score":70.7,"role":"mixed","priority":["spa","atk","spe"],"natures":["Mild","Rash","Hasty"],"moves":["Spark","Discharge","Trump Card","Quick Attack"],"fillers":["Trump Card","Quick Attack"],"note":"XP e ₽ por hora em hunts viáveis de Kanto a Sinnoh, em faixas de 25 níveis.","alts":[{"name":"Agility","reason":"reforço"},{"name":"Nasty Plot","reason":"reforço"},{"name":"Swift","reason":"cobertura"},{"name":"Mud-Slap","reason":"cobertura"}],"targets":[{"types":["water","flying"]},{"types":["normal","flying"]},{"types":["water"]}]},"pvp":{"tier":"C","score":50.7,"role":"special","priority":["spa","hp","spd"],"natures":["Calm","Gentle","Sassy"],"moves":["Thunder","Discharge","Trump Card","Nasty Plot"],"note":"Duelo de referência: 56/100 (perfil especial). Gen 3: PU; set \"Support\" com 2/4 golpes por nível (faltam Thunderbolt, Hidden Power Grass / Seismic Toss / Hidden Power Ice).","smogon":{"tier":"PU","covered":2,"slots":4}},"boss":{"tier":"B","score":49.3,"role":"special","priority":["spa"],"natures":["Mild","Modest","Rash"],"moves":["Thunder","Trump Card","Nasty Plot","Discharge"],"note":"Dano estimado por segundo contra um alvo só (boss): 124,3, com golpe de reforço mantido ativo."},"general":{"tier":"B","score":56.9}},
      "313": {"id":313,"name":"Volbeat","stats":{"hp":65,"atk":73,"def":55,"spa":47,"spd":75,"spe":85},"pve":{"tier":"D","score":33.9,"role":"mixed","priority":["spa","atk","spe"],"natures":["Mild","Rash","Quiet"],"moves":["Signal Beam","Bug Buzz","Zen Headbutt","Play Rough"],"note":"XP e ₽ por hora em hunts viáveis de Kanto a Sinnoh, em faixas de 25 níveis.","targets":[{"types":["fighting"]},{"types":["ground","psychic"]},{"types":["psychic"]}]},"pvp":{"tier":"D","score":35.3,"role":"special","priority":["spa","hp"],"natures":["Modest","Mild","Quiet"],"moves":["Tail Glow","Mud-Slap","Signal Beam","Bug Buzz"],"note":"Duelo de referência: 36,7/100 (perfil especial). Gen 3: ZU; set \"Wallbreaker\" com 3/4 golpes por nível (faltam Brick Break).","smogon":{"tier":"ZU","covered":3,"slots":4}},"boss":{"tier":"C","score":35.7,"role":"mixed","priority":["spa","atk"],"natures":["Mild","Quiet","Rash"],"moves":["Double-Edge","Tail Glow","Bug Buzz","Signal Beam"],"note":"Dano estimado por segundo contra um alvo só (boss): 90, com golpe de reforço mantido ativo."},"general":{"tier":"D","score":35}},
      "314": {"id":314,"name":"Illumise","stats":{"hp":65,"atk":47,"def":55,"spa":73,"spd":75,"spe":85},"pve":{"tier":"D","score":23.6,"role":"special","priority":["spa"],"natures":["Mild","Rash","Quiet"],"moves":["Bug Buzz","Swift","Play Rough","Zen Headbutt"],"note":"XP e ₽ por hora em hunts viáveis de Kanto a Sinnoh, em faixas de 25 níveis.","targets":[{"types":["water"]},{"types":["grass","dark"]},{"types":["bug","ghost"]}]},"pvp":{"tier":"D","score":30.5,"role":"special","priority":["spa","atk","hp","spd"],"natures":["Calm","Gentle","Mild"],"moves":["Bug Buzz","Swift","Zen Headbutt","Mud-Slap"],"note":"Duelo de referência: 33,3/100 (perfil especial). Gen 3: ZU; set \"Support\" com 1/4 golpes por nível (faltam Thunderbolt, Ice Punch, Thunder Wave / Light Screen).","smogon":{"tier":"ZU","covered":1,"slots":4}},"boss":{"tier":"D","score":24.1,"role":"mixed","priority":["spa","atk"],"natures":["Mild","Rash","Lonely"],"moves":["Bug Buzz","Swift","Zen Headbutt","Play Rough"],"note":"Dano estimado por segundo contra um alvo só (boss): 60,8."},"general":{"tier":"D","score":26.1}},
      "317": {"id":317,"name":"Swalot","stats":{"hp":100,"atk":73,"def":83,"spa":73,"spd":83,"spe":55},"pve":{"tier":"C","score":50.2,"role":"mixed","priority":["atk","spa","spe"],"natures":["Hasty","Naive","Quiet"],"moves":["Sludge","Sludge Bomb","Gunk Shot","Amnesia"],"fillers":["Amnesia"],"note":"XP e ₽ por hora em hunts viáveis de Kanto a Sinnoh, em faixas de 25 níveis.","alts":[{"name":"Stockpile","reason":"reforço"},{"name":"Yawn","reason":"utilidade"},{"name":"Toxic","reason":"utilidade"}],"targets":[{"types":["grass","ice"]},{"types":["electric"]},{"types":["grass"]}]},"pvp":{"tier":"C","score":46.4,"role":"mixed","priority":["atk","spa","hp","spe"],"natures":["Naive","Hasty","Quiet"],"moves":["Body Slam","Stockpile","Sludge Bomb","Mud-Slap"],"note":"Duelo de referência: 48,5/100 (perfil misto). Gen 3: PU; set \"Specially Defensive\" com 3/4 golpes por nível (faltam Explosion).","smogon":{"tier":"PU","covered":3,"slots":4}},"boss":{"tier":"D","score":31.2,"role":"mixed","priority":["spa","atk","spe"],"natures":["Mild","Rash","Lonely"],"moves":["Sludge","Body Slam","Sludge Bomb","Gunk Shot"],"note":"Dano estimado por segundo contra um alvo só (boss): 78,6."},"general":{"tier":"C","score":42.6}},
      "319": {"id":319,"name":"Sharpedo","stats":{"hp":70,"atk":120,"def":40,"spa":95,"spd":40,"spe":95},"pve":{"tier":"C","score":56,"role":"mixed","priority":["spa","atk","spe"],"natures":["Hasty","Naive","Mild"],"moves":["Surf","Night Slash","Aqua Jet","Dive"],"note":"XP e ₽ por hora em hunts viáveis de Kanto a Sinnoh, em faixas de 25 níveis.","targets":[{"types":["normal"]},{"types":["rock","steel"]},{"types":["fire","ground"]}]},"pvp":{"tier":"B","score":57.7,"role":"physical","priority":["atk","hp","def","spd"],"natures":["Impish","Careful","Adamant"],"moves":["Agility","Assurance","Crunch","Screech"],"note":"Duelo de referência: 64,3/100 (perfil físico). Gen 3: RU; set \"Sharknado\" com 1/4 golpes por nível (faltam Hydro Pump, Ice Beam, Endure).","smogon":{"tier":"RU","covered":1,"slots":4}},"boss":{"tier":"A","score":65.6,"role":"physical","priority":["atk"],"natures":["Adamant","Lonely","Naughty"],"moves":["Bite","Crunch","Assurance","Agility"],"note":"Dano estimado por segundo contra um alvo só (boss): 165,3, com golpe de reforço mantido ativo."},"general":{"tier":"B","score":59.8}},
      "321": {"id":321,"name":"Wailord","stats":{"hp":170,"atk":90,"def":45,"spa":90,"spd":45,"spe":60},"pve":{"tier":"B","score":60.5,"role":"special","priority":["spa"],"natures":["Mild","Rash","Modest"],"moves":["Surf","Water Pulse","Dive","Rest"],"fillers":["Rest"],"note":"XP e ₽ por hora em hunts viáveis de Kanto a Sinnoh, em faixas de 25 níveis.","alts":[{"name":"Amnesia","reason":"reforço"},{"name":"Bounce","reason":"área"},{"name":"Water Gun","reason":"área"},{"name":"Astonish","reason":"cobertura"}],"targets":[{"types":["fighting"]},{"types":["fire"]},{"types":["normal","flying"]}]},"pvp":{"tier":"B","score":58.1,"role":"mixed","priority":["spa","atk","hp","spd"],"natures":["Sassy","Relaxed","Lax"],"moves":["Surf","Waterfall","Rest","Hydro Pump"],"note":"Duelo de referência: 63,9/100 (perfil misto). Gen 3: NU; set \"Offensive\" com 2/4 golpes por nível (faltam Self-Destruct, Ice Beam).","smogon":{"tier":"NU","covered":2,"slots":4}},"boss":{"tier":"C","score":43.7,"role":"mixed","priority":["spa","atk"],"natures":["Mild","Rash","Quiet"],"moves":["Surf","Water Pulse","Waterfall","Hydro Pump"],"note":"Dano estimado por segundo contra um alvo só (boss): 110,2."},"general":{"tier":"B","score":54.1}},
      "323": {"id":323,"name":"Camerupt","stats":{"hp":70,"atk":100,"def":70,"spa":105,"spd":75,"spe":40},"pve":{"tier":"A","score":80.1,"role":"special","priority":["spa"],"natures":["Mild","Modest","Rash"],"moves":["Lava Plume","Earthquake","Double-Edge","Earth Power"],"fillers":["Double-Edge","Earth Power"],"note":"XP e ₽ por hora em hunts viáveis de Kanto a Sinnoh, em faixas de 25 níveis.","alts":[{"name":"Rock Slide","reason":"área"},{"name":"Take Down","reason":"cobertura"},{"name":"Amnesia","reason":"reforço"},{"name":"Tackle","reason":"cobertura"}],"targets":[{"types":["grass","ice"]},{"types":["poison","fighting"]},{"types":["bug"]}]},"pvp":{"tier":"B","score":56.7,"role":"special","priority":["spa","spe","hp"],"natures":["Modest","Quiet","Rash"],"moves":["Flamethrower","Amnesia","Earth Power","Lava Plume"],"note":"Duelo de referência: 59,9/100 (perfil especial). Gen 3: RU; set \"Physically Defensive\" com 3/4 golpes por nível (faltam Protect / Explosion).","smogon":{"tier":"RU","covered":3,"slots":4}},"boss":{"tier":"B","score":48.3,"role":"mixed","priority":["spa","atk"],"natures":["Mild","Rash","Lonely"],"moves":["Flamethrower","Earthquake","Earth Power","Lava Plume"],"note":"Dano estimado por segundo contra um alvo só (boss): 121,7."},"general":{"tier":"B","score":61.7}},
      "324": {"id":324,"name":"Torkoal","stats":{"hp":70,"atk":85,"def":140,"spa":85,"spd":70,"spe":20},"pve":{"tier":"A","score":70.5,"role":"special","priority":["spa"],"natures":["Mild","Modest","Quiet"],"moves":["Ember","Lava Plume","Body Slam","Fire Spin"],"fillers":["Body Slam","Fire Spin"],"note":"XP e ₽ por hora em hunts viáveis de Kanto a Sinnoh, em faixas de 25 níveis.","alts":[{"name":"Rapid Spin","reason":"área"},{"name":"Smog","reason":"área"},{"name":"Curse","reason":"reforço"},{"name":"Iron Defense","reason":"reforço"}],"targets":[{"types":["grass","ice"]},{"types":["poison","bug"]},{"types":["grass"]}]},"pvp":{"tier":"C","score":52.5,"role":"special","priority":["spa","hp","spe","spd"],"natures":["Modest","Sassy","Mild"],"moves":["Flamethrower","Body Slam","Amnesia","Lava Plume"],"note":"Duelo de referência: 57,6/100 (perfil especial). Gen 3: NU; set \"Tank\" com 2/4 golpes por nível (faltam Toxic, Hidden Power Grass / Rock Slide).","smogon":{"tier":"NU","covered":2,"slots":4}},"boss":{"tier":"D","score":30.7,"role":"special","priority":["spa"],"natures":["Mild","Modest","Rash"],"moves":["Flamethrower","Heat Wave","Lava Plume","Curse"],"fillers":["Curse"],"note":"Dano estimado por segundo contra um alvo só (boss): 77,3.","alts":[{"name":"Iron Defense","reason":"reforço"},{"name":"Amnesia","reason":"reforço"},{"name":"Protect","reason":"utilidade"},{"name":"Smokescreen","reason":"utilidade"}]},"general":{"tier":"C","score":51.2}},
      "326": {"id":326,"name":"Grumpig","stats":{"hp":80,"atk":45,"def":65,"spa":90,"spd":110,"spe":80},"pve":{"tier":"A","score":72.3,"role":"special","priority":["spa"],"natures":["Mild","Rash","Modest"],"moves":["Psychic","Psybeam","Power Gem","Bounce"],"fillers":["Psybeam"],"note":"XP e ₽ por hora em hunts viáveis de Kanto a Sinnoh, em faixas de 25 níveis.","alts":[{"name":"Rest","reason":"cura"},{"name":"Swift","reason":"cobertura"},{"name":"Mud-Slap","reason":"cobertura"},{"name":"Confuse Ray","reason":"utilidade"}],"targets":[{"types":["poison","fighting"]},{"types":["bug","flying"]},{"types":["water"]}]},"pvp":{"tier":"C","score":47.3,"role":"special","priority":["spa","hp","spd","spe"],"natures":["Modest","Calm","Rash"],"moves":["Psybeam","Zen Headbutt","Psychic","Mud-Slap"],"note":"Duelo de referência: 47,6/100 (perfil especial). Gen 3: UU; set \"Special Sweeper\" com 2/4 golpes por nível (faltam Calm Mind, Hidden Power Dark / Fire Punch / Ice Punch).","smogon":{"tier":"UU","covered":2,"slots":4}},"boss":{"tier":"C","score":36,"role":"mixed","priority":["spa","atk"],"natures":["Mild","Rash","Quiet"],"moves":["Psybeam","Zen Headbutt","Psychic","Power Gem"],"note":"Dano estimado por segundo contra um alvo só (boss): 90,6."},"general":{"tier":"C","score":51.9}},
      "327": {"id":327,"name":"Spinda","stats":{"hp":60,"atk":60,"def":60,"spa":60,"spd":60,"spe":60},"pve":{"tier":"C","score":51.4,"role":"physical","priority":["atk","spe"],"natures":["Lonely","Naughty","Hasty"],"moves":["Thrash","Faint Attack","Uproar","Dizzy Punch"],"fillers":["Faint Attack","Uproar","Dizzy Punch"],"note":"XP e ₽ por hora em hunts viáveis de Kanto a Sinnoh, em faixas de 25 níveis.","alts":[{"name":"Sucker Punch","reason":"cobertura"},{"name":"Hypnosis","reason":"utilidade"},{"name":"Teeter Dance","reason":"utilidade"},{"name":"Swift","reason":"dano"}],"targets":[{"types":["normal"]},{"types":["bug"]},{"types":["water"]}]},"pvp":{"tier":"D","score":36.6,"role":"physical","priority":["atk"],"natures":["Adamant","Brave","Lonely"],"moves":["Thrash","Psybeam","Faint Attack","Dizzy Punch"],"fillers":["Psybeam","Dizzy Punch"],"note":"Duelo de referência: 42,4/100 (perfil físico). Gen 3: ZU; set \"Calm Mind + Baton Pass\" com 1/4 golpes por nível (faltam Thunder Punch / Substitute / Snatch, Calm Mind, Baton Pass).","alts":[{"name":"Mud-Slap","reason":"cobertura"},{"name":"Double-Edge","reason":"dano"},{"name":"Rock Smash","reason":"cobertura"},{"name":"Sucker Punch","reason":"dano"}],"smogon":{"tier":"ZU","covered":1,"slots":4}},"boss":{"tier":"C","score":43,"role":"physical","priority":["atk"],"natures":["Brave","Adamant","Lonely"],"moves":["Thrash","Double-Edge","Sucker Punch","Dizzy Punch"],"fillers":["Sucker Punch","Dizzy Punch"],"note":"Dano estimado por segundo contra um alvo só (boss): 108,3.","alts":[{"name":"Psybeam","reason":"cobertura"},{"name":"Faint Attack","reason":"cobertura"},{"name":"Hypnosis","reason":"utilidade"},{"name":"Teeter Dance","reason":"utilidade"}]},"general":{"tier":"C","score":43.7}},
      "330": {"id":330,"name":"Flygon","stats":{"hp":80,"atk":100,"def":80,"spa":80,"spd":80,"spe":100},"pve":{"tier":"B","score":65.3,"role":"mixed","priority":["spa","atk"],"natures":["Mild","Rash","Quiet"],"moves":["Earth Power","Dig","DragonBreath","Bite"],"fillers":["Bite"],"note":"XP e ₽ por hora em hunts viáveis de Kanto a Sinnoh, em faixas de 25 níveis.","alts":[{"name":"Crunch","reason":"cobertura"},{"name":"Faint Attack","reason":"cobertura"},{"name":"Sand-Attack","reason":"utilidade"},{"name":"Mud-Slap","reason":"dano"}],"targets":[{"types":["electric"]},{"types":["rock"]},{"types":["water"]}]},"pvp":{"tier":"C","score":54.5,"role":"special","priority":["spa","hp","spd","def"],"natures":["Modest","Mild","Rash"],"moves":["DragonBreath","Earth Power","Dig","Fly"],"note":"Duelo de referência: 56,7/100 (perfil especial). Gen 3: OU; set \"Choice Band\" com 1/4 golpes por nível (faltam Earthquake, Rock Slide, Hidden Power Bug).","smogon":{"tier":"OU","covered":1,"slots":4}},"boss":{"tier":"C","score":41.3,"role":"mixed","priority":["atk","spa","spe"],"natures":["Lonely","Naughty","Mild"],"moves":["Crunch","Strength","DragonBreath","Earth Power"],"note":"Dano estimado por segundo contra um alvo só (boss): 104."},"general":{"tier":"C","score":53.7}},
      "332": {"id":332,"name":"Cacturne","stats":{"hp":70,"atk":115,"def":60,"spa":115,"spd":60,"spe":55},"pve":{"tier":"C","score":53,"role":"mixed","priority":["atk","spa","spe"],"natures":["Lonely","Naughty","Hasty"],"moves":["Energy Ball","Faint Attack","Payback","Sucker Punch"],"fillers":["Energy Ball"],"note":"XP e ₽ por hora em hunts viáveis de Kanto a Sinnoh, em faixas de 25 níveis.","alts":[{"name":"Needle Arm","reason":"cobertura"},{"name":"Growth","reason":"reforço"},{"name":"Strength","reason":"cobertura"},{"name":"Leech Seed","reason":"utilidade"}],"targets":[{"types":["ghost"]},{"types":["psychic"]},{"types":["ghost","flying"]}]},"pvp":{"tier":"C","score":45.5,"role":"mixed","priority":["atk","spa"],"natures":["Rash","Mild","Lonely"],"moves":["Payback","Energy Ball","Sucker Punch","Needle Arm"],"fillers":["Needle Arm"],"note":"Duelo de referência: 50,3/100 (perfil misto). Gen 3: NU; set \"Bulky Spikes\" com 2/4 golpes por nível (faltam Giga Drain, Hidden Power Dark).","alts":[{"name":"Pin Missile","reason":"cobertura"},{"name":"Acid","reason":"cobertura"},{"name":"Absorb","reason":"dano"}],"smogon":{"tier":"NU","covered":2,"slots":4}},"boss":{"tier":"A","score":67,"role":"mixed","priority":["atk","spa","spe"],"natures":["Lonely","Naughty","Hasty"],"moves":["Payback","Energy Ball","Needle Arm","Growth"],"note":"Dano estimado por segundo contra um alvo só (boss): 168,7, com golpe de reforço mantido ativo."},"general":{"tier":"B","score":55.2}},
      "334": {"id":334,"name":"Altaria","stats":{"hp":75,"atk":70,"def":90,"spa":70,"spd":105,"spe":80},"pve":{"tier":"C","score":54.6,"role":"mixed","priority":["atk","spa","spe"],"natures":["Hasty","Naive","Lonely"],"moves":["Pluck","Sky Attack","Dragon Pulse","Fly"],"note":"XP e ₽ por hora em hunts viáveis de Kanto a Sinnoh, em faixas de 25 níveis.","targets":[{"types":["grass","poison"]},{"types":["fighting"]},{"types":["poison","fighting"]}]},"pvp":{"tier":"B","score":58,"role":"mixed","priority":["atk","spa","hp","def"],"natures":["Quiet","Relaxed","Rash"],"moves":["Pluck","Moonblast","Dragon Dance","DragonBreath"],"note":"Duelo de referência: 63,8/100 (perfil misto). Gen 3: UU; set \"Staller\" com 1/4 golpes por nível (faltam Toxic / Hidden Power Grass, Fire Blast / Flamethrower, Rest).","smogon":{"tier":"UU","covered":1,"slots":4}},"boss":{"tier":"B","score":47.3,"role":"physical","priority":["atk"],"natures":["Adamant","Lonely","Naughty"],"moves":["Pluck","Dragon Dance","Sky Attack","Take Down"],"note":"Dano estimado por segundo contra um alvo só (boss): 119,2, com golpe de reforço mantido ativo."},"general":{"tier":"C","score":53.3}},
      "335": {"id":335,"name":"Zangoose","stats":{"hp":73,"atk":115,"def":60,"spa":60,"spd":60,"spe":90},"pve":{"tier":"C","score":49,"role":"physical","priority":["atk"],"natures":["Adamant","Lonely","Naughty"],"moves":["Slash","X-Scissor","Crush Claw","Close Combat"],"note":"XP e ₽ por hora em hunts viáveis de Kanto a Sinnoh, em faixas de 25 níveis.","targets":[{"types":["bug"]},{"types":["ground","psychic"]},{"types":["psychic"]}]},"pvp":{"tier":"B","score":58.8,"role":"physical","priority":["atk","hp","def","spd"],"natures":["Impish","Relaxed","Careful"],"moves":["Slash","Scratch","Swords Dance","Crush Claw"],"fillers":["Crush Claw"],"note":"Duelo de referência: 60/100 (perfil físico). Gen 3: UUBL; set \"Swords Dance\" com 2/4 golpes por nível (faltam Return, Shadow Ball).","alts":[{"name":"Pursuit","reason":"cobertura"},{"name":"Fury Cutter","reason":"cobertura"},{"name":"Swift","reason":"dano"},{"name":"Quick Attack","reason":"dano"}],"smogon":{"tier":"UUBL","covered":2,"slots":4}},"boss":{"tier":"S","score":96.8,"role":"physical","priority":["atk","spe"],"natures":["Adamant","Lonely","Naughty"],"moves":["Slash","Strength","Crush Claw","Swords Dance"],"note":"Dano estimado por segundo contra um alvo só (boss): 243,9, com golpe de reforço mantido ativo."},"general":{"tier":"A","score":68.2}},
      "336": {"id":336,"name":"Seviper","stats":{"hp":73,"atk":100,"def":60,"spa":100,"spd":60,"spe":65},"pve":{"tier":"D","score":40.8,"role":"physical","priority":["atk","spe"],"natures":["Hasty","Jolly","Naive"],"moves":["Poison Tail","Poison Jab","Poison Fang","Crunch"],"note":"XP e ₽ por hora em hunts viáveis de Kanto a Sinnoh, em faixas de 25 níveis.","targets":[{"types":["fighting"]},{"types":["grass"]},{"types":["water"]}]},"pvp":{"tier":"B","score":59.5,"role":"physical","priority":["atk","hp","spd","def"],"natures":["Adamant","Careful","Impish"],"moves":["Poison Jab","Bite","Screech","Glare"],"note":"Duelo de referência: 66,7/100 (perfil físico). Gen 3: PU; set \"Mixed Breaker\" com 2/4 golpes por nível (faltam Sludge Bomb, Earthquake).","smogon":{"tier":"PU","covered":2,"slots":4}},"boss":{"tier":"C","score":38.4,"role":"physical","priority":["atk","spe"],"natures":["Adamant","Lonely","Naughty"],"moves":["Poison Tail","Poison Jab","Wring Out","Crunch"],"fillers":["Wring Out"],"note":"Dano estimado por segundo contra um alvo só (boss): 96,8.","alts":[{"name":"Swift","reason":"cobertura"},{"name":"Lick","reason":"cobertura"},{"name":"Glare","reason":"utilidade"},{"name":"Swagger","reason":"utilidade"}]},"general":{"tier":"C","score":46.2}},
      "337": {"id":337,"name":"Lunatone","stats":{"hp":70,"atk":55,"def":65,"spa":95,"spd":85,"spe":70},"pve":{"tier":"A","score":69,"role":"special","priority":["spa"],"natures":["Mild","Modest","Rash"],"moves":["Psychic","Moonblast","Confusion","Rock Throw"],"fillers":["Confusion","Rock Throw"],"note":"XP e ₽ por hora em hunts viáveis de Kanto a Sinnoh, em faixas de 25 níveis.","alts":[{"name":"Harden","reason":"reforço"},{"name":"Rock Polish","reason":"reforço"},{"name":"Hypnosis","reason":"utilidade"}],"targets":[{"types":["poison","fighting"]},{"types":["normal"]},{"types":["water"]}]},"pvp":{"tier":"C","score":43.3,"role":"special","priority":["spa","hp","spd"],"natures":["Quiet","Mild","Modest"],"moves":["Moonblast","Psychic","Confusion","Hypnosis"],"note":"Duelo de referência: 42,8/100 (perfil especial). Gen 3: UU; set \"Calm Mind + Baton Pass\" com 2/4 golpes por nível (faltam Baton Pass, Calm Mind).","smogon":{"tier":"UU","covered":2,"slots":4}},"boss":{"tier":"C","score":35.5,"role":"special","priority":["spa","spe"],"natures":["Mild","Modest","Rash"],"moves":["Moonblast","Psychic","Swift","Confusion"],"note":"Dano estimado por segundo contra um alvo só (boss): 89,4."},"general":{"tier":"C","score":49.3}},
      "338": {"id":338,"name":"Solrock","stats":{"hp":70,"atk":95,"def":85,"spa":55,"spd":65,"spe":70},"pve":{"tier":"C","score":46.9,"role":"physical","priority":["atk"],"natures":["Lonely","Naughty","Mild"],"moves":["Rock Slide","SolarBeam","Rock Throw","Harden"],"fillers":["Harden"],"note":"XP e ₽ por hora em hunts viáveis de Kanto a Sinnoh, em faixas de 25 níveis.","alts":[{"name":"Rock Polish","reason":"reforço"},{"name":"Cosmic Power","reason":"reforço"}],"targets":[{"types":["fire"]},{"types":["bug","flying"]},{"types":["water"]}]},"pvp":{"tier":"D","score":34.2,"role":"physical","priority":["atk"],"natures":["Careful","Gentle","Adamant"],"moves":["Tackle","Rock Throw","Confusion","Rock Polish"],"note":"Duelo de referência: 31,5/100 (perfil físico). Gen 3: UU; set \"Reflect\" com 2/4 golpes por nível (faltam Reflect, Earthquake).","smogon":{"tier":"UU","covered":2,"slots":4}},"boss":{"tier":"D","score":28,"role":"mixed","priority":["atk","spa"],"natures":["Lonely","Naughty","Brave"],"moves":["Rock Throw","Rock Slide","SolarBeam","Confusion"],"note":"Dano estimado por segundo contra um alvo só (boss): 70,5."},"general":{"tier":"D","score":36.4}},
      "340": {"id":340,"name":"Whiscash","stats":{"hp":110,"atk":78,"def":73,"spa":76,"spd":71,"spe":60},"pve":{"tier":"A","score":75.4,"role":"mixed","priority":["spa","atk"],"natures":["Quiet","Mild","Rash"],"moves":["Surf","Earthquake","Mud Bomb","Aqua Tail"],"fillers":["Mud Bomb"],"note":"XP e ₽ por hora em hunts viáveis de Kanto a Sinnoh, em faixas de 25 níveis.","alts":[{"name":"Water Gun","reason":"área"},{"name":"Rest","reason":"cura"},{"name":"Dive","reason":"área"},{"name":"Zen Headbutt","reason":"cobertura"}],"targets":[{"types":["fighting"]},{"types":["poison","fighting"]},{"types":["rock","steel"]}]},"pvp":{"tier":"A","score":69,"role":"physical","priority":["atk","hp","spd","def"],"natures":["Impish","Careful","Mild"],"moves":["Rest","Waterfall","Earthquake","Mud-Slap"],"note":"Duelo de referência: 76,6/100 (perfil físico). Gen 3: NU; set \"Defensive\" com 2/4 golpes por nível (faltam Ice Beam, Protect / Sleep Talk).","smogon":{"tier":"NU","covered":2,"slots":4}},"boss":{"tier":"C","score":42.4,"role":"mixed","priority":["atk","spa","spe"],"natures":["Mild","Rash","Hasty"],"moves":["Surf","Waterfall","Earthquake","Aqua Tail"],"note":"Dano estimado por segundo contra um alvo só (boss): 106,9."},"general":{"tier":"B","score":62.3}},
      "342": {"id":342,"name":"Crawdaunt","stats":{"hp":63,"atk":120,"def":85,"spa":90,"spd":55,"spe":55},"pve":{"tier":"C","score":56.5,"role":"special","priority":["spa"],"natures":["Mild","Rash","Modest"],"moves":["Surf","BubbleBeam","Dive","Night Slash"],"note":"XP e ₽ por hora em hunts viáveis de Kanto a Sinnoh, em faixas de 25 níveis.","targets":[{"types":["fire"]},{"types":["rock"]},{"types":["ghost"]}]},"pvp":{"tier":"A","score":68.9,"role":"physical","priority":["atk","hp","spd","def"],"natures":["Careful","Impish","Adamant"],"moves":["Crunch","Swords Dance","Night Slash","BubbleBeam"],"note":"Duelo de referência: 76,1/100 (perfil físico). Gen 3: NU; set \"Special Attacker\" com 3/4 golpes por nível (faltam Ice Beam).","smogon":{"tier":"NU","covered":3,"slots":4}},"boss":{"tier":"S","score":91.2,"role":"physical","priority":["atk","spe"],"natures":["Adamant","Lonely","Naughty"],"moves":["Crunch","Crabhammer","Waterfall","Swords Dance"],"note":"Dano estimado por segundo contra um alvo só (boss): 229,8, com golpe de reforço mantido ativo."},"general":{"tier":"S","score":72.2}},
      "344": {"id":344,"name":"Claydol","stats":{"hp":60,"atk":70,"def":105,"spa":70,"spd":120,"spe":75},"pve":{"tier":"C","score":52.3,"role":"special","priority":["spa"],"natures":["Mild","Modest","Rash"],"moves":["Earth Power","Psybeam","Confusion","Harden"],"fillers":["Harden"],"note":"XP e ₽ por hora em hunts viáveis de Kanto a Sinnoh, em faixas de 25 níveis.","alts":[{"name":"Rock Tomb","reason":"área"},{"name":"AncientPower","reason":"cobertura"},{"name":"Cosmic Power","reason":"reforço"},{"name":"Strength","reason":"cobertura"}],"targets":[{"types":["fighting"]},{"types":["poison","fighting"]},{"types":["rock","steel"]}]},"pvp":{"tier":"C","score":47.7,"role":"special","priority":["spa","hp","spe"],"natures":["Modest","Bold","Mild"],"moves":["Psybeam","Earth Power","Cosmic Power","Mud-Slap"],"note":"Duelo de referência: 45,7/100 (perfil especial). Gen 3: OU; set \"Utility\" com 2/4 golpes por nível (faltam Earthquake, Psychic).","smogon":{"tier":"OU","covered":2,"slots":4}},"boss":{"tier":"D","score":30.5,"role":"mixed","priority":["spa","atk","spe"],"natures":["Mild","Rash","Hasty"],"moves":["Psybeam","Strength","Earth Power","Confusion"],"note":"Dano estimado por segundo contra um alvo só (boss): 76,9."},"general":{"tier":"C","score":43.5}},
      "346": {"id":346,"name":"Cradily","stats":{"hp":86,"atk":81,"def":97,"spa":81,"spd":107,"spe":43},"pve":{"tier":"D","score":30.3,"role":"mixed","priority":["spa","atk","spe"],"natures":["Hasty","Naive","Quiet"],"moves":["Energy Ball","Strength","AncientPower","Amnesia"],"fillers":["Amnesia"],"note":"XP e ₽ por hora em hunts viáveis de Kanto a Sinnoh, em faixas de 25 níveis.","alts":[{"name":"Stockpile","reason":"reforço"},{"name":"Confuse Ray","reason":"utilidade"}],"targets":[{"types":["rock"]},{"types":["water"]},{"types":["dark"]}]},"pvp":{"tier":"C","score":51.4,"role":"mixed","priority":["spa","atk","hp","spd"],"natures":["Sassy","Naive","Hasty"],"moves":["Energy Ball","Strength","Amnesia","AncientPower"],"note":"Duelo de referência: 55,6/100 (perfil misto). Gen 3: UU; set \"Staller\" com 1/4 golpes por nível (faltam Barrier, Toxic, Rest).","smogon":{"tier":"UU","covered":1,"slots":4}},"boss":{"tier":"D","score":32.2,"role":"mixed","priority":["spa","atk","spe"],"natures":["Mild","Rash","Hasty"],"moves":["Energy Ball","Strength","Wring Out","AncientPower"],"note":"Dano estimado por segundo contra um alvo só (boss): 81,1."},"general":{"tier":"D","score":38}},
      "348": {"id":348,"name":"Armaldo","stats":{"hp":75,"atk":125,"def":100,"spa":70,"spd":80,"spe":45},"pve":{"tier":"C","score":53.1,"role":"physical","priority":["atk"],"natures":["Adamant","Lonely","Naughty"],"moves":["X-Scissor","Slash","Rock Blast","Crush Claw"],"note":"XP e ₽ por hora em hunts viáveis de Kanto a Sinnoh, em faixas de 25 níveis.","targets":[{"types":["fighting"]},{"types":["normal"]},{"types":["grass"]}]},"pvp":{"tier":"C","score":51.1,"role":"physical","priority":["atk","hp","def","spd"],"natures":["Impish","Relaxed","Adamant"],"moves":["Metal Claw","Strength","Rock Blast","X-Scissor"],"note":"Duelo de referência: 54,1/100 (perfil físico). Gen 3: UUBL; set \"Rapid Spin\" com 1/4 golpes por nível (faltam Hidden Power Bug / Earthquake, Rapid Spin, Swords Dance / Rest).","smogon":{"tier":"UUBL","covered":1,"slots":4}},"boss":{"tier":"C","score":40.8,"role":"physical","priority":["atk","spe"],"natures":["Adamant","Lonely","Naughty"],"moves":["Metal Claw","Rock Blast","X-Scissor","Scratch"],"fillers":["Scratch"],"note":"Dano estimado por segundo contra um alvo só (boss): 102,7.","alts":[{"name":"Harden","reason":"reforço"},{"name":"Water Gun","reason":"cobertura"},{"name":"Mud-Slap","reason":"cobertura"},{"name":"Protect","reason":"utilidade"}]},"general":{"tier":"C","score":48.3}},
      "350": {"id":350,"name":"Milotic","stats":{"hp":95,"atk":60,"def":79,"spa":100,"spd":125,"spe":81},"pve":{"tier":"B","score":64.8,"role":"special","priority":["spa"],"natures":["Hasty","Naive","Timid"],"moves":["Surf","Water Pulse","Aqua Tail","Recover"],"fillers":["Recover"],"note":"XP e ₽ por hora em hunts viáveis de Kanto a Sinnoh, em faixas de 25 níveis.","alts":[{"name":"Aqua Ring","reason":"cura"},{"name":"Rain Dance","reason":"reforço"},{"name":"Waterfall","reason":"dano"}],"targets":[{"types":["fighting"]},{"types":["fire"]},{"types":["normal","flying"]}]},"pvp":{"tier":"A","score":73.2,"role":"special","priority":["spa","hp","def","spd"],"natures":["Rash","Bold","Relaxed"],"moves":["Surf","Recover","Twister","Water Gun"],"note":"Duelo de referência: 73,2/100 (perfil especial). Gen 3: OU; set \"Standard\" com 3/4 golpes por nível (faltam Toxic).","smogon":{"tier":"OU","covered":3,"slots":4}},"boss":{"tier":"B","score":48.7,"role":"mixed","priority":["spa","atk"],"natures":["Mild","Rash","Quiet"],"moves":["Surf","Water Pulse","Waterfall","Rain Dance"],"note":"Dano estimado por segundo contra um alvo só (boss): 122,7, com golpe de reforço mantido ativo."},"general":{"tier":"B","score":62.2}},
      "351": {"id":351,"name":"Castform","stats":{"hp":70,"atk":70,"def":70,"spa":70,"spd":70,"spe":70},"pve":{"tier":"D","score":23.4,"role":"special","priority":["spa"],"natures":["Mild","Modest","Rash"],"moves":["Swift","Tackle","Water Gun","Powder Snow"],"note":"XP e ₽ por hora em hunts viáveis de Kanto a Sinnoh, em faixas de 25 níveis.","targets":[{"types":["ground","psychic"]},{"types":["bug","ghost"]},{"types":["bug","ground"]}]},"pvp":{"tier":"D","score":26,"role":"special","priority":["spa","spe"],"natures":["Hasty","Naive","Timid"],"moves":["Swift","Ember","Weather Ball","Water Gun"],"note":"Duelo de referência: 26/100 (perfil especial). Gen 3: ZU; set \"Sunny Day\" com 2/4 golpes por nível (faltam Thunderbolt / Ice Beam, Solar Beam).","smogon":{"tier":"ZU","covered":2,"slots":4}},"boss":{"tier":"D","score":23.7,"role":"mixed","priority":["spa","atk","spe"],"natures":["Mild","Rash","Quiet"],"moves":["Tackle","Swift","Rain Dance","Weather Ball"],"note":"Dano estimado por segundo contra um alvo só (boss): 59,8, com golpe de reforço mantido ativo."},"general":{"tier":"D","score":24.4}},
      "352": {"id":352,"name":"Kecleon","stats":{"hp":60,"atk":90,"def":70,"spa":60,"spd":120,"spe":40},"pve":{"tier":"D","score":33.8,"role":"physical","priority":["atk"],"natures":["Adamant","Lonely","Naughty"],"moves":["Slash","Shadow Claw","Faint Attack","Sucker Punch"],"note":"XP e ₽ por hora em hunts viáveis de Kanto a Sinnoh, em faixas de 25 níveis.","targets":[{"types":["bug","flying"]},{"types":["bug"]},{"types":["ghost"]}]},"pvp":{"tier":"C","score":47,"role":"physical","priority":["atk","hp","def","spd"],"natures":["Relaxed","Sassy","Impish"],"moves":["Slash","Strength","Screech","Tail Whip"],"note":"Duelo de referência: 54,4/100 (perfil físico). Gen 3: NU; set \"Choice Band\" com 0/4 golpes por nível (faltam Return, Shadow Ball, Focus Punch / Brick Break, Trick).","smogon":{"tier":"NU","covered":0,"slots":4}},"boss":{"tier":"D","score":32.3,"role":"physical","priority":["atk","spe"],"natures":["Brave","Adamant","Lonely"],"moves":["Slash","Sucker Punch","Strength","Shadow Claw"],"fillers":["Sucker Punch","Shadow Claw"],"note":"Dano estimado por segundo contra um alvo só (boss): 81,4.","alts":[{"name":"AncientPower","reason":"cobertura"},{"name":"Feint","reason":"dano"}]},"general":{"tier":"D","score":37.7}},
      "354": {"id":354,"name":"Banette","stats":{"hp":64,"atk":115,"def":65,"spa":83,"spd":63,"spe":65},"pve":{"tier":"D","score":39.5,"role":"physical","priority":["atk","spe"],"natures":["Brave","Jolly","Adamant"],"moves":["Sucker Punch","Shadow Ball","Faint Attack","Knock Off"],"note":"XP e ₽ por hora em hunts viáveis de Kanto a Sinnoh, em faixas de 25 níveis.","targets":[{"types":["normal"]},{"types":["bug","flying"]},{"types":["bug"]}]},"pvp":{"tier":"C","score":45.6,"role":"mixed","priority":["atk","spa","spe","hp"],"natures":["Hasty","Relaxed","Brave"],"moves":["Will-O-Wisp","Shadow Ball","Faint Attack","Sucker Punch"],"note":"Duelo de referência: 45,7/100 (perfil misto). Gen 3: RU; set \"Support\" com 3/4 golpes por nível (faltam Hidden Power Fighting).","smogon":{"tier":"RU","covered":3,"slots":4}},"boss":{"tier":"C","score":34,"role":"mixed","priority":["atk","spa","spe"],"natures":["Lonely","Naughty","Mild"],"moves":["Shadow Sneak","Shadow Ball","Faint Attack","Sucker Punch"],"note":"Dano estimado por segundo contra um alvo só (boss): 85,7."},"general":{"tier":"D","score":39.7}},
      "357": {"id":357,"name":"Tropius","stats":{"hp":99,"atk":68,"def":83,"spa":72,"spd":87,"spe":51},"pve":{"tier":"C","score":48.6,"role":"mixed","priority":["spa","atk","spe"],"natures":["Hasty","Naive","Mild"],"moves":["Air Slash","Razor Leaf","SolarBeam","Energy Ball"],"note":"XP e ₽ por hora em hunts viáveis de Kanto a Sinnoh, em faixas de 25 níveis.","targets":[{"types":["fighting"]},{"types":["water"]},{"types":["water","ground"]}]},"pvp":{"tier":"C","score":55.6,"role":"special","priority":["spa","spe"],"natures":["Timid","Modest","Bold"],"moves":["Gust","Energy Ball","Growth","Synthesis"],"note":"Duelo de referência: 64,1/100 (perfil especial). Gen 3: ZU; set \"Bulky Disruptor\" com 2/4 golpes por nível (faltam Hidden Power Grass, Leech Seed).","smogon":{"tier":"ZU","covered":2,"slots":4}},"boss":{"tier":"C","score":41.7,"role":"mixed","priority":["spa","atk"],"natures":["Mild","Rash","Quiet"],"moves":["Razor Leaf","Energy Ball","Growth","SolarBeam"],"note":"Dano estimado por segundo contra um alvo só (boss): 105, com golpe de reforço mantido ativo."},"general":{"tier":"C","score":48.6}},
      "358": {"id":358,"name":"Chimecho","stats":{"hp":65,"atk":50,"def":70,"spa":95,"spd":80,"spe":65},"pve":{"tier":"A","score":69.7,"role":"special","priority":["spa","atk"],"natures":["Mild","Modest","Rash"],"moves":["Extrasensory","Psychic","Confusion","Uproar"],"fillers":["Uproar"],"note":"XP e ₽ por hora em hunts viáveis de Kanto a Sinnoh, em faixas de 25 níveis.","alts":[{"name":"Swift","reason":"cobertura"},{"name":"Astonish","reason":"cobertura"},{"name":"Yawn","reason":"utilidade"}],"targets":[{"types":["poison","fighting"]},{"types":["grass","poison"]},{"types":["water"]}]},"pvp":{"tier":"D","score":40.9,"role":"special","priority":["spa","hp","def"],"natures":["Bold","Relaxed","Modest"],"moves":["Extrasensory","Psychic","Yawn","Confusion"],"note":"Duelo de referência: 41,1/100 (perfil especial). Gen 3: NU; set \"Defensive Support\" com 3/4 golpes por nível (faltam Reflect / Light Screen).","smogon":{"tier":"NU","covered":3,"slots":4}},"boss":{"tier":"C","score":41.3,"role":"special","priority":["spa","spe"],"natures":["Mild","Rash","Modest"],"moves":["Extrasensory","Double-Edge","Psychic","Confusion"],"note":"Dano estimado por segundo contra um alvo só (boss): 104,1."},"general":{"tier":"C","score":50.6}},
      "359": {"id":359,"name":"Absol","stats":{"hp":65,"atk":130,"def":60,"spa":75,"spd":60,"spe":75},"pve":{"tier":"C","score":56.8,"role":"physical","priority":["atk","spe"],"natures":["Adamant","Lonely","Naughty"],"moves":["Bite","Night Slash","Pursuit","Sucker Punch"],"note":"XP e ₽ por hora em hunts viáveis de Kanto a Sinnoh, em faixas de 25 níveis.","targets":[{"types":["ghost"]},{"types":["psychic"]},{"types":["ghost","flying"]}]},"pvp":{"tier":"B","score":64.7,"role":"physical","priority":["atk","hp","def","spd"],"natures":["Impish","Relaxed","Careful"],"moves":["Psycho Cut","Night Slash","Swords Dance","Sucker Punch"],"fillers":["Psycho Cut"],"note":"Duelo de referência: 71,3/100 (perfil físico). Gen 3: RU; set \"Swords Dance + Baton Pass\" com 2/4 golpes por nível (faltam Shadow Ball / Substitute, Baton Pass).","alts":[{"name":"Razor Wind","reason":"cobertura"},{"name":"Feint","reason":"cobertura"},{"name":"Bite","reason":"dano"},{"name":"Pursuit","reason":"dano"}],"smogon":{"tier":"RU","covered":2,"slots":4}},"boss":{"tier":"S","score":84.7,"role":"physical","priority":["atk","spe"],"natures":["Adamant","Lonely","Naughty"],"moves":["Bite","Slash","Swords Dance","Sucker Punch"],"note":"Dano estimado por segundo contra um alvo só (boss): 213,3, com golpe de reforço mantido ativo."},"general":{"tier":"A","score":68.7}},
      "362": {"id":362,"name":"Glalie","stats":{"hp":80,"atk":80,"def":80,"spa":80,"spd":80,"spe":80},"pve":{"tier":"B","score":68.1,"role":"special","priority":["spa"],"natures":["Mild","Modest","Rash"],"moves":["Powder Snow","Icy Wind","Ice Beam","Blizzard"],"note":"XP e ₽ por hora em hunts viáveis de Kanto a Sinnoh, em faixas de 25 níveis.","targets":[{"types":["ground","flying"]},{"types":["ground","dragon"]},{"types":["normal","flying"]}]},"pvp":{"tier":"C","score":48.5,"role":"mixed","priority":["spa","atk","hp","def"],"natures":["Quiet","Rash","Mild"],"moves":["Crunch","Ice Beam","Ice Shard","Blizzard"],"note":"Duelo de referência: 54,8/100 (perfil misto). Gen 3: NUBL; set \"Spikes\" com 0/4 golpes por nível (faltam Spikes, Explosion, Earthquake, Hidden Power Grass).","smogon":{"tier":"NUBL","covered":0,"slots":4}},"boss":{"tier":"C","score":36.9,"role":"mixed","priority":["atk","spa"],"natures":["Lonely","Naughty","Brave"],"moves":["Crunch","Headbutt","Ice Beam","Ice Shard"],"note":"Dano estimado por segundo contra um alvo só (boss): 93."},"general":{"tier":"C","score":51.2}},
      "365": {"id":365,"name":"Walrein","stats":{"hp":110,"atk":80,"def":90,"spa":95,"spd":90,"spe":65},"pve":{"tier":"A","score":76.4,"role":"special","priority":["spa"],"natures":["Mild","Modest","Rash"],"moves":["Surf","Powder Snow","Blizzard","Water Gun"],"note":"XP e ₽ por hora em hunts viáveis de Kanto a Sinnoh, em faixas de 25 níveis.","targets":[{"types":["ground","flying"]},{"types":["normal","flying"]},{"types":["ground"]}]},"pvp":{"tier":"A","score":67.8,"role":"special","priority":["spa","hp","spd","def"],"natures":["Relaxed","Sassy","Brave"],"moves":["Surf","Aurora Beam","Growl","Dive"],"note":"Duelo de referência: 69,9/100 (perfil especial). Gen 3: UU; set \"Standard\" com 3/4 golpes por nível (faltam Ice Beam).","smogon":{"tier":"UU","covered":3,"slots":4}},"boss":{"tier":"B","score":44.9,"role":"mixed","priority":["spa","atk"],"natures":["Mild","Rash","Quiet"],"moves":["Surf","Aurora Beam","Waterfall","Blizzard"],"note":"Dano estimado por segundo contra um alvo só (boss): 113,1."},"general":{"tier":"A","score":63}},
      "367": {"id":367,"name":"Huntail","stats":{"hp":55,"atk":104,"def":105,"spa":94,"spd":75,"spe":52},"pve":{"tier":"B","score":65.9,"role":"special","priority":["spa"],"natures":["Mild","Modest","Rash"],"moves":["Surf","Aqua Tail","Water Pulse","Iron Defense"],"fillers":["Iron Defense"],"note":"XP e ₽ por hora em hunts viáveis de Kanto a Sinnoh, em faixas de 25 níveis.","alts":[{"name":"Brine","reason":"área"},{"name":"Water Gun","reason":"área"}],"targets":[{"types":["fighting"]},{"types":["fire"]},{"types":["rock"]}]},"pvp":{"tier":"B","score":57.1,"role":"mixed","priority":["atk","spa","hp","spd"],"natures":["Sassy","Relaxed","Brave"],"moves":["Surf","Screech","Crunch","Iron Defense"],"note":"Duelo de referência: 63,2/100 (perfil misto). Gen 3: NU; set \"Baton Pass\" com 2/4 golpes por nível (faltam Substitute, Barrier).","smogon":{"tier":"NU","covered":2,"slots":4}},"boss":{"tier":"B","score":46.7,"role":"mixed","priority":["atk","spa"],"natures":["Mild","Rash","Lonely"],"moves":["Surf","Waterfall","Aqua Tail","Brine"],"note":"Dano estimado por segundo contra um alvo só (boss): 117,6."},"general":{"tier":"B","score":56.6}},
      "368": {"id":368,"name":"Gorebyss","stats":{"hp":55,"atk":84,"def":105,"spa":114,"spd":75,"spe":52},"pve":{"tier":"B","score":68.7,"role":"special","priority":["spa"],"natures":["Mild","Rash","Modest"],"moves":["Surf","Water Pulse","Psychic","Aqua Tail"],"note":"XP e ₽ por hora em hunts viáveis de Kanto a Sinnoh, em faixas de 25 níveis.","targets":[{"types":["fighting"]},{"types":["poison","fighting"]},{"types":["bug","flying"]}]},"pvp":{"tier":"A","score":67.7,"role":"mixed","priority":["spa","atk","hp","spd"],"natures":["Gentle","Sassy","Relaxed"],"moves":["Surf","Aqua Ring","Waterfall","Mud-Slap"],"note":"Duelo de referência: 68,8/100 (perfil misto). Gen 3: UU; set \"Baton Pass\" com 4/4 golpes por nível.","smogon":{"tier":"UU","covered":4,"slots":4}},"boss":{"tier":"B","score":49.1,"role":"mixed","priority":["spa","atk"],"natures":["Mild","Rash","Lonely"],"moves":["Surf","Water Pulse","Waterfall","Hydro Pump"],"note":"Dano estimado por segundo contra um alvo só (boss): 123,7."},"general":{"tier":"B","score":61.8}},
      "369": {"id":369,"name":"Relicanth","stats":{"hp":100,"atk":90,"def":130,"spa":45,"spd":65,"spe":55},"pve":{"tier":"C","score":50.9,"role":"mixed","priority":["spa","atk"],"natures":["Mild","Rash","Lonely"],"moves":["Surf","AncientPower","Rock Tomb","Dive"],"note":"XP e ₽ por hora em hunts viáveis de Kanto a Sinnoh, em faixas de 25 níveis.","targets":[{"types":["fire"]},{"types":["bug","flying"]},{"types":["ground","psychic"]}]},"pvp":{"tier":"C","score":51.8,"role":"mixed","priority":["atk","spa","hp","def"],"natures":["Sassy","Brave","Relaxed"],"moves":["Head Smash","Surf","Rest","Mud-Slap"],"note":"Duelo de referência: 58,1/100 (perfil misto). Gen 3: NU; set \"Physical Wall\" com 1/4 golpes por nível (faltam Rock Slide / Hidden Power Rock, Earthquake, Protect / Sleep Talk).","smogon":{"tier":"NU","covered":1,"slots":4}},"boss":{"tier":"B","score":46.4,"role":"physical","priority":["atk","spe"],"natures":["Adamant","Lonely","Naughty"],"moves":["Head Smash","Double-Edge","Waterfall","Surf"],"note":"Dano estimado por segundo contra um alvo só (boss): 117."},"general":{"tier":"C","score":49.7}},
      "370": {"id":370,"name":"Luvdisc","stats":{"hp":43,"atk":30,"def":55,"spa":40,"spd":65,"spe":97},"pve":{"tier":"D","score":31.2,"role":"special","priority":["spa","spe"],"natures":["Hasty","Naive","Modest"],"moves":["Surf","Dive","Draining Kiss","Water Gun"],"note":"XP e ₽ por hora em hunts viáveis de Kanto a Sinnoh, em faixas de 25 níveis.","targets":[{"types":["ground","psychic"]},{"types":["bug","ghost"]},{"types":["bug","ground"]}]},"pvp":{"tier":"D","score":21.2,"role":"mixed","priority":["spa","atk"],"natures":["Brave","Naughty","Quiet"],"moves":["Surf","Take Down","Waterfall","Sweet Kiss"],"note":"Duelo de referência: 23,2/100 (perfil misto). Gen 3: ZU; set \"Rain Dance \"Sweeper\"\" com 1/4 golpes por nível (faltam Rain Dance, Ice Beam / Blizzard, Hidden Power Grass).","smogon":{"tier":"ZU","covered":1,"slots":4}},"boss":{"tier":"D","score":22.5,"role":"mixed","priority":["spa","atk","spe"],"natures":["Mild","Rash","Hasty"],"moves":["Surf","Take Down","Water Gun","Waterfall"],"note":"Dano estimado por segundo contra um alvo só (boss): 56,6."},"general":{"tier":"D","score":25}},
      "373": {"id":373,"name":"Salamence","stats":{"hp":95,"atk":135,"def":80,"spa":110,"spd":80,"spe":100},"pve":{"tier":"A","score":71.5,"role":"mixed","priority":["atk","spa","spe"],"natures":["Hasty","Naive","Lonely"],"moves":["Crunch","Dragon Claw","Zen Headbutt","Fly"],"note":"XP e ₽ por hora em hunts viáveis de Kanto a Sinnoh, em faixas de 25 níveis.","targets":[{"types":["grass","poison"]},{"types":["fighting"]},{"types":["normal"]}]},"pvp":{"tier":"B","score":66.4,"role":"physical","priority":["atk","hp","def","spd"],"natures":["Relaxed","Sassy","Impish"],"moves":["Dragon Claw","Fire Fang","Crunch","Zen Headbutt"],"note":"Duelo de referência: 70,4/100 (perfil físico). Gen 3: OU; set \"Wish Support\" com 1/4 golpes por nível (faltam Flamethrower, Toxic, Wish).","smogon":{"tier":"OU","covered":1,"slots":4}},"boss":{"tier":"A","score":68.8,"role":"physical","priority":["atk","spe"],"natures":["Adamant","Lonely","Naughty"],"moves":["Dragon Claw","Double-Edge","Crunch","Fly"],"note":"Dano estimado por segundo contra um alvo só (boss): 173,2."},"general":{"tier":"A","score":68.9}},
      "376": {"id":376,"name":"Metagross","stats":{"hp":80,"atk":135,"def":130,"spa":95,"spd":90,"spe":70},"pve":{"tier":"S","score":80.6,"role":"mixed","priority":["atk","spa","spe"],"natures":["Lonely","Naughty","Hasty"],"moves":["Metal Claw","Hammer Arm","Psychic","Meteor Mash"],"note":"XP e ₽ por hora em hunts viáveis de Kanto a Sinnoh, em faixas de 25 níveis.","targets":[{"types":["normal"]},{"types":["poison","fighting"]},{"types":["water"]}]},"pvp":{"tier":"S","score":78.8,"role":"physical","priority":["atk","hp","spd","def"],"natures":["Careful","Impish","Sassy"],"moves":["Bullet Punch","Iron Defense","Agility","Meteor Mash"],"note":"Duelo de referência: 82,7/100 (perfil físico). Gen 3: OU; set \"Tank\" com 2/4 golpes por nível (faltam Earthquake, Explosion).","smogon":{"tier":"OU","covered":2,"slots":4}},"boss":{"tier":"S","score":91.5,"role":"physical","priority":["atk","spe"],"natures":["Hasty","Jolly","Naive"],"moves":["Metal Claw","Bullet Punch","Meteor Mash","Agility"],"note":"Dano estimado por segundo contra um alvo só (boss): 230,6, com golpe de reforço mantido ativo."},"general":{"tier":"S","score":83.6}},
      "377": {"id":377,"name":"Regirock","stats":{"hp":80,"atk":100,"def":200,"spa":50,"spd":100,"spe":50},"pve":{"tier":"B","score":59.7,"role":"physical","priority":["atk","spe"],"natures":["Lonely","Naughty","Adamant"],"moves":["Stone Edge","Hammer Arm","Rock Throw","AncientPower"],"note":"XP e ₽ por hora em hunts viáveis de Kanto a Sinnoh, em faixas de 25 níveis.","targets":[{"types":["normal"]},{"types":["bug","flying"]},{"types":["rock","grass"]}]},"pvp":{"tier":"B","score":60.7,"role":"physical","priority":["atk","hp","spd","def"],"natures":["Jolly","Hasty","Adamant"],"moves":["Rock Throw","Iron Defense","Rock Smash","Zap Cannon"],"note":"Duelo de referência: 62,8/100 (perfil físico). Gen 3: UUBL; set \"Curse\" com 2/4 golpes por nível (faltam Rock Slide / Hidden Power Rock, Earthquake).","smogon":{"tier":"UUBL","covered":2,"slots":4}},"boss":{"tier":"C","score":38.1,"role":"physical","priority":["atk"],"natures":["Adamant","Lonely","Naughty"],"moves":["Strength","Rock Throw","Stone Edge","Curse"],"note":"Dano estimado por segundo contra um alvo só (boss): 96, com golpe de reforço mantido ativo."},"general":{"tier":"C","score":52.8}},
      "378": {"id":378,"name":"Regice","stats":{"hp":80,"atk":50,"def":100,"spa":100,"spd":200,"spe":50},"pve":{"tier":"D","score":40.6,"role":"mixed","priority":["spa","atk"],"natures":["Mild","Rash","Lonely"],"moves":["Icy Wind","Hammer Arm","Charge Beam","AncientPower"],"note":"XP e ₽ por hora em hunts viáveis de Kanto a Sinnoh, em faixas de 25 níveis.","targets":[{"types":["dragon","ground"]},{"types":["bug","flying"]},{"types":["dragon","flying"]}]},"pvp":{"tier":"B","score":63.3,"role":"special","priority":["spa","hp","def"],"natures":["Modest","Bold","Timid"],"moves":["Icy Wind","Charge Beam","Zap Cannon","Curse"],"note":"Duelo de referência: 68,5/100 (perfil especial). Gen 3: (OU); set \"Offensive\" com 1/4 golpes por nível (faltam Ice Beam, Thunderbolt / Thunder, Thunder Wave / Hidden Power Fire).","smogon":{"tier":"(OU)","covered":1,"slots":4}},"boss":{"tier":"A","score":66.1,"role":"special","priority":["spa"],"natures":["Mild","Modest","Rash"],"moves":["Icy Wind","Mud-Slap","Charge Beam","Zap Cannon"],"note":"Dano estimado por segundo contra um alvo só (boss): 166,6."},"general":{"tier":"B","score":56.7}},
      "379": {"id":379,"name":"Registeel","stats":{"hp":80,"atk":75,"def":150,"spa":75,"spd":150,"spe":50},"pve":{"tier":"C","score":55,"role":"mixed","priority":["atk","spa","spe"],"natures":["Brave","Lonely","Naughty"],"moves":["Iron Head","Flash Cannon","Hammer Arm","Zap Cannon"],"fillers":["Zap Cannon"],"note":"XP e ₽ por hora em hunts viáveis de Kanto a Sinnoh, em faixas de 25 níveis.","alts":[{"name":"Curse","reason":"reforço"},{"name":"Amnesia","reason":"reforço"},{"name":"Strength","reason":"cobertura"},{"name":"Metal Claw","reason":"dano"}],"targets":[{"types":["normal"]},{"types":["rock"]},{"types":["rock","grass"]}]},"pvp":{"tier":"S","score":76.3,"role":"physical","priority":["atk","hp","spe","def"],"natures":["Naive","Lax","Rash"],"moves":["Metal Claw","Iron Head","Amnesia","Zap Cannon"],"note":"Duelo de referência: 80,8/100 (perfil físico). Gen 3: OU; set \"Defensive Setup\" com 2/4 golpes por nível (faltam Seismic Toss, Protect / Rest).","smogon":{"tier":"OU","covered":2,"slots":4}},"boss":{"tier":"B","score":46.2,"role":"mixed","priority":["spa","atk"],"natures":["Mild","Rash","Hasty"],"moves":["Iron Head","Flash Cannon","Charge Beam","AncientPower"],"note":"Dano estimado por segundo contra um alvo só (boss): 116,4."},"general":{"tier":"B","score":59.2}},
      "380": {"id":380,"name":"Latias","stats":{"hp":80,"atk":80,"def":90,"spa":110,"spd":130,"spe":110},"pve":{"tier":"S","score":81.1,"role":"special","priority":["spa"],"natures":["Mild","Modest","Rash"],"moves":["Mist Ball","DragonBreath","Psychic","Dragon Pulse"],"note":"XP e ₽ por hora em hunts viáveis de Kanto a Sinnoh, em faixas de 25 níveis.","targets":[{"types":["normal"]},{"types":["poison","fighting"]},{"types":["water"]}]},"pvp":{"tier":"S","score":76.7,"role":"special","priority":["spa","spd","def"],"natures":["Calm","Sassy","Modest"],"moves":["Charm","DragonBreath","Wish","Dragon Pulse"],"note":"Duelo de referência: 78,4/100 (perfil especial). Gen 3: Uber; set \"BoltBeam\" com 2/4 golpes por nível (faltam Thunder, Ice Beam).","smogon":{"tier":"Uber","covered":2,"slots":4}},"boss":{"tier":"B","score":49.7,"role":"mixed","priority":["spa","atk"],"natures":["Mild","Rash","Lonely"],"moves":["Zen Headbutt","DragonBreath","Psychic","Swift"],"note":"Dano estimado por segundo contra um alvo só (boss): 125,2."},"general":{"tier":"A","score":69.2}},
      "381": {"id":381,"name":"Latios","stats":{"hp":80,"atk":90,"def":80,"spa":130,"spd":110,"spe":110},"pve":{"tier":"S","score":86.9,"role":"special","priority":["spa"],"natures":["Mild","Rash","Modest"],"moves":["Luster Purge","DragonBreath","Psychic","Dragon Pulse"],"note":"XP e ₽ por hora em hunts viáveis de Kanto a Sinnoh, em faixas de 25 níveis.","targets":[{"types":["normal"]},{"types":["poison","fighting"]},{"types":["grass","poison"]}]},"pvp":{"tier":"S","score":76.6,"role":"special","priority":["spa","hp","def","spd"],"natures":["Bold","Relaxed","Modest"],"moves":["Luster Purge","Surf","Psychic","Dragon Pulse"],"fillers":["Luster Purge"],"note":"Duelo de referência: 78,3/100 (perfil especial). Gen 3: Uber; set \"Offensive Utility\" com 2/4 golpes por nível (faltam Thunder / Thunderbolt, Ice Beam / Dragon Claw).","alts":[{"name":"Recover","reason":"cura"},{"name":"Dragon Dance","reason":"reforço"},{"name":"Swift","reason":"cobertura"},{"name":"Fly","reason":"cobertura"}],"smogon":{"tier":"Uber","covered":2,"slots":4}},"boss":{"tier":"A","score":56.1,"role":"special","priority":["spa"],"natures":["Mild","Rash","Modest"],"moves":["DragonBreath","Zen Headbutt","Psychic","Dragon Pulse"],"note":"Dano estimado por segundo contra um alvo só (boss): 141,3."},"general":{"tier":"S","score":73.2}},
      "382": {"id":382,"name":"Kyogre","stats":{"hp":100,"atk":100,"def":90,"spa":150,"spd":140,"spe":90},"pve":{"tier":"A","score":78.6,"role":"special","priority":["spa"],"natures":["Modest","Mild","Rash"],"moves":["Surf","Water Pulse","Aqua Tail","Ice Beam"],"note":"XP e ₽ por hora em hunts viáveis de Kanto a Sinnoh, em faixas de 25 níveis.","targets":[{"types":["rock","ground"]},{"types":["fire","fighting"]},{"types":["fighting"]}]},"pvp":{"tier":"S","score":88.1,"role":"special","priority":["spa","hp","def"],"natures":["Bold","Relaxed","Calm"],"moves":["Surf","Ice Beam","Calm Mind","Double-Edge"],"fillers":["Double-Edge"],"note":"Duelo de referência: 88,9/100 (perfil especial). Gen 3: Uber; set \"Substitute + Calm Mind\" com 3/4 golpes por nível (faltam Substitute).","alts":[{"name":"Aqua Ring","reason":"cura"},{"name":"Rest","reason":"cura"},{"name":"Body Slam","reason":"cobertura"},{"name":"AncientPower","reason":"cobertura"}],"smogon":{"tier":"Uber","covered":3,"slots":4}},"boss":{"tier":"S","score":75.9,"role":"special","priority":["spa"],"natures":["Mild","Modest","Quiet"],"moves":["Surf","Water Pulse","Ice Beam","Calm Mind"],"note":"Dano estimado por segundo contra um alvo só (boss): 191,2, com golpe de reforço mantido ativo."},"general":{"tier":"S","score":80.9}},
      "383": {"id":383,"name":"Groudon","stats":{"hp":100,"atk":150,"def":140,"spa":100,"spd":90,"spe":90},"pve":{"tier":"S","score":91.6,"role":"mixed","priority":["atk","spa","spe"],"natures":["Brave","Lonely","Naughty"],"moves":["Earthquake","Lava Plume","Hammer Arm","Earth Power"],"fillers":["Hammer Arm","Earth Power"],"note":"XP e ₽ por hora em hunts viáveis de Kanto a Sinnoh, em faixas de 25 níveis.","alts":[{"name":"Fire Blast","reason":"área"},{"name":"Rest","reason":"cura"},{"name":"Slash","reason":"cobertura"},{"name":"AncientPower","reason":"cobertura"}],"targets":[{"types":["fire"]},{"types":["normal"]},{"types":["electric","steel"]}]},"pvp":{"tier":"S","score":83,"role":"physical","priority":["atk","hp","spd"],"natures":["Careful","Sassy","Impish"],"moves":["Strength","Earthquake","Bulk Up","Hammer Arm"],"fillers":["Hammer Arm"],"note":"Duelo de referência: 86,3/100 (perfil físico). Gen 3: Uber; set \"RestTalk\" com 2/4 golpes por nível (faltam Sleep Talk, Hidden Power Ghost / Toxic / Roar).","alts":[{"name":"SolarBeam","reason":"cobertura"},{"name":"Fire Blast","reason":"cobertura"},{"name":"Rest","reason":"cura"},{"name":"Earth Power","reason":"dano"}],"smogon":{"tier":"Uber","covered":2,"slots":4}},"boss":{"tier":"S","score":73.4,"role":"physical","priority":["atk"],"natures":["Adamant","Lonely","Naughty"],"moves":["Slash","Strength","Earthquake","Bulk Up"],"note":"Dano estimado por segundo contra um alvo só (boss): 184,8, com golpe de reforço mantido ativo."},"general":{"tier":"S","score":82.7}},
      "384": {"id":384,"name":"Rayquaza","stats":{"hp":105,"atk":150,"def":90,"spa":150,"spd":90,"spe":95},"pve":{"tier":"A","score":80,"role":"special","priority":["spa"],"natures":["Mild","Rash","Modest"],"moves":["Fly","Dragon Claw","Air Slash","Dragon Pulse"],"note":"XP e ₽ por hora em hunts viáveis de Kanto a Sinnoh, em faixas de 25 níveis.","targets":[{"types":["grass","poison"]},{"types":["fighting"]},{"types":["poison","fighting"]}]},"pvp":{"tier":"S","score":94,"role":"physical","priority":["atk"],"natures":["Adamant","Brave","Careful"],"moves":["Outrage","Hyper Beam","Air Slash","Dragon Pulse"],"fillers":["Hyper Beam","Air Slash","Dragon Pulse"],"note":"Duelo de referência: 100/100 (perfil físico). Gen 3: Uber; set \"Dragon Dance\" com 2/4 golpes por nível (faltam Hidden Power Ghost / Hidden Power Bug, Earthquake).","alts":[{"name":"Rest","reason":"cura"},{"name":"Fly","reason":"cobertura"},{"name":"Crunch","reason":"cobertura"},{"name":"Dragon Dance","reason":"reforço"}],"smogon":{"tier":"Uber","covered":2,"slots":4}},"boss":{"tier":"S","score":116.7,"role":"physical","priority":["atk"],"natures":["Adamant","Lonely","Naughty"],"moves":["Outrage","Dragon Claw","Dragon Pulse","Dragon Dance"],"note":"Dano estimado por segundo contra um alvo só (boss): 294, com golpe de reforço mantido ativo."},"general":{"tier":"S","score":96.9}},
      "385": {"id":385,"name":"Jirachi","stats":{"hp":100,"atk":100,"def":100,"spa":100,"spd":100,"spe":100},"pve":{"tier":"A","score":73.9,"role":"mixed","priority":["spa","atk","spe"],"natures":["Hasty","Naive","Mild"],"moves":["Psychic","Zen Headbutt","Last Resort","Confusion"],"fillers":["Confusion"],"note":"XP e ₽ por hora em hunts viáveis de Kanto a Sinnoh, em faixas de 25 níveis.","alts":[{"name":"Wish","reason":"cura"},{"name":"Rest","reason":"cura"},{"name":"Cosmic Power","reason":"reforço"},{"name":"Swift","reason":"dano"}],"targets":[{"types":["normal"]},{"types":["poison","fighting"]},{"types":["bug","flying"]}]},"pvp":{"tier":"S","score":78.9,"role":"physical","priority":["atk","hp","def","spd"],"natures":["Impish","Careful","Jolly"],"moves":["Zen Headbutt","Rest","Confusion","Last Resort"],"note":"Duelo de referência: 82,7/100 (perfil físico). Gen 3: OU; set \"Wish + Calm Mind\" com 2/4 golpes por nível (faltam Calm Mind, Thunder / Thunderbolt / Fire Punch).","smogon":{"tier":"OU","covered":2,"slots":4}},"boss":{"tier":"B","score":54.1,"role":"mixed","priority":["atk","spa","spe"],"natures":["Lonely","Naughty","Hasty"],"moves":["Double-Edge","Zen Headbutt","Psychic","Confusion"],"note":"Dano estimado por segundo contra um alvo só (boss): 136,3."},"general":{"tier":"A","score":69}},
      "386": {"id":386,"name":"Deoxys","stats":{"hp":50,"atk":150,"def":50,"spa":150,"spd":50,"spe":150},"pve":{"tier":"S","score":82.2,"role":"special","priority":["spa"],"natures":["Mild","Rash","Quiet"],"moves":["Psychic","Pursuit","Zen Headbutt","ExtremeSpeed"],"fillers":["Pursuit","Zen Headbutt","ExtremeSpeed"],"note":"XP e ₽ por hora em hunts viáveis de Kanto a Sinnoh, em faixas de 25 níveis.","alts":[{"name":"Recover","reason":"cura"},{"name":"Swift","reason":"cobertura"},{"name":"Double Team","reason":"reforço"},{"name":"Agility","reason":"reforço"}],"targets":[{"types":["poison","fighting"]},{"types":["normal","flying"]},{"types":["ice"]}]},"pvp":{"tier":"C","score":56.5,"role":"mixed","priority":["atk","spa","hp","def"],"natures":["Lax","Naughty","Rash"],"moves":["Zen Headbutt","ExtremeSpeed","Psychic","Leer"],"note":"Duelo de referência: 57/100 (perfil misto). Gen 3: Uber; set \"Choice Band\" com 1/4 golpes por nível (faltam Superpower, Shadow Ball, Fire Punch / Thunder / Ice Beam).","smogon":{"tier":"Uber","covered":1,"slots":4}},"boss":{"tier":"A","score":70.5,"role":"mixed","priority":["atk","spa","spe"],"natures":["Lonely","Naughty","Mild"],"moves":["Zen Headbutt","Strength","Psychic","Swift"],"note":"Dano estimado por segundo contra um alvo só (boss): 177,7."},"general":{"tier":"A","score":69.7}},
      "389": {"id":389,"name":"Torterra","stats":{"hp":95,"atk":109,"def":105,"spa":75,"spd":85,"spe":56},"pve":{"tier":"S","score":82.3,"role":"mixed","priority":["atk","spa"],"natures":["Lonely","Naughty","Brave"],"moves":["Razor Leaf","Earthquake","Giga Drain","Leaf Storm"],"note":"XP e ₽ por hora em hunts viáveis de Kanto a Sinnoh, em faixas de 25 níveis.","targets":[{"types":["rock","ground"]},{"types":["fighting"]},{"types":["poison","fighting"]}]},"pvp":{"tier":"A","score":69.7,"role":"physical","priority":["atk","hp","spd","def"],"natures":["Sassy","Impish","Careful"],"moves":["Strength","Earthquake","Giga Drain","Curse"],"note":"Duelo de referência: 71,7/100 (perfil físico). Gen 4: UU; set \"Specially Defensive\" com 4/4 golpes por nível.","smogon":{"tier":"UU","covered":4,"slots":4}},"boss":{"tier":"B","score":52.3,"role":"physical","priority":["atk"],"natures":["Adamant","Lonely","Naughty"],"moves":["Curse","Wood Hammer","Giga Drain","Earthquake"],"note":"Dano estimado por segundo contra um alvo só (boss): 131,8, com golpe de reforço mantido ativo."},"general":{"tier":"A","score":68.1}},
      "392": {"id":392,"name":"Infernape","stats":{"hp":76,"atk":104,"def":71,"spa":104,"spd":71,"spe":108},"pve":{"tier":"B","score":62.5,"role":"mixed","priority":["spa","atk"],"natures":["Mild","Rash","Lonely"],"moves":["Flamethrower","Flame Wheel","Slack Off","Calm Mind"],"fillers":["Slack Off","Calm Mind"],"note":"XP e ₽ por hora em hunts viáveis de Kanto a Sinnoh, em faixas de 25 níveis.","alts":[{"name":"Nasty Plot","reason":"reforço"},{"name":"Fire Spin","reason":"área"},{"name":"Punishment","reason":"cobertura"},{"name":"Feint","reason":"cobertura"}],"targets":[{"types":["grass","ice"]},{"types":["bug","grass"]},{"types":["bug"]}]},"pvp":{"tier":"S","score":77.8,"role":"mixed","priority":["spa","atk","hp","spd"],"natures":["Sassy","Relaxed","Quiet"],"moves":["Flame Wheel","Mach Punch","Flamethrower","Slack Off"],"note":"Duelo de referência: 75,7/100 (perfil misto). Gen 4: OU; set \"Physical Attacker\" com 4/4 golpes por nível.","smogon":{"tier":"OU","covered":4,"slots":4}},"boss":{"tier":"A","score":71.4,"role":"mixed","priority":["atk","spa"],"natures":["Lonely","Naughty","Mild"],"moves":["Flame Wheel","Flare Blitz","Flamethrower","Close Combat"],"note":"Dano estimado por segundo contra um alvo só (boss): 179,8."},"general":{"tier":"A","score":70.6}},
      "395": {"id":395,"name":"Empoleon","stats":{"hp":84,"atk":86,"def":88,"spa":111,"spd":101,"spe":60},"pve":{"tier":"B","score":65.5,"role":"special","priority":["spa"],"natures":["Modest","Mild","Rash"],"moves":["Surf","BubbleBeam","Brine","Hydro Pump"],"note":"XP e ₽ por hora em hunts viáveis de Kanto a Sinnoh, em faixas de 25 níveis.","targets":[{"types":["ground","flying"]},{"types":["normal"]},{"types":["rock"]}]},"pvp":{"tier":"A","score":72.8,"role":"special","priority":["spa","hp","def","spd"],"natures":["Bold","Calm","Quiet"],"moves":["Surf","BubbleBeam","Drill Peck","Hydro Pump"],"note":"Duelo de referência: 76,7/100 (perfil especial). Gen 4: OU; set \"Lead\" com 2/4 golpes por nível (faltam Ice Beam, Grass Knot / Knock Off).","smogon":{"tier":"OU","covered":2,"slots":4}},"boss":{"tier":"A","score":59,"role":"physical","priority":["atk","spe"],"natures":["Adamant","Lonely","Naughty"],"moves":["Metal Claw","Waterfall","Swords Dance","Hydro Pump"],"fillers":["Hydro Pump"],"note":"Dano estimado por segundo contra um alvo só (boss): 148,6, com golpe de reforço mantido ativo.","alts":[{"name":"Dive","reason":"dano"},{"name":"Drill Peck","reason":"cobertura"},{"name":"Strength","reason":"cobertura"},{"name":"Swagger","reason":"utilidade"}]},"general":{"tier":"A","score":65.8}},
      "398": {"id":398,"name":"Staraptor","stats":{"hp":85,"atk":120,"def":70,"spa":50,"spd":50,"spe":100},"pve":{"tier":"A","score":69.8,"role":"physical","priority":["atk"],"natures":["Adamant","Lonely","Naughty"],"moves":["Wing Attack","Aerial Ace","Fly","Quick Attack"],"fillers":["Quick Attack"],"note":"XP e ₽ por hora em hunts viáveis de Kanto a Sinnoh, em faixas de 25 níveis.","alts":[{"name":"Whirlwind","reason":"área"},{"name":"Close Combat","reason":"cobertura"},{"name":"Swift","reason":"cobertura"},{"name":"Double Team","reason":"reforço"}],"targets":[{"types":["fighting"]},{"types":["normal"]},{"types":["bug","flying"]}]},"pvp":{"tier":"B","score":60.7,"role":"physical","priority":["atk","hp","def"],"natures":["Adamant","Brave","Naughty"],"moves":["Quick Attack","Aerial Ace","Take Down","Agility"],"note":"Duelo de referência: 59,2/100 (perfil físico). Gen 4: UUBL; set \"Choice Band\" com 3/4 golpes por nível (faltam Return / Double-Edge).","smogon":{"tier":"UUBL","covered":3,"slots":4}},"boss":{"tier":"A","score":70.9,"role":"physical","priority":["atk"],"natures":["Adamant","Lonely","Naughty"],"moves":["Take Down","Aerial Ace","Wing Attack","Agility"],"note":"Dano estimado por segundo contra um alvo só (boss): 178,7, com golpe de reforço mantido ativo."},"general":{"tier":"A","score":67.1}},
      "400": {"id":400,"name":"Bibarel","stats":{"hp":79,"atk":85,"def":60,"spa":55,"spd":60,"spe":71},"pve":{"tier":"C","score":47.4,"role":"special","priority":["spa"],"natures":["Mild","Rash","Modest"],"moves":["Surf","Dive","Waterfall","Rollout"],"note":"XP e ₽ por hora em hunts viáveis de Kanto a Sinnoh, em faixas de 25 níveis.","targets":[{"types":["fire"]},{"types":["bug","flying"]},{"types":["fire","ground"]}]},"pvp":{"tier":"C","score":49.2,"role":"physical","priority":["atk","hp","spd","def"],"natures":["Careful","Impish","Jolly"],"moves":["Super Fang","Hyper Fang","Take Down","Amnesia"],"note":"Duelo de referência: 56,9/100 (perfil físico). Gen 4: ZU; set \"Stealth Rock\" com 1/4 golpes por nível (faltam Stealth Rock, Return, Taunt).","smogon":{"tier":"ZU","covered":1,"slots":4}},"boss":{"tier":"B","score":45.7,"role":"physical","priority":["atk","spe"],"natures":["Adamant","Lonely","Naughty"],"moves":["Take Down","Curse","Hyper Fang","Headbutt"],"fillers":["Headbutt"],"note":"Dano estimado por segundo contra um alvo só (boss): 115,2, com golpe de reforço mantido ativo.","alts":[{"name":"Surf","reason":"cobertura"},{"name":"Waterfall","reason":"cobertura"},{"name":"Defense Curl","reason":"reforço"},{"name":"Amnesia","reason":"reforço"}]},"general":{"tier":"C","score":47.4}},
      "402": {"id":402,"name":"Kricketune","stats":{"hp":77,"atk":85,"def":51,"spa":55,"spd":51,"spe":65},"pve":{"tier":"C","score":55.7,"role":"mixed","priority":["atk","spa","spe"],"natures":["Hasty","Naive","Mild"],"moves":["X-Scissor","Bug Bite","Bug Buzz","Night Slash"],"fillers":["Night Slash"],"note":"XP e ₽ por hora em hunts viáveis de Kanto a Sinnoh, em faixas de 25 níveis.","alts":[{"name":"Slash","reason":"cobertura"},{"name":"Strength","reason":"cobertura"},{"name":"Sing","reason":"utilidade"},{"name":"Leech Life","reason":"dano"}],"targets":[{"types":["normal"]},{"types":["grass"]},{"types":["rock","grass"]}]},"pvp":{"tier":"D","score":33.4,"role":"physical","priority":["atk"],"natures":["Adamant","Lonely","Naughty"],"moves":["Bug Bite","Slash","X-Scissor","Screech"],"note":"Duelo de referência: 37,5/100 (perfil físico). Gen 4: ZU; set \"Swords Dance\" com 2/4 golpes por nível (faltam Swords Dance, Brick Break).","smogon":{"tier":"ZU","covered":2,"slots":4}},"boss":{"tier":"C","score":33.9,"role":"physical","priority":["atk","spe"],"natures":["Lonely","Naughty","Adamant"],"moves":["Bug Bite","Slash","X-Scissor","Bug Buzz"],"note":"Dano estimado por segundo contra um alvo só (boss): 85,5."},"general":{"tier":"D","score":41}},
      "405": {"id":405,"name":"Luxray","stats":{"hp":80,"atk":120,"def":79,"spa":95,"spd":79,"spe":70},"pve":{"tier":"S","score":89.5,"role":"mixed","priority":["atk","spa","spe"],"natures":["Mild","Rash","Lonely"],"moves":["Spark","Discharge","Tackle","Thunder Fang"],"fillers":["Tackle","Thunder Fang"],"note":"XP e ₽ por hora em hunts viáveis de Kanto a Sinnoh, em faixas de 25 níveis.","alts":[{"name":"Crunch","reason":"cobertura"},{"name":"Bite","reason":"cobertura"},{"name":"Swagger","reason":"utilidade"}],"targets":[{"types":["water","flying"]},{"types":["normal","flying"]},{"types":["normal"]}]},"pvp":{"tier":"B","score":62,"role":"physical","priority":["atk","hp","spe","spd"],"natures":["Jolly","Adamant","Careful"],"moves":["Spark","Crunch","Thunder Fang","Leer"],"note":"Duelo de referência: 70/100 (perfil físico). Gen 4: ZU; set \"Choice Band\" com 2/4 golpes por nível (faltam Ice Fang, Superpower).","smogon":{"tier":"ZU","covered":2,"slots":4}},"boss":{"tier":"B","score":45.5,"role":"physical","priority":["atk","spe"],"natures":["Lonely","Naughty","Adamant"],"moves":["Spark","Crunch","Thunder Fang","Discharge"],"note":"Dano estimado por segundo contra um alvo só (boss): 114,5."},"general":{"tier":"A","score":65.7}},
      "407": {"id":407,"name":"Roserade","stats":{"hp":60,"atk":70,"def":55,"spa":125,"spd":105,"spe":90},"pve":{"tier":"B","score":65.2,"role":"special","priority":["spa"],"natures":["Mild","Modest","Rash"],"moves":["Petal Dance","Magical Leaf","Giga Drain","Mega Drain"],"fillers":["Magical Leaf","Mega Drain"],"note":"XP e ₽ por hora em hunts viáveis de Kanto a Sinnoh, em faixas de 25 níveis.","alts":[{"name":"Synthesis","reason":"cura"},{"name":"Growth","reason":"reforço"},{"name":"Weather Ball","reason":"cobertura"},{"name":"Swift","reason":"cobertura"}],"targets":[{"types":["fighting"]},{"types":["ground"]},{"types":["water"]}]},"pvp":{"tier":"S","score":91.1,"role":"special","priority":["spa"],"natures":["Bold","Brave","Calm"],"moves":["Petal Dance","Growth","GrassWhistle","Energy Ball"],"fillers":["Energy Ball"],"note":"Duelo de referência: 100/100 (perfil especial). Gen 4: OU; set \"Spikes\" com 2/4 golpes por nível (faltam Spikes, Hidden Power Fire / Hidden Power Ice).","alts":[{"name":"Synthesis","reason":"cura"},{"name":"Weather Ball","reason":"cobertura"},{"name":"Swift","reason":"cobertura"},{"name":"Stun Spore","reason":"utilidade"}],"smogon":{"tier":"OU","covered":2,"slots":4}},"boss":{"tier":"S","score":82.5,"role":"special","priority":["spa"],"natures":["Mild","Modest","Rash"],"moves":["Petal Dance","Energy Ball","Growth","Giga Drain"],"note":"Dano estimado por segundo contra um alvo só (boss): 207,7, com golpe de reforço mantido ativo."},"general":{"tier":"S","score":79.6}},
      "409": {"id":409,"name":"Rampardos","stats":{"hp":97,"atk":165,"def":60,"spa":65,"spd":50,"spe":58},"pve":{"tier":"D","score":42.3,"role":"mixed","priority":["spa","atk"],"natures":["Mild","Rash","Quiet"],"moves":["Strength","Pursuit","Assurance","Zen Headbutt"],"note":"XP e ₽ por hora em hunts viáveis de Kanto a Sinnoh, em faixas de 25 níveis.","targets":[{"types":["poison","fighting"]},{"types":["bug"]},{"types":["water"]}]},"pvp":{"tier":"B","score":60.4,"role":"physical","priority":["atk","hp","spd","def"],"natures":["Careful","Impish","Adamant"],"moves":["Zen Headbutt","Strength","Screech","Assurance"],"note":"Duelo de referência: 67,7/100 (perfil físico). Gen 4: ZUBL; set \"Choice Scarf\" com 2/4 golpes por nível (faltam Earthquake, Superpower).","smogon":{"tier":"ZUBL","covered":2,"slots":4}},"boss":{"tier":"A","score":67.4,"role":"physical","priority":["atk","spe"],"natures":["Adamant","Lonely","Naughty"],"moves":["Head Smash","Take Down","Assurance","Zen Headbutt"],"fillers":["Zen Headbutt"],"note":"Dano estimado por segundo contra um alvo só (boss): 169,7.","alts":[{"name":"Surf","reason":"cobertura"},{"name":"Mud-Slap","reason":"cobertura"},{"name":"AncientPower","reason":"dano"},{"name":"Headbutt","reason":"dano"}]},"general":{"tier":"B","score":56.7}},
      "411": {"id":411,"name":"Bastiodon","stats":{"hp":60,"atk":52,"def":168,"spa":47,"spd":138,"spe":30},"pve":{"tier":"C","score":51.6,"role":"physical","priority":["atk"],"natures":["Adamant","Lonely","Naughty"],"moves":["Metal Burst","Iron Head","Iron Defense","Protect"],"fillers":["Iron Defense","Protect"],"note":"XP e ₽ por hora em hunts viáveis de Kanto a Sinnoh, em faixas de 25 níveis.","alts":[{"name":"Swagger","reason":"utilidade"},{"name":"AncientPower","reason":"cobertura"},{"name":"Strength","reason":"cobertura"}],"targets":[{"types":["grass","ice"]},{"types":["rock"]},{"types":["ground","psychic"]}]},"pvp":{"tier":"D","score":41.2,"role":"physical","priority":["atk","spe","hp","def"],"natures":["Jolly","Naive","Impish"],"moves":["Iron Head","Iron Defense","Metal Burst","Mud-Slap"],"note":"Duelo de referência: 45,8/100 (perfil físico). Gen 4: ZU; set \"Metal Burst\" com 3/4 golpes por nível (faltam Stealth Rock / Earthquake).","smogon":{"tier":"ZU","covered":3,"slots":4}},"boss":{"tier":"D","score":21.9,"role":"physical","priority":["atk","spe"],"natures":["Adamant","Lonely","Naughty"],"moves":["Iron Head","Take Down","Metal Burst","AncientPower"],"note":"Dano estimado por segundo contra um alvo só (boss): 55,1."},"general":{"tier":"D","score":38.2}},
      "413": {"id":413,"name":"Wormadam","stats":{"hp":60,"atk":59,"def":85,"spa":79,"spd":105,"spe":36},"pve":{"tier":"C","score":47.4,"role":"mixed","priority":["spa","atk"],"natures":["Lonely","Naughty","Mild"],"moves":["Razor Leaf","Bug Bite","Leaf Storm","Psychic"],"note":"XP e ₽ por hora em hunts viáveis de Kanto a Sinnoh, em faixas de 25 níveis.","targets":[{"types":["poison","fighting"]},{"types":["water"]},{"types":["water","ground"]}]},"pvp":{"tier":"D","score":28.6,"role":"mixed","priority":["spa","atk","spe"],"natures":["Hasty","Quiet","Mild"],"moves":["Bug Bite","Razor Leaf","Growth","Leaf Storm"],"note":"Duelo de referência: 31,6/100 (perfil misto). Gen 4: ZU; set \"Special Attacker\" com 2/4 golpes por nível (faltam Signal Beam / Energy Ball, Hidden Power Rock / Hidden Power Ice).","smogon":{"tier":"ZU","covered":2,"slots":4}},"boss":{"tier":"D","score":27.4,"role":"mixed","priority":["atk","spa","spe"],"natures":["Lonely","Naughty","Hasty"],"moves":["Bug Bite","Razor Leaf","Leaf Storm","Growth"],"note":"Dano estimado por segundo contra um alvo só (boss): 68,9, com golpe de reforço mantido ativo."},"general":{"tier":"D","score":34.5}},
      "414": {"id":414,"name":"Mothim","stats":{"hp":70,"atk":94,"def":50,"spa":94,"spd":50,"spe":66},"pve":{"tier":"B","score":62.7,"role":"special","priority":["spa"],"natures":["Mild","Modest","Rash"],"moves":["Air Slash","Bug Buzz","Bug Bite","Psychic"],"note":"XP e ₽ por hora em hunts viáveis de Kanto a Sinnoh, em faixas de 25 níveis.","targets":[{"types":["fighting"]},{"types":["poison","fighting"]},{"types":["grass","poison"]}]},"pvp":{"tier":"D","score":37.5,"role":"special","priority":["spa"],"natures":["Modest","Quiet","Mild"],"moves":["Bug Buzz","Psybeam","Air Slash","Psychic"],"note":"Duelo de referência: 41,1/100 (perfil especial). Gen 4: ZU; set \"Choice\" com 2/4 golpes por nível (faltam Hidden Power Ground, U-turn / Shadow Ball).","smogon":{"tier":"ZU","covered":2,"slots":4}},"boss":{"tier":"C","score":40.3,"role":"mixed","priority":["spa","atk","spe"],"natures":["Lonely","Naughty","Hasty"],"moves":["Bug Bite","Bug Buzz","Air Slash","Psychic"],"note":"Dano estimado por segundo contra um alvo só (boss): 101,6."},"general":{"tier":"C","score":46.8}},
      "416": {"id":416,"name":"Vespiquen","stats":{"hp":70,"atk":80,"def":102,"spa":80,"spd":102,"spe":40},"pve":{"tier":"D","score":40.7,"role":"mixed","priority":["spa","atk"],"natures":["Lonely","Naughty","Mild"],"moves":["Gust","Power Gem","Attack Order","Slash"],"note":"XP e ₽ por hora em hunts viáveis de Kanto a Sinnoh, em faixas de 25 níveis.","targets":[{"types":["bug","flying"]},{"types":["ground","psychic"]},{"types":["grass","dark"]}]},"pvp":{"tier":"D","score":35,"role":"physical","priority":["atk","spe"],"natures":["Jolly","Adamant","Lonely"],"moves":["Bug Bite","Slash","Defend Order","Heal Order"],"note":"Duelo de referência: 38,6/100 (perfil físico). Gen 4: ZU; set \"Bulky Bee\" com 2/4 golpes por nível (faltam Substitute, Roost).","smogon":{"tier":"ZU","covered":2,"slots":4}},"boss":{"tier":"D","score":23.5,"role":"physical","priority":["atk","spe"],"natures":["Adamant","Lonely","Naughty"],"moves":["Bug Bite","Slash","Power Gem","Gust"],"fillers":["Power Gem","Gust"],"note":"Dano estimado por segundo contra um alvo só (boss): 59,3.","alts":[{"name":"Heal Order","reason":"cura"},{"name":"Defend Order","reason":"reforço"},{"name":"Pursuit","reason":"cobertura"},{"name":"Poison Sting","reason":"cobertura"}]},"general":{"tier":"D","score":33.1}},
      "417": {"id":417,"name":"Pachirisu","stats":{"hp":60,"atk":45,"def":70,"spa":45,"spd":90,"spe":95},"pve":{"tier":"B","score":68.5,"role":"mixed","priority":["atk","spa","spe"],"natures":["Lonely","Naughty","Mild"],"moves":["Spark","Discharge","Last Resort","Swift"],"fillers":["Last Resort","Swift"],"note":"XP e ₽ por hora em hunts viáveis de Kanto a Sinnoh, em faixas de 25 níveis.","alts":[{"name":"Quick Attack","reason":"cobertura"},{"name":"Mud-Slap","reason":"cobertura"},{"name":"Sweet Kiss","reason":"utilidade"}],"targets":[{"types":["water","flying"]},{"types":["bug","flying"]},{"types":["water"]}]},"pvp":{"tier":"C","score":46.4,"role":"physical","priority":["atk","hp","spd"],"natures":["Sassy","Careful","Relaxed"],"moves":["Spark","Discharge","Charm","Super Fang"],"note":"Duelo de referência: 53,1/100 (perfil físico). Gen 4: ZU; set \"Support\" com 2/4 golpes por nível (faltam Light Screen, Toxic / U-turn).","smogon":{"tier":"ZU","covered":2,"slots":4}},"boss":{"tier":"D","score":21.8,"role":"mixed","priority":["atk","spa","spe"],"natures":["Lonely","Naughty","Mild"],"moves":["Spark","Swift","Discharge","Last Resort"],"note":"Dano estimado por segundo contra um alvo só (boss): 54,9."},"general":{"tier":"C","score":45.6}},
      "419": {"id":419,"name":"Floatzel","stats":{"hp":85,"atk":105,"def":55,"spa":85,"spd":50,"spe":115},"pve":{"tier":"C","score":56.6,"role":"special","priority":["spa"],"natures":["Modest","Mild","Rash"],"moves":["Surf","Dive","Water Gun","Aqua Jet"],"note":"XP e ₽ por hora em hunts viáveis de Kanto a Sinnoh, em faixas de 25 níveis.","targets":[{"types":["normal"]},{"types":["fire"]},{"types":["rock","steel"]}]},"pvp":{"tier":"B","score":57.7,"role":"mixed","priority":["atk","spa","hp","spd"],"natures":["Sassy","Relaxed","Naive"],"moves":["Waterfall","Surf","Crunch","Dive"],"note":"Duelo de referência: 60,1/100 (perfil misto). Gen 4: NU; set \"Mixed Attacker\" com 3/4 golpes por nível (faltam Ice Beam).","smogon":{"tier":"NU","covered":3,"slots":4}},"boss":{"tier":"B","score":52.8,"role":"mixed","priority":["atk","spa"],"natures":["Lonely","Naughty","Brave"],"moves":["Waterfall","Surf","Crunch","Strength"],"note":"Dano estimado por segundo contra um alvo só (boss): 133,1."},"general":{"tier":"B","score":55.7}},
      "421": {"id":421,"name":"Cherrim","stats":{"hp":70,"atk":60,"def":70,"spa":87,"spd":78,"spe":85},"pve":{"tier":"C","score":53.7,"role":"special","priority":["spa","atk","spe"],"natures":["Mild","Rash","Modest"],"moves":["Petal Dance","Magical Leaf","Take Down","Tackle"],"fillers":["Magical Leaf","Take Down","Tackle"],"note":"XP e ₽ por hora em hunts viáveis de Kanto a Sinnoh, em faixas de 25 níveis.","alts":[{"name":"SolarBeam","reason":"área"},{"name":"Growth","reason":"reforço"},{"name":"Leech Seed","reason":"utilidade"}],"targets":[{"types":["water"]},{"types":["ice","water"]},{"types":["water","ground"]}]},"pvp":{"tier":"C","score":42.7,"role":"special","priority":["spa"],"natures":["Modest","Quiet","Mild"],"moves":["Petal Dance","Magical Leaf","SolarBeam","Take Down"],"fillers":["SolarBeam","Take Down"],"note":"Duelo de referência: 49,2/100 (perfil especial). Gen 4: ZU; set \"Sunny Day\" com 1/4 golpes por nível (faltam Aromatherapy / Grass Whistle, Energy Ball, Hidden Power Fire / Hidden Power Ground).","alts":[{"name":"Tackle","reason":"cobertura"}],"smogon":{"tier":"ZU","covered":1,"slots":4}},"boss":{"tier":"A","score":59.7,"role":"special","priority":["spa"],"natures":["Mild","Modest","Rash"],"moves":["Petal Dance","Magical Leaf","SolarBeam","Growth"],"note":"Dano estimado por segundo contra um alvo só (boss): 150,3, com golpe de reforço mantido ativo."},"general":{"tier":"C","score":52}},
      "423": {"id":423,"name":"Gastrodon","stats":{"hp":111,"atk":83,"def":68,"spa":92,"spd":82,"spe":39},"pve":{"tier":"B","score":62.9,"role":"special","priority":["spa"],"natures":["Mild","Modest","Rash"],"moves":["Surf","Water Pulse","Muddy Water","Mud Bomb"],"note":"XP e ₽ por hora em hunts viáveis de Kanto a Sinnoh, em faixas de 25 níveis.","targets":[{"types":["fighting"]},{"types":["fire"]},{"types":["rock"]}]},"pvp":{"tier":"B","score":61.5,"role":"special","priority":["spa","hp","spd","def"],"natures":["Gentle","Mild","Modest"],"moves":["Mud-Slap","Mud Bomb","Muddy Water","Recover"],"note":"Duelo de referência: 69,3/100 (perfil especial). Gen 4: PU; set \"Tank\" com 2/4 golpes por nível (faltam Ice Beam / Earth Power, Toxic).","smogon":{"tier":"PU","covered":2,"slots":4}},"boss":{"tier":"C","score":42.7,"role":"special","priority":["spa"],"natures":["Mild","Modest","Rash"],"moves":["Surf","Water Pulse","Muddy Water","Rain Dance"],"note":"Dano estimado por segundo contra um alvo só (boss): 107,6, com golpe de reforço mantido ativo."},"general":{"tier":"B","score":55.7}},
      "424": {"id":424,"name":"Ambipom","stats":{"hp":75,"atk":100,"def":66,"spa":60,"spd":66,"spe":115},"pve":{"tier":"C","score":43.9,"role":"physical","priority":["atk"],"natures":["Adamant","Lonely","Naughty"],"moves":["Scratch","Double Hit","Strength","Last Resort"],"note":"XP e ₽ por hora em hunts viáveis de Kanto a Sinnoh, em faixas de 25 níveis.","targets":[{"types":["bug","flying"]},{"types":["bug"]},{"types":["water"]}]},"pvp":{"tier":"B","score":63.5,"role":"physical","priority":["atk","hp","def","spd"],"natures":["Impish","Relaxed","Careful"],"moves":["Strength","Double Hit","Last Resort","Tickle"],"note":"Duelo de referência: 64,5/100 (perfil físico). Gen 4: UU; set \"Baton Pass\" com 3/4 golpes por nível (faltam Taunt).","smogon":{"tier":"UU","covered":3,"slots":4}},"boss":{"tier":"B","score":54.4,"role":"physical","priority":["atk"],"natures":["Adamant","Lonely","Naughty"],"moves":["Strength","Double Hit","Last Resort","Fury Swipes"],"note":"Dano estimado por segundo contra um alvo só (boss): 137,1."},"general":{"tier":"B","score":53.9}},
      "426": {"id":426,"name":"Drifblim","stats":{"hp":150,"atk":80,"def":44,"spa":90,"spd":54,"spe":80},"pve":{"tier":"C","score":53.9,"role":"mixed","priority":["spa","atk"],"natures":["Mild","Rash","Quiet"],"moves":["Gust","Fly","Ominous Wind","Shadow Ball"],"note":"XP e ₽ por hora em hunts viáveis de Kanto a Sinnoh, em faixas de 25 níveis.","targets":[{"types":["fighting"]},{"types":["poison","fighting"]},{"types":["bug","flying"]}]},"pvp":{"tier":"B","score":58,"role":"special","priority":["spa","hp","def","spd"],"natures":["Bold","Quiet","Modest"],"moves":["Shadow Ball","Gust","Stockpile","Ominous Wind"],"note":"Duelo de referência: 60,5/100 (perfil especial). Gen 4: NU; set \"Baton Pass\" com 3/4 golpes por nível (faltam Substitute).","smogon":{"tier":"NU","covered":3,"slots":4}},"boss":{"tier":"C","score":40.1,"role":"special","priority":["spa","spe"],"natures":["Mild","Rash","Modest"],"moves":["Shadow Ball","Gust","Payback","Ominous Wind"],"note":"Dano estimado por segundo contra um alvo só (boss): 100,9."},"general":{"tier":"C","score":50.7}},
      "428": {"id":428,"name":"Lopunny","stats":{"hp":65,"atk":76,"def":84,"spa":54,"spd":96,"spe":105},"pve":{"tier":"D","score":42.4,"role":"physical","priority":["atk"],"natures":["Adamant","Lonely","Naughty"],"moves":["Bounce","Cut","Dizzy Punch","Strength"],"note":"XP e ₽ por hora em hunts viáveis de Kanto a Sinnoh, em faixas de 25 níveis.","targets":[{"types":["grass","poison"]},{"types":["ground","psychic"]},{"types":["bug","flying"]}]},"pvp":{"tier":"C","score":53.4,"role":"physical","priority":["atk","hp","spe","spd"],"natures":["Jolly","Hasty","Careful"],"moves":["Strength","Jump Kick","Charm","Dizzy Punch"],"note":"Duelo de referência: 59,5/100 (perfil físico). Gen 4: ZU; set \"Choice Scarf\" com 2/4 golpes por nível (faltam Switcheroo, Healing Wish / Thunder Wave / Iron Tail).","smogon":{"tier":"ZU","covered":2,"slots":4}},"boss":{"tier":"C","score":39.9,"role":"physical","priority":["atk"],"natures":["Adamant","Lonely","Naughty"],"moves":["Cut","Strength","Agility","Swift"],"note":"Dano estimado por segundo contra um alvo só (boss): 100,5, com golpe de reforço mantido ativo."},"general":{"tier":"C","score":45.2}},
      "429": {"id":429,"name":"Mismagius","stats":{"hp":60,"atk":60,"def":60,"spa":105,"spd":105,"spe":105},"pve":{"tier":"D","score":38.9,"role":"special","priority":["spa"],"natures":["Mild","Modest","Rash"],"moves":["Power Gem","Psybeam","Magical Leaf","Confuse Ray"],"fillers":["Confuse Ray"],"note":"XP e ₽ por hora em hunts viáveis de Kanto a Sinnoh, em faixas de 25 níveis.","alts":[{"name":"Payback","reason":"cobertura"},{"name":"Swift","reason":"cobertura"}],"targets":[{"types":["fighting"]},{"types":["poison","fighting"]},{"types":["bug","flying"]}]},"pvp":{"tier":"C","score":44.4,"role":"mixed","priority":["spa","atk","hp","def"],"natures":["Relaxed","Quiet","Hasty"],"moves":["Psybeam","Magical Leaf","Confuse Ray","Payback"],"note":"Duelo de referência: 45,9/100 (perfil misto). Gen 4: UU; set \"Colbur Berry Lead\" com 1/4 golpes por nível (faltam Taunt, Shadow Ball, Will-O-Wisp / Thunder Wave / Destiny Bond).","smogon":{"tier":"UU","covered":1,"slots":4}},"boss":{"tier":"D","score":32.6,"role":"special","priority":["spa","spe"],"natures":["Mild","Modest","Rash"],"moves":["Psybeam","Magical Leaf","Payback","Power Gem"],"note":"Dano estimado por segundo contra um alvo só (boss): 82."},"general":{"tier":"D","score":38.6}},
      "430": {"id":430,"name":"Honchkrow","stats":{"hp":100,"atk":125,"def":52,"spa":105,"spd":52,"spe":71},"pve":{"tier":"A","score":70.6,"role":"physical","priority":["atk","spe","spa"],"natures":["Hasty","Naive","Lonely"],"moves":["Wing Attack","Night Slash","Fly","Faint Attack"],"note":"XP e ₽ por hora em hunts viáveis de Kanto a Sinnoh, em faixas de 25 níveis.","targets":[{"types":["ghost"]},{"types":["fighting"]},{"types":["normal"]}]},"pvp":{"tier":"B","score":59,"role":"mixed","priority":["atk","spa","spe","hp"],"natures":["Naive","Hasty","Gentle"],"moves":["Faint Attack","Wing Attack","Assurance","Dark Pulse"],"note":"Duelo de referência: 63,5/100 (perfil misto). Gen 4: UUBL; set \"Life Orb\" com 1/4 golpes por nível (faltam Brave Bird, Superpower, Heat Wave).","smogon":{"tier":"UUBL","covered":1,"slots":4}},"boss":{"tier":"A","score":60.9,"role":"mixed","priority":["spa","atk"],"natures":["Mild","Rash","Quiet"],"moves":["Swift","Assurance","Dark Pulse","Nasty Plot"],"note":"Dano estimado por segundo contra um alvo só (boss): 153,4, com golpe de reforço mantido ativo."},"general":{"tier":"A","score":63.5}},
      "432": {"id":432,"name":"Purugly","stats":{"hp":71,"atk":82,"def":64,"spa":64,"spd":59,"spe":112},"pve":{"tier":"D","score":42.4,"role":"physical","priority":["atk","spe"],"natures":["Hasty","Jolly","Naive"],"moves":["Slash","Body Slam","Fury Swipes","Sucker Punch"],"note":"XP e ₽ por hora em hunts viáveis de Kanto a Sinnoh, em faixas de 25 níveis.","targets":[{"types":["bug","flying"]},{"types":["bug"]},{"types":["water"]}]},"pvp":{"tier":"C","score":46.4,"role":"physical","priority":["atk","hp","spd"],"natures":["Sassy","Careful","Gentle"],"moves":["Slash","Body Slam","Charm","Scratch"],"note":"Duelo de referência: 50,1/100 (perfil físico). Gen 4: PU; set \"Attacking Lead\" com 2/4 golpes por nível (faltam U-turn, Taunt / Shadow Claw).","smogon":{"tier":"PU","covered":2,"slots":4}},"boss":{"tier":"B","score":45.8,"role":"physical","priority":["atk","spe"],"natures":["Adamant","Lonely","Naughty"],"moves":["Slash","Body Slam","Swift","Sucker Punch"],"fillers":["Sucker Punch"],"note":"Dano estimado por segundo contra um alvo só (boss): 115,4.","alts":[{"name":"Cut","reason":"dano"},{"name":"Faint Attack","reason":"cobertura"},{"name":"Hypnosis","reason":"utilidade"},{"name":"Swagger","reason":"utilidade"}]},"general":{"tier":"C","score":44.9}},
      "435": {"id":435,"name":"Skuntank","stats":{"hp":103,"atk":93,"def":67,"spa":71,"spd":61,"spe":84},"pve":{"tier":"C","score":47.8,"role":"mixed","priority":["spa","atk"],"natures":["Mild","Rash","Hasty"],"moves":["Flamethrower","Slash","Night Slash","Strength"],"note":"XP e ₽ por hora em hunts viáveis de Kanto a Sinnoh, em faixas de 25 níveis.","targets":[{"types":["normal"]},{"types":["bug","flying"]},{"types":["bug"]}]},"pvp":{"tier":"C","score":46.7,"role":"mixed","priority":["spa","atk","hp","def"],"natures":["Lonely","Brave","Gentle"],"moves":["Smokescreen","Flamethrower","Night Slash","Mud-Slap"],"note":"Duelo de referência: 51/100 (perfil misto). Gen 4: NU; set \"Trapper\" com 1/4 golpes por nível (faltam Pursuit, Taunt, Sucker Punch / Crunch).","smogon":{"tier":"NU","covered":1,"slots":4}},"boss":{"tier":"C","score":35.3,"role":"physical","priority":["atk","spe"],"natures":["Lonely","Naughty","Adamant"],"moves":["Slash","Strength","Flamethrower","Night Slash"],"note":"Dano estimado por segundo contra um alvo só (boss): 88,9."},"general":{"tier":"C","score":43.3}},
      "437": {"id":437,"name":"Bronzong","stats":{"hp":67,"atk":89,"def":116,"spa":79,"spd":116,"spe":33},"pve":{"tier":"D","score":37.1,"role":"mixed","priority":["atk","spa","spe"],"natures":["Hasty","Naive","Gentle"],"moves":["Extrasensory","Faint Attack","Payback","Confusion"],"note":"XP e ₽ por hora em hunts viáveis de Kanto a Sinnoh, em faixas de 25 níveis.","targets":[{"types":["fighting"]},{"types":["poison","fighting"]},{"types":["bug","flying"]}]},"pvp":{"tier":"B","score":59.1,"role":"mixed","priority":["spa","atk","hp","spe"],"natures":["Hasty","Gentle","Naive"],"moves":["Extrasensory","Iron Defense","Strength","Payback"],"note":"Duelo de referência: 64/100 (perfil misto). Gen 4: UU (sem Levitate no jogo); set \"Specially Defensive\" com 1/4 golpes por nível (faltam Stealth Rock, Earthquake, Explosion / Protect).","smogon":{"tier":"UU","covered":1,"slots":4}},"boss":{"tier":"D","score":29.1,"role":"mixed","priority":["spa","atk","spe"],"natures":["Mild","Rash","Lonely"],"moves":["Extrasensory","Confusion","Payback","Gyro Ball"],"fillers":["Confusion"],"note":"Dano estimado por segundo contra um alvo só (boss): 73,2.","alts":[{"name":"Iron Defense","reason":"reforço"},{"name":"Tackle","reason":"cobertura"},{"name":"Strength","reason":"cobertura"},{"name":"Hypnosis","reason":"utilidade"}]},"general":{"tier":"C","score":41.8}},
      "441": {"id":441,"name":"Chatot","stats":{"hp":76,"atk":65,"def":45,"spa":92,"spd":42,"spe":91},"pve":{"tier":"C","score":45.5,"role":"special","priority":["spa","spe"],"natures":["Mild","Rash","Modest"],"moves":["Hyper Voice","Peck","Fly","Chatter"],"note":"XP e ₽ por hora em hunts viáveis de Kanto a Sinnoh, em faixas de 25 níveis.","targets":[{"types":["bug","flying"]},{"types":["bug"]},{"types":["ground","psychic"]}]},"pvp":{"tier":"D","score":35.9,"role":"special","priority":["spa"],"natures":["Quiet","Mild","Rash"],"moves":["Peck","Swift","Hyper Voice","Chatter"],"note":"Duelo de referência: 38,3/100 (perfil especial). Gen 4: ZU; set \"Choice\" com 2/4 golpes por nível (faltam Heat Wave, Hidden Power Grass).","smogon":{"tier":"ZU","covered":2,"slots":4}},"boss":{"tier":"C","score":36.8,"role":"special","priority":["spa","spe"],"natures":["Mild","Modest","Rash"],"moves":["Swift","Hyper Voice","Fury Attack","Chatter"],"note":"Dano estimado por segundo contra um alvo só (boss): 92,6."},"general":{"tier":"D","score":39.4}},
      "442": {"id":442,"name":"Spiritomb","stats":{"hp":50,"atk":92,"def":108,"spa":92,"spd":108,"spe":35},"pve":{"tier":"C","score":44.9,"role":"mixed","priority":["atk","spa","spe"],"natures":["Hasty","Naive","Gentle"],"moves":["Faint Attack","Dark Pulse","Sucker Punch","Curse"],"fillers":["Curse"],"note":"XP e ₽ por hora em hunts viáveis de Kanto a Sinnoh, em faixas de 25 níveis.","alts":[{"name":"Nasty Plot","reason":"reforço"},{"name":"Confuse Ray","reason":"utilidade"},{"name":"Hypnosis","reason":"utilidade"}],"targets":[{"types":["ghost"]},{"types":["normal"]},{"types":["electric","ghost"]}]},"pvp":{"tier":"B","score":56.7,"role":"special","priority":["spa","hp","spd","def"],"natures":["Calm","Bold","Lax"],"moves":["Nasty Plot","Dark Pulse","Dream Eater","Ominous Wind"],"fillers":["Dream Eater"],"note":"Duelo de referência: 57,5/100 (perfil especial). Gen 4: UU; set \"Specially Defensive\" com 3/4 golpes por nível (faltam Psychic).","alts":[{"name":"Hypnosis","reason":"utilidade"},{"name":"Sucker Punch","reason":"dano"}],"smogon":{"tier":"UU","covered":3,"slots":4}},"boss":{"tier":"C","score":43,"role":"mixed","priority":["spa","atk"],"natures":["Mild","Rash","Quiet"],"moves":["Faint Attack","Dark Pulse","Nasty Plot","Ominous Wind"],"note":"Dano estimado por segundo contra um alvo só (boss): 108,4, com golpe de reforço mantido ativo."},"general":{"tier":"C","score":48.2}},
      "445": {"id":445,"name":"Garchomp","stats":{"hp":108,"atk":130,"def":95,"spa":80,"spd":85,"spe":102},"pve":{"tier":"B","score":62.9,"role":"mixed","priority":["spa","atk","spe"],"natures":["Hasty","Naive","Lonely"],"moves":["Dig","Slash","Dragon Claw","Fire Fang"],"note":"XP e ₽ por hora em hunts viáveis de Kanto a Sinnoh, em faixas de 25 níveis.","targets":[{"types":["fighting"]},{"types":["normal"]},{"types":["electric"]}]},"pvp":{"tier":"A","score":73.2,"role":"physical","priority":["atk","hp","def","spd"],"natures":["Impish","Careful","Lax"],"moves":["Dragon Claw","Crunch","Dragon Rush","Sand-Attack"],"note":"Duelo de referência: 74,9/100 (perfil físico). Gen 4: Uber; set \"Swords Dance\" com 2/4 golpes por nível (faltam Swords Dance, Earthquake).","smogon":{"tier":"Uber","covered":2,"slots":4}},"boss":{"tier":"A","score":60,"role":"physical","priority":["atk","spe"],"natures":["Adamant","Lonely","Naughty"],"moves":["Dragon Claw","Take Down","Crunch","Dragon Rush"],"note":"Dano estimado por segundo contra um alvo só (boss): 151,2."},"general":{"tier":"A","score":65.4}},
      "448": {"id":448,"name":"Lucario","stats":{"hp":70,"atk":110,"def":70,"spa":115,"spd":70,"spe":90},"pve":{"tier":"C","score":51.6,"role":"mixed","priority":["spa","atk","spe"],"natures":["Hasty","Naive","Lonely"],"moves":["Close Combat","Dragon Pulse","Force Palm","Aura Sphere"],"note":"XP e ₽ por hora em hunts viáveis de Kanto a Sinnoh, em faixas de 25 níveis.","targets":[{"types":["normal"]},{"types":["rock","steel"]},{"types":["ground","dragon"]}]},"pvp":{"tier":"S","score":76.3,"role":"special","priority":["spa","hp","def","spd"],"natures":["Sassy","Relaxed","Brave"],"moves":["Metal Sound","Aura Sphere","Dark Pulse","Dragon Pulse"],"note":"Duelo de referência: 78/100 (perfil especial). Gen 4: OU; set \"Swords Dance\" com 3/4 golpes por nível (faltam Crunch).","smogon":{"tier":"OU","covered":3,"slots":4}},"boss":{"tier":"S","score":97.8,"role":"physical","priority":["atk"],"natures":["Adamant","Lonely","Naughty"],"moves":["Metal Claw","Force Palm","Close Combat","Swords Dance"],"note":"Dano estimado por segundo contra um alvo só (boss): 246,3, com golpe de reforço mantido ativo."},"general":{"tier":"S","score":75.2}},
      "450": {"id":450,"name":"Hippowdon","stats":{"hp":108,"atk":112,"def":118,"spa":68,"spd":72,"spe":47},"pve":{"tier":"A","score":77.3,"role":"physical","priority":["atk","spe"],"natures":["Hasty","Jolly","Naive"],"moves":["Earthquake","Dig","Bite","Tackle"],"fillers":["Bite","Tackle"],"note":"XP e ₽ por hora em hunts viáveis de Kanto a Sinnoh, em faixas de 25 níveis.","alts":[{"name":"Double-Edge","reason":"cobertura"},{"name":"Take Down","reason":"cobertura"},{"name":"Yawn","reason":"utilidade"},{"name":"Sand-Attack","reason":"utilidade"}],"targets":[{"types":["fighting"]},{"types":["poison","fighting"]},{"types":["electric"]}]},"pvp":{"tier":"B","score":64.4,"role":"physical","priority":["atk","hp","spd","def"],"natures":["Adamant","Brave","Lonely"],"moves":["Ice Fang","Earthquake","Yawn","Dig"],"note":"Duelo de referência: 66,4/100 (perfil físico). Gen 4: OU; set \"Physically Defensive\" com 2/4 golpes por nível (faltam Stealth Rock, Slack Off).","smogon":{"tier":"OU","covered":2,"slots":4}},"boss":{"tier":"C","score":44.6,"role":"physical","priority":["atk"],"natures":["Adamant","Brave","Lonely"],"moves":["Double-Edge","Earthquake","Dig","Yawn"],"fillers":["Yawn"],"note":"Dano estimado por segundo contra um alvo só (boss): 112,4.","alts":[{"name":"Sand-Attack","reason":"utilidade"},{"name":"Crunch","reason":"cobertura"},{"name":"Thunder Fang","reason":"cobertura"},{"name":"Take Down","reason":"dano"}]},"general":{"tier":"B","score":62.1}},
      "452": {"id":452,"name":"Drapion","stats":{"hp":70,"atk":90,"def":110,"spa":60,"spd":75,"spe":95},"pve":{"tier":"B","score":58.1,"role":"physical","priority":["atk"],"natures":["Adamant","Lonely","Naughty"],"moves":["Cross Poison","Poison Fang","Crunch","Fire Fang"],"note":"XP e ₽ por hora em hunts viáveis de Kanto a Sinnoh, em faixas de 25 níveis.","targets":[{"types":["grass","ice"]},{"types":["psychic"]},{"types":["psychic","fairy"]}]},"pvp":{"tier":"B","score":60.9,"role":"physical","priority":["atk","hp","spd"],"natures":["Careful","Gentle","Sassy"],"moves":["Crunch","Leer","Bite","Cross Poison"],"fillers":["Cross Poison"],"note":"Duelo de referência: 64,4/100 (perfil físico). Gen 4: UU; set \"All-Out Attacker\" com 2/4 golpes por nível (faltam Pursuit, Earthquake).","alts":[{"name":"Poison Fang","reason":"cobertura"},{"name":"Bug Bite","reason":"cobertura"}],"smogon":{"tier":"UU","covered":2,"slots":4}},"boss":{"tier":"C","score":44.5,"role":"physical","priority":["atk","spe"],"natures":["Adamant","Lonely","Naughty"],"moves":["Bite","Crunch","Poison Fang","Cross Poison"],"note":"Dano estimado por segundo contra um alvo só (boss): 112,1."},"general":{"tier":"B","score":54.5}},
      "454": {"id":454,"name":"Toxicroak","stats":{"hp":83,"atk":106,"def":65,"spa":86,"spd":65,"spe":85},"pve":{"tier":"C","score":45.3,"role":"mixed","priority":["atk","spa","spe"],"natures":["Hasty","Naive","Mild"],"moves":["Sludge Bomb","Poison Jab","Faint Attack","Sucker Punch"],"note":"XP e ₽ por hora em hunts viáveis de Kanto a Sinnoh, em faixas de 25 níveis.","targets":[{"types":["fighting"]},{"types":["grass"]},{"types":["water"]}]},"pvp":{"tier":"C","score":50.2,"role":"physical","priority":["atk"],"natures":["Adamant","Brave","Impish"],"moves":["Poison Jab","Faint Attack","Flatter","Sucker Punch"],"note":"Duelo de referência: 51,5/100 (perfil físico). Gen 4: UU; set \"Offensive Support\" com 2/4 golpes por nível (faltam Cross Chop, Fake Out).","smogon":{"tier":"UU","covered":2,"slots":4}},"boss":{"tier":"B","score":48.9,"role":"mixed","priority":["atk","spa","spe"],"natures":["Lonely","Naughty","Mild"],"moves":["Poison Jab","Nasty Plot","Strength","Sludge Bomb"],"note":"Dano estimado por segundo contra um alvo só (boss): 123,2, com golpe de reforço mantido ativo."},"general":{"tier":"C","score":48.1}},
      "455": {"id":455,"name":"Carnivine","stats":{"hp":74,"atk":100,"def":72,"spa":90,"spd":72,"spe":46},"pve":{"tier":"D","score":36.9,"role":"physical","priority":["atk","spe"],"natures":["Adamant","Lonely","Naughty"],"moves":["Power Whip","Crunch","Wring Out","Vine Whip"],"note":"XP e ₽ por hora em hunts viáveis de Kanto a Sinnoh, em faixas de 25 níveis.","targets":[{"types":["water"]},{"types":["psychic","fairy"]},{"types":["psychic"]}]},"pvp":{"tier":"D","score":37.7,"role":"physical","priority":["atk","hp","spd"],"natures":["Adamant","Brave","Relaxed"],"moves":["Power Whip","Vine Whip","Crunch","Wring Out"],"fillers":["Vine Whip"],"note":"Duelo de referência: 43,3/100 (perfil físico). Gen 4: ZU; set \"Physical Utility\" com 1/4 golpes por nível (faltam Sleep Powder, Synthesis, Return / Hidden Power Fire / Stun Spore).","alts":[{"name":"Mud-Slap","reason":"cobertura"},{"name":"Faint Attack","reason":"dano"},{"name":"Bind","reason":"dano"}],"smogon":{"tier":"ZU","covered":1,"slots":4}},"boss":{"tier":"B","score":46.2,"role":"physical","priority":["atk","spe"],"natures":["Adamant","Lonely","Naughty"],"moves":["Growth","Power Whip","Crunch","Wring Out"],"note":"Dano estimado por segundo contra um alvo só (boss): 116,3, com golpe de reforço mantido ativo."},"general":{"tier":"D","score":40.3}},
      "457": {"id":457,"name":"Lumineon","stats":{"hp":69,"atk":69,"def":76,"spa":69,"spd":86,"spe":91},"pve":{"tier":"C","score":54,"role":"special","priority":["spa"],"natures":["Mild","Modest","Rash"],"moves":["Surf","Waterfall","Water Pulse","Bounce"],"note":"XP e ₽ por hora em hunts viáveis de Kanto a Sinnoh, em faixas de 25 níveis.","targets":[{"types":["fighting"]},{"types":["fire"]},{"types":["bug"]}]},"pvp":{"tier":"C","score":50.6,"role":"mixed","priority":["spa","atk","hp","spd"],"natures":["Quiet","Brave","Relaxed"],"moves":["Surf","Waterfall","Aqua Ring","Water Pulse"],"note":"Duelo de referência: 54,3/100 (perfil misto). Gen 4: ZU; set \"Rain Dance Support\" com 4/4 golpes por nível.","smogon":{"tier":"ZU","covered":4,"slots":4}},"boss":{"tier":"C","score":40.7,"role":"mixed","priority":["spa","atk"],"natures":["Mild","Rash","Quiet"],"moves":["Surf","Water Pulse","Waterfall","Rain Dance"],"note":"Dano estimado por segundo contra um alvo só (boss): 102,4, com golpe de reforço mantido ativo."},"general":{"tier":"C","score":48.4}},
      "460": {"id":460,"name":"Abomasnow","stats":{"hp":90,"atk":92,"def":75,"spa":92,"spd":85,"spe":60},"pve":{"tier":"A","score":70,"role":"mixed","priority":["atk","spa"],"natures":["Lonely","Naughty","Mild"],"moves":["Icy Wind","Razor Leaf","Powder Snow","Blizzard"],"note":"XP e ₽ por hora em hunts viáveis de Kanto a Sinnoh, em faixas de 25 níveis.","targets":[{"types":["grass","ground"]},{"types":["ground","dragon"]},{"types":["normal","flying"]}]},"pvp":{"tier":"C","score":55.4,"role":"physical","priority":["atk","hp","spd"],"natures":["Careful","Gentle","Adamant"],"moves":["Ice Punch","Wood Hammer","Icy Wind","Ice Shard"],"note":"Duelo de referência: 53,7/100 (perfil físico). Gen 4: UUBL; set \"All-out Attacker\" com 3/4 golpes por nível (faltam Earthquake / Focus Punch).","smogon":{"tier":"UUBL","covered":3,"slots":4}},"boss":{"tier":"C","score":42.8,"role":"physical","priority":["atk"],"natures":["Adamant","Lonely","Naughty"],"moves":["Razor Leaf","Wood Hammer","Ice Punch","Ice Shard"],"note":"Dano estimado por segundo contra um alvo só (boss): 107,7."},"general":{"tier":"B","score":56.1}},
      "461": {"id":461,"name":"Weavile","stats":{"hp":70,"atk":120,"def":65,"spa":45,"spd":85,"spe":125},"pve":{"tier":"B","score":68.5,"role":"physical","priority":["atk","spe"],"natures":["Brave","Lonely","Naughty"],"moves":["Faint Attack","Assurance","Ice Shard","Night Slash"],"note":"XP e ₽ por hora em hunts viáveis de Kanto a Sinnoh, em faixas de 25 níveis.","targets":[{"types":["ghost"]},{"types":["normal"]},{"types":["normal","flying"]}]},"pvp":{"tier":"B","score":64.7,"role":"physical","priority":["atk","hp","spd","def"],"natures":["Careful","Impish","Relaxed"],"moves":["Metal Claw","Assurance","Screech","Night Slash"],"note":"Duelo de referência: 66,7/100 (perfil físico). Gen 4: (OU); set \"Standard\" com 2/4 golpes por nível (faltam Pursuit, Low Kick).","smogon":{"tier":"(OU)","covered":2,"slots":4}},"boss":{"tier":"A","score":68.3,"role":"physical","priority":["atk","spe"],"natures":["Adamant","Lonely","Naughty"],"moves":["Metal Claw","Assurance","Ice Shard","Night Slash"],"note":"Dano estimado por segundo contra um alvo só (boss): 172,1."},"general":{"tier":"A","score":67.2}},
      "462": {"id":462,"name":"Magnezone","stats":{"hp":70,"atk":70,"def":115,"spa":130,"spd":90,"spe":60},"pve":{"tier":"S","score":89.8,"role":"special","priority":["spa","spe"],"natures":["Mild","Rash","Modest"],"moves":["Discharge","Spark","Mirror Shot","Tri Attack"],"fillers":["Mirror Shot","Tri Attack"],"note":"XP e ₽ por hora em hunts viáveis de Kanto a Sinnoh, em faixas de 25 níveis.","alts":[{"name":"Magnet Bomb","reason":"área"},{"name":"Gyro Ball","reason":"área"},{"name":"Swift","reason":"cobertura"},{"name":"Barrier","reason":"reforço"}],"targets":[{"types":["water","flying"]},{"types":["normal","flying"]},{"types":["bug","flying"]}]},"pvp":{"tier":"A","score":72.4,"role":"special","priority":["spa","hp","spd","def"],"natures":["Modest","Mild","Rash"],"moves":["Mirror Shot","Discharge","Spark","Zap Cannon"],"note":"Duelo de referência: 79,6/100 (perfil especial). Gen 4: OU; set \"Magnet Rise\" com 1/4 golpes por nível (faltam Magnet Rise, Thunderbolt, Hidden Power Fire / Hidden Power Grass).","smogon":{"tier":"OU","covered":1,"slots":4}},"boss":{"tier":"C","score":42.4,"role":"special","priority":["spa","spe"],"natures":["Mild","Modest","Rash"],"moves":["ThunderShock","Mirror Shot","Discharge","Zap Cannon"],"note":"Dano estimado por segundo contra um alvo só (boss): 106,8."},"general":{"tier":"A","score":68.2}},
      "463": {"id":463,"name":"Lickilicky","stats":{"hp":110,"atk":85,"def":95,"spa":80,"spd":95,"spe":50},"pve":{"tier":"C","score":54.2,"role":"special","priority":["spa","spe","atk"],"natures":["Mild","Rash","Modest"],"moves":["Surf","Stomp","Defense Curl","Supersonic"],"fillers":["Defense Curl","Supersonic"],"note":"XP e ₽ por hora em hunts viáveis de Kanto a Sinnoh, em faixas de 25 níveis.","alts":[{"name":"Wring Out","reason":"dano"},{"name":"Slam","reason":"dano"}],"targets":[{"types":["fire"]},{"types":["normal","flying"]},{"types":["ground","psychic"]}]},"pvp":{"tier":"B","score":61.2,"role":"physical","priority":["atk","hp","spd","def"],"natures":["Careful","Impish","Adamant"],"moves":["Strength","Stomp","Power Whip","Screech"],"note":"Duelo de referência: 67,6/100 (perfil físico). Gen 4: NU; set \"Support\" com 2/4 golpes por nível (faltam Return, Wish / Heal Bell).","smogon":{"tier":"NU","covered":2,"slots":4}},"boss":{"tier":"C","score":35.8,"role":"mixed","priority":["atk","spa","spe"],"natures":["Lonely","Naughty","Mild"],"moves":["Strength","Stomp","Wring Out","Power Whip"],"fillers":["Power Whip"],"note":"Dano estimado por segundo contra um alvo só (boss): 90,3.","alts":[{"name":"Gyro Ball","reason":"cobertura"},{"name":"Defense Curl","reason":"reforço"},{"name":"Surf","reason":"cobertura"},{"name":"Supersonic","reason":"utilidade"}]},"general":{"tier":"C","score":50.4}},
      "464": {"id":464,"name":"Rhyperior","stats":{"hp":115,"atk":140,"def":130,"spa":55,"spd":55,"spe":40},"pve":{"tier":"S","score":89.5,"role":"physical","priority":["atk","spa"],"natures":["Adamant","Lonely","Naughty"],"moves":["Earthquake","Stomp","Megahorn","Mud-Slap"],"fillers":["Megahorn","Mud-Slap"],"note":"XP e ₽ por hora em hunts viáveis de Kanto a Sinnoh, em faixas de 25 níveis.","alts":[{"name":"Hammer Arm","reason":"área"},{"name":"Surf","reason":"área"},{"name":"Rock Smash","reason":"cobertura"},{"name":"Horn Attack","reason":"dano"}],"targets":[{"types":["fire"]},{"types":["electric","steel"]},{"types":["poison","fighting"]}]},"pvp":{"tier":"S","score":76.7,"role":"physical","priority":["atk","hp","spd","def"],"natures":["Careful","Sassy","Impish"],"moves":["Rock Wrecker","Poison Jab","Tail Whip","Earthquake"],"note":"Duelo de referência: 77,7/100 (perfil físico). Gen 4: UU; set \"Choice Band\" com 4/4 golpes por nível.","smogon":{"tier":"UU","covered":4,"slots":4}},"boss":{"tier":"B","score":54.1,"role":"physical","priority":["atk"],"natures":["Adamant","Lonely","Naughty"],"moves":["Take Down","Rock Blast","Earthquake","Stone Edge"],"note":"Dano estimado por segundo contra um alvo só (boss): 136,3."},"general":{"tier":"S","score":73.4}},
      "465": {"id":465,"name":"Tangrowth","stats":{"hp":100,"atk":100,"def":125,"spa":110,"spd":50,"spe":50},"pve":{"tier":"C","score":53.3,"role":"mixed","priority":["spa","atk"],"natures":["Gentle","Lax","Lonely"],"moves":["Energy Ball","Vine Whip","Confusion","Mega Drain"],"note":"XP e ₽ por hora em hunts viáveis de Kanto a Sinnoh, em faixas de 25 níveis.","targets":[{"types":["rock","ground"]},{"types":["fighting"]},{"types":["water","ground"]}]},"pvp":{"tier":"C","score":56.1,"role":"special","priority":["spa","hp","def","spe"],"natures":["Relaxed","Bold","Lax"],"moves":["Energy Ball","Stun Spore","Growth","Wring Out"],"note":"Duelo de referência: 58,1/100 (perfil especial). Gen 4: UU; set \"Physical Tank\" com 3/4 golpes por nível (faltam Synthesis).","smogon":{"tier":"UU","covered":3,"slots":4}},"boss":{"tier":"A","score":55.5,"role":"mixed","priority":["spa","atk"],"natures":["Mild","Rash","Lonely"],"moves":["Energy Ball","Power Whip","Growth","Wring Out"],"note":"Dano estimado por segundo contra um alvo só (boss): 139,9, com golpe de reforço mantido ativo."},"general":{"tier":"B","score":55}},
      "466": {"id":466,"name":"Electivire","stats":{"hp":75,"atk":123,"def":67,"spa":95,"spd":85,"spe":95},"pve":{"tier":"S","score":84.8,"role":"special","priority":["spa"],"natures":["Mild","Modest","Rash"],"moves":["Discharge","Giga Impact","Fire Punch","Shock Wave"],"fillers":["Fire Punch","Shock Wave"],"note":"XP e ₽ por hora em hunts viáveis de Kanto a Sinnoh, em faixas de 25 níveis.","alts":[{"name":"Low Kick","reason":"cobertura"},{"name":"Karate Chop","reason":"cobertura"},{"name":"Light Screen","reason":"utilidade"},{"name":"ThunderShock","reason":"dano"}],"targets":[{"types":["water","flying"]},{"types":["water"]},{"types":["normal"]}]},"pvp":{"tier":"A","score":67,"role":"mixed","priority":["spa","atk","hp"],"natures":["Brave","Lonely","Naughty"],"moves":["Karate Chop","Thunderbolt","ThunderPunch","Thunder"],"note":"Duelo de referência: 73,9/100 (perfil misto). Gen 4: (OU); set \"Mixed Attacker\" com 1/4 golpes por nível (faltam Ice Punch / Hidden Power Ice / Hidden Power Grass, Cross Chop / Earthquake, Flamethrower).","smogon":{"tier":"(OU)","covered":1,"slots":4}},"boss":{"tier":"A","score":55.4,"role":"mixed","priority":["spa","atk"],"natures":["Mild","Rash","Quiet"],"moves":["Thunderbolt","ThunderPunch","Discharge","Thunder"],"note":"Dano estimado por segundo contra um alvo só (boss): 139,5."},"general":{"tier":"A","score":69.1}},
      "467": {"id":467,"name":"Magmortar","stats":{"hp":75,"atk":95,"def":67,"spa":125,"spd":95,"spe":83},"pve":{"tier":"S","score":87,"role":"special","priority":["spa"],"natures":["Mild","Modest","Rash"],"moves":["Flamethrower","Lava Plume","Ember","Fire Blast"],"fillers":["Ember"],"note":"XP e ₽ por hora em hunts viáveis de Kanto a Sinnoh, em faixas de 25 níveis.","alts":[{"name":"Fire Spin","reason":"área"},{"name":"Smog","reason":"área"},{"name":"ThunderPunch","reason":"cobertura"},{"name":"Faint Attack","reason":"cobertura"}],"targets":[{"types":["bug","flying"]},{"types":["grass","ice"]},{"types":["poison","bug"]}]},"pvp":{"tier":"A","score":73.3,"role":"special","priority":["spa","hp","def","spd"],"natures":["Bold","Relaxed","Calm"],"moves":["Flamethrower","Karate Chop","Sunny Day","Lava Plume"],"note":"Duelo de referência: 81,8/100 (perfil especial). Gen 4: NU; set \"Choice Scarf\" com 2/4 golpes por nível (faltam Thunderbolt, Hidden Power Grass).","smogon":{"tier":"NU","covered":2,"slots":4}},"boss":{"tier":"A","score":57.5,"role":"special","priority":["spa"],"natures":["Mild","Modest","Rash"],"moves":["Flamethrower","Ember","Lava Plume","Sunny Day"],"note":"Dano estimado por segundo contra um alvo só (boss): 144,8, com golpe de reforço mantido ativo."},"general":{"tier":"S","score":72.6}},
      "468": {"id":468,"name":"Togekiss","stats":{"hp":85,"atk":50,"def":95,"spa":120,"spd":115,"spe":80},"pve":{"tier":"B","score":60.7,"role":"special","priority":["spa","spe"],"natures":["Mild","Modest","Rash"],"moves":["Fairy Wind","Air Slash","Fly","AncientPower"],"note":"XP e ₽ por hora em hunts viáveis de Kanto a Sinnoh, em faixas de 25 níveis.","targets":[{"types":["fighting"]},{"types":["bug","flying"]},{"types":["bug"]}]},"pvp":{"tier":"S","score":76.6,"role":"special","priority":["spa","hp","spd","def"],"natures":["Sassy","Calm","Relaxed"],"moves":["Charm","Aura Sphere","Air Slash","Wish"],"note":"Duelo de referência: 75,8/100 (perfil especial). Gen 4: (OU); set \"Redirection Support\" com 4/4 golpes por nível.","smogon":{"tier":"(OU)","covered":4,"slots":4}},"boss":{"tier":"C","score":38.3,"role":"special","priority":["spa","spe"],"natures":["Mild","Modest","Rash"],"moves":["Fairy Wind","Aura Sphere","Sky Attack","AncientPower"],"note":"Dano estimado por segundo contra um alvo só (boss): 96,6."},"general":{"tier":"B","score":58.5}},
      "469": {"id":469,"name":"Yanmega","stats":{"hp":86,"atk":76,"def":86,"spa":116,"spd":56,"spe":95},"pve":{"tier":"B","score":64.2,"role":"mixed","priority":["spa","atk","spe"],"natures":["Mild","Rash","Quiet"],"moves":["Bug Buzz","Wing Attack","Air Slash","Bug Bite"],"note":"XP e ₽ por hora em hunts viáveis de Kanto a Sinnoh, em faixas de 25 níveis.","targets":[{"types":["fighting"]},{"types":["psychic"]},{"types":["bug"]}]},"pvp":{"tier":"B","score":57,"role":"special","priority":["spa"],"natures":["Rash","Quiet","Mild"],"moves":["Wing Attack","Bug Buzz","Air Slash","Supersonic"],"note":"Duelo de referência: 56/100 (perfil especial). Gen 4: UU (sem Speed Boost nem Tinted Lens no jogo); set \"Choice Specs\" com 3/4 golpes por nível (faltam Hidden Power Ground).","smogon":{"tier":"UU","covered":3,"slots":4}},"boss":{"tier":"C","score":44.3,"role":"mixed","priority":["spa","atk","spe"],"natures":["Mild","Rash","Lonely"],"moves":["Bug Bite","Wing Attack","Bug Buzz","Air Slash"],"note":"Dano estimado por segundo contra um alvo só (boss): 111,7."},"general":{"tier":"B","score":55.2}},
      "470": {"id":470,"name":"Leafeon","stats":{"hp":65,"atk":110,"def":130,"spa":60,"spd":65,"spe":95},"pve":{"tier":"B","score":64.1,"role":"physical","priority":["atk","spe","spa"],"natures":["Hasty","Naive","Lonely"],"moves":["Razor Leaf","Leaf Blade","Giga Drain","Last Resort"],"note":"XP e ₽ por hora em hunts viáveis de Kanto a Sinnoh, em faixas de 25 níveis.","targets":[{"types":["rock","ground"]},{"types":["water"]},{"types":["normal"]}]},"pvp":{"tier":"S","score":82.3,"role":"physical","priority":["atk","hp","spd","def"],"natures":["Careful","Sassy","Impish"],"moves":["Leaf Blade","Swords Dance","GrassWhistle","Last Resort"],"note":"Duelo de referência: 87,4/100 (perfil físico). Gen 4: UU; set \"Baton Pass\" com 4/4 golpes por nível.","smogon":{"tier":"UU","covered":4,"slots":4}},"boss":{"tier":"S","score":95.8,"role":"physical","priority":["atk","spe"],"natures":["Adamant","Lonely","Naughty"],"moves":["Leaf Blade","Take Down","Razor Leaf","Swords Dance"],"note":"Dano estimado por segundo contra um alvo só (boss): 241,4, com golpe de reforço mantido ativo."},"general":{"tier":"S","score":80.7}},
      "471": {"id":471,"name":"Glaceon","stats":{"hp":65,"atk":60,"def":110,"spa":130,"spd":95,"spe":65},"pve":{"tier":"A","score":77.7,"role":"special","priority":["spa"],"natures":["Mild","Modest","Rash"],"moves":["Icy Wind","Blizzard","Ice Fang","Trump Card"],"note":"XP e ₽ por hora em hunts viáveis de Kanto a Sinnoh, em faixas de 25 níveis.","targets":[{"types":["ground","flying"]},{"types":["grass"]},{"types":["fighting"]}]},"pvp":{"tier":"C","score":55.8,"role":"mixed","priority":["spa","atk","hp","def"],"natures":["Relaxed","Sassy","Quiet"],"moves":["Icy Wind","Bite","Blizzard","Ice Shard"],"note":"Duelo de referência: 61,7/100 (perfil misto). Gen 4: PU; set \"Choice\" com 2/4 golpes por nível (faltam Hidden Power Ground / Hidden Power Grass, Ice Beam / Shadow Ball).","smogon":{"tier":"PU","covered":2,"slots":4}},"boss":{"tier":"C","score":41.7,"role":"special","priority":["spa"],"natures":["Mild","Modest","Rash"],"moves":["Trump Card","Icy Wind","Blizzard","Ice Shard"],"note":"Dano estimado por segundo contra um alvo só (boss): 105,1."},"general":{"tier":"B","score":58.4}},
      "472": {"id":472,"name":"Gliscor","stats":{"hp":75,"atk":95,"def":125,"spa":45,"spd":75,"spe":95},"pve":{"tier":"C","score":48.1,"role":"physical","priority":["atk"],"natures":["Adamant","Lonely","Naughty"],"moves":["X-Scissor","Poison Jab","Night Slash","Metal Claw"],"note":"XP e ₽ por hora em hunts viáveis de Kanto a Sinnoh, em faixas de 25 níveis.","targets":[{"types":["psychic","fairy"]},{"types":["ground","psychic"]},{"types":["psychic"]}]},"pvp":{"tier":"A","score":69,"role":"physical","priority":["atk","hp","def","spd"],"natures":["Impish","Relaxed","Careful"],"moves":["Swords Dance","Faint Attack","Poison Jab","Screech"],"note":"Duelo de referência: 69,1/100 (perfil físico). Gen 4: OU; set \"Swords Dance\" com 3/4 golpes por nível (faltam Earthquake).","smogon":{"tier":"OU","covered":3,"slots":4}},"boss":{"tier":"A","score":64.2,"role":"physical","priority":["atk","spe"],"natures":["Adamant","Lonely","Naughty"],"moves":["Metal Claw","Swords Dance","Poison Jab","Slash"],"note":"Dano estimado por segundo contra um alvo só (boss): 161,6, com golpe de reforço mantido ativo."},"general":{"tier":"B","score":60.4}},
      "473": {"id":473,"name":"Mamoswine","stats":{"hp":110,"atk":130,"def":80,"spa":70,"spd":60,"spe":80},"pve":{"tier":"S","score":88.8,"role":"mixed","priority":["spa","atk","spe"],"natures":["Mild","Rash","Hasty"],"moves":["Earthquake","Powder Snow","Icy Wind","Blizzard"],"note":"XP e ₽ por hora em hunts viáveis de Kanto a Sinnoh, em faixas de 25 níveis.","targets":[{"types":["ground","flying"]},{"types":["electric","steel"]},{"types":["poison","fighting"]}]},"pvp":{"tier":"A","score":74.4,"role":"physical","priority":["atk"],"natures":["Adamant","Brave","Naughty"],"moves":["Amnesia","Ice Fang","Earthquake","Ice Shard"],"note":"Duelo de referência: 74/100 (perfil físico). Gen 4: (OU); set \"Mixed\" com 4/4 golpes por nível.","smogon":{"tier":"(OU)","covered":4,"slots":4}},"boss":{"tier":"A","score":56.8,"role":"physical","priority":["atk"],"natures":["Adamant","Lonely","Naughty"],"moves":["Horn Attack","Take Down","Earthquake","Ice Shard"],"note":"Dano estimado por segundo contra um alvo só (boss): 143,1."},"general":{"tier":"S","score":73.3}},
      "474": {"id":474,"name":"Porygon-Z","stats":{"hp":85,"atk":80,"def":70,"spa":135,"spd":75,"spe":90},"pve":{"tier":"A","score":71.2,"role":"special","priority":["spa"],"natures":["Mild","Modest","Rash"],"moves":["Tri Attack","Psybeam","Discharge","Zap Cannon"],"note":"XP e ₽ por hora em hunts viáveis de Kanto a Sinnoh, em faixas de 25 níveis.","targets":[{"types":["water"]},{"types":["poison","fighting"]},{"types":["bug","flying"]}]},"pvp":{"tier":"A","score":74.7,"role":"special","priority":["spa","hp","spd","def"],"natures":["Calm","Sassy","Bold"],"moves":["Discharge","Tri Attack","Signal Beam","Nasty Plot"],"note":"Duelo de referência: 80,8/100 (perfil especial). Gen 4: UU (sem Adaptability no jogo); set \"Offensive Lead\" com 2/4 golpes por nível (faltam Hidden Power Ground, Dark Pulse).","smogon":{"tier":"UU","covered":2,"slots":4}},"boss":{"tier":"S","score":82.3,"role":"special","priority":["spa","spe"],"natures":["Mild","Modest","Rash"],"moves":["Swift","Psybeam","Tri Attack","Nasty Plot"],"note":"Dano estimado por segundo contra um alvo só (boss): 207,4, com golpe de reforço mantido ativo."},"general":{"tier":"S","score":76.1}},
      "475": {"id":475,"name":"Gallade","stats":{"hp":68,"atk":125,"def":65,"spa":65,"spd":115,"spe":80},"pve":{"tier":"B","score":66.1,"role":"mixed","priority":["atk","spa"],"natures":["Lonely","Naughty","Mild"],"moves":["Psycho Cut","Psychic","Slash","Night Slash"],"note":"XP e ₽ por hora em hunts viáveis de Kanto a Sinnoh, em faixas de 25 níveis.","targets":[{"types":["fighting"]},{"types":["poison","fighting"]},{"types":["grass","poison"]}]},"pvp":{"tier":"S","score":87.9,"role":"physical","priority":["atk"],"natures":["Adamant","Brave","Careful"],"moves":["Leer","Hypnosis","Close Combat","Psycho Cut"],"note":"Duelo de referência: 100/100 (perfil físico). Gen 4: UUBL; set \"Attacking Lead\" com 1/4 golpes por nível (faltam Will-O-Wisp, Taunt, Ice Punch / Destiny Bond).","smogon":{"tier":"UUBL","covered":1,"slots":4}},"boss":{"tier":"S","score":86.5,"role":"physical","priority":["atk"],"natures":["Adamant","Lonely","Naughty"],"moves":["Strength","Leaf Blade","Close Combat","Swords Dance"],"note":"Dano estimado por segundo contra um alvo só (boss): 217,8, com golpe de reforço mantido ativo."},"general":{"tier":"S","score":80.2}},
      "476": {"id":476,"name":"Probopass","stats":{"hp":60,"atk":55,"def":145,"spa":75,"spd":150,"spe":40},"pve":{"tier":"B","score":63.4,"role":"mixed","priority":["spa","atk"],"natures":["Lonely","Naughty","Brave"],"moves":["Power Gem","Discharge","Rock Slide","Zap Cannon"],"fillers":["Zap Cannon"],"note":"XP e ₽ por hora em hunts viáveis de Kanto a Sinnoh, em faixas de 25 níveis.","alts":[{"name":"Rest","reason":"cura"},{"name":"Iron Defense","reason":"reforço"},{"name":"Harden","reason":"reforço"},{"name":"Thunder Wave","reason":"utilidade"}],"targets":[{"types":["bug","flying"]},{"types":["water"]},{"types":["water","dark"]}]},"pvp":{"tier":"C","score":53.4,"role":"special","priority":["spa","hp","spd","def"],"natures":["Sassy","Relaxed","Modest"],"moves":["Power Gem","Earth Power","Magnet Bomb","Zap Cannon"],"note":"Duelo de referência: 58,8/100 (perfil especial). Gen 4: ZU; set \"Defensive\" com 3/4 golpes por nível (faltam Stealth Rock).","smogon":{"tier":"ZU","covered":3,"slots":4}},"boss":{"tier":"D","score":26.2,"role":"mixed","priority":["atk","spa"],"natures":["Mild","Rash","Lonely"],"moves":["Stone Edge","Power Gem","Earth Power","Rock Slide"],"note":"Dano estimado por segundo contra um alvo só (boss): 66,1."},"general":{"tier":"C","score":47.7}},
      "477": {"id":477,"name":"Dusknoir","stats":{"hp":45,"atk":100,"def":135,"spa":65,"spd":135,"spe":45},"pve":{"tier":"C","score":47.4,"role":"physical","priority":["atk","spe"],"natures":["Adamant","Lonely","Naughty"],"moves":["Shadow Punch","Payback","Ice Punch","Fire Punch"],"note":"XP e ₽ por hora em hunts viáveis de Kanto a Sinnoh, em faixas de 25 níveis.","targets":[{"types":["fighting"]},{"types":["normal"]},{"types":["grass","poison"]}]},"pvp":{"tier":"B","score":57.9,"role":"physical","priority":["atk","hp","spd"],"natures":["Careful","Impish","Gentle"],"moves":["Payback","Curse","Ice Punch","Leer"],"note":"Duelo de referência: 57,9/100 (perfil físico). Gen 4: (OU); set \"Offensive Spinblocker\" com 3/4 golpes por nível (faltam Earthquake).","smogon":{"tier":"(OU)","covered":3,"slots":4}},"boss":{"tier":"D","score":33.1,"role":"physical","priority":["atk","spe"],"natures":["Adamant","Lonely","Naughty"],"moves":["Shadow Punch","Curse","Payback","Fire Punch"],"fillers":["Fire Punch"],"note":"Dano estimado por segundo contra um alvo só (boss): 83,3, com golpe de reforço mantido ativo.","alts":[{"name":"Ice Punch","reason":"cobertura"},{"name":"ThunderPunch","reason":"cobertura"},{"name":"Confuse Ray","reason":"utilidade"},{"name":"Will-O-Wisp","reason":"utilidade"}]},"general":{"tier":"C","score":46.1}},
      "478": {"id":478,"name":"Froslass","stats":{"hp":70,"atk":80,"def":70,"spa":80,"spd":70,"spe":110},"pve":{"tier":"A","score":73,"role":"special","priority":["spa"],"natures":["Mild","Modest","Quiet"],"moves":["Powder Snow","Icy Wind","Crunch","Blizzard"],"note":"XP e ₽ por hora em hunts viáveis de Kanto a Sinnoh, em faixas de 25 níveis.","targets":[{"types":["ground","flying"]},{"types":["normal"]},{"types":["ground","dragon"]}]},"pvp":{"tier":"C","score":52.8,"role":"mixed","priority":["spa","atk","hp","spe"],"natures":["Brave","Naughty","Lonely"],"moves":["Crunch","Ice Beam","Ice Shard","Blizzard"],"note":"Duelo de referência: 52,9/100 (perfil misto). Gen 4: UUBL; set \"Spikes Lead\" com 2/4 golpes por nível (faltam Spikes, Shadow Ball).","smogon":{"tier":"UUBL","covered":2,"slots":4}},"boss":{"tier":"C","score":39.3,"role":"mixed","priority":["atk","spa"],"natures":["Lonely","Naughty","Brave"],"moves":["Crunch","Headbutt","Ice Beam","Ice Shard"],"note":"Dano estimado por segundo contra um alvo só (boss): 99,1."},"general":{"tier":"B","score":55}},
      "479": {"id":479,"name":"Rotom","stats":{"hp":50,"atk":50,"def":77,"spa":95,"spd":77,"spe":91},"pve":{"tier":"A","score":74.9,"role":"special","priority":["spa","spe"],"natures":["Mild","Modest","Rash"],"moves":["ThunderShock","Discharge","Shock Wave","Double Team"],"fillers":["Shock Wave","Double Team"],"note":"XP e ₽ por hora em hunts viáveis de Kanto a Sinnoh, em faixas de 25 níveis.","alts":[{"name":"Thunder Wave","reason":"utilidade"},{"name":"Confuse Ray","reason":"utilidade"}],"targets":[{"types":["normal","flying"]},{"types":["bug","flying"]},{"types":["water"]}]},"pvp":{"tier":"B","score":57.2,"role":"special","priority":["spa","hp","def"],"natures":["Bold","Lax","Modest"],"moves":["ThunderShock","Thunder Wave","Shock Wave","Mud-Slap"],"note":"Duelo de referência: 60/100 (perfil especial). Gen 4: UU; set \"Double Status\" com 2/4 golpes por nível (faltam Will-O-Wisp, Toxic).","smogon":{"tier":"UU","covered":2,"slots":4}},"boss":{"tier":"C","score":38.9,"role":"special","priority":["spa","spe"],"natures":["Mild","Modest","Rash"],"moves":["ThunderShock","Shock Wave","Discharge","Ominous Wind"],"note":"Dano estimado por segundo contra um alvo só (boss): 98,1."},"general":{"tier":"B","score":57}},
      "480": {"id":480,"name":"Uxie","stats":{"hp":75,"atk":75,"def":130,"spa":75,"spd":130,"spe":95},"pve":{"tier":"D","score":42.9,"role":"special","priority":["spa"],"natures":["Mild","Rash","Modest"],"moves":["Extrasensory","Confusion","Natural Gift","Swift"],"fillers":["Natural Gift"],"note":"XP e ₽ por hora em hunts viáveis de Kanto a Sinnoh, em faixas de 25 níveis.","alts":[{"name":"Rest","reason":"cura"},{"name":"Amnesia","reason":"reforço"},{"name":"Yawn","reason":"utilidade"}],"targets":[{"types":["fighting"]},{"types":["poison","fighting"]},{"types":["grass","poison"]}]},"pvp":{"tier":"B","score":65.6,"role":"special","priority":["spa","hp","def","spd"],"natures":["Relaxed","Sassy","Bold"],"moves":["Extrasensory","Natural Gift","Amnesia","Confusion"],"note":"Duelo de referência: 69,1/100 (perfil especial). Gen 4: UU; set \"Dual Screens\" com 2/4 golpes por nível (faltam Reflect, Light Screen).","smogon":{"tier":"UU","covered":2,"slots":4}},"boss":{"tier":"C","score":35.6,"role":"special","priority":["spa","spe"],"natures":["Mild","Modest","Rash"],"moves":["Extrasensory","Natural Gift","Rest","Confusion"],"fillers":["Rest"],"note":"Dano estimado por segundo contra um alvo só (boss): 89,8.","alts":[{"name":"Amnesia","reason":"reforço"},{"name":"Yawn","reason":"utilidade"},{"name":"Swift","reason":"dano"}]},"general":{"tier":"C","score":48}},
      "481": {"id":481,"name":"Mesprit","stats":{"hp":80,"atk":105,"def":105,"spa":105,"spd":105,"spe":80},"pve":{"tier":"C","score":45.5,"role":"special","priority":["spa"],"natures":["Mild","Modest","Rash"],"moves":["Extrasensory","Confusion","Natural Gift","Swift"],"note":"XP e ₽ por hora em hunts viáveis de Kanto a Sinnoh, em faixas de 25 níveis.","targets":[{"types":["fighting"]},{"types":["poison","fighting"]},{"types":["normal","flying"]}]},"pvp":{"tier":"B","score":60.6,"role":"mixed","priority":["spa","atk","spe","hp"],"natures":["Mild","Hasty","Rash"],"moves":["Extrasensory","Natural Gift","Rest","Charm"],"note":"Duelo de referência: 69/100 (perfil misto). Gen 4: UU; set \"Physically Defensive\" com 0/4 golpes por nível (faltam Stealth Rock, Psychic, U-turn, Grass Knot / Healing Wish).","smogon":{"tier":"UU","covered":0,"slots":4}},"boss":{"tier":"C","score":43.6,"role":"special","priority":["spa","spe"],"natures":["Mild","Modest","Rash"],"moves":["Extrasensory","Natural Gift","Rest","Confusion"],"fillers":["Rest"],"note":"Dano estimado por segundo contra um alvo só (boss): 109,9.","alts":[{"name":"Protect","reason":"utilidade"},{"name":"Swift","reason":"dano"}]},"general":{"tier":"C","score":49.9}},
      "482": {"id":482,"name":"Azelf","stats":{"hp":75,"atk":125,"def":70,"spa":125,"spd":70,"spe":115},"pve":{"tier":"C","score":54.4,"role":"special","priority":["spa"],"natures":["Quiet","Brave","Relaxed"],"moves":["Extrasensory","Confusion","Swift","Last Resort"],"note":"XP e ₽ por hora em hunts viáveis de Kanto a Sinnoh, em faixas de 25 níveis.","targets":[{"types":["fighting"]},{"types":["poison","fighting"]},{"types":["normal","flying"]}]},"pvp":{"tier":"B","score":62.1,"role":"special","priority":["spa","hp","def","spd"],"natures":["Bold","Relaxed","Calm"],"moves":["Extrasensory","Nasty Plot","Swift","Uproar"],"fillers":["Uproar"],"note":"Duelo de referência: 66/100 (perfil especial). Gen 4: OU; set \"Choice Scarf Lead\" com 1/4 golpes por nível (faltam U-turn, Trick, Stealth Rock).","alts":[{"name":"Rest","reason":"cura"},{"name":"Last Resort","reason":"dano"},{"name":"Confusion","reason":"dano"}],"smogon":{"tier":"OU","covered":1,"slots":4}},"boss":{"tier":"S","score":91.7,"role":"special","priority":["spa"],"natures":["Quiet","Brave","Relaxed"],"moves":["Extrasensory","Swift","Confusion","Nasty Plot"],"note":"Dano estimado por segundo contra um alvo só (boss): 231,1, com golpe de reforço mantido ativo."},"general":{"tier":"A","score":69.4}},
      "483": {"id":483,"name":"Dialga","stats":{"hp":100,"atk":120,"def":120,"spa":150,"spd":100,"spe":90},"pve":{"tier":"S","score":83.6,"role":"special","priority":["spa"],"natures":["Mild","Quiet","Rash"],"moves":["Dragon Claw","Aura Sphere","Earth Power","Metal Burst"],"note":"XP e ₽ por hora em hunts viáveis de Kanto a Sinnoh, em faixas de 25 níveis.","targets":[{"types":["normal"]},{"types":["rock"]},{"types":["psychic","fairy"]}]},"pvp":{"tier":"S","score":83.8,"role":"mixed","priority":["spa","atk","hp","def"],"natures":["Relaxed","Sassy","Lax"],"moves":["Scary Face","Flash Cannon","Metal Burst","Earth Power"],"note":"Duelo de referência: 91/100 (perfil misto). Gen 4: Uber; set \"Trick Room Attacker\" com 1/4 golpes por nível (faltam Trick Room, Dragon Pulse / Draco Meteor, Protect).","smogon":{"tier":"Uber","covered":1,"slots":4}},"boss":{"tier":"A","score":68.2,"role":"mixed","priority":["atk","spa","spe"],"natures":["Lonely","Naughty","Hasty"],"moves":["Metal Claw","Dragon Claw","DragonBreath","Metal Burst"],"note":"Dano estimado por segundo contra um alvo só (boss): 171,9."},"general":{"tier":"S","score":78.5}},
      "484": {"id":484,"name":"Palkia","stats":{"hp":90,"atk":120,"def":100,"spa":150,"spd":120,"spe":100},"pve":{"tier":"S","score":81.7,"role":"special","priority":["spa"],"natures":["Mild","Modest","Rash"],"moves":["Water Pulse","Aura Sphere","Earth Power","Spacial Rend"],"note":"XP e ₽ por hora em hunts viáveis de Kanto a Sinnoh, em faixas de 25 níveis.","targets":[{"types":["normal"]},{"types":["fighting"]},{"types":["electric"]}]},"pvp":{"tier":"S","score":82.2,"role":"special","priority":["spa","hp","def","spd"],"natures":["Bold","Relaxed","Calm"],"moves":["Water Pulse","Aura Sphere","Spacial Rend","Hydro Pump"],"note":"Duelo de referência: 85,2/100 (perfil especial). Gen 4: Uber; set \"Choice Scarf\" com 2/4 golpes por nível (faltam Thunder, Fire Blast / Draco Meteor / Outrage).","smogon":{"tier":"Uber","covered":2,"slots":4}},"boss":{"tier":"A","score":69.9,"role":"mixed","priority":["spa","atk","spe"],"natures":["Mild","Rash","Hasty"],"moves":["Dragon Claw","DragonBreath","Water Pulse","Spacial Rend"],"note":"Dano estimado por segundo contra um alvo só (boss): 176,2."},"general":{"tier":"S","score":77.9}},
      "485": {"id":485,"name":"Heatran","stats":{"hp":91,"atk":90,"def":106,"spa":130,"spd":106,"spe":77},"pve":{"tier":"S","score":85.8,"role":"special","priority":["spa"],"natures":["Mild","Modest","Quiet"],"moves":["Heat Wave","Lava Plume","Earth Power","Magma Storm"],"fillers":["Earth Power"],"note":"XP e ₽ por hora em hunts viáveis de Kanto a Sinnoh, em faixas de 25 níveis.","alts":[{"name":"Stone Edge","reason":"área"},{"name":"Iron Head","reason":"cobertura"},{"name":"Fire Spin","reason":"área"},{"name":"Crunch","reason":"cobertura"}],"targets":[{"types":["bug","flying"]},{"types":["grass","ice"]},{"types":["poison","bug"]}]},"pvp":{"tier":"S","score":81.4,"role":"special","priority":["spa","hp","def","spd"],"natures":["Bold","Relaxed","Calm"],"moves":["Metal Sound","Magma Storm","Lava Plume","Earth Power"],"fillers":["Magma Storm"],"note":"Duelo de referência: 86/100 (perfil especial). Gen 4: OU; set \"Bulky Attacker\" com 2/4 golpes por nível (faltam Substitute / Taunt / Hidden Power Ice / Overheat, Protect).","alts":[{"name":"Iron Head","reason":"cobertura"},{"name":"Stone Edge","reason":"cobertura"},{"name":"Fire Spin","reason":"dano"}],"smogon":{"tier":"OU","covered":2,"slots":4}},"boss":{"tier":"B","score":52.9,"role":"mixed","priority":["spa","atk","spe"],"natures":["Mild","Rash","Quiet"],"moves":["Iron Head","Heat Wave","Lava Plume","Magma Storm"],"note":"Dano estimado por segundo contra um alvo só (boss): 133,3."},"general":{"tier":"S","score":73.4}},
      "486": {"id":486,"name":"Regigigas","stats":{"hp":110,"atk":160,"def":110,"spa":80,"spd":110,"spe":100},"pve":{"tier":"S","score":82.7,"role":"physical","priority":["atk"],"natures":["Adamant","Brave","Lonely"],"moves":["Giga Impact","Crush Grip","Fire Punch","Dizzy Punch"],"fillers":["Fire Punch"],"note":"XP e ₽ por hora em hunts viáveis de Kanto a Sinnoh, em faixas de 25 níveis.","alts":[{"name":"Ice Punch","reason":"cobertura"},{"name":"ThunderPunch","reason":"cobertura"},{"name":"Confuse Ray","reason":"utilidade"}],"targets":[{"types":["water","flying"]},{"types":["normal"]},{"types":["poison","fighting"]}]},"pvp":{"tier":"S","score":79.5,"role":"physical","priority":["atk","hp","def","spd"],"natures":["Careful","Impish","Relaxed"],"moves":["Crush Grip","Zen Headbutt","Giga Impact","Fire Punch"],"note":"Duelo de referência: 81,9/100 (perfil físico). Gen 4: Uber (sem Slow Start no jogo); set \"Stall\" com 2/4 golpes por nível (faltam Thunder Wave, Return).","smogon":{"tier":"Uber","covered":2,"slots":4}},"boss":{"tier":"A","score":68.7,"role":"physical","priority":["atk","spe"],"natures":["Adamant","Lonely","Naughty"],"moves":["Crush Grip","Dizzy Punch","Fire Punch","Ice Punch"],"note":"Dano estimado por segundo contra um alvo só (boss): 173,1."},"general":{"tier":"S","score":77}},
      "487": {"id":487,"name":"Giratina","stats":{"hp":150,"atk":100,"def":120,"spa":100,"spd":120,"spe":90},"pve":{"tier":"A","score":74,"role":"mixed","priority":["spa","atk"],"natures":["Mild","Rash","Quiet"],"moves":["Shadow Claw","Shadow Force","Earth Power","Ominous Wind"],"note":"XP e ₽ por hora em hunts viáveis de Kanto a Sinnoh, em faixas de 25 níveis.","targets":[{"types":["ghost"]},{"types":["fighting"]},{"types":["psychic"]}]},"pvp":{"tier":"S","score":80.7,"role":"mixed","priority":["spa","atk","hp","def"],"natures":["Relaxed","Sassy","Brave"],"moves":["Shadow Sneak","Dragon Claw","DragonBreath","Ominous Wind"],"note":"Duelo de referência: 83,4/100 (perfil misto). Gen 4: Uber; set \"Attacking Lead\" com 2/4 golpes por nível (faltam Draco Meteor, Will-O-Wisp / Hidden Power Fire).","smogon":{"tier":"Uber","covered":2,"slots":4}},"boss":{"tier":"B","score":54.3,"role":"physical","priority":["atk","spe"],"natures":["Lonely","Naughty","Adamant"],"moves":["Dragon Claw","Shadow Claw","DragonBreath","Shadow Force"],"note":"Dano estimado por segundo contra um alvo só (boss): 136,7."},"general":{"tier":"A","score":69.7}},
      "488": {"id":488,"name":"Cresselia","stats":{"hp":120,"atk":70,"def":120,"spa":75,"spd":130,"spe":85},"pve":{"tier":"B","score":68.5,"role":"mixed","priority":["spa","atk","spe"],"natures":["Mild","Rash","Hasty"],"moves":["Psychic","Psycho Cut","Aurora Beam","Slash"],"note":"XP e ₽ por hora em hunts viáveis de Kanto a Sinnoh, em faixas de 25 níveis.","targets":[{"types":["fighting"]},{"types":["poison","fighting"]},{"types":["normal","flying"]}]},"pvp":{"tier":"A","score":71.4,"role":"mixed","priority":["spa","atk","hp","def"],"natures":["Quiet","Brave","Naughty"],"moves":["Psychic","Aurora Beam","Moonlight","Psycho Cut"],"note":"Duelo de referência: 76/100 (perfil misto). Gen 4: UUBL; set \"Bulky Support\" com 2/4 golpes por nível (faltam Ice Beam / Hidden Power Fire / Icy Wind, Rest / Swagger / Reflect / Protect).","smogon":{"tier":"UUBL","covered":2,"slots":4}},"boss":{"tier":"D","score":29.9,"role":"mixed","priority":["atk","spa"],"natures":["Brave","Lonely","Naughty"],"moves":["Slash","Psychic","Aurora Beam","Psycho Cut"],"note":"Dano estimado por segundo contra um alvo só (boss): 75,3."},"general":{"tier":"B","score":56.6}},
      "489": {"id":489,"name":"Phione","stats":{"hp":80,"atk":80,"def":80,"spa":80,"spd":80,"spe":80},"pve":{"tier":"C","score":47.3,"role":"special","priority":["spa","spe"],"natures":["Mild","Rash","Modest"],"moves":["Water Pulse","Dive","BubbleBeam","Bubble"],"fillers":["Bubble"],"note":"XP e ₽ por hora em hunts viáveis de Kanto a Sinnoh, em faixas de 25 níveis.","alts":[{"name":"Aqua Ring","reason":"cura"},{"name":"Whirlpool","reason":"área"},{"name":"Acid Armor","reason":"reforço"},{"name":"Rain Dance","reason":"reforço"}],"targets":[{"types":["fire"]},{"types":["fire","ground"]},{"types":["ground","psychic"]}]},"pvp":{"tier":"D","score":41.6,"role":"special","priority":["spa","spd","hp","spe"],"natures":["Modest","Mild","Quiet"],"moves":["BubbleBeam","Water Pulse","Acid Armor","Aqua Ring"],"note":"Duelo de referência: 46,7/100 (perfil especial). Gen 4: ZU; set \"Rain Dance Support\" com 1/4 golpes por nível (faltam Waterfall, U-turn, Rest).","smogon":{"tier":"ZU","covered":1,"slots":4}},"boss":{"tier":"C","score":36,"role":"special","priority":["spa","spe"],"natures":["Mild","Rash","Modest"],"moves":["BubbleBeam","Water Pulse","Rain Dance","Dive"],"note":"Dano estimado por segundo contra um alvo só (boss): 90,6, com golpe de reforço mantido ativo."},"general":{"tier":"D","score":41.6}},
      "490": {"id":490,"name":"Manaphy","stats":{"hp":100,"atk":100,"def":100,"spa":100,"spd":100,"spe":100},"pve":{"tier":"B","score":61.8,"role":"special","priority":["spa"],"natures":["Mild","Modest","Rash"],"moves":["Water Pulse","BubbleBeam","Dive","Aqua Ring"],"fillers":["Aqua Ring"],"note":"XP e ₽ por hora em hunts viáveis de Kanto a Sinnoh, em faixas de 25 níveis.","alts":[{"name":"Bubble","reason":"área"},{"name":"Tail Glow","reason":"reforço"},{"name":"Acid Armor","reason":"reforço"},{"name":"Supersonic","reason":"utilidade"}],"targets":[{"types":["fighting"]},{"types":["fire"]},{"types":["normal","flying"]}]},"pvp":{"tier":"S","score":78,"role":"special","priority":["spa","hp","def","spd"],"natures":["Bold","Relaxed","Calm"],"moves":["BubbleBeam","Water Pulse","Tail Glow","Aqua Ring"],"note":"Duelo de referência: 84,9/100 (perfil especial). Gen 4: Uber; set \"Tail Glow Sweeper\" com 1/4 golpes por nível (faltam Rest, Surf, Ice Beam / Grass Knot).","smogon":{"tier":"Uber","covered":1,"slots":4}},"boss":{"tier":"A","score":68.8,"role":"special","priority":["spa"],"natures":["Mild","Modest","Quiet"],"moves":["BubbleBeam","Water Pulse","Rain Dance","Tail Glow"],"note":"Dano estimado por segundo contra um alvo só (boss): 173,3, com golpe de reforço mantido ativo."},"general":{"tier":"A","score":69.5}},
      "491": {"id":491,"name":"Darkrai","stats":{"hp":70,"atk":90,"def":90,"spa":135,"spd":90,"spe":125},"pve":{"tier":"C","score":54.2,"role":"mixed","priority":["spa","atk"],"natures":["Brave","Relaxed","Sassy"],"moves":["Dark Pulse","Faint Attack","Ominous Wind","Double Team"],"fillers":["Double Team"],"note":"XP e ₽ por hora em hunts viáveis de Kanto a Sinnoh, em faixas de 25 níveis.","alts":[{"name":"Nasty Plot","reason":"reforço"},{"name":"Hypnosis","reason":"utilidade"},{"name":"Dark Void","reason":"utilidade"}],"targets":[{"types":["ghost"]},{"types":["ice","ghost"]},{"types":["psychic"]}]},"pvp":{"tier":"S","score":77.1,"role":"mixed","priority":["spa","atk","hp","def"],"natures":["Lax","Gentle","Naive"],"moves":["Hypnosis","Faint Attack","Dark Pulse","Double Team"],"note":"Duelo de referência: 75,1/100 (perfil misto). Gen 4: Uber; set \"Nasty Plot\" com 3/4 golpes por nível (faltam Focus Blast / Substitute).","smogon":{"tier":"Uber","covered":3,"slots":4}},"boss":{"tier":"A","score":64.8,"role":"mixed","priority":["spa","atk"],"natures":["Quiet","Brave","Relaxed"],"moves":["Faint Attack","Dark Pulse","Nasty Plot","Ominous Wind"],"note":"Dano estimado por segundo contra um alvo só (boss): 163,2, com golpe de reforço mantido ativo."},"general":{"tier":"A","score":65.4}},
      "492": {"id":492,"name":"Shaymin","stats":{"hp":100,"atk":100,"def":100,"spa":100,"spd":100,"spe":100},"pve":{"tier":"S","score":85.8,"role":"special","priority":["spa"],"natures":["Mild","Modest","Rash"],"moves":["Energy Ball","Seed Flare","Magical Leaf","Natural Gift"],"note":"XP e ₽ por hora em hunts viáveis de Kanto a Sinnoh, em faixas de 25 níveis.","targets":[{"types":["rock","ground"]},{"types":["water"]},{"types":["fighting"]}]},"pvp":{"tier":"B","score":65.4,"role":"special","priority":["spa","hp","spd","def"],"natures":["Calm","Sassy","Timid"],"moves":["Energy Ball","Magical Leaf","Growth","Seed Flare"],"note":"Duelo de referência: 71,1/100 (perfil especial). Gen 4: (OU); set \"Rest + Sleep Talk\" com 1/4 golpes por nível (faltam Hidden Power Ice / Hidden Power Fire, Rest, Sleep Talk).","smogon":{"tier":"(OU)","covered":1,"slots":4}},"boss":{"tier":"B","score":53.2,"role":"special","priority":["spa"],"natures":["Mild","Rash","Modest"],"moves":["Energy Ball","Magical Leaf","Natural Gift","Growth"],"note":"Dano estimado por segundo contra um alvo só (boss): 133,9, com golpe de reforço mantido ativo."},"general":{"tier":"A","score":68.1}},
      "493": {"id":493,"name":"Arceus","stats":{"hp":120,"atk":120,"def":120,"spa":120,"spd":120,"spe":120},"pve":{"tier":"A","score":75.7,"role":"special","priority":["spa"],"natures":["Mild","Rash","Modest"],"moves":["Judgment","Hyper Voice","Earth Power","ExtremeSpeed"],"note":"XP e ₽ por hora em hunts viáveis de Kanto a Sinnoh, em faixas de 25 níveis.","targets":[{"types":["normal"]},{"types":["fighting"]},{"types":["electric"]}]},"pvp":{"tier":"S","score":82.3,"role":"physical","priority":["atk","hp","def","spd"],"natures":["Impish","Lax","Careful"],"moves":["Recover","Seismic Toss","Punishment","Cosmic Power"],"note":"Duelo de referência: 86,9/100 (perfil físico). Gen 4: AG.","smogon":{"tier":"AG"}},"boss":{"tier":"B","score":54.9,"role":"mixed","priority":["spa","atk"],"natures":["Brave","Lonely","Naughty"],"moves":["Natural Gift","Judgment","Hyper Voice","Earth Power"],"note":"Dano estimado por segundo contra um alvo só (boss): 138,2."},"general":{"tier":"A","score":71}},
      "3-mega": {"id":"3-mega","name":"Mega Venusaur","stats":{"hp":80,"atk":100,"def":123,"spa":122,"spd":120,"spe":80},"pve":{"tier":"A","score":72.4,"role":"mixed","priority":["spa","atk"],"natures":["Brave","Lonely","Naughty"],"moves":["Petal Dance","Razor Leaf","SolarBeam","Sludge Bomb"],"fillers":["Razor Leaf","SolarBeam","Sludge Bomb"],"note":"XP e ₽ por hora em hunts viáveis de Kanto a Sinnoh, em faixas de 25 níveis.","alts":[{"name":"Leaf Storm","reason":"área"},{"name":"Seed Bomb","reason":"área"},{"name":"Double-Edge","reason":"cobertura"},{"name":"Synthesis","reason":"cura"}],"targets":[{"types":["rock","ground"]},{"types":["fighting"]},{"types":["ground"]}]},"pvp":{"tier":"S","score":90.7,"role":"special","priority":["spa","def"],"natures":["Lax","Bold","Calm"],"moves":["Petal Dance","Sleep Powder","Synthesis","Mud-Slap"],"note":"Duelo de referência: 90,7/100 (perfil especial)."},"boss":{"tier":"S","score":79.4,"role":"special","priority":["spa"],"natures":["Mild","Modest","Rash"],"moves":["Petal Dance","Energy Ball","Growth","SolarBeam"],"note":"Dano estimado por segundo contra um alvo só (boss): 199,9, com golpe de reforço mantido ativo."},"isMega":true,"general":{"tier":"S","score":80.8}},
      "6-mega-x": {"id":"6-mega-x","name":"Mega Charizard X","stats":{"hp":78,"atk":130,"def":111,"spa":130,"spd":85,"spe":100},"pve":{"tier":"A","score":79.1,"role":"special","priority":["spa","spe"],"natures":["Mild","Rash","Modest"],"moves":["Flamethrower","Heat Wave","Air Slash","Ember"],"note":"XP e ₽ por hora em hunts viáveis de Kanto a Sinnoh, em faixas de 25 níveis.","targets":[{"types":["bug","flying"]},{"types":["grass","ice"]},{"types":["poison","bug"]}]},"pvp":{"tier":"S","score":82,"role":"special","priority":["spa","hp","spd","def"],"natures":["Calm","Bold","Gentle"],"moves":["Fire Fang","Flamethrower","Shadow Claw","Heat Wave"],"fillers":["Fire Fang"],"note":"Duelo de referência: 82/100 (perfil especial).","alts":[{"name":"Air Slash","reason":"cobertura"},{"name":"Slash","reason":"cobertura"},{"name":"Ember","reason":"dano"},{"name":"Fire Spin","reason":"dano"}]},"boss":{"tier":"S","score":78.6,"role":"mixed","priority":["atk","spa","spe"],"natures":["Lonely","Naughty","Hasty"],"moves":["Flare Blitz","Slash","Flamethrower","Heat Wave"],"note":"Dano estimado por segundo contra um alvo só (boss): 198,1."},"isMega":true,"general":{"tier":"S","score":79.9}},
      "6-mega-y": {"id":"6-mega-y","name":"Mega Charizard Y","stats":{"hp":78,"atk":104,"def":78,"spa":159,"spd":115,"spe":100},"pve":{"tier":"S","score":83.5,"role":"special","priority":["spa"],"natures":["Mild","Quiet","Rash"],"moves":["Flamethrower","Heat Wave","Ember","Air Slash"],"note":"XP e ₽ por hora em hunts viáveis de Kanto a Sinnoh, em faixas de 25 níveis.","targets":[{"types":["bug","flying"]},{"types":["grass","ice"]},{"types":["fighting"]}]},"pvp":{"tier":"S","score":81.8,"role":"special","priority":["spa","hp","def","spd"],"natures":["Bold","Calm","Modest"],"moves":["Ember","Flamethrower","Air Slash","Heat Wave"],"fillers":["Air Slash"],"note":"Duelo de referência: 81,8/100 (perfil especial).","alts":[{"name":"Wing Attack","reason":"cobertura"},{"name":"Shadow Claw","reason":"cobertura"},{"name":"Fire Fang","reason":"dano"},{"name":"Fire Spin","reason":"dano"}]},"boss":{"tier":"S","score":80.5,"role":"mixed","priority":["spa","atk","spe"],"natures":["Mild","Rash","Hasty"],"moves":["Ember","Flamethrower","Flare Blitz","Heat Wave"],"note":"Dano estimado por segundo contra um alvo só (boss): 202,7."},"isMega":true,"general":{"tier":"S","score":81.9}},
      "9-mega": {"id":"9-mega","name":"Mega Blastoise","stats":{"hp":79,"atk":103,"def":120,"spa":135,"spd":115,"spe":78},"pve":{"tier":"A","score":73.6,"role":"special","priority":["spa"],"natures":["Mild","Modest","Rash"],"moves":["Surf","Water Gun","Waterfall","Aqua Tail"],"note":"XP e ₽ por hora em hunts viáveis de Kanto a Sinnoh, em faixas de 25 níveis.","targets":[{"types":["fire"]},{"types":["fighting"]},{"types":["rock"]}]},"pvp":{"tier":"S","score":83.9,"role":"mixed","priority":["spa","atk","hp","def"],"natures":["Sassy","Relaxed","Brave"],"moves":["Surf","Bite","Aqua Tail","Rain Dance"],"note":"Duelo de referência: 83,9/100 (perfil misto)."},"boss":{"tier":"A","score":60.4,"role":"mixed","priority":["spa","atk"],"natures":["Mild","Rash","Quiet"],"moves":["Surf","Water Gun","Waterfall","Rain Dance"],"note":"Dano estimado por segundo contra um alvo só (boss): 152,2, com golpe de reforço mantido ativo."},"isMega":true,"general":{"tier":"S","score":72.6}},
      "15-mega": {"id":"15-mega","name":"Mega Beedrill","stats":{"hp":65,"atk":150,"def":40,"spa":15,"spd":80,"spe":145},"pve":{"tier":"B","score":65.2,"role":"physical","priority":["atk"],"natures":["Adamant","Lonely","Naughty"],"moves":["Bug Bite","Twineedle","Poison Jab","Assurance"],"note":"XP e ₽ por hora em hunts viáveis de Kanto a Sinnoh, em faixas de 25 níveis.","targets":[{"types":["grass","poison"]},{"types":["grass","ice"]},{"types":["normal"]}]},"pvp":{"tier":"A","score":66.8,"role":"physical","priority":["atk","hp","spd","def"],"natures":["Careful","Impish","Adamant"],"moves":["Bug Bite","Poison Jab","Agility","Pin Missile"],"note":"Duelo de referência: 66,8/100 (perfil físico)."},"boss":{"tier":"S","score":74.4,"role":"physical","priority":["atk"],"natures":["Adamant","Lonely","Naughty"],"moves":["Bug Bite","Poison Jab","Twineedle","Assurance"],"note":"Dano estimado por segundo contra um alvo só (boss): 187,4."},"isMega":true,"general":{"tier":"A","score":68.8}},
      "18-mega": {"id":"18-mega","name":"Mega Pidgeot","stats":{"hp":83,"atk":80,"def":80,"spa":135,"spd":80,"spe":121},"pve":{"tier":"A","score":70,"role":"special","priority":["spa","atk"],"natures":["Mild","Rash","Modest"],"moves":["Gust","Air Slash","Wing Attack","Fly"],"note":"XP e ₽ por hora em hunts viáveis de Kanto a Sinnoh, em faixas de 25 níveis.","targets":[{"types":["fighting"]},{"types":["poison","fighting"]},{"types":["bug","flying"]}]},"pvp":{"tier":"A","score":72.7,"role":"special","priority":["spa","spd","spe"],"natures":["Sassy","Calm","Lax"],"moves":["Gust","Roost","Air Slash","FeatherDance"],"note":"Duelo de referência: 72,7/100 (perfil especial)."},"boss":{"tier":"B","score":50.9,"role":"special","priority":["spa","spe"],"natures":["Mild","Rash","Quiet"],"moves":["Gust","Swift","Wing Attack","Air Slash"],"note":"Dano estimado por segundo contra um alvo só (boss): 128,1."},"isMega":true,"general":{"tier":"A","score":64.5}},
      "65-mega": {"id":"65-mega","name":"Mega Alakazam","stats":{"hp":55,"atk":50,"def":65,"spa":175,"spd":105,"spe":150},"pve":{"tier":"S","score":83.3,"role":"special","priority":["spa"],"natures":["Mild","Quiet","Rash"],"moves":["Psychic","Psybeam","Confusion","Psycho Cut"],"fillers":["Psybeam","Confusion","Psycho Cut"],"note":"XP e ₽ por hora em hunts viáveis de Kanto a Sinnoh, em faixas de 25 níveis.","alts":[{"name":"Recover","reason":"cura"},{"name":"Calm Mind","reason":"reforço"},{"name":"Reflect","reason":"utilidade"},{"name":"Kinesis","reason":"utilidade"}],"targets":[{"types":["poison","fighting"]},{"types":["normal"]},{"types":["bug","flying"]}]},"pvp":{"tier":"S","score":78.4,"role":"special","priority":["spa","hp","def"],"natures":["Bold","Relaxed","Lax"],"moves":["Calm Mind","Psychic","Confusion","Psycho Cut"],"note":"Duelo de referência: 78,4/100 (perfil especial)."},"boss":{"tier":"S","score":84.7,"role":"special","priority":["spa"],"natures":["Mild","Modest","Rash"],"moves":["Psybeam","Psychic","Confusion","Calm Mind"],"note":"Dano estimado por segundo contra um alvo só (boss): 213,3, com golpe de reforço mantido ativo."},"isMega":true,"general":{"tier":"S","score":82.1}},
      "80-mega": {"id":"80-mega","name":"Mega Slowbro","stats":{"hp":95,"atk":75,"def":180,"spa":130,"spd":80,"spe":30},"pve":{"tier":"A","score":77,"role":"special","priority":["spa"],"natures":["Mild","Modest","Rash"],"moves":["Water Gun","Psychic","Zen Headbutt","Confusion"],"fillers":["Water Gun","Zen Headbutt","Confusion"],"note":"XP e ₽ por hora em hunts viáveis de Kanto a Sinnoh, em faixas de 25 níveis.","alts":[{"name":"Dive","reason":"área"},{"name":"Headbutt","reason":"cobertura"},{"name":"Curse","reason":"reforço"},{"name":"Withdraw","reason":"reforço"}],"targets":[{"types":["poison","fighting"]},{"types":["grass","poison"]},{"types":["rock","grass"]}]},"pvp":{"tier":"S","score":76.5,"role":"special","priority":["spa","hp","spe","spd"],"natures":["Timid","Calm","Sassy"],"moves":["Surf","Amnesia","Psychic","Growl"],"fillers":["Growl"],"note":"Duelo de referência: 76,5/100 (perfil especial).","alts":[{"name":"Curse","reason":"reforço"},{"name":"Withdraw","reason":"reforço"}]},"boss":{"tier":"C","score":43.2,"role":"special","priority":["spa","spe"],"natures":["Mild","Rash","Modest"],"moves":["Surf","Zen Headbutt","Psychic","Confusion"],"note":"Dano estimado por segundo contra um alvo só (boss): 108,7."},"isMega":true,"general":{"tier":"A","score":65.6}},
      "94-mega": {"id":"94-mega","name":"Mega Gengar","stats":{"hp":60,"atk":65,"def":80,"spa":170,"spd":95,"spe":130},"pve":{"tier":"A","score":69.3,"role":"special","priority":["spa"],"natures":["Mild","Rash","Modest"],"moves":["Shadow Ball","Sludge Bomb","Dark Pulse","Shadow Punch"],"note":"XP e ₽ por hora em hunts viáveis de Kanto a Sinnoh, em faixas de 25 níveis.","targets":[{"types":["fighting"]},{"types":["electric"]},{"types":["bug","flying"]}]},"pvp":{"tier":"S","score":83.5,"role":"special","priority":["spa","spe"],"natures":["Modest","Quiet","Timid"],"moves":["Shadow Ball","Dark Pulse","Dream Eater","Hypnosis"],"note":"Duelo de referência: 83,5/100 (perfil especial)."},"boss":{"tier":"S","score":72.9,"role":"special","priority":["spa"],"natures":["Mild","Rash","Quiet"],"moves":["Shadow Ball","Sludge Bomb","Dark Pulse","Shadow Punch"],"note":"Dano estimado por segundo contra um alvo só (boss): 183,6."},"isMega":true,"general":{"tier":"S","score":75.2}},
      "115-mega": {"id":"115-mega","name":"Mega Kangaskhan","stats":{"hp":105,"atk":125,"def":100,"spa":60,"spd":100,"spe":100},"pve":{"tier":"B","score":61.5,"role":"mixed","priority":["spa","atk","spe"],"natures":["Mild","Rash","Hasty"],"moves":["Strength","Crunch","Double Hit","Mega Punch"],"fillers":["Crunch"],"note":"XP e ₽ por hora em hunts viáveis de Kanto a Sinnoh, em faixas de 25 níveis.","alts":[{"name":"Surf","reason":"área"},{"name":"Sucker Punch","reason":"cobertura"},{"name":"Bite","reason":"cobertura"},{"name":"Dizzy Punch","reason":"dano"}],"targets":[{"types":["water","flying"]},{"types":["water"]},{"types":["normal"]}]},"pvp":{"tier":"S","score":79.3,"role":"physical","priority":["atk","hp","def","spd"],"natures":["Impish","Relaxed","Careful"],"moves":["Crunch","Strength","Leer","Dizzy Punch"],"note":"Duelo de referência: 79,3/100 (perfil físico)."},"boss":{"tier":"A","score":63.7,"role":"physical","priority":["atk","spe"],"natures":["Adamant","Lonely","Naughty"],"moves":["Mega Punch","Strength","Double Hit","Dizzy Punch"],"note":"Dano estimado por segundo contra um alvo só (boss): 160,4."},"isMega":true,"general":{"tier":"A","score":68.2}},
      "127-mega": {"id":"127-mega","name":"Mega Pinsir","stats":{"hp":65,"atk":155,"def":120,"spa":65,"spd":90,"spe":105},"pve":{"tier":"B","score":65,"role":"physical","priority":["atk"],"natures":["Adamant","Lonely","Naughty"],"moves":["X-Scissor","ViceGrip","Brick Break","Vital Throw"],"note":"XP e ₽ por hora em hunts viáveis de Kanto a Sinnoh, em faixas de 25 níveis.","targets":[{"types":["grass","ice"]},{"types":["normal"]},{"types":["grass"]}]},"pvp":{"tier":"S","score":89.6,"role":"physical","priority":["atk","hp","spd","def"],"natures":["Careful","Sassy","Impish"],"moves":["Thrash","Swords Dance","X-Scissor","Brick Break"],"fillers":["X-Scissor","Brick Break"],"note":"Duelo de referência: 89,6/100 (perfil físico).","alts":[{"name":"Superpower","reason":"cobertura"},{"name":"Vital Throw","reason":"cobertura"},{"name":"Harden","reason":"reforço"},{"name":"ViceGrip","reason":"dano"}]},"boss":{"tier":"S","score":114.2,"role":"physical","priority":["atk"],"natures":["Brave","Adamant","Lonely"],"moves":["Thrash","Swords Dance","Vital Throw","X-Scissor"],"note":"Dano estimado por segundo contra um alvo só (boss): 287,6, com golpe de reforço mantido ativo."},"isMega":true,"general":{"tier":"S","score":89.6}},
      "130-mega": {"id":"130-mega","name":"Mega Gyarados","stats":{"hp":95,"atk":155,"def":109,"spa":70,"spd":130,"spe":81},"pve":{"tier":"A","score":76,"role":"mixed","priority":["spa","atk"],"natures":["Hasty","Naive","Brave"],"moves":["Aqua Tail","Bite","Surf","Dive"],"note":"XP e ₽ por hora em hunts viáveis de Kanto a Sinnoh, em faixas de 25 níveis.","targets":[{"types":["ghost"]},{"types":["fighting"]},{"types":["fire"]}]},"pvp":{"tier":"S","score":93.5,"role":"physical","priority":["atk","hp","def","spd"],"natures":["Impish","Relaxed","Careful"],"moves":["Thrash","Dragon Dance","Hydro Pump","Bite"],"fillers":["Hydro Pump"],"note":"Duelo de referência: 93,5/100 (perfil físico).","alts":[{"name":"Aqua Tail","reason":"cobertura"},{"name":"Surf","reason":"cobertura"},{"name":"Hyper Beam","reason":"dano"},{"name":"Tackle","reason":"dano"}]},"boss":{"tier":"S","score":96.1,"role":"physical","priority":["atk"],"natures":["Adamant","Lonely","Naughty"],"moves":["Dragon Dance","Bite","Waterfall","Strength"],"note":"Dano estimado por segundo contra um alvo só (boss): 242, com golpe de reforço mantido ativo."},"isMega":true,"general":{"tier":"S","score":88.5}},
      "142-mega": {"id":"142-mega","name":"Mega Aerodactyl","stats":{"hp":80,"atk":135,"def":85,"spa":70,"spd":95,"spe":150},"pve":{"tier":"A","score":71.8,"role":"physical","priority":["atk"],"natures":["Adamant","Lonely","Naughty"],"moves":["Wing Attack","Bite","Take Down","Giga Impact"],"fillers":["Bite"],"note":"XP e ₽ por hora em hunts viáveis de Kanto a Sinnoh, em faixas de 25 níveis.","alts":[{"name":"Fly","reason":"área"},{"name":"AncientPower","reason":"cobertura"},{"name":"Crunch","reason":"cobertura"},{"name":"Agility","reason":"reforço"}],"targets":[{"types":["fighting"]},{"types":["normal"]},{"types":["normal","flying"]}]},"pvp":{"tier":"A","score":73,"role":"physical","priority":["atk","hp","def"],"natures":["Adamant","Naughty","Lonely"],"moves":["Bite","Agility","Iron Head","Swift"],"note":"Duelo de referência: 73/100 (perfil físico)."},"boss":{"tier":"A","score":63.8,"role":"physical","priority":["atk"],"natures":["Adamant","Lonely","Naughty"],"moves":["Wing Attack","Take Down","Crunch","AncientPower"],"note":"Dano estimado por segundo contra um alvo só (boss): 160,6."},"isMega":true,"general":{"tier":"A","score":69.5}},
      "181-mega": {"id":"181-mega","name":"Mega Ampharos","stats":{"hp":90,"atk":95,"def":105,"spa":165,"spd":110,"spe":45},"pve":{"tier":"S","score":89.8,"role":"special","priority":["spa"],"natures":["Mild","Modest","Quiet"],"moves":["Discharge","Dazzling Gleam","Power Gem","Tackle"],"fillers":["Power Gem","Tackle"],"note":"XP e ₽ por hora em hunts viáveis de Kanto a Sinnoh, em faixas de 25 níveis.","alts":[{"name":"Swift","reason":"cobertura"},{"name":"Strength","reason":"cobertura"},{"name":"Light Screen","reason":"utilidade"},{"name":"Thunder Wave","reason":"utilidade"}],"targets":[{"types":["water","flying"]},{"types":["normal","flying"]},{"types":["water"]}]},"pvp":{"tier":"S","score":79.7,"role":"special","priority":["spa","hp","def","spd"],"natures":["Relaxed","Sassy","Calm"],"moves":["Light Screen","Thunder","Discharge","ThunderPunch"],"note":"Duelo de referência: 79,7/100 (perfil especial)."},"boss":{"tier":"A","score":55.2,"role":"special","priority":["spa"],"natures":["Mild","Quiet","Rash"],"moves":["Thunder","Discharge","ThunderPunch","Dazzling Gleam"],"note":"Dano estimado por segundo contra um alvo só (boss): 139,1."},"isMega":true,"general":{"tier":"S","score":74.9}},
      "208-mega": {"id":"208-mega","name":"Mega Steelix","stats":{"hp":75,"atk":125,"def":230,"spa":55,"spd":95,"spe":30},"pve":{"tier":"C","score":47.8,"role":"physical","priority":["atk","spe"],"natures":["Hasty","Jolly","Naive"],"moves":["Stone Edge","Rock Tomb","Rock Throw","Fire Fang"],"note":"XP e ₽ por hora em hunts viáveis de Kanto a Sinnoh, em faixas de 25 níveis.","targets":[{"types":["bug","flying"]},{"types":["grass","ice"]},{"types":["ice"]}]},"pvp":{"tier":"S","score":80.9,"role":"physical","priority":["atk","hp","spd","def"],"natures":["Careful","Sassy","Adamant"],"moves":["Iron Tail","Stone Edge","Crunch","Screech"],"fillers":["Stone Edge"],"note":"Duelo de referência: 80,9/100 (perfil físico).","alts":[{"name":"Thunder Fang","reason":"cobertura"},{"name":"Ice Fang","reason":"cobertura"},{"name":"Harden","reason":"reforço"}]},"boss":{"tier":"B","score":48.2,"role":"physical","priority":["atk","spe"],"natures":["Adamant","Lonely","Naughty"],"moves":["Iron Tail","Double-Edge","Rock Polish","Crunch"],"note":"Dano estimado por segundo contra um alvo só (boss): 121,4, com golpe de reforço mantido ativo."},"isMega":true,"general":{"tier":"B","score":59}},
      "212-mega": {"id":"212-mega","name":"Mega Scizor","stats":{"hp":70,"atk":150,"def":140,"spa":65,"spd":100,"spe":75},"pve":{"tier":"A","score":72.5,"role":"physical","priority":["atk"],"natures":["Adamant","Brave","Lonely"],"moves":["X-Scissor","Iron Head","Wing Attack","Night Slash"],"note":"XP e ₽ por hora em hunts viáveis de Kanto a Sinnoh, em faixas de 25 níveis.","targets":[{"types":["grass","poison"]},{"types":["grass","ice"]},{"types":["normal"]}]},"pvp":{"tier":"S","score":89.9,"role":"physical","priority":["atk","hp","spd","def"],"natures":["Careful","Sassy","Impish"],"moves":["Swords Dance","Iron Head","Slash","X-Scissor"],"fillers":["X-Scissor"],"note":"Duelo de referência: 89,9/100 (perfil físico).","alts":[{"name":"Air Slash","reason":"cobertura"},{"name":"Night Slash","reason":"cobertura"},{"name":"Razor Wind","reason":"dano"},{"name":"Metal Claw","reason":"dano"}]},"boss":{"tier":"S","score":122.8,"role":"physical","priority":["atk"],"natures":["Adamant","Lonely","Naughty"],"moves":["Metal Claw","Swords Dance","Iron Head","Agility"],"note":"Dano estimado por segundo contra um alvo só (boss): 309,3, com golpe de reforço mantido ativo."},"isMega":true,"general":{"tier":"S","score":95.1}},
      "214-mega": {"id":"214-mega","name":"Mega Heracross","stats":{"hp":80,"atk":185,"def":115,"spa":40,"spd":105,"spe":75},"pve":{"tier":"B","score":62.8,"role":"physical","priority":["atk"],"natures":["Adamant","Lonely","Naughty"],"moves":["Brick Break","Aerial Ace","Close Combat","Megahorn"],"note":"XP e ₽ por hora em hunts viáveis de Kanto a Sinnoh, em faixas de 25 níveis.","targets":[{"types":["normal"]},{"types":["fighting"]},{"types":["electric"]}]},"pvp":{"tier":"S","score":91.3,"role":"physical","priority":["atk","hp","spd","def"],"natures":["Careful","Sassy","Impish"],"moves":["Brick Break","Aerial Ace","Leer","Close Combat"],"fillers":["Brick Break"],"note":"Duelo de referência: 91,3/100 (perfil físico).","alts":[{"name":"Megahorn","reason":"cobertura"},{"name":"Take Down","reason":"cobertura"},{"name":"Rock Smash","reason":"dano"}]},"boss":{"tier":"S","score":88.4,"role":"physical","priority":["atk","spe"],"natures":["Adamant","Lonely","Naughty"],"moves":["Brick Break","Take Down","Megahorn","Close Combat"],"note":"Dano estimado por segundo contra um alvo só (boss): 222,7."},"isMega":true,"general":{"tier":"S","score":80.8}},
      "229-mega": {"id":"229-mega","name":"Mega Houndoom","stats":{"hp":75,"atk":90,"def":90,"spa":140,"spd":90,"spe":115},"pve":{"tier":"B","score":67.4,"role":"special","priority":["spa"],"natures":["Mild","Rash","Quiet"],"moves":["Flamethrower","Bite","Crunch","Fire Fang"],"note":"XP e ₽ por hora em hunts viáveis de Kanto a Sinnoh, em faixas de 25 níveis.","targets":[{"types":["ghost"]},{"types":["grass","ice"]},{"types":["poison","bug"]}]},"pvp":{"tier":"S","score":83.8,"role":"special","priority":["spa","hp","def","spd"],"natures":["Bold","Relaxed","Calm"],"moves":["Ember","Flamethrower","Nasty Plot","Crunch"],"fillers":["Crunch"],"note":"Duelo de referência: 83,8/100 (perfil especial).","alts":[{"name":"Bite","reason":"cobertura"},{"name":"Faint Attack","reason":"cobertura"},{"name":"Howl","reason":"reforço"},{"name":"Fire Fang","reason":"dano"}]},"boss":{"tier":"S","score":99.7,"role":"special","priority":["spa"],"natures":["Mild","Modest","Rash"],"moves":["Nasty Plot","Flamethrower","Swift","Ember"],"note":"Dano estimado por segundo contra um alvo só (boss): 251,2, com golpe de reforço mantido ativo."},"isMega":true,"general":{"tier":"S","score":83.6}},
      "248-mega": {"id":"248-mega","name":"Mega Tyranitar","stats":{"hp":100,"atk":164,"def":150,"spa":95,"spd":120,"spe":71},"pve":{"tier":"S","score":85.4,"role":"physical","priority":["atk","spe"],"natures":["Adamant","Lonely","Naughty"],"moves":["Bite","Earthquake","Stone Edge","Rock Slide"],"note":"XP e ₽ por hora em hunts viáveis de Kanto a Sinnoh, em faixas de 25 níveis.","targets":[{"types":["fire"]},{"types":["normal"]},{"types":["normal","flying"]}]},"pvp":{"tier":"S","score":85.7,"role":"physical","priority":["atk","hp","def","spd"],"natures":["Careful","Sassy","Impish"],"moves":["Crunch","Payback","Dark Pulse","Stone Edge"],"note":"Duelo de referência: 85,7/100 (perfil físico)."},"boss":{"tier":"S","score":80,"role":"physical","priority":["atk"],"natures":["Adamant","Lonely","Naughty"],"moves":["Bite","Crunch","Payback","Stone Edge"],"note":"Dano estimado por segundo contra um alvo só (boss): 201,5."},"isMega":true,"general":{"tier":"S","score":83.7}},
      "254-mega": {"id":"254-mega","name":"Mega Sceptile","stats":{"hp":70,"atk":110,"def":75,"spa":145,"spd":85,"spe":145},"pve":{"tier":"A","score":74.2,"role":"mixed","priority":["spa","atk"],"natures":["Brave","Lonely","Naughty"],"moves":["Leaf Blade","Giga Drain","Energy Ball","X-Scissor"],"note":"XP e ₽ por hora em hunts viáveis de Kanto a Sinnoh, em faixas de 25 níveis.","targets":[{"types":["normal"]},{"types":["water"]},{"types":["water","ground"]}]},"pvp":{"tier":"S","score":81.1,"role":"mixed","priority":["spa","atk","hp","def"],"natures":["Quiet","Lax","Rash"],"moves":["Leaf Blade","Energy Ball","Leer","Giga Drain"],"note":"Duelo de referência: 81,1/100 (perfil misto)."},"boss":{"tier":"A","score":71,"role":"mixed","priority":["spa","atk","spe"],"natures":["Mild","Rash","Lonely"],"moves":["Leaf Blade","Energy Ball","Slam","Giga Drain"],"note":"Dano estimado por segundo contra um alvo só (boss): 178,9."},"isMega":true,"general":{"tier":"S","score":75.4}},
      "257-mega": {"id":"257-mega","name":"Mega Blaziken","stats":{"hp":80,"atk":160,"def":80,"spa":130,"spd":80,"spe":100},"pve":{"tier":"A","score":72.8,"role":"mixed","priority":["spa","atk"],"natures":["Mild","Rash","Quiet"],"moves":["Double Kick","Flamethrower","Fire Punch","Blaze Kick"],"note":"XP e ₽ por hora em hunts viáveis de Kanto a Sinnoh, em faixas de 25 níveis.","targets":[{"types":["grass","poison"]},{"types":["grass","ice"]},{"types":["bug","flying"]}]},"pvp":{"tier":"S","score":80.4,"role":"physical","priority":["atk","hp","def","spd"],"natures":["Impish","Relaxed","Careful"],"moves":["Double Kick","Sky Uppercut","Scratch","Fire Punch"],"fillers":["Scratch"],"note":"Duelo de referência: 80,4/100 (perfil físico).","alts":[{"name":"Slash","reason":"cobertura"},{"name":"Bulk Up","reason":"reforço"},{"name":"Swift","reason":"cobertura"},{"name":"Ember","reason":"dano"}]},"boss":{"tier":"S","score":120.8,"role":"physical","priority":["atk","spe"],"natures":["Adamant","Lonely","Naughty"],"moves":["Double Kick","Flare Blitz","Bulk Up","Blaze Kick"],"note":"Dano estimado por segundo contra um alvo só (boss): 304,3, com golpe de reforço mantido ativo."},"isMega":true,"general":{"tier":"S","score":91.3}},
      "260-mega": {"id":"260-mega","name":"Mega Swampert","stats":{"hp":100,"atk":150,"def":110,"spa":95,"spd":110,"spe":70},"pve":{"tier":"S","score":90.6,"role":"mixed","priority":["spa","atk"],"natures":["Mild","Quiet","Rash"],"moves":["Earthquake","Hammer Arm","Muddy Water","Mud Bomb"],"fillers":["Muddy Water","Mud Bomb"],"note":"XP e ₽ por hora em hunts viáveis de Kanto a Sinnoh, em faixas de 25 níveis.","alts":[{"name":"Hydro Pump","reason":"área"},{"name":"Surf","reason":"área"},{"name":"Take Down","reason":"cobertura"},{"name":"Waterfall","reason":"cobertura"}],"targets":[{"types":["normal"]},{"types":["electric","steel"]},{"types":["poison","fighting"]}]},"pvp":{"tier":"S","score":83.5,"role":"mixed","priority":["spa","atk","hp","spe"],"natures":["Lax","Gentle","Hasty"],"moves":["Growl","Mud Bomb","Earthquake","Surf"],"fillers":["Growl"],"note":"Duelo de referência: 83,5/100 (perfil misto).","alts":[{"name":"Hammer Arm","reason":"cobertura"},{"name":"Tackle","reason":"cobertura"},{"name":"Hydro Pump","reason":"dano"},{"name":"Muddy Water","reason":"dano"}]},"boss":{"tier":"A","score":63.6,"role":"mixed","priority":["atk","spa"],"natures":["Lonely","Naughty","Hasty"],"moves":["Waterfall","Muddy Water","Earthquake","Surf"],"note":"Dano estimado por segundo contra um alvo só (boss): 160,1."},"isMega":true,"general":{"tier":"S","score":79.2}},
      "282-mega": {"id":"282-mega","name":"Mega Gardevoir","stats":{"hp":68,"atk":85,"def":65,"spa":165,"spd":135,"spe":100},"pve":{"tier":"S","score":92.2,"role":"special","priority":["spa"],"natures":["Mild","Modest","Rash"],"moves":["Dazzling Gleam","Psychic","Disarming Voice","Confusion"],"fillers":["Disarming Voice","Confusion"],"note":"XP e ₽ por hora em hunts viáveis de Kanto a Sinnoh, em faixas de 25 níveis.","alts":[{"name":"Magical Leaf","reason":"cobertura"},{"name":"Double Team","reason":"reforço"},{"name":"Calm Mind","reason":"reforço"},{"name":"Mud-Slap","reason":"cobertura"}],"targets":[{"types":["normal"]},{"types":["normal","flying"]},{"types":["poison","fighting"]}]},"pvp":{"tier":"S","score":96.6,"role":"special","priority":["spa","def","hp","spd"],"natures":["Mild","Modest","Quiet"],"moves":["Hypnosis","Psychic","Dazzling Gleam","Draining Kiss"],"note":"Duelo de referência: 96,6/100 (perfil especial)."},"boss":{"tier":"S","score":103,"role":"special","priority":["spa"],"natures":["Mild","Modest","Quiet"],"moves":["Moonblast","Psychic","Dazzling Gleam","Calm Mind"],"note":"Dano estimado por segundo contra um alvo só (boss): 259,4, com golpe de reforço mantido ativo."},"isMega":true,"general":{"tier":"S","score":97.3}},
      "302-mega": {"id":"302-mega","name":"Mega Sableye","stats":{"hp":50,"atk":85,"def":125,"spa":85,"spd":115,"spe":20},"pve":{"tier":"D","score":42.6,"role":"mixed","priority":["atk","spa","spe"],"natures":["Hasty","Naive","Lonely"],"moves":["Faint Attack","Shadow Ball","Punishment","Power Gem"],"note":"XP e ₽ por hora em hunts viáveis de Kanto a Sinnoh, em faixas de 25 níveis.","targets":[{"types":["ghost"]},{"types":["ice","ghost"]},{"types":["normal"]}]},"pvp":{"tier":"D","score":42.4,"role":"mixed","priority":["spa","atk","hp","spd"],"natures":["Naive","Naughty","Gentle"],"moves":["Confuse Ray","Shadow Ball","Shadow Claw","Faint Attack"],"note":"Duelo de referência: 42,4/100 (perfil misto)."},"boss":{"tier":"D","score":27.9,"role":"mixed","priority":["spa","atk","spe"],"natures":["Mild","Rash","Hasty"],"moves":["Punishment","Shadow Ball","Shadow Claw","Zen Headbutt"],"fillers":["Punishment","Zen Headbutt"],"note":"Dano estimado por segundo contra um alvo só (boss): 70,2.","alts":[{"name":"Faint Attack","reason":"cobertura"},{"name":"Power Gem","reason":"cobertura"},{"name":"Detect","reason":"utilidade"},{"name":"Confuse Ray","reason":"utilidade"}]},"isMega":true,"general":{"tier":"D","score":37.6}},
      "303-mega": {"id":"303-mega","name":"Mega Mawile","stats":{"hp":50,"atk":105,"def":125,"spa":55,"spd":95,"spe":50},"pve":{"tier":"C","score":50.1,"role":"physical","priority":["atk","spa"],"natures":["Lonely","Mild","Naughty"],"moves":["Fairy Wind","Iron Head","Play Rough","Crunch"],"fillers":["Fairy Wind"],"note":"XP e ₽ por hora em hunts viáveis de Kanto a Sinnoh, em faixas de 25 níveis.","alts":[{"name":"ViceGrip","reason":"área"},{"name":"Iron Defense","reason":"reforço"},{"name":"Stockpile","reason":"reforço"},{"name":"Astonish","reason":"cobertura"}],"targets":[{"types":["ghost"]},{"types":["fighting"]},{"types":["normal"]}]},"pvp":{"tier":"S","score":77.3,"role":"physical","priority":["atk","hp","spd","def"],"natures":["Careful","Impish","Jolly"],"moves":["Iron Head","Faint Attack","Iron Defense","Stockpile"],"note":"Duelo de referência: 77,3/100 (perfil físico)."},"boss":{"tier":"C","score":41.1,"role":"physical","priority":["atk"],"natures":["Adamant","Lonely","Naughty"],"moves":["Iron Head","Sucker Punch","Play Rough","Crunch"],"fillers":["Sucker Punch"],"note":"Dano estimado por segundo contra um alvo só (boss): 103,5.","alts":[{"name":"Iron Defense","reason":"reforço"},{"name":"Stockpile","reason":"reforço"},{"name":"ViceGrip","reason":"cobertura"},{"name":"Astonish","reason":"cobertura"}]},"isMega":true,"general":{"tier":"B","score":56.2}},
      "306-mega": {"id":"306-mega","name":"Mega Aggron","stats":{"hp":70,"atk":140,"def":230,"spa":60,"spd":80,"spe":50},"pve":{"tier":"S","score":83.5,"role":"physical","priority":["atk"],"natures":["Lonely","Naughty","Brave"],"moves":["Metal Claw","Metal Burst","Iron Head","Iron Tail"],"fillers":["Metal Claw"],"note":"XP e ₽ por hora em hunts viáveis de Kanto a Sinnoh, em faixas de 25 níveis.","alts":[{"name":"Double-Edge","reason":"cobertura"},{"name":"Surf","reason":"área"},{"name":"Take Down","reason":"cobertura"},{"name":"Harden","reason":"reforço"}],"targets":[{"types":["ghost"]},{"types":["grass","ice"]},{"types":["normal"]}]},"pvp":{"tier":"S","score":82.8,"role":"physical","priority":["atk","spe"],"natures":["Jolly","Hasty","Naive"],"moves":["Iron Defense","Iron Head","Iron Tail","Metal Burst"],"note":"Duelo de referência: 82,8/100 (perfil físico)."},"boss":{"tier":"A","score":60.1,"role":"physical","priority":["atk"],"natures":["Adamant","Lonely","Naughty"],"moves":["Metal Claw","Iron Head","Double-Edge","Metal Burst"],"note":"Dano estimado por segundo contra um alvo só (boss): 151,4."},"isMega":true,"general":{"tier":"S","score":75.5}},
      "308-mega": {"id":"308-mega","name":"Mega Medicham","stats":{"hp":60,"atk":100,"def":85,"spa":80,"spd":85,"spe":100},"pve":{"tier":"C","score":46.2,"role":"physical","priority":["atk"],"natures":["Brave","Adamant","Lonely"],"moves":["Hi Jump Kick","Fire Punch","Force Palm","Ice Punch"],"note":"XP e ₽ por hora em hunts viáveis de Kanto a Sinnoh, em faixas de 25 níveis.","targets":[{"types":["fighting"]},{"types":["rock","steel"]},{"types":["normal"]}]},"pvp":{"tier":"A","score":67.5,"role":"physical","priority":["atk","hp","def","spd"],"natures":["Relaxed","Sassy","Impish"],"moves":["Hi Jump Kick","Force Palm","Meditate","Recover"],"note":"Duelo de referência: 67,5/100 (perfil físico)."},"boss":{"tier":"A","score":61.5,"role":"physical","priority":["atk","spe"],"natures":["Brave","Adamant","Lonely"],"moves":["Hi Jump Kick","Force Palm","Meditate","Fire Punch"],"note":"Dano estimado por segundo contra um alvo só (boss): 155, com golpe de reforço mantido ativo."},"isMega":true,"general":{"tier":"B","score":58.4}},
      "310-mega": {"id":"310-mega","name":"Mega Manectric","stats":{"hp":70,"atk":75,"def":80,"spa":135,"spd":80,"spe":135},"pve":{"tier":"S","score":92.4,"role":"mixed","priority":["spa","atk"],"natures":["Mild","Quiet","Rash"],"moves":["Discharge","Spark","Fire Fang","Thunder Fang"],"fillers":["Fire Fang","Thunder Fang"],"note":"XP e ₽ por hora em hunts viáveis de Kanto a Sinnoh, em faixas de 25 níveis.","alts":[{"name":"Bite","reason":"cobertura"},{"name":"Howl","reason":"reforço"},{"name":"Swift","reason":"cobertura"},{"name":"Thunder Wave","reason":"utilidade"}],"targets":[{"types":["water","flying"]},{"types":["normal","flying"]},{"types":["bug","flying"]}]},"pvp":{"tier":"A","score":73.9,"role":"special","priority":["spa","hp","spd","def"],"natures":["Modest","Gentle","Lax"],"moves":["Thunder","Bite","Thunder Wave","Swift"],"note":"Duelo de referência: 73,9/100 (perfil especial)."},"boss":{"tier":"B","score":50.5,"role":"mixed","priority":["spa","atk","spe"],"natures":["Mild","Rash","Quiet"],"moves":["Thunder","Discharge","Swift","Spark"],"note":"Dano estimado por segundo contra um alvo só (boss): 127,2."},"isMega":true,"general":{"tier":"S","score":72.3}},
      "319-mega": {"id":"319-mega","name":"Mega Sharpedo","stats":{"hp":70,"atk":140,"def":70,"spa":110,"spd":65,"spe":105},"pve":{"tier":"B","score":67.7,"role":"mixed","priority":["spa","atk"],"natures":["Mild","Rash","Hasty"],"moves":["Bite","Assurance","Night Slash","Crunch"],"fillers":["Assurance"],"note":"XP e ₽ por hora em hunts viáveis de Kanto a Sinnoh, em faixas de 25 níveis.","alts":[{"name":"Surf","reason":"área"},{"name":"Dive","reason":"área"},{"name":"Skull Bash","reason":"cobertura"},{"name":"Slash","reason":"cobertura"}],"targets":[{"types":["water","flying"]},{"types":["ice","ghost"]},{"types":["psychic"]}]},"pvp":{"tier":"S","score":79.8,"role":"physical","priority":["atk","hp","spd","def"],"natures":["Careful","Sassy","Impish"],"moves":["Agility","Assurance","Waterfall","Leer"],"note":"Duelo de referência: 79,8/100 (perfil físico)."},"boss":{"tier":"S","score":78.7,"role":"physical","priority":["atk","spe"],"natures":["Lonely","Naughty","Adamant"],"moves":["Crunch","Assurance","Waterfall","Surf"],"note":"Dano estimado por segundo contra um alvo só (boss): 198,2."},"isMega":true,"general":{"tier":"S","score":75.4}},
      "323-mega": {"id":"323-mega","name":"Mega Camerupt","stats":{"hp":70,"atk":120,"def":100,"spa":145,"spd":105,"spe":20},"pve":{"tier":"S","score":87,"role":"special","priority":["spa","atk"],"natures":["Mild","Rash","Modest"],"moves":["Rock Slide","Earthquake","Lava Plume","Double-Edge"],"fillers":["Rock Slide","Double-Edge"],"note":"XP e ₽ por hora em hunts viáveis de Kanto a Sinnoh, em faixas de 25 níveis.","alts":[{"name":"Take Down","reason":"cobertura"},{"name":"Amnesia","reason":"reforço"},{"name":"Tackle","reason":"cobertura"},{"name":"Ember","reason":"dano"}],"targets":[{"types":["normal"]},{"types":["grass","ice"]},{"types":["poison","fighting"]}]},"pvp":{"tier":"A","score":74.9,"role":"special","priority":["spa","hp","def","spd"],"natures":["Modest","Bold","Rash"],"moves":["Amnesia","Flamethrower","Earth Power","Lava Plume"],"note":"Duelo de referência: 74,9/100 (perfil especial)."},"boss":{"tier":"B","score":50.2,"role":"special","priority":["spa","spe"],"natures":["Mild","Rash","Modest"],"moves":["Flamethrower","Earth Power","Earthquake","Lava Plume"],"note":"Dano estimado por segundo contra um alvo só (boss): 126,4."},"isMega":true,"general":{"tier":"A","score":70.7}},
      "334-mega": {"id":"334-mega","name":"Mega Altaria","stats":{"hp":75,"atk":110,"def":110,"spa":110,"spd":105,"spe":80},"pve":{"tier":"B","score":61.2,"role":"special","priority":["spa","spe"],"natures":["Hasty","Naive","Mild"],"moves":["DragonBreath","Moonblast","Dragon Pulse","Disarming Voice"],"note":"XP e ₽ por hora em hunts viáveis de Kanto a Sinnoh, em faixas de 25 níveis.","targets":[{"types":["fighting"]},{"types":["ground","dragon"]},{"types":["water"]}]},"pvp":{"tier":"S","score":82.2,"role":"special","priority":["spa","spe","hp"],"natures":["Timid","Naive","Hasty"],"moves":["Moonblast","Sing","DragonBreath","Dragon Pulse"],"note":"Duelo de referência: 82,2/100 (perfil especial)."},"boss":{"tier":"A","score":62.9,"role":"mixed","priority":["atk","spa","spe"],"natures":["Lonely","Naughty","Mild"],"moves":["Moonblast","Take Down","Pluck","Dragon Dance"],"note":"Dano estimado por segundo contra um alvo só (boss): 158,5, com golpe de reforço mantido ativo."},"isMega":true,"general":{"tier":"A","score":68.8}},
      "354-mega": {"id":"354-mega","name":"Mega Banette","stats":{"hp":64,"atk":165,"def":75,"spa":93,"spd":83,"spe":75},"pve":{"tier":"C","score":52.1,"role":"physical","priority":["atk","spe"],"natures":["Adamant","Lonely","Naughty"],"moves":["Shadow Sneak","Shadow Ball","Faint Attack","Astonish"],"note":"XP e ₽ por hora em hunts viáveis de Kanto a Sinnoh, em faixas de 25 níveis.","targets":[{"types":["fighting"]},{"types":["normal"]},{"types":["psychic","fairy"]}]},"pvp":{"tier":"B","score":64.9,"role":"physical","priority":["atk","hp","def","spd"],"natures":["Impish","Careful","Adamant"],"moves":["Shadow Sneak","Faint Attack","Shadow Ball","Screech"],"note":"Duelo de referência: 64,9/100 (perfil físico)."},"boss":{"tier":"B","score":47.3,"role":"physical","priority":["atk","spe"],"natures":["Lonely","Naughty","Adamant"],"moves":["Shadow Sneak","Curse","Shadow Ball","Sucker Punch"],"note":"Dano estimado por segundo contra um alvo só (boss): 119,2, com golpe de reforço mantido ativo."},"isMega":true,"general":{"tier":"B","score":54.8}},
      "359-mega": {"id":"359-mega","name":"Mega Absol","stats":{"hp":65,"atk":150,"def":60,"spa":115,"spd":60,"spe":115},"pve":{"tier":"B","score":65.8,"role":"physical","priority":["atk","spe"],"natures":["Adamant","Brave","Lonely"],"moves":["Bite","Pursuit","Night Slash","Psycho Cut"],"note":"XP e ₽ por hora em hunts viáveis de Kanto a Sinnoh, em faixas de 25 níveis.","targets":[{"types":["ghost"]},{"types":["normal"]},{"types":["grass","poison"]}]},"pvp":{"tier":"A","score":71.3,"role":"physical","priority":["atk","hp","def","spd"],"natures":["Impish","Relaxed","Careful"],"moves":["Bite","Swords Dance","Sucker Punch","Night Slash"],"fillers":["Night Slash"],"note":"Duelo de referência: 71,3/100 (perfil físico).","alts":[{"name":"Razor Wind","reason":"cobertura"},{"name":"Slash","reason":"cobertura"},{"name":"Pursuit","reason":"dano"}]},"boss":{"tier":"S","score":116.5,"role":"physical","priority":["atk"],"natures":["Adamant","Lonely","Naughty"],"moves":["Bite","Slash","Night Slash","Swords Dance"],"note":"Dano estimado por segundo contra um alvo só (boss): 293,4, com golpe de reforço mantido ativo."},"isMega":true,"general":{"tier":"S","score":84.5}},
      "362-mega": {"id":"362-mega","name":"Mega Glalie","stats":{"hp":80,"atk":120,"def":80,"spa":120,"spd":80,"spe":100},"pve":{"tier":"S","score":84.1,"role":"special","priority":["spa"],"natures":["Mild","Modest","Quiet"],"moves":["Ice Shard","Ice Fang","Ice Beam","Blizzard"],"note":"XP e ₽ por hora em hunts viáveis de Kanto a Sinnoh, em faixas de 25 níveis.","targets":[{"types":["ground","flying"]},{"types":["grass","ground"]},{"types":["dragon","ground"]}]},"pvp":{"tier":"A","score":72.9,"role":"mixed","priority":["atk","spa","hp","def"],"natures":["Relaxed","Sassy","Lax"],"moves":["Crunch","Double Team","Ice Beam","Ice Shard"],"note":"Duelo de referência: 72,9/100 (perfil misto)."},"boss":{"tier":"B","score":53.3,"role":"mixed","priority":["atk","spa","spe"],"natures":["Lonely","Naughty","Brave"],"moves":["Crunch","Headbutt","Ice Beam","Ice Shard"],"note":"Dano estimado por segundo contra um alvo só (boss): 134,3."},"isMega":true,"general":{"tier":"A","score":70.1}},
      "373-mega": {"id":"373-mega","name":"Mega Salamence","stats":{"hp":95,"atk":145,"def":130,"spa":120,"spd":90,"spe":120},"pve":{"tier":"A","score":73.7,"role":"mixed","priority":["atk","spa"],"natures":["Lonely","Naughty","Mild"],"moves":["Headbutt","Dragon Claw","Zen Headbutt","Fly"],"note":"XP e ₽ por hora em hunts viáveis de Kanto a Sinnoh, em faixas de 25 níveis.","targets":[{"types":["grass","poison"]},{"types":["fighting"]},{"types":["normal"]}]},"pvp":{"tier":"S","score":78.2,"role":"physical","priority":["atk","hp","spd","spa"],"natures":["Careful","Sassy","Quiet"],"moves":["Dragon Claw","Fly","Crunch","DragonBreath"],"fillers":["Fly"],"note":"Duelo de referência: 78,2/100 (perfil físico).","alts":[{"name":"Zen Headbutt","reason":"cobertura"},{"name":"Headbutt","reason":"cobertura"},{"name":"Bite","reason":"dano"},{"name":"Twister","reason":"dano"}]},"boss":{"tier":"S","score":76.1,"role":"physical","priority":["atk"],"natures":["Adamant","Lonely","Naughty"],"moves":["Dragon Claw","Double-Edge","Crunch","Fly"],"note":"Dano estimado por segundo contra um alvo só (boss): 191,8."},"isMega":true,"general":{"tier":"S","score":76}},
      "376-mega": {"id":"376-mega","name":"Mega Metagross","stats":{"hp":80,"atk":145,"def":150,"spa":105,"spd":110,"spe":110},"pve":{"tier":"S","score":85.2,"role":"mixed","priority":["atk","spa","spe"],"natures":["Mild","Rash","Hasty"],"moves":["Metal Claw","Hammer Arm","Psychic","Meteor Mash"],"note":"XP e ₽ por hora em hunts viáveis de Kanto a Sinnoh, em faixas de 25 níveis.","targets":[{"types":["normal"]},{"types":["poison","fighting"]},{"types":["water"]}]},"pvp":{"tier":"S","score":87.2,"role":"mixed","priority":["atk","spa","hp"],"natures":["Lonely","Naughty","Lax"],"moves":["Scary Face","Zen Headbutt","Meteor Mash","Psychic"],"note":"Duelo de referência: 87,2/100 (perfil misto)."},"boss":{"tier":"S","score":137.8,"role":"physical","priority":["atk"],"natures":["Adamant","Lonely","Naughty"],"moves":["Metal Claw","Bullet Punch","Meteor Mash","Agility"],"fillers":["Bullet Punch"],"note":"Dano estimado por segundo contra um alvo só (boss): 347,2, com golpe de reforço mantido ativo."},"isMega":true,"general":{"tier":"S","score":103.4}}
    }
  } /* GUIDE_DATA_END */;

  // ==== src/data/dex.js ====
  // Gerado por build-data.mjs: espécies por número da Pokédex, "Nome:tipo". Não edite à mão.
  const DEX = /* DEX_DATA_START */ ["","Bulbasaur:grass","Ivysaur:grass","Venusaur:grass","Charmander:fire","Charmeleon:fire","Charizard:fire","Squirtle:water","Wartortle:water","Blastoise:water","Caterpie:bug","Metapod:bug","Butterfree:bug","Weedle:bug","Kakuna:bug","Beedrill:bug","Pidgey:normal","Pidgeotto:normal","Pidgeot:normal","Rattata:normal","Raticate:normal","Spearow:normal","Fearow:normal","Ekans:poison","Arbok:poison","Pikachu:electric","Raichu:electric","Sandshrew:ground","Sandslash:ground","Nidoran♀:poison","Nidorina:poison","Nidoqueen:poison","Nidoran♂:poison","Nidorino:poison","Nidoking:poison","Clefairy:fairy","Clefable:fairy","Vulpix:fire","Ninetales:fire","Jigglypuff:normal","Wigglytuff:normal","Zubat:poison","Golbat:poison","Oddish:grass","Gloom:grass","Vileplume:grass","Paras:bug","Parasect:bug","Venonat:bug","Venomoth:bug","Diglett:ground","Dugtrio:ground","Meowth:normal","Persian:normal","Psyduck:water","Golduck:water","Mankey:fighting","Primeape:fighting","Growlithe:fire","Arcanine:fire","Poliwag:water","Poliwhirl:water","Poliwrath:water","Abra:psychic","Kadabra:psychic","Alakazam:psychic","Machop:fighting","Machoke:fighting","Machamp:fighting","Bellsprout:grass","Weepinbell:grass","Victreebel:grass","Tentacool:water","Tentacruel:water","Geodude:rock","Graveler:rock","Golem:rock","Ponyta:fire","Rapidash:fire","Slowpoke:water","Slowbro:water","Magnemite:electric","Magneton:electric","Farfetch'd:normal","Doduo:normal","Dodrio:normal","Seel:water","Dewgong:water","Grimer:poison","Muk:poison","Shellder:water","Cloyster:water","Gastly:ghost","Haunter:ghost","Gengar:ghost","Onix:rock","Drowzee:psychic","Hypno:psychic","Krabby:water","Kingler:water","Voltorb:electric","Electrode:electric","Exeggcute:grass","Exeggutor:grass","Cubone:ground","Marowak:ground","Hitmonlee:fighting","Hitmonchan:fighting","Lickitung:normal","Koffing:poison","Weezing:poison","Rhyhorn:ground","Rhydon:ground","Chansey:normal","Tangela:grass","Kangaskhan:normal","Horsea:water","Seadra:water","Goldeen:water","Seaking:water","Staryu:water","Starmie:water","Mr. Mime:psychic","Scyther:bug","Jynx:ice","Electabuzz:electric","Magmar:fire","Pinsir:bug","Tauros:normal","Magikarp:water","Gyarados:water","Lapras:water","Ditto:normal","Eevee:normal","Vaporeon:water","Jolteon:electric","Flareon:fire","Porygon:normal","Omanyte:rock","Omastar:rock","Kabuto:rock","Kabutops:rock","Aerodactyl:rock","Snorlax:normal","Articuno:ice","Zapdos:electric","Moltres:fire","Dratini:dragon","Dragonair:dragon","Dragonite:dragon","Mewtwo:psychic","Mew:psychic","Chikorita:grass","Bayleef:grass","Meganium:grass","Cyndaquil:fire","Quilava:fire","Typhlosion:fire","Totodile:water","Croconaw:water","Feraligatr:water","Sentret:normal","Furret:normal","Hoothoot:normal","Noctowl:normal","Ledyba:bug","Ledian:bug","Spinarak:bug","Ariados:bug","Crobat:poison","Chinchou:water","Lanturn:water","Pichu:electric","Cleffa:fairy","Igglybuff:normal","Togepi:fairy","Togetic:fairy","Natu:psychic","Xatu:psychic","Mareep:electric","Flaaffy:electric","Ampharos:electric","Bellossom:grass","Marill:water","Azumarill:water","Sudowoodo:rock","Politoed:water","Hoppip:grass","Skiploom:grass","Jumpluff:grass","Aipom:normal","Sunkern:grass","Sunflora:grass","Yanma:bug","Wooper:water","Quagsire:water","Espeon:psychic","Umbreon:dark","Murkrow:dark","Slowking:water","Misdreavus:ghost","Unown:psychic","Wobbuffet:psychic","Girafarig:normal","Pineco:bug","Forretress:bug","Dunsparce:normal","Gligar:ground","Steelix:steel","Snubbull:fairy","Granbull:fairy","Qwilfish:water","Scizor:bug","Shuckle:bug","Heracross:bug","Sneasel:dark","Teddiursa:normal","Ursaring:normal","Slugma:fire","Magcargo:fire","Swinub:ice","Piloswine:ice","Corsola:water","Remoraid:water","Octillery:water","Delibird:ice","Mantine:water","Skarmory:steel","Houndour:dark","Houndoom:dark","Kingdra:water","Phanpy:ground","Donphan:ground","Porygon2:normal","Stantler:normal","Smeargle:normal","Tyrogue:fighting","Hitmontop:fighting","Smoochum:ice","Elekid:electric","Magby:fire","Miltank:normal","Blissey:normal","Raikou:electric","Entei:fire","Suicune:water","Larvitar:rock","Pupitar:rock","Tyranitar:rock","Lugia:psychic","Ho-Oh:fire","Celebi:psychic","Treecko:grass","Grovyle:grass","Sceptile:grass","Torchic:fire","Combusken:fire","Blaziken:fire","Mudkip:water","Marshtomp:water","Swampert:water","Poochyena:dark","Mightyena:dark","Zigzagoon:normal","Linoone:normal","Wurmple:bug","Silcoon:bug","Beautifly:bug","Cascoon:bug","Dustox:bug","Lotad:water","Lombre:water","Ludicolo:water","Seedot:grass","Nuzleaf:grass","Shiftry:grass","Taillow:normal","Swellow:normal","Wingull:water","Pelipper:water","Ralts:psychic","Kirlia:psychic","Gardevoir:psychic","Surskit:bug","Masquerain:bug","Shroomish:grass","Breloom:grass","Slakoth:normal","Vigoroth:normal","Slaking:normal","Nincada:bug","Ninjask:bug","Shedinja:bug","Whismur:normal","Loudred:normal","Exploud:normal","Makuhita:fighting","Hariyama:fighting","Azurill:normal","Nosepass:rock","Skitty:normal","Delcatty:normal","Sableye:dark","Mawile:steel","Aron:steel","Lairon:steel","Aggron:steel","Meditite:fighting","Medicham:fighting","Electrike:electric","Manectric:electric","Plusle:electric","Minun:electric","Volbeat:bug","Illumise:bug","Roselia:grass","Gulpin:poison","Swalot:poison","Carvanha:water","Sharpedo:water","Wailmer:water","Wailord:water","Numel:fire","Camerupt:fire","Torkoal:fire","Spoink:psychic","Grumpig:psychic","Spinda:normal","Trapinch:ground","Vibrava:ground","Flygon:ground","Cacnea:grass","Cacturne:grass","Swablu:normal","Altaria:dragon","Zangoose:normal","Seviper:poison","Lunatone:rock","Solrock:rock","Barboach:water","Whiscash:water","Corphish:water","Crawdaunt:water","Baltoy:ground","Claydol:ground","Lileep:rock","Cradily:rock","Anorith:rock","Armaldo:rock","Feebas:water","Milotic:water","Castform:normal","Kecleon:normal","Shuppet:ghost","Banette:ghost","Duskull:ghost","Dusclops:ghost","Tropius:grass","Chimecho:psychic","Absol:dark","Wynaut:psychic","Snorunt:ice","Glalie:ice","Spheal:ice","Sealeo:ice","Walrein:ice","Clamperl:water","Huntail:water","Gorebyss:water","Relicanth:water","Luvdisc:water","Bagon:dragon","Shelgon:dragon","Salamence:dragon","Beldum:steel","Metang:steel","Metagross:steel","Regirock:rock","Regice:ice","Registeel:steel","Latias:dragon","Latios:dragon","Kyogre:water","Groudon:ground","Rayquaza:dragon","Jirachi:steel","Deoxys:psychic","Turtwig:grass","Grotle:grass","Torterra:grass","Chimchar:fire","Monferno:fire","Infernape:fire","Piplup:water","Prinplup:water","Empoleon:water","Starly:normal","Staravia:normal","Staraptor:normal","Bidoof:normal","Bibarel:normal","Kricketot:bug","Kricketune:bug","Shinx:electric","Luxio:electric","Luxray:electric","Budew:grass","Roserade:grass","Cranidos:rock","Rampardos:rock","Shieldon:rock","Bastiodon:rock","Burmy:bug","Wormadam:bug","Mothim:bug","Combee:bug","Vespiquen:bug","Pachirisu:electric","Buizel:water","Floatzel:water","Cherubi:grass","Cherrim:grass","Shellos:water","Gastrodon:water","Ambipom:normal","Drifloon:ghost","Drifblim:ghost","Buneary:normal","Lopunny:normal","Mismagius:ghost","Honchkrow:dark","Glameow:normal","Purugly:normal","Chingling:psychic","Stunky:poison","Skuntank:poison","Bronzor:steel","Bronzong:steel","Bonsly:rock","Mime Jr.:psychic","Happiny:normal","Chatot:normal","Spiritomb:ghost","Gible:dragon","Gabite:dragon","Garchomp:dragon","Munchlax:normal","Riolu:fighting","Lucario:fighting","Hippopotas:ground","Hippowdon:ground","Skorupi:poison","Drapion:poison","Croagunk:poison","Toxicroak:poison","Carnivine:grass","Finneon:water","Lumineon:water","Mantyke:water","Snover:grass","Abomasnow:grass","Weavile:dark","Magnezone:electric","Lickilicky:normal","Rhyperior:ground","Tangrowth:grass","Electivire:electric","Magmortar:fire","Togekiss:fairy","Yanmega:bug","Leafeon:grass","Glaceon:ice","Gliscor:ground","Mamoswine:ice","Porygon-Z:normal","Gallade:psychic","Probopass:rock","Dusknoir:ghost","Froslass:ice","Rotom:electric","Uxie:psychic","Mesprit:psychic","Azelf:psychic","Dialga:steel","Palkia:water","Heatran:fire","Regigigas:normal","Giratina:ghost","Cresselia:psychic","Phione:water","Manaphy:water","Darkrai:dark","Shaymin:grass","Arceus:normal"] /* DEX_DATA_END */;

  if (ON_GAME && moduleEnabled('tiers')) (() => {
    // ==== src/data/capture.js ====
    // Gerado por build-data.mjs: preço de captura do Pokémon principal de cada hunt. Não edite à mão.
    const CAPTURE = /* CAPTURE_DATA_START */ {"certainAt":3,"ultraBallValue":130,"hunts":{"hoenn-zigzagoon":[263,30,90000,660],"hoenn-seedot":[273,15,90000,660],"hoenn-wurmple":[265,15,90000,660],"hoenn-lotad":[270,15,90000,660],"hoenn-ralts":[280,15,135000,990],"hoenn-poochyena":[261,30,90000,660],"hoenn-taillow":[276,30,90000,660],"hoenn-shroomish":[285,30,90000,660],"hoenn-azurill":[298,15,90000,660],"hoenn-slakoth":[287,15,135000,990],"hoenn-meditite":[307,30,90000,660],"hoenn-surskit":[283,30,90000,660],"hoenn-nincada":[290,30,90000,660],"hoenn-whismur":[293,15,90000,660],"hoenn-beldum":[374,15,135000,990],"hoenn-cascoon":[268,30,90000,660],"hoenn-silcoon":[266,30,90000,660],"hoenn-skitty":[300,30,90000,660],"hoenn-makuhita":[296,30,90000,660],"hoenn-mudkip":[258,15,135000,990],"hoenn-torchic":[255,15,135000,990],"hoenn-treecko":[252,15,135000,990],"hoenn-wynaut":[360,30,90000,660],"hoenn-aron":[304,15,90000,660],"hoenn-sableye":[302,75,96000,704],"hoenn-electrike":[309,30,90000,660],"hoenn-gulpin":[316,30,90000,660],"hoenn-minun":[312,75,96000,704],"hoenn-plusle":[311,75,96000,704],"hoenn-volbeat":[313,75,96000,704],"hoenn-barboach":[339,30,90000,660],"hoenn-illumise":[314,75,96000,704],"hoenn-carvanha":[318,30,90000,660],"hoenn-corphish":[341,30,90000,660],"hoenn-luvdisc":[370,75,90000,660],"hoenn-nosepass":[299,75,90000,660],"hoenn-wailmer":[320,30,90000,660],"hoenn-beautifly":[267,75,96000,704],"hoenn-wingull":[278,30,90000,660],"hoenn-dustox":[269,75,96000,704],"hoenn-spinda":[327,75,90000,660],"hoenn-torkoal":[324,75,96000,704],"hoenn-delcatty":[301,75,96000,704],"hoenn-lunatone":[337,75,96000,704],"hoenn-seviper":[336,75,96000,704],"hoenn-solrock":[338,75,96000,704],"hoenn-zangoose":[335,75,96000,704],"hoenn-anorith":[347,30,90000,660],"hoenn-lileep":[345,30,90000,660],"hoenn-numel":[322,30,90000,660],"hoenn-lombre":[271,30,90000,660],"hoenn-baltoy":[343,30,90000,660],"hoenn-nuzleaf":[274,30,90000,660],"hoenn-swablu":[333,30,90000,660],"hoenn-combusken":[256,30,135000,990],"hoenn-grovyle":[253,30,135000,990],"hoenn-cacnea":[331,30,90000,660],"hoenn-marshtomp":[259,30,135000,990],"hoenn-spoink":[325,30,90000,660],"hoenn-trapinch":[328,15,135000,990],"hoenn-mightyena":[262,75,96000,704],"hoenn-vigoroth":[288,30,135000,990],"hoenn-clamperl":[366,30,90000,660],"hoenn-feebas":[349,30,90000,660],"hoenn-roselia":[315,75,96000,704],"hoenn-kirlia":[281,30,135000,990],"hoenn-linoone":[264,75,96000,704],"hoenn-loudred":[294,30,90000,660],"hoenn-metang":[375,30,135000,990],"hoenn-kecleon":[352,75,96000,704],"hoenn-ninjask":[291,75,96000,704],"hoenn-shedinja":[292,75,90000,660],"hoenn-absol":[359,75,96000,704],"hoenn-shuppet":[353,30,90000,660],"hoenn-tropius":[357,75,96000,704],"hoenn-bagon":[371,15,135000,990],"hoenn-masquerain":[284,75,96000,704],"hoenn-swellow":[277,75,96000,704],"hoenn-castform":[351,75,96000,704],"hoenn-breloom":[286,75,96000,704],"hoenn-duskull":[355,30,90000,660],"hoenn-snorunt":[361,30,90000,660],"hoenn-chimecho":[358,75,96000,704],"hoenn-hariyama":[297,75,96000,704],"hoenn-spheal":[363,15,90000,660],"hoenn-pelipper":[279,75,96000,704],"hoenn-manectric":[310,75,96000,704],"hoenn-swalot":[317,75,96000,704],"hoenn-ludicolo":[272,75,481000,3525],"hoenn-milotic":[350,75,962000,7049],"hoenn-shiftry":[275,75,481000,3525],"hoenn-relicanth":[369,75,481000,3525],"hoenn-crawdaunt":[342,75,96000,704],"hoenn-sharpedo":[319,75,96000,704],"hoenn-shelgon":[372,30,135000,990],"hoenn-gardevoir":[282,75,962000,7049],"hoenn-whiscash":[340,75,96000,704],"hoenn-cacturne":[332,75,96000,704],"hoenn-gorebyss":[368,75,481000,3525],"hoenn-grumpig":[326,75,96000,704],"hoenn-huntail":[367,75,481000,3525],"hoenn-lairon":[305,30,90000,660],"hoenn-sealeo":[364,30,90000,660],"hoenn-camerupt":[323,75,96000,704],"hoenn-altaria":[334,75,481000,3525],"hoenn-mawile":[303,75,96000,704],"hoenn-vibrava":[329,30,135000,990],"hoenn-banette":[354,75,96000,704],"hoenn-claydol":[344,75,481000,3525],"hoenn-dusclops":[356,75,96000,704],"hoenn-medicham":[308,75,96000,704],"hoenn-blaziken":[257,75,962000,7049],"hoenn-sceptile":[254,75,962000,7049],"hoenn-swampert":[260,75,962000,7049],"hoenn-armaldo":[348,75,481000,3525],"hoenn-cradily":[346,75,481000,3525],"hoenn-exploud":[295,75,481000,3525],"hoenn-slaking":[289,75,962000,7049],"hoenn-wailord":[321,75,481000,3525],"hoenn-aggron":[306,75,481000,3525],"hoenn-glalie":[362,75,481000,3525],"hoenn-walrein":[365,75,481000,3525],"hoenn-flygon":[330,75,962000,7049],"hoenn-metagross":[376,75,962000,7049],"hoenn-salamence":[373,75,962000,7049],"kanto-pidgey":[16,5,30,1],"kanto-rattata":[19,5,30,1],"kanto-caterpie":[10,5,30,1],"kanto-mankey-route22":[56,5,90,2],"kanto-spearow-route22":[21,5,60,2],"kanto-weedle":[13,5,30,1],"kanto-kakuna":[14,8,140,2],"kanto-fish-route22":[118,6,130,2],"kanto-fish-viridian":[60,6,130,2],"kanto-metapod":[11,8,140,2],"kanto-geodude":[74,6,130,2],"kanto-paras":[46,9,260,3],"kanto-horsea":[116,9,260,3],"kanto-krabby":[98,9,260,3],"kanto-magikarp":[129,7,110,2],"kanto-psyduck":[54,15,540,5],"kanto-seel":[86,9,260,3],"kanto-slowpoke":[79,15,540,5],"kanto-tentacool":[72,9,260,3],"kanto-abra":[63,11,360,4],"kanto-drowzee":[96,19,1100,9],"kanto-eevee":[133,19,2500,19],"kanto-ekans":[23,13,450,4],"kanto-spearow":[21,9,170,2],"kanto-diglett":[50,10,210,3],"kanto-pikachu":[25,10,700,6],"kanto-zubat":[41,10,210,3],"kanto-beedrill":[15,19,2500,19],"kanto-butterfree":[12,19,2500,19],"kanto-meowth":[52,13,450,4],"kanto-nidoran-f":[29,11,240,3],"kanto-nidoran-m":[32,11,240,3],"kanto-onix":[95,34,17000,125],"kanto-bellsprout":[69,9,260,3],"kanto-oddish":[43,9,260,3],"kanto-farfetchd":[83,21,1600,13],"kanto-machop":[66,19,1100,9],"kanto-cubone":[104,17,800,7],"kanto-growlithe":[58,13,450,4],"kanto-mankey":[56,13,450,4],"kanto-sandshrew":[27,19,1100,9],"kanto-vulpix":[37,13,450,4],"kanto-clefairy":[35,14,1100,9],"kanto-jigglypuff":[39,14,1100,9],"kanto-voltorb":[100,13,450,4],"kanto-dratini":[147,24,5300,40],"kanto-shellder":[90,19,1100,9],"kanto-kadabra":[64,30,12000,89],"kanto-nidorina":[30,19,2500,19],"kanto-nidorino":[33,19,2500,19],"kanto-tangela":[114,24,5300,40],"kanto-doduo":[84,13,450,4],"kanto-gastly-tower":[92,17,800,7],"kanto-lickitung":[108,19,2500,19],"kanto-pidgeotto":[17,19,2500,19],"kanto-magnemite":[81,17,800,7],"kanto-venonat":[48,17,800,7],"kanto-chansey":[113,32,15000,111],"kanto-exeggcute":[102,19,1100,9],"kanto-fearow":[22,34,17000,125],"kanto-fish-gyarados":[130,41,290000,2125],"kanto-hitmonchan":[107,32,15000,111],"kanto-hitmonlee":[106,32,15000,111],"kanto-raticate":[20,24,5300,40],"kanto-fish-seaking":[119,24,5300,40],"kanto-fish-staryu":[120,15,540,5],"kanto-gloom":[44,24,5300,40],"kanto-pinsir":[127,32,73000,536],"kanto-rhyhorn":[111,26,3100,24],"kanto-scyther":[123,41,145000,1063],"kanto-weepinbell":[70,15,1200,10],"kanto-arbok":[24,24,5300,40],"kanto-golbat":[42,28,9200,68],"kanto-jolteon":[135,41,290000,2125],"kanto-kangaskhan":[115,41,145000,1063],"kanto-sandslash":[28,34,17000,125],"kanto-tauros":[128,28,46000,338],"kanto-vaporeon":[134,41,145000,1063],"kanto-bulbasaur":[1,21,3500,27],"kanto-charmander":[4,21,3500,27],"kanto-ivysaur":[2,30,12000,89],"kanto-squirtle":[7,21,3500,27],"kanto-grimer":[88,21,1600,13],"kanto-koffing":[109,24,2400,18],"kanto-parasect":[47,26,7000,52],"kanto-charmeleon":[5,30,12000,89],"kanto-graveler":[75,24,5300,40],"kanto-haunter":[93,24,5300,40],"kanto-kabuto":[140,23,2100,16],"kanto-omanyte":[138,23,2100,16],"kanto-poliwhirl":[61,24,5300,40],"kanto-wartortle":[8,30,12000,89],"kanto-clefable":[36,26,7000,52],"kanto-dugtrio":[51,26,7000,52],"kanto-raichu":[26,34,17000,125],"kanto-wigglytuff":[40,24,5300,40],"kanto-machoke":[67,34,17000,125],"kanto-kingler":[99,23,4600,35],"kanto-marowak":[105,34,17000,125],"kanto-nidoking":[34,38,118000,865],"kanto-nidoqueen":[31,38,118000,865],"kanto-persian":[53,26,7000,52],"kanto-ponyta":[77,30,12000,89],"kanto-primeape":[57,28,9200,68],"kanto-dragonair":[148,38,24000,177],"kanto-electabuzz":[125,41,145000,1063],"kanto-electrode":[101,26,35000,257],"kanto-jynx":[124,26,7000,52],"kanto-magneton":[82,26,7000,52],"kanto-mr-mime":[122,36,20000,147],"kanto-dodrio":[85,26,7000,52],"kanto-venomoth":[49,26,7000,52],"kanto-seadra":[117,30,12000,89],"kanto-tentacruel":[73,36,102000,748],"kanto-seaking":[119,28,9200,68],"kanto-victreebel":[71,34,87000,638],"kanto-vileplume":[45,30,60000,440],"kanto-dewgong":[87,30,12000,89],"kanto-venusaur":[3,41,290000,2125],"kanto-golduck":[55,30,60000,440],"kanto-weezing":[110,30,60000,440],"kanto-pidgeot":[18,36,20000,147],"kanto-hypno":[97,38,118000,865],"kanto-slowbro":[80,34,87000,638],"kanto-blastoise":[9,41,290000,2125],"kanto-charizard":[6,41,290000,2125],"kanto-machamp":[68,34,87000,638],"kanto-flareon":[136,41,145000,1063],"kanto-magmar":[126,41,145000,1063],"kanto-ninetales":[38,34,87000,638],"kanto-poliwrath":[62,38,118000,865],"kanto-kabutops":[141,45,174000,1276],"kanto-muk":[89,38,118000,865],"kanto-omastar":[139,45,174000,1276],"kanto-rapidash":[78,34,87000,638],"kanto-cloyster":[91,41,145000,1063],"kanto-exeggutor":[103,41,145000,1063],"kanto-lapras":[131,49,207000,1517],"kanto-starmie":[121,41,290000,2125],"kanto-alakazam":[65,41,290000,2125],"kanto-arcanine":[59,49,413000,3027],"kanto-golem":[76,49,207000,1517],"kanto-snorlax":[143,49,413000,3027],"kanto-gengar":[94,45,349000,2558],"kanto-rhydon":[112,49,207000,1517],"kanto-aerodactyl":[142,50,184200000,1349451],"kanto-dragonite":[149,50,430000,3151],"johto-phanpy":[231,30,45000,331],"johto-teddiursa":[216,30,45000,331],"johto-dunsparce":[206,65,72000,528],"johto-sentret":[161,30,45000,331],"johto-hoppip":[187,15,45000,331],"johto-hoothoot":[163,30,45000,331],"johto-unown":[201,65,45000,331],"johto-cleffa":[173,15,45000,331],"johto-igglybuff":[174,15,45000,331],"johto-mareep":[179,15,45000,331],"johto-pichu":[172,15,45000,331],"johto-slugma":[218,30,45000,331],"johto-togepi":[175,30,45000,331],"johto-tyrogue":[236,30,45000,331],"johto-ledyba":[165,30,45000,331],"johto-spinarak":[167,30,45000,331],"johto-larvitar":[246,15,70000,514],"johto-cyndaquil":[155,15,70000,514],"johto-remoraid":[223,30,45000,331],"johto-smoochum":[238,30,45000,331],"johto-aipom":[190,65,45000,331],"johto-heracross":[214,65,724000,5305],"johto-pineco":[204,30,45000,331],"johto-chikorita":[152,15,70000,514],"johto-snubbull":[209,30,45000,331],"johto-totodile":[158,15,70000,514],"johto-yanma":[193,65,72000,528],"johto-houndour":[228,30,45000,331],"johto-miltank":[241,65,362000,2653],"johto-stantler":[234,65,72000,528],"johto-sunkern":[191,30,45000,331],"johto-shuckle":[213,65,72000,528],"johto-wooper":[194,30,45000,331],"johto-marill":[183,30,45000,331],"johto-steelix":[208,65,362000,2653],"johto-elekid":[239,30,45000,331],"johto-magby":[240,30,45000,331],"johto-quilava":[156,30,70000,514],"johto-togetic":[176,65,72000,528],"johto-flaaffy":[180,30,45000,331],"johto-furret":[162,65,72000,528],"johto-mantine":[226,65,72000,528],"johto-wobbuffet":[202,65,72000,528],"johto-bayleef":[153,30,70000,514],"johto-natu":[177,30,45000,331],"johto-smeargle":[235,65,45000,331],"johto-skiploom":[188,30,45000,331],"johto-sunflora":[192,65,72000,528],"johto-croconaw":[159,30,70000,514],"johto-ledian":[166,65,72000,528],"johto-azumarill":[184,65,72000,528],"johto-chinchou":[170,30,45000,331],"johto-delibird":[225,65,45000,331],"johto-sneasel":[215,65,72000,528],"johto-swinub":[220,30,45000,331],"johto-gligar":[207,65,72000,528],"johto-corsola":[222,65,72000,528],"johto-hitmontop":[237,65,72000,528],"johto-noctowl":[164,65,72000,528],"johto-quagsire":[195,65,72000,528],"johto-espeon":[196,65,724000,5305],"johto-murkrow":[198,65,72000,528],"johto-umbreon":[197,65,362000,2653],"johto-ariados":[168,65,72000,528],"johto-skarmory":[227,65,72000,528],"johto-sudowoodo":[185,65,72000,528],"johto-granbull":[210,65,72000,528],"johto-slowking":[199,65,362000,2653],"johto-octillery":[224,65,362000,2653],"johto-houndoom":[229,65,362000,2653],"johto-xatu":[178,65,72000,528],"johto-donphan":[232,65,362000,2653],"johto-misdreavus":[200,65,72000,528],"johto-lanturn":[171,65,72000,528],"johto-jumpluff":[189,65,72000,528],"johto-girafarig":[203,65,72000,528],"johto-pupitar":[247,30,70000,514],"johto-forretress":[205,65,72000,528],"johto-ursaring":[217,65,362000,2653],"johto-ampharos":[181,65,362000,2653],"johto-feraligatr":[160,65,724000,5305],"johto-porygon2":[233,65,362000,2653],"johto-piloswine":[221,65,72000,528],"johto-bellossom":[182,65,362000,2653],"johto-meganium":[154,65,724000,5305],"johto-qwilfish":[211,65,72000,528],"johto-crobat":[169,65,724000,5305],"johto-typhlosion":[157,65,724000,5305],"johto-magcargo":[219,65,72000,528],"johto-politoed":[186,65,362000,2653],"johto-blissey":[242,65,362000,2653],"johto-kingdra":[230,65,724000,5305],"johto-scizor":[212,65,724000,5305],"johto-tyranitar":[248,65,724000,5305],"boreal-bidoof":[399,30,90000,660],"boreal-starly":[396,15,90000,660],"boreal-kricketot":[401,30,90000,660],"boreal-mime-jr":[439,30,90000,660],"boreal-budew":[406,15,90000,660],"boreal-chimchar":[390,15,135000,990],"boreal-piplup":[393,15,135000,990],"boreal-turtwig":[387,15,135000,990],"boreal-cranidos":[408,30,90000,660],"boreal-buizel":[418,30,90000,660],"boreal-shieldon":[410,30,90000,660],"boreal-pachirisu":[417,75,96000,704],"boreal-shellos":[422,30,90000,660],"boreal-buneary":[427,30,90000,660],"boreal-burmy":[412,30,90000,660],"boreal-cherubi":[420,30,90000,660],"boreal-combee":[415,30,90000,660],"boreal-kricketune":[402,75,96000,704],"boreal-drifloon":[425,30,90000,660],"boreal-rotom":[479,75,96000,704],"boreal-monferno":[391,30,135000,990],"boreal-prinplup":[394,30,135000,990],"boreal-gible":[443,15,135000,990],"boreal-grotle":[388,30,135000,990],"boreal-bronzor":[436,30,90000,660],"boreal-chingling":[433,30,90000,660],"boreal-stunky":[434,30,90000,660],"boreal-staravia":[397,30,90000,660],"boreal-bibarel":[400,75,96000,704],"boreal-luxio":[404,30,90000,660],"boreal-lopunny":[428,75,481000,3525],"boreal-mothim":[414,75,96000,704],"boreal-wormadam":[413,75,96000,704],"boreal-bonsly":[438,30,90000,660],"boreal-vespiquen":[416,75,481000,3525],"boreal-happiny":[440,15,90000,660],"boreal-shinx":[403,15,90000,660],"boreal-munchlax":[446,30,90000,660],"boreal-spiritomb":[442,75,481000,3525],"boreal-gabite":[444,30,135000,990],"boreal-cherrim":[421,75,96000,704],"boreal-floatzel":[419,75,481000,3525],"boreal-croagunk":[453,30,90000,660],"boreal-drifblim":[426,75,481000,3525],"boreal-carnivine":[455,75,96000,704],"boreal-finneon":[456,30,90000,660],"boreal-glameow":[431,30,90000,660],"boreal-hippopotas":[449,30,90000,660],"boreal-skorupi":[451,30,90000,660],"boreal-bastiodon":[411,75,481000,3525],"boreal-gastrodon":[423,75,481000,3525],"boreal-luxray":[405,75,481000,3525],"boreal-rampardos":[409,75,481000,3525],"boreal-riolu":[447,30,135000,990],"boreal-skuntank":[435,75,481000,3525],"boreal-lumineon":[457,75,96000,704],"boreal-probopass":[476,75,481000,3525],"boreal-torterra":[389,75,962000,7049],"boreal-bronzong":[437,75,481000,3525],"boreal-staraptor":[398,75,481000,3525],"boreal-infernape":[392,75,962000,7049],"boreal-toxicroak":[454,75,481000,3525],"boreal-drapion":[452,75,481000,3525],"boreal-purugly":[432,75,96000,704],"boreal-froslass":[478,75,481000,3525],"boreal-snover":[459,30,90000,660],"boreal-magnezone":[462,75,962000,7049],"boreal-mamoswine":[473,75,962000,7049],"boreal-weavile":[461,75,481000,3525],"boreal-lucario":[448,75,962000,7049],"boreal-empoleon":[395,75,962000,7049],"boreal-glaceon":[471,75,481000,3525],"boreal-abomasnow":[460,75,481000,3525],"boreal-chatot":[441,75,96000,704],"boreal-ambipom":[424,75,481000,3525],"boreal-leafeon":[470,75,481000,3525],"boreal-electivire":[466,75,962000,7049],"boreal-tangrowth":[465,75,962000,7049],"boreal-lickilicky":[463,75,481000,3525],"boreal-togekiss":[468,75,962000,7049],"boreal-hippowdon":[450,75,481000,3525],"boreal-mantyke":[458,30,90000,660],"boreal-gallade":[475,75,962000,7049],"boreal-roserade":[407,75,481000,3525],"boreal-gliscor":[472,75,481000,3525],"boreal-honchkrow":[430,75,481000,3525],"boreal-porygon-z":[474,75,962000,7049],"boreal-yanmega":[469,75,481000,3525],"boreal-dusknoir":[477,75,481000,3525],"boreal-mismagius":[429,75,481000,3525],"boreal-rhyperior":[464,75,962000,7049],"boreal-magmortar":[467,75,962000,7049],"boreal-garchomp":[445,75,962000,7049],"outland-east":[208,75,481000,3525],"outland-north":[154,75,962000,7049],"outland-south":[157,75,962000,7049],"outland-feraligatr":[160,75,962000,7049],"outland-blastoise":[9,75,962000,7049],"outland-gyarados":[130,75,962000,7049],"outland-mantine":[226,75,96000,704],"outland-pinsir":[127,75,481000,3525],"outland-scyther":[123,75,481000,3525],"outland-heracross":[214,75,962000,7049],"outland-parasect":[47,75,96000,704],"outland-girafarig":[203,75,96000,704],"outland-xatu":[178,75,96000,704],"outland-alakazam":[65,75,962000,7049],"outland-hypno":[97,75,481000,3525],"outland-meganium":[154,75,962000,7049],"outland-venusaur":[3,75,962000,7049],"outland-remoraid":[223,75,45000,331],"outland-octillery":[224,75,481000,3525],"outland-corsola":[222,75,96000,704],"outland-seadra":[117,75,96000,704],"outland-kingdra":[230,75,962000,7049],"outland-charmeleon":[5,75,96000,704],"outland-magby":[240,75,45000,331],"outland-magmar":[126,75,481000,3525],"outland-arcanine":[59,75,962000,7049],"outland-charizard":[6,75,962000,7049],"outland-magnemite":[81,75,43000,316],"outland-magneton":[82,75,96000,704],"outland-electrode":[101,75,481000,3525],"outland-elekid":[239,75,45000,331],"outland-electabuzz":[125,75,481000,3525],"outland-golem":[76,75,481000,3525],"outland-rhydon":[112,75,481000,3525],"outland-pupitar":[247,75,96000,704],"outland-steelix":[208,75,481000,3525],"outland-gengar":[94,75,962000,7049],"outland-misdreavus":[200,75,96000,704],"outland-murkrow":[198,75,96000,704],"outland-hitmonchan":[107,75,96000,704],"outland-hitmonlee":[106,75,96000,704],"outland-hitmontop":[237,75,96000,704],"outland-nidoking":[34,75,481000,3525],"outland-nidoqueen":[31,75,481000,3525],"outland-donphan":[232,75,481000,3525],"outland-sandslash":[28,75,96000,704],"outland-marowak":[105,75,96000,704],"outland-skarmory":[227,75,96000,704],"outland-noctowl":[164,75,96000,704],"outland-pidgeot":[18,75,96000,704],"outland-raichu":[26,75,96000,704],"outland-ampharos":[181,75,481000,3525],"outland-miltank":[241,75,481000,3525],"outland-wigglytuff":[40,75,96000,704],"outland-granbull":[210,75,96000,704],"outland-typhlosion":[157,75,962000,7049],"outland-piloswine":[221,75,96000,704],"outland-jynx":[124,75,96000,704],"outland-dewgong":[87,75,96000,704],"outland-cloyster":[91,75,481000,3525],"outland-dragonair":[148,75,96000,704],"outland-crobat":[169,75,962000,7049],"frontier-300-normal":[217,50,215000,1576],"frontier-300-fire":[126,50,215000,1576],"frontier-300-water":[319,50,90000,660],"frontier-300-grass":[103,50,215000,1576],"frontier-300-electric":[125,50,215000,1576],"frontier-300-ice":[124,50,43000,316],"frontier-300-fighting":[67,50,43000,316],"frontier-300-poison":[34,50,215000,1576],"frontier-300-ground":[75,50,43000,316],"frontier-300-flying":[123,50,215000,1576],"frontier-300-psychic":[64,50,43000,316],"frontier-300-bug":[205,50,45000,331],"frontier-300-rock":[247,50,70000,514],"frontier-300-ghost":[93,50,43000,316],"frontier-300-dragon":[372,50,135000,990],"frontier-300-dark":[359,50,90000,660],"frontier-300-steel":[375,50,135000,990],"frontier-300-fairy":[184,50,45000,331],"frontier-320-normal":[264,50,90000,660],"frontier-320-fire":[157,50,430000,3151],"frontier-320-water":[171,50,45000,331],"frontier-320-grass":[272,50,215000,1576],"frontier-320-electric":[82,50,43000,316],"frontier-320-ice":[91,50,215000,1576],"frontier-320-fighting":[237,50,45000,331],"frontier-320-poison":[89,50,215000,1576],"frontier-320-ground":[51,50,43000,316],"frontier-320-flying":[85,50,43000,316],"frontier-320-psychic":[80,50,215000,1576],"frontier-320-bug":[49,50,43000,316],"frontier-320-rock":[141,50,215000,1576],"frontier-320-ghost":[200,50,45000,331],"frontier-320-dragon":[334,50,215000,1576],"frontier-320-dark":[332,50,90000,660],"frontier-320-steel":[205,50,45000,331],"frontier-320-fairy":[210,50,45000,331],"frontier-340-normal":[335,50,90000,660],"frontier-340-fire":[38,50,215000,1576],"frontier-340-water":[134,50,215000,1576],"frontier-340-grass":[71,50,215000,1576],"frontier-340-electric":[310,50,90000,660],"frontier-340-ice":[362,50,215000,1576],"frontier-340-fighting":[286,50,90000,660],"frontier-340-poison":[110,50,215000,1576],"frontier-340-ground":[195,50,45000,331],"frontier-340-flying":[227,50,45000,331],"frontier-340-psychic":[65,50,430000,3151],"frontier-340-bug":[127,50,215000,1576],"frontier-340-rock":[139,50,215000,1576],"frontier-340-ghost":[354,50,90000,660],"frontier-340-dragon":[330,50,430000,3151],"frontier-340-dark":[319,50,90000,660],"frontier-340-steel":[208,50,215000,1576],"frontier-340-fairy":[184,50,45000,331],"frontier-360-normal":[128,50,215000,1576],"frontier-360-fire":[257,50,430000,3151],"frontier-360-water":[260,50,430000,3151],"frontier-360-grass":[154,50,430000,3151],"frontier-360-electric":[26,50,43000,316],"frontier-360-ice":[365,50,215000,1576],"frontier-360-fighting":[297,50,90000,660],"frontier-360-poison":[169,50,430000,3151],"frontier-360-ground":[112,50,215000,1576],"frontier-360-flying":[130,50,430000,3151],"frontier-360-psychic":[121,50,430000,3151],"frontier-360-bug":[214,50,430000,3151],"frontier-360-rock":[306,50,215000,1576],"frontier-360-ghost":[356,50,90000,660],"frontier-360-dragon":[230,50,430000,3151],"frontier-360-dark":[229,50,215000,1576],"frontier-360-steel":[82,50,43000,316],"frontier-360-fairy":[36,50,43000,316],"frontier-380-normal":[143,50,430000,3151],"frontier-380-fire":[59,50,430000,3151],"frontier-380-water":[350,50,430000,3151],"frontier-380-grass":[254,50,430000,3151],"frontier-380-electric":[181,50,215000,1576],"frontier-380-ice":[131,50,215000,1576],"frontier-380-fighting":[68,50,215000,1576],"frontier-380-poison":[3,50,430000,3151],"frontier-380-ground":[232,50,215000,1576],"frontier-380-flying":[142,50,184200000,1349451],"frontier-380-psychic":[196,50,430000,3151],"frontier-380-bug":[212,50,430000,3151],"frontier-380-rock":[248,50,430000,3151],"frontier-380-ghost":[94,50,430000,3151],"frontier-380-dragon":[373,50,430000,3151],"frontier-380-dark":[197,50,215000,1576],"frontier-380-steel":[376,50,430000,3151],"frontier-380-fairy":[282,50,430000,3151],"orre-venusaur-mega":[3,90,1381000,10118],"orre-sceptile-mega":[254,90,1381000,10118],"orre-beedrill-mega":[15,90,138000,1012],"orre-pinsir-mega":[127,90,690000,5056],"orre-scizor-mega":[212,90,1381000,10118],"orre-blastoise-mega":[9,90,1381000,10118],"orre-swampert-mega":[260,90,1381000,10118],"orre-gyarados-mega":[130,90,1381000,10118],"orre-sharpedo-mega":[319,90,138000,1012],"orre-slowbro-mega":[80,90,690000,5056],"orre-tyranitar-mega":[248,90,1381000,10118],"orre-aggron-mega":[306,90,690000,5056],"orre-steelix-mega":[208,90,690000,5056],"orre-camerupt-mega":[323,90,138000,1012],"orre-ampharos-mega":[181,90,690000,5056],"orre-manectric-mega":[310,90,138000,1012],"orre-metagross-mega":[376,90,1381000,10118],"orre-glalie-mega":[362,90,690000,5056],"orre-sableye-mega":[302,90,138000,1012],"orre-mawile-mega":[303,90,138000,1012],"orre-absol-mega":[359,90,138000,1012],"orre-alakazam-mega":[65,90,1381000,10118],"orre-gardevoir-mega":[282,90,1381000,10118],"orre-charizard-mega-x":[6,90,1381000,10118],"orre-charizard-mega-y":[6,90,1381000,10118],"orre-blaziken-mega":[257,90,1381000,10118],"orre-medicham-mega":[308,90,138000,1012],"orre-heracross-mega":[214,90,1381000,10118],"orre-kangaskhan-mega":[115,90,690000,5056],"orre-gengar-mega":[94,90,1381000,10118],"orre-banette-mega":[354,90,138000,1012],"orre-houndoom-mega":[229,90,690000,5056],"orre-aerodactyl-mega":[142,90,184200000,1349451],"orre-salamence-mega":[373,90,1381000,10118],"orre-altaria-mega":[334,90,690000,5056],"orre-pidgeot-mega":[18,90,138000,1012],"nightmare-scizor":[212,90,1381000,10118],"nightmare-sceptile":[254,90,1381000,10118],"nightmare-crobat":[169,90,1381000,10118],"nightmare-nidoking":[34,90,690000,5056],"nightmare-gengar":[94,90,1381000,10118],"nightmare-dusclops":[356,90,138000,1012],"nightmare-absol":[359,90,138000,1012],"nightmare-umbreon":[197,90,690000,5056],"nightmare-alakazam":[65,90,1381000,10118],"nightmare-espeon":[196,90,1381000,10118],"nightmare-ampharos":[181,90,690000,5056],"nightmare-jolteon":[135,90,1381000,10118],"nightmare-charizard":[6,90,1381000,10118],"nightmare-ninetales":[38,90,690000,5056],"nightmare-houndoom":[229,90,690000,5056],"nightmare-mightyena":[262,90,138000,1012],"nightmare-gyarados":[130,90,1381000,10118],"nightmare-milotic":[350,90,1381000,10118],"nightmare-lapras":[131,90,690000,5056],"nightmare-kingdra":[230,90,1381000,10118],"nightmare-swampert":[260,90,1381000,10118],"nightmare-vaporeon":[134,90,690000,5056],"nightmare-dragonite":[149,90,1381000,10118],"nightmare-salamence":[373,90,1381000,10118],"nightmare-flygon":[330,90,1381000,10118],"nightmare-dragonair":[148,90,138000,1012],"nightmare-tyranitar":[248,90,1381000,10118],"nightmare-steelix":[208,90,690000,5056],"nightmare-aerodactyl":[142,90,184200000,1349451],"nightmare-metagross":[376,90,1381000,10118],"castelo-viridian":[137,50,20592000,150858],"castelo-cerulean":[137,50,20592000,150858],"castelo-pewter":[137,50,20592000,150858],"castelo-vermilion":[137,50,20592000,150858],"castelo-celadon":[137,50,20592000,150858],"castelo-fuchsia":[137,50,20592000,150858],"castelo-saffron":[137,50,20592000,150858],"castelo-cinnabar":[137,50,20592000,150858],"castelo-viridian-campo":[351,50,90000,660],"castelo-cerulean-campo":[235,50,45000,331],"castelo-pewter-campo":[327,50,90000,660],"castelo-vermilion-campo":[83,50,19000,140],"castelo-celadon-campo":[137,50,20592000,150858],"castelo-fuchsia-campo":[335,50,90000,660],"castelo-saffron-campo":[201,50,45000,331],"castelo-cinnabar-campo":[132,50,19000,140],"castelo-violet-campo":[201,50,45000,331],"castelo-azalea-campo":[83,50,19000,140],"castelo-goldenrod-campo":[137,50,20592000,150858],"castelo-ecruteak-campo":[132,50,19000,140],"castelo-cianwood-campo":[335,50,90000,660],"castelo-olivine-campo":[235,50,45000,331],"castelo-mahogany-campo":[351,50,90000,660],"castelo-blackthorn-campo":[327,50,90000,660]}} /* CAPTURE_DATA_END */;

    // ==== src/tiers/common.js ====
    // Tiers e recomendações: constantes, dados do guia e selos de tier compartilhados pelo mercado, mapa e ficha.
    const STORAGE_KEY = 'pokeafk-market-filtros:v1';
    const NATURES = [
      'Adamant', 'Bashful', 'Bold', 'Brave', 'Calm', 'Careful', 'Docile',
      'Gentle', 'Hardy', 'Hasty', 'Impish', 'Jolly', 'Lax', 'Lonely', 'Mild',
      'Modest', 'Naive', 'Naughty', 'Quiet', 'Quirky', 'Rash', 'Relaxed',
      'Sassy', 'Serious', 'Timid',
    ];
    const STATS = [
      ['hp', 'HP', 'HP'], ['atk', 'Atq', 'ATQ'], ['def', 'Def', 'DEF'],
      ['spa', 'Atq. Esp.', 'AT.E'], ['spd', 'Def. Esp.', 'DF.E'], ['spe', 'Vel', 'VEL'],
    ];
    const STAT_KEYS = new Map(STATS.map(([stat, , label]) => [label, stat]));
    const STAT_LABELS = new Map(STATS.map(([stat, label]) => [stat, label]));
    function statKeyFromLabel(text) {
      return STAT_KEYS.get(String(text ?? '').toUpperCase().replace(/[^A-Z.]+/g, ''));
    }
    // Nature chart: rows are the raised stat, columns the lowered one; the diagonal is neutral.
    const NATURE_STATS = ['atk', 'def', 'spa', 'spd', 'spe'];
    const NATURE_CHART = [
      ['Hardy', 'Lonely', 'Adamant', 'Naughty', 'Brave'],
      ['Bold', 'Docile', 'Impish', 'Lax', 'Relaxed'],
      ['Modest', 'Mild', 'Bashful', 'Rash', 'Quiet'],
      ['Calm', 'Gentle', 'Careful', 'Quirky', 'Sassy'],
      ['Timid', 'Hasty', 'Jolly', 'Naive', 'Serious'],
    ];
    const NATURE_EFFECTS = new Map(NATURE_CHART.flatMap((row, up) =>
      row.map((nature, down) => [nature, { up: NATURE_STATS[up], down: NATURE_STATS[down] }])));
    function natureEffect(nature) {
      const effect = NATURE_EFFECTS.get(nature);
      if (!effect) return '';
      if (effect.up === effect.down) return 'neutra';
      return `+${STAT_LABELS.get(effect.up)} −${STAT_LABELS.get(effect.down)}`;
    }
    function natureWithEffect(nature) {
      const effect = natureEffect(nature);
      return effect ? `${nature} (${effect})` : nature;
    }
    const ROLES = {
      physical: 'Físico', special: 'Especial', mixed: 'Misto', support: 'Suporte',
    };
    const RANK_PAGE_SIZE = 10;
    const PRIORITY_IV = 28;
    const TIERS = ['S', 'A', 'B', 'C', 'D'];
    // Legendary and mythical Pokémon from generations 1–4.
    const LEGENDARY_DEX = new Set([
      144, 145, 146, 150, 151, 243, 244, 245, 249, 250, 251,
      377, 378, 379, 380, 381, 382, 383, 384, 385, 386,
      480, 481, 482, 483, 484, 485, 486, 487, 488, 489, 490, 491, 492, 493,
    ]);
    const CATEGORIES = { normal: 'Espécies normais', special: 'Lendários e Megas', all: 'Todas' };
    function profileCategory(profile) {
      return profile.isMega || LEGENDARY_DEX.has(Number(profile.id)) ? 'special' : 'normal';
    }
    // Three tier lists (pedido do usuário, 2026-12-02): the hunt (XP per hour, several wild ones at once),
    // a single-target boss (damage per second) and a competitive duel.
    const MODES = {
      pve: { label: 'Hunt (XP e ₽/h)', short: 'Hunt', tiny: 'H', title: 'Hunt' },
      boss: { label: 'Boss (dano)', short: 'Boss', tiny: 'B', title: 'Boss' },
      pvp: { label: 'Competitivo', short: 'Comp', tiny: 'C', title: 'Competitivo' },
    };
    const MODE_KEY = 'pokeafk-market-filtros:mode';
    function readMode() {
      try {
        const saved = localStorage.getItem(MODE_KEY);
        return saved in MODES ? saved : 'pve';
      } catch {
        return 'pve';
      }
    }
    function saveMode(mode) {
      try {
        localStorage.setItem(MODE_KEY, mode);
      } catch {
        // The choice only lasts for this page when storage is blocked.
      }
    }
    function rated(profile, mode) {
      return Boolean(profile?.[mode]?.tier) && Number.isFinite(profile[mode].score);
    }
    const rankedProfiles = Object.values(MARKET_GUIDE?.profiles ?? {})
      .filter(profile => rated(profile, 'pve') && rated(profile, 'pvp'))
      .map(profile => ({ ...profile, category: profileCategory(profile) }));
    const scoreFormat = new Intl.NumberFormat('pt-BR', { maximumFractionDigits: 1 });
    const TIER_BADGE = 'pafk-tier-badge';

    // Best final evolution (megas excluded) that represents a dex number in the market lists.
    function speciesRating(dex, mode) {
      const mapped = MARKET_GUIDE?.species?.[Number(dex)];
      return (mapped?.finals ?? []).map(id => MARKET_GUIDE.profiles[id])
        .filter(profile => rated(profile, mode))
        .sort((left, right) => right[mode].score - left[mode].score)[0] ?? null;
    }

    // General list (pedido do usuário, 2026-12-03): the average of the three scores, shown first in the badge.
    const GENERAL = { short: 'Geral', tiny: 'G', title: 'Geral (média das três)' };
    const TIER_MODES = Object.keys(MODES);
    function tierSegment(mode, tier, showMode = true, compact = false) {
      const segment = document.createElement('span');
      segment.className = 'pafk-tier-seg';
      segment.dataset.tier = tier;
      const info = MODES[mode] ?? GENERAL;
      segment.innerHTML = `${showMode ? `<small>${compact ? info.tiny : info.short}</small>` : ''}<b>${tier}</b>`;
      return segment;
    }

    function createTierBadge(dex, modes = ['general', ...TIER_MODES], compact = false) {
      const ratings = modes.map(mode => [mode, speciesRating(dex, mode)]).filter(([, profile]) => profile);
      if (!ratings.length) return null;
      const badge = document.createElement('span');
      badge.className = TIER_BADGE;
      badge.dataset.dex = String(dex);
      if (compact) badge.dataset.compact = '1';
      badge.title = ratings.map(([mode, profile]) => {
        const reference = String(profile.id) === String(dex) ? '' : ` (${profile.name})`;
        return `${(MODES[mode] ?? GENERAL).title}: tier ${profile[mode].tier}, nota ${scoreFormat.format(profile[mode].score)}${reference}`;
      }).join(' · ');
      badge.setAttribute('aria-label', badge.title);
      badge.append(...ratings.map(([mode, profile]) => tierSegment(mode, profile[mode].tier, true, compact)));
      return badge;
    }

    function placeTierBadge(host, dex, modes, compact = false) {
      if (!host || !dex) return;
      const current = host.querySelector(`:scope > .${TIER_BADGE}`);
      if (current?.dataset.dex === String(dex) && Boolean(current.dataset.compact) === Boolean(compact)) return;
      current?.remove();
      const badge = createTierBadge(dex, modes, compact);
      if (!badge) return;
      badge.dataset.pafk = '';
      host.append(badge);
    }

    function dexFromAsset(url) {
      return String(url ?? '').match(/\/assets\/mon\/(?:icon|front)\/(\d+)\.png/)?.[1];
    }

    // MAPA window: hunt list rows and the card of the selected hunt (the map itself is a canvas).

    // PvE: the hunts a build is best at (profile.pve.targets, from rank-pokemon.mjs favorableTargets).
    const HUNT_TYPE_NAMES = { normal: 'Normal', fighting: 'Lutador', flying: 'Voador', poison: 'Venenoso', ground: 'Terrestre', rock: 'Pedra', bug: 'Inseto', ghost: 'Fantasma', steel: 'Aço', fire: 'Fogo', water: 'Água', grass: 'Planta', electric: 'Elétrico', psychic: 'Psíquico', ice: 'Gelo', dragon: 'Dragão', dark: 'Sombrio', fairy: 'Fada' };
    function huntTargetsText(build) {
      if (!build?.targets?.length) return '';
      return build.targets.map(target => target.types.map(type => HUNT_TYPE_NAMES[type] ?? type).join('/')).join(', ');
    }

    // ==== src/tiers/badges.js ====
    // Selos de tier e de captura no MAPA, selo na ficha do Pokémon e a seção "Moveset recomendado" da ficha.

    // CAPTURE.hunts carries the exact VIP average Ultra Balls from the game's capture calculator
    // (meanCaptureBalls in modelo/capture.mjs); the margin formula remains as fallback.
    const captureCount = new Intl.NumberFormat('pt-BR');
    const captureCompactDecimal = new Intl.NumberFormat('pt-BR', { maximumFractionDigits: 1 });

    function compactBallCount(value, threshold = 10000) {
      if (value >= 1e6) return `${captureCompactDecimal.format(value / 1e6)}M`;
      if (value >= threshold) return `${Math.round(value / 1000)}k`;
      return captureCount.format(value);
    }

    function createCaptureSegment(huntId, level, price, name, precomputedAverage, variant = 'row') {
      const ultra = CAPTURE.ultraBallValue;
      const average = precomputedAverage ?? Math.max(1, Math.round(price / ultra));
      const guaranteed = Math.ceil(CAPTURE.certainAt * price / ultra);
      const averageLabel = `${captureCount.format(average)} Ultra Ball${average === 1 ? '' : 's'}`;

      const segment = document.createElement('span');
      segment.className = 'pafk-tier-seg pafk-catch-seg';
      segment.dataset.hunt = `${huntId}:${variant}`;
      segment.innerHTML = '<img src="/assets/ui/hud-icons/26-ultra-ball.png" alt=""><b></b>';
      segment.querySelector('b').textContent = variant === 'card'
        ? `~${compactBallCount(average, 100000)} Ultra`
        : `~${compactBallCount(average)}`;
      segment.title = `Em média, ${averageLabel} para capturar ${name || 'o Pokémon principal'} comum (Nv. ${level} ao capturar). `
        + 'Estimativa com VIP, começando com Sorte acumulada zero e sem bônus. '
        + `Captura garantida com até ${captureCount.format(guaranteed)} Ultra Ball${guaranteed === 1 ? '' : 's'} com VIP. `
        + 'Cada selvagem derrotado aceita uma bola.';
      segment.setAttribute('aria-label', segment.title);
      return segment;
    }

    // Compact single-line badges in the MAPA: in list rows (.mx-row-main) with 1-letter tier labels and
    // icon-only ball count so every row stays slim; in the selected card (.mx-card) as a full-width bar
    // right below .mx-card-in so .mx-card-txt stays aligned with the sprite and saves vertical space.
    function populateMapLine(line, dex, huntId, name, variant) {
      placeTierBadge(line, dex, TIER_MODES, variant === 'row');
      const entry = CAPTURE.hunts[huntId];
      const current = line.querySelector(':scope > .pafk-catch-seg');
      if (!entry || String(entry[0]) !== String(dex)) {
        current?.remove();
        return;
      }
      const key = `${huntId}:${variant}`;
      if (current?.dataset.hunt === key) return;
      current?.remove();
      const [, level, price, average] = entry;
      line.append(createCaptureSegment(huntId, level, price, name, average, variant));
    }

    function placeMapRowBadges(host, dex, huntId) {
      if (!host || !dex) return;
      let line = host.querySelector(':scope > .pafk-map-line');
      if (!line) {
        line = document.createElement('span');
        line.className = 'pafk-map-line is-row';
        line.dataset.pafk = '';
        host.append(line);
      } else {
        line.classList.add('is-row');
      }
      const name = host.querySelector('strong')?.firstChild?.textContent.trim() ?? '';
      populateMapLine(line, dex, huntId, name, 'row');
    }

    function placeMapCardBadges(card, dex, huntId) {
      if (!card) return;
      // Clean up any legacy placement inside .mx-card-txt.
      card.querySelector('.mx-card-txt > .pafk-map-line')?.remove();
      const cardIn = card.querySelector(':scope > .mx-card-in');
      const existing = card.querySelector(':scope > .pafk-map-line');
      if (!cardIn || !dex) {
        existing?.remove();
        return;
      }
      let line = existing;
      if (!line) {
        line = document.createElement('div');
        line.className = 'pafk-map-line is-card';
        line.dataset.pafk = '';
        cardIn.after(line);
      } else {
        line.classList.add('is-card');
        if (cardIn.nextElementSibling !== line) cardIn.after(line);
      }
      const name = cardIn.querySelector('.mx-card-txt strong')?.firstChild?.textContent.trim() ?? '';
      populateMapLine(line, dex, huntId, name, 'card');
    }

    function decorateMap() {
      for (const row of document.querySelectorAll('.modal .mx-row[data-hunt]')) {
        placeMapRowBadges(row.querySelector('.mx-row-main'), dexFromAsset(row.querySelector('.icon')?.style.backgroundImage), row.dataset.hunt);
      }
      // The card has no hunt id; it shows the hunt selected in the list.
      const selected = document.querySelector('.modal .mx-row.sel[data-hunt]')?.dataset.hunt;
      for (const card of document.querySelectorAll('.modal .mx-card')) {
        placeMapCardBadges(card, dexFromAsset(card.querySelector('.mx-card-art img')?.getAttribute('src')), selected);
      }
    }

    function moveKey(name) {
      return String(name).toLowerCase().normalize('NFD').replace(/[^a-z0-9]/g, '');
    }

    const sheetReference = new Map();

    function sheetCandidates(dex) {
      const mapped = MARKET_GUIDE?.species?.[Number(dex)];
      return [...(mapped?.finals ?? []), ...(mapped?.variants ?? [])]
        .map(id => MARKET_GUIDE.profiles[id])
        .filter(profile => rated(profile, 'pve') && rated(profile, 'pvp'));
    }

    function sheetColumn(profile, mode, known) {
      const build = profile[mode];
      const column = document.createElement('div');
      column.className = 'pafk-sheet-col';
      const head = document.createElement('div');
      head.className = 'pafk-sheet-title';
      const title = document.createElement('strong');
      title.textContent = MODES[mode].label;
      const badge = document.createElement('span');
      badge.className = TIER_BADGE;
      badge.append(tierSegment(mode, build.tier, false));
      const score = document.createElement('span');
      score.textContent = `nota ${scoreFormat.format(build.score)}`;
      if (build.note) score.title = build.note;
      const learnedCount = document.createElement('span');
      learnedCount.className = 'pafk-sheet-sum';
      head.append(title, badge, score, learnedCount);

      const list = document.createElement('ul');
      list.className = 'pafk-sheet-moves';
      let learned = 0;
      const fillers = new Set(build.fillers ?? []);
      const altText = build.alts?.length ? ' Outras opções: ' + build.alts.map(alt => `${alt.name} (${alt.reason})`).join(', ') + '.' : '';
      for (const name of build.moves) {
        const item = document.createElement('li');
        const has = known.has(moveKey(name));
        const isFiller = fillers.has(name);
        if (has) learned++;
        item.className = [has ? 'is-known' : '', isFiller ? 'is-filler' : ''].filter(Boolean).join(' ');
        item.textContent = name;
        item.title = [
          has ? 'Este Pokémon já conhece.' : '',
          isFiller ? 'Opcional (filler): quase não muda a nota.' + altText : '',
        ].filter(Boolean).join(' ');
        list.append(item);
      }
      learnedCount.textContent = `✓ ${learned}/${build.moves.length}`;
      learnedCount.title = `${learned} de ${build.moves.length} golpes que este Pokémon já conhece`;
      const nature = document.createElement('p');
      const [best, ...others] = build.natures ?? [];
      nature.innerHTML = '<span>Natureza</span> <b></b>';
      nature.querySelector('b').textContent = best ? natureWithEffect(best) : '—';
      if (others.length) nature.title = `Também servem: ${others.map(natureWithEffect).join(', ')}`;
      const ivs = document.createElement('p');
      ivs.innerHTML = '<span>IVs</span> <b></b>';
      ivs.querySelector('b').textContent = priorityText(build) || '—';
      const huntText = huntTargetsText(build);
      const hunt = document.createElement('p');
      hunt.innerHTML = '<span>Caçar contra</span> <b></b>';
      hunt.querySelector('b').textContent = huntText;
      hunt.hidden = !huntText;
      column.append(head, list, nature, ivs, hunt);
      if (build.warn?.length) {
        const warn = document.createElement('p');
        warn.className = 'pafk-sheet-warn';
        warn.textContent = '⚠ ' + build.warn.join(' ');
        column.append(warn);
      }
      return column;
    }

    function createSheetPanel(dex, known) {
      const candidates = sheetCandidates(dex);
      if (!candidates.length) return null;
      const section = document.createElement('section');
      section.className = 'lab-panel pafk-sheet';
      section.dataset.pafk = '';
      section.dataset.pafkSheet = '';
      section.innerHTML = `
        <header class="lab-head pafk-sheet-head">
          <h3 title="Golpes por nível da linha evolutiva, HMs da Loja de Celadon e Mini TMs da Mini TM Box. TMs raras da TM Box ficam de fora. ✓ marca os que este Pokémon já conhece; borda tracejada indica slot opcional (filler).">Moveset recomendado</h3>
          <label class="pafk-sheet-ref" hidden>Forma de referência <select></select></label>
          <a class="pafk-hunt-link" data-pafk-hunt target="_blank" rel="noopener" title="Abre a Sugestão de hunt da tier list com os atributos, o nível e os golpes deste Pokémon">Simular hunts deste Pokémon ↗</a>
        </header>
        <p class="pafk-sheet-refnote" hidden></p>
        <div class="pafk-sheet-grid"></div>`;
      const label = section.querySelector('.pafk-sheet-ref');
      const select = label.querySelector('select');
      const grid = section.querySelector('.pafk-sheet-grid');
      const referenceNote = section.querySelector('.pafk-sheet-refnote');
      select.append(...candidates.map(profile => new Option(profile.name, profile.id)));
      label.hidden = candidates.length < 2;
      const own = candidates.find(profile => String(profile.id) === String(dex));
      // Megas need a stone, so the default is the strongest regular final form; Megas stay in the selector.
      const regular = candidates.filter(profile => !profile.isMega);
      const strongest = [...(regular.length ? regular : candidates)]
        .sort((a, b) => b.pve.score + b.pvp.score - a.pve.score - a.pvp.score)[0];
      const saved = candidates.find(profile => String(profile.id) === sheetReference.get(String(dex)));
      select.value = String((saved ?? own ?? strongest).id);

      function render() {
        const profile = candidates.find(candidate => String(candidate.id) === select.value) ?? candidates[0];
        grid.replaceChildren(...Object.keys(MODES).map(mode => sheetColumn(profile, mode, known)));
        referenceNote.hidden = String(profile.id) === String(dex);
        referenceNote.textContent = `Referência: ${profile.name}`;
      }
      select.addEventListener('change', () => {
        sheetReference.set(String(dex), select.value);
        render();
      });
      render();
      return section;
    }

    // FICHA DO POKÉMON: tier next to level and type, recommended moves right after "Golpes conhecidos".
    function decorateSheet() {
      for (const lab of document.querySelectorAll('.lab[data-lab-dex]')) {
        const dex = lab.dataset.labDex;
        placeTierBadge(lab.querySelector('.lab-hero .lab-tags'), dex);
        const movesPanel = lab.querySelector('section[data-lab-section="golpes"]');
        if (!movesPanel) continue;
        const known = new Set([...movesPanel.querySelectorAll('.mv-name')].map(element => moveKey(element.textContent)));
        const key = `${dex}#${[...known].join('|')}`;
        const current = movesPanel.nextElementSibling?.matches('[data-pafk-sheet]') ? movesPanel.nextElementSibling : null;
        if (current?.dataset.key === key) { updateHuntLink(lab, dex, movesPanel); continue; }
        current?.remove();
        lab.querySelectorAll('[data-pafk-sheet]').forEach(stale => stale.remove());
        const section = createSheetPanel(dex, known);
        if (!section) continue;
        section.dataset.key = key;
        movesPanel.after(section);
        updateHuntLink(lab, dex, movesPanel);
      }
    }

    // Link to the tier list's hunt suggestion with this Pokémon (pedido do usuário, 2026-12-02): the sheet's
    // current stats (nature, shiny, IVs and lab boost already in them), level, shiny and known moves. Only
    // reads the page; the player opens the link.
    const HUNT_PAGE = PAFK_TIERLIST_URL;
    function setHuntLink(link, params) {
      const href = HUNT_PAGE + '#hunt?' + params.toString();
      if (link.href !== href) link.href = href;
    }

    function readSheetStats(lab) {
      const stats = [...lab.querySelectorAll('.lab-stats .lab-stat .lab-stat-n strong')]
        .map(element => Number(element.textContent.replace(/\D+/g, '')));
      return stats.length === 6 && stats.every(value => value > 0) ? stats : null;
    }

    function readSheetIvs(lab) {
      const ivs = [...lab.querySelectorAll('.lab-stats .lab-stat .lab-stat-n')].map(cell => {
        const title = cell.querySelector(':scope > span')?.getAttribute('title') ?? '';
        const original = title.match(/IV original:\s*(\d+)/i)?.[1];
        const shown = cell.querySelector('.lab-ivq')?.textContent.match(/\d+/)?.[0];
        const raw = original ?? shown;
        return raw === undefined ? NaN : Number(raw);
      });
      return ivs.length === 6 && ivs.every(value => Number.isInteger(value) && value >= 0 && value <= 31) ? ivs : null;
    }

    function readSheetNature(lab) {
      const text = lab.querySelector('.lab-nature b')?.textContent.trim();
      return text && NATURES.includes(text) ? text : null;
    }

    function updateHuntLink(lab, dex, movesPanel) {
      const link = lab.querySelector('[data-pafk-hunt]');
      if (!link) return;
      const shiny = lab.classList.contains('lab-shiny') || Boolean(lab.querySelector('.lab-hero.is-shiny'));
      const params = new URLSearchParams({ dex: String(dex), shiny: shiny ? '1' : '0', src: 'ficha' });
      const level = lab.querySelector('.lab-level')?.textContent.match(/\d+/)?.[0];
      if (level) params.set('lv', level);
      const hud = document.querySelector('.hud.world-hud');
      const trainer = pafkReadTrainerLevel(hud);
      if (trainer) params.set('trainer', String(trainer));
      const ivs = readSheetIvs(lab);
      if (ivs) params.set('ivs', ivs.join(','));
      const nature = readSheetNature(lab);
      if (nature) params.set('nat', nature);
      const stats = readSheetStats(lab);
      if (stats) params.set('stats', stats.join(','));
      const moves = [...movesPanel.querySelectorAll('.mv-name')].map(element => element.textContent.trim().toUpperCase()).filter(Boolean);
      if (moves.length) params.set('moves', moves.slice(0, 4).join('|'));
      setHuntLink(link, params);
    }

    // MECÂNICAS → Caças: the selected team chip has the Pokémon's ID, level and actual sprite.
    function decorateHuntGuide() {
      const hunts = document.querySelector('.modal.open .mc-hunts');
      const target = hunts?.querySelector('.mc-who-id');
      if (!target) return;
      let link = target.querySelector('[data-pafk-hunt-guide]');
      const mon = hunts.querySelector('.mc-chip[data-mc-mon][aria-pressed="true"]');
      const sprite = mon?.querySelector('.icon')?.style.backgroundImage.match(/\/assets\/mon\/icon\/(\d+)(?:-[\w-]+?)?(s?)\.png\b/);
      const dex = Number(sprite?.[1]);
      const level = Number(mon?.querySelector('small')?.textContent.match(/\d+/)?.[0]);
      if (!dex || !level) {
        link?.remove();
        return;
      }

      const shiny = sprite[2] === 's';
      const hud = document.querySelector('.hud.world-hud');
      const trainer = pafkReadTrainerLevel(hud);
      const { ivs, nature, stats, moves } = leagueObservedPokemon(hud, mon.dataset.mcMon, { dex, level, shiny });
      const params = new URLSearchParams({ dex, lv: level, shiny: shiny ? '1' : '0', src: 'cacas' });
      if (trainer) params.set('trainer', String(trainer));
      if (ivs) params.set('ivs', ivs.join(','));
      if (nature) params.set('nat', nature);
      if (stats) params.set('stats', stats.join(','));
      if (moves) params.set('moves', moves.join('|'));

      if (!link) {
        link = document.createElement('a');
        link.className = 'pafk-hunt-link';
        link.dataset.pafk = '';
        link.dataset.pafkHuntGuide = '';
        link.textContent = 'Simular hunts ↗';
        link.target = '_blank';
        link.rel = 'noopener';
        target.append(link);
      }
      const name = target.querySelector('h3')?.textContent.trim();
      link.setAttribute('aria-label', name ? `Simular hunts de ${name} (abre em outra aba)` : 'Simular hunts (abre em outra aba)');
      link.title = stats && moves ? 'Abre a Sugestão de hunt com os atributos exatos, IVs, natureza e golpes da ficha.'
        : ivs || nature ? 'Abre a Sugestão de hunt com os IVs e a natureza lidos do PC/ficha. Abra a ficha do Pokémon para enviar também os atributos com Boost.'
        : 'Abre a Sugestão de hunt. Abra o PC ou a ficha do Pokémon antes para preencher IVs, natureza e atributos automaticamente.';
      setHuntLink(link, params);
    }

    // MECÂNICAS → Captura: destaca os Pokémon Shiny em "Sorte acumulada em outras espécies"
    // (ul.mc-kept) e oferece um filtro rápido no cabeçalho para ver só os shinies.
    let captureOnlyShiny = false;

    function isKeptShiny(item) {
      const bg = item.querySelector('.mc-cap-ic')?.style.backgroundImage ?? '';
      if (/\/assets\/mon\/icon\/\d+s\.png\b/.test(bg)) return true;
      return item.querySelector('small')?.textContent.trim().toLowerCase() === 'shiny';
    }

    function decorateCapture() {
      for (const list of document.querySelectorAll('.modal .mc-kept')) {
        const items = [...list.querySelectorAll(':scope > li')];
        const shinyFlags = items.map(isKeptShiny);
        const shinyCount = shinyFlags.filter(Boolean).length;
        const filterActive = captureOnlyShiny && shinyCount > 0;
        items.forEach((item, index) => {
          const shiny = shinyFlags[index];
          item.classList.toggle('pafk-kept-shiny', shiny);
          item.toggleAttribute('data-pafk-filtered', filterActive && !shiny);
        });
        const header = list.closest('.mc-panel')?.querySelector(':scope > .mc-panel-h');
        if (!header) continue;
        let button = header.querySelector(':scope > [data-pafk-kept-shiny]');
        if (!shinyCount) {
          button?.remove();
          continue;
        }
        if (!button) {
          button = document.createElement('button');
          button.type = 'button';
          button.className = 'pafk-kept-toggle';
          button.dataset.pafk = '';
          button.dataset.pafkKeptShiny = '';
          button.addEventListener('click', event => {
            event.stopPropagation();
            captureOnlyShiny = !captureOnlyShiny;
            decorateCapture();
          });
          const side = header.querySelector(':scope > .mc-panel-side');
          if (side) side.before(button);
          else header.append(button);
        }
        const label = `✦ Só shinies (${shinyCount})`;
        if (button.textContent !== label) button.textContent = label;
        button.setAttribute('aria-pressed', String(captureOnlyShiny));
        button.title = captureOnlyShiny
          ? 'Mostrando só os Pokémon Shiny. Clique para voltar a ver todos.'
          : `Mostrar só os ${shinyCount} ${shinyCount === 1 ? 'Pokémon Shiny' : 'Pokémon Shinies'} desta lista.`;
      }
    }

    function decorateTierBadges() {
      for (const button of document.querySelectorAll('.mk .mk-sp-go[data-species]')) {
        const row = button.parentElement;
        placeTierBadge(row?.querySelector('.mk-spr-x > b, .mk-sp-x > h4'), button.dataset.species);
      }
      const spec = document.querySelector('.mk .mk-spec');
      const dex = spec?.querySelector('.mk-dexno')?.textContent.trim().match(/^#(\d+)$/)?.[1];
      if (dex) placeTierBadge(spec.querySelector('.mk-spec-name'), dex);
    }

    // ==== src/market/filters.js ====
    // Filtros de natureza e IV do Mercado da Comunidade e o painel de recomendação.
    const OFFER_ROW = 'article.mk-offer, article.mk-lr';
    const FILTERED_ATTR = 'data-pafk-filtered';
    const memoryFilters = new Map();

    function validIV(value) {
      return Number.isInteger(value) && value >= 0 && value <= 31;
    }

    function emptyFilters() {
      return { natures: new Set(), minimums: new Map() };
    }

    function storageKey(scope) {
      return scope === 'all' ? STORAGE_KEY : `${STORAGE_KEY}:${scope}`;
    }

    function readFilters(scope) {
      if (memoryFilters.has(scope)) return memoryFilters.get(scope);
      try {
        const saved = JSON.parse(localStorage.getItem(storageKey(scope)) || '{}');
        const savedNatures = Array.isArray(saved?.natures) ? saved.natures : [];
        return {
          natures: new Set(NATURES.filter(nature => savedNatures.includes(nature))),
          minimums: new Map(STATS.flatMap(([stat]) => validIV(saved?.minimums?.[stat])
            ? [[stat, saved.minimums[stat]]]
            : [])),
        };
      } catch {
        return emptyFilters();
      }
    }

    function saveFilters(scope, filters) {
      const { natures, minimums } = filters;
      try {
        if (!natures.size && !minimums.size) {
          localStorage.removeItem(storageKey(scope));
        } else {
          localStorage.setItem(storageKey(scope), JSON.stringify({
            natures: [...natures],
            minimums: Object.fromEntries(minimums),
          }));
        }
        memoryFilters.delete(scope);
      } catch {
        memoryFilters.set(scope, filters);
      }
    }

    function matchOffer(offer, { natures, minimums }) {
      let unknown = false;
      if (natures.size) {
        if (offer.nature && !natures.has(offer.nature)) return false;
        unknown = !offer.nature;
      }
      for (const [stat, minimum] of minimums) {
        const value = offer.ivs[stat];
        if (!validIV(value)) unknown = true;
        else if (value < minimum) return false;
      }
      return unknown ? null : true;
    }

    function readOffer(row) {
      const rawNature = row.querySelector('.mk-lr-nature, :scope > .mk-offer-who > small')?.textContent.trim();
      return { nature: NATURES.includes(rawNature) ? rawNature : null, ivs: readIVs(row.querySelector('.mk-ivs')) };
    }

    function readIVs(grid) {
      const ivs = {};
      for (const stat of grid?.children ?? []) {
        const value = stat.querySelector('b')?.textContent.trim();
        const key = statKeyFromLabel(stat.querySelector('small')?.textContent);
        if (key && /^\d{1,2}$/.test(value)) ivs[key] = Number(value);
      }
      return ivs;
    }

    function setNatureCheckboxes(form, natures) {
      for (const checkbox of form.querySelectorAll('[name="nature"]')) {
        checkbox.checked = natures.has(checkbox.value);
      }
      updateNatureCount(form);
    }

    function updateNatureCount(form) {
      const selected = form.querySelectorAll('[name="nature"]:checked').length;
      const summary = form.querySelector('[data-count]');
      summary.textContent = selected
        ? `· ${selected} ${selected === 1 ? 'selecionada' : 'selecionadas'}` : '';
      for (const head of form.querySelectorAll('[data-nat-row], [data-nat-col]')) {
        const boxes = natureGroup(form, head);
        head.setAttribute('aria-pressed', String(boxes.every(box => box.checked)));
      }
    }

    // Checkboxes of one chart row (raised stat) or column (lowered stat).
    function natureGroup(form, head) {
      const selector = head.dataset.natRow
        ? `.pafk-nat[data-up="${head.dataset.natRow}"] input`
        : `.pafk-nat[data-down="${head.dataset.natCol}"] input`;
      return [...form.querySelectorAll(selector)];
    }

    // Empty or 0 means "any IV"; anything else is clamped to 0–31.
    function cleanIV(raw) {
      if (String(raw).trim() === '') return '';
      const value = Math.round(Number(raw));
      if (!Number.isFinite(value)) return '';
      const clamped = Math.min(31, Math.max(0, value));
      return clamped ? String(clamped) : '';
    }

    function syncIVRow(form, stat) {
      const input = form.elements.namedItem(stat);
      const range = form.querySelector(`[data-iv-range="${stat}"]`);
      const value = Number(cleanIV(input.value) || 0);
      range.value = String(value);
      input.closest('.pafk-iv').classList.toggle('is-set', value > 0);
    }

    function syncForm(form) {
      updateNatureCount(form);
      for (const [stat] of STATS) syncIVRow(form, stat);
    }

    function readForm(form) {
      const data = new FormData(form);
      return {
        natures: new Set(data.getAll('nature')),
        minimums: new Map(STATS.flatMap(([stat]) => {
          const value = cleanIV(data.get(stat) ?? '');
          return value ? [[stat, Number(value)]] : [];
        })),
      };
    }

    // Stars the recommended natures and priority IVs in the form (build = null clears them).
    function markRecommended(form, build) {
      const natures = new Set(build?.natures ?? []);
      const priority = new Set(build?.priority ?? []);
      for (const cell of form.querySelectorAll('.pafk-nat')) {
        const nature = cell.querySelector('input').value;
        cell.toggleAttribute('data-rec', natures.has(nature));
        cell.title = natures.has(nature) ? `${natureWithEffect(nature)} · recomendada` : natureWithEffect(nature);
      }
      for (const row of form.querySelectorAll('.pafk-iv')) {
        const rec = priority.has(row.dataset.iv);
        row.toggleAttribute('data-rec', rec);
        row.title = rec ? 'Prioritário na recomendação' : '';
      }
    }

    function priorityText(profile) {
      return profile.priority.map(stat => STAT_LABELS.get(stat) ?? stat).join(' → ');
    }

    function updateRecommendation(dex) {
      const section = panel.querySelector('[data-recommendation]');
      section.hidden = !MARKET_GUIDE || !dex;
      markRecommended(form, null);
      if (section.hidden) return;

      const mapped = MARKET_GUIDE.species[Number(dex)];
      const finals = (mapped?.finals ?? []).map(id => MARKET_GUIDE.profiles[id]).filter(Boolean);
      const variants = (mapped?.variants ?? []).map(id => MARKET_GUIDE.profiles[id]).filter(Boolean);
      const candidates = finals.length ? [...new Set([...finals, ...variants])] : [];
      const branch = section.querySelector('[data-branch]');
      const select = branch.querySelector('select');
      const details = section.querySelector('[data-build]');
      const empty = section.querySelector('[data-no-build]');
      const fill = section.querySelector('[data-fill-natures]');
      let profile = candidates[0];
      details.hidden = !profile;
      empty.hidden = Boolean(profile);
      branch.hidden = candidates.length < 2;
      select.replaceChildren(...candidates.map(candidate => new Option(candidate.name, candidate.id)));
      details.querySelector('details').open = false;
      if (!profile) {
        section.querySelector('[data-build-reference]').textContent = '';
        return;
      }

      const modeSelect = section.querySelector('[data-mode]');
      modeSelect.value = readMode();

      function renderProfile() {
        const build = profile[modeSelect.value] ?? profile.pve;
        const [recommended, ...alternatives] = build.natures ?? [];
        const labels = [ROLES[build.role] ?? build.role];
        if (String(profile.id) !== String(dex)) labels.push(`Referência ${profile.name}`);
        if (build.tier) labels.push(`Tier ${build.tier} · nota ${scoreFormat.format(build.score)}`);
        section.querySelector('[data-build-reference]').textContent = `· ${labels.join(' · ')}`;
        section.querySelector('[data-best-nature]').textContent = recommended ? natureWithEffect(recommended) : '—';
        section.querySelector('[data-alt-natures]').textContent = alternatives.length
          ? ` · Alternativas ${alternatives.map(natureWithEffect).join(', ')}` : '';
        section.querySelector('[data-build-priority]').textContent = priorityText(build) || '—';
        const huntLine = section.querySelector('[data-build-hunt]');
        const huntText = huntTargetsText(build);
        huntLine.hidden = !huntText;
        huntLine.querySelector('strong').textContent = huntText;
        section.querySelector('[data-best-moves]').textContent = build.moves?.join(', ') || '—';
        const warn = section.querySelector('[data-build-warn]');
        warn.hidden = !build.warn?.length;
        warn.textContent = build.warn?.length ? '⚠ ' + build.warn.join(' ') : '';
        section.querySelector('[data-base-stats]').textContent = STATS.map(([stat, label]) =>
          `${label} ${profile.stats[stat] ?? '—'}`).join(' · ');
        section.querySelector('[data-build-note]').textContent = build.note ?? '';
        fill.disabled = !recommended;
        markRecommended(form, build);
      }

      select.onchange = () => {
        profile = candidates.find(candidate => String(candidate.id) === select.value) ?? candidates[0];
        renderProfile();
      };
      modeSelect.onchange = () => {
        saveMode(modeSelect.value);
        renderProfile();
        syncAll();
      };
      fill.onclick = () => {
        const build = profile[modeSelect.value] ?? profile.pve;
        setNatureCheckboxes(form, new Set(build.natures));
        const priority = new Set(build.priority);
        for (const [stat] of STATS) {
          form.elements.namedItem(stat).value = priority.has(stat) ? PRIORITY_IV : '';
        }
        syncForm(form);
        form.requestSubmit();
      };
      renderProfile();
    }

    // ==== src/tiers/dialog.js ====
    // Diálogo da tier list (PvE e Competitivo) aberto pelo botão "Tier list" do mercado.
    function createTierDialog(trigger) {
      const dialog = document.createElement('dialog');
      dialog.id = 'pafk-tier-dialog';
      dialog.setAttribute('aria-labelledby', 'pafk-tier-title');
      dialog.innerHTML = `
        <header class="pafk-tier-header">
          <h3 id="pafk-tier-title">Tier list de Pokémon</h3>
          <button type="button" data-close-tier>Fechar</button>
        </header>
        <div class="pafk-tier-content">
          <div class="pafk-mode-switch" role="group" aria-label="Tier list">
            ${Object.entries(MODES).map(([mode, { label }]) => `<button type="button" data-rank-mode="${mode}" aria-pressed="false">${label}</button>`).join('')}
          </div>
          <p>Cada forma final usa até 4 golpes entre os aprendidos por nível na linha evolutiva e as HMs vendidas na Loja de Celadon. TMs ficam de fora porque só saem, ao acaso, da TM Box. Lendários, míticos e Megas ficam numa categoria separada. <a href="https://pokeafk.io/pokepedia/" target="_blank" rel="noopener noreferrer">Dados da Poképédia</a></p>
          <details data-rank-help="pve">
            <summary>Como a nota da hunt é calculada</summary>
            <p>A nota Hunt combina XP e ₽ por hora nas hunts de Kanto a Sinnoh, em 15 faixas de 25 níveis. A simulação considera área, recarga, Velocidade e dano recebido. Hunts que passam dos limites de golpes por abate ou perda de vida valem zero. Cada faixa compara os melhores rendimentos viáveis de XP e ₽ com o que seria possível no ritmo máximo de aparição. Os ₽ incluem loot e lucro das capturas vendidas ao balconista. “Caçar contra” mostra os tipos de alvos das melhores hunts. O selo “Geral” é a média das notas de Hunt, Boss e Competitivo.</p>
          </details>
          <details data-rank-help="boss" hidden>
            <summary>Como a nota de boss é calculada</summary>
            <p>Dano por segundo contra um alvo só, com muita vida e sem vantagem de tipo (raid Gigantamax, Invasão Lendária): 120 s como o AUTO, sem área. Reforços como Swords Dance e Calm Mind contam muito, porque a luta é longa. A nota 100 é a espécie normal com mais dano por segundo.</p>
          </details>
          <details data-rank-help="pvp" hidden>
            <summary>Como a nota competitiva é calculada</summary>
            <p>Simula duelos de até 180 s contra um atacante físico e um especial de referência, com as regras do jogo e o AUTO da Ranqueada: reforços e reduções de atributo usados uma vez e repetidos quando acabam, sono, paralisia, queimadura, veneno, confusão, recargas de batalha e até 4 curas. No PvP os jogadores desviam: golpes que marcam o chão (projétil, feixe, investida, cone, círculo, área, salto) erram mais quanto maior o tempo de preparo (nada abaixo de 0,4 s, até 70% com aviso longo); corpo a corpo e golpes que seguem o alvo nunca erram por isso. Enquanto prepara um golpe, o Pokémon fica parado e não desvia dos ataques do oponente. Velocidade e reforços como Agility encurtam o intervalo entre golpes. Cobertura de tipos e resistências também contam. 80% da nota vem do duelo e 20% da referência competitiva da Gen 3, ou da Gen 4 nas espécies de Sinnoh (tiers e sets da Smogon e do Pokémon Showdown). Essa referência é reduzida quando o set da Smogon depende de golpes que a espécie não aprende por nível.</p>
          </details>
          <div class="pafk-tier-controls">
            <label>Espécie<input type="search" placeholder="Buscar evolução final" data-rank-search autofocus></label>
            <label>Categoria<select data-rank-category>
              ${Object.entries(CATEGORIES).map(([value, label]) => `<option value="${value}">${label}</option>`).join('')}
            </select></label>
            <label>Tier<select data-rank-tier><option value="">Todos</option>
              ${TIERS.map(tier => `<option>${tier}</option>`).join('')}
            </select></label>
            <label>Perfil<select data-rank-role><option value="">Todos</option>
              ${Object.entries(ROLES).map(([role, label]) => `<option value="${role}">${label}</option>`).join('')}
            </select></label>
            <label>Ordenar por<select data-rank-sort>
              <option value="score">Maior nota</option><option value="name">Nome</option>
            </select></label>
          </div>
          <div class="pafk-tier-table" role="region" aria-label="Tabela da tier list" tabindex="0">
            <table>
              <thead><tr>
                <th scope="col">Espécie</th><th scope="col">Tier</th><th scope="col">Nota</th><th scope="col">Perfil</th>
                <th scope="col">IVs prioritários</th><th scope="col">Golpes recomendados</th><th scope="col" data-gen3-col title="Tier da Smogon: Gen 3, ou Gen 4 nas espécies de Sinnoh">Smogon</th>
              </tr></thead>
              <tbody></tbody>
            </table>
          </div>
          <p data-rank-empty hidden>Nenhum Pokémon encontrado.</p>
          <footer class="pafk-tier-pagination">
            <p role="status" data-rank-status></p>
            <div>
              <button type="button" data-rank-prev>Anterior</button>
              <button type="button" data-rank-next>Próxima</button>
            </div>
          </footer>
        </div>`;

      const modeButtons = [...dialog.querySelectorAll('[data-rank-mode]')];
      let mode = readMode();
      const search = dialog.querySelector('[data-rank-search]');
      const category = dialog.querySelector('[data-rank-category]');
      const tier = dialog.querySelector('[data-rank-tier]');
      const role = dialog.querySelector('[data-rank-role]');
      const sort = dialog.querySelector('[data-rank-sort]');
      const table = dialog.querySelector('.pafk-tier-table');
      const body = table.querySelector('tbody');
      const empty = dialog.querySelector('[data-rank-empty]');
      const status = dialog.querySelector('[data-rank-status]');
      const previous = dialog.querySelector('[data-rank-prev]');
      const next = dialog.querySelector('[data-rank-next]');
      let page = 0;

      function searchKey(text) {
        return text.trim().normalize('NFD').replace(/\p{Diacritic}/gu, '').toLocaleLowerCase('pt-BR');
      }

      function renderPage() {
        const query = searchKey(search.value);
        for (const button of modeButtons) button.setAttribute('aria-pressed', String(button.dataset.rankMode === mode));
        for (const help of dialog.querySelectorAll('[data-rank-help]')) help.hidden = help.dataset.rankHelp !== mode;
        dialog.querySelector('[data-gen3-col]').hidden = mode !== 'pvp';
        const filtered = rankedProfiles.filter(profile => (category.value === 'all' || profile.category === category.value)
          && (!tier.value || profile[mode].tier === tier.value)
          && (!role.value || profile[mode].role === role.value)
          && (!query || searchKey(profile.name).includes(query)));
        filtered.sort(sort.value === 'name'
          ? (left, right) => left.name.localeCompare(right.name, 'pt-BR')
          : (left, right) => right[mode].score - left[mode].score || left.name.localeCompare(right.name, 'pt-BR'));

        const pageCount = Math.ceil(filtered.length / RANK_PAGE_SIZE);
        const offset = page * RANK_PAGE_SIZE;
        body.replaceChildren(...filtered.slice(offset, offset + RANK_PAGE_SIZE).map(profile => {
          const row = document.createElement('tr');
          const name = document.createElement('th');
          name.scope = 'row';
          name.textContent = profile.name;
          if (profile.category === 'special') {
            const tag = document.createElement('small');
            tag.className = 'pafk-category-tag';
            tag.textContent = profile.isMega ? 'Mega' : 'Lendário';
            name.append(' ', tag);
          }
          row.append(name);
          const build = profile[mode];
          const tierCell = row.insertCell();
          const tierBadge = document.createElement('span');
          tierBadge.className = TIER_BADGE;
          tierBadge.append(tierSegment(mode, build.tier, false));
          tierCell.append(tierBadge);
          const values = [scoreFormat.format(build.score), ROLES[build.role] ?? build.role,
            priorityText(build) || '—', build.moves.join(', ') || '—'];
          for (const value of values) row.insertCell().textContent = value;
          row.cells[2].title = build.note ?? '';
          if (mode === 'pvp') {
            const smogon = build.smogon;
            const cell = row.insertCell();
            cell.textContent = smogon
              ? `${smogon.tier ?? '—'}${smogon.slots ? ` · ${smogon.covered}/${smogon.slots}` : ''}` : '—';
            cell.title = build.note ?? '';
          }
          return row;
        }));
        table.hidden = !filtered.length;
        empty.hidden = Boolean(filtered.length);
        status.textContent = filtered.length ? `Página ${page + 1} de ${pageCount} · ${filtered.length} Pokémon` : '';
        previous.disabled = page === 0;
        next.disabled = page + 1 >= pageCount;
      }

      function resetPage() {
        page = 0;
        renderPage();
      }

      for (const button of modeButtons) {
        button.addEventListener('click', () => {
          mode = button.dataset.rankMode;
          saveMode(mode);
          resetPage();
        });
      }
      search.addEventListener('input', resetPage);
      for (const control of [category, tier, role, sort]) control.addEventListener('change', resetPage);
      previous.addEventListener('click', () => {
        page--;
        renderPage();
      });
      next.addEventListener('click', () => {
        page++;
        renderPage();
      });
      dialog.querySelector('[data-close-tier]').addEventListener('click', () => dialog.close());
      dialog.addEventListener('keydown', event => {
        event.stopPropagation();
        if (event.key === 'Escape') {
          event.preventDefault();
          dialog.close();
        }
      });
      dialog.addEventListener('close', () => {
        if (trigger.isConnected) trigger.focus();
      });
      document.body.append(dialog);
      renderPage();
      return dialog;
    }

    // ==== src/market/panel.js ====
    // Painel de filtros do mercado: HTML, eventos e carga dos filtros salvos.
    function createPanel(update) {
      const panel = document.createElement('section');
      panel.id = 'pafk-market-filters';
      panel.setAttribute('aria-labelledby', 'pafk-filter-title');
      panel.innerHTML = `
        <div class="pafk-filter-header">
          <div class="pafk-filter-heading">
            <h3 id="pafk-filter-title"></h3>
            <span data-market-filter-count hidden></span>
          </div>
          <button type="button" data-market-toggle aria-expanded="false" aria-controls="pafk-market-filter-body">Mostrar filtros</button>
          <button type="button" data-open-tier aria-haspopup="dialog" hidden>Tier list</button>
        </div>
        <div id="pafk-market-filter-body" hidden>
        <form novalidate>
          <details class="pafk-offer-filters">
          <summary>Natureza e IV mínimo</summary>
          <div class="pafk-form-grid">
            <fieldset class="pafk-iv-box">
              <legend>IV mínimo <span>(0–31)</span></legend>
              <div class="pafk-ivs">${STATS.map(([stat, label]) => `
                <div class="pafk-iv" data-iv="${stat}">
                  <label for="pafk-iv-${stat}">${label}</label>
                  <input id="pafk-iv-${stat}" type="number" name="${stat}" min="0" max="31" step="1"
                    inputmode="numeric" placeholder="—" autocomplete="off" aria-label="IV mínimo de ${label}">
                  <input type="range" data-iv-range="${stat}" min="0" max="31" step="1" value="0"
                    aria-label="IV mínimo de ${label} (controle deslizante)">
                </div>`).join('')}
              </div>
            </fieldset>
            <fieldset class="pafk-nat-box">
              <legend>Naturezas <span data-count></span></legend>
              <div class="pafk-nat-chart">
                <span class="pafk-nat-corner" aria-hidden="true">sobe ↓<br>cai →</span>
                ${NATURE_STATS.map(stat => `<button type="button" class="pafk-nat-head" data-nat-col="${stat}"
                  aria-pressed="false" aria-label="Marcar naturezas que reduzem ${STAT_LABELS.get(stat)}">−${STAT_LABELS.get(stat)}</button>`).join('')}
                ${NATURE_CHART.map((row, up) => `
                  <button type="button" class="pafk-nat-head" data-nat-row="${NATURE_STATS[up]}" aria-pressed="false"
                    aria-label="Marcar naturezas que aumentam ${STAT_LABELS.get(NATURE_STATS[up])}">+${STAT_LABELS.get(NATURE_STATS[up])}</button>
                  ${row.map((nature, down) => `
                    <label class="pafk-nat${up === down ? ' is-neutral' : ''}" data-up="${NATURE_STATS[up]}" data-down="${NATURE_STATS[down]}">
                      <input type="checkbox" name="nature" value="${nature}" aria-label="${nature}: ${natureEffect(nature)}">
                      <span>${nature}</span><small aria-hidden="true">${natureEffect(nature)}</small>
                    </label>`).join('')}`).join('')}
              </div>
            </fieldset>
          </div>
          <div class="pafk-actions">
            <p class="pafk-form-hint">IV vazio ou 0 aceita qualquer valor.<span class="pafk-head-hint"> Use os cabeçalhos para marcar uma linha ou coluna.</span></p>
            <button type="button" data-clear>Limpar natureza e IVs</button>
          </div>
          </details>
        </form>
        <details class="pafk-recommendation" data-recommendation hidden>
          <summary>
            Recomendação
            <span data-build-reference></span>
          </summary>
          <div class="pafk-recommendation-controls">
            <label>Lista <select data-mode>
              ${Object.entries(MODES).map(([mode, { label }]) => `<option value="${mode}">${label}</option>`).join('')}
            </select></label>
            <label data-branch hidden>Forma de referência <select></select></label>
          </div>
          <div data-build hidden>
            <div class="pafk-build-overview">
              <p>Natureza <strong data-best-nature></strong><span data-alt-natures></span></p>
              <p>IVs prioritários <strong data-build-priority></strong></p>
              <p>Golpes <strong data-best-moves></strong></p>
              <p data-build-hunt hidden>Caçar contra <strong></strong></p>
            </div>
            <p data-build-warn hidden></p>
            <details>
              <summary>Atributos base e detalhes da nota</summary>
              <p><strong>Stats base</strong> <span data-base-stats></span></p>
              <p data-build-note></p>
            </details>
            <div class="pafk-actions">
              <p class="pafk-form-hint">Usa as naturezas recomendadas e IV ${PRIORITY_IV}+ nos atributos prioritários.</p>
              <button type="button" data-fill-natures>Aplicar natureza e IVs</button>
            </div>
          </div>
          <p data-no-build hidden>Sem dados de stats e golpes naturais para esta espécie.</p>
        </details>
        </div>
        <div class="pafk-search-results" data-market-results hidden>
          <p role="status" data-status></p>
        </div>`;

      const body = panel.querySelector('#pafk-market-filter-body');
      const toggle = panel.querySelector('[data-market-toggle]');
      toggle.addEventListener('click', () => {
        body.hidden = !body.hidden;
        toggle.setAttribute('aria-expanded', String(!body.hidden));
        toggle.textContent = body.hidden ? 'Mostrar filtros' : 'Minimizar filtros';
      });
      const form = panel.querySelector('form');
      const apply = () => {
        update(readForm(form));
      };
      form.addEventListener('submit', event => {
        event.preventDefault();
        for (const [stat] of STATS) {
          const input = form.elements.namedItem(stat);
          input.value = cleanIV(input.value);
        }
        syncForm(form);
        apply();
      });
      form.addEventListener('input', event => {
        const target = event.target;
        if (target.dataset.ivRange) {
          const input = form.elements.namedItem(target.dataset.ivRange);
          input.value = target.value === '0' ? '' : target.value;
          syncIVRow(form, target.dataset.ivRange);
          apply();
        } else if (target.type === 'number') {
          syncIVRow(form, target.name);
          apply();
        }
      });
      form.addEventListener('change', event => {
        const target = event.target;
        if (target.name === 'nature') {
          updateNatureCount(form);
          apply();
        } else if (target.type === 'number') {
          target.value = cleanIV(target.value);
          syncIVRow(form, target.name);
          apply();
        }
      });
      form.addEventListener('click', event => {
        const head = event.target.closest('.pafk-nat-head');
        if (!head) return;
        const boxes = natureGroup(form, head);
        const check = !boxes.every(box => box.checked);
        for (const box of boxes) box.checked = check;
        updateNatureCount(form);
        apply();
      });
      panel.querySelector('[data-clear]').addEventListener('click', () => {
        form.reset();
        syncForm(form);
        update(emptyFilters());
      });
      const tierTrigger = panel.querySelector('[data-open-tier]');
      tierTrigger.hidden = !rankedProfiles.length;
      tierTrigger.addEventListener('click', () => {
        tierDialog ??= createTierDialog(tierTrigger);
        tierDialog.showModal();
      });
      return panel;
    }

    function loadForm(form, { natures, minimums }) {
      setNatureCheckboxes(form, natures);
      for (const [stat] of STATS) {
        form.elements.namedItem(stat).value = cleanIV(minimums.get(stat) ?? '');
      }
      syncForm(form);
    }

    // ==== src/tiers/styles.js ====
    // CSS dos selos de tier, do painel do mercado, da tier list e da ficha.
    function installStyles() {
      const style = document.createElement('style');
      style.textContent = `
        [data-pafk-filtered] { display: none !important; }
        /* O jogo redesenha as janelas e devolve o scroll antes de o conteúdo do script voltar; com a
           ancoragem do navegador, pô-lo de volta acima do ponto visível empurrava a tela (observer.js). */
        :is(.modal, .mk) :is([data-scroll-key], .body) { overflow-anchor: none; }
        #pafk-market-filters {
          box-sizing: border-box;
          margin: 0 0 8px;
          border: 1px solid #bed0ec;
          border-radius: 10px;
          background: #fff;
          color: #152964;
          font: inherit;
          font-size: 13px;
          min-width: 0;
        }
        #pafk-market-filters summary {
          padding: 10px 0;
          cursor: pointer;
          font-weight: 700;
        }
        #pafk-market-filters h3 {
          margin: 0;
          font: inherit;
          font-weight: 800;
        }
        #pafk-market-filters .pafk-filter-header {
          display: flex;
          flex-wrap: wrap;
          align-items: center;
          gap: 4px 6px;
          padding: 4px 8px 4px 12px;
        }
        #pafk-market-filters .pafk-filter-heading {
          display: flex;
          flex: 1 1 auto;
          flex-wrap: wrap;
          align-items: center;
          gap: 2px 8px;
        }
        #pafk-market-filters [data-market-filter-count] {
          padding: 2px 6px;
          border-radius: 6px;
          background: #e8f0fd;
          color: #174984;
          font-size: 12px;
          font-weight: 700;
          font-variant-numeric: tabular-nums;
        }
        #pafk-market-filter-body {
          border-top: 1px solid #d8e4f5;
          padding: 4px 12px;
        }
        :is(#pafk-market-filters, #pafk-tier-dialog) [hidden] { display: none !important; }
        #pafk-market-filters [data-count] {
          margin-inline-start: 5px;
          color: #2459aa;
          font-variant-numeric: tabular-nums;
        }
        #pafk-market-filters form { margin: 0; }
        #pafk-market-filters :is(.pafk-offer-filters, [data-market-pot-rules], .pafk-recommendation) > summary {
          min-height: 40px;
          box-sizing: border-box;
        }
        #pafk-market-filters [data-market-rule-summary] {
          color: #465982;
          font-weight: 500;
          font-variant-numeric: tabular-nums;
        }
        #pafk-market-filters fieldset { border: 0; margin: 0; padding: 0; min-width: 0; }
        #pafk-market-filters legend { font-weight: 700; margin-block-end: 4px; }
        #pafk-market-filters legend span { font-weight: 400; }
        #pafk-market-filters .pafk-sr-only {
          position: absolute;
          width: 1px;
          height: 1px;
          overflow: hidden;
          clip-path: inset(50%);
          white-space: nowrap;
        }
        #pafk-market-filters { container: pafk-filters / inline-size; }
        #pafk-market-filters .pafk-form-grid { display: grid; gap: 10px 16px; align-items: start; }
        @container pafk-filters (min-width: 760px) {
          #pafk-market-filters .pafk-form-grid { grid-template-columns: minmax(250px, 1fr) minmax(0, 2.3fr); }
        }
        /* IV rows: label | typed value | slider. */
        #pafk-market-filters .pafk-ivs {
          display: grid;
          grid-template-columns: repeat(auto-fit, minmax(min(100%, 200px), 1fr));
          gap: 2px 12px;
        }
        #pafk-market-filters .pafk-iv {
          display: grid;
          grid-template-columns: 74px 46px minmax(0, 1fr);
          align-items: center;
          gap: 6px;
          min-height: 40px;
        }
        #pafk-market-filters .pafk-iv label { color: #465982; white-space: nowrap; }
        #pafk-market-filters .pafk-iv[data-rec] label::after { content: " ★"; color: #c46a00; }
        #pafk-market-filters .pafk-iv.is-set label { color: #152964; font-weight: 700; }
        #pafk-market-filters .pafk-iv input[type="number"] {
          min-height: 36px;
          padding: 2px 4px;
          text-align: center;
          font-weight: 700;
          appearance: textfield;
          -moz-appearance: textfield;
        }
        #pafk-market-filters .pafk-iv input[type="number"]::-webkit-inner-spin-button,
        #pafk-market-filters .pafk-iv input[type="number"]::-webkit-outer-spin-button { appearance: none; margin: 0; }
        #pafk-market-filters .pafk-iv.is-set input[type="number"] { border-color: #1958b8; background: #eef4ff; }
        #pafk-market-filters .pafk-iv input[type="range"] {
          width: 100%;
          min-width: 0;
          height: 28px;
          margin: 0;
          accent-color: #1958b8;
          cursor: pointer;
        }
        /* Nature chart: rows raise a stat, columns lower one, the diagonal is neutral. */
        #pafk-market-filters .pafk-nat-chart {
          display: grid;
          grid-template-columns: auto repeat(5, minmax(0, 1fr));
          gap: 4px;
        }
        #pafk-market-filters .pafk-nat-corner {
          align-self: center;
          color: #5b6b8c;
          font-size: 11px;
          line-height: 1.25;
        }
        #pafk-market-filters .pafk-nat-chart button.pafk-nat-head {
          min-height: 28px;
          padding: 2px 8px;
          border-color: #d8e4f5;
          border-radius: 6px;
          background: #f3f7fe;
          color: #2a3f73;
          font-size: 12px;
          white-space: nowrap;
        }
        #pafk-market-filters .pafk-nat-chart button.pafk-nat-head:hover { border-color: #8fb0e0; }
        #pafk-market-filters .pafk-nat-chart button.pafk-nat-head[aria-pressed="true"] { border-color: #1958b8; background: #dbe7fb; color: #12408a; }
        #pafk-market-filters .pafk-nat {
          position: relative;
          display: flex;
          box-sizing: border-box;
          flex-direction: column;
          justify-content: center;
          min-width: 0;
          min-height: 40px;
          padding: 3px 8px;
          border: 1px solid #d3e0f3;
          border-radius: 6px;
          background: #fff;
          line-height: 1.2;
          cursor: pointer;
          user-select: none;
        }
        #pafk-market-filters .pafk-nat:hover { border-color: #8fb0e0; background: #f6f9ff; }
        #pafk-market-filters .pafk-nat input {
          position: absolute;
          width: 1px;
          height: 1px;
          margin: 0;
          opacity: 0;
          pointer-events: none;
        }
        #pafk-market-filters .pafk-nat span { font-weight: 700; overflow: hidden; text-overflow: ellipsis; }
        #pafk-market-filters .pafk-nat small { color: #5b6b8c; font-size: 11px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
        #pafk-market-filters .pafk-nat.is-neutral { border-style: dashed; background: #f8f9fc; }
        #pafk-market-filters .pafk-nat.is-neutral span { color: #5b6b8c; font-weight: 600; }
        #pafk-market-filters .pafk-nat:has(:checked) { border-color: #1958b8; background: #1958b8; }
        #pafk-market-filters .pafk-nat:has(:checked) :is(span, small) { color: #fff; }
        #pafk-market-filters .pafk-nat:has(:checked) small { opacity: .85; }
        #pafk-market-filters .pafk-nat:has(:focus-visible) { outline: 2px solid #1958b8; outline-offset: 2px; }
        #pafk-market-filters .pafk-nat[data-rec]::after {
          content: "★";
          position: absolute;
          top: 2px;
          right: 5px;
          color: #c46a00;
          font-size: 11px;
        }
        #pafk-market-filters .pafk-nat[data-rec]:has(:checked)::after { color: #ffd36b; }
        @container pafk-filters (max-width: 519px) {
          #pafk-market-filters .pafk-nat-chart { grid-template-columns: repeat(auto-fill, minmax(112px, 1fr)); }
          #pafk-market-filters :is(.pafk-nat-head, .pafk-nat-corner, .pafk-head-hint) { display: none; }
          #pafk-market-filters .pafk-iv { grid-template-columns: 70px 48px minmax(0, 1fr); }
        }
        #pafk-market-filters input[type="number"],
        :is(#pafk-market-filters, #pafk-tier-dialog) :is(button, select, input[type="search"]) {
          box-sizing: border-box;
          min-height: 40px;
          border: 1px solid #bed0ec;
          border-radius: 6px;
          padding: 4px 8px;
          font: inherit;
          color: inherit;
          background: #fff;
        }
        #pafk-market-filters input[type="number"] { width: 100%; font-variant-numeric: tabular-nums; }
        :is(#pafk-market-filters, #pafk-tier-dialog) button { cursor: pointer; font-weight: 700; padding-inline: 12px; }
        #pafk-market-filters button[data-market-toggle] {
          border-color: #8fb0e0;
          background: #eef4ff;
          color: #174984;
          font-weight: 700;
        }
        #pafk-market-filters button[data-market-toggle]:hover { background: #e0ebfc; }
        :is(#pafk-market-filters, #pafk-tier-dialog) button:disabled { cursor: default; opacity: .55; }
        :is(#pafk-market-filters, #pafk-tier-dialog) :focus-visible { outline: 2px solid #1958b8; outline-offset: 2px; }
        #pafk-market-filters .pafk-actions {
          display: flex;
          flex-wrap: wrap;
          align-items: center;
          justify-content: space-between;
          gap: 6px 16px;
          padding-top: 6px;
        }
        #pafk-market-filters .pafk-actions .pafk-form-hint { padding: 0; color: #5b6b8c; font-size: 12px; flex: 1 1 260px; }
        #pafk-market-filters p { margin: 0; padding: 0 12px 10px; }
        #pafk-market-filters .pafk-market-search { padding: 0; }
        #pafk-market-filters :is(.pafk-market-search-controls, .pafk-market-chips, .pafk-market-rule-controls, .pafk-search-results) {
          display: flex;
          flex-wrap: wrap;
          gap: 6px 12px;
        }
        #pafk-market-filters .pafk-market-search-controls { align-items: flex-start; }
        #pafk-market-filters .pafk-market-search label:not(.pafk-sr-only) {
          display: inline-flex;
          align-items: center;
          gap: 6px;
          min-height: 40px;
          font-weight: 700;
        }
        #pafk-market-filters .pafk-market-search input[type="checkbox"] { accent-color: #1958b8; }
        #pafk-market-filters [data-market-picker] { max-inline-size: 100%; }
        #pafk-market-filters [data-market-picker] summary {
          box-sizing: border-box;
          min-height: 40px;
          padding: 9px 10px;
          border: 1px solid #bed0ec;
          border-radius: 6px;
        }
        #pafk-market-filters [data-market-picker][open] { inline-size: min(100%, 340px); }
        #pafk-market-filters [data-market-picker][open] summary { background: #eef4ff; }
        #pafk-market-filters [data-market-picker] input {
          inline-size: 100%;
          margin-block: 6px 0;
        }
        #pafk-market-filters [data-market-picker-status] { padding: 4px 0; color: #465982; }
        #pafk-market-filters [data-market-picker-status]:empty { display: none; }
        #pafk-market-filters [data-market-species-options] { margin: 0; padding: 0; list-style: none; }
        #pafk-market-filters [data-market-species-options] li {
          display: grid;
          grid-template-columns: minmax(0, 1fr) auto auto;
          align-items: center;
          gap: 4px;
          padding: 3px 0;
          border-bottom: 1px solid #e4ebf5;
        }
        #pafk-market-filters .pafk-market-tiers {
          display: flex;
          flex-wrap: wrap;
          align-items: center;
          gap: 4px;
          font-weight: 700;
        }
        #pafk-market-filters .pafk-market-tiers span { margin-inline-end: 3px; }
        #pafk-market-filters .pafk-market-tiers button {
          justify-content: center;
          align-items: center;
          min-width: 40px;
          padding-inline: 5px;
        }
        #pafk-market-filters .pafk-market-tiers [aria-pressed="true"] {
          color: var(--pafk-tier-fg);
          background: var(--pafk-tier-bg);
          border-color: currentColor;
          box-shadow: inset 0 0 0 1px currentColor;
        }
        #pafk-market-filters .pafk-market-chips { margin-top: 8px; gap: 4px; }
        #pafk-market-filters :is([data-pick-species="include"][aria-pressed="true"], [data-remove-species="include"]) {
          color: #15633d;
          border-color: #9dcbb0;
          background: #eaf7ee;
        }
        #pafk-market-filters :is([data-pick-species="exclude"][aria-pressed="true"], [data-remove-species="exclude"]) {
          color: #992f32;
          border-color: #dfb2b4;
          background: #faf0f0;
        }
        #pafk-market-filters .pafk-search-results {
          align-items: center;
          padding: 0 12px 8px;
          font-variant-numeric: tabular-nums;
        }
        #pafk-market-filters .pafk-search-results p { flex: 1 1 220px; padding: 0; }
        #pafk-market-filters .pafk-search-results p:empty { display: none; }
        @media (pointer: coarse) {
          #pafk-market-filters .pafk-market-search :is(button, input[type="search"], select, summary),
          #pafk-market-filters .pafk-market-tiers button { min-width: 44px; }
        }
        #pafk-market-filters .pafk-recommendation {
          border-top: 1px solid #d8e4f5;
        }
        #pafk-market-filters .pafk-recommendation-controls {
          display: flex;
          flex-wrap: wrap;
          align-items: center;
          gap: 4px 12px;
          margin-bottom: 6px;
        }
        #pafk-market-filters [data-build-reference] { color: #465982; font-weight: 500; }
        #pafk-market-filters .pafk-build-overview { display: grid; column-gap: 12px; }
        @container pafk-filters (min-width: 640px) {
          #pafk-market-filters .pafk-build-overview { grid-template-columns: minmax(0, 2fr) minmax(0, 1fr); }
        }
        #pafk-market-filters .pafk-recommendation p { padding: 0 0 4px; text-wrap: pretty; }
        #pafk-market-filters .pafk-recommendation-controls label { display: inline-flex; flex-wrap: wrap; gap: 6px; align-items: center; }
        #pafk-tier-dialog {
          box-sizing: border-box;
          width: min(62rem, calc(100vw - 24px));
          max-width: none;
          max-height: min(86vh, 46rem);
          padding: 0;
          border: 1px solid #bed0ec;
          border-radius: 12px;
          background: #fff;
          color: #152964;
          box-shadow: 0 5px 24px #10275240;
          font: inherit;
          font-size: 13px;
          overflow: auto;
        }
        #pafk-tier-dialog::backdrop { background: #17294761; }
        #pafk-tier-dialog .pafk-tier-header {
          position: sticky;
          top: 0;
          z-index: 1;
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 12px;
          padding: 8px 12px;
          border-bottom: 1px solid #bed0ec;
          background: #f6f9ff;
        }
        #pafk-tier-dialog .pafk-tier-header h3 { margin: 0; text-wrap: balance; }
        #pafk-tier-dialog .pafk-tier-content { padding: 12px; }
        #pafk-tier-dialog p { margin: 0; text-wrap: pretty; }
        #pafk-tier-dialog a { color: #1859b4; }
        #pafk-tier-dialog .pafk-tier-controls {
          display: grid;
          grid-template-columns: minmax(150px, 2fr) minmax(130px, 1.4fr) repeat(3, minmax(88px, 1fr));
          gap: 8px;
          margin: 12px 0;
        }
        #pafk-tier-dialog .pafk-tier-controls label { display: grid; gap: 4px; min-width: 0; font-weight: 700; }
        #pafk-tier-dialog .pafk-tier-controls :is(input, select) { width: 100%; min-width: 0; }
        #pafk-tier-dialog .pafk-tier-table { overflow-x: auto; border: 1px solid #d8e4f5; border-radius: 6px; }
        #pafk-tier-dialog table { width: 100%; min-width: 600px; border-collapse: collapse; font-variant-numeric: tabular-nums; }
        #pafk-tier-dialog :is(th, td) { padding: 8px; text-align: start; }
        #pafk-tier-dialog thead { background: #eef4ff; }
        #pafk-tier-dialog tbody tr + tr { border-top: 1px solid #e2eaf7; }
        #pafk-tier-dialog .pafk-category-tag {
          display: inline-block;
          padding: 1px 6px;
          border-radius: 999px;
          background: #ece6fb;
          color: #4d2d93;
          font-size: 11px;
          font-weight: 700;
          vertical-align: 1px;
        }
        .${TIER_BADGE} {
          display: inline-flex;
          align-items: stretch;
          gap: 3px;
          margin-inline-start: 8px;
          font-size: 12px;
          font-weight: 700;
          line-height: 1.4;
          vertical-align: 2px;
          white-space: nowrap;
        }
        .pafk-tier-seg {
          display: inline-flex;
          align-items: baseline;
          gap: 3px;
          padding: 0 6px;
          border: 1px solid var(--pafk-tier-edge);
          border-radius: 6px;
          background: var(--pafk-tier-bg);
          color: var(--pafk-tier-fg);
          --pafk-tier-bg: #e4ebf5; --pafk-tier-fg: #34425c; --pafk-tier-edge: #c7d3e5;
        }
        .pafk-tier-seg small { font-size: 10px; font-weight: 700; opacity: .85; }
        .pafk-tier-seg b { font-weight: 900; }
        .pafk-tier-seg[data-tier="S"] { --pafk-tier-bg: #ffd6d6; --pafk-tier-fg: #8f1010; --pafk-tier-edge: #f2a3a3; }
        .pafk-tier-seg[data-tier="A"] { --pafk-tier-bg: #ffe3c7; --pafk-tier-fg: #8a4300; --pafk-tier-edge: #f5bd85; }
        .pafk-tier-seg[data-tier="B"] { --pafk-tier-bg: #fff2bd; --pafk-tier-fg: #6b5300; --pafk-tier-edge: #e8d27a; }
        .pafk-tier-seg[data-tier="C"] { --pafk-tier-bg: #dcf5cf; --pafk-tier-fg: #2b6312; --pafk-tier-edge: #a9da90; }
        .pafk-tier-seg[data-tier="D"] { --pafk-tier-bg: #d9e9ff; --pafk-tier-fg: #1c4c8c; --pafk-tier-edge: #a6c6ef; }
        #pafk-tier-dialog .${TIER_BADGE} { margin: 0; }
        #pafk-tier-dialog .pafk-tier-seg { min-width: 1.6em; justify-content: center; }
        .mk-spec-name .${TIER_BADGE} { margin: 0; font-size: 15px; }
        .mk-spec-name .pafk-tier-seg { padding: 2px 8px; }
        #pafk-tier-dialog .pafk-mode-switch { display: inline-flex; margin-bottom: 10px; }
        #pafk-tier-dialog .pafk-mode-switch button { border-radius: 0; }
        #pafk-tier-dialog .pafk-mode-switch button:first-child { border-radius: 6px 0 0 6px; }
        #pafk-tier-dialog .pafk-mode-switch button:last-child { border-radius: 0 6px 6px 0; border-inline-start: 0; }
        #pafk-tier-dialog .pafk-mode-switch [aria-pressed="true"] { background: #1958b8; border-color: #1958b8; color: #fff; }
        #pafk-tier-dialog details { margin: 8px 0; }
        #pafk-tier-dialog details summary { cursor: pointer; font-weight: 700; }
        #pafk-tier-dialog details p { margin-top: 6px; }
        .pafk-map-line { display: inline-flex; flex-wrap: wrap; max-width: 100%; align-self: flex-start; align-items: center; gap: 2px 3px; margin: 2px 0 0; font-size: 9.5px; font-weight: 700; line-height: 1.25; white-space: nowrap; }
        .pafk-map-line > .${TIER_BADGE} { flex-wrap: nowrap; gap: 2px; margin: 0; font-size: inherit; line-height: inherit; }
        .pafk-map-line .pafk-tier-seg { gap: 2px; padding: 0 3.5px; border-radius: 4px; }
        .pafk-map-line .pafk-tier-seg small { font-size: 8.5px; opacity: .78; }
        .pafk-map-line .pafk-tier-seg b { font-weight: 800; }
        /* Full-width compact bar inside .mx-card, between .mx-card-in and .mx-acts. */
        .pafk-map-line.is-card {
          display: flex; flex-wrap: wrap; width: 100%; box-sizing: border-box; justify-content: space-between; align-items: center;
          gap: 4px 6px; margin: 6px 0 0; padding: 3px 6px; border-radius: 7px;
          border: 1px solid rgba(25, 88, 184, .14); background: rgba(25, 88, 184, .045);
          font-size: 10px;
        }
        .pafk-map-line.is-card > .${TIER_BADGE} { gap: 3px; }
        .pafk-map-line.is-card .pafk-tier-seg { padding: 1px 4.5px; border-radius: 4px; }
        .pafk-map-line.is-card .pafk-tier-seg small { font-size: 9px; }
        .pafk-map-line.is-card > .pafk-catch-seg { margin-inline-start: auto; padding: 1px 5px; }
        /* Neutral label for the number of Ultra Balls. */
        .pafk-catch-seg { align-items: center; gap: 2px; --pafk-tier-bg: #f2f5fa; --pafk-tier-fg: #22324f; --pafk-tier-edge: #c9d3e2; font-variant-numeric: tabular-nums; white-space: nowrap; }
        .pafk-catch-seg b { font-weight: 700; }
        .pafk-catch-seg img { flex: none; width: 10px; height: 10px; image-rendering: pixelated; }
        .pafk-map-line.is-card .pafk-catch-seg img { width: 11px; height: 11px; }
        .lab-tags .${TIER_BADGE} { margin-inline-start: 2px; align-self: center; }
        .lab-panel.pafk-sheet { grid-column: 1 / -1; --section-color: #1958b8; --section-bg: #eef4ff; }
        .pafk-sheet .pafk-sheet-head { display: flex; flex-wrap: wrap; align-items: flex-start; justify-content: space-between; gap: 8px 16px; }
        .pafk-hunt-link { display: inline-flex; align-items: center; min-height: 32px; padding: 4px 10px; border-radius: 8px; border: 1px solid #b9cdf0; background: #eef4ff; color: #1958b8 !important; font-weight: 800; text-decoration: none; white-space: nowrap; }
        .pafk-hunt-link:hover { background: #dfeaff; }
        .mc-who-id .pafk-hunt-link { box-sizing: border-box; min-height: 40px; max-width: 100%; margin-top: 4px; font-size: 12px; white-space: normal; }
        .mc-who-id .pafk-hunt-link:focus-visible { outline: 2px solid #1958b8; outline-offset: 2px; }
        /* MECÂNICAS → Captura: destaque dourado + ícone ✦ para Shinies em "Sorte acumulada" e "Nesta caça". */
        .mc-panel-h:has(> .pafk-kept-toggle) { gap: 8px; }
        .mc-panel-h:has(> .pafk-kept-toggle) > .mc-panel-side { margin-inline-start: 0; }
        .pafk-kept-toggle {
          flex: none;
          display: inline-flex;
          align-items: center;
          gap: 4px;
          margin-inline-start: auto;
          min-height: 30px;
          padding: 3px 10px;
          border: 1px solid #d99b1e;
          border-radius: 999px;
          background: #fff8e1;
          color: #7a4700;
          font: inherit;
          font-size: 12px;
          font-weight: 800;
          font-variant-numeric: tabular-nums;
          white-space: nowrap;
          cursor: pointer;
          transition: background-color 140ms ease, border-color 140ms ease, color 140ms ease, transform 100ms ease;
        }
        .pafk-kept-toggle:hover { background: #ffefc0; border-color: #c4820a; }
        .pafk-kept-toggle:active { transform: scale(0.96); }
        .pafk-kept-toggle[aria-pressed="true"] {
          background: #c78200;
          border-color: #9a6200;
          color: #fff;
          box-shadow: 0 1px 4px rgba(154, 98, 0, .28);
        }
        .pafk-kept-toggle:focus-visible { outline: 2px solid #c47a00; outline-offset: 2px; }
        .modal .mc-kept > li.pafk-kept-shiny {
          background: linear-gradient(135deg, #fff9e3 0%, #ffefc0 100%) !important;
          border-color: #d99b1e !important;
          box-shadow: inset 3px 0 0 #d99b1e, 0 1px 4px rgba(176, 114, 0, .18);
        }
        .modal .mc-kept > li.pafk-kept-shiny .mc-cap-ic {
          filter: drop-shadow(0 0 2px rgba(217, 155, 30, .45));
        }
        .modal .mc-kept > li.pafk-kept-shiny b { color: #4f2f00; }
        .modal .mc-kept > li.pafk-kept-shiny small { color: #8c5200; font-weight: 800; white-space: nowrap; }
        .modal .mc-kept > li.pafk-kept-shiny small::before { content: "✦ "; color: #c47a00; }
        .modal .mc-kept > li.pafk-kept-shiny em {
          background: #fde08d !important;
          color: #543100 !important;
          box-shadow: inset 0 0 0 1px #dfb040;
          font-weight: 800;
          font-variant-numeric: tabular-nums;
        }
        @media (pointer: coarse) {
          .pafk-kept-toggle { min-height: 40px; }
        }
        .modal .mc-capxs > li.mc-capx.is-shiny {
          background: linear-gradient(135deg, #fff9e3 0%, #ffefc0 100%);
          border-color: #d99b1e;
          box-shadow: inset 4px 0 0 #d99b1e, 0 1px 4px rgba(176, 114, 0, .18);
        }
        .modal .mc-capxs > li.mc-capx.is-shiny .mc-capx-id b { color: #4f2f00; }
        .modal .mc-capxs > li.mc-capx.is-shiny .mc-capx-id small { color: #8c5200; font-weight: 800; }
        .modal .mc-capxs > li.mc-capx.is-shiny .mc-capx-id small::before { content: "✦ "; color: #c47a00; }
        :root[data-theme="dark"] .pafk-kept-toggle {
          background: #33260b;
          border-color: #d9a02b;
          color: #ffd57a;
        }
        :root[data-theme="dark"] .pafk-kept-toggle:hover { background: #44320d; border-color: #f2c14e; }
        :root[data-theme="dark"] .pafk-kept-toggle[aria-pressed="true"] {
          background: #f2c14e;
          border-color: #ffd57a;
          color: #291c00;
        }
        :root[data-theme="dark"] .modal .mc-kept > li.pafk-kept-shiny,
        :root[data-theme="dark"] .modal .mc-capxs > li.mc-capx.is-shiny {
          background: linear-gradient(135deg, #33260b 0%, #271d08 100%) !important;
          border-color: #d9a02b !important;
          box-shadow: inset 3px 0 0 #f2c14e, 0 1px 4px rgba(0, 0, 0, .35);
        }
        :root[data-theme="dark"] .modal .mc-kept > li.pafk-kept-shiny b,
        :root[data-theme="dark"] .modal .mc-capxs > li.mc-capx.is-shiny .mc-capx-id b { color: #fff2cc; }
        :root[data-theme="dark"] .modal .mc-kept > li.pafk-kept-shiny small,
        :root[data-theme="dark"] .modal .mc-capxs > li.mc-capx.is-shiny .mc-capx-id small { color: #ffd57a; }
        :root[data-theme="dark"] .modal .mc-kept > li.pafk-kept-shiny small::before,
        :root[data-theme="dark"] .modal .mc-capxs > li.mc-capx.is-shiny .mc-capx-id small::before { color: #f2c14e; }
        :root[data-theme="dark"] .modal .mc-kept > li.pafk-kept-shiny em {
          background: #4f390c !important;
          color: #ffe399 !important;
          box-shadow: inset 0 0 0 1px #b58220;
        }
        .pafk-sheet .pafk-sheet-ref { display: inline-flex; align-items: center; gap: 6px; font-weight: 700; color: #152964; }
        .pafk-sheet .pafk-sheet-ref select { min-height: 32px; border: 1px solid #bed0ec; border-radius: 6px; padding: 2px 8px; font: inherit; background: #fff; color: inherit; }
        .pafk-sheet .pafk-sheet-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(240px, 1fr)); gap: 10px; margin-top: 10px; }
        .pafk-sheet .pafk-sheet-refnote { margin: 8px 0 0; color: #465982; }
        .pafk-sheet .pafk-sheet-col { padding: 10px 12px; border: 1px solid #d8e4f5; border-radius: 10px; background: #f6f9ff; color: #152964; min-width: 0; }
        .pafk-sheet .pafk-sheet-title { display: flex; flex-wrap: wrap; align-items: center; gap: 6px; margin-bottom: 8px; }
        .pafk-sheet .pafk-sheet-title .${TIER_BADGE} { margin: 0; }
        .pafk-sheet .pafk-sheet-title > span:not(.${TIER_BADGE}) { color: #465982; font-variant-numeric: tabular-nums; }
        .pafk-sheet .pafk-sheet-moves { display: grid; grid-template-columns: 1fr 1fr; gap: 6px; margin: 0 0 8px; padding: 0; list-style: none; }
        .pafk-sheet .pafk-sheet-moves li { padding: 6px 8px; border: 1px solid #c9d8ef; border-radius: 6px; background: #fff; font-weight: 700; overflow-wrap: anywhere; }
        .pafk-sheet .pafk-sheet-moves li.is-filler { border-style: dashed; opacity: 0.85; }
        .pafk-sheet .pafk-sheet-moves li.is-known { border-color: #8fcf9f; background: #ecf9ef; color: #1d6b34; }
        .pafk-sheet .pafk-sheet-moves li.is-known::before { content: '✓ '; }
        .pafk-sheet .pafk-sheet-col p { margin: 0 0 4px; text-wrap: pretty; }
        .pafk-sheet .pafk-sheet-col p > span { color: #465982; }
        .pafk-sheet .pafk-sheet-sum { margin-inline-start: auto; color: #1d6b34 !important; font-weight: 700; }
        .pafk-sheet .pafk-sheet-warn, #pafk-market-filters [data-build-warn] { margin: 6px 0 0 !important; padding: 6px 8px; border-radius: 6px; background: #fff1dc; border: 1px solid #f0b866; color: #6b3d00; font-size: 12px; font-weight: 700; }
        #pafk-tier-dialog .pafk-tier-pagination {
          display: flex;
          flex-wrap: wrap;
          align-items: center;
          justify-content: space-between;
          gap: 8px;
          margin-top: 10px;
          font-variant-numeric: tabular-nums;
        }
        @media (max-width: 600px) {
          #pafk-tier-dialog .pafk-tier-controls { grid-template-columns: repeat(2, minmax(0, 1fr)); }
          #pafk-tier-dialog .pafk-tier-controls label:first-child { grid-column: span 2; }
        }
        /* Conversão compacta das gemas no Mercado da Comunidade ($ e ₽). */
        .pafk-gem-eq {
          display: flex;
          align-items: baseline;
          gap: 3px;
          margin-top: 2px;
          font-size: 10.5px;
          font-weight: 700;
          line-height: 1.15;
          font-variant-numeric: tabular-nums;
          white-space: nowrap;
          letter-spacing: -0.01em;
        }
        .pafk-gem-eq .pafk-gem-usd { color: #0b6e4f; }
        .pafk-gem-eq .pafk-gem-sep { color: #8a97b0; font-weight: 600; }
        .pafk-gem-eq .pafk-gem-gold { color: #945600; }
        .pafk-gem-eq .pafk-gem-gold.is-missing { color: #6e7b94; font-weight: 600; }
        .pafk-gem-eq.is-inline {
          display: inline-flex;
          margin-top: 0;
          margin-inline-start: 4px;
          padding: 1px 5px;
          border-radius: 5px;
          background: rgba(21, 41, 100, .06);
          font-size: 10px;
          vertical-align: middle;
        }
        .pafk-gem-eq.is-chip {
          display: inline-flex;
          margin-top: 0;
          margin-inline-start: 4px;
          padding-inline-start: 6px;
          border-left: 1px solid rgba(21, 41, 100, .18);
          font-size: 10.5px;
        }
        :root[data-theme="dark"] .pafk-gem-eq .pafk-gem-usd { color: #5eead4; }
        :root[data-theme="dark"] .pafk-gem-eq .pafk-gem-sep { color: #7a8499; }
        :root[data-theme="dark"] .pafk-gem-eq .pafk-gem-gold { color: #f2c14e; }
        :root[data-theme="dark"] .pafk-gem-eq .pafk-gem-gold.is-missing { color: #9aa4b8; }
        :root[data-theme="dark"] .pafk-gem-eq.is-inline { background: rgba(255, 255, 255, .08); }
        :root[data-theme="dark"] .pafk-gem-eq.is-chip { border-left-color: rgba(255, 255, 255, .18); }
        /* Base de preços: faixa do Histórico, marca do que já foi gravado e preço no anúncio novo. */
        .pafk-price-strip {
          display: flex; flex-wrap: wrap; align-items: center; gap: 4px 10px;
          margin: 8px 0; padding: 6px 10px;
          border: 1px solid #c9d8ef; border-radius: 9px;
          background: #f6f9ff; color: #50628a; font-size: 12px; font-variant-numeric: tabular-nums;
        }
        .pafk-price-strip b { color: #152964; }
        .pafk-price-strip i { flex: 1 1 auto; }
        .pafk-price-strip .is-new { color: #157347; font-weight: 700; }
        .pafk-price-strip .is-shared { color: #157347; }
        .pafk-price-strip .is-error { color: #b42318; }
        :is(.pafk-price-strip, .pafk-price-box) a { color: #1958b8; font-weight: 700; text-decoration: none; }
        :is(.pafk-price-strip, .pafk-price-box) a:hover { text-decoration: underline; }
        .pafk-price-strip button {
          padding: 3px 9px; border: 1px solid #aac6ee; border-radius: 7px;
          background: #fff; color: #1958b8; font: inherit; font-weight: 700; cursor: pointer;
        }
        .pafk-price-strip button:hover { background: #e8f0fd; }
        [data-pafk-price-known] { border-top: 2px solid #2b9560 !important; }
        [data-pafk-price-known]::before {
          content: '✓ Daqui para baixo já está gravado'; display: block; grid-column: 1 / -1;
          padding: 4px 10px; color: #157347; font-size: 12px; font-weight: 700;
        }
        [data-pafk-deal] { outline: 2px solid #2b9560; outline-offset: -2px; }
        .pafk-deal {
          display: block; width: max-content; max-width: 100%; margin-top: 4px; padding: 2px 7px; border-radius: 6px;
          background: #157347; color: #fff; font-size: 11px; font-weight: 600; line-height: 1.35; font-variant-numeric: tabular-nums;
        }
        .pafk-deal b { color: inherit; font-size: 12.5px; font-weight: 800; }
        .pafk-price-box {
          position: relative; display: grid; gap: 2px; margin: 0 0 10px; padding: 8px 10px;
          border: 1px solid #c9d8ef; border-radius: 9px;
          background: #f6f9ff; color: #50628a; font-size: 12px; font-variant-numeric: tabular-nums;
        }
        .pafk-price-box p { display: flex; flex-wrap: wrap; align-items: baseline; gap: 2px 8px; margin: 0; }
        .pafk-price-box p.pafk-price-note { display: block; }
        .pafk-price-box p b { color: #152964; font-size: 17px; }
        .pafk-price-box small { flex-basis: 100%; font-size: 12px; font-weight: 700; }
        .pafk-price-box em { color: #945600; font-style: normal; font-weight: 700; }
        .pafk-price-box a { justify-self: start; }
        :root[data-theme="dark"] :is(.pafk-price-strip, .pafk-price-box) { border-color: #2e3e61; background: #1a243a; color: #9eb0d4; }
        :root[data-theme="dark"] :is(.pafk-price-strip b, .pafk-price-box p b) { color: #eaf0ff; }
        :root[data-theme="dark"] :is(.pafk-price-strip, .pafk-price-box) a { color: #8ab6ff; }
        :root[data-theme="dark"] .pafk-price-strip button { border-color: #2e3e61; background: #1d2f52; color: #8ab6ff; }
        :root[data-theme="dark"] .pafk-price-strip :is(.is-new, .is-shared) { color: #5cd69a; }
        :root[data-theme="dark"] [data-pafk-price-known]::before { color: #5cd69a; }
        :root[data-theme="dark"] .pafk-price-strip .is-error { color: #ff8a80; }
        :root[data-theme="dark"] .pafk-price-box em { color: #f2c14e; }
      `;
      document.head.append(style);
    }

    // ==== src/market/state.js ====
    // Estado do painel do mercado e resultado dos filtros.
    const SPECIES_ROWS = '.mk-sptable .mk-itr.mk-spr, .mk-grid > article.mk-sp';

    function filterMarketRows(root, view, mode) {
      const grouped = view === 'grouped';
      const browsing = view !== 'species';
      const bySpecies = browsing && speciesFilterCount();
      const byOffer = !grouped && (offerFilterCount() || marketSearch.potential);
      const active = Boolean(bySpecies || byOffer);
      const rows = [...root.querySelectorAll(grouped ? SPECIES_ROWS : OFFER_ROW)];
      let matched = 0;
      let unknown = 0;
      for (const row of rows) {
        const result = matchMarketRow(row, mode, bySpecies, byOffer);
        row.toggleAttribute(FILTERED_ATTR, result === false || (marketSearch.potential && result === null));
        if (result === true) matched++;
        if (result === null) unknown++;
      }
      return { active, total: rows.length, matched, unknown };
    }

    function matchMarketRow(row, mode, bySpecies, byOffer) {
      if (!bySpecies && !byOffer) return true;
      const sprite = potentialSprite(row.querySelector('img.mk-front'));
      const dex = row.querySelector('[data-species]')?.dataset.species ?? sprite?.[1];
      if (bySpecies && !matchesMarketSpecies(dex, mode)) return false;
      if (!byOffer) return true;
      const offer = readOffer(row);
      const ivMatch = matchOffer(offer, filters);
      if (!marketSearch.potential || ivMatch === false) return ivMatch;
      const profile = potentialProfile(dex, sprite, mode);
      const tier = Number(row.querySelector('.mk-tier')?.textContent.trim().match(/^Tier\s+([1-5])$/i)?.[1]);
      const potential = assessPotential({ profile, ...offer, tier }, mode);
      if (potential && !potential.ok) return false;
      return potential ? ivMatch : null;
    }

    function offerFilterCount() {
      return filters.natures.size + filters.minimums.size;
    }

    function showMarketResults(main, view, nativeNature) {
      const grouped = view === 'grouped';
      const mode = readMode();
      const { active, total, matched, unknown } = filterMarketRows(main, view, mode);
      let message = '';
      if (active && (total || main.querySelector('.mk-empty p'))) {
        const place = view === 'species' ? 'nesta espécie' : 'nesta página';
        const kind = grouped ? 'espécies' : 'anúncios';
        message = matched ? `${matched} de ${total} ${kind} passam pelos filtros ${place}.`
          : `Nenhum resultado confirmado ${place}.`;
        if (unknown) message += ` Sem dados suficientes: ${unknown}.`;
      }
      if (filters.natures.size && NATURES.includes(nativeNature)) {
        message += ` O filtro do jogo está em ${nativeNature}. Use “Todas as naturezas” nele para combinar várias.`;
      }
      showMarketMessage(message);
    }

    let scope = null;
    let recommendationDex = null;
    let tierDialog = null;
    let filters = emptyFilters();
    let pending = false;
    let stylesInstalled = false;
    const panel = createPanel(next => {
      if (!scope || !panel.isConnected) return;
      filters = next;
      saveFilters(scope, filters);
      syncMarket();
    });
    const form = panel.querySelector('form');
    const title = panel.querySelector('h3');
    const marketFilterSummary = panel.querySelector('[data-market-filter-count]');

    function ensureStyles() {
      if (stylesInstalled) return;
      installStyles();
      stylesInstalled = true;
    }

    // ==== src/tiers/pc-potential.js ====
    // Pedido do usuário (2026-11-23): o PC do jogo só filtra por IV total, e achar Pokémon com
    // potencial na caixa é difícil. Cada cartão do PC (`.t5-mon.pcx[data-pc]`) é lido do DOM e
    // comparado com a build da espécie no guia (forma final de referência, lista escolhida):
    //   - IV do ataque principal (o primeiro entre Atq e Atq. Esp. nos IVs prioritários) ≥ 28;
    //   - HP e Velocidade ≥ 25 (secundários, valem para todos);
    //   - classe de IV do jogo Tier 1 ou 2.
    // Esses são os valores padrão; o jogador escolhe outros na barra (pedido do usuário, 2026-11-23).
    // A natureza que aumenta o ataque principal não é exigida: só aparece como ponto positivo (em verde no cartão).
    // Quem tem potencial ganha uma tag pequena "POT" ao lado do nome; os outros continuam visíveis.
    // A natureza que aumenta o ataque principal fica em verde (▲) e a que reduz, em vermelho (▼).
    // Os botões "★ Potencial" (ligava os filtros do jogo) e "Próxima com potencial" (passava as páginas)
    // saíram na 2.0.0: o jogo agora bloqueia e reporta cliques enviados por scripts.
    const POT_DEFAULT_RULES = { main: PRIORITY_IV, hp: 25, spe: 25, tier: 2 };
    const POT_RULES_KEY = 'pokeafk-market-filtros:pc-potential-rules';
    const POT_RULE_FIELDS = [
      ['main', 'Ataque', 'IV mínimo no ataque principal da build (Atq ou Atq. Esp.)'],
      ['hp', 'HP', 'IV mínimo de HP'],
      ['spe', 'Vel', 'IV mínimo de Velocidade'],
    ];
    const POT_ATTR = 'data-pafk-pot';
    const POT_CARD = '.t5-pc [data-pc-zone] .t5-mon.pcx[data-pc]';
    const POT_BOX_CARD = '.t5-pc [data-pc-zone="box"] .t5-mon.pcx[data-pc]';

    let potStylesInstalled = false;

    function readPotRules() {
      let saved = {};
      try {
        saved = JSON.parse(localStorage.getItem(POT_RULES_KEY) ?? '{}') ?? {};
      } catch {
        saved = {};
      }
      const pick = (key, low, high) => {
        const value = Number(saved[key]);
        return Number.isInteger(value) && value >= low && value <= high ? value : POT_DEFAULT_RULES[key];
      };
      return { main: pick('main', 0, 31), hp: pick('hp', 0, 31), spe: pick('spe', 0, 31), tier: pick('tier', 1, 5) };
    }

    function savePotRules(rules) {
      try {
        localStorage.setItem(POT_RULES_KEY, JSON.stringify(rules));
      } catch {
        // Without storage the values last until the page reloads.
      }
    }

    let potRules = readPotRules();
    // A barra começa minimizada (pedido do usuário, 2026-12-07); o estado vale até recarregar a página.
    let potBarOpen = false;

    // Reference build: the profile of the sprite's form (Megas) or the species' best final evolution.
    function potentialProfile(dex, sprite, mode) {
      const form = sprite?.[2] ? MARKET_GUIDE?.profiles?.[`${sprite[1]}${sprite[2]}`] : null;
      if (form && rated(form, mode)) return form;
      return speciesRating(dex ?? sprite?.[1], mode);
    }

    function potentialSprite(image) {
      return image?.getAttribute('src')?.match(/\/assets\/mon\/front\/(\d+)(-[\w-]+?)?s?\.png(?:[?#].*)?$/);
    }

    function mainAttackStat(profile, mode) {
      const first = profile[mode]?.priority?.find(stat => stat === 'atk' || stat === 'spa');
      if (first) return first;
      return profile.stats.atk >= profile.stats.spa ? 'atk' : 'spa';
    }

    function readPcCard(card) {
      const ivs = {};
      for (const cell of card.querySelectorAll('.pcx-ivc')) {
        const stat = statKeyFromLabel(cell.querySelector('small')?.textContent);
        const value = Number(cell.querySelector('b')?.textContent.trim());
        if (stat && Number.isFinite(value)) ivs[stat] = value;
      }
      const tier = Number(card.querySelector('.pcx-tier')?.textContent.match(/(\d)/)?.[1]);
      // In sale mode the card shows the price instead of the nature.
      const nature = card.querySelector('.pcx-nat')?.textContent.trim() || null;
      return { ivs, tier, nature };
    }

    function assessPotential({ profile, ivs, tier, nature }, mode) {
      if (!profile || !Number.isInteger(tier) || tier < 1 || tier > 5) return null;
      const main = mainAttackStat(profile, mode);
      const checks = [
        { stat: main, need: potRules.main },
        { stat: 'hp', need: potRules.hp },
        { stat: 'spe', need: potRules.spe },
      ].map(check => ({ ...check, value: ivs[check.stat], ok: ivs[check.stat] >= check.need }));
      if (checks.some(check => !validIV(check.value))) return null;
      const effect = nature ? NATURE_EFFECTS.get(nature) : null;
      let natureFit = null;
      if (effect && effect.up !== effect.down) {
        if (effect.up === main) natureFit = 'up';
        else if (effect.down === main) natureFit = 'down';
      }
      const ok = tier <= potRules.tier && checks.every(check => check.ok);
      return { ok, profile, main, checks, tier, nature, natureFit };
    }

    function evaluatePotential(card, mode) {
      const profile = potentialProfile(null, potentialSprite(card.querySelector('.pcx-spr')), mode);
      return assessPotential({ profile, ...readPcCard(card) }, mode);
    }

    function potTitle(result, mode) {
      const reference = result.profile.name;
      const parts = result.checks.map(({ stat, value, need, ok }) =>
        `${STAT_LABELS.get(stat)} ${value}/31 (mín. ${need}) ${ok ? '✓' : '✗'}`);
      parts.push(`classe de IV Tier ${result.tier} (até Tier ${potRules.tier}) ${result.tier <= potRules.tier ? '✓' : '✗'}`);
      let natureText = '';
      if (result.natureFit === 'up') natureText = `Natureza ${result.nature} aumenta ${STAT_LABELS.get(result.main)} (ponto positivo).`;
      else if (result.natureFit === 'down') natureText = `Natureza ${result.nature} reduz ${STAT_LABELS.get(result.main)}.`;
      const head = result.ok ? 'Potencial' : 'Sem potencial';
      return `${head} (${MODES[mode].title}, ${reference}: ataque principal ${STAT_LABELS.get(result.main)}). `
        + `${parts.join(' · ')}.${natureText ? ` ${natureText}` : ''}`;
    }

    function applyPotentialDecoration(container, mode, { result, ivCells, natureCell, placeTag }) {
      const stamp = `${mode}:${potRules.main}-${potRules.hp}-${potRules.spe}-${potRules.tier}:`;
      if (container.getAttribute(POT_ATTR)?.startsWith(stamp)) return;
      container.querySelectorAll('.pafk-pot-iv').forEach(cell => cell.classList.remove('pafk-pot-iv', 'is-low'));
      container.querySelectorAll('.pafk-pot-tag').forEach(tag => tag.remove());
      container.querySelectorAll('.pafk-pot-nat').forEach(cell => cell.classList.remove('pafk-pot-nat', 'is-down'));
      // The game's own title is kept aside so a mode change does not stack two explanations.
      if (!container.hasAttribute('data-pafk-title')) container.setAttribute('data-pafk-title', container.title);
      container.title = container.getAttribute('data-pafk-title');
      const resolved = typeof result === 'function' ? result() : result;
      if (!resolved) {
        container.setAttribute(POT_ATTR, `${stamp}unknown`);
        return;
      }
      container.setAttribute(POT_ATTR, `${stamp}${resolved.ok ? 'yes' : 'no'}`);
      if (natureCell && resolved.natureFit) {
        natureCell.classList.add('pafk-pot-nat');
        natureCell.classList.toggle('is-down', resolved.natureFit === 'down');
      }
      // Pedido do usuário: em todos os cartões/ofertas, os 3 IVs que contam têm borda verde (atinge o mínimo)
      // ou vermelha (abaixo do mínimo), e o motivo vai no title.
      const wanted = new Map(resolved.checks.map(check => [check.stat, check]));
      for (const cell of ivCells) {
        const check = wanted.get(statKeyFromLabel(cell.querySelector('small')?.textContent));
        if (check) cell.classList.add('pafk-pot-iv', ...(check.ok ? [] : ['is-low']));
      }
      container.title = [container.getAttribute('data-pafk-title'), potTitle(resolved, mode)].filter(Boolean).join(' · ');
      if (!resolved.ok) return;
      const tag = document.createElement('span');
      tag.className = 'pafk-pot-tag';
      tag.dataset.pafk = '';
      tag.textContent = 'POT';
      tag.setAttribute('aria-label', 'Tem potencial');
      placeTag(tag);
    }

    function decoratePcCard(card, mode) {
      applyPotentialDecoration(card, mode, {
        result: () => evaluatePotential(card, mode),
        ivCells: card.querySelectorAll('.pcx-ivc'),
        natureCell: card.querySelector('.pcx-nat'),
        placeTag: tag => card.querySelector('.pcx-top')?.append(tag),
      });
    }

    function boxPageCounts() {
      const cards = [...document.querySelectorAll(POT_BOX_CARD)];
      return { total: cards.length, found: cards.filter(card => card.getAttribute(POT_ATTR)?.endsWith(':yes')).length };
    }

    function potToolbar(tools, mode) {
      let bar = tools.querySelector(':scope > .pafk-pot');
      if (!bar) {
        bar = document.createElement('div');
        bar.className = 'pafk-pot';
        bar.dataset.pafk = '';
        bar.innerHTML = `
          <button type="button" class="pafk-pot-open" data-pot-open aria-expanded="false" title="Escolher a lista e os mínimos que contam como potencial"></button>
          <span class="pafk-pot-body" data-pot-body hidden>
          <span class="pafk-pot-modes" role="group" aria-label="Build de referência">
            ${Object.entries(MODES).map(([key, info]) => `<button type="button" data-pot-mode="${key}" aria-pressed="false">${info.short}</button>`).join('')}
          </span>
          <span class="pafk-pot-rules" role="group" aria-label="O que conta como potencial">
            ${POT_RULE_FIELDS.map(([key, label, hint]) => `<label title="${hint}"><span>${label} ≥</span><select data-pot-rule="${key}" aria-label="${hint}">${Array.from({ length: 32 }, (_, value) => `<option value="${value}">${value}</option>`).join('')}</select></label>`).join('')}
            <label title="Classe de IV do jogo (Tier 1 é a melhor)"><span>Classe até</span><select data-pot-rule="tier" aria-label="Classe de IV máxima">${[1, 2, 3, 4, 5].map(value => `<option value="${value}">Tier ${value}</option>`).join('')}</select></label>
            <button type="button" class="pafk-pot-reset" data-pot-reset title="Voltar a ataque ≥ ${POT_DEFAULT_RULES.main}, HP e Vel ≥ ${POT_DEFAULT_RULES.hp}, até Tier ${POT_DEFAULT_RULES.tier}">Padrão</button>
          </span>
          </span>
          <span class="pafk-pot-status" data-pot-status aria-live="polite"></span>`;
        bar.addEventListener('click', event => {
          const button = event.target.closest('button');
          if (!button) return;
          event.stopPropagation();
          if (button.matches('[data-pot-open]')) {
            potBarOpen = !potBarOpen;
          } else if (button.dataset.potMode) {
            saveMode(button.dataset.potMode);
          } else if (button.matches('[data-pot-reset]')) {
            potRules = { ...POT_DEFAULT_RULES };
            savePotRules(potRules);
          }
          decoratePc();
        });
        bar.addEventListener('change', event => {
          const select = event.target.closest('[data-pot-rule]');
          if (!select) return;
          event.stopPropagation();
          potRules = { ...potRules, [select.dataset.potRule]: Number(select.value) };
          savePotRules(potRules);
          decoratePc();
        });
        // Keys typed in the selects must not reach the game's shortcuts.
        bar.addEventListener('keydown', event => event.stopPropagation());
        tools.append(bar);
      }
      const opener = bar.querySelector('[data-pot-open]');
      const openerText = `${potBarOpen ? '▾' : '▸'} Potencial · ${MODES[mode]?.short ?? mode}`;
      if (opener.textContent !== openerText) opener.textContent = openerText;
      opener.setAttribute('aria-expanded', String(potBarOpen));
      bar.querySelector('[data-pot-body]').hidden = !potBarOpen;
      for (const button of bar.querySelectorAll('[data-pot-mode]')) {
        button.setAttribute('aria-pressed', String(button.dataset.potMode === mode));
      }
      for (const select of bar.querySelectorAll('[data-pot-rule]')) {
        const value = String(potRules[select.dataset.potRule]);
        if (select.value !== value) select.value = value;
      }
      const { total, found } = boxPageCounts();
      const text = found ? `${found} de ${total} com potencial nesta página` : `Nenhum dos ${total} desta página tem potencial`;
      const status = bar.querySelector('[data-pot-status]');
      if (status.textContent !== text) status.textContent = text;
    }

    function ensurePotStyles() {
      if (potStylesInstalled) return;
      potStylesInstalled = true;
      const style = document.createElement('style');
      style.dataset.pafk = '';
      style.textContent = `
        .t5-pc .pcx-nat.pafk-pot-nat { color: #1d6b34; font-weight: 900; }
        .t5-pc .pcx-nat.pafk-pot-nat::before { content: "▲ "; }
        .t5-pc .pcx-nat.pafk-pot-nat.is-down { color: #b3261e; }
        .t5-pc .pcx-nat.pafk-pot-nat.is-down::before { content: "▼ "; }
        .t5-pc .pcx-top .pafk-pot-tag {
          flex: none; margin-left: 4px; padding: 0 4px; border: 1px solid #c79400; border-radius: 4px;
          background: #ffd34d; color: #5a3b00; font-size: 9px; font-weight: 900; line-height: 14px; letter-spacing: .03em;
        }
        .t5-pc .pcx-ivc.pafk-pot-iv { outline: 2px solid #1f9d55; outline-offset: 0; border-radius: 4px; }
        .t5-pc .pcx-ivc.pafk-pot-iv.is-low { outline-color: #d93025; }
        .mk .pafk-pot-nat { color: #1d6b34 !important; font-weight: 900; }
        .mk .pafk-pot-nat::before { content: "▲ "; }
        .mk .pafk-pot-nat.is-down { color: #b3261e !important; }
        .mk .pafk-pot-nat.is-down::before { content: "▼ "; }
        .mk .mk-ivs > .pafk-pot-iv { outline: 2px solid #1f9d55; outline-offset: -1px; border-radius: 4px; }
        .mk .mk-ivs > .pafk-pot-iv.is-low { outline-color: #d93025; }
        .mk .pafk-pot-tag {
          display: inline-block; flex: none; margin-left: 4px; padding: 0 4px; border: 1px solid #c79400;
          border-radius: 4px; background: #ffd34d; color: #5a3b00; font-size: 9px; font-weight: 900;
          line-height: 14px; letter-spacing: .03em; vertical-align: middle;
        }
        .t5-pc-tools .pafk-pot {
          display: flex; flex-wrap: wrap; align-items: center; gap: 6px; flex-basis: 100%;
          font-size: 12px; color: #152964;
        }
        .pafk-pot button {
          min-height: 34px; padding: 4px 12px; border: 2px solid #14206b; border-radius: 8px;
          background: #fff; color: #14206b; font: inherit; font-weight: 800; cursor: pointer;
          box-shadow: 0 2px 0 #14206b;
        }
        .pafk-pot .pafk-pot-body[hidden] { display: none; }
        .pafk-pot .pafk-pot-body { display: inline-flex; flex-wrap: wrap; align-items: center; gap: 6px; }
        .pafk-pot .pafk-pot-open { min-height: 28px; padding: 2px 10px; box-shadow: none; border-width: 1px; }
        .pafk-pot-modes { display: inline-flex; }
        .pafk-pot-modes button { border-radius: 0; min-width: 48px; }
        .pafk-pot-modes button:first-child { border-radius: 8px 0 0 8px; }
        .pafk-pot-modes button + button { border-left-width: 0; }
        .pafk-pot-modes button:last-child { border-radius: 0 8px 8px 0; }
        .pafk-pot-modes button[aria-pressed="true"] { background: #14206b; color: #fff; }
        .pafk-pot-rules { display: inline-flex; flex-wrap: wrap; align-items: center; gap: 6px; }
        .pafk-pot-rules label { display: inline-flex; align-items: center; gap: 4px; font-weight: 800; }
        .pafk-pot-rules select {
          min-height: 34px; padding: 2px 4px; border: 2px solid #14206b; border-radius: 8px;
          background: #fff; color: #14206b; font: inherit; font-weight: 800; font-variant-numeric: tabular-nums;
        }
        .pafk-pot-status { font-variant-numeric: tabular-nums; font-weight: 700; color: #465982; }
      `;
      document.head.append(style);
    }

    function decoratePc() {
      const pc = document.querySelector('.t5-pc');
      if (!pc) return;
      ensurePotStyles();
      const mode = readMode();
      for (const card of document.querySelectorAll(POT_CARD)) decoratePcCard(card, mode);
      const tools = pc.querySelector('[data-pc-zone="box"] .t5-pc-tools');
      if (tools) potToolbar(tools, mode);
    }

    // ==== src/market/offer-potential.js ====
    // Pedido do usuário (2026-11-30): os anúncios do mercado ganham os mesmos destaques do PC.
    // Os 3 IVs que contam para o potencial (ataque principal da build, HP e Velocidade) ficam com
    // contorno verde (atinge o mínimo) ou vermelho; a natureza que aumenta o ataque principal fica
    // verde com ▲ e a que reduz, vermelha com ▼; quem passa ganha a tag "POT" ao lado da classe de IV.
    // Mesmas regras e mesma lista (PvE ou Comp) do PC (`potRules`, `readMode`). Só marca, não esconde.
    // Cartões (`article.mk-offer`: tag em `.mk-oc-top`, natureza em `.mk-offer-who > small`) e linhas
    // (`article.mk-lr`: tag em `.mk-lr-tags`, natureza em `.mk-lr-nature`).
    function decorateMarketOffer(row, mode) {
      const tierCell = row.querySelector('.mk-tier');
      applyPotentialDecoration(row, mode, {
        result: () => {
          const sprite = potentialSprite(row.querySelector('img.mk-front'));
          const dex = row.querySelector('[data-species]')?.dataset.species ?? sprite?.[1];
          const tier = Number(tierCell?.textContent.trim().match(/^Tier\s+([1-5])$/i)?.[1]);
          return assessPotential({ profile: potentialProfile(dex, sprite, mode), ...readOffer(row), tier }, mode);
        },
        ivCells: row.querySelector('.mk-ivs')?.children ?? [],
        natureCell: row.querySelector('.mk-lr-nature, :scope > .mk-offer-who > small'),
        placeTag: tag => tierCell?.after(tag),
      });
    }

    function decorateMarketOffers(main) {
      const rows = main.querySelectorAll(OFFER_ROW);
      if (!rows.length) return;
      ensurePotStyles();
      const mode = readMode();
      for (const row of rows) decorateMarketOffer(row, mode);
    }

    // ==== src/market/search.js ====
    // Busca por espécie, tier da lista e potencial (os limites são os mesmos do PC).
    const MARKET_SEARCH_KEY = 'pokeafk-market-filtros:busca';
    const MARKET_SPECIES = DEX.flatMap((entry, dex) => entry ? [[String(dex), entry.split(':')[0]]] : []);
    const MARKET_SPECIES_NAMES = new Map(MARKET_SPECIES);
    const marketSpeciesOptions = MARKET_SPECIES.map(([dex, name]) => ({ dex, name, query: marketSearchText(name) }))
      .sort((a, b) => a.name.localeCompare(b.name, 'pt-BR'));

    function marketSearchText(value) {
      return value.toLowerCase().normalize('NFD').replace(/[^\p{L}\p{N}♀♂]/gu, '');
    }

    function marketSearchSet(saved, valid) {
      return new Set(Array.isArray(saved) ? saved.filter(value => valid.includes(value)) : []);
    }

    function readMarketSearch() {
      let saved;
      try {
        saved = JSON.parse(localStorage.getItem(MARKET_SEARCH_KEY));
      } catch {
        // A busca ainda funciona durante esta sessão.
      }
      const dexes = [...MARKET_SPECIES_NAMES.keys()];
      const include = marketSearchSet(saved?.include, dexes);
      const exclude = marketSearchSet(saved?.exclude, dexes);
      for (const dex of exclude) include.delete(dex);
      return { include, exclude, tiers: marketSearchSet(saved?.tiers, TIERS), potential: saved?.potential === true };
    }

    let marketSearch = readMarketSearch();

    function speciesFilterCount() {
      return marketSearch.include.size + marketSearch.exclude.size + marketSearch.tiers.size;
    }

    function matchesMarketSpecies(dex, mode) {
      const { include, exclude, tiers } = marketSearch;
      return !exclude.has(dex) && (!include.size || include.has(dex))
        && (!tiers.size || tiers.has(speciesRating(dex, mode)?.[mode].tier));
    }

    function saveMarketSearch() {
      const { include, exclude, tiers, potential } = marketSearch;
      try {
        localStorage.setItem(MARKET_SEARCH_KEY, JSON.stringify({ include: [...include], exclude: [...exclude], tiers: [...tiers], potential }));
      } catch {
        // A seleção continua ativa mesmo sem armazenamento.
      }
    }

    const marketSearchTools = document.createElement('section');
    marketSearchTools.className = 'pafk-market-search';
    marketSearchTools.innerHTML = `
      <div class="pafk-market-search-controls">
        <details data-market-picker>
          <summary>Incluir ou excluir espécies</summary>
          <label class="pafk-sr-only" for="pafk-market-species-query">Nome ou número na Pokédex</label>
          <input id="pafk-market-species-query" type="search" placeholder="Nome ou nº na Pokédex" autocomplete="off" spellcheck="false">
          <p role="status" data-market-picker-status></p>
          <ul data-market-species-options></ul>
        </details>
        <label data-market-mode-label>Lista <select data-market-mode>
          ${Object.entries(MODES).map(([mode, { label }]) => `<option value="${mode}">${label}</option>`).join('')}
        </select></label>
        <fieldset class="pafk-market-tiers" data-market-tiers>
          <legend class="pafk-sr-only">Ranking de espécies</legend>
          <span aria-hidden="true">Ranking</span>
          ${TIERS.map(tier => `<button type="button" class="pafk-tier-seg" data-tier="${tier}" data-market-tier="${tier}" aria-label="Tier ${tier}" aria-pressed="false">${tier}</button>`).join('')}
        </fieldset>
        <label data-market-potential-label><input type="checkbox" data-market-potential> Só com potencial</label>
        <button type="button" data-market-clear>Limpar busca</button>
      </div>
      <div class="pafk-market-chips" data-market-chips role="group" aria-label="Espécies selecionadas" hidden></div>
      <details data-market-pot-rules>
        <summary>Limites de potencial da Caixa <span data-market-rule-summary></span></summary>
        <div class="pafk-market-rule-controls">
          ${POT_RULE_FIELDS.map(([key, label, tip]) => `
            <label title="${tip}">${label} ≥ <select data-market-rule="${key}" aria-label="${tip}">
              ${Array.from({ length: 32 }, (_, iv) => `<option>${iv}</option>`).join('')}
            </select></label>`).join('')}
          <label>Classe de IV até <select data-market-rule="tier">
            ${[1, 2, 3, 4, 5].map(tier => `<option value="${tier}">Tier ${tier}</option>`).join('')}
          </select></label>
          <button type="button" data-market-pot-reset>Padrão</button>
        </div>
      </details>`;
    panel.querySelector('form').before(marketSearchTools);
    panel.dataset.pafk = '';
    panel.addEventListener('click', event => event.stopPropagation());
    panel.addEventListener('keydown', event => {
      if (event.target.matches('input, select')) event.stopPropagation();
    });

    const marketPicker = marketSearchTools.querySelector('[data-market-picker]');
    const marketPickerInput = marketPicker.querySelector('input');
    const marketPickerList = marketPicker.querySelector('[data-market-species-options]');
    const marketChips = marketSearchTools.querySelector('[data-market-chips]');
    const marketMode = marketSearchTools.querySelector('[data-market-mode]');
    const marketPotential = marketSearchTools.querySelector('[data-market-potential]');
    const marketClear = marketSearchTools.querySelector('[data-market-clear]');
    const marketRuleDetails = marketSearchTools.querySelector('[data-market-pot-rules]');

    function renderSpeciesOptions() {
      const query = marketSearchText(marketPickerInput.value);
      const number = /^\d+$/.test(query) ? String(Number(query)) : null;
      const matches = query ? marketSpeciesOptions.filter(option => number
        ? option.dex === number : option.query.includes(query)) : [];
      marketPicker.querySelector('[data-market-picker-status]').textContent = matches.length > 8
        ? 'Digite mais letras para refinar a busca.' : query && !matches.length ? 'Nenhuma espécie encontrada.' : '';
      marketPickerList.replaceChildren(...matches.slice(0, 8).map(({ dex, name }) => {
        const row = document.createElement('li');
        row.innerHTML = '<span></span><button type="button" data-pick-species="include">Incluir</button>'
          + '<button type="button" data-pick-species="exclude">Excluir</button>';
        row.firstElementChild.textContent = name;
        for (const button of row.querySelectorAll('button')) {
          button.dataset.dex = dex;
          button.setAttribute('aria-label', `${button.textContent} ${name}`);
        }
        return row;
      }));
      syncSpeciesOptions();
    }

    function syncSpeciesOptions() {
      for (const button of marketPickerList.querySelectorAll('[data-pick-species]')) {
        button.setAttribute('aria-pressed', String(marketSearch[button.dataset.pickSpecies].has(button.dataset.dex)));
      }
    }

    function renderMarketChips() {
      marketChips.replaceChildren(...['include', 'exclude'].flatMap(key => [...marketSearch[key]].map(dex => {
        const name = MARKET_SPECIES_NAMES.get(dex);
        const included = key === 'include';
        const button = document.createElement('button');
        button.type = 'button';
        button.dataset.removeSpecies = key;
        button.dataset.dex = dex;
        button.textContent = `${included ? '+' : '−'} ${name} ×`;
        button.setAttribute('aria-label', `Remover ${name} das espécies ${included ? 'incluídas' : 'excluídas'}`);
        return button;
      })));
    }

    function syncMarketSearch(view) {
      const browsing = view !== 'species';
      const grouped = view === 'grouped';
      marketPicker.hidden = !browsing;
      marketMode.closest('label').hidden = !browsing;
      marketMode.value = readMode();
      marketSearchTools.querySelector('[data-market-tiers]').hidden = !browsing;
      marketChips.hidden = !browsing || !marketChips.childElementCount;
      marketPotential.closest('label').hidden = grouped;
      marketPotential.checked = marketSearch.potential;
      marketClear.hidden = !browsing || !(speciesFilterCount() || marketSearch.potential);
      marketRuleDetails.hidden = grouped || !marketSearch.potential;
      const { main, hp, spe, tier } = potRules;
      const ruleSummary = `· Ataque principal ≥ ${main} · HP ≥ ${hp} · Vel ≥ ${spe} · até Tier ${tier}`;
      const summary = marketRuleDetails.querySelector('[data-market-rule-summary]');
      if (summary.textContent !== ruleSummary) summary.textContent = ruleSummary;
      for (const select of marketRuleDetails.querySelectorAll('[data-market-rule]')) {
        select.value = potRules[select.dataset.marketRule];
      }
      for (const button of marketSearchTools.querySelectorAll('[data-market-tier]')) {
        button.setAttribute('aria-pressed', String(marketSearch.tiers.has(button.dataset.marketTier)));
      }
    }

    function changeMarketSearch() {
      saveMarketSearch();
      renderMarketChips();
      syncSpeciesOptions();
      syncMarket();
    }

    function setMarketPotentialRules(rules) {
      potRules = rules;
      savePotRules(rules);
      syncAll();
    }

    marketPickerInput.addEventListener('input', renderSpeciesOptions);
    marketSearchTools.addEventListener('click', event => {
      const button = event.target.closest('button');
      if (!button) return;
      const { pickSpecies, removeSpecies, dex, marketTier } = button.dataset;
      if (pickSpecies) {
        const selected = marketSearch[pickSpecies];
        if (selected.has(dex)) selected.delete(dex);
        else {
          marketSearch[pickSpecies === 'include' ? 'exclude' : 'include'].delete(dex);
          selected.add(dex);
        }
      } else if (removeSpecies) {
        marketSearch[removeSpecies].delete(dex);
        marketPicker.querySelector('summary').focus();
      } else if (marketTier) {
        if (!marketSearch.tiers.delete(marketTier)) marketSearch.tiers.add(marketTier);
      } else if (button === marketClear) {
        marketSearch = { include: new Set(), exclude: new Set(), tiers: new Set(), potential: false };
        marketPickerInput.value = '';
        renderSpeciesOptions();
        marketPicker.querySelector('summary').focus();
      } else if (button.hasAttribute('data-market-pot-reset')) {
        setMarketPotentialRules({ ...POT_DEFAULT_RULES });
        return;
      } else return;
      changeMarketSearch();
    });

    marketSearchTools.addEventListener('change', ({ target }) => {
      if (target === marketMode) {
        saveMode(marketMode.value);
        syncAll();
      } else if (target === marketPotential) {
        marketSearch.potential = marketPotential.checked;
        changeMarketSearch();
      } else if (target.dataset.marketRule) {
        setMarketPotentialRules({ ...potRules, [target.dataset.marketRule]: Number(target.value) });
      }
    });

    renderMarketChips();

    // Result of the filters on the page the player is looking at. The script no longer turns pages
    // itself (removed in 2.0.0: the game blocks and reports clicks sent by scripts).
    const marketResults = panel.querySelector('[data-market-results]');
    const marketStatus = panel.querySelector('[data-status]');

    function showMarketMessage(message) {
      if (marketStatus.textContent !== message) marketStatus.textContent = message;
      marketResults.hidden = !message;
    }

    // ==== src/tiers/league-export.js ====
    // Captura o que as janelas abertas pelo jogador efetivamente mostram (PC, ficha, Ginásios, Mecânicas,
    // mercado e bolsa), mas só o PC e a ficha ganham botões. O que foi lido fica guardado
    // por conta no armazenamento do Tampermonkey (o jogo não vê), sobrevive ao recarregar a página e é
    // entregue ao Guia da Liga por src/league-bridge.js, na página do guia.
    const {
      LIGA_PREFIX: LEAGUE_STORE_PREFIX,
      LIGA_PING: LEAGUE_STORE_PING,
      COTACAO_KEY: COTACAO_STORE_KEY,
      COTACAO_PING: COTACAO_STORE_PING,
    } = PAFK_BRIDGE_KEYS;
    let lastCotacaoKey = '';
    const leagueStoreReady = typeof GM_getValue === 'function' && typeof GM_setValue === 'function';
    const leagueExportCache = new Map();
    const leagueExportSaved = new Map();
    const leagueExportNames = ['kanto', 'johto', 'hoenn'];
    const leagueExportInt = value => {
      const digits = String(value ?? '').match(/\d[\d.]*/)?.[0];
      return digits === undefined ? undefined : Number(digits.replace(/\./g, ''));
    };
    const leagueExportText = (root, selector) => root?.querySelector(selector)?.textContent.trim();
    const leagueExportAccount = hud => pafkReadAccountName(hud) || undefined;
    const leagueExportXp = node => leagueExportInt(node?.title.match(/XP total:\s*([\d.]+)/i)?.[1]);
    const leagueSameObservedMon = (a, b) => a.dex === b.dex && a.level === b.level && a.shiny === b.shiny;

    function leagueExportCard(card) {
      const info = pafkSpriteInfo(card.querySelector('.pcx-spr')?.getAttribute('src'));
      const dex = info?.dex;
      const level = leagueExportInt(leagueExportText(card, '.pcx-lv'));
      if (!dex || !level) return null;
      const ivs = [...card.querySelectorAll('.pcx-ivc b')].map(node => leagueExportInt(node.textContent));
      const nature = leagueExportText(card, '.pcx-nat');
      const candy = [...card.querySelectorAll('[title]')].some(node => /Doce Dourado.*sobe até/i.test(node.title));
      return {
        id: card.dataset.pc, dex, level, shiny: card.classList.contains('shiny'), seen: Date.now(),
        ...(ivs.length === 6 && ivs.every(value => value >= 0 && value <= 31) ? { ivs } : {}),
        ...(nature ? { nature } : {}), ...(candy || level > 100 ? { candy: true } : {}),
      };
    }

    function leagueExportSheet(sheet) {
      const dex = Number(sheet.dataset.labDex);
      const level = leagueExportInt(leagueExportText(sheet, '.lab-level'));
      if (!dex || !level) return null;
      const stats = readSheetStats(sheet);
      const ivs = readSheetIvs(sheet);
      const nature = readSheetNature(sheet);
      const names = [...sheet.querySelectorAll('section[data-lab-section="golpes"] .mv-name')].map(node => node.textContent.trim());
      const action = sheet.querySelector('.lab-foot-btns :is([data-tobox], [data-lead])');
      return {
        id: action?.dataset.tobox ?? action?.dataset.lead,
        dex, level, shiny: sheet.classList.contains('lab-shiny'), xp: leagueExportInt(leagueExportText(sheet, '.lab-xp strong')),
        ...(stats ? { stats } : {}),
        ...(ivs ? { ivs } : {}),
        ...(nature ? { nature } : {}),
        ...(names.length ? { moves: names.slice(0, 4) } : {}),
        ...(level > 100 ? { candy: true } : {}),
      };
    }

    function leagueExportOffer(row) {
      const sprite = potentialSprite(row.querySelector('img.mk-front'));
      const dex = Number(row.querySelector('[data-species]')?.dataset.species ?? sprite?.[1]);
      const level = leagueExportInt(leagueExportText(row, '.mk-lv'));
      const price = leagueExportInt(row.querySelector('.mk-coin-n[title]')?.title);
      if (!dex || !level || !price || sprite?.[2]) return null;
      const { nature, ivs: byStat } = readOffer(row);
      const ivs = ['hp', 'atk', 'def', 'spa', 'spd', 'spe'].map(stat => byStat[stat]);
      return { dex, level, price, shiny: !!row.querySelector('.mk-badge.is-shiny'), ...(nature ? { nature } : {}),
        ...(ivs.every(Number.isInteger) ? { ivs } : {}), ...(level > 100 ? { candy: true } : {}) };
    }

    function leagueReadProgress(cache) {
      const gyms = document.querySelector('.modal.open .gy-shell');
      if (gyms) {
        for (const node of gyms.querySelectorAll('.gy-map[data-gyr]')) {
          const region = node.dataset.gyr;
          if (!leagueExportNames.includes(region)) continue;
          const row = cache.progress[region] ??= {};
          // Other regions only show how many badges they have; the gyms are won in order.
          const count = leagueExportInt(leagueExportText(node, '.gy-map-n'));
          if (count !== undefined && count <= 8 && row.badges?.length !== count) row.badges = Array.from({ length: count }, (_, i) => i + 1);
          if (node.getAttribute('aria-pressed') !== 'true') continue;
          if (/Hall da Fama/i.test(leagueExportText(gyms, '.gy-head') ?? '')) row.won = true;
          const badges = [...gyms.querySelectorAll('.gy-badges .gy-slot')];
          if (badges.length === 8) row.badges = badges.flatMap((slot, index) => slot.classList.contains('got') ? [index + 1] : []);
        }
      }
      const league = document.querySelector('.modal.open .mc-e4');
      const panel = league?.parentElement;
      const region = panel?.querySelector('[data-mc-region][aria-selected="true"]')?.dataset.mcRegion;
      if (leagueExportNames.includes(region)) {
        const row = cache.progress[region] ??= {};
        const stages = league.querySelectorAll(':scope > li');
        if (stages.length === 5) row.attempt = Math.min(4, league.querySelectorAll(':scope > li.is-won').length);
        const prize = panel.querySelector('.mc-prizes article em.is-ok');
        if (prize && /Recebido/i.test(prize.textContent)) row.won = true;
      }
      for (const region of ['johto', 'hoenn']) if (document.querySelector('.modal.open .bag-card[data-card="' + region + '-pass"]')) {
        (cache.progress[region] ??= {}).pass = true;
      }
    }

    function leagueObserveVisible() {
      const hud = document.querySelector('.hud.world-hud');
      const account = leagueExportAccount(hud);
      if (account === undefined || !account) return null;
      const cache = leagueExportCache.get(account) ?? leagueLoadStored(account);
      leagueExportCache.set(account, cache);
      const trainer = pafkReadTrainerLevel(hud);
      if (trainer) cache.trainer = trainer;
      const xp = leagueExportXp(hud.querySelector('.hud-trainer-xp'));
      if (xp !== undefined) cache.trainerXp = xp;
      const wallet = hud.querySelector('.hud-wallet');
      const gold = leagueExportInt(wallet?.title.match(/Dinheiro:\s*₽\s*([\d.]+)/i)?.[1]);
      if (gold !== undefined) cache.budget = gold;
      const balls = [...hud.querySelectorAll('.capture-ball[data-capture-ball]')].flatMap(button => {
        const count = leagueExportInt(leagueExportText(button, 'span'));
        return count === undefined ? [] : [[button.dataset.captureBall, count]];
      });
      if (balls.length) cache.balls = Object.fromEntries(balls);
      const vip = hud.querySelector('.hud-vip-status');
      if (vip) cache.vip = /^VIP\b/i.test(vip.getAttribute('aria-label') ?? '');
      const candy = leagueExportInt(leagueExportText(document, '.modal.open [data-card="golden-candy"] .bag-n'));
      if (candy !== undefined) cache.candies = candy;
      const vote = hud.querySelector('.hud-pm-vote[data-act="vote"].active');
      const bonus = leagueExportInt(leagueExportText(vote, '.hud-pm-vote-top em'));
      if (bonus !== undefined) cache.bonus = bonus;
      const party = [];
      for (const zone of ['party', 'box']) {
        const size = leagueExportInt(document.querySelector('.modal.open .t5-pc [data-pc-zone="' + zone + '"] .t5-count')?.textContent);
        if (size !== undefined) cache[zone + 'Size'] = size;
      }
      for (const card of document.querySelectorAll(POT_CARD)) {
        if (card.closest('.modal') && !card.closest('.modal.open')) continue;
        const mon = leagueExportCard(card);
        if (!mon) continue;
        if (card.closest('[data-pc-zone="party"]')) {
          party.push(mon);
          cache.box.delete(mon.id);
        } else cache.box.set(mon.id, mon);
      }
      if (party.length) cache.party = party.slice(0, 6);
      for (const sheet of document.querySelectorAll('.modal.open .lab.lab-own[data-lab-dex]')) {
        const mon = leagueExportSheet(sheet);
        if (!mon) continue;
        const known = [...(cache.party ?? []), ...cache.box.values()];
        const matches = known.filter(item => mon.id ? item.id === mon.id : leagueSameObservedMon(item, mon));
        if (matches.length === 1 && leagueSameObservedMon(matches[0], mon)) {
          mon.id ??= matches[0].id;
          Object.assign(matches[0], mon);
        }
        cache.sheets.set(mon.id ?? [mon.dex, mon.level, mon.shiny].join(':'), mon);
      }
      const offers = [...document.querySelectorAll('.modal.open .mk :is(article.mk-offer, article.mk-lr)')]
        .filter(row => !row.hidden && !row.hasAttribute(FILTERED_ATTR)).map(leagueExportOffer).filter(Boolean);
      if (offers.length) cache.offers = offers.slice(0, 60);
      leagueReadProgress(cache);
      observeGemMarketQuote();
      return cache;
    }

    // Passive read of the Gem Market tiles (Mercado → Gemas) for the Cotação tab (v2.11.6).
    function observeGemMarketQuote() {
      if (!leagueStoreReady) return;
      const tiles = [...document.querySelectorAll('.modal.open .mk .gm-tiles .mk-tile')];
      if (!tiles.length) return;
      const quote = {};
      for (const tile of tiles) {
        const label = tile.querySelector('small')?.textContent ?? '';
        const value = leagueExportInt(tile.querySelector('b')?.textContent);
        if (!value) continue;
        if (/menor pre[çc]o de venda/i.test(label)) quote.lowSell = value;
        else if (/maior pre[çc]o de compra/i.test(label)) quote.highBuy = value;
        else if (/pre[çc]o m[ée]dio/i.test(label)) quote.avg24h = value;
        else if (/gemas [àa] venda/i.test(label)) quote.onSale = value;
      }
      if (!quote.lowSell && !quote.highBuy && !quote.avg24h) return;
      const key = [quote.lowSell, quote.highBuy, quote.avg24h, quote.onSale].join(':');
      if (key === lastCotacaoKey) return;
      lastCotacaoKey = key;
      const at = Date.now();
      const saved = { ...quote, at };
      GM_setValue(COTACAO_STORE_KEY, saved);
      GM_setValue(COTACAO_STORE_PING, at);
      if (typeof setGemQuoteCache === 'function') setGemQuoteCache(saved);
    }

    function leagueObservedPokemon(hud, id, current) {
      const account = leagueExportAccount(hud);
      if (!account) return {};
      let cache = leagueExportCache.get(account);
      if (!cache) {
        cache = leagueLoadStored(account);
        leagueExportCache.set(account, cache);
      }
      const card = cache.party?.find(mon => mon.id === id) ?? cache.box.get(id);
      const sheet = cache.sheets.get(id) ?? cache.sheets.get([current.dex, current.level, current.shiny].join(':'));
      const sameIdentity = mon => mon && mon.dex === current.dex && mon.shiny === current.shiny;
      const sameLevel = mon => sameIdentity(mon) && mon.level === current.level;
      // IVs, nature and moves stay valid even if the Pokémon leveled up since the PC/sheet was last opened;
      // exact stats require the exact same level.
      const ivs = (sameIdentity(sheet) ? sheet.ivs : undefined) ?? (sameIdentity(card) ? card.ivs : undefined);
      const nature = (sameIdentity(sheet) ? sheet.nature : undefined) ?? (sameIdentity(card) ? card.nature : undefined);
      const stats = sameLevel(sheet) ? sheet.stats : undefined;
      const moves = (sameIdentity(sheet) ? sheet.moves : undefined) ?? (sameIdentity(card) ? card.moves : undefined);
      return {
        ...(ivs ? { ivs } : {}),
        ...(nature ? { nature } : {}),
        ...(stats ? { stats } : {}),
        ...(moves ? { moves } : {}),
      };
    }

    function leagueExportData(cache) {
      if (!cache) return { v: 1, type: 'pokeafk-liga' };
      const { box, sheets, offers, ...summary } = cache;
      const known = new Map([...(summary.party ?? []).map(mon => [mon.id, mon]), ...box]);
      // Released or traded Pokémon are never seen again: with the box size known, keep the most recently seen.
      let stored = [...box.values()];
      if (summary.boxSize !== undefined && stored.length > summary.boxSize) {
        stored = stored.sort((a, b) => (b.seen ?? 0) - (a.seen ?? 0)).slice(0, summary.boxSize);
      }
      return { ...summary,
        ...(stored.length ? { box: stored.slice(0, 600) } : {}),
        ...(offers ? { offers } : {}),
        sheets: [...sheets.values()].filter(sheet => !known.has(sheet.id) || leagueSameObservedMon(known.get(sheet.id), sheet)).slice(-120),
      };
    }

    // The link only names the account: the guide page receives the data from the userscript itself,
    // so nothing about the account goes into the address or the browser history.
    function leagueExportUrl(cache) {
      if (!cache) return HUNT_PAGE + '#liga';
      leagueSaveStored(cache, true);
      return HUNT_PAGE + '#liga?' + new URLSearchParams({ conta: cache.account }).toString();
    }

    function leagueLoadStored(account) {
      const cache = { account, v: 1, type: 'pokeafk-liga', box: new Map(), sheets: new Map(), progress: {} };
      let saved = null;
      try { saved = leagueStoreReady ? GM_getValue(LEAGUE_STORE_PREFIX + account, null) : null; } catch {}
      if (!saved || saved.type !== 'pokeafk-liga' || saved.account !== account) return cache;
      const { box, sheets, at, ...summary } = saved;
      Object.assign(cache, summary, { progress: summary.progress ?? {} });
      for (const mon of box ?? []) if (mon.id) cache.box.set(mon.id, mon);
      for (const sheet of sheets ?? []) cache.sheets.set(sheet.id ?? [sheet.dex, sheet.level, sheet.shiny].join(':'), sheet);
      leagueExportSaved.set(account, { text: JSON.stringify(leagueExportData(cache)), at: 0 });
      return cache;
    }

    // Saves at most every 3 s while the player browses the PC; opening the guide saves at once.
    function leagueSaveStored(cache, now = false) {
      if (!leagueStoreReady) return;
      const data = leagueExportData(cache);
      const text = JSON.stringify(data);
      const last = leagueExportSaved.get(cache.account);
      if (last?.text === text) return;
      if (!now && last && Date.now() - last.at < 3000) {
        clearTimeout(last.timer);
        last.timer = setTimeout(() => leagueSaveStored(cache, true), 3000);
        return;
      }
      clearTimeout(last?.timer);
      const at = Date.now();
      leagueExportSaved.set(cache.account, { text, at });
      GM_setValue(LEAGUE_STORE_PREFIX + cache.account, { ...data, at });
      GM_setValue(LEAGUE_STORE_PING, at);
    }

    // What the guide already has and what is still missing, next to the buttons.
    function leagueExportSummary(cache) {
      const party = cache.party ?? [];
      const hasMoves = mon => mon.moves?.length || [...cache.sheets.values()].some(sheet => sheet.moves?.length
        && (!sheet.id || !mon.id || sheet.id === mon.id) && leagueSameObservedMon(sheet, mon));
      const noMoves = party.filter(mon => !hasMoves(mon)).map(mon => DEX[mon.dex]?.split(':')[0] || '#' + mon.dex);
      const region = leagueExportNames.find(id => cache.progress[id]?.badges?.length && !cache.progress[id].won)
        ?? leagueExportNames.findLast(id => cache.progress[id]?.won) ?? (cache.progress.kanto?.badges ? 'kanto' : undefined);
      const parts = [
        party.length ? 'Time ' + party.length : 'Time: abra o PC',
        cache.boxSize !== undefined ? 'PC ' + Math.min(cache.box.size, cache.boxSize) + '/' + cache.boxSize : '',
        party.length ? (noMoves.length ? 'Golpes: falta ' + noMoves.length : 'Golpes ✓') : '',
        region ? region[0].toUpperCase() + region.slice(1) + ' ' + (cache.progress[region].won ? '✓' : cache.progress[region].badges.length + '/8')
          : 'Insígnias: abra os Ginásios',
      ].filter(Boolean);
      const tips = [
        noMoves.length ? 'Abra a ficha de ' + noMoves.join(', ') + ' para o guia saber os golpes.' : '',
        cache.boxSize !== undefined && cache.box.size < cache.boxSize ? 'Passe pelas páginas da caixa para incluir o PC inteiro.' : '',
        'Os dados ficam salvos neste navegador e chegam ao Guia da Liga quando ele é aberto.',
      ].filter(Boolean);
      return { text: parts.join(' · '), title: tips.join(' ') };
    }

    // The link saves what was read and opens the guide on this account.
    function leagueGuideLink(label, title) {
      const open = document.createElement('a');
      open.className = 'mw-btn small';
      open.textContent = label;
      if (title) open.title = title;
      open.target = '_blank';
      open.rel = 'noopener noreferrer';
      open.href = HUNT_PAGE + '#liga';
      const refreshLink = () => { open.href = leagueExportUrl(leagueObserveVisible()); };
      for (const event of ['click', 'auxclick', 'contextmenu']) open.addEventListener(event, refreshLink);
      return open;
    }

    // Gyms, Mecânicas, the market and the bag are read without changing anything on screen. Only the PC
    // (buttons and summary) and the sheet (one export button) get something (user's request: keep the game's windows clean).
    function syncLeagueExport() {
      const pc = document.querySelector('.modal.open .t5-pc');
      const sheet = document.querySelector('.modal.open .lab.lab-own[data-lab-dex]');
      if (!pc && !sheet && !document.querySelector('.modal.open :is(.gy-shell, .mc-e4, .mk .mk-main, .bag-card[data-card])')) return;
      const cache = leagueObserveVisible();
      if (!cache) return;
      leagueSaveStored(cache);
      const foot = sheet?.querySelector('.lab-foot-btns');
      if (foot && ![...foot.children].some(node => node.hasAttribute('data-pafk-league-export'))) {
        const open = leagueGuideLink('Exportar para a Liga', 'Salva os golpes e os atributos deste Pokémon e abre o Guia da Liga');
        open.dataset.pafk = '';
        open.dataset.pafkLeagueExport = '';
        foot.append(open);
      }
      const target = pc?.querySelector('.t5-sec-h');
      if (!target) return;
      let actions = [...target.children].find(node => node.hasAttribute('data-pafk-league-export'));
      if (!actions) {
        actions = document.createElement('span');
        actions.dataset.pafk = '';
        actions.dataset.pafkLeagueExport = '';
        actions.style.cssText = 'display:inline-flex;align-items:center;gap:6px;flex-wrap:wrap;margin:3px 0';
        const open = leagueGuideLink('Abrir Guia da Liga');
        const copy = document.createElement('button');
        copy.type = 'button';
        copy.className = 'mw-btn small';
        copy.textContent = 'Copiar para Liga';
        const status = document.createElement('small');
        status.setAttribute('role', 'status');
        copy.addEventListener('click', async () => {
          try {
            const visible = leagueObserveVisible();
            if (!visible) { status.textContent = 'Nenhum treinador encontrado na aba.'; return; }
            await navigator.clipboard.writeText(JSON.stringify(leagueExportData(visible)));
            status.dataset.message = 'Dados copiados';
          } catch (error) {
            status.dataset.message = 'Falha ao copiar: ' + error.message;
          }
          status.textContent = status.dataset.message;
          setTimeout(() => { delete status.dataset.message; }, 2500);
        });
        actions.append(open, copy, status);
        target.append(actions);
      }
      const status = actions.querySelector('small');
      if (status.dataset.message) return;
      const summary = leagueExportSummary(cache);
      if (status.textContent !== summary.text) status.textContent = summary.text;
      if (status.title !== summary.title) status.title = summary.title;
    }

    addEventListener('pagehide', () => { for (const cache of leagueExportCache.values()) leagueSaveStored(cache, true); });

    function openLeagueGuideTab() {
      pafkOpenTab(leagueExportUrl(leagueObserveVisible()));
    }

    registerSettingsHook('tiers', {
      openLeagueGuide: openLeagueGuideTab,
      getPrices: () => ({ available: priceShareReady(), sharing: priceSharing(), error: priceShareError }),
      setSharing: on => setPriceSharing(on),
    });

    if (typeof GM_registerMenuCommand === 'function' && typeof GM_openInTab === 'function') {
      GM_registerMenuCommand('Abrir Guia da Liga', openLeagueGuideTab);
    }

    // ==== src/market/gem-value.js ====
    // Pedido do usuário (2026-12-13): mostrar de forma bem compacta quanto as gemas no Mercado da
    // Comunidade valem em dólar (USDT, paridade oficial 100 gemas = $1) e em gold (₽, usando a
    // cotação lida passivamente de Mercado → Gemas e salva em GM_getValue('cotacao')).
    // Somente leitura: apenas insere um selo discreto após .mk-gem-n (e no saldo .mk-chip.mk-gems).
    const GEM_USD_RATE = 100;         // 100 gemas = 1 USDT
    const GEM_MARKET_BUY_FEE = 0.10;  // comprador de gemas paga 10% em gemas
    const GEM_MARKET_SELL_FEE = 0.05; // vendedor de gemas paga 5% em ₽
    const GEM_WITHDRAW_FEE = 0.10;    // saque de gemas em USDT paga 10%
    const GEM_EQ_CLASS = 'pafk-gem-eq';
    const GEM_EQ_STAMP = 'data-pafk-gem-eq';

    let cachedGemQuote = null;
    let cachedGemQuoteLoaded = false;

    function readGemQuote() {
      if (!cachedGemQuoteLoaded) {
        cachedGemQuoteLoaded = true;
        try {
          cachedGemQuote = typeof GM_getValue === 'function' ? GM_getValue(COTACAO_STORE_KEY, null) : null;
        } catch {
          cachedGemQuote = null;
        }
      }
      return cachedGemQuote && typeof cachedGemQuote === 'object' ? cachedGemQuote : null;
    }

    function setGemQuoteCache(quote) {
      cachedGemQuote = quote;
      cachedGemQuoteLoaded = true;
    }

    function refreshGemQuoteFromStore() {
      cachedGemQuoteLoaded = false;
      readGemQuote();
      const market = document.querySelector('.mk');
      if (market) decorateMarketGemValues(market);
    }

    if (typeof GM_addValueChangeListener === 'function') {
      try {
        GM_addValueChangeListener(COTACAO_STORE_PING, () => refreshGemQuoteFromStore());
      } catch {}
    }

    function gemQuoteBasis(quote) {
      if (!quote) return null;
      if (quote.lowSell > 0) return { price: quote.lowSell, label: 'menor venda' };
      if (quote.avg24h > 0) return { price: quote.avg24h, label: 'média 24h' };
      if (quote.highBuy > 0) return { price: quote.highBuy, label: 'maior compra' };
      return null;
    }

    function parseGemAmount(raw) {
      const text = String(raw ?? '').trim();
      if (!text || text === '—') return 0;
      const parsed = pafkParseCompactNum(text);
      return parsed && parsed > 0 ? parsed : 0;
    }

    function formatUsdCompact(usd) {
      if (!Number.isFinite(usd) || usd <= 0) return '';
      if (usd >= 1e3) {
        return '$' + (usd / 1e3).toLocaleString('pt-BR', { maximumFractionDigits: 1 }) + 'K';
      }
      if (usd >= 100) {
        return '$' + usd.toLocaleString('pt-BR', { maximumFractionDigits: usd % 1 === 0 ? 0 : 1 });
      }
      return '$' + usd.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
    }

    function formatGoldCompact(gold) {
      if (!Number.isFinite(gold) || gold <= 0) return '';
      if (gold >= 1e9) {
        return '₽' + (gold / 1e9).toLocaleString('pt-BR', { maximumFractionDigits: 2 }) + 'B';
      }
      if (gold >= 1e6) {
        const millions = gold / 1e6;
        return '₽' + millions.toLocaleString('pt-BR', { maximumFractionDigits: millions >= 100 ? 0 : 1 }) + 'M';
      }
      if (gold >= 1e3) {
        const thousands = gold / 1e3;
        return '₽' + thousands.toLocaleString('pt-BR', { maximumFractionDigits: thousands >= 100 ? 0 : 1 }) + 'K';
      }
      return '₽' + Math.round(gold).toLocaleString('pt-BR');
    }

    const gemQuoteAge = at => pafkFormatAge(at);

    function gemValueTitle(gems, basis, quote) {
      const usd = gems / GEM_USD_RATE;
      const usdNet = usd * (1 - GEM_WITHDRAW_FEE);
      const fmtUsd = value => '$' + value.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
      const fmtGold = value => '₽' + Math.round(value).toLocaleString('pt-BR');
      const lines = [
        `${gems.toLocaleString('pt-BR')} ${gems === 1 ? 'gema' : 'gemas'}`,
        `Dólar (100 = $1): ${fmtUsd(usd)} (saque −10%: ${fmtUsd(usdNet)})`,
      ];
      if (basis) {
        const grossGold = gems * basis.price;
        const buyGold = grossGold / (1 - GEM_MARKET_BUY_FEE);
        const sellGold = grossGold * (1 - GEM_MARKET_SELL_FEE);
        const age = gemQuoteAge(quote?.at);
        lines.push(
          `Gold (cotação): ${fmtGold(grossGold)}`,
          `Comprando gemas com ₽ (−10%): ${fmtGold(buyGold)}`,
          `Vendendo gemas por ₽ (−5%): ${fmtGold(sellGold)}`,
          `Ref.: ${fmtGold(basis.price)}/gema (${basis.label}${age ? ` · ${age}` : ''})`,
        );
      } else {
        lines.push('Gold: abra Mercado → Gemas uma vez para ler a cotação atual.');
      }
      return lines.join('\n');
    }

    function buildGemEqNode(gems, basis, quote, extraClass) {
      const usd = gems / GEM_USD_RATE;
      const node = document.createElement('span');
      node.className = extraClass ? `${GEM_EQ_CLASS} ${extraClass}` : GEM_EQ_CLASS;
      node.dataset.pafk = '';
      node.setAttribute('translate', 'no');
      node.title = gemValueTitle(gems, basis, quote);

      const usdEl = document.createElement('span');
      usdEl.className = 'pafk-gem-usd';
      usdEl.textContent = formatUsdCompact(usd);
      node.append(usdEl);

      const sep = document.createElement('span');
      sep.className = 'pafk-gem-sep';
      sep.textContent = '·';
      sep.setAttribute('aria-hidden', 'true');
      node.append(sep);

      const goldEl = document.createElement('span');
      if (basis) {
        goldEl.className = 'pafk-gem-gold';
        goldEl.textContent = formatGoldCompact(gems * basis.price);
      } else {
        goldEl.className = 'pafk-gem-gold is-missing';
        goldEl.textContent = '₽?';
      }
      node.append(goldEl);
      return node;
    }

    function decorateGemPriceNode(node, basis, quote) {
      // Skip gem-market order book tables (already priced in ₽ per gem) and form calculators.
      if (node.closest('.gm-book, .gm-mine, .gm-row, .mk-calc-row')) return;
      const raw = node.getAttribute('title') || node.querySelector('b')?.textContent || node.textContent;
      const gems = parseGemAmount(raw);
      const stamp = `${gems}:${basis?.price ?? 0}`;
      const existing = node.nextElementSibling?.classList.contains(GEM_EQ_CLASS) ? node.nextElementSibling : null;
      if (!gems) {
        existing?.remove();
        node.removeAttribute(GEM_EQ_STAMP);
        return;
      }
      if (existing && node.getAttribute(GEM_EQ_STAMP) === stamp) return;
      existing?.remove();
      const inline = Boolean(node.closest('.mk-offer-prices, .mk-sp-prices, .mk-bs-from, .mk-history-amt, .mk-pay-btn'));
      const badge = buildGemEqNode(gems, basis, quote, inline ? 'is-inline' : '');
      node.after(badge);
      node.setAttribute(GEM_EQ_STAMP, stamp);
    }

    function decorateGemWalletChip(chip, basis, quote) {
      const b = chip.querySelector('b');
      if (!b) return;
      const gems = parseGemAmount(b.textContent);
      const stamp = `${gems}:${basis?.price ?? 0}`;
      const existing = chip.querySelector(`:scope > .${GEM_EQ_CLASS}`);
      if (!gems) {
        existing?.remove();
        chip.removeAttribute(GEM_EQ_STAMP);
        return;
      }
      if (existing && chip.getAttribute(GEM_EQ_STAMP) === stamp) return;
      existing?.remove();
      chip.append(buildGemEqNode(gems, basis, quote, 'is-chip'));
      chip.setAttribute(GEM_EQ_STAMP, stamp);
    }

    function decorateMarketGemValues(market) {
      if (!market) return;
      const quote = readGemQuote();
      const basis = gemQuoteBasis(quote);

      for (const chip of market.querySelectorAll('.mk-chip.mk-gems')) {
        decorateGemWalletChip(chip, basis, quote);
      }
      if (market.dataset.page === 'gems') return;
      for (const node of market.querySelectorAll('.mk-gem-n:not(.mk-dia-n)')) {
        decorateGemPriceNode(node, basis, quote);
      }
    }

    // ==== modelo/precos.mjs ====
    // Vendas do mercado: formato das linhas, junção das bases e preço de vendas parecidas.
    // Sem imports nem APIs do Node ou do navegador. Usado por três lugares: a página (web/src/features/prices/), o servidor
    // da base compartilhada (servidor/precos/worker.mjs) e o userscript (scripts/build-userscript.mjs
    // põe este arquivo no grupo "tiers" sem a palavra `export`, e por isso os nomes começam com "price").

    /** Endereço da base compartilhada (servidor/precos/). Vazio = tudo fica só no navegador de cada um. */
    const PRICE_SERVER = '';

    const PRICE_IV_MAX = 186;
    const PRICE_DAY = 86400; // segundos

    // Uma venda é uma lista, para ocupar pouco no armazenamento e na rede. As datas são em segundos.
    // [id, dex, forma, shiny, data, ₽, gemas, IV total, nível, Boost, Star Sign, IVs ou 0, confirmações]
    const PRICE_FIELDS = ['id', 'dex', 'form', 'shiny', 'at', 'money', 'gems', 'iv', 'level', 'boost', 'star', 'ivs', 'votes'];

    function pricePack(sale) {
      return [sale.id, sale.dex, sale.form || '', sale.shiny ? 1 : 0, sale.at, sale.money || 0, sale.gems || 0, sale.iv,
        sale.level || 0, sale.boost || 0, sale.star || 0, sale.ivs || 0, sale.votes || 0];
    }

    const priceInt = (value, min, max) => Number.isSafeInteger(value) && value >= min && value <= max;

    /** Lê uma linha e devolve a venda, ou null se algo estiver fora do que o jogo permite. */
    function priceUnpack(row, now = Date.now() / 1000) {
      if (!Array.isArray(row)) return null;
      const [id, dex, form, shiny, at, money, gems, iv, level, boost, star, ivs, votes = 0] = row;
      if (typeof id !== 'string' || !/^[\w-]{1,64}$/.test(id)) return null;
      if (!priceInt(dex, 1, 2000) || typeof form !== 'string' || !/^[a-z0-9-]{0,20}$/.test(form)) return null;
      if (!priceInt(at, 1735689600, Math.ceil(now) + 600)) return null; // de 2025 até agora
      if (!priceInt(money, 0, 1e13) || !priceInt(gems, 0, 1e9) || !(money || gems)) return null;
      if (!priceInt(iv, 0, PRICE_IV_MAX) || !priceInt(level, 0, 1000) || !priceInt(boost, 0, 50) || !priceInt(star, 0, 50)) return null;
      // Os IVs só entram se baterem com o total mostrado na mesma linha.
      const exact = Array.isArray(ivs) && ivs.length === 6 && ivs.every(value => priceInt(value, 0, 31))
        && ivs.reduce((sum, value) => sum + value, 0) === iv;
      return { id, dex, form, shiny: Boolean(shiny), at, money, gems, iv, level, boost, star, ivs: exact ? ivs : null, votes: priceInt(votes, 0, 1e6) ? votes : 0 };
    }

    /** Junta listas de vendas pelo id. A cópia com os 6 IVs ou com mais confirmações completa a outra. */
    function priceMerge(...lists) {
      const byId = new Map();
      for (const sale of lists.flat()) {
        const known = byId.get(sale.id);
        byId.set(sale.id, known ? { ...known, ivs: known.ivs ?? sale.ivs, votes: Math.max(known.votes, sale.votes) } : sale);
      }
      return [...byId.values()].sort((a, b) => b.at - a.at);
    }

    function priceQuantile(sorted, fraction) {
      const position = (sorted.length - 1) * fraction;
      const low = Math.floor(position);
      return sorted[low] + ((sorted[low + 1] ?? sorted[low]) - sorted[low]) * (position - low);
    }

    /** Mediana e meio da faixa (do 1º ao 3º quarto): um preço absurdo não muda o resultado. */
    function priceSummary(values) {
      if (!values.length) return null;
      const sorted = [...values].sort((a, b) => a - b);
      return { count: sorted.length, median: Math.round(priceQuantile(sorted, 0.5)), low: Math.round(priceQuantile(sorted, 0.25)), high: Math.round(priceQuantile(sorted, 0.75)) };
    }

    /** Valor numa moeda só: vendas pagas em ₽ + gemas ao mesmo tempo não entram em nenhuma das duas. */
    const priceIn = (sale, currency) => (currency === 'gems' ? (sale.money ? 0 : sale.gems) : (sale.gems ? 0 : sale.money));

    /** Num anúncio, ₽ e gemas são alternativas: valem as duas. */
    const priceAsked = (ask, currency) => (currency === 'gems' ? ask.gems : ask.money);

    const priceSameKind = (a, b) => a.dex === b.dex && a.form === b.form && a.shiny === b.shiny && a.boost === b.boost && a.star === b.star;

    // Da comparação mais justa para a mais folgada; para na primeira com vendas suficientes.
    const PRICE_STEPS = [[5, 30], [10, 30], [10, 90], [20, 90], [20, 0]];
    const PRICE_ENOUGH = 5;

    /**
     * Preço de vendas parecidas: mesma espécie, forma, shiny, Boost e Star Sign, com IV total próximo.
     * `ivGap` e `days` dizem quanto a comparação foi afrouxada (days 0 = todo o período).
     */
    function priceEstimate(target, sales, currency = 'money', { now = Date.now() / 1000, value = priceIn } = {}) {
      const pool = sales.filter(sale => priceSameKind(sale, target) && value(sale, currency));
      let best = null;
      for (const [ivGap, days] of PRICE_STEPS) {
        const found = pool.filter(sale => Math.abs(sale.iv - target.iv) <= ivGap && (!days || now - sale.at <= days * PRICE_DAY));
        if (!found.length || found.length <= (best?.count ?? 0)) continue;
        best = { ...priceSummary(found.map(sale => value(sale, currency))), ivGap, days, latest: Math.max(...found.map(sale => sale.at)) };
        if (best.count >= PRICE_ENOUGH) break;
      }
      return best;
    }

    const PRICE_DEAL_OFF = 0.3;
    const PRICE_DEAL_GAP = 10;

    /**
     * Compara um anúncio com as vendas parecidas, na moeda em que ele sai mais barato. Devolve null sem vendas suficientes com
     * IV próximo. `deal` = bem abaixo do normal: 30% ou mais abaixo do preço típico e fora da faixa comum das vendas.
     * O IV 100% custa muitas vezes mais, então só se compara com outros IV 100%.
     */
    function priceCompare(ask, sales, { now = Date.now() / 1000 } = {}) {
      const perfect = ask.iv === PRICE_IV_MAX;
      const pool = sales.filter(sale => (sale.iv === PRICE_IV_MAX) === perfect);
      let best = null;
      for (const currency of ['money', 'gems']) {
        const asked = priceAsked(ask, currency);
        const normal = asked ? priceEstimate(ask, pool, currency, { now }) : null;
        if (!normal || normal.count < PRICE_ENOUGH || normal.ivGap > PRICE_DEAL_GAP) continue;
        const off = 1 - asked / normal.median;
        if (!best || off > best.off) best = { ...normal, currency, asked, off, deal: off >= PRICE_DEAL_OFF && asked < normal.low };
      }
      return best;
    }

    /** O anúncio já aparece entre as vendas gravadas? */
    const priceSold = (ask, sales) => sales.some(sale => priceSameKind(sale, ask) && sale.iv === ask.iv && sale.level === ask.level
      && sale.at >= ask.at && (sale.money ? sale.money === ask.money : sale.gems === ask.gems));

    // ==== src/market/price-store.js ====
    // ---- Base de preços ----
    // Guarda o que o jogador abre no mercado: vendas do Histórico geral e anúncios das espécies. Só leitura.
    // Uma chave por espécie no armazenamento do Tampermonkey (`preco:<dex>`), que todas as contas abertas no
    // navegador dividem. O formato das linhas está em modelo/precos.mjs. Nomes de jogadores não são lidos.
    const { PRECO_PREFIX: PRICE_PREFIX, PRECO_PING: PRICE_PING } = PAFK_BRIDGE_KEYS;
    const PRICE_SALES_KEPT = 1500; // por espécie
    const PRICE_ASKS_KEPT = 200;
    const PRICE_ASK_DAYS = 14;
    const priceStoreReady = typeof GM_getValue === 'function' && typeof GM_setValue === 'function';
    const priceBases = new Map(); // dex -> { sales: Map, asks: Map }, lido do armazenamento
    const pricePending = new Map(); // dex -> { sales: Map, asks: Map }, visto e ainda não gravado
    const priceSeen = new Map(); // id da venda -> { known, exact }: já estava na base antes de aparecer nesta aba?
    const priceSeenAsks = new Map(); // id do anúncio -> { price, ask }, a última leitura
    const PRICE_ASK_REFRESH = 600; // segundos: anúncio ainda na tela tem a data de “visto” renovada
    let priceAllLoaded = false;
    let priceAdded = 0;
    let priceTimer = 0;

    const priceSeconds = () => Math.floor(Date.now() / 1000);
    const priceRows = (rows, now) => new Map((Array.isArray(rows) ? rows : [])
      .map(row => priceUnpack(row, now)).filter(Boolean).map(sale => [sale.id, sale]));

    function readPriceEntry(dex) {
      let saved = null;
      try { saved = priceStoreReady ? GM_getValue(PRICE_PREFIX + dex, null) : null; } catch {}
      return { sales: priceRows(saved?.sales), asks: priceRows(saved?.asks) };
    }

    function priceBase(dex) {
      if (!priceBases.has(dex)) priceBases.set(dex, readPriceEntry(dex));
      return priceBases.get(dex);
    }

    /** Vendas e anúncios conhecidos da espécie, incluindo os que ainda não foram gravados. */
    function pricesOf(dex) {
      const base = priceBase(dex);
      const pending = pricePending.get(dex);
      return {
        sales: priceMerge([...base.sales.values()], [...pending?.sales.values() ?? []]),
        asks: [...new Map([...base.asks, ...pending?.asks ?? []]).values()],
      };
    }

    function countPrices() {
      if (!priceAllLoaded && typeof GM_listValues === 'function') {
        priceAllLoaded = true;
        for (const key of GM_listValues()) {
          const dex = key.startsWith(PRICE_PREFIX) ? key.slice(PRICE_PREFIX.length) : '';
          if (/^\d+$/.test(dex)) priceBase(Number(dex));
        }
      }
      let total = 0;
      for (const base of priceBases.values()) total += base.sales.size;
      for (const [dex, pending] of pricePending) for (const id of pending.sales.keys()) total += Number(!priceBase(dex).sales.has(id));
      return total;
    }

    function queuePrice(kind, sale) {
      if (!pricePending.has(sale.dex)) pricePending.set(sale.dex, { sales: new Map(), asks: new Map() });
      pricePending.get(sale.dex)[kind].set(sale.id, sale);
      clearTimeout(priceTimer);
      priceTimer = setTimeout(flushPrices, 1000);
    }

    // Lê de novo antes de gravar: outra aba pode ter gravado a mesma espécie nesse meio-tempo.
    function flushPrices() {
      clearTimeout(priceTimer);
      if (!pricePending.size || !priceStoreReady) return;
      const fresh = [];
      const now = priceSeconds();
      for (const [dex, pending] of pricePending) {
        const saved = readPriceEntry(dex);
        const sales = priceMerge([...saved.sales.values()], [...pending.sales.values()]).slice(0, PRICE_SALES_KEPT);
        const asks = [...new Map([...saved.asks, ...pending.asks]).values()]
          .filter(ask => now - ask.at < PRICE_ASK_DAYS * 86400).sort((a, b) => b.at - a.at).slice(0, PRICE_ASKS_KEPT);
        GM_setValue(PRICE_PREFIX + dex, { sales: sales.map(pricePack), asks: asks.map(pricePack) });
        priceBases.set(dex, { sales: new Map(sales.map(sale => [sale.id, sale])), asks: new Map(asks.map(ask => [ask.id, ask])) });
        fresh.push(...pending.sales.values());
      }
      pricePending.clear();
      GM_setValue(PRICE_PING, Date.now());
      if (fresh.length) sharePrices(fresh);
    }

    if (typeof GM_addValueChangeListener === 'function') {
      GM_addValueChangeListener(PRICE_PING, (_key, _old, _next, remote) => {
        if (!remote) return;
        priceBases.clear();
        priceAllLoaded = false;
      });
    }
    addEventListener('pagehide', flushPrices);

    // ---- Leitura da tela ----
    const priceTextNumber = node => {
      const digits = (node?.title || node?.textContent || '').replace(/[^\d]/g, '');
      return digits ? Number(digits) : 0;
    };
    const priceMark = (root, selector) => Number(root?.querySelector(selector)?.textContent.match(/\d+/)?.[0] ?? 0);
    const priceLevel = text => Number(text?.match(/Nv\.\s*([\d.]+)/)?.[1].replace(/\./g, '') ?? 0);

    function priceIvList(grid) {
      const ivs = readIVs(grid);
      const list = STATS.map(([stat]) => ivs[stat]);
      return list.every(validIV) ? list : null;
    }

    /** Espécie, forma, shiny, Boost e Star Sign de um trecho da tela com o sprite e o nome. */
    function priceKind(root) {
      const sprite = pafkSpriteInfo(root?.querySelector('img')?.getAttribute('src'));
      if (!sprite) return null;
      return { dex: sprite.dex, form: sprite.form ?? '', shiny: sprite.shiny, boost: priceMark(root, '.lab-refinement'), star: priceMark(root, '.star-sign-mark') };
    }

    function readPriceSale(row) {
      const target = row.querySelector('.mk-history-target');
      const iv = target?.textContent.match(/IV\s+(\d+)\/186/);
      const kind = iv && priceKind(target);
      const value = row.querySelector('.mk-history-value');
      if (!kind || !value || value.querySelector('.mk-dia-n')) return null; // itens, gemas e vendas antigas em diamantes
      const gems = [...value.children].find(node => node.matches('.mk-gem-n'));
      return priceUnpack(pricePack({
        ...kind, id: row.dataset.historyId, at: Math.floor(Date.parse(row.querySelector('time')?.dateTime) / 1000),
        money: priceTextNumber([...value.children].find(node => node.matches('.mk-coin-n'))), gems: priceTextNumber(gems),
        iv: Number(iv[1]), level: priceLevel(target.textContent), ivs: priceIvList(row.querySelector('.mk-history-detail .mk-ivs')),
      }));
    }

    function readPriceAsk(row) {
      const id = row.querySelector('[data-buy]')?.dataset.buy;
      const ivs = priceIvList(row.querySelector('.mk-ivs'));
      const kind = id && id !== 'preview' && ivs && priceKind(row);
      if (!kind) return null;
      return priceUnpack(pricePack({
        ...kind, id, at: priceSeconds(), money: priceTextNumber(row.querySelector('.mk-coin-n')), gems: priceTextNumber(row.querySelector('.mk-gem-n')),
        iv: ivs.reduce((sum, value) => sum + value, 0), level: priceLevel(row.querySelector('.mk-lv')?.textContent), ivs,
      }));
    }

    function observePriceSales(rows) {
      for (const row of rows) {
        const seen = priceSeen.get(row.dataset.historyId);
        if (seen && (seen.exact || !row.classList.contains('open'))) continue;
        const sale = readPriceSale(row);
        if (!sale) continue;
        const known = priceBase(sale.dex).sales.get(sale.id);
        if (!seen && !known) priceAdded++;
        priceSeen.set(sale.id, { known: seen?.known ?? Boolean(known), exact: Boolean(sale.ivs ?? known?.ivs) });
        if (!known || (sale.ivs && !known.ivs)) queuePrice('sales', sale);
      }
    }

    function observePriceAsks(main) {
      for (const row of main.querySelectorAll(OFFER_ROW)) {
        const id = row.querySelector('[data-buy]')?.dataset.buy;
        const price = `${priceTextNumber(row.querySelector('.mk-coin-n'))}|${priceTextNumber(row.querySelector('.mk-gem-n'))}`;
        const seen = priceSeenAsks.get(id);
        if (!id || (seen?.price === price && priceSeconds() - seen.ask.at < PRICE_ASK_REFRESH)) continue;
        const ask = readPriceAsk(row);
        if (!ask) continue;
        priceSeenAsks.set(id, { price, ask });
        queuePrice('asks', ask);
      }
    }

    // ==== src/market/price-share.js ====
    // ---- Base de preços compartilhada ----
    // Desligada até o jogador ligar em ⚙ Configurações. Fala só com o servidor do projeto (servidor/precos/),
    // nunca com o do jogo: envia as vendas já lidas da tela e busca as da espécie que está sendo vendida.
    const PRICE_SHARE_KEY = 'precos:compartilhar';
    const PRICE_QUEUE_KEY = 'precos:fila';
    const PRICE_BATCH = 200;
    const PRICE_REMOTE_TTL = 5 * 60 * 1000;
    const priceRemote = new Map(); // dex -> { at, sales }
    let priceShareError = '';
    let priceShareFailures = 0;
    let priceSendTimer = 0;
    let priceSending = false;

    const priceShareReady = () => Boolean(PRICE_SERVER) && priceStoreReady && typeof GM_xmlhttpRequest === 'function';
    const priceSharing = () => priceShareReady() && GM_getValue(PRICE_SHARE_KEY, false) === true;
    const readPriceQueue = () => {
      const saved = GM_getValue(PRICE_QUEUE_KEY, []);
      return Array.isArray(saved) ? saved : [];
    };

    function setPriceSharing(on) {
      if (!priceShareReady()) return;
      GM_setValue(PRICE_SHARE_KEY, on);
      priceShareError = '';
      priceShareFailures = 0;
      if (on) {
        countPrices(); // carrega todas as espécies gravadas
        sharePrices([...priceBases.values()].flatMap(base => [...base.sales.values()]));
      } else {
        clearTimeout(priceSendTimer);
        GM_setValue(PRICE_QUEUE_KEY, []);
      }
      syncPrices();
    }

    function priceRequest(path, body) {
      return new Promise((resolve, reject) => {
        const fail = () => reject(new Error('Sem resposta da base compartilhada. As vendas continuam salvas aqui.'));
        GM_xmlhttpRequest({
          method: body ? 'POST' : 'GET', url: PRICE_SERVER + path, timeout: 15000, anonymous: true,
          ...(body ? { headers: { 'Content-Type': 'application/json' }, data: JSON.stringify(body) } : {}),
          onload: response => {
            if (response.status !== 200) return fail();
            try { resolve(JSON.parse(response.responseText)); } catch { fail(); }
          },
          onerror: fail, ontimeout: fail,
        });
      });
    }

    function sharePrices(sales) {
      if (!priceSharing()) return;
      const queue = new Map(readPriceQueue().map(row => [row[0], row]));
      for (const sale of sales) queue.set(sale.id, pricePack({ ...sale, votes: 0 }));
      GM_setValue(PRICE_QUEUE_KEY, [...queue.values()]);
      schedulePriceSend(2000);
    }

    function schedulePriceSend(delay) {
      clearTimeout(priceSendTimer);
      priceSendTimer = setTimeout(sendPrices, delay);
    }

    async function sendPrices() {
      if (priceSending || !priceSharing()) return;
      const batch = readPriceQueue().slice(0, PRICE_BATCH);
      if (!batch.length) return;
      priceSending = true;
      let delay = 7000; // o servidor aceita 10 envios por minuto
      try {
        const reply = await priceRequest('/v1/vendas', { v: 1, vendas: batch });
        const sent = new Set(batch.map(row => JSON.stringify(row)));
        GM_setValue(PRICE_QUEUE_KEY, readPriceQueue().filter(row => !sent.has(JSON.stringify(row))));
        // O que alguém já tinha enviado conta como gravado no aviso "daqui para baixo".
        for (const id of Array.isArray(reply.conhecidas) ? reply.conhecidas : []) {
          const seen = priceSeen.get(id);
          if (seen) seen.known = true;
        }
        priceShareFailures = 0;
        priceShareError = '';
      } catch (error) {
        priceShareFailures++;
        priceShareError = error.message;
        delay = Math.min(30, 2 ** priceShareFailures) * 60 * 1000;
      } finally {
        priceSending = false;
      }
      syncPrices();
      if (readPriceQueue().length) schedulePriceSend(delay);
    }

    /** Vendas enviadas por outros para a espécie; chama `done` quando chegarem. */
    function remotePrices(dex, done) {
      if (!priceSharing()) return [];
      const saved = priceRemote.get(dex);
      if (saved && Date.now() - saved.at < PRICE_REMOTE_TTL) return saved.sales;
      const entry = { at: Date.now(), sales: saved?.sales ?? [] };
      priceRemote.set(dex, entry);
      priceRequest(`/v1/vendas?dex=${dex}`).then(reply => {
        entry.sales = [...priceRows(reply.vendas).values()];
        done();
      }, error => { priceShareError = error.message; });
      return entry.sales;
    }

    if (priceSharing() && readPriceQueue().length) schedulePriceSend(5000);

    // ==== src/market/price-tools.js ====
    // ---- Preços na tela do mercado ----
    // Quatro coisas, todas pequenas: a faixa do Histórico (o que já foi gravado), a marca "daqui para baixo já está
    // gravado", o preço de vendas parecidas acima do campo de preço do anúncio novo e o selo das ofertas bem abaixo do preço.
    const PRICE_KNOWN_ATTR = 'data-pafk-price-known';
    const priceStrip = document.createElement('div');
    priceStrip.className = 'pafk-price-strip';
    priceStrip.dataset.pafk = '';
    const priceBox = document.createElement('div');
    priceBox.className = 'pafk-price-box';
    priceBox.dataset.pafk = '';
    let priceStripKey = '';
    let priceBoxKey = '';

    const pricePlural = (count, one, many) => `${count.toLocaleString('pt-BR')} ${count === 1 ? one : many}`;
    const pricePageLink = (query = '') => `${PAFK_TIERLIST_URL}#precos${query}`;

    function syncPrices() {
      const market = document.querySelector('.mk');
      const main = market?.querySelector(':scope > .mk-main');
      if (!main) return;
      ensureStyles();
      if (market.dataset.page === 'history') syncPriceHistory(main);
      else if (market.dataset.page === 'create') syncPriceSuggestion(main);
      else {
        observePriceAsks(main);
        markPriceDeals(main);
      }
    }

    function syncPriceHistory(main) {
      const filters = main.querySelector('.mk-history-filters');
      if (!filters || !main.querySelector('[data-hist-scope="general"][aria-pressed="true"]')) {
        priceStrip.remove();
        return;
      }
      const all = [...main.querySelectorAll('.mk-history-rows > .mk-public-sale')];
      observePriceSales(all);
      const rows = all.filter(row => priceSeen.has(row.dataset.historyId));

      // Do fim da lista para cima: a partir de onde não há mais nada novo.
      let first = rows.length;
      while (first > 0 && priceSeen.get(rows[first - 1].dataset.historyId).known) first--;
      for (const [index, row] of rows.entries()) row.toggleAttribute(PRICE_KNOWN_ATTR, index === first);

      if (filters.nextElementSibling !== priceStrip) filters.after(priceStrip);
      const saved = countPrices();
      const state = !priceShareReady() ? 'local' : !priceSharing() ? 'off' : priceShareError ? 'error' : 'on';
      const mixed = all.length > rows.length;
      const key = [saved, priceAdded, state, mixed].join('|');
      if (key === priceStripKey) return;
      priceStripKey = key;
      priceStrip.innerHTML = `
        <b>${pricePlural(saved, 'venda gravada', 'vendas gravadas')}</b>
        ${priceAdded ? `<span class="is-new">+${priceAdded.toLocaleString('pt-BR')} agora</span>` : ''}
        ${mixed ? '<span>Escolha Tipo: Pokémon para gravar mais rápido</span>' : ''}
        <i></i>
        ${state === 'off' ? '<button type="button" data-price-settings title="Junta as suas vendas com as de outros jogadores">Compartilhar</button>' : ''}
        ${state === 'on' ? '<span class="is-shared">✓ Compartilhando</span>' : ''}
        ${state === 'error' ? `<span class="is-error" title="${priceShareError}">Envio falhou, nova tentativa em breve</span>` : ''}
        <a href="${pricePageLink()}" target="_blank" rel="noopener">Ver preços ↗</a>`;
    }
    priceStrip.addEventListener('click', event => {
      if (event.target.closest('[data-price-settings]')) openSettingsDialog();
    });

    function readPriceTarget(main) {
      const grid = main.querySelector('.mk-ivs-pv, .mk-pv-as .mk-ivs');
      const ivs = priceIvList(grid);
      const kind = ivs && priceKind(grid.closest('.mk-pv-as') ?? grid.parentElement);
      return kind ? { ...kind, iv: ivs.reduce((sum, value) => sum + value, 0) } : null;
    }

    const PRICE_FORMAT = { money: value => formatGoldCompact(value), gems: value => pricePlural(value, 'gema', 'gemas') };

    function priceSuggestionLine(target, currency, sales, asks) {
      const format = PRICE_FORMAT[currency];
      const sold = priceEstimate(target, sales, currency);
      if (sold) {
        const range = sold.count > 1 ? `${format(sold.low)} a ${format(sold.high)}` : '';
        const ivs = `IV ${Math.max(0, target.iv - sold.ivGap)} a ${Math.min(PRICE_IV_MAX, target.iv + sold.ivGap)}`;
        return `<p><small>Vendas parecidas</small><b>${format(sold.median)}</b><span>${range}</span></p>
          <p class="pafk-price-note">${sold.count < PRICE_ENOUGH ? '<em>Poucas vendas</em> · ' : ''}${pricePlural(sold.count, 'venda', 'vendas')} · ${ivs} · última ${pafkFormatAge(sold.latest * 1000)}</p>`;
      }
      const asked = priceEstimate(target, asks, currency, { value: priceAsked });
      if (!asked) return '';
      return `<p><small>Anúncios parecidos</small><b>${format(asked.median)}</b></p>
        <p class="pafk-price-note"><em>Preço pedido, não vendido</em> · ${pricePlural(asked.count, 'anúncio', 'anúncios')} · visto ${pafkFormatAge(asked.latest * 1000)}</p>`;
    }

    function syncPriceSuggestion(main) {
      const field = main.querySelector('.mk-conf :is([data-price], [data-gems])')?.closest('.mk-field');
      const target = field && readPriceTarget(main);
      if (!target) {
        priceBox.remove();
        return;
      }
      const local = pricesOf(target.dex);
      const sales = priceMerge(local.sales, remotePrices(target.dex, syncPrices));
      const currencies = ['money', 'gems'].filter((_, index) => main.querySelector(['.mk-conf [data-price]', '.mk-conf [data-gems]'][index]));
      const lines = currencies.map(currency => priceSuggestionLine(target, currency, sales, local.asks)).filter(Boolean);
      const name = pafkSpeciesName(target.dex) ?? 'este Pokémon';
      const html = `${lines.join('') || `<p class="pafk-price-note">Nenhuma venda parecida gravada. Busque ${name} no Histórico geral do mercado para gravar.</p>`}
        <a href="${pricePageLink(`?dex=${target.dex}&shiny=${Number(target.shiny)}&iv=${target.iv}`)}" target="_blank" rel="noopener">Ver todas ↗</a>`;
      if (field.previousElementSibling !== priceBox) field.before(priceBox);
      if (html === priceBoxKey) return;
      priceBoxKey = html;
      priceBox.innerHTML = html;
    }

    // Pedido do usuário (2026-12-26): achar ofertas bem abaixo do preço normal. Compara só os anúncios que o jogador abriu
    // com as vendas gravadas (priceCompare em modelo/precos.mjs) e põe um selo junto do preço. Não percorre páginas nem compra.
    const PRICE_DEAL_ATTR = 'data-pafk-deal';
    const priceDeals = new Map(); // id do anúncio -> { key, deal }

    function priceDealOf(ask) {
      const sales = priceBase(ask.dex).sales;
      const key = `${ask.money}|${ask.gems}|${sales.size}`;
      const known = priceDeals.get(ask.id);
      if (known?.key === key) return known.deal;
      const result = priceCompare(ask, [...sales.values()]);
      const deal = result?.deal ? result : null;
      priceDeals.set(ask.id, { key, deal });
      return deal;
    }

    function markPriceDeals(main) {
      for (const row of main.querySelectorAll(OFFER_ROW)) {
        const ask = priceSeenAsks.get(row.querySelector('[data-buy]')?.dataset.buy)?.ask;
        const deal = ask ? priceDealOf(ask) : null;
        const key = deal ? `${ask.id}|${deal.asked}|${deal.median}` : null;
        if (row.getAttribute(PRICE_DEAL_ATTR) === key) continue;
        row.querySelector('.pafk-deal')?.remove();
        if (!deal) {
          row.removeAttribute(PRICE_DEAL_ATTR);
          continue;
        }
        const normal = PRICE_FORMAT[deal.currency](deal.median);
        const badge = document.createElement('span');
        badge.className = 'pafk-deal';
        badge.dataset.pafk = '';
        badge.innerHTML = `<b>−${Math.round(deal.off * 100)}%</b> normal ${normal}`;
        badge.title = `${Math.round(deal.off * 100)}% abaixo do preço típico de ${pricePlural(deal.count, 'venda parecida', 'vendas parecidas')}`
          + ` (IV ${Math.max(0, ask.iv - deal.ivGap)} a ${Math.min(PRICE_IV_MAX, ask.iv + deal.ivGap)}, última ${pafkFormatAge(deal.latest * 1000)}).`
          + ' Não considera natureza nem nível.';
        row.querySelector('.mk-offer-prices, .mk-price-choice')?.append(badge);
        row.setAttribute(PRICE_DEAL_ATTR, key);
      }
    }

    // ==== src/tiers/observer.js ====
    // Sincronização com a tela do jogo: um único MutationObserver para mercado, MAPA, ficha e PC.
    function syncAll() {
      if (document.querySelector('.mk, .modal .mx-row, .modal .mx-card, .mc-hunts, .mc-kept, .mc-capxs, .lab[data-lab-dex], .t5-pc')) ensureStyles();
      decorateMap();
      decorateSheet();
      decoratePc();
      syncLeagueExport();
      decorateHuntGuide();
      decorateCapture();
      syncMarket();
      syncPrices();
    }

    // O jogo redesenha a janela inteira (`modal.innerHTML`) a cada atualização, inclusive a cada
    // Pokémon derrotado na hunt em segundo plano. Antes guarda o scroll de cada `[data-scroll-key]` e
    // `.body` e, depois, devolve o mesmo valor (wEe/yEe em main-*.js, vistas em 2026-12-05), já sem o
    // conteúdo do script. Sem ele a janela fica mais curta, e o navegador corta o scroll: perto do fim
    // da ficha, do mercado ou do PC a tela voltava para cima a cada kill. Por isso: quando uma dessas
    // áreas foi trocada, o observador sincroniza na hora (antes de a tela ser pintada) e o scroll cortado
    // volta ao último valor do jogador; a ancoragem de scroll do navegador fica desligada nelas (styles.js),
    // senão pôr o conteúdo de volta acima do ponto visível empurraria a tela.
    const SCROLLERS = ':is(.modal, .mk) :is([data-scroll-key], .body)';
    const scrollMemory = new Map(); // área de scroll já sincronizada -> { key, top }
    const scrollerKey = element => element.dataset.scrollKey ?? 'body';
    document.addEventListener('scroll', ({ target }) => {
      const memory = scrollMemory.get(target);
      if (memory && target.isConnected) memory.top = target.scrollTop;
    }, { capture: true, passive: true });

    function scrollerReplaced() {
      for (const element of scrollMemory.keys()) if (!element.isConnected) return true;
      return false;
    }

    function syncKeepingScroll() {
      const replaced = [...scrollMemory].filter(([element]) => !element.isConnected);
      const rescue = [];
      if (replaced.length) {
        for (const element of document.querySelectorAll(SCROLLERS)) {
          if (scrollMemory.has(element)) continue;
          const key = scrollerKey(element);
          const index = replaced.findIndex(([, memory]) => memory.key === key);
          if (index < 0) continue;
          const [[, memory]] = replaced.splice(index, 1);
          const restored = element.scrollTop;
          if (restored < memory.top && restored >= element.scrollHeight - element.clientHeight - 1) {
            rescue.push([element, memory.top]);
          }
        }
      }
      syncAll();
      for (const [element, top] of rescue) element.scrollTop = top;
      for (const element of scrollMemory.keys()) if (!element.isConnected) scrollMemory.delete(element);
      for (const element of document.querySelectorAll(SCROLLERS)) {
        if (!scrollMemory.has(element)) scrollMemory.set(element, { key: scrollerKey(element), top: element.scrollTop });
      }
    }

    function syncMarket() {
      syncMarketView(document.querySelector('.mk > .mk-main'));
    }

    function syncMarketView(main) {
      const mk = document.querySelector('.mk');
      if (mk) {
        ensureStyles();
        decorateTierBadges();
        decorateMarketGemValues(mk);
      }
      if (main) decorateMarketOffers(main);
      const speciesTools = main?.querySelector(':scope > .mk-offer-tools');
      const species = main?.querySelector(':scope > .mk-spec');
      const market = main?.parentElement;
      const isPokemonBrowse = market?.matches('[data-page="mons"]')
        && market.querySelector('[data-tkind="mons"][aria-pressed="true"]');
      const browseTools = isPokemonBrowse && main.querySelector(':scope > .mk-tools-bar');
      const dex = species?.querySelector('.mk-dexno')?.textContent.trim().match(/^#(\d+)$/)?.[1];
      const isSpecies = Boolean(speciesTools && dex);
      if (!isSpecies && !browseTools) {
        scope = null;
        recommendationDex = null;
        tierDialog?.close();
        panel.remove();
        return;
      }

      const grouped = browseTools && market.querySelector('[data-grouped][aria-pressed="true"]');
      const view = isSpecies ? 'species' : grouped ? 'grouped' : 'offers';
      const nextScope = isSpecies ? `species:${Number(dex)}` : (grouped ? null : 'all');

      if (isSpecies) {
        if (species.previousElementSibling !== panel) species.before(panel);
      } else if (browseTools.nextElementSibling !== panel) {
        browseTools.after(panel);
      }
      if (scope !== nextScope) {
        scope = nextScope;
        filters = nextScope ? readFilters(nextScope) : emptyFilters();
        loadForm(form, filters);
      }
      const nextDex = isSpecies ? Number(dex) : null;
      if (recommendationDex !== nextDex) {
        recommendationDex = nextDex;
        updateRecommendation(nextDex);
      }

      const speciesName = species?.querySelector('h2')?.textContent.trim();
      const heading = speciesName ? `Filtros de ${speciesName}` : 'Filtros de Pokémon';
      if (title.textContent !== heading) title.textContent = heading;
      form.hidden = !scope;
      const count = (isSpecies ? 0 : speciesFilterCount())
        + (grouped ? 0 : offerFilterCount() + Number(marketSearch.potential));
      const summary = `${count} ${count === 1 ? 'filtro ativo' : 'filtros ativos'}`;
      if (marketFilterSummary.textContent !== summary) marketFilterSummary.textContent = summary;
      marketFilterSummary.hidden = count === 0;
      const nativeNature = speciesTools?.querySelector('[aria-label="Natureza"]')?.textContent.trim();
      syncMarketSearch(view);
      showMarketResults(main, view, nativeNature);
    }

    // Market, MAPA and FICHA DO POKÉMON all live in game windows (.mk inside .modal).
    const WATCHED = '.mk, .modal';
    const observer = new MutationObserver(records => {
      const relevant = records.some(({ target, addedNodes, removedNodes }) => {
        const element = target.nodeType === Node.ELEMENT_NODE ? target : target.parentElement;
        if (panel.contains(element) || tierDialog?.contains(element)) return false;
        if (element?.closest(`[data-pafk], .${TIER_BADGE}`)) return false;
        const changed = [...addedNodes, ...removedNodes];
        if (changed.length && changed.every(node => node.nodeType === Node.ELEMENT_NODE
          && (node.hasAttribute('data-pafk') || node.classList.contains(TIER_BADGE)))) return false;
        if (element?.closest(WATCHED)) return true;
        return changed.some(node => node.nodeType === Node.ELEMENT_NODE
          && (node.matches(WATCHED) || node.querySelector(WATCHED)));
      });
      if (!relevant) return;
      // O jogo trocou uma área de scroll: pôr o conteúdo do script de volta antes de a tela ser pintada.
      if (scrollerReplaced()) {
        syncKeepingScroll();
        return;
      }
      if (pending) return;
      pending = true;
      requestAnimationFrame(() => {
        pending = false;
        syncKeepingScroll();
      });
    });
    observer.observe(document.body, {
      subtree: true, childList: true, characterData: true, attributes: true,
      attributeFilter: ['aria-pressed', 'data-page'],
    });
    syncKeepingScroll();

    // A base e o comparador de preços saíram na 2.11.0 (pedido do usuário): apaga o que eles guardavam.
    try { localStorage.removeItem('pokeafk-market-filtros:price-history'); } catch {}
    try { indexedDB.deleteDatabase('pokeafk-tools-prices'); } catch {}
  })();

  if (ON_GAME && moduleEnabled('monitor')) (() => {
    // ==== src/monitor.js ====
    // ---- Monitor de contas ----
    // Each game tab reads its own HUD (DOM only) and saves a small record in the userscript manager's
    // storage, which every tab shares, even across Firefox containers (localStorage and
    // BroadcastChannel are split per container). Every tab then shows all records in the panel.

    // ---- Settings ----
    const PREFIX = 'acct:';
    const NICKS_KEY = 'nicks';
    const HEARTBEAT = 20 * 1000;     // rewrite even without changes, so others know the tab is alive
    // No record for this long: "sem sinal". Chrome may run timers of a long-hidden tab only once a
    // minute; HUD changes still write right away.
    const STALE_AFTER = 150 * 1000;
    const LOW_BALLS = 50;
    const LOW_POTIONS = 20;
    const SUPPLY_WARN_MS = 2 * 3600 * 1000;
    const SUPPLY_CRIT_MS = 30 * 60 * 1000;
    const POSITION_STORAGE = 'pokeafk-monitor:pos';
    const OPEN_STORAGE = 'pokeafk-monitor:open';
    const COMPACT_KEY = 'ui:compact';   // shared by every tab, like the records
    const SPRITE_GEN_KEY = 'ui:spriteGen';
    const DEFAULT_SPRITE_GEN = 'gen5-gif';
    // A phone on its side (the game asks for landscape) fits the four accounts only in the compact list.
    const SHORT_SCREEN = matchMedia('(max-height: 500px)');

    // Game images (same origin as the game) + PokeAPI/sprites repository (GIFs & sprites by generation).
    const POKEAPI_BASE = 'https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon';
    const POKEAPI_MEGA = {
      '3-mega': 10033, '6-mega-x': 10034, '6-mega-y': 10035, '9-mega': 10036, '15-mega': 10090,
      '18-mega': 10073, '65-mega': 10037, '80-mega': 10071, '94-mega': 10038, '115-mega': 10039,
      '127-mega': 10040, '130-mega': 10041, '142-mega': 10042, '181-mega': 10045, '208-mega': 10072,
      '212-mega': 10046, '214-mega': 10047, '229-mega': 10048, '248-mega': 10049, '254-mega': 10065,
      '257-mega': 10050, '260-mega': 10064, '282-mega': 10051, '302-mega': 10066, '303-mega': 10052,
      '306-mega': 10053, '308-mega': 10054, '310-mega': 10055, '319-mega': 10070, '323-mega': 10087,
      '334-mega': 10067, '354-mega': 10056, '359-mega': 10057, '362-mega': 10074, '373-mega': 10089,
      '376-mega': 10076,
    };
    const SPRITE_GENS = [
      { id: 'gen5-gif', label: 'Gen V · GIF 2D', smooth: false },
      { id: 'showdown', label: 'Gen VI+ · GIF 3D', smooth: false },
      { id: 'gen4', label: 'Gen IV · HG/SS', smooth: false },
      { id: 'gen3-em', label: 'Gen III · Emerald', smooth: false },
      { id: 'gen3-frlg', label: 'Gen III · FR/LG', smooth: false },
      { id: 'gen2', label: 'Gen II · Crystal', smooth: false },
      { id: 'gen1', label: 'Gen I · Yellow', smooth: false },
      { id: 'gen6', label: 'Gen VI · X/Y', smooth: true },
      { id: 'artwork', label: 'Arte oficial', smooth: true },
      { id: 'game', label: 'Padrão do jogo', smooth: false },
    ];
    const SPRITE_GEN_IDS = new Set(SPRITE_GENS.map(g => g.id));
    const spriteGen = () => {
      const saved = store.get(SPRITE_GEN_KEY, DEFAULT_SPRITE_GEN);
      return SPRITE_GEN_IDS.has(saved) ? saved : DEFAULT_SPRITE_GEN;
    };

    const IMG = {
      ball: '/assets/ui/hud-icons/24-poke-ball.png',
      afk: '/assets/items/afk-ball.png',
      potion: '/assets/ui/hud-icons/29-super-pocao.png',
      xp: '/assets/ui/v5/icones/experiencia.png',
      frame: '/assets/ui/hud-frame-a1.svg',
      front: dex => `/assets/mon/front/${dex}.png`,
      icon: dex => `/assets/mon/icon/${dex}.png`, // two 32×32 frames, one above the other
    };

    function spriteInfo(src, fallbackName = '') {
      const parsed = pafkSpriteInfo(src);
      if (parsed) return parsed;
      const byName = fallbackName ? speciesByName(fallbackName) : null;
      return byName ? { dex: byName.dex, shiny: false, form: null } : null;
    }

    function pokeapiIdOf(dex, form) {
      if (!dex) return null;
      if (form) {
        const megaKey = `${dex}-${form.toLowerCase()}`;
        if (POKEAPI_MEGA[megaKey]) return POKEAPI_MEGA[megaKey];
      }
      return dex;
    }

    function spriteChain(info, gameFront, genId = spriteGen()) {
      const urls = [];
      const push = url => { if (url && !urls.includes(url)) urls.push(url); };
      const dex = info?.dex || null;
      const shiny = Boolean(info?.shiny);
      const sh = shiny ? 'shiny/' : '';
      const apiId = pokeapiIdOf(dex, info?.form);
      const isMega = Boolean(apiId && apiId !== dex);

      if (genId === 'game') {
        push(gameFront);
        if (dex) push(`${IMG.front(`${dex}${shiny ? 's' : ''}`)}`);
        return urls;
      }

      if (apiId) {
        if (genId === 'gen5-gif') {
          if (!isMega && dex <= 649) push(`${POKEAPI_BASE}/versions/generation-v/black-white/animated/${sh}${dex}.gif`);
          push(`${POKEAPI_BASE}/other/showdown/${sh}${apiId}.gif`);
        } else if (genId === 'showdown') {
          push(`${POKEAPI_BASE}/other/showdown/${sh}${apiId}.gif`);
          if (!isMega && dex <= 649) push(`${POKEAPI_BASE}/versions/generation-v/black-white/animated/${sh}${dex}.gif`);
        } else if (genId === 'gen4') {
          if (!isMega && dex <= 493) push(`${POKEAPI_BASE}/versions/generation-iv/heartgold-soulsilver/${sh}${dex}.png`);
          push(`${POKEAPI_BASE}/other/showdown/${sh}${apiId}.gif`);
        } else if (genId === 'gen3-em') {
          if (!isMega && dex <= 386) push(`${POKEAPI_BASE}/versions/generation-iii/emerald/${sh}${dex}.png`);
          if (isMega) push(`${POKEAPI_BASE}/other/showdown/${sh}${apiId}.gif`);
          else if (dex <= 649) push(`${POKEAPI_BASE}/versions/generation-v/black-white/animated/${sh}${dex}.gif`);
        } else if (genId === 'gen3-frlg') {
          if (!isMega && dex <= 151) push(`${POKEAPI_BASE}/versions/generation-iii/firered-leafgreen/${sh}${dex}.png`);
          if (!isMega && dex <= 386) push(`${POKEAPI_BASE}/versions/generation-iii/emerald/${sh}${dex}.png`);
        } else if (genId === 'gen2') {
          if (!isMega && dex <= 251) push(`${POKEAPI_BASE}/versions/generation-ii/crystal/transparent/${sh}${dex}.png`);
          if (!isMega && dex <= 386) push(`${POKEAPI_BASE}/versions/generation-iii/emerald/${sh}${dex}.png`);
        } else if (genId === 'gen1') {
          if (!isMega && dex <= 151) push(`${POKEAPI_BASE}/versions/generation-i/yellow/transparent/${dex}.png`);
          if (!isMega && dex <= 251) push(`${POKEAPI_BASE}/versions/generation-ii/crystal/transparent/${sh}${dex}.png`);
        } else if (genId === 'gen6') {
          push(`${POKEAPI_BASE}/versions/generation-vi/x-y/${sh}${apiId}.png`);
          push(`${POKEAPI_BASE}/other/showdown/${sh}${apiId}.gif`);
        } else if (genId === 'artwork') {
          push(`${POKEAPI_BASE}/other/official-artwork/${sh}${apiId}.png`);
          push(`${POKEAPI_BASE}/${sh}${apiId}.png`);
        }
        push(`${POKEAPI_BASE}/${sh}${apiId}.png`);
      }
      push(gameFront);
      if (dex) push(`/assets/mon/front/${dex}${shiny ? 's' : ''}.png`);
      return urls;
    }

    // Species by dex number, "Name:firstType": the DEX table in src/data/dex.js (build-data.mjs).
    // The HUD shows the wild Pokémon only by name, so its sprite comes from here.
    const nameKey = pafkNameKey;
    let dexByName = null;
    function speciesByName(name) {
      if (!dexByName) {
        dexByName = new Map();
        DEX.forEach((entry, dex) => {
          if (!entry) return;
          const [species, type] = entry.split(':');
          dexByName.set(nameKey(species), { dex, type });
        });
      }
      return dexByName.get(nameKey(name)) ?? null;
    }

    // Storage: the manager's shared storage; without grants, localStorage (this container only).
    const hasGM = typeof GM_getValue === 'function' && typeof GM_setValue === 'function';
    const store = hasGM
      ? {
        get: (key, fallback) => GM_getValue(key, fallback),
        set: (key, value) => GM_setValue(key, value),
        del: key => GM_deleteValue(key),
        keys: () => GM_listValues(),
      }
      : {
        get: (key, fallback) => {
          try {
            const raw = localStorage.getItem(`pokeafk-monitor:${key}`);
            return raw === null ? fallback : JSON.parse(raw);
          } catch {
            return fallback;
          }
        },
        set: (key, value) => {
          try {
            localStorage.setItem(`pokeafk-monitor:${key}`, JSON.stringify(value));
          } catch {
            // Lost for this page only.
          }
        },
        del: key => {
          try {
            localStorage.removeItem(`pokeafk-monitor:${key}`);
          } catch {
            // Nothing to forget.
          }
        },
        keys: () => Object.keys(localStorage)
          .filter(key => key.startsWith('pokeafk-monitor:'))
          .map(key => key.slice('pokeafk-monitor:'.length)),
      };

    // ---- States ----
    // Color always comes with a text label (title emoji + word in the panel).
    const STATES = {
      battle: { label: 'Em batalha', dot: '🟣', color: '#7048e8' },
      hunting: { label: 'Caçando', dot: '🟢', color: '#2f9e44' },
      fishing: { label: 'Pescando', dot: '🟢', color: '#1098ad' },
      idle: { label: 'Parado', dot: '🟡', color: '#e8890c' },
      out: { label: 'Fora do jogo', dot: '⚪', color: '#868e96' },
      stale: { label: 'Sem sinal', dot: '⚪', color: '#868e96' },
      closed: { label: 'Aba fechada', dot: '⚪', color: '#adb5bd' },
    };

    // ---- Reading the HUD ----
    const $ = (selector, root = document) => root.querySelector(selector);
    const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];
    const text = element => element?.textContent.replace(/\s+/g, ' ').trim() ?? '';
    const count = value => Number(String(value ?? '').replace(/\D/g, '')) || 0;
    const parseCompactNum = pafkParseCompactNum;

    function isOn(button) {
      if (!button || button.hidden) return false;
      return button.classList.contains('on') || button.getAttribute('aria-pressed') === 'true'
        || /^parar/i.test(button.getAttribute('aria-label') ?? '') || /^parar/i.test(text($('.hud-act-l', button)));
    }

    // Potions last seen in the Bag, for accounts whose HUD has no automation panel.
    const AFK_BALL = 'afk-ball';
    let bagPotions = null;
    let lastFoe = null;

    function readHud() {
      const hud = $('.hud.world-hud');
      const name = pafkReadAccountName(hud);
      if (!hud || !name) return null;

      const balls = $$('.capture-ball[data-capture-ball]').map(button => ({
        id: button.dataset.captureBall,
        label: button.getAttribute('title') || button.dataset.captureBall,
        n: count(text($('span', button))),
        auto: $(`.ax-pick[data-ball="${button.dataset.captureBall}"]`)?.classList.contains('on') ?? null,
      }));

      let heal = $$('.ax-pick[data-heal]').map(button => ({
        id: button.dataset.heal,
        label: text($('.ax-pick-n', button)) || button.dataset.heal,
        n: count(text($('b', button))),
      }));
      const bagCards = $$('.bag-card[data-card$="potion"]');
      if (bagCards.length) {
        bagPotions = bagCards.map(card => ({
          id: card.dataset.card, label: text($('.bag-nm', card)), n: count(text($('.bag-n', card))),
        }));
      }
      let potionsFrom = 'hud';
      if (!heal.length && bagPotions) {
        heal = bagPotions;
        potionsFrom = 'bag';
      }
      const potions = heal.filter(item => item.id !== 'berry');

      const hp = text($('.hud-hp-numbers')).match(/(\d+)\s*\/\s*(\d+)/);
      const activeButton = $('button.hud-active-button');
      const active = activeButton?.getAttribute('aria-label')?.match(/(?:Resumo|Ver equipe da guerra) de (.+), nível (\d+)/i);
      const portrait = $('.hud-mon-portrait', activeButton ?? document);
      const frontSrc = $('img.front', portrait ?? document)?.getAttribute('src') ?? null;
      const activeInfo = active ? spriteInfo(frontSrc, active[1]) : null;
      const isShiny = Boolean(activeInfo?.shiny || $('.hud-mon-name .red', activeButton ?? document));
      const ivTierMatch = text($('.hud-mon-tier', portrait ?? document)).match(/\d+/);

      // Trainer level, channel, VIP, exact wallet money, gems and party health.
      const trainerLvNode = $('.hud-trainer-level', hud);
      const trainerLv = count(trainerLvNode?.getAttribute('aria-label') || text(trainerLvNode)) || null;
      const canalNode = $('.hud-canal', hud);
      const canal = canalNode?.dataset.n || text($('.hud-canal-t', canalNode ?? hud)) || null;
      const vipNode = $('.hud-vip-status', hud);
      const vipLabel = vipNode?.getAttribute('aria-label') ?? '';
      const vip = vipNode ? {
        on: /^VIP\b/i.test(vipLabel),
        title: vipNode.getAttribute('title') || vipLabel,
      } : null;

      // Exact money from .hud-wallet[title] ("Dinheiro: ₽1.234.567"), falling back to compact .hud-amt.
      const wallet = $('.hud-wallet', hud);
      const walletTitle = wallet?.getAttribute('title')?.match(/Dinheiro:\s*₽?\s*([\d.]+)/i);
      const money = walletTitle ? count(walletTitle[1]) : (parseCompactNum(text($('.hud-amt', wallet ?? hud))) ?? null);
      const gemsNode = $('.hud-gems.hud-gemas', hud);
      const gemsTitle = gemsNode?.getAttribute('title')?.match(/Gemas:\s*([\d.]+)/i);
      const gems = gemsNode ? (gemsTitle ? count(gemsTitle[1]) : parseCompactNum(text($('.hud-amt', gemsNode)))) : null;

      // Party slots (fainted count warns if reserves are dropping).
      const partySlots = $$('.hud-party-slot', hud);
      const partyFainted = partySlots.filter(slot => slot.classList.contains('fainted')).length;

      // Hunt analyzer (passive read only while the game's own pane is open).
      let analyzer = null;
      const haPane = $('.ha-pane');
      if (haPane && !haPane.hidden) {
        const place = $('.ha-where', haPane)?.getAttribute('title') || text($('.ha-where', haPane)) || null;
        const shinyTitle = $('.ha-shiny', haPane)?.getAttribute('title') ?? '';
        const shinySeen = shinyTitle ? parseCompactNum(shinyTitle.match(/Shiny:\s*([^·]+)vistos/i)?.[1]) : null;
        const shinyCaught = shinyTitle ? parseCompactNum(shinyTitle.match(/·\s*([^·]+)capturados/i)?.[1]) : null;
        const killsRate = text($('.ha-kills small', haPane)) || null;
        const netH = text($('.ha-profit-rate b', haPane)) || null;
        if (place || netH || shinySeen !== null) {
          analyzer = { place, shinySeen, shinyCaught, killsRate, netH };
        }
      }

      let state = 'idle';
      if ($('.in-arena') || $('.ah-result[data-result]')) state = 'battle';
      else if (isOn($('.hud-act.hunt[data-act="hunt"]')) || hud.classList.contains('hunting')) state = 'hunting';
      else if (isOn($('.hud-act.fish[data-act="fish"]')) || hud.classList.contains('fishing')) state = 'fishing';

      // The wild Pokémon on screen. Between fights the box goes away, so the last one is kept
      // while the account keeps hunting.
      const foeBox = $('.gba-healthbox.opponent');
      const foeName = foeBox ? ($('.name', foeBox)?.getAttribute('title') || text($('.name', foeBox))) : '';
      if (foeName) {
        const species = speciesByName(foeName);
        lastFoe = {
          name: foeName.charAt(0) + foeName.slice(1).toLowerCase(),
          level: Number(text($('.lv', foeBox)).match(/\d+/)?.[0] ?? 0) || null,
          dex: species?.dex ?? null,
        };
      }
      if (state !== 'hunting' && state !== 'fishing') lastFoe = null;

      return {
        v: 1,
        name,
        state,
        trainerLv,
        canal,
        vip,
        balls,
        // Poké, Great, Super and Ultra Ball count as balls; the AFK Ball (kept for shinies) apart.
        ballsTotal: balls.filter(ball => ball.id !== AFK_BALL).reduce((sum, ball) => sum + ball.n, 0),
        afkBalls: balls.find(ball => ball.id === AFK_BALL)?.n ?? null,
        potions: heal.length ? potions : null,
        potionsTotal: heal.length ? potions.reduce((sum, item) => sum + item.n, 0) : null,
        potionsFrom,
        money,
        gems: gems || null,
        party: partySlots.length ? { total: partySlots.length, fainted: partyFainted } : null,
        analyzer,
        main: active ? {
          name: active[1].charAt(0) + active[1].slice(1).toLowerCase(),
          level: Number(active[2]),
          dex: activeInfo?.dex ?? null,
          shiny: isShiny,
          form: activeInfo?.form ?? null,
          tier: ivTierMatch ? Number(ivTierMatch[0]) : null,
          hp: hp ? Number(hp[1]) : null,
          hpMax: hp ? Number(hp[2]) : null,
          // Sprite and type color exactly as the HUD shows them.
          front: frontSrc,
          color: portrait?.style.getPropertyValue('--tc').trim() || null,
        } : null,
        foe: lastFoe,
        xp: {
          trainer: readXp($('.hud-trainer-xp')),
          mon: readXp($('.hud-xp-line')),
        },
      };
    }

    // Exact XP from the HUD bars' tooltips, e.g. "511.795 / 549.646 XP de treinador neste nível.
    // XP total: 6.681.268." The total keeps growing across level-ups, so rates use it.
    function readXp(bar) {
      const title = bar?.getAttribute('title') ?? '';
      const level = title.match(/([\d.]+)\s*\/\s*([\d.]+)/);
      const total = title.match(/XP total(?: preservada)?:\s*([\d.]+)/i);
      if (!total) return null;
      return {
        total: count(total[1]),
        cur: level ? count(level[1]) : null,
        max: level ? count(level[2]) : null,
        locked: /Aguarda o treinador subir/i.test(title),
        atCap: /Limite(?: atual| de treinador)?:|Limite de treinador atingido/i.test(title),
        rate: null,
      };
    }

    // ---- Daily checks: Indigo League, guild raid and vote bonus ----
    // The vote item lives in the trainer menu (#hud-pmenu), which stays in the DOM even closed, so it
    // is read live. The League and the raid only show inside game windows (Mecânicas → Indigo
    // Plateau, Guilda), so the last reading is kept in the account record with the game day.
    // The game's day turns at midnight in Brasília (UTC−3, no daylight saving), like its own clock.
    const gameDay = (ms = Date.now()) => new Date(ms - 3 * 3600 * 1000).toISOString().slice(0, 10);
    let checks = {};
    let checksFor = null;

    function parseRaid(label, sub) {
      const time = label.match(/(\d{1,2}:\d{2})/)?.[1] ?? sub.match(/Começa às (\d{1,2}:\d{2})/i)?.[1] ?? null;
      let status = 'none';
      if (/tranc/i.test(label)) status = 'locked';
      else if (/derrotad|venceu/i.test(label)) status = 'won';
      else if (/resist/i.test(label)) status = 'lost';
      else if (/em luta|acontecendo/i.test(label)) status = 'live';
      else if (/toca/i.test(label) && /abert/i.test(label)) status = 'lobby';
      else if (time) status = 'set';
      return { status, time };
    }

    function readChecks(name) {
      if (checksFor !== name) {
        checksFor = name;
        checks = { ...(store.get(PREFIX + name, null)?.checks ?? {}) };
      }
      const now = Date.now();
      const day = gameDay(now);

      // League: the "Indigo Plateau" line of the Mecânicas window ("Kanto: amanhã" = won today).
      const league = $('.mc-rail-i[data-mc-go="league"] small');
      if (league) {
        const label = text(league);
        checks.league = {
          day,
          done: league.classList.contains('is-wait') || /amanh/i.test(label),
          locked: league.classList.contains('is-lock') || /bloquead/i.test(label),
          label,
          seen: now,
        };
      }

      // Raid: the card on the guild's first tab, or the header of the Raid tab.
      let raid = null;
      const card = $('.gdz-card.is-raid');
      const stage = $('.gdz-gmax-stage');
      if (card) {
        const sub = text($('.gdz-card-x em', card));
        raid = parseRaid(text($('.gdz-card-x b', card)), sub);
        raid.boss = text($('.gdz-card-x small', card)).replace(/^Raid de hoje\s*·\s*/i, '');
        if (raid.status === 'set') raid.going = /você também/i.test(sub);
      } else if (stage) {
        raid = parseRaid(text($('.gdz-gmax-tag .mw-chip', stage)), '');
        raid.boss = text($('.gdz-gmax-name', stage)).replace(/★.*$/, '').trim();
      }
      if (raid) {
        const old = checks.raid?.day === day ? checks.raid : null;
        // The contributor list starts over after each raid won: an older reading no longer counts.
        if (raid.status === 'won' && old?.status !== 'won') checks.raidWonAt = now;
        checks.raid = {
          day,
          status: raid.status,
          time: raid.time ?? old?.time ?? null,
          // The Raid tab shows only "Lapras"; keep the card's "Lapras Gigantamax".
          boss: old?.boss && old.boss.startsWith(raid.boss) ? old.boss : raid.boss || old?.boss || '',
          going: raid.going ?? old?.going ?? null,
          seen: now,
        };
      }

      // Donation: the "Preparação da raid" panel of the Raid tab. ".grs-donors.is-on" = only
      // contributors (at least 1 Baú in the box) enter the Toca.
      const prep = $('.grs-prep');
      if (prep) {
        const donors = $('.grs-donors', prep);
        const me = name.toLowerCase();
        checks.donor = {
          need: !!donors?.classList.contains('is-on'),
          in: $$('.grs-by li b', prep).some(b => text(b).toLowerCase() === me),
          freeDay: /grátis/i.test(text(donors) + text($('.grs-goal', prep))) ? day : null,
          seen: now,
        };
      }

      // Vote on TopIdle: "+5% de XP ativo: faltam 9 h", "Vote e ganhe…", "Próximo voto em 3 h".
      const vote = $('#hud-pmenu .hud-pm-vote[data-act="vote"]');
      if (vote) {
        const label = text($('small', vote));
        const left = label.match(/faltam\s+(\d+)\s*(h|min)/i);
        const next = label.match(/Próximo voto em\s+(\d+)\s*(h|min)/i);
        const ms = match => (match ? Number(match[1]) * (/h/i.test(match[2]) ? 3600 : 60) * 1000 : null);
        checks.vote = {
          on: vote.classList.contains('active'),
          ready: vote.classList.contains('ready'),
          label,
          pct: text($('.hud-pm-vote-top em', vote)).match(/\d+/)?.[0] ?? null,
          // The game rounds up ("9 h" = up to 9 h), so this is the latest it can end.
          until: ms(left) !== null ? now + ms(left) : null,
          nextAt: ms(next) !== null ? now + ms(next) : null,
          seen: now,
        };
      }
      return checks;
    }

    // ---- Invasão Lendária (semanal fixa às quartas 20:00 BRT + invasões extras no HUD/janelas) ----
    const INVASION_KEY = 'invasion';
    const INVASION_ANCHOR = Date.UTC(2026, 10, 25, 23); // 2026-11-25 20:00 Brasília (UTC-3)
    const INVASION_WEEK = 7 * 24 * 3600 * 1000;
    const INVASION_FIGHT_MS = 30 * 60 * 1000;
    const INVASION_DAYS_SHORT = ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb'];
    let sawExtraBubble = false;

    function nextWeeklyInvasion(now) {
      const k = Math.floor((now - INVASION_ANCHOR) / INVASION_WEEK);
      const cur = INVASION_ANCHOR + k * INVASION_WEEK;
      return now < cur + INVASION_FIGHT_MS ? cur : cur + INVASION_WEEK;
    }

    function isWeeklyInvasion(at) {
      return Number.isFinite(at) && (((at - INVASION_ANCHOR) % INVASION_WEEK) + INVASION_WEEK) % INVASION_WEEK === 0;
    }

    function brtClock(ms) {
      const d = new Date(ms - 3 * 3600 * 1000);
      return `${String(d.getUTCHours()).padStart(2, '0')}:${String(d.getUTCMinutes()).padStart(2, '0')}`;
    }

    function brtDayShort(ms) {
      return INVASION_DAYS_SHORT[new Date(ms - 3 * 3600 * 1000).getUTCDay()];
    }

    function parseShortDuration(raw) {
      if (!raw) return null;
      const hm = raw.match(/(\d+)\s*h\s*(\d+)/i);
      if (hm) return (Number(hm[1]) * 60 + Number(hm[2])) * 60 * 1000;
      const h = raw.match(/(\d+)\s*h\b/i);
      if (h) return Number(h[1]) * 3600 * 1000;
      const m = raw.match(/(\d+)\s*m\b/i);
      if (m) return Number(m[1]) * 60 * 1000;
      return null;
    }

    // Snaps an approximate timestamp (from the bubble's rounded countdown) to the exact HH:MM in Brasília.
    function snapBrtTime(approxMs, hh, mm) {
      const hhStr = String(hh).padStart(2, '0');
      const mmStr = String(mm).padStart(2, '0');
      const baseDay = gameDay(approxMs);
      const baseMid = Date.parse(`${baseDay}T00:00:00-03:00`);
      let best = null;
      let bestDiff = Infinity;
      for (const offset of [-1, 0, 1]) {
        const day = gameDay(baseMid + offset * 24 * 3600 * 1000);
        const candidate = Date.parse(`${day}T${hhStr}:${mmStr}:00-03:00`);
        const diff = Math.abs(candidate - approxMs);
        if (diff < bestDiff) {
          bestDiff = diff;
          best = candidate;
        }
      }
      return bestDiff <= 2 * 3600 * 1000 ? best : null;
    }

    function saveInvasionIfChanged(next, prev) {
      if (!next || !Number.isFinite(next.at)) return;
      const same = prev
        && prev.at === next.at
        && Boolean(prev.extra) === Boolean(next.extra)
        && prev.phase === next.phase
        && (prev.boss || '') === (next.boss || '')
        && (prev.name || '') === (next.name || '')
        && Math.abs((prev.deadline ?? 0) - (next.deadline ?? 0)) < 60 * 1000;
      if (!same) store.set(INVASION_KEY, next);
    }

    // Reads Invasão Lendária from BOSSES → RAIDS (.mr-event), EVENTOS ([data-ev-id="invasion"]) and
    // the live HUD bubble (#world-buff [data-event="raidExtra"]) for extra invasions.
    function readInvasion(now = Date.now()) {
      const saved = store.get(INVASION_KEY, null);
      let observed = null;

      const mr = $('.mr-event');
      if (mr) {
        if (mr.classList.contains('is-soon')) {
          const at = Number($('[data-mr-count]', mr)?.dataset.mrCount);
          if (Number.isFinite(at) && at > 0) {
            const extra = !isWeeklyInvasion(at) || /invas[ãa]o extra/i.test(text(mr));
            observed = { at, extra, phase: 'soon', boss: '', name: saved?.at === at ? (saved.name ?? '') : '', deadline: null, seen: now };
          }
        } else if (mr.classList.contains('is-live')) {
          const rawDeadline = Number($('.mr-live-clock [data-mr-count]')?.dataset.mrCount);
          const deadline = Number.isFinite(rawDeadline) && rawDeadline > 0 ? rawDeadline : null;
          const boss = text($('.mrb-title', mr));
          const weeklyAt = nextWeeklyInvasion(now);
          const at = deadline
            ? deadline - INVASION_FIGHT_MS
            : (saved?.at && now >= saved.at && now < saved.at + INVASION_FIGHT_MS ? saved.at : weeklyAt);
          observed = { at, extra: !isWeeklyInvasion(at), phase: 'live', boss, name: saved?.at === at ? (saved.name ?? '') : '', deadline, seen: now };
        } else if (mr.classList.contains('is-over')) {
          const weeklyAt = nextWeeklyInvasion(now);
          const overAt = saved?.at && now >= saved.at && now < (saved.deadline ?? saved.at + INVASION_FIGHT_MS)
            ? saved.at
            : (now >= weeklyAt && now < weeklyAt + INVASION_FIGHT_MS ? weeklyAt : null);
          if (overAt) {
            observed = { at: overAt, extra: !isWeeklyInvasion(overAt), phase: 'over', boss: '', name: '', deadline: null, seen: now };
          }
        }
      }

      if (!observed) {
        const ev = $('[data-ev-id="invasion"][data-invasion-at]');
        if (ev) {
          const at = Number(ev.dataset.invasionAt);
          if (Number.isFinite(at) && at > 0) {
            const extra = !isWeeklyInvasion(at) || /extra/i.test(text($('.ev-eyebrow', ev)));
            const rawTitle = ev.getAttribute('aria-label')?.trim() || '';
            const name = extra && !/^invas[ãa]o lend[áa]ria$/i.test(rawTitle) ? rawTitle : '';
            const phase = now >= at && now < at + INVASION_FIGHT_MS ? 'live' : 'soon';
            observed = { at, extra, phase, boss: saved?.at === at ? (saved.boss ?? '') : '', name, deadline: saved?.at === at ? (saved.deadline ?? null) : null, seen: now };
          }
        }
      }

      const bubble = $('#world-buff [data-event="raidExtra"]');
      if (bubble) {
        sawExtraBubble = true;
        if (!observed) {
          const label = bubble.getAttribute('aria-label') || text($('.wb-more', bubble));
          const coreTime = text($('.wb-core span', bubble));
          const name = label.match(/^(.+?):\s*Invas[ãa]o Lend[áa]ria extra/i)?.[1]?.trim() || '';
          if (/acontecendo agora/i.test(label)) {
            const leftMs = parseShortDuration(label.match(/termina em\s+([^,.\s]+)/i)?.[1] || coreTime);
            const deadline = leftMs !== null ? now + leftMs : now + INVASION_FIGHT_MS;
            const prevAt = saved?.extra && Number.isFinite(saved.at) && Math.abs(saved.at + INVASION_FIGHT_MS - deadline) < 5 * 60 * 1000
              ? saved.at : null;
            const at = prevAt ?? Math.round((deadline - INVASION_FIGHT_MS) / 60000) * 60000;
            observed = { at, extra: true, phase: 'live', boss: saved?.at === at ? (saved.boss ?? '') : '', name, deadline, seen: now };
          } else if (/come[çc]a em/i.test(label)) {
            const leftMs = parseShortDuration(label.match(/come[çc]a em\s+([^,.\s]+)/i)?.[1] || coreTime);
            const hm = label.match(/[àa]s\s+(\d{1,2}):(\d{2})/i);
            const at = leftMs !== null && hm
              ? snapBrtTime(now + leftMs, Number(hm[1]), Number(hm[2]))
              : (leftMs !== null ? Math.round((now + leftMs) / 60000) * 60000 : null);
            if (at) observed = { at, extra: true, phase: 'soon', boss: '', name, deadline: null, seen: now };
          }
        }
      } else if (!observed && sawExtraBubble && saved?.extra && saved.phase === 'live' && now >= saved.at + 15000 && now < (saved.deadline ?? saved.at + INVASION_FIGHT_MS)) {
        sawExtraBubble = false;
        observed = { ...saved, phase: 'over', seen: now };
      }

      if (observed) saveInvasionIfChanged(observed, saved);
    }

    function currentInvasion(now = Date.now()) {
      const weeklyAt = nextWeeklyInvasion(now);
      const saved = store.get(INVASION_KEY, null);
      let inv = { at: weeklyAt, extra: false, name: '', boss: '', phase: 'soon', deadline: null };
      if (saved && Number.isFinite(saved.at)) {
        const savedEnd = saved.deadline ?? saved.at + INVASION_FIGHT_MS;
        if (now < savedEnd) {
          if (saved.extra && saved.at <= weeklyAt) inv = { ...inv, ...saved };
          else if (!saved.extra && saved.at === weeklyAt) inv = { ...inv, ...saved };
        }
      }
      const endAt = inv.deadline ?? inv.at + INVASION_FIGHT_MS;
      const status = inv.phase === 'over' ? 'over' : (now >= inv.at && now < endAt ? 'live' : 'soon');
      return { ...inv, endAt, status };
    }

    // ---- XP per hour ----
    // Like the game's hunt analyzer ("ritmo atual"): XP gained over the last 10 minutes. Samples
    // stay in sessionStorage, so a reload of the tab does not start over.
    const XP_WINDOW = 10 * 60 * 1000;
    // Less history than this: still measuring. XP also arrives in bursts (mission rewards, +20 mil
    // at once), which would swing a one-minute rate.
    const XP_MIN_SPAN = 3 * 60 * 1000;
    const XP_SAMPLE_EVERY = 10 * 1000;
    const XP_STORAGE = 'pokeafk-monitor:xp';
    let xpSeries = {};
    try {
      xpSeries = JSON.parse(sessionStorage.getItem(XP_STORAGE) ?? '{}') ?? {};
    } catch {
      xpSeries = {};
    }

    // Adds a sample and returns XP per hour, or null while there is not enough history.
    function xpRate(name, key, total) {
      const now = Date.now();
      let series = xpSeries[name];
      const last = series?.samples.at(-1);
      // Another account, another main Pokémon or a total that went down: start over.
      if (!series || series.key !== key || (last && total < last[1])) {
        series = xpSeries[name] = { key, samples: [] };
      }
      const samples = series.samples;
      if (!samples.length || now - samples.at(-1)[0] >= XP_SAMPLE_EVERY) samples.push([now, total]);
      // Keep one sample at or just before the window start.
      while (samples.length > 2 && now - samples[1][0] >= XP_WINDOW) samples.shift();
      const first = samples[0];
      const span = now - first[0];
      if (span < XP_MIN_SPAN) return null;
      return Math.max(0, Math.round((total - first[1]) / span * 3600 * 1000));
    }

    function trackXp(record) {
      const { trainer, mon } = record.xp;
      if (trainer) trainer.rate = xpRate('trainer', record.name, trainer.total);
      if (mon) mon.rate = xpRate('mon', `${record.name}|${record.main?.name}|${record.main?.front}`, mon.total);
      try {
        sessionStorage.setItem(XP_STORAGE, JSON.stringify(xpSeries));
      } catch {
        // The rate starts over after a reload.
      }
    }

    // ---- Supply burn rate (balls, potions and AFK Balls per hour) ----
    // Tracks cumulative decreases while hunting/fishing over a sliding window, so restocking
    // (buying balls/potions) or small loot drops do not break or reset the measured rate.
    const SUPPLY_CFG = {
      balls: {
        window: 15 * 60 * 1000, pauseReset: 15 * 60 * 1000, sampleEvery: 10 * 1000,
        fastUsed: 15, fastSpan: 60 * 1000, minUsed: 2, minSpan: 3 * 60 * 1000, zeroSpan: 5 * 60 * 1000,
      },
      potions: {
        window: 15 * 60 * 1000, pauseReset: 15 * 60 * 1000, sampleEvery: 10 * 1000,
        fastUsed: 15, fastSpan: 60 * 1000, minUsed: 2, minSpan: 3 * 60 * 1000, zeroSpan: 5 * 60 * 1000,
      },
      // AFK Ball is thrown mostly at shinies (~1.4/h normally, more with boosts), so it needs
      // a wider sliding window (4 h) to stay accurate between shinies.
      afk: {
        window: 4 * 3600 * 1000, pauseReset: 60 * 60 * 1000, sampleEvery: 30 * 1000,
        fastUsed: 2, fastSpan: 5 * 60 * 1000, minUsed: 1, minSpan: 15 * 60 * 1000, zeroSpan: 60 * 60 * 1000,
      },
    };
    const SUPPLY_MAX_STEP = 120 * 1000;
    const SUPPLY_STORAGE = 'pokeafk-monitor:supply';
    let supplySeries = {};
    try {
      supplySeries = JSON.parse(sessionStorage.getItem(SUPPLY_STORAGE) ?? '{}') ?? {};
    } catch {
      supplySeries = {};
    }

    function supplyRate(kind, account, total, active, now = Date.now()) {
      if (total === null || total === undefined) return null;
      const cfg = SUPPLY_CFG[kind];
      let series = supplySeries[kind];
      if (!series || series.key !== account || !Array.isArray(series.samples)) {
        series = supplySeries[kind] = {
          key: account,
          lastVal: total,
          lastAt: now,
          wasActive: active,
          used: 0,
          activeMs: 0,
          samples: active ? [[now, 0, 0]] : [],
        };
      } else if (active) {
        if (series.wasActive) {
          const dt = Math.max(0, Math.min(now - series.lastAt, SUPPLY_MAX_STEP));
          series.activeMs += dt;
          if (total < series.lastVal) series.used += series.lastVal - total;
        }
        series.lastVal = total;
        series.lastAt = now;
        series.wasActive = true;
        const samples = series.samples;
        if (samples.length && now - samples.at(-1)[0] > cfg.pauseReset) samples.length = 0;
        if (!samples.length || now - samples.at(-1)[0] >= cfg.sampleEvery) {
          samples.push([now, series.used, series.activeMs]);
        }
        while (samples.length > 2 && now - samples[1][0] >= cfg.window) samples.shift();
      } else {
        series.wasActive = false;
        series.lastVal = total;
        series.lastAt = now;
      }

      const samples = series.samples;
      if (!samples.length || now - samples.at(-1)[0] > cfg.pauseReset) return { rate: null, spanMs: 0 };
      const first = samples[0];
      const spanMs = series.activeMs - first[2];
      const usedDelta = series.used - first[1];
      const ready = (usedDelta >= cfg.fastUsed && spanMs >= cfg.fastSpan)
        || (usedDelta >= cfg.minUsed && spanMs >= cfg.minSpan)
        || spanMs >= cfg.zeroSpan;
      if (!ready || spanMs <= 0) return { rate: null, spanMs };
      if (usedDelta <= 0) return { rate: 0, spanMs };
      const raw = usedDelta / spanMs * 3600 * 1000;
      const rate = raw >= 10 ? Math.round(raw) : Math.max(0.1, Math.round(raw * 10) / 10);
      return { rate, spanMs };
    }

    function trackSupply(record, now = Date.now()) {
      const active = record.state === 'hunting' || record.state === 'fishing';
      const balls = supplyRate('balls', record.name, record.ballsTotal, active, now);
      const potions = record.potionsFrom === 'hud'
        ? supplyRate('potions', record.name, record.potionsTotal, active, now)
        : null;
      const afk = supplyRate('afk', record.name, record.afkBalls, active, now);
      record.supply = { balls, potions, afk };
      try {
        sessionStorage.setItem(SUPPLY_STORAGE, JSON.stringify(supplySeries));
      } catch {
        // The rate starts over after a reload.
      }
    }

    // Remaining time (ms) until a supply runs out at its current burn rate, or null if not depleting.
    function supplyLeftMs(total, info, active, recordAt, now) {
      if (!active || !total || !info?.rate || info.rate <= 0) return null;
      const elapsed = Math.max(0, now - (recordAt ?? now));
      return Math.max(0, total / info.rate * 3600 * 1000 - elapsed);
    }

    function supplyShort(ms) {
      const mins = Math.ceil(ms / 60000);
      if (mins <= 1) return '<1m';
      if (mins < 60) return `${mins}m`;
      const totalHours = Math.floor(mins / 60);
      const remMins = mins % 60;
      if (totalHours < 10) return remMins ? `${totalHours}h${String(remMins).padStart(2, '0')}` : `${totalHours}h`;
      if (totalHours < 24) return `${totalHours}h`;
      const days = Math.floor(totalHours / 24);
      const remHours = totalHours % 24;
      if (days < 4) return remHours ? `${days}d ${remHours}h` : `${days}d`;
      if (days < 100) return `${days}d`;
      return '99d+';
    }

    function supplyTone(ms) {
      if (ms === null) return '';
      if (ms < SUPPLY_CRIT_MS) return 'crit';
      if (ms < SUPPLY_WARN_MS) return 'warn';
      return '';
    }

    function supplyAlert(record, state, now) {
      const active = state === 'hunting' || state === 'fishing';
      const bMs = supplyLeftMs(record.ballsTotal, record.supply?.balls, active, record.at, now);
      const pMs = supplyLeftMs(record.potionsTotal, record.supply?.potions, active, record.at, now);
      const aMs = supplyLeftMs(record.afkBalls, record.supply?.afk, active, record.at, now);
      return (bMs !== null && bMs < SUPPLY_CRIT_MS)
        || (pMs !== null && pMs < SUPPLY_CRIT_MS)
        || (aMs !== null && aMs < SUPPLY_CRIT_MS);
    }

    // ---- Formatting ----
    const nf = new Intl.NumberFormat('pt-BR');
    const fmt = n => (n === null || n === undefined ? '—' : nf.format(n));
    // Short numbers for the tab title.
    const short = n => {
      if (n === null || n === undefined) return '?';
      if (n < 10000) return String(n);
      return `${Math.round(n / 1000)}k`;
    };
    function ago(ms) {
      const s = Math.max(0, Math.round(ms / 1000));
      if (s < 5) return 'agora';
      if (s < 60) return `há ${s} s`;
      const m = Math.round(s / 60);
      if (m < 60) return `há ${m} min`;
      const h = Math.floor(m / 60);
      if (h < 24) return `há ${h} h${m % 60 ? ` ${m % 60} min` : ''}`;
      return `há ${Math.floor(h / 24)} d`;
    }
    const nicks = () => store.get(NICKS_KEY, {}) ?? {};
    const displayName = name => nicks()[name] || name;
    const lowBalls = record => record.ballsTotal !== null && record.ballsTotal < LOW_BALLS;
    const lowPotions = record => record.potionsTotal !== null && record.potionsTotal < LOW_POTIONS;

    // What the viewer should see for a record, counting age and closed tabs.
    function viewState(record, now = Date.now()) {
      if (record.closed) return 'closed';
      if (now - record.at > STALE_AFTER) return 'stale';
      return record.state;
    }

    // ---- This tab: record, title and icon ----
    let me = null;           // last record read here
    let myName = null;       // account in this tab
    let stateSince = Date.now();
    let lastWrite = 0;
    let lastSaved = '';
    let wantedTitle = '';

    function compare(record) {
      // Fields that matter for "changed". HP counts in steps of 10%, so a fight does not write on
      // every hit; the heartbeat carries the exact value.
      const hpStep = record.main?.hpMax ? Math.round(record.main.hp / record.main.hpMax * 10) : null;
      const { league, raid, donor, vote } = record.checks ?? {};
      return JSON.stringify([record.state, record.trainerLv, record.canal, record.vip?.on,
        record.ballsTotal, record.potionsTotal, record.afkBalls,
        record.money !== null && record.money !== undefined ? Math.round(record.money / 1000) : null,
        record.gems, record.party?.fainted, record.analyzer?.netH, record.analyzer?.shinySeen, record.analyzer?.shinyCaught,
        record.main?.level, record.main?.name, record.main?.front, record.main?.shiny, hpStep, record.foe?.name,
        record.xp?.mon?.locked, record.xp?.mon?.atCap,
        Math.round((record.xp?.trainer?.rate ?? -1) / 5000), Math.round((record.xp?.mon?.rate ?? -1) / 5000),
        Math.round((record.supply?.balls?.rate ?? -1) / 50), Math.round((record.supply?.potions?.rate ?? -1) / 5),
        Math.round((record.supply?.afk?.rate ?? -1) * 10),
        league && [league.day, league.done, league.locked], raid && [raid.day, raid.status, raid.time, raid.going],
        donor && [donor.need, donor.in, donor.freeDay], vote && [vote.on, vote.ready, vote.label]]);
    }

    function save(record, force = false) {
      const key = compare(record);
      const now = Date.now();
      if (!force && key === lastSaved && now - lastWrite < HEARTBEAT) return;
      lastSaved = key;
      lastWrite = now;
      store.set(PREFIX + record.name, { ...record, since: stateSince, at: now, closed: false });
    }

    function titleFor(record) {
      const state = STATES[record.state];
      const warn = lowBalls(record) || lowPotions(record) || supplyAlert(record, record.state, Date.now()) ? '⚠' : '';
      const doing = record.state === 'idle' || record.state === 'battle' ? ` · ${state.label.toLowerCase()}` : '';
      return `${state.dot}${warn} ${displayName(record.name)}${doing} · ◓${short(record.ballsTotal)} ✚${short(record.potionsTotal)}`;
    }

    function iconFor(stateKey, name) {
      const color = STATES[stateKey]?.color ?? '#868e96';
      const letter = (name || '?').trim().charAt(0).toUpperCase().replace(/[<>&"']/g, '?');
      const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64">`
        + `<circle cx="32" cy="32" r="30" fill="${color}" stroke="#fff" stroke-width="4"/>`
        + `<text x="32" y="44" text-anchor="middle" font-family="Arial,sans-serif" font-weight="700" `
        + `font-size="34" fill="#fff">${letter}</text></svg>`;
      return `data:image/svg+xml,${encodeURIComponent(svg)}`;
    }

    let iconLink = null;
    let wantedIcon = '';
    function applyTab() {
      if (wantedTitle && document.title !== wantedTitle) document.title = wantedTitle;
      if (!wantedIcon) return;
      // The game's own icon links are put aside while ours is set, and come back on reload.
      for (const link of $$('link[rel~="icon"]')) {
        if (link !== iconLink) link.remove();
      }
      if (!iconLink) {
        iconLink = document.createElement('link');
        iconLink.rel = 'icon';
        iconLink.type = 'image/svg+xml';
        iconLink.dataset.pafk = '';
      }
      if (iconLink.getAttribute('href') !== wantedIcon) iconLink.setAttribute('href', wantedIcon);
      if (!iconLink.isConnected) document.head.append(iconLink);
    }

    function tick() {
      const record = readHud();
      if (record) {
        if (!me) {
          // After a reload, keep counting from the saved record if the account is doing the same.
          const old = store.get(PREFIX + record.name, null);
          // A reload marks the tab closed for a moment; a tab closed for longer starts over.
          const recent = old && Date.now() - old.at < (old.closed ? 30 * 1000 : STALE_AFTER);
          stateSince = recent && old.state === record.state && old.since ? old.since : Date.now();
        } else if (me.state !== record.state) {
          stateSince = Date.now();
        }
        record.checks = readChecks(record.name);
        readInvasion();
        trackXp(record);
        trackSupply(record);
        me = record;
        if (myName && myName !== record.name) {
          // Another account logged in on this tab.
          const old = store.get(PREFIX + myName, null);
          if (old) store.set(PREFIX + myName, { ...old, closed: true, at: Date.now() });
        }
        myName = record.name;
        try {
          sessionStorage.setItem('pokeafk-monitor:name', myName);
        } catch {
          // Only used to label the tab while logged out.
        }
        save(record);
        wantedTitle = titleFor(record);
        wantedIcon = iconFor(record.state, displayName(record.name));
      } else {
        // Login screen, loading or another page of the site.
        let known = myName;
        try {
          known ||= sessionStorage.getItem('pokeafk-monitor:name');
        } catch {
          // Unknown account.
        }
        // Keep the account's record alive as "fora do jogo" (also right after a reload).
        if (me) {
          me = null;
          stateSince = Date.now();
          lastWrite = 0;
        }
        const now = Date.now();
        if (known && now - lastWrite >= HEARTBEAT) {
          const old = store.get(PREFIX + known, null);
          if (old) {
            if (old.state !== 'out') stateSince = now;
            lastWrite = now;
            lastSaved = '';
            store.set(PREFIX + known, { ...old, state: 'out', since: old.state === 'out' ? old.since : stateSince, at: now, closed: false });
          }
        }
        wantedTitle = known ? `${STATES.out.dot} ${displayName(known)} · fora do jogo` : '';
        wantedIcon = known ? iconFor('out', displayName(known)) : '';
      }
      applyTab();
      renderChip();
      raidAlarm();
    }

    // ---- Sound 5 minutes before the raid ----
    // One alarm per raid time for all tabs: the first tab that can play claims it in the shared
    // storage. Browsers only let a page play sound after the player clicked or typed in it, so the
    // audio starts at the first real click or key in each tab (listening only; nothing is sent).
    const RAID_WARN = 5 * 60 * 1000;
    const SOUND_KEY = 'ui:raidSound';
    const ALARM_KEY = 'raidAlarm';
    let audio = null;
    const soundOn = () => store.get(SOUND_KEY, true) !== false;

    function unlockAudio() {
      try {
        audio ??= new AudioContext();
        if (audio.state === 'suspended') audio.resume();
      } catch {
        audio = null;
      }
    }
    for (const type of ['pointerdown', 'keydown']) {
      addEventListener(type, event => {
        if (event.isTrusted) unlockAudio();
      }, { capture: true, passive: true });
    }

    // Three rising double beeps, about 2.5 s.
    function playAlarm() {
      if (!audio || audio.state !== 'running') return false;
      const start = audio.currentTime + 0.05;
      for (let i = 0; i < 6; i += 1) {
        const at = start + Math.floor(i / 2) * 0.8 + (i % 2) * 0.22;
        const osc = audio.createOscillator();
        const gain = audio.createGain();
        osc.type = 'square';
        osc.frequency.value = i % 2 ? 1175 : 880;
        gain.gain.setValueAtTime(0.0001, at);
        gain.gain.exponentialRampToValueAtTime(0.12, at + 0.02);
        gain.gain.exponentialRampToValueAtTime(0.0001, at + 0.18);
        osc.connect(gain).connect(audio.destination);
        osc.start(at);
        osc.stop(at + 0.2);
      }
      return true;
    }

    function alarmClaimed(key, now) {
      const saved = store.get(ALARM_KEY, null);
      if (!saved) return false;
      if (saved.key === key) return true;
      const ts = saved.keys?.[key];
      return Number.isFinite(ts) && now - ts < 24 * 3600 * 1000;
    }

    function claimAlarm(key, now) {
      const saved = store.get(ALARM_KEY, null);
      const keys = {};
      for (const [k, ts] of Object.entries(saved?.keys ?? {})) {
        if (Number.isFinite(ts) && now - ts < 24 * 3600 * 1000) keys[k] = ts;
      }
      keys[key] = now;
      store.set(ALARM_KEY, { key, keys, at: now });
    }

    // Raid times (Brasília) still ahead today: guild raids from every account + global Invasão Lendária.
    function raidAlarm() {
      if (!soundOn() || !audio || audio.state !== 'running') return;
      const now = Date.now();
      const day = gameDay(now);
      for (const record of records()) {
        const raid = record.checks?.raid;
        if (raid?.day !== day || raid.status !== 'set' || !raid.time) continue;
        const at = Date.parse(`${day}T${raid.time.padStart(5, '0')}:00-03:00`);
        if (now < at - RAID_WARN || now >= at) continue;
        const key = `${day} ${raid.time}`;
        if (alarmClaimed(key, now)) continue;
        claimAlarm(key, now);
        playAlarm();
        return;
      }
      const inv = currentInvasion(now);
      if (inv.status === 'soon' && now >= inv.at - RAID_WARN && now < inv.at) {
        const key = `invasion:${inv.at}`;
        if (!alarmClaimed(key, now)) {
          claimAlarm(key, now);
          playAlarm();
        }
      }
    }

    // The game may set its own title or icon; put ours back right away.
    new MutationObserver(applyTab).observe(document.head, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ['href'] });

    // HUD changes trigger a read soon after; the interval covers anything missed and the heartbeat.
    // Background tabs keep receiving DOM updates (checked in the game), and their timers still run
    // at least about once a second.
    let pending = 0;
    function soon() {
      if (pending) return;
      pending = setTimeout(() => {
        pending = 0;
        tick();
      }, 400);
    }
    new MutationObserver(mutations => {
      if (mutations.every(m => (m.target instanceof Element ? m.target : m.target.parentElement)?.closest('#pafk-monitor, #pafk-settings-dialog'))) return;
      soon();
    }).observe(document.body, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ['class', 'data-running', 'aria-label'] });
    setInterval(tick, 5000);

    addEventListener('pagehide', () => {
      let name = myName;
      try {
        name ||= sessionStorage.getItem('pokeafk-monitor:name');
      } catch {
        // Unknown account.
      }
      if (!name) return;
      const old = store.get(PREFIX + name, null);
      if (old) store.set(PREFIX + name, { ...old, closed: true, at: Date.now() });
    });
    addEventListener('pageshow', event => {
      if (!event.persisted) return;
      lastSaved = '';
      tick();
    });

    // ---- Panel ----
    // Visual language of the game's HUD: the same pixel frame (hud-frame-a1.svg), "HUD Pixel" font,
    // navy text, hard 2–3 px shadow and pixelated sprites on the type background. Each state keeps
    // one color and always comes with its name (color is never the only cue).
    const box = document.createElement('section');
    box.id = 'pafk-monitor';
    box.dataset.pafk = '';
    box.dataset.mode = 'full';
    box.setAttribute('aria-label', 'Monitor de contas');
    const SPRITE_OPTIONS = SPRITE_GENS.map(g => `<option value="${g.id}">${g.label}</option>`).join('');
    box.innerHTML = `
      <button type="button" class="pafk-mon-chip" aria-expanded="false" data-mon-toggle title="Contas abertas (arraste para mover)">
        <span>CONTAS</span><span class="pafk-mon-dots" data-mon-dots></span>
      </button>
      <div class="pafk-mon-body" hidden data-mon-body>
        <header>
          <strong title="Arraste para mover; clique duas vezes para voltar ao lugar">CONTAS <small data-mon-count></small></strong>
          <div class="pafk-mon-seg" role="group" aria-label="Modo de exibição">
            <button type="button" data-mon-mode="full" aria-pressed="true">Completo</button>
            <button type="button" data-mon-mode="compact" aria-pressed="false">Compacto</button>
          </div>
          <button type="button" class="pafk-mon-x" aria-label="Fechar" data-mon-toggle>✕</button>
        </header>
        <div class="pafk-mon-bar">
          <div class="pafk-mon-sum" data-mon-summary></div>
          <label class="pafk-mon-gen" title="Geração dos GIFs e sprites (PokeAPI/sprites)">
            <span class="pafk-mon-sr">Geração dos sprites</span>
            <select data-mon-sprite-gen aria-label="Geração dos sprites e GIFs">${SPRITE_OPTIONS}</select>
          </label>
        </div>
        <ul class="pafk-mon-list" data-mon-list></ul>
        <p class="pafk-mon-empty" hidden data-mon-empty>Nenhuma conta ainda. Abra o jogo em outras abas com este script ligado.</p>
        <p class="pafk-mon-foot pafk-mon-sound"><button type="button" data-mon-sound aria-pressed="true"></button><button type="button" data-mon-sound-test>Testar</button></p>
      </div>`;
    const body = $('[data-mon-body]', box);
    const list = $('[data-mon-list]', box);
    const empty = $('[data-mon-empty]', box);
    const dots = $('[data-mon-dots]', box);
    const countEl = $('[data-mon-count]', box);
    const summaryEl = $('[data-mon-summary]', box);
    const genSelect = $('[data-mon-sprite-gen]', box);
    genSelect.value = spriteGen();

    const NAVY = '#14206b';
    const MUTED = '#55638f';
    const style = document.createElement('style');
    style.dataset.pafk = '';
    style.textContent = `
      #pafk-monitor {
        position: fixed; right: 170px; top: 72px; z-index: 41;
        display: flex; flex-direction: column; align-items: flex-end;
        font: 12px/1.35 system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif; color: ${NAVY};
        -webkit-font-smoothing: antialiased;
      }
      #pafk-monitor [hidden] { display: none !important; }
      #pafk-monitor button {
        font: inherit; color: inherit; cursor: pointer;
        transition: background-color 120ms ease, color 120ms ease, border-color 120ms ease, transform 90ms ease;
      }
      #pafk-monitor button:active:not(:disabled) { transform: scale(0.96); }
      #pafk-monitor img, #pafk-monitor .pafk-mon-foe-ic { image-rendering: pixelated; }
      #pafk-monitor img[data-smooth] { image-rendering: auto; }
      #pafk-monitor .pafk-mon-pixel, #pafk-monitor .pafk-mon-chip, #pafk-monitor header strong,
      #pafk-monitor .pafk-mon-name b, #pafk-monitor .pafk-mon-pill, #pafk-monitor .pafk-mon-n,
      #pafk-monitor .pafk-mon-foe-n, #pafk-monitor .pafk-mon-monname { font-family: "HUD Pixel", system-ui, sans-serif; }
      #pafk-monitor .pafk-mon-sr { position: absolute; width: 1px; height: 1px; overflow: hidden; clip: rect(0 0 0 0); white-space: nowrap; }

      /* Chip, framed like the game's AUTO button */
      #pafk-monitor .pafk-mon-chip {
        display: flex; align-items: center; gap: 8px; height: 34px; box-sizing: border-box; padding: 0 10px 0 11px;
        border: 4px solid transparent; border-image: url("${IMG.frame}") 10 fill / 4px; background: none;
        box-shadow: 2px 3px 0 rgb(7 26 63 / .33); font-size: 15px; letter-spacing: .02em;
      }
      #pafk-monitor .pafk-mon-dots { display: flex; gap: 4px; }
      #pafk-monitor .pafk-mon-dots i {
        width: 9px; height: 9px; border-radius: 2px; display: block; box-shadow: inset 0 0 0 1px rgb(0 0 0 / .22);
      }
      #pafk-monitor .pafk-mon-dots i[data-warn] { outline: 2px solid #d9480f; outline-offset: 1px; }
      #pafk-monitor :is(.pafk-mon-chip, .pafk-mon-body > header) { cursor: grab; touch-action: none; user-select: none; }
      #pafk-monitor[data-dragging] :is(.pafk-mon-chip, .pafk-mon-body > header) { cursor: grabbing; }

      /* Panel */
      #pafk-monitor .pafk-mon-body {
        box-sizing: border-box; width: min(418px, calc(100vw - 12px)); margin-top: 6px;
        border: 6px solid transparent; border-image: url("${IMG.frame}") 10 fill / 6px;
        box-shadow: 2px 3px 0 rgb(7 26 63 / .33); padding: 5px 6px 6px; display: grid; gap: 5px;
        max-height: calc(100vh - 54px); overflow: auto; overscroll-behavior: contain;
      }
      #pafk-monitor[data-mode="compact"] .pafk-mon-body { width: min(376px, calc(100vw - 12px)); }
      #pafk-monitor header { display: flex; align-items: center; gap: 8px; padding: 0 2px; }
      #pafk-monitor header strong { font-size: 16px; font-weight: 400; margin-right: auto; letter-spacing: .02em; }
      #pafk-monitor header strong small { font-size: 13px; color: ${MUTED}; font-variant-numeric: tabular-nums; }
      #pafk-monitor .pafk-mon-seg { display: flex; border: 1px solid #b7c6db; border-radius: 6px; overflow: hidden; }
      #pafk-monitor .pafk-mon-seg button { border: 0; background: #fff; padding: 2px 8px; font-size: 11px; font-weight: 600; }
      #pafk-monitor .pafk-mon-seg button + button { border-left: 1px solid #b7c6db; }
      #pafk-monitor .pafk-mon-seg button[aria-pressed="true"] { background: ${NAVY}; color: #fff; }
      #pafk-monitor .pafk-mon-x { border: 0; background: none; color: ${MUTED}; padding: 2px 5px; border-radius: 4px; }
      #pafk-monitor .pafk-mon-x:hover { background: #e9eef8; color: ${NAVY}; }

      /* Toolbar: aggregate status summary + sprite generation selector */
      #pafk-monitor .pafk-mon-bar {
        display: flex; align-items: center; justify-content: space-between; gap: 6px;
        padding: 3px 6px; border-radius: 6px; background: #f2f6fd; border: 1px solid #d5deee;
      }
      #pafk-monitor .pafk-mon-sum {
        display: flex; align-items: center; gap: 5px; flex-wrap: wrap; min-width: 0;
        font-size: 11px; color: ${MUTED}; font-variant-numeric: tabular-nums;
      }
      #pafk-monitor .pafk-mon-sum b { color: ${NAVY}; font-weight: 700; }
      #pafk-monitor .pafk-mon-sum-tag {
        display: inline-flex; align-items: center; gap: 3px; padding: 0 5px; height: 17px;
        border-radius: 4px; background: #fff; border: 1px solid #cfd9ec; color: ${NAVY}; font-weight: 600;
      }
      #pafk-monitor .pafk-mon-sum-tag[data-t="info"] { color: #2459aa; border-color: #b7cef0; background: #eef4ff; }
      #pafk-monitor .pafk-mon-sum-tag[data-t="warn"] { color: #b75b00; border-color: #f0c36d; background: #fff7e6; }
      #pafk-monitor .pafk-mon-sum-tag[data-t="crit"] { color: #c92a2a; border-color: #f0b4ae; background: #fff0f0; }
      #pafk-monitor .pafk-mon-gen { flex: none; display: inline-flex; align-items: center; }
      #pafk-monitor .pafk-mon-gen select {
        height: 21px; padding: 0 4px; border: 1px solid #b7c6db; border-radius: 5px;
        background: #fff; color: ${NAVY}; font: 600 11px/1 system-ui, sans-serif; cursor: pointer;
        max-width: 138px;
      }
      #pafk-monitor .pafk-mon-gen select:hover { border-color: #7c96c7; }

      #pafk-monitor p { margin: 0; }
      #pafk-monitor .pafk-mon-foot, #pafk-monitor .pafk-mon-empty { color: ${MUTED}; font-size: 11px; padding: 0 2px; }
      #pafk-monitor .pafk-mon-list { margin: 0; padding: 0; list-style: none; display: grid; gap: 5px; }
      #pafk-monitor[data-mode="compact"] .pafk-mon-list { gap: 0; border: 1px solid #d5deee; border-radius: 8px; background: #fff; overflow: hidden; }

      /* Shared pieces */
      #pafk-monitor .pafk-mon-pic {
        position: relative; display: block; overflow: hidden; border-radius: 6px;
        background: radial-gradient(circle at 50% 58%, color-mix(in srgb, var(--tc, #9eb4dc) 15%, #fff) 0%, color-mix(in srgb, var(--tc, #9eb4dc) 5%, #f7f9fe) 100%);
        box-shadow: inset 0 0 0 1px color-mix(in srgb, var(--tc, #b7c6db) 22%, #e3eaf6);
      }
      #pafk-monitor .pafk-mon-pic img {
        position: absolute; inset: 0; width: 100%; height: 100%;
        object-fit: contain; box-sizing: border-box; padding: 2px;
        filter: drop-shadow(0 1px 1px rgb(20 32 107 / .16));
      }
      #pafk-monitor .pafk-mon-pic-star {
        position: absolute; top: 2px; right: 3px; z-index: 2; font-size: 11px; line-height: 1;
        color: #e6a100; text-shadow: 0 1px 0 rgb(255 255 255 / .9); pointer-events: none;
      }
      #pafk-monitor .pafk-mon-pic-tier {
        position: absolute; left: 2px; bottom: 2px; z-index: 2; padding: 0 3px; border-radius: 3px;
        background: rgb(255 255 255 / .88); color: ${NAVY}; border: 1px solid #cfd9ec;
        font: 700 8.5px/12px system-ui, sans-serif; letter-spacing: .02em; pointer-events: none;
      }
      #pafk-monitor .pafk-mon-name { display: flex; align-items: baseline; gap: 5px; min-width: 0; }
      #pafk-monitor .pafk-mon-name b { font-weight: 400; flex: 0 1 auto; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
      #pafk-monitor .pafk-mon-name small { color: ${MUTED}; font-size: 11px; flex: 0 99 auto; min-width: 0; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
      #pafk-monitor .pafk-mon-canal {
        flex: none; padding: 0 4px; border-radius: 3px; background: #eaf0fb; border: 1px solid #c9d7ef;
        color: ${NAVY}; font: 700 9.5px/14px system-ui, sans-serif; align-self: center;
      }
      #pafk-monitor .pafk-mon-age { color: ${MUTED}; font-size: 10.5px; white-space: nowrap; font-variant-numeric: tabular-nums; }
      #pafk-monitor .pafk-mon-pill {
        display: inline-flex; align-items: center; gap: 4px; padding: 1px 6px 1px 5px; border-radius: 99px;
        color: var(--c); background: color-mix(in srgb, var(--c) 13%, #fff); font-size: 12.5px; white-space: nowrap;
      }
      #pafk-monitor .pafk-mon-pill i { width: 6px; height: 6px; border-radius: 2px; background: var(--c); }
      #pafk-monitor .pafk-mon-muted { color: ${MUTED}; }
      #pafk-monitor .pafk-mon-n { display: inline-flex; align-items: center; gap: 3px; font-size: 13px; white-space: nowrap; font-variant-numeric: tabular-nums; }
      #pafk-monitor .pafk-mon-n img { width: 16px; height: 16px; flex: none; }
      #pafk-monitor .pafk-mon-n[data-low] { color: #c92a2a; }
      #pafk-monitor .pafk-mon-supply { display: inline-flex; flex-direction: column; align-items: flex-end; gap: 0; line-height: 1.15; }
      #pafk-monitor .pafk-mon-nv { display: inline-flex; align-items: center; gap: 3px; min-width: 0; }
      #pafk-monitor .pafk-mon-eta {
        font-family: system-ui, sans-serif; font-size: 10px; font-weight: 600;
        color: ${MUTED}; line-height: 1.1; font-variant-numeric: tabular-nums; white-space: nowrap;
      }
      #pafk-monitor .pafk-mon-eta[data-t="warn"] { color: #b75b00; font-weight: 700; }
      #pafk-monitor .pafk-mon-eta[data-t="crit"] { color: #c92a2a; font-weight: 800; }
      #pafk-monitor .pafk-mon-money { font-size: 12px; color: ${NAVY}; line-height: 16px; }
      #pafk-monitor .pafk-mon-foe { display: inline-flex; align-items: center; gap: 4px; min-width: 0; }
      #pafk-monitor .pafk-mon-foe-n { font-size: 12.5px; color: ${NAVY}; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
      #pafk-monitor .pafk-mon-foe small { color: ${MUTED}; font-size: 10.5px; white-space: nowrap; font-variant-numeric: tabular-nums; }
      #pafk-monitor .pafk-mon-foe-ic {
        --s: 26px; flex: none; width: var(--s); height: var(--s); margin: -3px -1px;
        background: 0 0 / var(--s) calc(var(--s) * 2) no-repeat; animation: pafk-mon-bob .6s infinite;
      }
      #pafk-monitor .pafk-mon-foe-img {
        flex: none; width: 24px; height: 24px; margin: -3px 0; object-fit: contain;
      }
      @keyframes pafk-mon-bob { 0%, 49.9% { background-position: 0 0; } 50%, 100% { background-position: 0 calc(var(--s) * -1); } }
      @media (prefers-reduced-motion: reduce) { #pafk-monitor .pafk-mon-foe-ic { animation: none; } }
      /* On a phone the game's windows (market, MAPA, ficha) fill the screen; stay under them. */
      @media (max-height: 500px) { body:has(.hud .modal.open) #pafk-monitor { display: none; } }
      #pafk-monitor .pafk-mon-hp {
        position: relative; flex: 1; min-width: 38px; height: 6px; border-radius: 99px;
        background: #e6edf6; box-shadow: inset 0 0 0 1px #b7c6db; overflow: hidden;
      }
      #pafk-monitor .pafk-mon-hp i { position: absolute; inset: 0 auto 0 0; border-radius: 99px; background: #2fb344; transition: width 180ms ease; }
      #pafk-monitor .pafk-mon-hp i[data-mid] { background: #f2b705; }
      #pafk-monitor .pafk-mon-hp i[data-low] { background: #e03131; }
      #pafk-monitor :is(.pafk-mon-card, .pafk-mon-row):is([data-state="stale"], [data-state="closed"]) :is(.pafk-mon-pic, .pafk-mon-foe-ic, .pafk-mon-foe-img) { filter: grayscale(1); opacity: .6; }
      #pafk-monitor .pafk-mon-meta { display: flex; align-items: center; gap: 1px; flex: none; }
      #pafk-monitor .pafk-mon-meta .pafk-mon-age { margin-right: 2px; }
      #pafk-monitor .pafk-mon-meta button { border: 0; background: none; color: ${MUTED}; padding: 0 4px; font-size: 12px; border-radius: 4px; line-height: 19px; }
      #pafk-monitor .pafk-mon-meta button:hover { background: #e9eef8; color: ${NAVY}; }
      #pafk-monitor .pafk-mon-name input {
        width: 100%; box-sizing: border-box; font: 13px system-ui, sans-serif; font-weight: 700; color: ${NAVY};
        border: 1px solid #b7c6db; border-radius: 6px; padding: 1px 6px;
      }
      #pafk-monitor :focus-visible { outline: 2px solid #2459aa; outline-offset: 1px; }

      /* Full mode: compact-rich card with zero wasted space (3 aligned zones) */
      #pafk-monitor .pafk-mon-card {
        display: flex; flex-direction: column; gap: 4px;
        padding: 6px 8px 5px 10px; background: #fff; border: 1px solid #d5deee; border-radius: 8px;
        box-shadow: inset 3px 0 0 var(--c);
      }
      #pafk-monitor .pafk-mon-card[data-me] { border-color: #8fa6d6; background: #fbfdff; }
      #pafk-monitor .pafk-mon-top {
        display: grid; grid-template-columns: 58px minmax(0, 1fr); gap: 0 9px; align-items: stretch;
      }
      #pafk-monitor .pafk-mon-card .pafk-mon-pic { width: 58px; height: 58px; }
      #pafk-monitor .pafk-mon-topinfo {
        display: flex; flex-direction: column; justify-content: space-between; gap: 2px; min-width: 0;
      }
      #pafk-monitor .pafk-mon-headrow { display: flex; align-items: center; justify-content: space-between; gap: 6px; min-width: 0; }
      #pafk-monitor .pafk-mon-card .pafk-mon-name b { font-size: 15.5px; }
      #pafk-monitor .pafk-mon-actrow {
        display: flex; align-items: center; justify-content: space-between; gap: 6px; min-width: 0;
      }
      #pafk-monitor .pafk-mon-status { display: flex; align-items: center; gap: 5px; min-width: 0; flex: none; }
      #pafk-monitor .pafk-mon-status small { color: ${MUTED}; font-size: 10.5px; white-space: nowrap; font-variant-numeric: tabular-nums; }
      #pafk-monitor .pafk-mon-doing {
        display: flex; align-items: center; justify-content: flex-end; gap: 4px; min-width: 0; overflow: hidden; font-size: 11px;
      }
      #pafk-monitor .pafk-mon-mon {
        display: flex; align-items: center; gap: 5px; min-width: 0; font-size: 11px; color: ${MUTED};
        font-variant-numeric: tabular-nums;
      }
      #pafk-monitor .pafk-mon-monname { font-size: 13px; color: ${NAVY}; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
      #pafk-monitor .pafk-mon-shiny { color: #d98200; font-size: 11px; margin-left: 1px; }

      /* Full mode XP row: two balanced cells with progress bar & ETA */
      #pafk-monitor .pafk-mon-xp {
        display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 5px;
      }
      #pafk-monitor .pafk-mon-xp:empty { display: none; }
      #pafk-monitor .pafk-mon-xpbox {
        display: flex; flex-direction: column; gap: 3px; min-width: 0;
        padding: 3px 6px 4px; border-radius: 5px; background: #f4f7fd; border: 1px solid #e1e9f6;
      }
      #pafk-monitor .pafk-mon-xpbox[data-locked] { background: #fff8eb; border-color: #f0d08a; }
      #pafk-monitor .pafk-mon-xptop {
        display: flex; align-items: baseline; justify-content: space-between; gap: 4px; min-width: 0;
        font-size: 10.5px; color: ${MUTED}; font-variant-numeric: tabular-nums;
      }
      #pafk-monitor .pafk-mon-xptop-l { display: inline-flex; align-items: center; gap: 3px; min-width: 0; overflow: hidden; }
      #pafk-monitor .pafk-mon-xptop-l img { width: 12px; height: 12px; flex: none; }
      #pafk-monitor .pafk-mon-xptop-l span { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
      #pafk-monitor .pafk-mon-xptop-l em { font-style: normal; font-weight: 700; color: ${NAVY}; white-space: nowrap; }
      #pafk-monitor .pafk-mon-xptop-r { display: inline-flex; align-items: baseline; gap: 4px; flex: none; }
      #pafk-monitor .pafk-mon-xptop-r b { font-weight: 400; font-size: 12.5px; color: ${NAVY}; }
      #pafk-monitor .pafk-mon-xptop-r small { font-size: 10px; font-weight: 600; color: ${MUTED}; }
      #pafk-monitor .pafk-mon-xptop-r small[data-lock] { color: #b75b00; font-weight: 700; }
      #pafk-monitor .pafk-mon-xpbar {
        position: relative; height: 3px; border-radius: 99px; background: #dce5f4; overflow: hidden;
      }
      #pafk-monitor .pafk-mon-xpbar i {
        position: absolute; inset: 0 auto 0 0; border-radius: 99px; background: #2b6cb0; transition: width 220ms ease;
      }
      #pafk-monitor .pafk-mon-xpbox[data-kind="mon"] .pafk-mon-xpbar i { background: #3b9c5c; }
      #pafk-monitor .pafk-mon-xpbox[data-locked] .pafk-mon-xpbar i { background: #d98200; }

      /* Full mode supplies & currency: 4 uniform columns aligned across every card */
      #pafk-monitor .pafk-mon-card .pafk-mon-counts {
        display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 4px;
      }
      #pafk-monitor .pafk-mon-card .pafk-mon-cell {
        display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 1px;
        padding: 2px 4px; border-radius: 5px; background: #f8faff; border: 1px solid #e3eaf6;
        min-width: 0; min-height: 28px; box-sizing: border-box;
      }
      #pafk-monitor .pafk-mon-card .pafk-mon-cell[data-t="warn"] { background: #fff8eb; border-color: #f0cc7a; }
      #pafk-monitor .pafk-mon-card .pafk-mon-cell[data-t="crit"],
      #pafk-monitor .pafk-mon-card .pafk-mon-cell[data-low] { background: #fff2f2; border-color: #f1b5b5; }
      #pafk-monitor .pafk-mon-card .pafk-mon-cell .pafk-mon-nv { font-size: 13px; max-width: 100%; }
      #pafk-monitor .pafk-mon-card .pafk-mon-cell .pafk-mon-nv span { overflow: hidden; text-overflow: ellipsis; }
      #pafk-monitor .pafk-mon-card .pafk-mon-cell .pafk-mon-n { width: 100%; align-items: center; justify-content: center; }
      #pafk-monitor .pafk-mon-money-sub {
        font-family: system-ui, sans-serif; font-size: 9.5px; font-weight: 600; color: ${MUTED};
        line-height: 1.1; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; max-width: 100%;
        font-variant-numeric: tabular-nums;
      }
      #pafk-monitor .pafk-mon-money-sub[data-pos] { color: #2b8a3e; }

      /* Compact mode: one line per account */
      #pafk-monitor .pafk-mon-row {
        display: grid; grid-template-columns: 36px minmax(0, 1fr) auto; gap: 0 9px; align-items: center;
        padding: 4px 8px; box-shadow: inset 3px 0 0 var(--c);
      }
      #pafk-monitor .pafk-mon-row + .pafk-mon-row { border-top: 1px solid #e3e9f4; }
      #pafk-monitor .pafk-mon-row[data-me] { background: #f5f8fe; }
      #pafk-monitor .pafk-mon-row .pafk-mon-pic { width: 36px; height: 36px; border-radius: 5px; }
      #pafk-monitor .pafk-mon-row .pafk-mon-pic-tier { display: none; }
      #pafk-monitor .pafk-mon-row .pafk-mon-name b { font-size: 14px; }
      #pafk-monitor .pafk-mon-row .pafk-mon-name .pafk-mon-age { margin-left: auto; padding-left: 6px; }
      #pafk-monitor .pafk-mon-row .pafk-mon-foe small { display: none; }
      #pafk-monitor .pafk-mon-line { display: flex; align-items: center; gap: 5px; min-width: 0; font-size: 11px; color: ${MUTED}; white-space: nowrap; }
      #pafk-monitor .pafk-mon-line .pafk-mon-dot { width: 7px; height: 7px; border-radius: 2px; background: var(--c); flex: none; }
      #pafk-monitor .pafk-mon-line b { font-weight: 600; color: var(--c); }
      #pafk-monitor .pafk-mon-row .pafk-mon-foe-ic { --s: 22px; margin: -3px -1px; }
      #pafk-monitor .pafk-mon-row .pafk-mon-foe-img { width: 19px; height: 19px; margin: -2px 0; }
      #pafk-monitor .pafk-mon-row .pafk-mon-foe-n { font-size: 12px; color: ${NAVY}; }
      #pafk-monitor .pafk-mon-row .pafk-mon-counts { display: grid; grid-template-columns: auto auto; justify-items: end; align-items: start; gap: 2px 8px; }
      #pafk-monitor .pafk-mon-row .pafk-mon-xpn { font-size: 12px; }
      #pafk-monitor .pafk-mon-afk[data-zero] { color: ${MUTED}; }
      #pafk-monitor .pafk-mon-afk[data-zero] img { opacity: .55; }
      #pafk-monitor .pafk-mon-row .pafk-mon-n { font-size: 13px; }
      #pafk-monitor .pafk-mon-row .pafk-mon-n img { width: 15px; height: 15px; }

      #pafk-monitor .pafk-mon-sound { display: flex; gap: 6px; align-items: center; }
      #pafk-monitor .pafk-mon-sound button {
        border: 1px solid #b7c6db; background: #fff; border-radius: 5px; padding: 1px 7px; font-size: 11px; color: ${NAVY};
      }
      #pafk-monitor .pafk-mon-sound button[aria-pressed="false"] { color: ${MUTED}; }
      #pafk-monitor .pafk-mon-sound button:hover { background: #e9eef8; }

      /* Daily checks + contextual badges (party, analyzer, VIP) */
      #pafk-monitor .pafk-mon-checks { display: flex; flex-wrap: wrap; align-items: center; gap: 3px 4px; min-width: 0; }
      #pafk-monitor .pafk-mon-checks:empty { display: none; }
      #pafk-monitor .pafk-mon-card .pafk-mon-checks { padding-top: 4px; border-top: 1px dashed #d5deee; }
      #pafk-monitor .pafk-mon-row .pafk-mon-checks { grid-column: 2 / 4; margin-top: 2px; }
      #pafk-monitor .pafk-mon-chk {
        --k: #868e96; display: inline-flex; align-items: center; gap: 4px; height: 18px; box-sizing: border-box;
        padding: 0 6px; border-radius: 4px; border: 1px solid color-mix(in srgb, var(--k) 45%, #fff);
        background: color-mix(in srgb, var(--k) 10%, #fff); color: var(--k);
        font-size: 10.5px; font-weight: 700; white-space: nowrap; font-variant-numeric: tabular-nums; cursor: default;
      }
      #pafk-monitor .pafk-mon-chk[data-t="ok"] { --k: #2b8a3e; }
      #pafk-monitor .pafk-mon-chk[data-t="todo"] { --k: #c76a00; }
      #pafk-monitor .pafk-mon-chk[data-t="alert"] { --k: #c92a2a; background: color-mix(in srgb, var(--k) 14%, #fff); }
      #pafk-monitor .pafk-mon-chk[data-t="info"] { --k: #2459aa; }
      #pafk-monitor .pafk-mon-chk[data-t="shiny"] { --k: #9c6500; background: #fff6d6; border-color: #e8c35a; }
      #pafk-monitor .pafk-mon-chk[data-t="off"] { --k: #6b7590; font-weight: 600; }
      #pafk-monitor .pafk-mon-chk[data-t="unknown"] { --k: #868e96; border-style: dashed; background: #fff; font-weight: 600; }
      #pafk-monitor .pafk-mon-chk-r { margin-left: auto; }
      #pafk-monitor .pafk-mon-sq {
        position: relative; flex: none; width: 10px; height: 10px; box-sizing: border-box;
        border: 1.5px solid currentColor; border-radius: 2px; background: #fff;
      }
      #pafk-monitor .pafk-mon-chk[data-t="unknown"] .pafk-mon-sq { border-style: dashed; }
      #pafk-monitor .pafk-mon-sq[data-on] { background: currentColor; }
      #pafk-monitor .pafk-mon-sq[data-on]::after {
        content: ""; position: absolute; left: 2px; top: 0; width: 3px; height: 5px;
        border: solid #fff; border-width: 0 1.5px 1.5px 0; transform: rotate(45deg);
      }
    `;
    document.head.append(style);
    document.body.append(box);

    // Fallback chain for PokeAPI sprites/GIFs: if a Pokémon is missing in the chosen generation, try the next URL.
    box.addEventListener('error', event => {
      const img = event.target;
      if (!(img instanceof HTMLImageElement) || !img.dataset.next) return;
      let next = [];
      try { next = JSON.parse(img.dataset.next); } catch {}
      if (!next.length) {
        delete img.dataset.next;
        img.style.visibility = 'hidden';
        return;
      }
      img.dataset.next = JSON.stringify(next.slice(1));
      img.src = next[0];
    }, true);

    // Typing a nickname or using the sprite selector must not reach the game's hotkeys.
    for (const type of ['keydown', 'keyup', 'keypress']) {
      box.addEventListener(type, event => {
        if (event.target instanceof HTMLInputElement || event.target instanceof HTMLSelectElement) event.stopPropagation();
      });
    }

    function records() {
      return store.keys()
        .filter(key => key.startsWith(PREFIX))
        .map(key => store.get(key, null))
        .filter(record => record && record.name);
    }

    function renderChip() {
      const now = Date.now();
      const all = records().sort(byName);
      dots.replaceChildren(...all.map(record => {
        const state = viewState(record, now);
        const dot = document.createElement('i');
        dot.style.background = STATES[state]?.color ?? '#868e96';
        const warn = state !== 'closed' && state !== 'stale' && (lowBalls(record) || lowPotions(record) || supplyAlert(record, state, now));
        if (warn) dot.dataset.warn = '';
        dot.title = `${displayName(record.name)}: ${STATES[state]?.label ?? state}${warn ? ' (reabastecer em breve)' : ''}`;
        return dot;
      }));
      if (!body.hidden) renderList(all, now);
    }

    function byName(a, b) {
      return displayName(a.name).localeCompare(displayName(b.name), 'pt-BR', { sensitivity: 'base' });
    }

    // ---- Pieces of a row (HTML strings; values escaped) ----
    const esc = value => String(value).replace(/[&<>"']/g, ch => `&#${ch.charCodeAt(0)};`);
    const clock = ms => new Date(ms).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });

    function spriteTag(urls, genId, className = '') {
      if (!urls.length) return '';
      const smooth = SPRITE_GENS.find(g => g.id === genId)?.smooth ? ' data-smooth' : '';
      const cls = className ? ` class="${className}"` : '';
      const next = urls.length > 1 ? ` data-next="${esc(JSON.stringify(urls.slice(1)))}"` : '';
      return `<img src="${esc(urls[0])}"${cls}${next}${smooth} alt="" draggable="false" referrerpolicy="no-referrer">`;
    }

    function picHtml(main, genId) {
      const tint = main?.color ? `--tc:${esc(main.color)};` : '';
      const info = main ? (main.dex ? { dex: main.dex, shiny: main.shiny, form: main.form } : spriteInfo(main.front, main.name)) : null;
      const img = main ? spriteTag(spriteChain(info, main.front, genId), genId) : '';
      const star = main?.shiny ? '<span class="pafk-mon-pic-star" title="Shiny" aria-hidden="true">★</span>' : '';
      const tier = main?.tier ? `<span class="pafk-mon-pic-tier" title="Classe de IV: Tier ${main.tier}">T${main.tier}</span>` : '';
      const title = main ? `${main.name}${main.shiny ? ' ★' : ''} Nv. ${main.level}${main.tier ? ` · Tier ${main.tier}` : ''}` : '';
      return `<span class="pafk-mon-pic" style="${tint}" title="${esc(title)}">${img}${star}${tier}</span>`;
    }

    function foeHtml(foe, genId) {
      if (!foe) return '';
      let icon = '';
      if (foe.dex) {
        if (genId === 'game') {
          icon = `<i class="pafk-mon-foe-ic" style="background-image:url('${IMG.icon(foe.dex)}')" aria-hidden="true"></i>`;
        } else {
          icon = spriteTag(spriteChain({ dex: foe.dex, shiny: false, form: null }, null, genId), genId, 'pafk-mon-foe-img');
        }
      }
      return `<span class="pafk-mon-foe" title="Pokémon selvagem na tela">${icon}`
        + `<span class="pafk-mon-foe-n">${esc(foe.name)}</span>${foe.level ? `<small>Nv. ${foe.level}</small>` : ''}</span>`;
    }

    // What the account is doing, besides the state name.
    function doingHtml(record, state, compact, genId) {
      if (state === 'closed') return `<span class="pafk-mon-muted">Fechada ${clock(record.at)}</span>`;
      if (state === 'stale') return `<span class="pafk-mon-muted">Visto ${clock(record.at)}</span>`;
      if ((state === 'hunting' || state === 'fishing') && record.foe) return foeHtml(record.foe, genId);
      if (state === 'hunting' || state === 'fishing') return '<span class="pafk-mon-muted">Procurando…</span>';
      if (state === 'battle') return '<span>Luta em andamento</span>';
      if (state === 'out') return '<span class="pafk-mon-muted">Tela de entrada</span>';
      return compact ? '' : '<span class="pafk-mon-muted">Parado</span>';
    }

    function supplyTip(unit, total, info, active, recordAt, now) {
      const leftMs = supplyLeftMs(total, info, active, recordAt, now);
      if (info?.rate > 0) {
        const rateLine = `Consumo: ~${fmt(info.rate)} ${unit}/h`;
        if (leftMs === null) return rateLine;
        const endAt = now + leftMs;
        const when = leftMs >= 24 * 3600 * 1000
          ? new Date(endAt).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' })
          : clock(endAt);
        return `${rateLine}\nReabastecer em ~${supplyShort(leftMs)} (por volta de ${when})`;
      }
      if (info?.rate === 0) return `Sem consumo de ${unit} nos últimos minutos`;
      if (active && info) return `Medindo consumo de ${unit}/h…`;
      return '';
    }

    function moneyShort(n) {
      if (n === null || n === undefined) return '—';
      if (n >= 100000) return `₽${nfc.format(n)}`;
      return `₽${fmt(n)}`;
    }

    function countsHtml(record, full, state, now) {
      const active = state === 'hunting' || state === 'fishing';
      const ballList = (record.balls ?? []).filter(ball => ball.id !== AFK_BALL && (ball.n > 0 || ball.auto))
        .map(ball => `${ball.label}: ${fmt(ball.n)}${ball.auto ? ' (captura automática)' : ''}`).join('\n');
      const potionList = (record.potions ?? []).map(potion => `${potion.label}: ${fmt(potion.n)}`).join('\n');
      const supplyCell = (img, total, n, unit, baseTitle, low, info, extraClass = '', extraAttr = '') => {
        const leftMs = supplyLeftMs(total, info, active, record.at, now);
        const tone = supplyTone(leftMs);
        const tipParts = [baseTitle];
        const burnTip = supplyTip(unit, total, info, active, record.at, now);
        if (burnTip) tipParts.push(burnTip);
        if (low) tipParts.push(`⚠ Menos de ${unit === 'bolas' ? LOW_BALLS : LOW_POTIONS} ${unit}`);
        const etaBadge = leftMs !== null
          ? `<span class="pafk-mon-eta"${tone ? ` data-t="${tone}"` : ''}>${tone === 'crit' ? '⚠ ' : '~'}${supplyShort(leftMs)}</span>`
          : (full && active && info?.rate === 0 ? '<span class="pafk-mon-eta">sem uso</span>' : '');
        const inner = `<span class="pafk-mon-n pafk-mon-supply${extraClass ? ` ${extraClass}` : ''}" title="${esc(tipParts.join('\n'))}"${low ? ' data-low' : ''}${extraAttr}>`
          + `<span class="pafk-mon-nv"><img src="${img}" alt="" draggable="false"><span>${low ? '⚠' : ''}${n}</span></span>`
          + `${etaBadge}<span class="pafk-mon-sr"> ${unit}${leftMs !== null ? `, acaba em ${supplyShort(leftMs)}` : ''}</span></span>`;
        if (!full) return inner;
        return `<div class="pafk-mon-cell"${tone ? ` data-t="${tone}"` : ''}${low ? ' data-low' : ''}>${inner}</div>`;
      };
      const cell = (img, n, unit, title, low) => {
        const inner = `<span class="pafk-mon-n" title="${esc(title)}"${low ? ' data-low' : ''}>`
          + `<img src="${img}" alt="" draggable="false"><span>${low ? '⚠' : ''}${n}</span><span class="pafk-mon-sr"> ${unit}</span></span>`;
        return full ? `<div class="pafk-mon-cell"${low ? ' data-low' : ''}>${inner}</div>` : inner;
      };
      const balls = supplyCell(IMG.ball, record.ballsTotal, fmt(record.ballsTotal), 'bolas', ballList || 'Sem bolas', lowBalls(record), record.supply?.balls);
      const potions = record.potionsTotal === null
        ? cell(IMG.potion, '?', 'poções', 'O HUD desta conta não mostra as poções; abra a Bolsa uma vez.', false)
        : supplyCell(IMG.potion, record.potionsTotal, fmt(record.potionsTotal), 'poções', potionList || 'Sem poções', lowPotions(record), record.supply?.potions);
      const afk = record.afkBalls === null || record.afkBalls === undefined
        ? (full ? `<div class="pafk-mon-cell">${cell(IMG.afk, '—', 'AFK Balls', 'AFK Ball indisponível nesta leitura', false)}</div>` : '')
        : supplyCell(
          IMG.afk, record.afkBalls, fmt(record.afkBalls), 'AFK Balls',
          'AFK Ball (separada das outras bolas; costuma ser usada nos shinies)', false, record.supply?.afk,
          'pafk-mon-afk', record.afkBalls ? '' : ' data-zero',
        );
      if (!full) return `${balls}${potions}${afk}`;

      const moneyTips = [];
      if (record.money !== null && record.money !== undefined) moneyTips.push(`Dinheiro: ₽${fmt(record.money)}`);
      if (record.gems) moneyTips.push(`Gemas: ${fmt(record.gems)}`);
      if (record.analyzer?.netH) moneyTips.push(`Saldo da hunt (Analisador): ${record.analyzer.netH}`);
      const subMoney = record.analyzer?.netH
        ? `<span class="pafk-mon-money-sub"${/^-/.test(record.analyzer.netH) ? '' : ' data-pos'}>${esc(record.analyzer.netH)}</span>`
        : record.gems
          ? `<span class="pafk-mon-money-sub">💎 ${fmt(record.gems)}</span>`
          : '';
      const moneyCell = `<div class="pafk-mon-cell" title="${esc(moneyTips.join('\n') || 'Dinheiro')}">`
        + `<span class="pafk-mon-money pafk-mon-pixel">${esc(moneyShort(record.money))}</span>${subMoney}</div>`;
      return `${balls}${potions}${afk}${moneyCell}`;
    }

    const nfc = new Intl.NumberFormat('pt-BR', { notation: 'compact', maximumFractionDigits: 1 });
    function etaShort(xp) {
      if (!xp?.rate || xp.max === null || xp.cur === null) return '';
      const minutes = Math.ceil((xp.max - xp.cur) / xp.rate * 60);
      if (minutes <= 0 || minutes > 99 * 60) return '';
      return minutes < 60 ? `~${minutes}m` : `~${Math.floor(minutes / 60)}h${String(minutes % 60).padStart(2, '0')}`;
    }
    function eta(xp) {
      const shortVal = etaShort(xp);
      return shortVal ? `próximo nível em ${shortVal}` : '';
    }
    // One XP rate: "348 mil/h", "medindo…" or "—" (old record).
    function rateText(xp, live) {
      if (!xp) return '—';
      if (!live) return '—';
      return xp.rate === null ? 'medindo…' : `${nfc.format(xp.rate)}/h`;
    }
    function rateTitle(label, xp, live) {
      if (!xp) return `${label}: sem dados`;
      const parts = [`${label}: ${live && xp.rate !== null ? `${fmt(xp.rate)} XP/h nos últimos 10 min` : 'XP/h ainda sem medida'}`];
      if (xp.max !== null) {
        const pct = xp.max > 0 ? Math.min(100, Math.round(xp.cur / xp.max * 100)) : 0;
        parts.push(`${fmt(xp.cur)} / ${fmt(xp.max)} XP neste nível (${pct}%)`);
      }
      if (xp.locked) parts.push('Travado: aguarda o treinador subir de nível.');
      else if (xp.atCap) parts.push('Limite de nível atingido.');
      const next = live && !xp.locked && !xp.atCap ? eta(xp) : '';
      if (next) parts.push(next);
      return parts.join('\n');
    }

    function xpHtml(record, state, compact) {
      const live = state !== 'stale' && state !== 'closed' && state !== 'out';
      const trainer = record.xp?.trainer;
      const mon = record.xp?.mon;
      if (!trainer && !mon) return '';
      const icon = `<img src="${IMG.xp}" alt="" draggable="false">`;
      if (compact) {
        const title = [rateTitle('Treinador', trainer, live), rateTitle(record.main?.name ?? 'Pokémon', mon, live)].join('\n\n');
        return `<span class="pafk-mon-n pafk-mon-xpn" title="${esc(title)}">${icon}${esc(rateText(trainer, live))}<span class="pafk-mon-sr"> XP do treinador</span></span>`;
      }
      const boxCell = (kind, label, lv, xp) => {
        const pct = xp?.max > 0 && xp.cur !== null ? Math.max(0, Math.min(100, Math.round(xp.cur / xp.max * 100))) : 0;
        const locked = Boolean(xp?.locked);
        const rightSub = locked
          ? '<small data-lock>teto</small>'
          : xp?.atCap
            ? '<small>MAX</small>'
            : (live && etaShort(xp))
              ? `<small>${esc(etaShort(xp))}</small>`
              : (xp?.max > 0 ? `<small>${pct}%</small>` : '');
        const lvTag = lv ? `<em>Nv.${lv}</em>` : '';
        return `<div class="pafk-mon-xpbox" data-kind="${kind}"${locked ? ' data-locked' : ''} title="${esc(rateTitle(label, xp, live))}">`
          + `<div class="pafk-mon-xptop">`
          + `<span class="pafk-mon-xptop-l">${kind === 'trainer' ? icon : ''}<span>${esc(label)}</span>${lvTag}</span>`
          + `<span class="pafk-mon-xptop-r"><b class="pafk-mon-pixel">${esc(rateText(xp, live))}</b>${rightSub}</span>`
          + `</div>`
          + `<div class="pafk-mon-xpbar"><i style="width:${pct}%"></i></div>`
          + `</div>`;
      };
      return boxCell('trainer', record.trainerLv ? 'Tr.' : 'Treinador', record.trainerLv, trainer)
        + boxCell('mon', record.main?.name ?? 'Pokémon', null, mon);
    }

    function hpHtml(main) {
      if (!main) return '';
      const star = main.shiny ? '<span class="pafk-mon-shiny" aria-hidden="true">★</span>' : '';
      const name = `<span class="pafk-mon-monname">${esc(main.name)}${star}</span><span>Nv. ${main.level}</span>`;
      if (main.hp === null || !main.hpMax) return name;
      const ratio = Math.max(0, Math.min(1, main.hp / main.hpMax));
      const level = ratio <= 0.2 ? ' data-low' : ratio <= 0.5 ? ' data-mid' : '';
      return `${name}<span class="pafk-mon-hp" title="HP ${main.hp}/${main.hpMax} (${Math.round(ratio * 100)}%)"><i${level} style="width:${Math.round(ratio * 100)}%"></i></span>`
        + `<span>${main.hp}/${main.hpMax}</span>`;
    }

    // Daily checks line. Tones: ok (done or active), todo (still to do today), alert (act now),
    // info (scheduled), off (nothing to do) and unknown (not seen yet). Each always has a word.
    const leftText = ms => (ms >= 3600 * 1000 ? `${Math.ceil(ms / 3600 / 1000)} h` : `${Math.max(1, Math.ceil(ms / 60 / 1000))} min`);
    const seenText = ms => `visto ${ago(Date.now() - ms)} (${new Date(ms).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' })})`;

    function checkPill(tone, html, title, extra = '') {
      return `<span class="pafk-mon-chk" data-t="${tone}" title="${esc(title)}">${extra}${html}</span>`;
    }

    function leagueCheck(league, day) {
      const box = on => `<i class="pafk-mon-sq"${on ? ' data-on' : ''} aria-hidden="true"></i>`;
      if (!league) {
        return checkPill('unknown', 'Liga ?', 'Liga Indigo: ainda não vista nesta conta.\nAbra Mecânicas → Indigo Plateau uma vez.', box(false));
      }
      const when = seenText(league.seen);
      if (league.locked) return checkPill('off', 'Liga', `Liga Indigo bloqueada (faltam insígnias).\n${when}`, box(false));
      if (league.done && league.day === day) {
        return checkPill('ok', 'Liga', `Liga Indigo vencida hoje (${league.label}).\n${when}`, box(true));
      }
      const why = league.done ? 'Vencida em outro dia; o dia virou à meia-noite de Brasília.' : `Aberta (${league.label}).`;
      return checkPill('todo', 'Liga', `Liga Indigo: ainda não vencida hoje.\n${why}\n${when}`, box(false));
    }

    function raidCheck(checksOf, day, now) {
      const { raid, donor, raidWonAt } = checksOf;
      const parts = [];
      let tone = 'unknown';
      let label = 'Raid ?';
      const today = raid?.day === day ? raid : null;
      if (!raid) parts.push('Raid da guilda: ainda não vista nesta conta. Abra a Guilda uma vez.');
      else if (!today) parts.push('Horário de hoje ainda não visto. Abra a Guilda.', `Última leitura: ${seenText(raid.seen)}`);
      else {
        const boss = today.boss ? ` (${today.boss})` : '';
        const at = today.time ? Date.parse(`${day}T${today.time.padStart(5, '0')}:00-03:00`) : null;
        if (today.status === 'won') [tone, label] = ['ok', 'Raid ✓'];
        else if (today.status === 'lost') [tone, label] = ['off', 'Raid ✗'];
        else if (today.status === 'locked') [tone, label] = ['off', 'Raid trancada'];
        else if (today.status === 'live') [tone, label] = ['alert', 'Raid agora'];
        else if (today.status === 'lobby') [tone, label] = ['alert', `Toca ${today.time ?? 'aberta'}`];
        else if (today.status === 'set') {
          // The last half hour before the raid counts as "now".
          [tone, label] = [at && now >= at - 30 * 60 * 1000 ? 'alert' : 'info', `Raid ${today.time}`];
        } else [tone, label] = ['off', 'Raid sem horário'];
        const what = { won: 'derrotado hoje', lost: 'resistiu hoje', locked: 'trancada', live: 'em luta agora',
          lobby: 'a Toca está aberta', set: `hoje às ${today.time}`, none: 'sem horário ainda' }[today.status];
        parts.push(`Raid da guilda${boss}: ${what}.`);
        if (today.going !== null) parts.push(today.going ? 'Você marcou que vai.' : 'Você não marcou que vai.');
        parts.push(seenText(today.seen));
      }

      // Donation only matters while the raid is still ahead.
      let gift = '';
      const ahead = !today || ['set', 'lobby', 'none', 'live'].includes(today.status);
      if (ahead && donor) {
        const valid = donor.seen > (raidWonAt ?? 0);
        if (donor.freeDay === day) gift = checkPill('ok', 'grátis', 'Hoje a raid é grátis: todo membro entra na Toca.');
        else if (!donor.need) {
          gift = donor.in && valid ? checkPill('ok', 'doou', 'Você está na lista de contribuidores (a guilda não exige).') : '';
        } else if (!valid) gift = checkPill('unknown', 'doação ?', `Uma raid foi vencida depois da última leitura e a lista recomeçou.\nAbra a aba Raid da guilda.\n${seenText(donor.seen)}`);
        else if (donor.in) gift = checkPill('ok', 'doou', `Na lista de contribuidores: pode entrar na Toca.\n${seenText(donor.seen)}`);
        else gift = checkPill('alert', 'doar', `Só quem contribuiu entra na Toca: ponha pelo menos 1 Baú na caixa.\n${seenText(donor.seen)}`);
      } else if (ahead && raid) {
        gift = checkPill('unknown', 'doação ?', 'Abra a aba Raid da guilda para ver se você está entre os contribuidores.');
      }
      return checkPill(tone, esc(label), parts.join('\n')) + gift;
    }

    function voteCheck(vote, now) {
      if (!vote) return '';
      const pct = vote.pct ? `+${vote.pct}%` : 'XP';
      const when = seenText(vote.seen);
      if (vote.on && (!vote.until || vote.until > now)) {
        const left = vote.until ? leftText(vote.until - now) : '';
        return checkPill('ok', `${pct}${left ? ` ${left}` : ''}`, `Bônus do voto ativo${left ? `: faltam até ${left}` : ''}.\n${vote.label}\n${when}`);
      }
      if (vote.ready || (vote.nextAt && vote.nextAt <= now) || (vote.on && vote.until <= now)) {
        return checkPill('todo', `Votar ${pct}`, `Voto no TopIdle disponível (menu do treinador).\n${when}`);
      }
      const left = vote.nextAt ? ` ${leftText(vote.nextAt - now)}` : '';
      return checkPill('off', `Voto${left}`, `${vote.label}\n${when}`);
    }

    function extraChecksHtml(record) {
      const pills = [];
      if (record.party?.fainted > 0) {
        pills.push(checkPill('alert', `⚠ ${record.party.fainted}/${record.party.total} desm.`,
          `${record.party.fainted} de ${record.party.total} Pokémon reservas estão desmaiados.`));
      }
      const an = record.analyzer;
      if (an) {
        if (an.shinySeen !== null || an.shinyCaught !== null) {
          const lbl = `★ ${an.shinyCaught ?? 0}/${an.shinySeen ?? 0}`;
          const tip = `Analisador de caça${an.place ? ` (${an.place})` : ''}\nShinies: ${an.shinyCaught ?? 0} capturados de ${an.shinySeen ?? 0} vistos`;
          pills.push(checkPill('shiny', esc(lbl), tip));
        }
        if (an.killsRate) {
          pills.push(checkPill('info', esc(an.killsRate), `Ritmo de abates${an.place ? ` em ${an.place}` : ''}: ${an.killsRate}`));
        }
      }
      if (record.vip) {
        pills.push(checkPill(record.vip.on ? 'info' : 'off', record.vip.on ? 'VIP' : 'FREE', record.vip.title || (record.vip.on ? 'VIP ativo' : 'Conta gratuita')));
      }
      if (!pills.length) return '';
      return pills.map((pill, i) => (i === 0 ? pill.replace('class="pafk-mon-chk"', 'class="pafk-mon-chk pafk-mon-chk-r"') : pill)).join('');
    }

    function checksHtml(record, now, compact) {
      const checksOf = record.checks;
      const day = gameDay(now);
      const daily = checksOf ? (leagueCheck(checksOf.league, day) + raidCheck(checksOf, day, now) + voteCheck(checksOf.vote, now)) : '';
      return compact ? daily : daily + extraChecksHtml(record);
    }

    function invasionTagHtml(now) {
      const inv = currentInvasion(now);
      if (inv.status === 'over') return '';
      const day = gameDay(now);
      const invDay = gameDay(inv.at);
      const sameDay = invDay === day;
      if (!sameDay && !inv.extra) return '';

      const time = brtClock(inv.at);
      const kind = inv.extra ? 'Invasão Lendária extra' : 'Invasão Lendária';
      const titleName = inv.boss || inv.name;
      const named = titleName ? ` (${titleName})` : '';

      if (inv.status === 'live') {
        const left = leftText(Math.max(0, inv.endAt - now));
        const label = inv.boss ? `★ ${inv.boss} agora` : (inv.extra ? '★ Invasão extra agora' : '★ Invasão agora');
        const tip = `${kind}${named}: acontecendo agora!${left ? ` Termina em ${left}.` : ''}\nAbra BOSSES → RAIDS para entrar ou assistir.`;
        return `<span class="pafk-mon-sum-tag" data-t="crit" title="${esc(tip)}">${esc(label)}</span>`;
      }

      const until = inv.at - now;
      const left = leftText(until);
      const soon = until <= 30 * 60 * 1000;
      const tone = soon ? 'crit' : 'info';
      const label = sameDay
        ? `${soon ? '★ ' : ''}${inv.extra ? 'Invasão extra' : 'Invasão'} ${time}`
        : `Invasão extra ${brtDayShort(inv.at)} ${time}`;
      const when = sameDay ? `hoje às ${time}` : `${brtDayShort(inv.at)} às ${time}`;
      const tip = `${kind}${named}: ${when} (Brasília)${left ? ` · falta ${left}` : ''}.\nAlerta sonoro 5 min antes (se o som estiver ligado).`;
      return `<span class="pafk-mon-sum-tag" data-t="${tone}" title="${esc(tip)}">${esc(label)}</span>`;
    }

    function summaryHtml(all, now) {
      const invasion = invasionTagHtml(now);
      if (!all.length) return invasion || '<span>Sem contas abertas</span>';
      const day = gameDay(now);
      let active = 0;
      let idle = 0;
      let totalXp = 0;
      let warnSupply = 0;
      let todoDaily = 0;
      for (const record of all) {
        const state = viewState(record, now);
        if (state === 'hunting' || state === 'fishing') active += 1;
        else if (state === 'idle') idle += 1;
        if (state !== 'stale' && state !== 'closed' && state !== 'out') {
          if (record.xp?.trainer?.rate > 0) totalXp += record.xp.trainer.rate;
          if (lowBalls(record) || lowPotions(record) || supplyAlert(record, state, now) || record.party?.fainted > 0) warnSupply += 1;
        }
        const lg = record.checks?.league;
        if (lg && !lg.locked && !(lg.done && lg.day === day)) todoDaily += 1;
      }
      const parts = [];
      if (totalXp > 0) parts.push(`<span class="pafk-mon-sum-tag" title="Soma do XP/h de treinador das contas ativas">Σ <b>${esc(nfc.format(totalXp))}/h</b></span>`);
      else parts.push(`<span class="pafk-mon-sum-tag">${active}/${all.length} ativas</span>`);
      if (warnSupply > 0) parts.push(`<span class="pafk-mon-sum-tag" data-t="crit" title="Contas com suprimento baixo/crítico ou reservas desmaiados">⚠ ${warnSupply}</span>`);
      if (idle > 0) parts.push(`<span class="pafk-mon-sum-tag" data-t="warn" title="Contas paradas">${idle} parada${idle > 1 ? 's' : ''}</span>`);
      if (todoDaily > 0) parts.push(`<span class="pafk-mon-sum-tag" data-t="warn" title="Contas que ainda não venceram a Liga hoje">Liga: ${todoDaily}</span>`);
      if (invasion) parts.push(invasion);
      return parts.join('');
    }

    function setHtml(element, html) {
      if (element && element.dataset.html !== html) {
        element.dataset.html = html;
        element.innerHTML = html;
      }
    }

    // ---- Rows ----
    // Rows are kept per account and updated in place, so the buttons keep working while the
    // numbers change every second.
    const rows = new Map();
    let shownMode = null;
    let editing = null;
    const mode = () => (store.get(COMPACT_KEY, SHORT_SCREEN.matches) ? 'compact' : 'full');

    function makeRow(name, compact) {
      const item = document.createElement('li');
      if (compact) {
        item.className = 'pafk-mon-row';
        item.innerHTML = `
          <span data-f="pic"></span>
          <div style="min-width: 0">
            <div class="pafk-mon-name"><b data-f="name"></b><small data-f="sub"></small><span class="pafk-mon-age" data-f="age"></span></div>
            <div class="pafk-mon-line" data-f="line"></div>
          </div>
          <div class="pafk-mon-counts" data-f="counts"></div>
          <div class="pafk-mon-checks" data-f="checks"></div>`;
        return item;
      }
      item.className = 'pafk-mon-card';
      item.innerHTML = `
        <div class="pafk-mon-top">
          <span data-f="pic"></span>
          <div class="pafk-mon-topinfo">
            <div class="pafk-mon-headrow">
              <div class="pafk-mon-name"><b data-f="name"></b><small data-f="sub"></small><span class="pafk-mon-canal" data-f="canal" hidden></span></div>
              <div class="pafk-mon-meta">
                <span class="pafk-mon-age" data-f="age"></span>
                <button type="button" data-mon-rename title="Dar um apelido" aria-label="Dar um apelido a ${esc(name)}">✎</button>
                <button type="button" data-mon-forget title="Tirar da lista (volta quando a aba da conta atualizar)" aria-label="Tirar ${esc(name)} da lista">✕</button>
              </div>
            </div>
            <div class="pafk-mon-actrow">
              <div class="pafk-mon-status" data-f="status"></div>
              <div class="pafk-mon-doing" data-f="doing"></div>
            </div>
            <div class="pafk-mon-mon" data-f="mon"></div>
          </div>
        </div>
        <div class="pafk-mon-xp" data-f="xp"></div>
        <div class="pafk-mon-counts" data-f="counts"></div>
        <div class="pafk-mon-checks" data-f="checks"></div>`;
      $('[data-mon-rename]', item).addEventListener('click', () => startRename(item, name));
      $('[data-mon-forget]', item).addEventListener('click', () => {
        store.del(PREFIX + name);
        if (name === myName) lastSaved = '';
        rows.delete(name);
        item.remove();
        renderChip();
      });
      return item;
    }

    function renderList(all, now) {
      const current = mode();
      const genId = spriteGen();
      if (genSelect.value !== genId) genSelect.value = genId;
      if (current !== shownMode) {
        shownMode = current;
        box.dataset.mode = current;
        rows.clear();
        list.replaceChildren();
        for (const button of $$('[data-mon-mode]', box)) {
          button.setAttribute('aria-pressed', String(button.dataset.monMode === current));
        }
      }
      const compact = current === 'compact';
      empty.hidden = all.length > 0;
      countEl.textContent = all.length ? `(${all.length})` : '';
      setHtml(summaryEl, summaryHtml(all, now));
      const allNicks = nicks();
      const seen = new Set();
      all.forEach((record, index) => {
        seen.add(record.name);
        let item = rows.get(record.name);
        if (!item) {
          item = makeRow(record.name, compact);
          rows.set(record.name, item);
        }
        if (list.children[index] !== item) list.insertBefore(item, list.children[index] ?? null);
        const state = viewState(record, now);
        const info = STATES[state] ?? STATES.stale;
        item.dataset.state = state;
        item.style.setProperty('--c', info.color);
        item.toggleAttribute('data-me', record.name === myName);

        const nick = allNicks[record.name];
        if (editing !== record.name) {
          $('[data-f="name"]', item).textContent = nick || record.name;
          $('[data-f="sub"]', item).textContent = [nick ? record.name : '', record.name === myName ? 'esta aba' : '']
            .filter(Boolean).join(' · ');
        }
        const canalEl = $('[data-f="canal"]', item);
        if (canalEl) {
          canalEl.hidden = !record.canal;
          if (record.canal) {
            canalEl.textContent = record.canal;
            canalEl.title = `Canal ${record.canal}`;
          }
        }
        setHtml($('[data-f="pic"]', item), picHtml(record.main, genId));
        const age = $('[data-f="age"]', item);
        age.textContent = ago(now - record.at);
        age.title = `Última leitura: ${new Date(record.at).toLocaleString('pt-BR')}`;
        const since = state !== 'closed' && state !== 'stale' && record.since ? ago(now - record.since) : '';
        setHtml($('[data-f="counts"]', item), countsHtml(record, !compact, state, now) + (compact ? xpHtml(record, state, true) : ''));
        setHtml($('[data-f="checks"]', item), checksHtml(record, now, compact));

        if (compact) {
          const doing = doingHtml(record, state, true, genId);
          setHtml($('[data-f="line"]', item), `<i class="pafk-mon-dot"></i><b>${esc(info.label)}</b>`
            + (doing ? ` · ${doing}` : since ? ` · ${esc(since)}` : ''));
          return;
        }
        setHtml($('[data-f="status"]', item), `<span class="pafk-mon-pill"><i></i>${esc(info.label)}</span>`
          + (since ? `<small>${esc(since)}</small>` : ''));
        setHtml($('[data-f="mon"]', item), hpHtml(record.main));
        setHtml($('[data-f="xp"]', item), xpHtml(record, state, false));
        setHtml($('[data-f="doing"]', item), doingHtml(record, state, false, genId));
      });
      for (const [name, item] of rows) {
        if (!seen.has(name)) {
          rows.delete(name);
          item.remove();
        }
      }
      if (!('dragging' in box.dataset)) placeBox();
    }

    for (const button of $$('[data-mon-mode]', box)) {
      button.addEventListener('click', () => {
        store.set(COMPACT_KEY, button.dataset.monMode === 'compact');
        renderChip();
      });
    }
    genSelect.addEventListener('change', () => {
      if (!SPRITE_GEN_IDS.has(genSelect.value)) return;
      store.set(SPRITE_GEN_KEY, genSelect.value);
      renderChip();
    });

    const soundButton = $('[data-mon-sound]', box);
    function showSound() {
      const on = soundOn();
      soundButton.textContent = on ? '🔔 Som 5 min antes das raids: ligado' : '🔕 Som 5 min antes das raids: desligado';
      soundButton.title = 'Toca um aviso sonoro 5 min antes da Raid da Guilda e da Invasão Lendária (semanal e extra)';
      soundButton.setAttribute('aria-pressed', String(on));
    }
    soundButton.addEventListener('click', () => {
      store.set(SOUND_KEY, !soundOn());
      showSound();
    });
    $('[data-mon-sound-test]', box).addEventListener('click', () => {
      unlockAudio();
      // resume() may take a moment right after the click.
      if (!playAlarm()) setTimeout(playAlarm, 150);
    });
    showSound();

    function startRename(item, name) {
      editing = name;
      const target = $('.pafk-mon-name', item);
      const input = document.createElement('input');
      input.value = nicks()[name] ?? '';
      input.placeholder = name;
      input.maxLength = 24;
      input.setAttribute('aria-label', `Apelido de ${name} (vazio volta ao nome da conta)`);
      for (const child of target.children) child.hidden = true;
      target.append(input);
      input.focus();
      input.select();
      let done = false;
      const finish = keep => {
        if (done) return;
        done = true;
        input.remove();
        for (const child of target.children) child.hidden = false;
        if (keep) saveNick(name, input.value);
        editing = null;
        tick();
      };
      input.addEventListener('keydown', event => {
        if (event.key === 'Enter') finish(true);
        if (event.key === 'Escape') finish(false);
      });
      input.addEventListener('blur', () => finish(true));
    }

    // Changes from other tabs: listen to each account key as it appears.
    const listening = new Set();
    function listen() {
      if (typeof GM_addValueChangeListener !== 'function') return;
      for (const key of [NICKS_KEY, COMPACT_KEY, SPRITE_GEN_KEY, ...store.keys().filter(key => key.startsWith(PREFIX))]) {
        if (listening.has(key)) continue;
        listening.add(key);
        GM_addValueChangeListener(key, (_key, _old, _value, remote) => {
          if (!remote) return;
          if (key === NICKS_KEY && me) {
            wantedTitle = titleFor(me);
            wantedIcon = iconFor(me.state, displayName(me.name));
            applyTab();
          }
          renderChip();
        });
      }
    }
    listen();
    setInterval(listen, 5000);
    // While the panel is open, refresh the ages every second.
    setInterval(() => {
      if (!body.hidden) renderChip();
    }, 1000);

    // ---- Opening, position and dragging ----
    const EDGE_MARGIN = 6;
    function setOpen(open) {
      body.hidden = !open;
      $('.pafk-mon-chip', box).setAttribute('aria-expanded', String(open));
      try {
        localStorage.setItem(OPEN_STORAGE, open ? '1' : '0');
      } catch {
        // Remembered for this page only.
      }
      if (open) renderChip();
      if (!('dragging' in box.dataset)) placeBox();
    }

    let saved = null;
    try {
      saved = JSON.parse(localStorage.getItem(POSITION_STORAGE) ?? 'null');
    } catch {
      saved = null;
    }
    function clampPosition({ right, top }) {
      const vw = document.documentElement.clientWidth || innerWidth;
      const vh = document.documentElement.clientHeight || innerHeight;
      const chip = $('.pafk-mon-chip', box);
      const chipW = chip?.offsetWidth || 96;
      const chipH = chip?.offsetHeight || 34;
      // Cap the panel's scrollable body so the whole container always fits inside the viewport height.
      if (!body.hidden) {
        body.style.maxHeight = `${Math.max(160, vh - chipH - EDGE_MARGIN * 2 - 8)}px`;
      }
      const boxW = Math.max(chipW, body.hidden ? 0 : body.offsetWidth, box.offsetWidth || 0);
      const boxH = Math.max(chipH, box.offsetHeight || 0);
      const maxRight = Math.max(EDGE_MARGIN, vw - boxW - EDGE_MARGIN);
      const maxTop = Math.max(EDGE_MARGIN, vh - boxH - EDGE_MARGIN);
      return {
        right: Math.round(Math.min(Math.max(EDGE_MARGIN, right), maxRight)),
        top: Math.round(Math.min(Math.max(EDGE_MARGIN, top), maxTop)),
      };
    }
    // Until dragged, it sits left of the game's AUTO button, over the map (the column under AUTO
    // holds the quick actions and the XP boost). Always clamped so it never leaves the viewport.
    function placeBox() {
      if ('dragging' in box.dataset) return;
      let position = saved ? clampPosition(saved) : null;
      if (!position) {
        const auto = $('.hud.world-hud .hud-auto-toggle')?.getBoundingClientRect();
        const raw = auto && auto.width > 0
          ? { top: Math.round(auto.top), right: Math.round((document.documentElement.clientWidth || innerWidth) - auto.left + 8) }
          : { top: 72, right: 170 };
        position = clampPosition(raw);
      }
      box.style.top = `${position.top}px`;
      box.style.right = `${position.right}px`;
    }
    placeBox();
    setInterval(placeBox, 1000);
    addEventListener('resize', placeBox);

    let dragged = false;
    for (const handle of $$('.pafk-mon-chip, .pafk-mon-body > header', box)) {
      handle.addEventListener('pointerdown', event => {
        // Interactive controls inside the header (mode, close, select, input) are not drag handles.
        const interactive = event.target.closest('button, select, input, option, label');
        if (event.button !== 0 || (interactive && interactive !== handle)) return;
        const start = { x: event.clientX, y: event.clientY };
        const origin = { right: parseFloat(box.style.right) || EDGE_MARGIN, top: parseFloat(box.style.top) || EDGE_MARGIN };
        let moving = false;
        dragged = false;
        handle.setPointerCapture(event.pointerId);
        const move = moveEvent => {
          const dx = moveEvent.clientX - start.x;
          const dy = moveEvent.clientY - start.y;
          if (!moving && Math.hypot(dx, dy) < 5) return;
          moving = true;
          box.dataset.dragging = '';
          saved = clampPosition({ right: origin.right - dx, top: origin.top + dy });
          box.style.top = `${saved.top}px`;
          box.style.right = `${saved.right}px`;
        };
        const end = () => {
          handle.removeEventListener('pointermove', move);
          handle.removeEventListener('pointerup', end);
          handle.removeEventListener('pointercancel', end);
          delete box.dataset.dragging;
          if (!moving) return;
          dragged = true;
          try {
            localStorage.setItem(POSITION_STORAGE, JSON.stringify(saved));
          } catch {
            // The position lasts only for this page.
          }
        };
        handle.addEventListener('pointermove', move);
        handle.addEventListener('pointerup', end);
        handle.addEventListener('pointercancel', end);
      });
    }
    function saveNick(accountName, raw) {
      const all = nicks();
      const cleaned = String(raw ?? '').trim().slice(0, 24);
      if (cleaned) all[accountName] = cleaned;
      else delete all[accountName];
      store.set(NICKS_KEY, all);
      return Boolean(cleaned);
    }

    function resetMonitorPosition() {
      saved = null;
      try {
        localStorage.removeItem(POSITION_STORAGE);
      } catch {
        // Nothing to forget.
      }
      if (!('dragging' in box.dataset)) placeBox();
    }

    $('.pafk-mon-body > header', box).addEventListener('dblclick', resetMonitorPosition);
    for (const toggle of $$('[data-mon-toggle]', box)) {
      toggle.addEventListener('click', () => {
        if (dragged) {
          dragged = false;
          return;
        }
        setOpen(body.hidden);
      });
    }
    try {
      if (localStorage.getItem(OPEN_STORAGE) === '1') setOpen(true);
    } catch {
      // Starts closed.
    }

    // Hooks for the unified settings dialog (src/settings-dialog.js).
    registerSettingsHook('monitor', {
      getState: () => ({
        name: myName || '',
        nick: myName ? (nicks()[myName] ?? '') : '',
        panelOpen: !body.hidden,
      }),
      setNick: value => {
        if (!myName) return false;
        const savedNick = saveNick(myName, value);
        tick();
        return savedNick;
      },
      togglePanel: () => {
        setOpen(body.hidden);
        return !body.hidden;
      },
      resetPosition: resetMonitorPosition,
    });

    tick();
  })();

  if (ON_GAME && moduleEnabled('obs')) (() => {
    // ==== src/obs.js ====
    // ---- Widget do OBS ----
    // Sends this tab's account to the OBS widget (obs-widget/widget.html), shown on stream by an OBS
    // browser source. Only reads the page: the HUD and the game's own hunt analyzer ("ANÁLISE DA
    // CAÇA", which must stay open for kills, shinies and session time). Adds nothing to the page.
    // How the data travels: see "Sending" below.
    //
    // Totals per hunt (time, kills, captures, shinies seen and caught, AFK Balls) add up across
    // analyzer sessions: each reading adds what changed since the last one, and a session that
    // restarted (its clock or kills went down) counts from zero. Kept in the manager's storage
    // (obs:hunts:<account>), so they survive reloads and new sessions.
    //
    // Balls on the hunt's shiny from before the module counted (pedido do usuário, 2026-12-03): read
    // from the game's "Gerenciar captura" window, tab "Bolas lançadas em shinies", whenever it is open
    // (see readCapman), and kept per species in obs:capman:<account>.
    const OBS_PORT_KEY = 'obs:port';
    const OBS_DEFAULT_PORT = 8790;
    const SEND_EVERY = 2000;
    const HEARTBEAT_MS = 10000;
    const SHINY_WAIT = 18 * 1000;     // a shiny seen and not caught in this time escaped
    const MAX_EVENTS = 12;
    const GAP_LIMIT = 30 * 1000;      // longest wall-clock step counted while the analyzer is closed

    const hasStore = typeof GM_getValue === 'function' && typeof GM_setValue === 'function';
    const memory = new Map();
    const store = {
      get: (key, fallback) => (hasStore ? GM_getValue(key, fallback) : memory.has(key) ? memory.get(key) : fallback),
      set: (key, value) => (hasStore ? GM_setValue(key, value) : memory.set(key, value)),
    };
    const port = () => Number(store.get(OBS_PORT_KEY, OBS_DEFAULT_PORT)) || OBS_DEFAULT_PORT;

    const $ = (selector, root = document) => root.querySelector(selector);
    const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];
    const text = element => element?.textContent.replace(/\s+/g, ' ').trim() ?? '';

    const parseNum = pafkParseCompactNum;

    // "44:46:17", "67:53:22", "12:04" or "1d 03:12:11" → ms.
    function parseClock(value) {
      const raw = String(value ?? '');
      const days = Number(raw.match(/(\d+)\s*d/i)?.[1] ?? 0);
      const parts = (raw.replace(/\d+\s*d/i, '').match(/\d+(?::\d+)+/)?.[0] ?? '').split(':').map(Number);
      if (!parts.length || parts.some(Number.isNaN)) return null;
      while (parts.length < 3) parts.unshift(0);
      const [h, m, s] = parts.slice(-3);
      return (((days * 24 + h) * 60 + m) * 60 + s) * 1000;
    }

    const nameKey = pafkNameKey;
    let dexByName = null;
    function dexOf(name) {
      if (!dexByName) {
        dexByName = new Map();
        DEX.forEach((entry, dex) => {
          if (entry) dexByName.set(nameKey(entry.split(':')[0]), dex);
        });
      }
      const direct = dexByName.get(nameKey(name));
      if (direct) return direct;
      // Hunt names like "Scyther" or "Larvitar (caverna)": try each word.
      for (const word of String(name ?? '').split(/[\s()·,/-]+/)) {
        const dex = dexByName.get(nameKey(word));
        if (dex) return dex;
      }
      return null;
    }
    const speciesName = pafkSpeciesName;
    const spriteInfo = pafkSpriteInfo;

    function isOn(button) {
      if (!button || button.hidden) return false;
      return button.classList.contains('on') || button.getAttribute('aria-pressed') === 'true'
        || /^parar/i.test(button.getAttribute('aria-label') ?? '');
    }

    function readHud() {
      const hud = $('.hud.world-hud');
      const name = pafkReadAccountName(hud);
      if (!hud || !name) return null;
      const active = $('button.hud-active-button');
      const label = active?.getAttribute('aria-label')?.match(/Resumo de (.+), nível (\d+)/i);
      const front = $('.hud-mon-portrait img.front', active ?? document)?.getAttribute('src') ?? null;
      const sprite = spriteInfo(front);
      const hp = text($('.hud-hp-numbers')).match(/(\d+)\s*\/\s*(\d+)/);
      const afk = $('.capture-ball[data-capture-ball="afk-ball"] span');
      let state = 'idle';
      if ($('.in-arena') || $('.ah-result[data-result]')) state = 'battle';
      else if (isOn($('.hud-act.hunt[data-act="hunt"]')) || hud.classList.contains('hunting')) state = 'hunting';
      const foeBox = $('.gba-healthbox.opponent');
      const foe = foeBox ? ($('.name', foeBox)?.getAttribute('title') || text($('.name', foeBox))) : '';
      return {
        name,
        state,
        afk: afk ? parseNum(text(afk)) : null,
        foeDex: foe ? dexOf(foe) : null,
        hunter: label ? {
          name: label[1].charAt(0) + label[1].slice(1).toLowerCase(),
          level: Number(label[2]),
          dex: sprite?.dex ?? dexOf(label[1]),
          shiny: sprite?.shiny ?? false,
          form: sprite?.form ?? null,
          front,
          hp: hp ? Number(hp[1]) : null,
          hpMax: hp ? Number(hp[2]) : null,
          color: $('.hud-mon-portrait', active ?? document)?.style.getPropertyValue('--tc').trim() || null,
        } : null,
      };
    }

    // The game's hunt analyzer, only while its pane is open.
    function readAnalyzer() {
      const pane = $('.ha-pane');
      if (!pane || pane.hidden) return null;
      const where = $('.ha-where', pane);
      const place = where?.getAttribute('title') || text(where);
      const ms = parseClock(text($('[data-ha-clock]', pane)));
      if (!place || ms === null) return null;
      const titled = prefix => parseNum($(`[title^="${prefix}"]`, pane)?.getAttribute('title')?.slice(prefix.length));
      const kills = parseNum($('.ha-kills', pane)?.getAttribute('title')) ?? titled('Abates: ');
      const caps = parseNum($('.ha-catches', pane)?.getAttribute('title')) ?? titled('Capturas: ');
      // "Shiny: 69 vistos · 54 capturados" ("—" when not measured). Missing when the block is folded.
      const shinyTitle = $('.ha-shiny', pane)?.getAttribute('title') ?? '';
      const seen = shinyTitle ? parseNum(shinyTitle.match(/Shiny:\s*([^·]+)vistos/i)?.[1]) : null;
      const caught = shinyTitle ? parseNum(shinyTitle.match(/·\s*([^·]+)capturados/i)?.[1]) : null;
      // Shinies caught this session by species: "3 × Larvitar ★ · ₽…" in "Capturas da sessão".
      const shinyCaps = {};
      for (const row of $$('[data-ha-cap$="s"]', pane)) {
        const dex = Number(row.dataset.haCap.replace(/s$/, ''));
        const n = parseNum(row.getAttribute('title')?.split('×')[0]);
        if (dex && n) shinyCaps[dex] = n;
      }
      const rate = who => text($(`[data-ha-xp="${who}"] .ha-xp-rate b`, pane)) || null;
      return {
        place,
        ms,
        kills,
        caps,
        seen,
        caught,
        shinyBlock: Boolean(shinyTitle),
        shinyCaps,
        net: text($('.ha-profit-main strong', pane)) || null,
        netH: text($('.ha-profit-rate b', pane)) || null,
        xpMonH: rate('mon'),
        xpTrainerH: rate('trainer'),
      };
    }

    const blankHunt = now => ({ ms: 0, kills: 0, caps: 0, seen: 0, caught: 0, afk: 0, since: now, lastShinyAt: null, shinyCaps: {} });
    const ZERO = { ms: 0, kills: 0, caps: 0, seen: 0, caught: 0, shinyCaps: {} };
    const plus = (a, b) => Math.max(0, (a ?? 0) - (b ?? 0));

    let account = null;
    let hunts = {};
    let prev = {};
    let events = [];
    let capman = {};

    function load(name) {
      account = name;
      hunts = store.get(`obs:hunts:${name}`, {}) || {};
      prev = store.get(`obs:prev:${name}`, {}) || {};
      events = store.get(`obs:events:${name}`, []) || [];
      capman = store.get(`obs:capman:${name}`, {}) || {};
    }
    function persist() {
      store.set(`obs:hunts:${account}`, hunts);
      store.set(`obs:prev:${account}`, prev);
      store.set(`obs:events:${account}`, events);
      store.set(`obs:capman:${account}`, capman);
    }

    // ---- Gerenciar captura: balls thrown at each species' shiny, counted by the game's server ----
    // Read from the window (main-*.js, functions a4e/VAe, read on 2026-12-03) only while it is open on
    // the tab "Bolas lançadas em shinies" (.cmg.is-shiny):
    // - the list: one row per species, button.cmg-tr.shiny[data-cmg-dex], the exact total in the title
    //   of .cmg-total and "Capturado" (.cmg-pill.ok) if a shiny of it was ever caught. 25 per page;
    //   only the rows on screen are read.
    // - a species' detail (needs a calculator from Celadon): "Falhas desde a última captura shiny",
    //   the balls since the last shiny caught (the list's total counts every capture since 28/10/2026).
    // Balls thrown later are added from the HUD's AFK Ball count while hunting that species (extra),
    // until the window is read again. A capture of that shiny starts the count over.
    function readCapman() {
      const root = $('.cmg.is-shiny');
      if (!root) return null;
      const found = {};
      for (const row of $$('button.cmg-tr.shiny[data-cmg-dex]', root)) {
        const dex = Number(row.dataset.cmgDex);
        const thrown = parseNum($('.cmg-total', row)?.getAttribute('title'));
        if (dex > 0 && thrown !== null) found[dex] = { thrown, caught: Boolean($('.cmg-pill.ok', row)), run: null };
      }
      const hero = $('.cmg-calc-hero.shiny', root);
      const dex = hero ? Number(text($('.cmg-calc-number', hero)).replace('#', '')) : 0;
      if (dex > 0) {
        const metric = label => {
          const box = $$('.cmg-calc-metric', root).find(el => text($('.cmg-metric-label', el)) === label);
          return box ? parseNum(text($('strong', box))) : null; // "Indisponível" → null
        };
        const thrown = metric('Bolas lançadas');
        const caught = metric('Capturados');
        if (thrown !== null) found[dex] = { thrown, caught: caught === null ? null : caught > 0, run: metric('Falhas desde a última captura shiny') };
      }
      return Object.keys(found).length ? found : null;
    }

    function mergeCapman(found, now) {
      let changed = false;
      for (const [dex, read] of Object.entries(found)) {
        const old = capman[dex];
        const caught = read.caught ?? old?.caught ?? false;
        // The list has no streak: keep the one read in the detail, moved by the balls thrown since.
        let run = read.run;
        if (run === null && old?.run !== null && old?.run !== undefined && old.caught === caught && read.thrown >= old.thrown) {
          run = old.run + (read.thrown - old.thrown);
        }
        const next = { thrown: read.thrown, caught, run: run ?? null, extra: 0, at: now };
        if (!old || old.thrown !== next.thrown || old.caught !== next.caught || old.run !== next.run || old.extra) {
          capman[dex] = next;
          changed = true;
        } else {
          old.at = now;
        }
      }
      return changed;
    }

    // What the widget shows for the hunt's shiny: balls since the last one caught (all of them if
    // never caught), or the total when the streak is unknown.
    function targetBalls(dex) {
      const entry = dex ? capman[dex] : null;
      if (!entry) return null;
      const streak = entry.caught ? entry.run : entry.thrown;
      const known = streak !== null && streak !== undefined;
      return {
        balls: (known ? streak : entry.thrown) + (entry.extra ?? 0),
        streak: known, caught: Boolean(entry.caught), estimated: (entry.extra ?? 0) > 0, at: entry.at,
      };
    }

    function addEvent(event) {
      events.push(event);
      if (events.length > MAX_EVENTS) events = events.slice(-MAX_EVENTS);
    }

    function update(hud, an, now) {
      let changed = false;
      const place = an?.place ?? prev.place ?? null;
      if (place && place !== prev.place) {
        prev.place = place;
        changed = true;
      }
      const hunt = place ? (hunts[place] ??= blankHunt(now)) : null;
      hunt && (hunt.shinyCaps ??= {});

      // AFK Balls: the HUD count going down (buying more only goes up).
      if (hud.afk !== null) {
        if (hunt && prev.afkHud !== undefined && prev.afkHud !== null && hud.afk < prev.afkHud) {
          hunt.afk += prev.afkHud - hud.afk;
          const target = capman[dexOf(place)];
          if (target) target.extra = (target.extra ?? 0) + prev.afkHud - hud.afk;
          changed = true;
        }
        prev.afkHud = hud.afk;
      }

      if (an && hunt) {
        const last = prev.session;
        const restarted = !last || an.ms + 5000 < last.ms || (an.kills ?? 0) < (last.kills ?? 0)
          || (an.caps ?? 0) < (last.caps ?? 0);
        const base = restarted ? ZERO : last;
        const dMs = Math.max(0, plus(an.ms, base.ms) - (prev.gap ?? 0));
        const d = {
          kills: plus(an.kills, base.kills),
          caps: plus(an.caps, base.caps),
          // Shinies only when the "Atividade da sessão" block is open; otherwise keep the old count.
          seen: an.seen === null ? 0 : plus(an.seen, restarted ? 0 : base.seen),
          caught: an.caught === null ? 0 : plus(an.caught, restarted ? 0 : base.caught),
        };
        hunt.ms += dMs;
        hunt.kills += d.kills;
        hunt.caps += d.caps;
        hunt.seen += d.seen;
        hunt.caught += d.caught;
        const caughtSpecies = [];
        for (const [dex, n] of Object.entries(an.shinyCaps)) {
          const extra = plus(n, restarted ? 0 : base.shinyCaps?.[dex]);
          hunt.shinyCaps[dex] = (hunt.shinyCaps[dex] ?? 0) + extra;
          for (let i = 0; i < extra; i++) caughtSpecies.push(Number(dex));
        }
        // A shiny caught after the last reading of Gerenciar captura starts its streak over. Captures
        // of a first reading are older, and in a reading taken in the meantime they are already counted.
        for (const dex of last ? caughtSpecies : []) {
          const entry = capman[dex];
          if (!entry || entry.at > (prev.analyzerAt ?? 0)) continue;
          Object.assign(entry, { thrown: entry.thrown + (entry.extra ?? 0), extra: 0, caught: true, run: 0, at: now });
        }

        // Pair shinies seen with captures; a shiny not caught within SHINY_WAIT escaped. A first
        // reading, or one after the analyzer was closed for a while, only adds to the totals: its
        // shinies happened earlier, at unknown times.
        const bulk = !last || d.seen > 3 || d.caught > 3 || now - (prev.analyzerAt ?? 0) > 2 * 60 * 1000;
        prev.analyzerAt = now;
        prev.pending ??= [];
        if (bulk) {
          prev.pending = [];
          d.seen = 0;
          d.caught = 0;
        }
        if (d.seen) hunt.lastShinyAt = now;
        const seenDex = hud.foeDex || dexOf(place) || null;
        for (let i = 0; i < d.seen; i++) {
          prev.pending.push({ at: now, dex: seenDex, name: seenDex ? speciesName(seenDex) : null, place });
        }
        for (let i = 0; i < d.caught; i++) {
          const popped = prev.pending.pop(); // a capture comes with the shiny just seen
          const poppedDex = typeof popped === 'object' && popped ? popped.dex : null;
          const dex = caughtSpecies[i] ?? poppedDex ?? null;
          addEvent({ at: now, kind: 'caught', dex, name: dex ? speciesName(dex) : null, place });
          hunt.lastShinyAt = now;
        }
        prev.session = {
          ms: an.ms,
          kills: an.kills ?? 0,
          caps: an.caps ?? 0,
          seen: an.seen === null ? (restarted ? 0 : base.seen) : an.seen,
          caught: an.caught === null ? (restarted ? 0 : base.caught) : an.caught,
          shinyCaps: an.shinyCaps,
        };
        prev.gap = 0;
        changed ||= Boolean(dMs || d.kills || d.caps || d.seen || d.caught);
      } else if (hunt && hud.state === 'hunting' && prev.tickAt) {
        // Analyzer closed: count the clock while hunting, and take it back from the analyzer's
        // session time when it opens again.
        const dt = Math.min(GAP_LIMIT, Math.max(0, now - prev.tickAt));
        hunt.ms += dt;
        prev.gap = (prev.gap ?? 0) + dt;
        changed ||= dt > 0;
      }
      while (prev.pending?.length) {
        const first = prev.pending[0];
        const firstAt = typeof first === 'number' ? first : first?.at ?? 0;
        if (now - firstAt <= SHINY_WAIT) break;
        prev.pending.shift();
        const dex = (typeof first === 'object' && first?.dex) || dexOf(place) || null;
        addEvent({ at: now, kind: 'escaped', dex, name: dex ? speciesName(dex) : null, place: (typeof first === 'object' && first?.place) || place });
        changed = true;
      }
      prev.tickAt = now;
      return changed;
    }

    function payload(hud, an, now) {
      const hunt = prev.place ? hunts[prev.place] : null;
      const targetDex = prev.place ? dexOf(prev.place) : null;
      const pendingRaw = prev.pending?.at(-1) ?? null;
      const pendingShiny = pendingRaw
        ? (typeof pendingRaw === 'number'
          ? { at: pendingRaw, dex: hud.foeDex || targetDex, name: (hud.foeDex || targetDex) ? speciesName(hud.foeDex || targetDex) : null, place: prev.place }
          : { at: pendingRaw.at, dex: pendingRaw.dex ?? targetDex, name: pendingRaw.name ?? (targetDex ? speciesName(targetDex) : null), place: pendingRaw.place ?? prev.place })
        : null;
      return {
        v: 1,
        account,
        at: now,
        state: hud.state,
        analyzer: Boolean(an),
        shinyBlock: an ? an.shinyBlock : null,
        hunter: hud.hunter,
        afkLeft: hud.afk,
        foeDex: hud.foeDex,
        pendingShiny,
        hunt: hunt ? {
          place: prev.place,
          targetDex,
          targetName: targetDex ? speciesName(targetDex) : null,
          ms: hunt.ms,
          kills: hunt.kills,
          caps: hunt.caps,
          seen: hunt.seen,
          caught: hunt.caught,
          afk: hunt.afk,
          since: hunt.since,
          lastShinyAt: hunt.lastShinyAt,
          shinyCaps: hunt.shinyCaps,
          target: targetBalls(targetDex),
        } : null,
        session: an ? {
          ms: an.ms, kills: an.kills, caps: an.caps, seen: an.seen, caught: an.caught,
          net: an.net, netH: an.netH, xpMonH: an.xpMonH, xpTrainerH: an.xpTrainerH,
        } : null,
        events: events.slice(-MAX_EVENTS),
      };
    }

    // ---- Sending ----
    // Two ways to reach the widget:
    // - "obs" (default, nothing to install): OBS's own WebSocket server (OBS 28+, Ferramentas →
    //   Configurações do servidor WebSocket). The obs-browser vendor request "emit_event" hands the
    //   data to every browser source as a window event "pokeafk-state", and the widget page (GitHub
    //   Pages) listens for it. The socket opens from the game page (the CSP has no connect-src).
    // - "node" (advanced): POST to obs-widget/server.mjs through the userscript manager.
    const OBS_EVENT = 'pokeafk-state';
    const SETUP_URL = PAFK_OBS_SETUP_URL;
    const transport = () => (store.get('obs:transport', 'obs') === 'node' ? 'node' : 'obs');
    const wsPort = () => Number(store.get('obs:wsPort', 4455)) || 4455;
    const wsPassword = () => String(store.get('obs:wsPassword', '') ?? '');

    let lastSent = '';
    let lastSentAt = 0;
    let sending = false;
    let failures = 0;

    const link = { ws: null, ready: false, error: '', version: '', retryAt: 0, backoff: 5000, id: 0 };

    async function sha256b64(value) {
      const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(value));
      return btoa(String.fromCharCode(...new Uint8Array(digest)));
    }

    function closeObs() {
      try {
        link.ws?.close();
      } catch {
        // Already closed.
      }
      link.ws = null;
      link.ready = false;
    }

    function connectObs() {
      if (link.ws || Date.now() < link.retryAt) return;
      let socket;
      try {
        socket = new WebSocket(`ws://127.0.0.1:${wsPort()}`);
      } catch (error) {
        link.error = `Não deu para abrir a conexão: ${error.message}`;
        link.retryAt = Date.now() + 60000;
        return;
      }
      link.ws = socket;
      socket.onmessage = async event => {
        let msg;
        try {
          msg = JSON.parse(event.data);
        } catch {
          return;
        }
        if (msg.op === 0) {
          // Hello: identify, with the password when OBS asks for one.
          link.version = msg.d?.obsWebSocketVersion ?? '';
          const identify = { rpcVersion: 1, eventSubscriptions: 0 };
          const auth = msg.d?.authentication;
          if (auth) {
            if (!wsPassword()) {
              link.error = 'O OBS pede senha. Copie em Ferramentas → Configurações do servidor WebSocket → Mostrar informações de conexão, e cole abaixo.';
              link.retryAt = Date.now() + 60000;
              socket.close();
              return;
            }
            identify.authentication = await sha256b64(await sha256b64(wsPassword() + auth.salt) + auth.challenge);
          }
          socket.send(JSON.stringify({ op: 1, d: identify }));
        } else if (msg.op === 2) {
          link.ready = true;
          link.error = '';
          link.backoff = 5000;
          lastSent = '';
        } else if (msg.op === 7 && msg.d?.requestStatus && !msg.d.requestStatus.result) {
          link.error = `O OBS recusou o envio: ${msg.d.requestStatus.comment || `código ${msg.d.requestStatus.code}`}. O widget precisa do OBS 28 ou mais novo.`;
        }
      };
      socket.onclose = event => {
        if (link.ws !== socket) return;
        if (event.code === 4009) {
          link.error = 'Senha do OBS errada. Confira a senha em Configurações → Widget do OBS.';
          link.retryAt = Date.now() + 60000;
        } else {
          if (!link.ready && !link.error) link.error = 'O OBS está fechado ou o servidor WebSocket dele está desligado.';
          link.retryAt = Math.max(link.retryAt, Date.now() + link.backoff);
          link.backoff = Math.min(60000, link.backoff * 2);
        }
        link.ws = null;
        link.ready = false;
      };
      socket.onerror = () => {
        // onclose follows with the reason.
      };
    }

    function sendObs(data) {
      if (!link.ready) {
        connectObs();
        return false;
      }
      link.ws.send(JSON.stringify({
        op: 6,
        d: {
          requestType: 'CallVendorRequest',
          requestId: `pafk-${++link.id}`,
          requestData: { vendorName: 'obs-browser', requestType: 'emit_event', requestData: { event_name: OBS_EVENT, event_data: data } },
        },
      }));
      return true;
    }

    function sendNode(body, compareKey) {
      if (typeof GM_xmlhttpRequest !== 'function' || sending) return;
      // Server down: try less often, so a closed widget costs nothing.
      if (failures > 3 && Date.now() - lastSentAt < Math.min(60000, failures * 5000)) return;
      sending = true;
      lastSentAt = Date.now();
      const done = ok => {
        sending = false;
        if (ok) {
          failures = 0;
          lastSent = compareKey;
        } else {
          failures++;
        }
      };
      GM_xmlhttpRequest({
        method: 'POST',
        url: `http://127.0.0.1:${port()}/api/state`,
        headers: { 'content-type': 'application/json' },
        data: body,
        timeout: 4000,
        onload: response => done(response.status === 200),
        onerror: () => done(false),
        ontimeout: () => done(false),
      });
    }

    function send(data) {
      const body = JSON.stringify(data);
      const compareKey = body.replace(/"at":\d+/, '');
      if (compareKey === lastSent && Date.now() - lastSentAt < HEARTBEAT_MS) return;
      if (transport() === 'node') {
        closeObs();
        sendNode(body, compareKey);
      } else if (sendObs(data)) {
        lastSent = compareKey;
        lastSentAt = Date.now();
      }
    }

    function tick() {
      const hud = readHud();
      if (!hud) return;
      if (hud.name !== account) {
        if (account) persist();
        load(hud.name);
      }
      const now = Date.now();
      const an = readAnalyzer();
      const cm = readCapman();
      const fromCapman = cm ? mergeCapman(cm, now) : false;
      if (update(hud, an, now) || fromCapman) persist();
      else store.set(`obs:prev:${account}`, prev);
      send(payload(hud, an, now));
    }

    setInterval(tick, SEND_EVERY);
    tick();

    // Hooks for the unified settings dialog (src/settings-dialog.js).
    registerSettingsHook('obs', {
      getState: () => ({
        account: account || '',
        place: prev.place || '',
        transport: transport(),
        port: port(),
        password: wsPassword(),
        ready: link.ready,
        version: link.version || '',
        error: link.error || '',
        failures,
      }),
      openSetup: () => {
        const query = account ? `?conta=${encodeURIComponent(account)}` : '';
        const url = transport() === 'node' ? `http://127.0.0.1:${port()}/${query}` : `${SETUP_URL}${query}`;
        pafkOpenTab(url);
      },
      setPassword: value => {
        store.set('obs:wsPassword', String(value ?? '').trim());
        closeObs();
        Object.assign(link, { error: '', retryAt: 0, backoff: 5000 });
        lastSent = '';
        if (transport() !== 'node') connectObs();
      },
      testConnection: () => {
        if (transport() === 'node') {
          lastSent = '';
          tick();
          return;
        }
        if (!link.ready) {
          Object.assign(link, { error: '', retryAt: 0 });
          connectObs();
        }
      },
      resetHunt: () => {
        if (!account || !prev.place) return '';
        const place = prev.place;
        hunts[place] = blankHunt(Date.now());
        events = events.filter(event => event.place !== place);
        prev.pending = [];
        persist();
        lastSent = '';
        return place;
      },
      setTransport: (mode, portNum) => {
        if (mode === 'node') {
          store.set(OBS_PORT_KEY, portNum);
          store.set('obs:transport', 'node');
          closeObs();
        } else {
          store.set('obs:transport', 'obs');
          Object.assign(link, { error: '', retryAt: 0, backoff: 5000 });
          connectObs();
        }
        failures = 0;
        lastSent = '';
      },
    });
  })();

  if (ON_GUIDE) (() => {
    // ==== src/league-bridge.js ====
    // ---- Ponte do Guia da Liga ----
    // Roda só na página do guia (GitHub Pages), nunca no jogo. Entrega à página os dados que
    // src/tiers/league-export.js guardou por conta no armazenamento do Tampermonkey e manda de novo
    // quando uma aba do jogo grava. O armazenamento é o mesmo em todas as abas e contêineres, então o
    // guia recebe todas as contas abertas neste navegador.
    const { LIGA_PREFIX, LIGA_PING, COTACAO_KEY, COTACAO_PING, PRECO_PREFIX, PRECO_PING } = PAFK_BRIDGE_KEYS;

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

    // Vendas e anúncios vistos (src/market/price-store.js), só quando a página pede: é a parte maior.
    let precosWanted = false;
    function precosSend() {
      if (typeof GM_listValues !== 'function' || typeof GM_getValue !== 'function') return;
      const saved = GM_listValues().filter(key => /^\d+$/.test(key.slice(PRECO_PREFIX.length)) && key.startsWith(PRECO_PREFIX))
        .map(key => GM_getValue(key, null)).filter(entry => entry && typeof entry === 'object');
      const base = { sales: saved.flatMap(entry => entry.sales ?? []), asks: saved.flatMap(entry => entry.asks ?? []) };
      window.postMessage({ source: 'pokeafk-tools', type: 'precos-sync', v: 1, base: JSON.stringify(base) }, location.origin);
    }

    window.addEventListener('message', event => {
      if (event.origin !== location.origin) return;
      const data = event.data;
      if (!data || data.source !== 'pokeafk-guide') return;
      if (data.type === 'liga-request') ligaSend();
      else if (data.type === 'cotacao-request') cotacaoSend();
      else if (data.type === 'precos-request') {
        precosWanted = true;
        precosSend();
      }
    });
    if (typeof GM_addValueChangeListener === 'function') {
      GM_addValueChangeListener(LIGA_PING, () => ligaSend());
      GM_addValueChangeListener(COTACAO_PING, () => cotacaoSend());
      GM_addValueChangeListener(PRECO_PING, () => { if (precosWanted) precosSend(); });
    }
    ligaSend();
    cotacaoSend();
  })();
})();
