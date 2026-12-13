// ==UserScript==
// @name         PokeAFK Tools
// @namespace    pokeafk-tools
// @version      2.12.3
// @description  Ferramentas para o pokeAFK só de leitura: filtros no mercado, tiers no mapa e na ficha, recomendações de builds, potencial no PC, monitor de contas, Guia da Liga com os dados da conta e widget do OBS para lives. Não clica nem aperta teclas no jogo.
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
  const SCRIPT_VERSION = "2.12.3";
  const SCRIPT_UPDATE_URL = "https://raw.githubusercontent.com/keter45/pokeafk-tools/main/poke-tools.user.js";
  const SCRIPT_DOWNLOAD_URL = "https://raw.githubusercontent.com/keter45/pokeafk-tools/main/poke-tools.user.js";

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

  function formatCheckedAge(timestamp) {
    if (!timestamp) return '';
    const mins = Math.max(0, Math.round((Date.now() - timestamp) / 60000));
    if (mins < 1) return 'Verificado agora';
    if (mins < 60) return `Verificado há ${mins} min`;
    const hours = Math.round(mins / 60);
    return `Verificado há ${hours} h`;
  }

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
              </div>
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

    const renderAll = () => {
      renderUpdate();
      renderModules();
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
      const url = 'https://keter45.github.io/pokeafk-tools/';
      if (typeof GM_openInTab === 'function') GM_openInTab(url, { active: true });
      else window.open(url, '_blank', 'noopener');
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
    "sourceUrl": "https://pokeafk.io/pokepedia/",
    "competitiveSources": {"gen3Sets":"https://data.pkmn.cc/sets/gen3.json","gen2Sets":"https://data.pkmn.cc/sets/gen2.json","gen1Sets":"https://data.pkmn.cc/sets/gen1.json","gen3Tiers":"https://raw.githubusercontent.com/smogon/pokemon-showdown/master/data/mods/gen3/formats-data.ts","gen3Random":"https://raw.githubusercontent.com/smogon/pokemon-showdown/master/data/random-battles/gen3/sets.json"},
    "tierThresholds": {"pve":{"S":85.5,"A":72,"B":60.6,"C":43,"D":0},"pvp":{"S":73.4,"A":63.3,"B":53.9,"C":38.2,"D":0},"boss":{"S":62.2,"A":44.1,"B":37.2,"C":25.5,"D":0},"general":{"S":67.4,"A":59.8,"B":51.5,"C":37.3,"D":0}},
    "missingProfiles": [],
    "huntWild": {"hp":255,"def":160,"spd":160,"hunts":28},
    "species": {
      "1": {"name":"Bulbasaur","finals":[3],"variants":["3-mega"]},
      "2": {"name":"Ivysaur","finals":[3],"variants":["3-mega"]},
      "3": {"name":"Venusaur","finals":[3],"variants":["3-mega"]},
      "4": {"name":"Charmander","finals":[6],"variants":["6-mega-x","6-mega-y"]},
      "5": {"name":"Charmeleon","finals":[6],"variants":["6-mega-x","6-mega-y"]},
      "6": {"name":"Charizard","finals":[6],"variants":["6-mega-x","6-mega-y"]},
      "7": {"name":"Squirtle","finals":[9],"variants":["9-mega"]},
      "8": {"name":"Wartortle","finals":[9],"variants":["9-mega"]},
      "9": {"name":"Blastoise","finals":[9],"variants":["9-mega"]},
      "10": {"name":"Caterpie","finals":[12]},
      "11": {"name":"Metapod","finals":[12]},
      "12": {"name":"Butterfree","finals":[12]},
      "13": {"name":"Weedle","finals":[15],"variants":["15-mega"]},
      "14": {"name":"Kakuna","finals":[15],"variants":["15-mega"]},
      "15": {"name":"Beedrill","finals":[15],"variants":["15-mega"]},
      "16": {"name":"Pidgey","finals":[18],"variants":["18-mega"]},
      "17": {"name":"Pidgeotto","finals":[18],"variants":["18-mega"]},
      "18": {"name":"Pidgeot","finals":[18],"variants":["18-mega"]},
      "19": {"name":"Rattata","finals":[20]},
      "20": {"name":"Raticate","finals":[20]},
      "21": {"name":"Spearow","finals":[22]},
      "22": {"name":"Fearow","finals":[22]},
      "23": {"name":"Ekans","finals":[24]},
      "24": {"name":"Arbok","finals":[24]},
      "25": {"name":"Pikachu","finals":[26]},
      "26": {"name":"Raichu","finals":[26]},
      "27": {"name":"Sandshrew","finals":[28]},
      "28": {"name":"Sandslash","finals":[28]},
      "29": {"name":"Nidoran♀","finals":[31]},
      "30": {"name":"Nidorina","finals":[31]},
      "31": {"name":"Nidoqueen","finals":[31]},
      "32": {"name":"Nidoran♂","finals":[34]},
      "33": {"name":"Nidorino","finals":[34]},
      "34": {"name":"Nidoking","finals":[34]},
      "35": {"name":"Clefairy","finals":[36]},
      "36": {"name":"Clefable","finals":[36]},
      "37": {"name":"Vulpix","finals":[38]},
      "38": {"name":"Ninetales","finals":[38]},
      "39": {"name":"Jigglypuff","finals":[40]},
      "40": {"name":"Wigglytuff","finals":[40]},
      "41": {"name":"Zubat","finals":[169]},
      "42": {"name":"Golbat","finals":[169]},
      "43": {"name":"Oddish","finals":[45,182]},
      "44": {"name":"Gloom","finals":[45,182]},
      "45": {"name":"Vileplume","finals":[45]},
      "46": {"name":"Paras","finals":[47]},
      "47": {"name":"Parasect","finals":[47]},
      "48": {"name":"Venonat","finals":[49]},
      "49": {"name":"Venomoth","finals":[49]},
      "50": {"name":"Diglett","finals":[51]},
      "51": {"name":"Dugtrio","finals":[51]},
      "52": {"name":"Meowth","finals":[53]},
      "53": {"name":"Persian","finals":[53]},
      "54": {"name":"Psyduck","finals":[55]},
      "55": {"name":"Golduck","finals":[55]},
      "56": {"name":"Mankey","finals":[57]},
      "57": {"name":"Primeape","finals":[57]},
      "58": {"name":"Growlithe","finals":[59]},
      "59": {"name":"Arcanine","finals":[59]},
      "60": {"name":"Poliwag","finals":[62,186]},
      "61": {"name":"Poliwhirl","finals":[62,186]},
      "62": {"name":"Poliwrath","finals":[62]},
      "63": {"name":"Abra","finals":[65],"variants":["65-mega"]},
      "64": {"name":"Kadabra","finals":[65],"variants":["65-mega"]},
      "65": {"name":"Alakazam","finals":[65],"variants":["65-mega"]},
      "66": {"name":"Machop","finals":[68]},
      "67": {"name":"Machoke","finals":[68]},
      "68": {"name":"Machamp","finals":[68]},
      "69": {"name":"Bellsprout","finals":[71]},
      "70": {"name":"Weepinbell","finals":[71]},
      "71": {"name":"Victreebel","finals":[71]},
      "72": {"name":"Tentacool","finals":[73]},
      "73": {"name":"Tentacruel","finals":[73]},
      "74": {"name":"Geodude","finals":[76]},
      "75": {"name":"Graveler","finals":[76]},
      "76": {"name":"Golem","finals":[76]},
      "77": {"name":"Ponyta","finals":[78]},
      "78": {"name":"Rapidash","finals":[78]},
      "79": {"name":"Slowpoke","finals":[80,199],"variants":["80-mega"]},
      "80": {"name":"Slowbro","finals":[80],"variants":["80-mega"]},
      "81": {"name":"Magnemite","finals":[82]},
      "82": {"name":"Magneton","finals":[82]},
      "83": {"name":"Farfetch'd","finals":[83]},
      "84": {"name":"Doduo","finals":[85]},
      "85": {"name":"Dodrio","finals":[85]},
      "86": {"name":"Seel","finals":[87]},
      "87": {"name":"Dewgong","finals":[87]},
      "88": {"name":"Grimer","finals":[89]},
      "89": {"name":"Muk","finals":[89]},
      "90": {"name":"Shellder","finals":[91]},
      "91": {"name":"Cloyster","finals":[91]},
      "92": {"name":"Gastly","finals":[94],"variants":["94-mega"]},
      "93": {"name":"Haunter","finals":[94],"variants":["94-mega"]},
      "94": {"name":"Gengar","finals":[94],"variants":["94-mega"]},
      "95": {"name":"Onix","finals":[208],"variants":["208-mega"]},
      "96": {"name":"Drowzee","finals":[97]},
      "97": {"name":"Hypno","finals":[97]},
      "98": {"name":"Krabby","finals":[99]},
      "99": {"name":"Kingler","finals":[99]},
      "100": {"name":"Voltorb","finals":[101]},
      "101": {"name":"Electrode","finals":[101]},
      "102": {"name":"Exeggcute","finals":[103]},
      "103": {"name":"Exeggutor","finals":[103]},
      "104": {"name":"Cubone","finals":[105]},
      "105": {"name":"Marowak","finals":[105]},
      "106": {"name":"Hitmonlee","finals":[106]},
      "107": {"name":"Hitmonchan","finals":[107]},
      "108": {"name":"Lickitung","finals":[108]},
      "109": {"name":"Koffing","finals":[110]},
      "110": {"name":"Weezing","finals":[110]},
      "111": {"name":"Rhyhorn","finals":[112]},
      "112": {"name":"Rhydon","finals":[112]},
      "113": {"name":"Chansey","finals":[242]},
      "114": {"name":"Tangela","finals":[114]},
      "115": {"name":"Kangaskhan","finals":[115],"variants":["115-mega"]},
      "116": {"name":"Horsea","finals":[230]},
      "117": {"name":"Seadra","finals":[230]},
      "118": {"name":"Goldeen","finals":[119]},
      "119": {"name":"Seaking","finals":[119]},
      "120": {"name":"Staryu","finals":[121]},
      "121": {"name":"Starmie","finals":[121]},
      "122": {"name":"Mr. Mime","finals":[122]},
      "123": {"name":"Scyther","finals":[212],"variants":["212-mega"]},
      "124": {"name":"Jynx","finals":[124]},
      "125": {"name":"Electabuzz","finals":[125]},
      "126": {"name":"Magmar","finals":[126]},
      "127": {"name":"Pinsir","finals":[127],"variants":["127-mega"]},
      "128": {"name":"Tauros","finals":[128]},
      "129": {"name":"Magikarp","finals":[130],"variants":["130-mega"]},
      "130": {"name":"Gyarados","finals":[130],"variants":["130-mega"]},
      "131": {"name":"Lapras","finals":[131]},
      "132": {"name":"Ditto","finals":[132]},
      "133": {"name":"Eevee","finals":[135,134,136,196,197]},
      "134": {"name":"Vaporeon","finals":[134]},
      "135": {"name":"Jolteon","finals":[135]},
      "136": {"name":"Flareon","finals":[136]},
      "137": {"name":"Porygon","finals":[233]},
      "138": {"name":"Omanyte","finals":[139]},
      "139": {"name":"Omastar","finals":[139]},
      "140": {"name":"Kabuto","finals":[141]},
      "141": {"name":"Kabutops","finals":[141]},
      "142": {"name":"Aerodactyl","finals":[142],"variants":["142-mega"]},
      "143": {"name":"Snorlax","finals":[143]},
      "144": {"name":"Articuno","finals":[144]},
      "145": {"name":"Zapdos","finals":[145]},
      "146": {"name":"Moltres","finals":[146]},
      "147": {"name":"Dratini","finals":[149]},
      "148": {"name":"Dragonair","finals":[149]},
      "149": {"name":"Dragonite","finals":[149]},
      "150": {"name":"Mewtwo","finals":[150]},
      "151": {"name":"Mew","finals":[151]},
      "152": {"name":"Chikorita","finals":[154]},
      "153": {"name":"Bayleef","finals":[154]},
      "154": {"name":"Meganium","finals":[154]},
      "155": {"name":"Cyndaquil","finals":[157]},
      "156": {"name":"Quilava","finals":[157]},
      "157": {"name":"Typhlosion","finals":[157]},
      "158": {"name":"Totodile","finals":[160]},
      "159": {"name":"Croconaw","finals":[160]},
      "160": {"name":"Feraligatr","finals":[160]},
      "161": {"name":"Sentret","finals":[162]},
      "162": {"name":"Furret","finals":[162]},
      "163": {"name":"Hoothoot","finals":[164]},
      "164": {"name":"Noctowl","finals":[164]},
      "165": {"name":"Ledyba","finals":[166]},
      "166": {"name":"Ledian","finals":[166]},
      "167": {"name":"Spinarak","finals":[168]},
      "168": {"name":"Ariados","finals":[168]},
      "169": {"name":"Crobat","finals":[169]},
      "170": {"name":"Chinchou","finals":[171]},
      "171": {"name":"Lanturn","finals":[171]},
      "172": {"name":"Pichu","finals":[26]},
      "173": {"name":"Cleffa","finals":[36]},
      "174": {"name":"Igglybuff","finals":[40]},
      "175": {"name":"Togepi","finals":[176]},
      "176": {"name":"Togetic","finals":[176]},
      "177": {"name":"Natu","finals":[178]},
      "178": {"name":"Xatu","finals":[178]},
      "179": {"name":"Mareep","finals":[181],"variants":["181-mega"]},
      "180": {"name":"Flaaffy","finals":[181],"variants":["181-mega"]},
      "181": {"name":"Ampharos","finals":[181],"variants":["181-mega"]},
      "182": {"name":"Bellossom","finals":[182]},
      "183": {"name":"Marill","finals":[184]},
      "184": {"name":"Azumarill","finals":[184]},
      "185": {"name":"Sudowoodo","finals":[185]},
      "186": {"name":"Politoed","finals":[186]},
      "187": {"name":"Hoppip","finals":[189]},
      "188": {"name":"Skiploom","finals":[189]},
      "189": {"name":"Jumpluff","finals":[189]},
      "190": {"name":"Aipom","finals":[190]},
      "191": {"name":"Sunkern","finals":[192]},
      "192": {"name":"Sunflora","finals":[192]},
      "193": {"name":"Yanma","finals":[193]},
      "194": {"name":"Wooper","finals":[195]},
      "195": {"name":"Quagsire","finals":[195]},
      "196": {"name":"Espeon","finals":[196]},
      "197": {"name":"Umbreon","finals":[197]},
      "198": {"name":"Murkrow","finals":[198]},
      "199": {"name":"Slowking","finals":[199]},
      "200": {"name":"Misdreavus","finals":[200]},
      "201": {"name":"Unown","finals":[201]},
      "202": {"name":"Wobbuffet","finals":[202]},
      "203": {"name":"Girafarig","finals":[203]},
      "204": {"name":"Pineco","finals":[205]},
      "205": {"name":"Forretress","finals":[205]},
      "206": {"name":"Dunsparce","finals":[206]},
      "207": {"name":"Gligar","finals":[207]},
      "208": {"name":"Steelix","finals":[208],"variants":["208-mega"]},
      "209": {"name":"Snubbull","finals":[210]},
      "210": {"name":"Granbull","finals":[210]},
      "211": {"name":"Qwilfish","finals":[211]},
      "212": {"name":"Scizor","finals":[212],"variants":["212-mega"]},
      "213": {"name":"Shuckle","finals":[213]},
      "214": {"name":"Heracross","finals":[214],"variants":["214-mega"]},
      "215": {"name":"Sneasel","finals":[215]},
      "216": {"name":"Teddiursa","finals":[217]},
      "217": {"name":"Ursaring","finals":[217]},
      "218": {"name":"Slugma","finals":[219]},
      "219": {"name":"Magcargo","finals":[219]},
      "220": {"name":"Swinub","finals":[221]},
      "221": {"name":"Piloswine","finals":[221]},
      "222": {"name":"Corsola","finals":[222]},
      "223": {"name":"Remoraid","finals":[224]},
      "224": {"name":"Octillery","finals":[224]},
      "225": {"name":"Delibird","finals":[225]},
      "226": {"name":"Mantine","finals":[226]},
      "227": {"name":"Skarmory","finals":[227]},
      "228": {"name":"Houndour","finals":[229],"variants":["229-mega"]},
      "229": {"name":"Houndoom","finals":[229],"variants":["229-mega"]},
      "230": {"name":"Kingdra","finals":[230]},
      "231": {"name":"Phanpy","finals":[232]},
      "232": {"name":"Donphan","finals":[232]},
      "233": {"name":"Porygon2","finals":[233]},
      "234": {"name":"Stantler","finals":[234]},
      "235": {"name":"Smeargle","finals":[235]},
      "236": {"name":"Tyrogue","finals":[107,106,237]},
      "237": {"name":"Hitmontop","finals":[237]},
      "238": {"name":"Smoochum","finals":[124]},
      "239": {"name":"Elekid","finals":[125]},
      "240": {"name":"Magby","finals":[126]},
      "241": {"name":"Miltank","finals":[241]},
      "242": {"name":"Blissey","finals":[242]},
      "243": {"name":"Raikou","finals":[243]},
      "244": {"name":"Entei","finals":[244]},
      "245": {"name":"Suicune","finals":[245]},
      "246": {"name":"Larvitar","finals":[248],"variants":["248-mega"]},
      "247": {"name":"Pupitar","finals":[248],"variants":["248-mega"]},
      "248": {"name":"Tyranitar","finals":[248],"variants":["248-mega"]},
      "249": {"name":"Lugia","finals":[249]},
      "250": {"name":"Ho-Oh","finals":[250]},
      "251": {"name":"Celebi","finals":[251]},
      "252": {"name":"Treecko","finals":[254],"variants":["254-mega"]},
      "253": {"name":"Grovyle","finals":[254],"variants":["254-mega"]},
      "254": {"name":"Sceptile","finals":[254],"variants":["254-mega"]},
      "255": {"name":"Torchic","finals":[257],"variants":["257-mega"]},
      "256": {"name":"Combusken","finals":[257],"variants":["257-mega"]},
      "257": {"name":"Blaziken","finals":[257],"variants":["257-mega"]},
      "258": {"name":"Mudkip","finals":[260],"variants":["260-mega"]},
      "259": {"name":"Marshtomp","finals":[260],"variants":["260-mega"]},
      "260": {"name":"Swampert","finals":[260],"variants":["260-mega"]},
      "261": {"name":"Poochyena","finals":[262]},
      "262": {"name":"Mightyena","finals":[262]},
      "263": {"name":"Zigzagoon","finals":[264]},
      "264": {"name":"Linoone","finals":[264]},
      "265": {"name":"Wurmple","finals":[267,269]},
      "266": {"name":"Silcoon","finals":[267]},
      "267": {"name":"Beautifly","finals":[267]},
      "268": {"name":"Cascoon","finals":[269]},
      "269": {"name":"Dustox","finals":[269]},
      "270": {"name":"Lotad","finals":[272]},
      "271": {"name":"Lombre","finals":[272]},
      "272": {"name":"Ludicolo","finals":[272]},
      "273": {"name":"Seedot","finals":[275]},
      "274": {"name":"Nuzleaf","finals":[275]},
      "275": {"name":"Shiftry","finals":[275]},
      "276": {"name":"Taillow","finals":[277]},
      "277": {"name":"Swellow","finals":[277]},
      "278": {"name":"Wingull","finals":[279]},
      "279": {"name":"Pelipper","finals":[279]},
      "280": {"name":"Ralts","finals":[282],"variants":["282-mega"]},
      "281": {"name":"Kirlia","finals":[282],"variants":["282-mega"]},
      "282": {"name":"Gardevoir","finals":[282],"variants":["282-mega"]},
      "283": {"name":"Surskit","finals":[284]},
      "284": {"name":"Masquerain","finals":[284]},
      "285": {"name":"Shroomish","finals":[286]},
      "286": {"name":"Breloom","finals":[286]},
      "287": {"name":"Slakoth","finals":[289]},
      "288": {"name":"Vigoroth","finals":[289]},
      "289": {"name":"Slaking","finals":[289]},
      "290": {"name":"Nincada","finals":[291,292]},
      "291": {"name":"Ninjask","finals":[291]},
      "292": {"name":"Shedinja","finals":[292]},
      "293": {"name":"Whismur","finals":[295]},
      "294": {"name":"Loudred","finals":[295]},
      "295": {"name":"Exploud","finals":[295]},
      "296": {"name":"Makuhita","finals":[297]},
      "297": {"name":"Hariyama","finals":[297]},
      "298": {"name":"Azurill","finals":[184]},
      "299": {"name":"Nosepass","finals":[299]},
      "300": {"name":"Skitty","finals":[301]},
      "301": {"name":"Delcatty","finals":[301]},
      "302": {"name":"Sableye","finals":[302],"variants":["302-mega"]},
      "303": {"name":"Mawile","finals":[303],"variants":["303-mega"]},
      "304": {"name":"Aron","finals":[306],"variants":["306-mega"]},
      "305": {"name":"Lairon","finals":[306],"variants":["306-mega"]},
      "306": {"name":"Aggron","finals":[306],"variants":["306-mega"]},
      "307": {"name":"Meditite","finals":[308],"variants":["308-mega"]},
      "308": {"name":"Medicham","finals":[308],"variants":["308-mega"]},
      "309": {"name":"Electrike","finals":[310],"variants":["310-mega"]},
      "310": {"name":"Manectric","finals":[310],"variants":["310-mega"]},
      "311": {"name":"Plusle","finals":[311]},
      "312": {"name":"Minun","finals":[312]},
      "313": {"name":"Volbeat","finals":[313]},
      "314": {"name":"Illumise","finals":[314]},
      "315": {"name":"Roselia","finals":[315]},
      "316": {"name":"Gulpin","finals":[317]},
      "317": {"name":"Swalot","finals":[317]},
      "318": {"name":"Carvanha","finals":[319],"variants":["319-mega"]},
      "319": {"name":"Sharpedo","finals":[319],"variants":["319-mega"]},
      "320": {"name":"Wailmer","finals":[321]},
      "321": {"name":"Wailord","finals":[321]},
      "322": {"name":"Numel","finals":[323],"variants":["323-mega"]},
      "323": {"name":"Camerupt","finals":[323],"variants":["323-mega"]},
      "324": {"name":"Torkoal","finals":[324]},
      "325": {"name":"Spoink","finals":[326]},
      "326": {"name":"Grumpig","finals":[326]},
      "327": {"name":"Spinda","finals":[327]},
      "328": {"name":"Trapinch","finals":[330]},
      "329": {"name":"Vibrava","finals":[330]},
      "330": {"name":"Flygon","finals":[330]},
      "331": {"name":"Cacnea","finals":[332]},
      "332": {"name":"Cacturne","finals":[332]},
      "333": {"name":"Swablu","finals":[334],"variants":["334-mega"]},
      "334": {"name":"Altaria","finals":[334],"variants":["334-mega"]},
      "335": {"name":"Zangoose","finals":[335]},
      "336": {"name":"Seviper","finals":[336]},
      "337": {"name":"Lunatone","finals":[337]},
      "338": {"name":"Solrock","finals":[338]},
      "339": {"name":"Barboach","finals":[340]},
      "340": {"name":"Whiscash","finals":[340]},
      "341": {"name":"Corphish","finals":[342]},
      "342": {"name":"Crawdaunt","finals":[342]},
      "343": {"name":"Baltoy","finals":[344]},
      "344": {"name":"Claydol","finals":[344]},
      "345": {"name":"Lileep","finals":[346]},
      "346": {"name":"Cradily","finals":[346]},
      "347": {"name":"Anorith","finals":[348]},
      "348": {"name":"Armaldo","finals":[348]},
      "349": {"name":"Feebas","finals":[350]},
      "350": {"name":"Milotic","finals":[350]},
      "351": {"name":"Castform","finals":[351]},
      "352": {"name":"Kecleon","finals":[352]},
      "353": {"name":"Shuppet","finals":[354],"variants":["354-mega"]},
      "354": {"name":"Banette","finals":[354],"variants":["354-mega"]},
      "355": {"name":"Duskull","finals":[356]},
      "356": {"name":"Dusclops","finals":[356]},
      "357": {"name":"Tropius","finals":[357]},
      "358": {"name":"Chimecho","finals":[358]},
      "359": {"name":"Absol","finals":[359],"variants":["359-mega"]},
      "360": {"name":"Wynaut","finals":[202]},
      "361": {"name":"Snorunt","finals":[362],"variants":["362-mega"]},
      "362": {"name":"Glalie","finals":[362],"variants":["362-mega"]},
      "363": {"name":"Spheal","finals":[365]},
      "364": {"name":"Sealeo","finals":[365]},
      "365": {"name":"Walrein","finals":[365]},
      "366": {"name":"Clamperl","finals":[367,368]},
      "367": {"name":"Huntail","finals":[367]},
      "368": {"name":"Gorebyss","finals":[368]},
      "369": {"name":"Relicanth","finals":[369]},
      "370": {"name":"Luvdisc","finals":[370]},
      "371": {"name":"Bagon","finals":[373],"variants":["373-mega"]},
      "372": {"name":"Shelgon","finals":[373],"variants":["373-mega"]},
      "373": {"name":"Salamence","finals":[373],"variants":["373-mega"]},
      "374": {"name":"Beldum","finals":[376],"variants":["376-mega"]},
      "375": {"name":"Metang","finals":[376],"variants":["376-mega"]},
      "376": {"name":"Metagross","finals":[376],"variants":["376-mega"]},
      "377": {"name":"Regirock","finals":[377]},
      "378": {"name":"Regice","finals":[378]},
      "379": {"name":"Registeel","finals":[379]},
      "380": {"name":"Latias","finals":[380]},
      "381": {"name":"Latios","finals":[381]},
      "382": {"name":"Kyogre","finals":[382]},
      "383": {"name":"Groudon","finals":[383]},
      "384": {"name":"Rayquaza","finals":[384]},
      "385": {"name":"Jirachi","finals":[385]},
      "386": {"name":"Deoxys","finals":[386]}
    },
    "profiles": {
      "3": {"id":3,"name":"Venusaur","types":["grass","poison"],"stats":{"hp":80,"atk":82,"def":83,"spa":100,"spd":100,"spe":80},"pve":{"tier":"A","score":72,"role":"special","priority":["spa"],"natures":["Mild","Modest","Quiet"],"moves":["SolarBeam","Energy Ball","Leaf Storm","Sludge Bomb"],"note":"XP e ₽ por hora em hunts viáveis até o Nv. 300, em faixas de 25 níveis.","targets":[{"types":["water"]},{"types":["water","dark"]},{"types":["rock"]}]},"pvp":{"tier":"S","score":76.2,"role":"special","priority":["spa","hp","def","spd"],"natures":["Bold","Calm","Modest"],"moves":["Energy Ball","Sludge Bomb","Synthesis","Leech Seed"],"note":"Duelo de referência: 76,6/100 (perfil especial). Gen 3: UUBL; set \"Disabler\" com 4/4 golpes por nível.","smogon":{"tier":"UUBL","covered":4,"slots":4}},"boss":{"tier":"A","score":56.7,"role":"special","priority":["spa"],"natures":["Mild","Modest","Quiet"],"moves":["Energy Ball","SolarBeam","Sludge Bomb","Growth"],"note":"Dano estimado por segundo contra um alvo só (boss): 139,4, com golpe de reforço mantido ativo."},"general":{"tier":"S","score":68.3}},
      "6": {"id":6,"name":"Charizard","types":["fire","flying"],"stats":{"hp":78,"atk":84,"def":78,"spa":109,"spd":85,"spe":100},"pve":{"tier":"A","score":73.6,"role":"special","priority":["spa"],"natures":["Mild","Modest","Rash"],"moves":["Flamethrower","Ember","Smokescreen","Growl"],"fillers":["Smokescreen","Growl"],"alts":[{"name":"Fire Spin","reason":"área"},{"name":"Swift","reason":"cobertura","machine":"Mini"},{"name":"Mud-Slap","reason":"cobertura","machine":"Mini"}],"note":"XP e ₽ por hora em hunts viáveis até o Nv. 300, em faixas de 25 níveis.","targets":[{"types":["ice"]},{"types":["steel","fairy"]},{"types":["grass"]}]},"pvp":{"tier":"B","score":57.2,"role":"special","priority":["spa","hp","def"],"natures":["Modest","Quiet","Bold"],"moves":["Ember","Flamethrower","Mud-Slap","Scary Face"],"note":"Duelo de referência: 63,3/100 (perfil especial). Gen 3: OU; set \"Mixed Attacker\" com 0/4 golpes por nível (faltam Fire Blast, Hidden Power Grass, Substitute / Dragon Claw, Focus Punch / Beat Up).","smogon":{"tier":"OU","covered":0,"slots":4}},"boss":{"tier":"B","score":40.9,"role":"special","priority":["spa","spe"],"natures":["Mild","Modest","Rash"],"moves":["Ember","Flamethrower","Swift","Fire Spin"],"fillers":["Fire Spin"],"alts":[{"name":"Mud-Slap","reason":"cobertura","machine":"Mini"},{"name":"Smokescreen","reason":"utilidade"}],"note":"Dano estimado por segundo contra um alvo só (boss): 100,7."},"general":{"tier":"B","score":57.2}},
      "9": {"id":9,"name":"Blastoise","types":["water"],"stats":{"hp":79,"atk":83,"def":100,"spa":85,"spd":105,"spe":78},"pve":{"tier":"A","score":73.1,"role":"special","priority":["spa"],"natures":["Mild","Rash","Modest"],"moves":["Surf","Water Gun","Hydro Pump","Dive"],"note":"XP e ₽ por hora em hunts viáveis até o Nv. 300, em faixas de 25 níveis.","targets":[{"types":["fire","ground"]},{"types":["steel","rock"]},{"types":["bug","ghost"]}]},"pvp":{"tier":"A","score":64.3,"role":"special","priority":["spa","hp","def","spd"],"natures":["Modest","Bold","Calm"],"moves":["Rain Dance","Surf","Protect","Mud-Slap"],"note":"Duelo de referência: 68,4/100 (perfil especial). Gen 3: UU; set \"Standard\" com 2/4 golpes por nível (faltam Ice Beam, Rest).","smogon":{"tier":"UU","covered":2,"slots":4}},"boss":{"tier":"B","score":44,"role":"mixed","priority":["atk","spa","spe"],"natures":["Lonely","Naughty","Brave"],"moves":["Skull Bash","Surf","Waterfall","Rain Dance"],"note":"Dano estimado por segundo contra um alvo só (boss): 108,3, com golpe de reforço mantido ativo."},"general":{"tier":"A","score":60.5}},
      "12": {"id":12,"name":"Butterfree","types":["bug","flying"],"stats":{"hp":60,"atk":45,"def":50,"spa":80,"spd":80,"spe":70},"pve":{"tier":"D","score":37.8,"role":"special","priority":["spa"],"natures":["Mild","Modest","Rash"],"moves":["Gust","Psybeam","Silver Wind","Swift"],"note":"XP e ₽ por hora em hunts viáveis até o Nv. 300, em faixas de 25 níveis.","targets":[{"types":["grass","dark"]},{"types":["bug","ghost"]},{"types":["grass"]}]},"pvp":{"tier":"D","score":29.4,"role":"special","priority":["spa","spe"],"natures":["Modest","Timid","Quiet"],"moves":["Gust","Psybeam","Stun Spore","Silver Wind"],"note":"Duelo de referência: 31,9/100 (perfil especial). Gen 3: ZU; set \"Double Powder\" com 2/4 golpes por nível (faltam Psychic, Hidden Power Fire).","smogon":{"tier":"ZU","covered":2,"slots":4}},"boss":{"tier":"D","score":24,"role":"special","priority":["spa","spe"],"natures":["Mild","Modest","Rash"],"moves":["Gust","Psybeam","Swift","Silver Wind"],"note":"Dano estimado por segundo contra um alvo só (boss): 59,1."},"general":{"tier":"D","score":30.4}},
      "15": {"id":15,"name":"Beedrill","types":["bug","poison"],"stats":{"hp":65,"atk":80,"def":40,"spa":45,"spd":80,"spe":75},"pve":{"tier":"C","score":51.2,"role":"physical","priority":["atk","spe"],"natures":["Adamant","Lonely","Naughty"],"moves":["Pin Missile","Twineedle","Poison Sting","Fury Attack"],"fillers":["Fury Attack"],"alts":[{"name":"Agility","reason":"reforço"},{"name":"Harden","reason":"reforço"},{"name":"Pursuit","reason":"cobertura"},{"name":"Rage","reason":"cobertura"}],"note":"XP e ₽ por hora em hunts viáveis até o Nv. 300, em faixas de 25 níveis.","targets":[{"types":["ground","psychic"]},{"types":["grass","dark"]},{"types":["grass"]}]},"pvp":{"tier":"C","score":40.3,"role":"physical","priority":["atk","hp","def","spd"],"natures":["Adamant","Impish","Careful"],"moves":["Twineedle","Pursuit","Harden","Agility"],"note":"Duelo de referência: 45,8/100 (perfil físico). Gen 3: ZU; set \"Choice Band\" com 1/4 golpes por nível (faltam Sludge Bomb, Hidden Power Bug / Hidden Power Rock, Brick Break).","smogon":{"tier":"ZU","covered":1,"slots":4}},"boss":{"tier":"D","score":24.9,"role":"physical","priority":["atk","spe"],"natures":["Adamant","Lonely","Naughty"],"moves":["Twineedle","Cut","Pin Missile","Agility"],"note":"Dano estimado por segundo contra um alvo só (boss): 61,3, com golpe de reforço mantido ativo."},"general":{"tier":"C","score":38.8}},
      "18": {"id":18,"name":"Pidgeot","types":["normal","flying"],"stats":{"hp":83,"atk":80,"def":75,"spa":70,"spd":70,"spe":91},"pve":{"tier":"C","score":55.6,"role":"mixed","priority":["atk","spa","spe"],"natures":["Hasty","Naive","Mild"],"moves":["Wing Attack","Quick Attack","Fly","Agility"],"fillers":["Agility"],"alts":[{"name":"Sand-Attack","reason":"utilidade"}],"note":"XP e ₽ por hora em hunts viáveis até o Nv. 300, em faixas de 25 níveis.","targets":[{"types":["bug","flying"]},{"types":["grass"]},{"types":["bug","water"]}]},"pvp":{"tier":"B","score":57.2,"role":"mixed","priority":["atk","spa","hp","spd"],"natures":["Lonely","Mild","Naughty"],"moves":["Quick Attack","Swift","Agility","Fly"],"note":"Duelo de referência: 64,6/100 (perfil misto). Gen 3: NU; set \"All-out Attacker\" com 1/4 golpes por nível (faltam Double-Edge, Aerial Ace / Hidden Power Flying, Hidden Power Ground / Return / Toxic / Facade).","smogon":{"tier":"NU","covered":1,"slots":4}},"boss":{"tier":"B","score":38.9,"role":"physical","priority":["atk"],"natures":["Brave","Adamant","Lonely"],"moves":["Quick Attack","Wing Attack","Tackle","Agility"],"note":"Dano estimado por segundo contra um alvo só (boss): 95,6, com golpe de reforço mantido ativo."},"general":{"tier":"C","score":50.6}},
      "20": {"id":20,"name":"Raticate","types":["normal"],"stats":{"hp":55,"atk":81,"def":60,"spa":50,"spd":70,"spe":97},"pve":{"tier":"C","score":50.1,"role":"physical","priority":["atk"],"natures":["Adamant","Lonely","Naughty"],"moves":["Quick Attack","Hyper Fang","Pursuit","Strength"],"note":"XP e ₽ por hora em hunts viáveis até o Nv. 300, em faixas de 25 níveis.","targets":[{"types":["ground","dragon"]},{"types":["bug","ghost"]},{"types":["water"]}]},"pvp":{"tier":"C","score":49.1,"role":"physical","priority":["atk","hp","def"],"natures":["Impish","Careful","Adamant"],"moves":["Quick Attack","Hyper Fang","Pursuit","Super Fang"],"note":"Duelo de referência: 54,2/100 (perfil físico). Gen 3: NU; set \"Choice Band\" com 1/4 golpes por nível (faltam Double-Edge / Return, Shadow Ball, Hidden Power Ground).","smogon":{"tier":"NU","covered":1,"slots":4}},"boss":{"tier":"B","score":41.6,"role":"physical","priority":["atk","spe"],"natures":["Adamant","Lonely","Naughty"],"moves":["Quick Attack","Tackle","Hyper Fang","Strength"],"note":"Dano estimado por segundo contra um alvo só (boss): 102,3."},"general":{"tier":"C","score":46.9}},
      "22": {"id":22,"name":"Fearow","types":["normal","flying"],"stats":{"hp":65,"atk":90,"def":65,"spa":61,"spd":61,"spe":100},"pve":{"tier":"A","score":73.4,"role":"physical","priority":["atk","spe"],"natures":["Adamant","Lonely","Naughty"],"moves":["Drill Peck","Fury Attack","Aerial Ace","Fly"],"fillers":["Fury Attack"],"alts":[{"name":"Agility","reason":"reforço"},{"name":"Pursuit","reason":"cobertura"},{"name":"Astonish","reason":"cobertura","machine":"Mini"},{"name":"Peck","reason":"dano"}],"note":"XP e ₽ por hora em hunts viáveis até o Nv. 300, em faixas de 25 níveis.","targets":[{"types":["grass"]},{"types":["bug","flying"]},{"types":["bug","ghost"]}]},"pvp":{"tier":"B","score":57.6,"role":"physical","priority":["atk","hp","def","spd"],"natures":["Adamant","Brave","Impish"],"moves":["Drill Peck","Fury Attack","Leer","Agility"],"note":"Duelo de referência: 63,1/100 (perfil físico). Gen 3: RUBL; set \"Choice Band\" com 1/4 golpes por nível (faltam Quick Attack, Return, Hidden Power Ground).","smogon":{"tier":"RUBL","covered":1,"slots":4}},"boss":{"tier":"A","score":49.8,"role":"physical","priority":["atk","spe"],"natures":["Adamant","Lonely","Naughty"],"moves":["Drill Peck","Fury Attack","Aerial Ace","Agility"],"note":"Dano estimado por segundo contra um alvo só (boss): 122,4, com golpe de reforço mantido ativo."},"general":{"tier":"A","score":60.3}},
      "24": {"id":24,"name":"Arbok","types":["poison"],"stats":{"hp":60,"atk":85,"def":69,"spa":65,"spd":79,"spe":80},"pve":{"tier":"D","score":31.7,"role":"physical","priority":["atk","spe"],"natures":["Hasty","Jolly","Naive"],"moves":["Bite","Strength","Pursuit","Poison Sting"],"fillers":["Pursuit","Poison Sting"],"alts":[{"name":"Stockpile","reason":"reforço"},{"name":"Glare","reason":"utilidade"}],"note":"XP e ₽ por hora em hunts viáveis até o Nv. 300, em faixas de 25 níveis.","targets":[{"types":["bug","ghost"]},{"types":["psychic"]},{"types":["ground","psychic"]}]},"pvp":{"tier":"C","score":47.9,"role":"physical","priority":["atk","hp","spd"],"natures":["Careful","Gentle","Adamant"],"moves":["Bite","Strength","Glare","Screech"],"note":"Duelo de referência: 51,6/100 (perfil físico). Gen 3: PU; set \"Offensive\" com 2/4 golpes por nível (faltam Sludge Bomb, Earthquake).","smogon":{"tier":"PU","covered":2,"slots":4}},"boss":{"tier":"D","score":22.6,"role":"physical","priority":["atk","spe"],"natures":["Adamant","Lonely","Naughty"],"moves":["Bite","Strength","Pursuit","Wrap"],"fillers":["Wrap"],"alts":[{"name":"Stockpile","reason":"reforço"},{"name":"Poison Sting","reason":"cobertura"},{"name":"Glare","reason":"utilidade"}],"note":"Dano estimado por segundo contra um alvo só (boss): 55,6."},"general":{"tier":"D","score":34.1}},
      "26": {"id":26,"name":"Raichu","types":["electric"],"stats":{"hp":60,"atk":90,"def":55,"spa":90,"spd":80,"spe":100},"pve":{"tier":"S","score":86.4,"role":"special","priority":["spa","spe"],"natures":["Mild","Modest","Rash"],"moves":["Discharge","ThunderShock","Slam","Quick Attack"],"fillers":["ThunderShock","Slam","Quick Attack"],"alts":[{"name":"Double Team","reason":"reforço"},{"name":"Agility","reason":"reforço"},{"name":"Swift","reason":"cobertura","machine":"Mini"},{"name":"Strength","reason":"cobertura","machine":"HM"}],"note":"XP e ₽ por hora em hunts viáveis até o Nv. 300, em faixas de 25 níveis.","targets":[{"types":["water"]},{"types":["water","dark"]},{"types":["water","flying"]}]},"pvp":{"tier":"B","score":59.2,"role":"special","priority":["spa","hp","spd","def"],"natures":["Bold","Calm","Relaxed"],"moves":["Thunderbolt","Mud-Slap","Discharge","Light Screen"],"note":"Duelo de referência: 63,5/100 (perfil especial). Gen 3: RU; set \"Wish\" com 2/4 golpes por nível (faltam Hidden Power Grass / Hidden Power Ice, Wish).","smogon":{"tier":"RU","covered":2,"slots":4}},"boss":{"tier":"B","score":42.6,"role":"special","priority":["spa"],"natures":["Mild","Modest","Rash"],"moves":["ThunderShock","Thunderbolt","Discharge","Thunder"],"note":"Dano estimado por segundo contra um alvo só (boss): 104,7."},"general":{"tier":"A","score":62.7}},
      "28": {"id":28,"name":"Sandslash","types":["ground"],"stats":{"hp":75,"atk":100,"def":110,"spa":45,"spd":55,"spe":65},"pve":{"tier":"D","score":34.6,"role":"physical","priority":["atk","spe"],"natures":["Brave","Adamant","Lonely"],"moves":["Sand Tomb","Slash","Metal Claw","Poison Sting"],"note":"XP e ₽ por hora em hunts viáveis até o Nv. 300, em faixas de 25 níveis.","targets":[{"types":["bug","ghost"]},{"types":["water"]},{"types":["normal","flying"]}]},"pvp":{"tier":"D","score":34.2,"role":"physical","priority":["atk","hp","spd"],"natures":["Adamant","Naughty","Careful"],"moves":["Metal Claw","Slash","Sand-Attack","Defense Curl"],"note":"Duelo de referência: 36,4/100 (perfil físico). Gen 3: UU; set \"Swords Dance\" com 0/4 golpes por nível (faltam Earthquake, Rock Slide / Rapid Spin, Hidden Power Bug / Rapid Spin, Swords Dance).","smogon":{"tier":"UU","covered":0,"slots":4}},"boss":{"tier":"C","score":28.9,"role":"physical","priority":["atk","spe"],"natures":["Adamant","Lonely","Naughty"],"moves":["Metal Claw","Slash","Fury Swipes","Strength"],"fillers":["Fury Swipes"],"alts":[{"name":"Defense Curl","reason":"reforço"},{"name":"Sand Tomb","reason":"cobertura"},{"name":"Poison Sting","reason":"cobertura"},{"name":"Sand-Attack","reason":"utilidade"}],"note":"Dano estimado por segundo contra um alvo só (boss): 71,2."},"general":{"tier":"D","score":32.6}},
      "31": {"id":31,"name":"Nidoqueen","types":["poison","ground"],"stats":{"hp":90,"atk":82,"def":87,"spa":75,"spd":85,"spe":76},"pve":{"tier":"C","score":44.3,"role":"mixed","priority":["spa","atk","spe"],"natures":["Mild","Rash","Hasty"],"moves":["Surf","Body Slam","Bite","Crunch"],"note":"XP e ₽ por hora em hunts viáveis até o Nv. 300, em faixas de 25 níveis.","targets":[{"types":["ghost"]},{"types":["bug","ghost"]},{"types":["ground","psychic"]}]},"pvp":{"tier":"B","score":54.3,"role":"physical","priority":["atk","hp","spe","def"],"natures":["Jolly","Impish","Hasty"],"moves":["Tail Whip","Body Slam","Crunch","Surf"],"note":"Duelo de referência: 61,1/100 (perfil físico). Gen 3: UU; set \"Standard\" com 0/4 golpes por nível (faltam Earthquake, Shadow Ball, Sludge Bomb, Ice Beam).","smogon":{"tier":"UU","covered":0,"slots":4}},"boss":{"tier":"C","score":29.1,"role":"physical","priority":["atk","spe"],"natures":["Adamant","Lonely","Naughty"],"moves":["Body Slam","Crunch","Strength","Double Kick"],"fillers":["Double Kick"],"alts":[{"name":"Surf","reason":"cobertura","machine":"HM"},{"name":"Poison Sting","reason":"cobertura"},{"name":"Flatter","reason":"utilidade"},{"name":"Bite","reason":"dano"}],"note":"Dano estimado por segundo contra um alvo só (boss): 71,7."},"general":{"tier":"C","score":42.6}},
      "34": {"id":34,"name":"Nidoking","types":["poison","ground"],"stats":{"hp":81,"atk":92,"def":77,"spa":85,"spd":75,"spe":85},"pve":{"tier":"D","score":21.7,"role":"mixed","priority":["spa","atk","spe"],"natures":["Hasty","Naive","Mild"],"moves":["Surf","Poison Sting","Peck","Thrash"],"note":"XP e ₽ por hora em hunts viáveis até o Nv. 300, em faixas de 25 níveis.","targets":[{"types":["bug","ghost"]},{"types":["bug"]},{"types":["normal"]}]},"pvp":{"tier":"C","score":44.8,"role":"physical","priority":["atk","hp","def","spd"],"natures":["Brave","Impish","Careful"],"moves":["Thrash","Double Kick","Horn Attack","Poison Sting"],"fillers":["Poison Sting"],"alts":[{"name":"Peck","reason":"cobertura"},{"name":"Surf","reason":"cobertura","machine":"HM"},{"name":"Fury Attack","reason":"dano"},{"name":"Strength","reason":"dano","machine":"HM"}],"note":"Duelo de referência: 49,1/100 (perfil físico). Gen 3: UU; set \"Standard\" com 0/4 golpes por nível (faltam Earthquake, Megahorn, Shadow Ball, Ice Beam).","smogon":{"tier":"UU","covered":0,"slots":4}},"boss":{"tier":"B","score":37.2,"role":"physical","priority":["atk"],"natures":["Brave","Adamant","Lonely"],"moves":["Thrash","Double Kick","Horn Attack","Fury Attack"],"fillers":["Double Kick","Horn Attack","Fury Attack"],"alts":[{"name":"Surf","reason":"cobertura","machine":"HM"},{"name":"Confusion","reason":"cobertura","machine":"Mini"},{"name":"Flatter","reason":"utilidade"},{"name":"Strength","reason":"dano","machine":"HM"}],"note":"Dano estimado por segundo contra um alvo só (boss): 91,4."},"general":{"tier":"D","score":34.6}},
      "36": {"id":36,"name":"Clefable","types":["fairy"],"stats":{"hp":95,"atk":70,"def":73,"spa":85,"spd":90,"spe":60},"pve":{"tier":"C","score":43.9,"role":"special","priority":["spa"],"natures":["Mild","Modest","Rash"],"moves":["Moonblast","Disarming Voice","Moonlight","Minimize"],"fillers":["Moonlight","Minimize"],"alts":[{"name":"Defense Curl","reason":"reforço"},{"name":"Cosmic Power","reason":"reforço"},{"name":"Light Screen","reason":"utilidade"},{"name":"Sing","reason":"utilidade"}],"note":"XP e ₽ por hora em hunts viáveis até o Nv. 300, em faixas de 25 níveis.","targets":[{"types":["ground","dragon"]},{"types":["bug","ghost"]},{"types":["grass","dark"]}]},"pvp":{"tier":"A","score":71.4,"role":"special","priority":["spa","hp","def"],"natures":["Quiet","Mild","Sassy"],"moves":["Moonblast","Cosmic Power","Mud-Slap","Moonlight"],"note":"Duelo de referência: 79,3/100 (perfil especial). Gen 3: RU; set \"Cosmic Power Staller\" com 2/4 golpes por nível (faltam Rest, Seismic Toss).","smogon":{"tier":"RU","covered":2,"slots":4}},"boss":{"tier":"C","score":27.4,"role":"special","priority":["spa"],"natures":["Quiet","Mild","Modest"],"moves":["Moonblast","Disarming Voice","Mud-Slap","Moonlight"],"fillers":["Moonlight"],"alts":[{"name":"Minimize","reason":"reforço"},{"name":"Defense Curl","reason":"reforço"},{"name":"Light Screen","reason":"utilidade"},{"name":"Sing","reason":"utilidade"}],"note":"Dano estimado por segundo contra um alvo só (boss): 67,3."},"general":{"tier":"C","score":47.6}},
      "38": {"id":38,"name":"Ninetales","types":["fire"],"stats":{"hp":73,"atk":76,"def":75,"spa":81,"spd":100,"spe":100},"pve":{"tier":"B","score":63.8,"role":"special","priority":["spa"],"natures":["Mild","Modest","Quiet"],"moves":["Flamethrower","Ember","Quick Attack","Fire Spin"],"fillers":["Quick Attack","Fire Spin"],"alts":[{"name":"Swift","reason":"cobertura","machine":"Mini"},{"name":"Confuse Ray","reason":"utilidade"},{"name":"Will-O-Wisp","reason":"utilidade"}],"note":"XP e ₽ por hora em hunts viáveis até o Nv. 300, em faixas de 25 níveis.","targets":[{"types":["steel","fairy"]},{"types":["ice"]},{"types":["bug","ghost"]}]},"pvp":{"tier":"B","score":59,"role":"special","priority":["spa","hp","spd","def"],"natures":["Modest","Rash","Calm"],"moves":["Ember","Flamethrower","Quick Attack","Confuse Ray"],"note":"Duelo de referência: 63,1/100 (perfil especial). Gen 3: RU; set \"Grudge\" com 2/4 golpes por nível (faltam Fire Blast, Hidden Power Grass / Substitute).","smogon":{"tier":"RU","covered":2,"slots":4}},"boss":{"tier":"C","score":35.1,"role":"special","priority":["spa"],"natures":["Mild","Rash","Quiet"],"moves":["Ember","Flamethrower","Quick Attack","Confuse Ray"],"fillers":["Confuse Ray"],"alts":[{"name":"Will-O-Wisp","reason":"utilidade"}],"note":"Dano estimado por segundo contra um alvo só (boss): 86,4."},"general":{"tier":"B","score":52.6}},
      "40": {"id":40,"name":"Wigglytuff","types":["normal","fairy"],"stats":{"hp":140,"atk":70,"def":45,"spa":75,"spd":50,"spe":45},"pve":{"tier":"C","score":51.7,"role":"physical","priority":["atk","spe","spa"],"natures":["Lonely","Naughty","Adamant"],"moves":["Double-Edge","Body Slam","Play Rough","Disarming Voice"],"note":"XP e ₽ por hora em hunts viáveis até o Nv. 300, em faixas de 25 níveis.","targets":[{"types":["ground","dragon"]},{"types":["bug","ghost"]},{"types":["water"]}]},"pvp":{"tier":"C","score":53.2,"role":"physical","priority":["atk","hp"],"natures":["Adamant","Brave","Impish"],"moves":["Body Slam","Disarming Voice","Play Rough","Rest"],"note":"Duelo de referência: 61,2/100 (perfil físico). Gen 3: PU; set \"Offensive Sub\" com 1/4 golpes por nível (faltam Shadow Ball, Substitute, Seismic Toss / Focus Punch / Fire Blast).","smogon":{"tier":"PU","covered":1,"slots":4}},"boss":{"tier":"B","score":38.3,"role":"physical","priority":["atk","spe"],"natures":["Lonely","Naughty","Brave"],"moves":["Double-Edge","Body Slam","Hyper Voice","Rest"],"fillers":["Rest"],"alts":[{"name":"Defense Curl","reason":"reforço"},{"name":"Sing","reason":"utilidade"},{"name":"Sweet Kiss","reason":"utilidade"}],"note":"Dano estimado por segundo contra um alvo só (boss): 94,2."},"general":{"tier":"C","score":47.7}},
      "45": {"id":45,"name":"Vileplume","types":["grass","poison"],"stats":{"hp":75,"atk":80,"def":85,"spa":100,"spd":90,"spe":50},"pve":{"tier":"C","score":53.2,"role":"special","priority":["spa"],"natures":["Mild","Modest","Rash"],"moves":["Energy Ball","Moonblast","Acid","Mega Drain"],"note":"XP e ₽ por hora em hunts viáveis até o Nv. 300, em faixas de 25 níveis.","targets":[{"types":["water"]},{"types":["water","dark"]},{"types":["grass"]}]},"pvp":{"tier":"S","score":75.7,"role":"special","priority":["spa","def","hp","spd"],"natures":["Lax","Bold","Sassy"],"moves":["Petal Dance","Stun Spore","Moonlight","Sleep Powder"],"note":"Duelo de referência: 80,9/100 (perfil especial). Gen 3: UU; set \"Cleric\" com 3/4 golpes por nível (faltam Sludge Bomb / Hidden Power Grass).","smogon":{"tier":"UU","covered":3,"slots":4}},"boss":{"tier":"A","score":47.6,"role":"special","priority":["spa"],"natures":["Mild","Modest","Rash"],"moves":["Petal Dance","Moonblast","Mega Drain","Acid"],"fillers":["Moonblast","Mega Drain","Acid"],"alts":[{"name":"Moonlight","reason":"cura"},{"name":"Stun Spore","reason":"utilidade"},{"name":"Sleep Powder","reason":"utilidade"}],"note":"Dano estimado por segundo contra um alvo só (boss): 117."},"general":{"tier":"B","score":58.8}},
      "47": {"id":47,"name":"Parasect","types":["bug","grass"],"stats":{"hp":60,"atk":95,"def":80,"spa":60,"spd":80,"spe":30},"pve":{"tier":"D","score":30,"role":"physical","priority":["atk","spe"],"natures":["Hasty","Jolly","Naive"],"moves":["Slash","Pursuit","Leech Life","Scratch"],"fillers":["Scratch"],"alts":[{"name":"Growth","reason":"reforço"},{"name":"Stun Spore","reason":"utilidade"},{"name":"Spore","reason":"utilidade"},{"name":"Rock Smash","reason":"cobertura","machine":"HM"}],"note":"XP e ₽ por hora em hunts viáveis até o Nv. 300, em faixas de 25 níveis.","targets":[{"types":["bug","ghost"]},{"types":["psychic"]},{"types":["water","grass"]}]},"pvp":{"tier":"D","score":17.9,"role":"physical","priority":["atk"],"natures":["Adamant","Lonely","Naughty"],"moves":["Slash","Spore","Pursuit","Stun Spore"],"note":"Duelo de referência: 16,7/100 (perfil físico). Gen 3: ZU; set \"Special Attacker\" com 3/4 golpes por nível (faltam Hidden Power Ice / Hidden Power Fire).","smogon":{"tier":"ZU","covered":3,"slots":4}},"boss":{"tier":"D","score":21.3,"role":"physical","priority":["atk"],"natures":["Adamant","Lonely","Naughty"],"moves":["Slash","Growth","Stun Spore","Spore"],"fillers":["Stun Spore","Spore"],"alts":[{"name":"Cut","reason":"dano","machine":"HM"},{"name":"Pursuit","reason":"cobertura","machine":"Mini"},{"name":"Scratch","reason":"dano"}],"note":"Dano estimado por segundo contra um alvo só (boss): 52,3, com golpe de reforço mantido ativo."},"general":{"tier":"D","score":23.1}},
      "49": {"id":49,"name":"Venomoth","types":["bug","poison"],"stats":{"hp":70,"atk":65,"def":60,"spa":90,"spd":75,"spe":90},"pve":{"tier":"D","score":36.6,"role":"special","priority":["spa"],"natures":["Mild","Modest","Rash"],"moves":["Swift","Psychic","Psybeam","Silver Wind"],"note":"XP e ₽ por hora em hunts viáveis até o Nv. 300, em faixas de 25 níveis.","targets":[{"types":["bug","ghost"]},{"types":["bug","ground"]},{"types":["ice","ground"]}]},"pvp":{"tier":"C","score":43.1,"role":"special","priority":["spa","hp","def"],"natures":["Modest","Rash","Bold"],"moves":["Psybeam","Stun Spore","Confusion","Swift"],"note":"Duelo de referência: 45,2/100 (perfil especial). Gen 3: NU; set \"Lead Support\" com 2/4 golpes por nível (faltam Baton Pass, Substitute).","smogon":{"tier":"NU","covered":2,"slots":4}},"boss":{"tier":"C","score":27.1,"role":"special","priority":["spa"],"natures":["Mild","Modest","Rash"],"moves":["Psybeam","Swift","Psychic","Silver Wind"],"note":"Dano estimado por segundo contra um alvo só (boss): 66,7."},"general":{"tier":"D","score":35.6}},
      "51": {"id":51,"name":"Dugtrio","types":["ground"],"stats":{"hp":35,"atk":80,"def":50,"spa":50,"spd":70,"spe":120},"pve":{"tier":"S","score":86.7,"role":"physical","priority":["atk"],"natures":["Brave","Adamant","Lonely"],"moves":["Earthquake","Dig","Slash","Sand-Attack"],"fillers":["Dig","Slash","Sand-Attack"],"alts":[{"name":"Cut","reason":"cobertura","machine":"HM"},{"name":"Sand Tomb","reason":"área"},{"name":"Scratch","reason":"cobertura"}],"note":"XP e ₽ por hora em hunts viáveis até o Nv. 300, em faixas de 25 níveis.","targets":[{"types":["steel","fairy"]},{"types":["electric"]},{"types":["fire","ground"]}]},"pvp":{"tier":"D","score":33.8,"role":"physical","priority":["atk","hp","def"],"natures":["Impish","Lax","Adamant"],"moves":["Slash","Sand-Attack","Earthquake","Dig"],"fillers":["Dig"],"alts":[{"name":"Rock Smash","reason":"cobertura","machine":"HM"}],"note":"Duelo de referência: 32,4/100 (perfil físico). Gen 3: UU (sem Arena Trap no jogo); set \"Choice Band\" com 1/4 golpes por nível (faltam Hidden Power Bug, Aerial Ace, Rock Slide / Beat Up / Sunny Day).","smogon":{"tier":"UU","covered":1,"slots":4}},"boss":{"tier":"C","score":32.6,"role":"physical","priority":["atk"],"natures":["Brave","Adamant","Lonely"],"moves":["Slash","Cut","Earthquake","Dig"],"note":"Dano estimado por segundo contra um alvo só (boss): 80,1."},"general":{"tier":"C","score":51}},
      "53": {"id":53,"name":"Persian","types":["normal"],"stats":{"hp":65,"atk":70,"def":60,"spa":65,"spd":65,"spe":115},"pve":{"tier":"C","score":45.2,"role":"physical","priority":["atk","spe"],"natures":["Brave","Adamant","Lonely"],"moves":["Slash","Bite","Faint Attack","Play Rough"],"note":"XP e ₽ por hora em hunts viáveis até o Nv. 300, em faixas de 25 níveis.","targets":[{"types":["ghost"]},{"types":["bug","ghost"]},{"types":["psychic"]}]},"pvp":{"tier":"C","score":43.5,"role":"physical","priority":["atk","spe"],"natures":["Jolly","Hasty","Naive"],"moves":["Slash","Screech","Play Rough","Fury Swipes"],"note":"Duelo de referência: 46,9/100 (perfil físico). Gen 3: RU; set \"Choice Band\" com 1/4 golpes por nível (faltam Return / Double-Edge, Hidden Power Ground / Hidden Power Fighting, Shadow Ball).","smogon":{"tier":"RU","covered":1,"slots":4}},"boss":{"tier":"C","score":32.7,"role":"mixed","priority":["atk","spa","spe"],"natures":["Brave","Lonely","Naughty"],"moves":["Slash","Swift","Fury Swipes","Play Rough"],"fillers":["Play Rough"],"alts":[{"name":"Bite","reason":"cobertura"},{"name":"Faint Attack","reason":"cobertura"},{"name":"Scratch","reason":"dano"},{"name":"Pay Day","reason":"dano"}],"note":"Dano estimado por segundo contra um alvo só (boss): 80,4."},"general":{"tier":"C","score":40.5}},
      "55": {"id":55,"name":"Golduck","types":["water"],"stats":{"hp":80,"atk":82,"def":78,"spa":95,"spd":80,"spe":85},"pve":{"tier":"B","score":61,"role":"special","priority":["spa"],"natures":["Mild","Modest","Quiet"],"moves":["Surf","Hydro Pump","Swift","Confusion"],"note":"XP e ₽ por hora em hunts viáveis até o Nv. 300, em faixas de 25 níveis.","targets":[{"types":["fire","ground"]},{"types":["ghost"]},{"types":["bug","ghost"]}]},"pvp":{"tier":"C","score":53.1,"role":"special","priority":["spa","hp"],"natures":["Modest","Bold","Quiet"],"moves":["Surf","Confusion","Hydro Pump","Mud-Slap"],"note":"Duelo de referência: 54,4/100 (perfil especial). Gen 3: UU; set \"Calm Mind\" com 2/4 golpes por nível (faltam Calm Mind, Psychic).","smogon":{"tier":"UU","covered":2,"slots":4}},"boss":{"tier":"C","score":34.3,"role":"special","priority":["spa"],"natures":["Mild","Modest","Rash"],"moves":["Surf","Swift","Confusion","Hydro Pump"],"note":"Dano estimado por segundo contra um alvo só (boss): 84,3."},"general":{"tier":"C","score":49.5}},
      "57": {"id":57,"name":"Primeape","types":["fighting"],"stats":{"hp":65,"atk":105,"def":60,"spa":60,"spd":70,"spe":95},"pve":{"tier":"B","score":70.5,"role":"physical","priority":["atk"],"natures":["Adamant","Lonely","Naughty"],"moves":["Karate Chop","Low Kick","Cross Chop","Leer"],"fillers":["Leer"],"alts":[{"name":"Strength","reason":"cobertura","machine":"HM"},{"name":"Fury Swipes","reason":"cobertura"},{"name":"Rock Smash","reason":"dano","machine":"HM"}],"note":"XP e ₽ por hora em hunts viáveis até o Nv. 300, em faixas de 25 níveis.","targets":[{"types":["ice"]},{"types":["water","dark"]},{"types":["grass","dark"]}]},"pvp":{"tier":"A","score":68.4,"role":"physical","priority":["atk","hp","def","spd"],"natures":["Adamant","Brave","Naughty"],"moves":["Thrash","Screech","Leer","Low Kick"],"note":"Duelo de referência: 77,5/100 (perfil físico). Gen 3: RU; set \"Choice Band\" com 1/4 golpes por nível (faltam Focus Punch / Earthquake, Rock Slide, Hidden Power Ghost / Hidden Power Flying).","smogon":{"tier":"RU","covered":1,"slots":4}},"boss":{"tier":"A","score":45.8,"role":"physical","priority":["atk"],"natures":["Adamant","Lonely","Naughty"],"moves":["Thrash","Karate Chop","Cross Chop","Leer"],"fillers":["Leer"],"alts":[{"name":"Low Kick","reason":"dano"},{"name":"Fury Swipes","reason":"dano"}],"note":"Dano estimado por segundo contra um alvo só (boss): 112,6."},"general":{"tier":"A","score":61.6}},
      "59": {"id":59,"name":"Arcanine","types":["fire"],"stats":{"hp":90,"atk":110,"def":80,"spa":100,"spd":80,"spe":95},"pve":{"tier":"A","score":75.7,"role":"mixed","priority":["spa","atk","spe"],"natures":["Mild","Rash","Hasty"],"moves":["Flamethrower","Flame Wheel","Ember","Play Rough"],"fillers":["Play Rough"],"alts":[{"name":"ExtremeSpeed","reason":"cobertura"},{"name":"Take Down","reason":"cobertura"},{"name":"Agility","reason":"reforço"}],"note":"XP e ₽ por hora em hunts viáveis até o Nv. 300, em faixas de 25 níveis.","targets":[{"types":["steel","fairy"]},{"types":["grass","dark"]},{"types":["grass"]}]},"pvp":{"tier":"A","score":73.3,"role":"physical","priority":["atk","hp","spd","spe"],"natures":["Jolly","Careful","Hasty"],"moves":["Flame Wheel","Bite","Play Rough","Agility"],"note":"Duelo de referência: 78,9/100 (perfil físico). Gen 3: UU; set \"Barkanine\" com 2/4 golpes por nível (faltam Howl, Hidden Power Fighting).","smogon":{"tier":"UU","covered":2,"slots":4}},"boss":{"tier":"A","score":51,"role":"mixed","priority":["atk","spa","spe"],"natures":["Lonely","Naughty","Brave"],"moves":["Flame Wheel","Bite","Flamethrower","Agility"],"note":"Dano estimado por segundo contra um alvo só (boss): 125,5, com golpe de reforço mantido ativo."},"general":{"tier":"A","score":66.7}},
      "62": {"id":62,"name":"Poliwrath","types":["water","fighting"],"stats":{"hp":90,"atk":85,"def":95,"spa":70,"spd":90,"spe":70},"pve":{"tier":"C","score":59.2,"role":"physical","priority":["atk","spe"],"natures":["Adamant","Lonely","Naughty"],"moves":["Submission","Waterfall","Dive","Body Slam"],"fillers":["Body Slam"],"alts":[{"name":"Belly Drum","reason":"reforço"},{"name":"Rain Dance","reason":"reforço"},{"name":"DoubleSlap","reason":"cobertura"},{"name":"Strength","reason":"cobertura","machine":"HM"}],"note":"XP e ₽ por hora em hunts viáveis até o Nv. 300, em faixas de 25 níveis.","targets":[{"types":["fire","ground"]},{"types":["ice"]},{"types":["bug","ghost"]}]},"pvp":{"tier":"B","score":54.4,"role":"physical","priority":["atk","hp","spd","def"],"natures":["Adamant","Lonely","Naughty"],"moves":["Body Slam","Waterfall","Rain Dance","Dive"],"note":"Duelo de referência: 60,3/100 (perfil físico). Gen 3: RU; set \"Belly Drum\" com 1/4 golpes por nível (faltam Substitute, Brick Break, Hidden Power Ghost / Hidden Power Rock / Return).","smogon":{"tier":"RU","covered":1,"slots":4}},"boss":{"tier":"C","score":36.2,"role":"physical","priority":["atk","spe"],"natures":["Adamant","Lonely","Naughty"],"moves":["Submission","Body Slam","Waterfall","Rain Dance"],"note":"Dano estimado por segundo contra um alvo só (boss): 89,1, com golpe de reforço mantido ativo."},"general":{"tier":"C","score":49.9}},
      "65": {"id":65,"name":"Alakazam","types":["psychic"],"stats":{"hp":55,"atk":50,"def":45,"spa":135,"spd":85,"spe":120},"pve":{"tier":"A","score":79,"role":"special","priority":["spa"],"natures":["Mild","Modest","Rash"],"moves":["Psychic","Psybeam","Confusion","Recover"],"fillers":["Psybeam","Confusion","Recover"],"alts":[{"name":"Calm Mind","reason":"reforço"},{"name":"Reflect","reason":"utilidade"},{"name":"Kinesis","reason":"utilidade"}],"note":"XP e ₽ por hora em hunts viáveis até o Nv. 300, em faixas de 25 níveis.","targets":[{"types":["ghost"]},{"types":["ice"]},{"types":["grass","fighting"]}]},"pvp":{"tier":"A","score":67.3,"role":"special","priority":["spa","hp","spd","def"],"natures":["Modest","Rash","Calm"],"moves":["Psybeam","Psychic","Confusion","Calm Mind"],"note":"Duelo de referência: 67,1/100 (perfil especial). Gen 3: UUBL; set \"Calm Mind Sweeper\" com 3/4 golpes por nível (faltam Fire Punch).","smogon":{"tier":"UUBL","covered":3,"slots":4}},"boss":{"tier":"S","score":62.2,"role":"special","priority":["spa"],"natures":["Mild","Modest","Rash"],"moves":["Psybeam","Psychic","Confusion","Calm Mind"],"note":"Dano estimado por segundo contra um alvo só (boss): 153, com golpe de reforço mantido ativo."},"general":{"tier":"S","score":69.5}},
      "68": {"id":68,"name":"Machamp","types":["fighting"],"stats":{"hp":90,"atk":130,"def":80,"spa":65,"spd":85,"spe":55},"pve":{"tier":"A","score":72.1,"role":"physical","priority":["atk"],"natures":["Adamant","Lonely","Naughty"],"moves":["Submission","DynamicPunch","Vital Throw","Cross Chop"],"note":"XP e ₽ por hora em hunts viáveis até o Nv. 300, em faixas de 25 níveis.","targets":[{"types":["ice"]},{"types":["water","dark"]},{"types":["ice","water"]}]},"pvp":{"tier":"B","score":57,"role":"physical","priority":["atk","hp","def","spd"],"natures":["Relaxed","Sassy","Brave"],"moves":["Strength","Vital Throw","Leer","Low Kick"],"note":"Duelo de referência: 61,3/100 (perfil físico). Gen 3: UUBL; set \"Bulk Up\" com 1/4 golpes por nível (faltam Bulk Up, Rock Slide, Hidden Power Ghost / Hidden Power Bug).","smogon":{"tier":"UUBL","covered":1,"slots":4}},"boss":{"tier":"A","score":46.2,"role":"physical","priority":["atk","spe"],"natures":["Adamant","Lonely","Naughty"],"moves":["Submission","Low Kick","Vital Throw","Cross Chop"],"note":"Dano estimado por segundo contra um alvo só (boss): 113,7."},"general":{"tier":"B","score":58.4}},
      "71": {"id":71,"name":"Victreebel","types":["grass","poison"],"stats":{"hp":80,"atk":105,"def":65,"spa":100,"spd":60,"spe":70},"pve":{"tier":"A","score":74.8,"role":"mixed","priority":["atk","spa"],"natures":["Lonely","Naughty","Gentle"],"moves":["Razor Leaf","Leaf Storm","Vine Whip","Growth"],"fillers":["Growth"],"alts":[{"name":"Sleep Powder","reason":"utilidade"},{"name":"Stun Spore","reason":"utilidade"},{"name":"Energy Ball","reason":"dano"}],"note":"XP e ₽ por hora em hunts viáveis até o Nv. 300, em faixas de 25 níveis.","targets":[{"types":["water"]},{"types":["water","ground"]},{"types":["ground"]}]},"pvp":{"tier":"C","score":51.2,"role":"mixed","priority":["atk","spa","hp","def"],"natures":["Gentle","Lax","Mild"],"moves":["Power Whip","Energy Ball","Razor Leaf","Growth"],"note":"Duelo de referência: 56,1/100 (perfil misto). Gen 3: RU; set \"Swords Dance\" com 1/4 golpes por nível (faltam Swords Dance, Sludge Bomb, Hidden Power Ground).","smogon":{"tier":"RU","covered":1,"slots":4}},"boss":{"tier":"A","score":61.7,"role":"mixed","priority":["atk","spa","spe"],"natures":["Lonely","Naughty","Brave"],"moves":["Power Whip","Razor Leaf","Energy Ball","Growth"],"note":"Dano estimado por segundo contra um alvo só (boss): 151,9, com golpe de reforço mantido ativo."},"general":{"tier":"A","score":62.6}},
      "73": {"id":73,"name":"Tentacruel","types":["water","poison"],"stats":{"hp":80,"atk":70,"def":65,"spa":80,"spd":120,"spe":100},"pve":{"tier":"A","score":72.7,"role":"special","priority":["spa"],"natures":["Mild","Quiet","Rash"],"moves":["Surf","BubbleBeam","Waterfall","Hydro Pump"],"note":"XP e ₽ por hora em hunts viáveis até o Nv. 300, em faixas de 25 níveis.","targets":[{"types":["rock","bug"]},{"types":["fire","ground"]},{"types":["ghost"]}]},"pvp":{"tier":"B","score":62,"role":"mixed","priority":["spa","atk","hp","spe"],"natures":["Relaxed","Sassy","Quiet"],"moves":["Surf","BubbleBeam","Waterfall","Barrier"],"note":"Duelo de referência: 65/100 (perfil misto). Gen 3: UU; set \"Mirror Coat\" com 2/4 golpes por nível (faltam Giga Drain / Toxic, Mirror Coat).","smogon":{"tier":"UU","covered":2,"slots":4}},"boss":{"tier":"B","score":40.1,"role":"mixed","priority":["spa","atk","spe"],"natures":["Mild","Rash","Quiet"],"moves":["Surf","BubbleBeam","Acid","Waterfall"],"note":"Dano estimado por segundo contra um alvo só (boss): 98,6."},"general":{"tier":"B","score":58.3}},
      "76": {"id":76,"name":"Golem","types":["rock","ground"],"stats":{"hp":80,"atk":110,"def":130,"spa":55,"spd":65,"spe":45},"pve":{"tier":"S","score":85.9,"role":"physical","priority":["atk"],"natures":["Brave","Adamant","Lonely"],"moves":["Earthquake","Rock Throw","Rock Blast","Rollout"],"fillers":["Rock Blast"],"alts":[{"name":"Double-Edge","reason":"cobertura"},{"name":"Defense Curl","reason":"reforço"},{"name":"Tackle","reason":"cobertura"}],"note":"XP e ₽ por hora em hunts viáveis até o Nv. 300, em faixas de 25 níveis.","targets":[{"types":["steel","fairy"]},{"types":["electric"]},{"types":["psychic","fairy"]}]},"pvp":{"tier":"C","score":49.1,"role":"physical","priority":["atk","hp","def","spe"],"natures":["Adamant","Naughty","Jolly"],"moves":["Defense Curl","Rock Throw","Earthquake","Rock Blast"],"note":"Duelo de referência: 47,6/100 (perfil físico). Gen 3: UU; set \"Choice Band\" com 3/4 golpes por nível (faltam Rock Slide / Hidden Power Rock).","smogon":{"tier":"UU","covered":3,"slots":4}},"boss":{"tier":"B","score":38.9,"role":"physical","priority":["atk"],"natures":["Adamant","Brave","Lonely"],"moves":["Double-Edge","Earthquake","Rock Blast","Rock Throw"],"fillers":["Rock Throw"],"alts":[{"name":"Defense Curl","reason":"reforço"},{"name":"Strength","reason":"dano","machine":"HM"}],"note":"Dano estimado por segundo contra um alvo só (boss): 95,7."},"general":{"tier":"B","score":58}},
      "78": {"id":78,"name":"Rapidash","types":["fire"],"stats":{"hp":65,"atk":100,"def":70,"spa":80,"spd":80,"spe":105},"pve":{"tier":"D","score":37.7,"role":"physical","priority":["atk"],"natures":["Adamant","Lonely","Naughty"],"moves":["Stomp","Fury Attack","Agility","Tail Whip"],"fillers":["Agility","Tail Whip"],"alts":[{"name":"Bounce","reason":"área"},{"name":"Take Down","reason":"dano"},{"name":"Strength","reason":"dano","machine":"HM"}],"note":"XP e ₽ por hora em hunts viáveis até o Nv. 300, em faixas de 25 níveis.","targets":[{"types":["water"]},{"types":["psychic","fairy"]},{"types":["normal"]}]},"pvp":{"tier":"C","score":48.8,"role":"physical","priority":["atk","hp","spd"],"natures":["Adamant","Careful","Naughty"],"moves":["Strength","Tackle","Agility","Bounce"],"note":"Duelo de referência: 50,5/100 (perfil físico). Gen 3: RU; set \"Baton Pass\" com 2/4 golpes por nível (faltam Baton Pass, Hidden Power Grass / Hidden Power Ice).","smogon":{"tier":"RU","covered":2,"slots":4}},"boss":{"tier":"C","score":35.7,"role":"physical","priority":["atk"],"natures":["Adamant","Lonely","Naughty"],"moves":["Take Down","Strength","Stomp","Bounce"],"note":"Dano estimado por segundo contra um alvo só (boss): 87,7."},"general":{"tier":"C","score":40.7}},
      "80": {"id":80,"name":"Slowbro","types":["water","psychic"],"stats":{"hp":95,"atk":75,"def":110,"spa":100,"spd":80,"spe":30},"pve":{"tier":"B","score":66.4,"role":"special","priority":["spa"],"natures":["Mild","Modest","Rash"],"moves":["Surf","Water Gun","Psychic","Confusion"],"fillers":["Confusion"],"alts":[{"name":"Curse","reason":"reforço"},{"name":"Withdraw","reason":"reforço"},{"name":"Swift","reason":"cobertura","machine":"Mini"},{"name":"Yawn","reason":"utilidade"}],"note":"XP e ₽ por hora em hunts viáveis até o Nv. 300, em faixas de 25 níveis.","targets":[{"types":["ground","dragon"]},{"types":["ice"]},{"types":["bug","ghost"]}]},"pvp":{"tier":"A","score":66.3,"role":"special","priority":["spa","hp","spd","def"],"natures":["Calm","Bold","Relaxed"],"moves":["Surf","Water Gun","Psychic","Yawn"],"note":"Duelo de referência: 70,3/100 (perfil especial). Gen 3: UUBL; set \"Defensive\" com 2/4 golpes por nível (faltam Rest, Calm Mind / Thunder Wave).","smogon":{"tier":"UUBL","covered":2,"slots":4}},"boss":{"tier":"C","score":32.8,"role":"special","priority":["spa","spe"],"natures":["Mild","Modest","Rash"],"moves":["Surf","Water Gun","Psychic","Confusion"],"note":"Dano estimado por segundo contra um alvo só (boss): 80,6."},"general":{"tier":"B","score":55.2}},
      "82": {"id":82,"name":"Magneton","types":["electric","steel"],"stats":{"hp":50,"atk":60,"def":95,"spa":120,"spd":70,"spe":70},"pve":{"tier":"S","score":87.8,"role":"special","priority":["spa"],"natures":["Mild","Modest","Rash"],"moves":["Discharge","ThunderShock","Zap Cannon","Tri Attack"],"fillers":["ThunderShock","Zap Cannon","Tri Attack"],"alts":[{"name":"Swift","reason":"cobertura"},{"name":"Supersonic","reason":"utilidade"},{"name":"Thunder Wave","reason":"utilidade"}],"note":"XP e ₽ por hora em hunts viáveis até o Nv. 300, em faixas de 25 níveis.","targets":[{"types":["water","ice"]},{"types":["steel","fairy"]},{"types":["water","dark"]}]},"pvp":{"tier":"B","score":63.1,"role":"special","priority":["spa","hp","spd","def"],"natures":["Calm","Bold","Gentle"],"moves":["Discharge","ThunderShock","Tri Attack","Thunder Wave"],"note":"Duelo de referência: 68,7/100 (perfil especial). Gen 3: OU; set \"Trapper\" com 1/4 golpes por nível (faltam Thunderbolt, Hidden Power Fire / Hidden Power Grass, Protect / Substitute).","smogon":{"tier":"OU","covered":1,"slots":4}},"boss":{"tier":"C","score":36.7,"role":"special","priority":["spa","spe"],"natures":["Mild","Modest","Rash"],"moves":["ThunderShock","Discharge","Tri Attack","Zap Cannon"],"note":"Dano estimado por segundo contra um alvo só (boss): 90,2."},"general":{"tier":"A","score":62.5}},
      "83": {"id":83,"name":"Farfetch'd","types":["normal","flying"],"stats":{"hp":52,"atk":65,"def":55,"spa":58,"spd":62,"spe":60},"pve":{"tier":"D","score":35.7,"role":"mixed","priority":["atk","spa","spe"],"natures":["Hasty","Naive","Mild"],"moves":["Gust","Knock Off","Slash","Fly"],"fillers":["Knock Off"],"alts":[{"name":"Swords Dance","reason":"reforço"},{"name":"Agility","reason":"reforço"},{"name":"Fury Cutter","reason":"cobertura"},{"name":"Mud-Slap","reason":"cobertura","machine":"Mini"}],"note":"XP e ₽ por hora em hunts viáveis até o Nv. 300, em faixas de 25 níveis.","targets":[{"types":["bug","ghost"]},{"types":["bug","water"]},{"types":["normal"]}]},"pvp":{"tier":"C","score":39.2,"role":"mixed","priority":["atk","spa","hp","spd"],"natures":["Sassy","Gentle","Naughty"],"moves":["Slash","Agility","Swift","Mud-Slap"],"note":"Duelo de referência: 42,7/100 (perfil misto). Gen 3: ZU; set \"Knock Off\" com 4/4 golpes por nível.","smogon":{"tier":"ZU","covered":4,"slots":4}},"boss":{"tier":"A","score":48.1,"role":"physical","priority":["atk","spe"],"natures":["Adamant","Lonely","Naughty"],"moves":["Slash","Cut","Swords Dance","Agility"],"note":"Dano estimado por segundo contra um alvo só (boss): 118,4, com golpe de reforço mantido ativo."},"general":{"tier":"C","score":41}},
      "85": {"id":85,"name":"Dodrio","types":["normal","flying"],"stats":{"hp":60,"atk":110,"def":70,"spa":60,"spd":60,"spe":100},"pve":{"tier":"A","score":76.9,"role":"physical","priority":["atk"],"natures":["Adamant","Lonely","Naughty"],"moves":["Drill Peck","Peck","Fly","Fury Attack"],"fillers":["Fury Attack"],"alts":[{"name":"Agility","reason":"reforço"},{"name":"Pursuit","reason":"cobertura"},{"name":"Rage","reason":"cobertura"}],"note":"XP e ₽ por hora em hunts viáveis até o Nv. 300, em faixas de 25 níveis.","targets":[{"types":["grass"]},{"types":["grass","fighting"]},{"types":["fighting","psychic"]}]},"pvp":{"tier":"B","score":55.8,"role":"physical","priority":["atk","hp","spd"],"natures":["Adamant","Naughty","Careful"],"moves":["Drill Peck","Peck","Fury Attack","Agility"],"note":"Duelo de referência: 58,9/100 (perfil físico). Gen 3: UUBL; set \"Choice Band\" com 1/4 golpes por nível (faltam Return, Quick Attack, Hidden Power Ground / Hidden Power Fighting).","smogon":{"tier":"UUBL","covered":1,"slots":4}},"boss":{"tier":"A","score":50.6,"role":"physical","priority":["atk","spe"],"natures":["Adamant","Lonely","Naughty"],"moves":["Drill Peck","Peck","Fury Attack","Agility"],"note":"Dano estimado por segundo contra um alvo só (boss): 124,4, com golpe de reforço mantido ativo."},"general":{"tier":"A","score":61.1}},
      "87": {"id":87,"name":"Dewgong","types":["water","ice"],"stats":{"hp":90,"atk":70,"def":80,"spa":70,"spd":95,"spe":70},"pve":{"tier":"C","score":60.1,"role":"special","priority":["spa"],"natures":["Mild","Modest","Rash"],"moves":["Surf","Aurora Beam","Icy Wind","Ice Beam"],"note":"XP e ₽ por hora em hunts viáveis até o Nv. 300, em faixas de 25 níveis.","targets":[{"types":["ground","dragon"]},{"types":["dragon","flying"]},{"types":["ghost"]}]},"pvp":{"tier":"B","score":58.5,"role":"mixed","priority":["spa","atk","spe","hp"],"natures":["Hasty","Naive","Lax"],"moves":["Surf","Waterfall","Headbutt","Ice Beam"],"note":"Duelo de referência: 62,5/100 (perfil misto). Gen 3: NU; set \"Specially Defensive\" com 3/4 golpes por nível (faltam Sleep Talk).","smogon":{"tier":"NU","covered":3,"slots":4}},"boss":{"tier":"C","score":36.3,"role":"mixed","priority":["spa","atk"],"natures":["Mild","Rash","Quiet"],"moves":["Surf","Aurora Beam","Waterfall","Ice Beam"],"note":"Dano estimado por segundo contra um alvo só (boss): 89,3."},"general":{"tier":"B","score":51.6}},
      "89": {"id":89,"name":"Muk","types":["poison"],"stats":{"hp":105,"atk":105,"def":75,"spa":65,"spd":100,"spe":50},"pve":{"tier":"D","score":24.8,"role":"physical","priority":["atk"],"natures":["Adamant","Lonely","Naughty"],"moves":["Strength","Harden","Minimize","Acid Armor"],"fillers":["Harden","Minimize","Acid Armor"],"note":"XP e ₽ por hora em hunts viáveis até o Nv. 300, em faixas de 25 níveis.","targets":[{"types":["ground","dragon"]},{"types":["ice"]},{"types":["water"]}]},"pvp":{"tier":"C","score":48.8,"role":"physical","priority":["atk","hp","def","spe"],"natures":["Adamant","Impish","Jolly"],"moves":["Pound","Strength","Acid Armor","Screech"],"note":"Duelo de referência: 52,1/100 (perfil físico). Gen 3: UU; set \"Standard\" com 1/4 golpes por nível (faltam Ice Punch, Explosion, Hidden Power Ghost / Hidden Power Grass).","smogon":{"tier":"UU","covered":1,"slots":4}},"boss":{"tier":"D","score":19.8,"role":"physical","priority":["atk","spe"],"natures":["Adamant","Lonely","Naughty"],"moves":["Pound","Strength","Harden","Minimize"],"fillers":["Harden","Minimize"],"alts":[{"name":"Acid Armor","reason":"reforço"},{"name":"Rock Smash","reason":"cobertura","machine":"HM"}],"note":"Dano estimado por segundo contra um alvo só (boss): 48,8."},"general":{"tier":"D","score":31.1}},
      "91": {"id":91,"name":"Cloyster","types":["water","ice"],"stats":{"hp":50,"atk":95,"def":180,"spa":85,"spd":45,"spe":70},"pve":{"tier":"B","score":69.4,"role":"special","priority":["spa","spe"],"natures":["Quiet","Mild","Rash"],"moves":["Surf","Aurora Beam","Ice Beam","Dive"],"fillers":["Ice Beam"],"alts":[{"name":"Spike Cannon","reason":"cobertura"},{"name":"Withdraw","reason":"reforço"},{"name":"Swift","reason":"cobertura","machine":"Mini"},{"name":"Protect","reason":"utilidade"}],"note":"XP e ₽ por hora em hunts viáveis até o Nv. 300, em faixas de 25 níveis.","targets":[{"types":["fire","ground"]},{"types":["bug","flying"]},{"types":["bug","ghost"]}]},"pvp":{"tier":"B","score":62.3,"role":"special","priority":["spa","hp","spd"],"natures":["Calm","Sassy","Modest"],"moves":["Surf","Aurora Beam","Ice Beam","Protect"],"note":"Duelo de referência: 61,3/100 (perfil especial). Gen 3: OU; set \"Spiker\" com 3/4 golpes por nível (faltam Explosion).","smogon":{"tier":"OU","covered":3,"slots":4}},"boss":{"tier":"B","score":38.7,"role":"special","priority":["spa"],"natures":["Mild","Rash","Modest"],"moves":["Surf","Aurora Beam","Spike Cannon","Ice Beam"],"note":"Dano estimado por segundo contra um alvo só (boss): 95,3."},"general":{"tier":"B","score":56.8}},
      "94": {"id":94,"name":"Gengar","types":["ghost","poison"],"stats":{"hp":60,"atk":65,"def":60,"spa":130,"spd":75,"spe":110},"pve":{"tier":"C","score":60,"role":"special","priority":["spa","spe"],"natures":["Hasty","Naive","Timid"],"moves":["Sludge Bomb","Shadow Ball","Dark Pulse","Curse"],"fillers":["Curse"],"alts":[{"name":"Hypnosis","reason":"utilidade"},{"name":"Confuse Ray","reason":"utilidade"}],"note":"XP e ₽ por hora em hunts viáveis até o Nv. 300, em faixas de 25 níveis.","targets":[{"types":["grass"]},{"types":["bug","ghost"]},{"types":["bug"]}]},"pvp":{"tier":"A","score":72.8,"role":"special","priority":["spa","spe","hp"],"natures":["Timid","Modest","Rash"],"moves":["Shadow Ball","Dream Eater","Hypnosis","Sludge Bomb"],"note":"Duelo de referência: 71,9/100 (perfil especial). Gen 3: OU; set \"Utility\" com 3/4 golpes por nível (faltam Ice Punch / Taunt / Explosion / Focus Punch).","smogon":{"tier":"OU","covered":3,"slots":4}},"boss":{"tier":"A","score":46.4,"role":"special","priority":["spa","spe"],"natures":["Mild","Modest","Quiet"],"moves":["Shadow Ball","Sludge Bomb","Dark Pulse","Curse"],"fillers":["Curse"],"alts":[{"name":"Hypnosis","reason":"utilidade"},{"name":"Confuse Ray","reason":"utilidade"}],"note":"Dano estimado por segundo contra um alvo só (boss): 114,2."},"general":{"tier":"B","score":59.7}},
      "97": {"id":97,"name":"Hypno","types":["psychic"],"stats":{"hp":85,"atk":73,"def":70,"spa":73,"spd":115,"spe":67},"pve":{"tier":"C","score":52.3,"role":"special","priority":["spa","spe"],"natures":["Hasty","Naive","Mild"],"moves":["Psychic","Meditate","Hypnosis","Poison Gas"],"fillers":["Meditate","Hypnosis","Poison Gas"],"note":"XP e ₽ por hora em hunts viáveis até o Nv. 300, em faixas de 25 níveis.","targets":[{"types":["ground","dragon"]},{"types":["bug","ghost"]},{"types":["water","flying"]}]},"pvp":{"tier":"D","score":35.3,"role":"mixed","priority":["atk","spa","hp"],"natures":["Lonely","Mild","Gentle"],"moves":["Pound","Headbutt","Psychic","Hypnosis"],"note":"Duelo de referência: 36,8/100 (perfil misto). Gen 3: RU; set \"Support\" com 1/4 golpes por nível (faltam Thunder Wave / Toxic, Wish, Reflect / Protect / Counter).","smogon":{"tier":"RU","covered":1,"slots":4}},"boss":{"tier":"D","score":25.2,"role":"mixed","priority":["atk","spa","spe"],"natures":["Lonely","Naughty","Mild"],"moves":["Pound","Headbutt","Psychic","Meditate"],"note":"Dano estimado por segundo contra um alvo só (boss): 62,1, com golpe de reforço mantido ativo."},"general":{"tier":"C","score":37.6}},
      "99": {"id":99,"name":"Kingler","types":["water"],"stats":{"hp":55,"atk":130,"def":115,"spa":50,"spd":50,"spe":75},"pve":{"tier":"B","score":68.3,"role":"physical","priority":["atk"],"natures":["Adamant","Lonely","Naughty"],"moves":["Crabhammer","Stomp","ViceGrip","Dive"],"note":"XP e ₽ por hora em hunts viáveis até o Nv. 300, em faixas de 25 níveis.","targets":[{"types":["ground","psychic"]},{"types":["ice"]},{"types":["water"]}]},"pvp":{"tier":"C","score":51.1,"role":"physical","priority":["atk","hp","def","spd"],"natures":["Impish","Adamant","Careful"],"moves":["Crabhammer","Strength","Protect","Dive"],"note":"Duelo de referência: 58,3/100 (perfil físico). Gen 3: PU; set \"Swords Dance\" com 1/4 golpes por nível (faltam Swords Dance, Double-Edge / Return, Hidden Power Ghost / Substitute).","smogon":{"tier":"PU","covered":1,"slots":4}},"boss":{"tier":"B","score":43.3,"role":"physical","priority":["atk"],"natures":["Adamant","Lonely","Naughty"],"moves":["Crabhammer","Strength","Stomp","Dive"],"note":"Dano estimado por segundo contra um alvo só (boss): 106,4."},"general":{"tier":"B","score":54.2}},
      "101": {"id":101,"name":"Electrode","types":["electric"],"stats":{"hp":60,"atk":50,"def":70,"spa":80,"spd":80,"spe":140},"pve":{"tier":"A","score":82.9,"role":"special","priority":["spa"],"natures":["Mild","Modest","Quiet"],"moves":["Discharge","Swift","Light Screen","Screech"],"fillers":["Swift","Light Screen","Screech"],"note":"XP e ₽ por hora em hunts viáveis até o Nv. 300, em faixas de 25 níveis.","targets":[{"types":["water"]},{"types":["water","dark"]},{"types":["water","flying"]}]},"pvp":{"tier":"D","score":32.3,"role":"special","priority":["spa","spe","hp","spd"],"natures":["Mild","Modest","Hasty"],"moves":["Discharge","Swift","SonicBoom","Light Screen"],"note":"Duelo de referência: 30,9/100 (perfil especial). Gen 3: UU; set \"Substitute\" com 1/4 golpes por nível (faltam Thunderbolt, Substitute, Hidden Power Ice / Toxic).","smogon":{"tier":"UU","covered":1,"slots":4}},"boss":{"tier":"D","score":17.2,"role":"special","priority":["spa"],"natures":["Mild","Modest","Quiet"],"moves":["Discharge","Swift","Light Screen","Screech"],"fillers":["Light Screen","Screech"],"note":"Dano estimado por segundo contra um alvo só (boss): 42,2."},"general":{"tier":"C","score":44.1}},
      "103": {"id":103,"name":"Exeggutor","types":["grass","psychic"],"stats":{"hp":95,"atk":95,"def":85,"spa":125,"spd":65,"spe":55},"pve":{"tier":"B","score":68.3,"role":"special","priority":["spa"],"natures":["Mild","Modest","Rash"],"moves":["SolarBeam","Energy Ball","Leaf Storm","Uproar"],"fillers":["Uproar"],"alts":[{"name":"Confusion","reason":"cobertura"},{"name":"Reflect","reason":"utilidade"},{"name":"Hypnosis","reason":"utilidade"}],"note":"XP e ₽ por hora em hunts viáveis até o Nv. 300, em faixas de 25 níveis.","targets":[{"types":["water"]},{"types":["ground","dragon"]},{"types":["water","ground"]}]},"pvp":{"tier":"B","score":56.4,"role":"special","priority":["spa","hp","spd","def"],"natures":["Modest","Mild","Rash"],"moves":["Energy Ball","Confusion","Stun Spore","Reflect"],"note":"Duelo de referência: 55,5/100 (perfil especial). Gen 3: UUBL; set \"Double Powder\" com 3/4 golpes por nível (faltam Explosion).","smogon":{"tier":"UUBL","covered":3,"slots":4}},"boss":{"tier":"A","score":47.8,"role":"special","priority":["spa"],"natures":["Mild","Modest","Rash"],"moves":["Energy Ball","SolarBeam","Confusion","Uproar"],"note":"Dano estimado por segundo contra um alvo só (boss): 117,6."},"general":{"tier":"B","score":57.5}},
      "105": {"id":105,"name":"Marowak","types":["ground"],"stats":{"hp":60,"atk":80,"def":110,"spa":50,"spd":80,"spe":45},"pve":{"tier":"C","score":58.4,"role":"physical","priority":["atk","spe"],"natures":["Adamant","Lonely","Naughty"],"moves":["Bone Club","Bonemerang","Bone Rush","Double-Edge"],"fillers":["Double-Edge"],"alts":[{"name":"Headbutt","reason":"cobertura"},{"name":"False Swipe","reason":"cobertura"}],"note":"XP e ₽ por hora em hunts viáveis até o Nv. 300, em faixas de 25 níveis.","targets":[{"types":["steel","fairy"]},{"types":["electric"]},{"types":["water"]}]},"pvp":{"tier":"C","score":48.8,"role":"physical","priority":["atk","hp","def","spd"],"natures":["Adamant","Naughty","Lonely"],"moves":["Bonemerang","Growl","Strength","Tail Whip"],"note":"Duelo de referência: 51,5/100 (perfil físico). Gen 3: NU (sem Thick Club (itens equipados não existem no jogo)); set \"Swords Dance\" com 2/4 golpes por nível (faltam Swords Dance, Rock Slide).","smogon":{"tier":"NU","covered":2,"slots":4}},"boss":{"tier":"C","score":35.3,"role":"physical","priority":["atk"],"natures":["Adamant","Lonely","Naughty"],"moves":["Thrash","Bonemerang","Bone Rush","Rage"],"fillers":["Rage"],"alts":[{"name":"Rock Smash","reason":"cobertura","machine":"HM"},{"name":"Double-Edge","reason":"dano"},{"name":"Bone Club","reason":"dano"}],"note":"Dano estimado por segundo contra um alvo só (boss): 86,9."},"general":{"tier":"C","score":47.5}},
      "106": {"id":106,"name":"Hitmonlee","types":["fighting"],"stats":{"hp":50,"atk":120,"def":53,"spa":35,"spd":110,"spe":87},"pve":{"tier":"B","score":66.9,"role":"physical","priority":["atk","spe"],"natures":["Hasty","Jolly","Naive"],"moves":["Rolling Kick","Jump Kick","Double Kick","Brick Break"],"fillers":["Rolling Kick","Brick Break"],"alts":[{"name":"Mega Kick","reason":"cobertura"},{"name":"Meditate","reason":"reforço"},{"name":"Tackle","reason":"cobertura"},{"name":"Hi Jump Kick","reason":"dano"}],"note":"XP e ₽ por hora em hunts viáveis até o Nv. 300, em faixas de 25 níveis.","targets":[{"types":["ice"]},{"types":["ice","water"]},{"types":["normal"]}]},"pvp":{"tier":"B","score":55,"role":"physical","priority":["atk","hp","spd","def"],"natures":["Careful","Sassy","Impish"],"moves":["Brick Break","Rolling Kick","Mega Kick","Tackle"],"fillers":["Tackle"],"alts":[{"name":"Rock Smash","reason":"dano","machine":"HM"},{"name":"Meditate","reason":"reforço"},{"name":"Hi Jump Kick","reason":"dano"}],"note":"Duelo de referência: 57,4/100 (perfil físico). Gen 3: UU; set \"Reversal\" com 2/4 golpes por nível (faltam Bulk Up / Focus Punch, Hidden Power Ghost).","smogon":{"tier":"UU","covered":2,"slots":4}},"boss":{"tier":"S","score":77.4,"role":"physical","priority":["atk","spe"],"natures":["Adamant","Lonely","Naughty"],"moves":["Meditate","Jump Kick","Hi Jump Kick","Brick Break"],"note":"Dano estimado por segundo contra um alvo só (boss): 190,3, com golpe de reforço mantido ativo."},"general":{"tier":"A","score":66.4}},
      "107": {"id":107,"name":"Hitmonchan","types":["fighting"],"stats":{"hp":50,"atk":105,"def":79,"spa":35,"spd":110,"spe":76},"pve":{"tier":"C","score":58.2,"role":"physical","priority":["atk"],"natures":["Adamant","Lonely","Naughty"],"moves":["Mach Punch","Sky Uppercut","Fire Punch","ThunderPunch"],"note":"XP e ₽ por hora em hunts viáveis até o Nv. 300, em faixas de 25 níveis.","targets":[{"types":["ice"]},{"types":["water"]},{"types":["normal"]}]},"pvp":{"tier":"B","score":60.5,"role":"physical","priority":["atk","hp","spd","def"],"natures":["Relaxed","Sassy","Careful"],"moves":["Mach Punch","Agility","Mega Punch","Ice Punch"],"note":"Duelo de referência: 66,9/100 (perfil físico). Gen 3: NU; set \"All-out Attacker\" com 2/4 golpes por nível (faltam Hidden Power Ghost / Hidden Power Flying / Rock Slide, Rock Slide / Earthquake / Bulk Up).","smogon":{"tier":"NU","covered":2,"slots":4}},"boss":{"tier":"A","score":51.5,"role":"physical","priority":["atk"],"natures":["Adamant","Lonely","Naughty"],"moves":["Mach Punch","Sky Uppercut","Comet Punch","Pursuit"],"fillers":["Comet Punch"],"alts":[{"name":"Tackle","reason":"cobertura"},{"name":"Detect","reason":"utilidade"},{"name":"Rock Smash","reason":"dano","machine":"HM"}],"note":"Dano estimado por segundo contra um alvo só (boss): 126,6."},"general":{"tier":"B","score":56.7}},
      "108": {"id":108,"name":"Lickitung","types":["normal"],"stats":{"hp":90,"atk":55,"def":75,"spa":60,"spd":75,"spe":30},"pve":{"tier":"D","score":28,"role":"mixed","priority":["spa","atk"],"natures":["Mild","Rash","Lonely"],"moves":["Surf","Stomp","Power Whip","Lick"],"note":"XP e ₽ por hora em hunts viáveis até o Nv. 300, em faixas de 25 níveis.","targets":[{"types":["bug","ghost"]},{"types":["bug","ground"]},{"types":["normal"]}]},"pvp":{"tier":"D","score":36.2,"role":"physical","priority":["atk","hp","spe"],"natures":["Jolly","Adamant","Brave"],"moves":["Screech","Strength","Power Whip","Defense Curl"],"note":"Duelo de referência: 40,4/100 (perfil físico). Gen 3: PU; set \"Bulky Support\" com 1/4 golpes por nível (faltam Wish, Protect, Seismic Toss).","smogon":{"tier":"PU","covered":1,"slots":4}},"boss":{"tier":"D","score":20.7,"role":"physical","priority":["atk","spe"],"natures":["Lonely","Naughty","Adamant"],"moves":["Lick","Strength","Stomp","Power Whip"],"fillers":["Lick","Power Whip"],"alts":[{"name":"Defense Curl","reason":"reforço"},{"name":"Surf","reason":"cobertura","machine":"HM"},{"name":"Knock Off","reason":"cobertura"},{"name":"Supersonic","reason":"utilidade"}],"note":"Dano estimado por segundo contra um alvo só (boss): 50,9."},"general":{"tier":"D","score":28.3}},
      "110": {"id":110,"name":"Weezing","types":["poison"],"stats":{"hp":65,"atk":90,"def":120,"spa":85,"spd":70,"spe":60},"pve":{"tier":"D","score":41.2,"role":"special","priority":["spa"],"natures":["Mild","Modest","Quiet"],"moves":["Sludge","Smog","Smokescreen","Poison Gas"],"fillers":["Smokescreen","Poison Gas"],"note":"XP e ₽ por hora em hunts viáveis até o Nv. 300, em faixas de 25 níveis.","targets":[{"types":["grass","dark"]},{"types":["bug","ghost"]},{"types":["grass"]}]},"pvp":{"tier":"D","score":26.5,"role":"physical","priority":["atk","hp","spe"],"natures":["Jolly","Naive","Adamant"],"moves":["Tackle","Poison Gas","Smog","Smokescreen"],"note":"Duelo de referência: 20,3/100 (perfil físico). Gen 3: UUBL; set \"Offensive\" com 2/4 golpes por nível (faltam Sludge Bomb, Flamethrower / Fire Blast).","smogon":{"tier":"UUBL","covered":2,"slots":4}},"boss":{"tier":"D","score":19,"role":"mixed","priority":["spa","atk","spe"],"natures":["Mild","Rash","Lonely"],"moves":["Sludge","Tackle","Smokescreen","Smog"],"fillers":["Smokescreen","Smog"],"note":"Dano estimado por segundo contra um alvo só (boss): 46,8."},"general":{"tier":"D","score":28.9}},
      "112": {"id":112,"name":"Rhydon","types":["ground","rock"],"stats":{"hp":105,"atk":130,"def":120,"spa":45,"spd":45,"spe":40},"pve":{"tier":"S","score":87.6,"role":"physical","priority":["atk"],"natures":["Adamant","Lonely","Naughty"],"moves":["Earthquake","Stomp","Horn Attack","Megahorn"],"fillers":["Horn Attack","Megahorn"],"alts":[{"name":"Rock Blast","reason":"cobertura"},{"name":"Rock Smash","reason":"cobertura","machine":"HM"},{"name":"Take Down","reason":"dano"},{"name":"Fury Attack","reason":"dano"}],"note":"XP e ₽ por hora em hunts viáveis até o Nv. 300, em faixas de 25 níveis.","targets":[{"types":["steel","fairy"]},{"types":["electric"]},{"types":["psychic","fairy"]}]},"pvp":{"tier":"B","score":58.7,"role":"physical","priority":["atk","hp","def","spe"],"natures":["Relaxed","Jolly","Brave"],"moves":["Stomp","Earthquake","Rock Blast","Tail Whip"],"note":"Duelo de referência: 58,4/100 (perfil físico). Gen 3: UUBL; set \"Choice Band\" com 3/4 golpes por nível (faltam Focus Punch / Double-Edge).","smogon":{"tier":"UUBL","covered":3,"slots":4}},"boss":{"tier":"B","score":41.9,"role":"physical","priority":["atk"],"natures":["Adamant","Lonely","Naughty"],"moves":["Strength","Earthquake","Rock Blast","Megahorn"],"note":"Dano estimado por segundo contra um alvo só (boss): 103."},"general":{"tier":"A","score":62.7}},
      "114": {"id":114,"name":"Tangela","types":["grass"],"stats":{"hp":65,"atk":55,"def":115,"spa":100,"spd":40,"spe":60},"pve":{"tier":"C","score":56.4,"role":"special","priority":["spa"],"natures":["Mild","Modest","Rash"],"moves":["Energy Ball","Absorb","Mega Drain","Growth"],"fillers":["Growth"],"alts":[{"name":"Sleep Powder","reason":"utilidade"},{"name":"Stun Spore","reason":"utilidade"}],"note":"XP e ₽ por hora em hunts viáveis até o Nv. 300, em faixas de 25 níveis.","targets":[{"types":["water","ground"]},{"types":["ground","psychic"]},{"types":["bug","ghost"]}]},"pvp":{"tier":"C","score":44.4,"role":"special","priority":["spa","hp","def"],"natures":["Modest","Bold","Quiet"],"moves":["Energy Ball","Stun Spore","Mega Drain","Confusion"],"note":"Duelo de referência: 49,5/100 (perfil especial). Gen 3: PU; set \"Physically Defensive\" com 2/4 golpes por nível (faltam Giga Drain / Hidden Power Grass, Leech Seed / Morning Sun).","smogon":{"tier":"PU","covered":2,"slots":4}},"boss":{"tier":"B","score":40.1,"role":"special","priority":["spa"],"natures":["Mild","Modest","Rash"],"moves":["Energy Ball","Growth","Mega Drain","Confusion"],"note":"Dano estimado por segundo contra um alvo só (boss): 98,6, com golpe de reforço mantido ativo."},"general":{"tier":"C","score":47}},
      "115": {"id":115,"name":"Kangaskhan","types":["normal"],"stats":{"hp":105,"atk":95,"def":80,"spa":40,"spd":80,"spe":90},"pve":{"tier":"C","score":60.3,"role":"physical","priority":["atk","spe"],"natures":["Adamant","Lonely","Naughty"],"moves":["Bite","Mega Punch","Strength","Dizzy Punch"],"note":"XP e ₽ por hora em hunts viáveis até o Nv. 300, em faixas de 25 níveis.","targets":[{"types":["ghost"]},{"types":["psychic"]},{"types":["psychic","fairy"]}]},"pvp":{"tier":"A","score":66.1,"role":"physical","priority":["atk","hp","def","spd"],"natures":["Impish","Relaxed","Brave"],"moves":["Mega Punch","Strength","Leer","Dizzy Punch"],"note":"Duelo de referência: 70,2/100 (perfil físico). Gen 3: UU; set \"Reversal\" com 2/4 golpes por nível (faltam Return, Shadow Ball).","smogon":{"tier":"UU","covered":2,"slots":4}},"boss":{"tier":"A","score":45.4,"role":"physical","priority":["atk","spe"],"natures":["Adamant","Lonely","Naughty"],"moves":["Mega Punch","Strength","Dizzy Punch","Comet Punch"],"note":"Dano estimado por segundo contra um alvo só (boss): 111,6."},"general":{"tier":"B","score":57.3}},
      "119": {"id":119,"name":"Seaking","types":["water"],"stats":{"hp":80,"atk":92,"def":65,"spa":65,"spd":80,"spe":68},"pve":{"tier":"C","score":59.7,"role":"physical","priority":["atk","spe"],"natures":["Hasty","Jolly","Naive"],"moves":["Waterfall","Dive","Horn Attack","Peck"],"note":"XP e ₽ por hora em hunts viáveis até o Nv. 300, em faixas de 25 níveis.","targets":[{"types":["ground","psychic"]},{"types":["bug","ghost"]},{"types":["ground"]}]},"pvp":{"tier":"C","score":52,"role":"physical","priority":["atk","hp","spd","def"],"natures":["Adamant","Brave","Lonely"],"moves":["Horn Attack","Waterfall","Agility","Tail Whip"],"note":"Duelo de referência: 57,1/100 (perfil físico). Gen 3: ZU; set \"Flail\" com 3/4 golpes por nível (faltam Substitute / Endure).","smogon":{"tier":"ZU","covered":3,"slots":4}},"boss":{"tier":"C","score":30.7,"role":"physical","priority":["atk","spe"],"natures":["Adamant","Lonely","Naughty"],"moves":["Horn Attack","Waterfall","Agility","Peck"],"note":"Dano estimado por segundo contra um alvo só (boss): 75,6, com golpe de reforço mantido ativo."},"general":{"tier":"C","score":47.5}},
      "121": {"id":121,"name":"Starmie","types":["water","psychic"],"stats":{"hp":60,"atk":75,"def":85,"spa":100,"spd":85,"spe":115},"pve":{"tier":"A","score":78.6,"role":"special","priority":["spa","spe"],"natures":["Quiet","Brave","Relaxed"],"moves":["Surf","BubbleBeam","Water Gun","Hydro Pump"],"note":"XP e ₽ por hora em hunts viáveis até o Nv. 300, em faixas de 25 níveis.","targets":[{"types":["fire","ground"]},{"types":["steel","rock"]},{"types":["bug","ghost"]}]},"pvp":{"tier":"S","score":73.4,"role":"special","priority":["spa","hp","def","spd"],"natures":["Bold","Calm","Modest"],"moves":["Surf","BubbleBeam","Water Gun","Recover"],"note":"Duelo de referência: 72,9/100 (perfil especial). Gen 3: OU; set \"Defensive\" com 3/4 golpes por nível (faltam Thunder Wave / Psychic / Thunderbolt / Ice Beam).","smogon":{"tier":"OU","covered":3,"slots":4}},"boss":{"tier":"B","score":43.6,"role":"special","priority":["spa"],"natures":["Mild","Modest","Rash"],"moves":["Surf","BubbleBeam","Water Gun","Hydro Pump"],"note":"Dano estimado por segundo contra um alvo só (boss): 107,2."},"general":{"tier":"A","score":65.2}},
      "122": {"id":122,"name":"Mr. Mime","types":["psychic","fairy"],"stats":{"hp":40,"atk":45,"def":65,"spa":100,"spd":120,"spe":90},"pve":{"tier":"S","score":87.9,"role":"special","priority":["spa","spe"],"natures":["Mild","Modest","Quiet"],"moves":["Dazzling Gleam","Psychic","Psybeam","Confusion"],"fillers":["Psybeam","Confusion"],"alts":[{"name":"Barrier","reason":"reforço"},{"name":"Meditate","reason":"reforço"},{"name":"Mud-Slap","reason":"cobertura","machine":"Mini"},{"name":"Light Screen","reason":"utilidade"}],"note":"XP e ₽ por hora em hunts viáveis até o Nv. 300, em faixas de 25 níveis.","targets":[{"types":["ground","dragon"]},{"types":["dragon"]},{"types":["ground"]}]},"pvp":{"tier":"B","score":55.3,"role":"special","priority":["spa","spe","hp","spd"],"natures":["Timid","Naive","Modest"],"moves":["Psybeam","Light Screen","Dazzling Gleam","Reflect"],"note":"Duelo de referência: 54,5/100 (perfil especial). Gen 3: RU; set \"Encore + Baton Pass\" com 4/4 golpes por nível.","smogon":{"tier":"RU","covered":4,"slots":4}},"boss":{"tier":"B","score":41.3,"role":"special","priority":["spa","spe"],"natures":["Mild","Modest","Rash"],"moves":["Psybeam","Psychic","Dazzling Gleam","Confusion"],"note":"Dano estimado por segundo contra um alvo só (boss): 101,7."},"general":{"tier":"A","score":61.5}},
      "124": {"id":124,"name":"Jynx","types":["ice","psychic"],"stats":{"hp":65,"atk":50,"def":35,"spa":115,"spd":95,"spe":95},"pve":{"tier":"A","score":77.7,"role":"special","priority":["spa"],"natures":["Mild","Modest","Quiet"],"moves":["Powder Snow","Psychic","Blizzard","Draining Kiss"],"fillers":["Draining Kiss"],"alts":[{"name":"Mud-Slap","reason":"cobertura","machine":"Mini"},{"name":"Lovely Kiss","reason":"utilidade"},{"name":"Sweet Kiss","reason":"utilidade"},{"name":"Confusion","reason":"dano"}],"note":"XP e ₽ por hora em hunts viáveis até o Nv. 300, em faixas de 25 níveis.","targets":[{"types":["ground","dragon"]},{"types":["dragon","flying"]},{"types":["normal","flying"]}]},"pvp":{"tier":"B","score":59.1,"role":"special","priority":["spa","hp","def","spd"],"natures":["Bold","Relaxed","Calm"],"moves":["Psychic","Lovely Kiss","Blizzard","Fake Tears"],"note":"Duelo de referência: 57,7/100 (perfil especial). Gen 3: UUBL; set \"Fake Tears\" com 3/4 golpes por nível (faltam Ice Beam).","smogon":{"tier":"UUBL","covered":3,"slots":4}},"boss":{"tier":"C","score":36.7,"role":"special","priority":["spa"],"natures":["Mild","Modest","Rash"],"moves":["Powder Snow","Psychic","Confusion","Draining Kiss"],"note":"Dano estimado por segundo contra um alvo só (boss): 90,2."},"general":{"tier":"B","score":57.8}},
      "125": {"id":125,"name":"Electabuzz","types":["electric"],"stats":{"hp":65,"atk":83,"def":57,"spa":95,"spd":85,"spe":105},"pve":{"tier":"S","score":86.2,"role":"special","priority":["spa"],"natures":["Mild","Quiet","Rash"],"moves":["Discharge","ThunderPunch","Swift","Quick Attack"],"fillers":["ThunderPunch","Swift","Quick Attack"],"alts":[{"name":"Karate Chop","reason":"cobertura","machine":"Mini"},{"name":"Strength","reason":"cobertura","machine":"HM"},{"name":"Light Screen","reason":"utilidade"}],"note":"XP e ₽ por hora em hunts viáveis até o Nv. 300, em faixas de 25 níveis.","targets":[{"types":["water"]},{"types":["water","dark"]},{"types":["water","flying"]}]},"pvp":{"tier":"B","score":62.6,"role":"special","priority":["spa","hp","spd","spe"],"natures":["Timid","Calm","Bold"],"moves":["Thunderbolt","Swift","Light Screen","Discharge"],"note":"Duelo de referência: 66,5/100 (perfil especial). Gen 3: UU; set \"Support\" com 2/4 golpes por nível (faltam Counter, Toxic / Ice Punch).","smogon":{"tier":"UU","covered":2,"slots":4}},"boss":{"tier":"A","score":44.6,"role":"mixed","priority":["spa","atk"],"natures":["Mild","Rash","Lonely"],"moves":["Thunderbolt","Karate Chop","ThunderPunch","Thunder"],"note":"Dano estimado por segundo contra um alvo só (boss): 109,8."},"general":{"tier":"A","score":64.5}},
      "126": {"id":126,"name":"Magmar","types":["fire"],"stats":{"hp":65,"atk":95,"def":57,"spa":100,"spd":85,"spe":93},"pve":{"tier":"S","score":85.5,"role":"special","priority":["spa","spe"],"natures":["Mild","Rash","Modest"],"moves":["Flamethrower","Ember","Fire Blast","Fire Punch"],"fillers":["Fire Punch"],"alts":[{"name":"Smog","reason":"área"},{"name":"Sunny Day","reason":"reforço"},{"name":"Karate Chop","reason":"cobertura","machine":"Mini"},{"name":"Strength","reason":"cobertura","machine":"HM"}],"note":"XP e ₽ por hora em hunts viáveis até o Nv. 300, em faixas de 25 níveis.","targets":[{"types":["ice"]},{"types":["steel","fairy"]},{"types":["grass"]}]},"pvp":{"tier":"C","score":53.7,"role":"mixed","priority":["spa","atk","hp","def"],"natures":["Relaxed","Mild","Lonely"],"moves":["Flamethrower","Ember","Fire Punch","Confuse Ray"],"note":"Duelo de referência: 59,3/100 (perfil misto). Gen 3: RU; set \"Mixed Attacker\" com 1/4 golpes por nível (faltam Thunder Punch, Hidden Power Grass, Focus Punch).","smogon":{"tier":"RU","covered":1,"slots":4}},"boss":{"tier":"A","score":46.9,"role":"mixed","priority":["atk","spa"],"natures":["Hasty","Naive","Lonely"],"moves":["Flamethrower","Fire Punch","Strength","Sunny Day"],"note":"Dano estimado por segundo contra um alvo só (boss): 115,4, com golpe de reforço mantido ativo."},"general":{"tier":"A","score":62}},
      "127": {"id":127,"name":"Pinsir","types":["bug"],"stats":{"hp":65,"atk":125,"def":100,"spa":55,"spd":70,"spe":85},"pve":{"tier":"C","score":54.5,"role":"physical","priority":["atk","spe"],"natures":["Hasty","Jolly","Naive"],"moves":["Submission","Brick Break","ViceGrip","Bind"],"fillers":["ViceGrip","Bind"],"alts":[{"name":"Harden","reason":"reforço"},{"name":"Swords Dance","reason":"reforço"},{"name":"Strength","reason":"cobertura","machine":"HM"},{"name":"Cut","reason":"cobertura","machine":"HM"}],"note":"XP e ₽ por hora em hunts viáveis até o Nv. 300, em faixas de 25 níveis.","targets":[{"types":["ice"]},{"types":["water","dark"]},{"types":["water"]}]},"pvp":{"tier":"B","score":61.5,"role":"physical","priority":["atk","hp","spd","def"],"natures":["Careful","Sassy","Impish"],"moves":["ViceGrip","Brick Break","Strength","Swords Dance"],"note":"Duelo de referência: 67,5/100 (perfil físico). Gen 3: UU; set \"Swords Dance\" com 1/4 golpes por nível (faltam Earthquake, Hidden Power Bug, Rock Slide).","smogon":{"tier":"UU","covered":1,"slots":4}},"boss":{"tier":"S","score":69.1,"role":"physical","priority":["atk","spe"],"natures":["Adamant","Lonely","Naughty"],"moves":["Submission","Swords Dance","Brick Break","Strength"],"note":"Dano estimado por segundo contra um alvo só (boss): 170,1, com golpe de reforço mantido ativo."},"general":{"tier":"A","score":61.7}},
      "128": {"id":128,"name":"Tauros","types":["normal"],"stats":{"hp":75,"atk":100,"def":95,"spa":40,"spd":70,"spe":110},"pve":{"tier":"B","score":64.8,"role":"physical","priority":["atk"],"natures":["Adamant","Lonely","Naughty"],"moves":["Horn Attack","Take Down","Strength","Pursuit"],"fillers":["Pursuit"],"alts":[{"name":"Rest","reason":"cura"},{"name":"Tackle","reason":"dano"},{"name":"Rage","reason":"dano"}],"note":"XP e ₽ por hora em hunts viáveis até o Nv. 300, em faixas de 25 níveis.","targets":[{"types":["ground","dragon"]},{"types":["water","dark"]},{"types":["water"]}]},"pvp":{"tier":"A","score":65.6,"role":"physical","priority":["atk","hp","spd","def"],"natures":["Careful","Sassy","Impish"],"moves":["Thrash","Horn Attack","Take Down","Pursuit"],"fillers":["Horn Attack","Pursuit"],"alts":[{"name":"Rock Smash","reason":"cobertura","machine":"HM"},{"name":"Strength","reason":"dano","machine":"HM"},{"name":"Tackle","reason":"dano"}],"note":"Duelo de referência: 73,9/100 (perfil físico). Gen 3: UUBL; set \"Choice Band\" com 0/4 golpes por nível (faltam Return, Earthquake, Hidden Power Ghost, Double-Edge).","smogon":{"tier":"UUBL","covered":0,"slots":4}},"boss":{"tier":"S","score":64.1,"role":"physical","priority":["atk"],"natures":["Adamant","Brave","Lonely"],"moves":["Thrash","Horn Attack","Take Down","Strength"],"fillers":["Horn Attack","Strength"],"alts":[{"name":"Rest","reason":"cura"},{"name":"Pursuit","reason":"cobertura"},{"name":"Rock Smash","reason":"cobertura","machine":"HM"},{"name":"Tackle","reason":"dano"}],"note":"Dano estimado por segundo contra um alvo só (boss): 157,7."},"general":{"tier":"A","score":64.8}},
      "130": {"id":130,"name":"Gyarados","types":["water","flying"],"stats":{"hp":95,"atk":125,"def":79,"spa":60,"spd":100,"spe":81},"pve":{"tier":"B","score":71.8,"role":"physical","priority":["atk","spe"],"natures":["Adamant","Lonely","Naughty"],"moves":["Bite","Waterfall","Dive","Strength"],"note":"XP e ₽ por hora em hunts viáveis até o Nv. 300, em faixas de 25 níveis.","targets":[{"types":["ground","psychic"]},{"types":["ghost"]},{"types":["bug","ghost"]}]},"pvp":{"tier":"S","score":75.5,"role":"physical","priority":["atk","hp","def","spd"],"natures":["Jolly","Relaxed","Sassy"],"moves":["Dragon Dance","Bite","Waterfall","Dive"],"note":"Duelo de referência: 82,2/100 (perfil físico). Gen 3: OU; set \"Standard\" com 1/4 golpes por nível (faltam Hidden Power Flying / Hidden Power Rock, Earthquake, Double-Edge / Taunt / Thunder Wave).","smogon":{"tier":"OU","covered":1,"slots":4}},"boss":{"tier":"S","score":62.4,"role":"physical","priority":["atk"],"natures":["Brave","Adamant","Lonely"],"moves":["Thrash","Bite","Dragon Dance","Leer"],"fillers":["Leer"],"alts":[{"name":"Waterfall","reason":"cobertura","machine":"HM"},{"name":"Dive","reason":"cobertura","machine":"HM"},{"name":"Strength","reason":"dano","machine":"HM"}],"note":"Dano estimado por segundo contra um alvo só (boss): 153,4, com golpe de reforço mantido ativo."},"general":{"tier":"S","score":69.9}},
      "131": {"id":131,"name":"Lapras","types":["water","ice"],"stats":{"hp":130,"atk":85,"def":80,"spa":85,"spd":95,"spe":60},"pve":{"tier":"B","score":69.9,"role":"special","priority":["spa"],"natures":["Quiet","Mild","Modest"],"moves":["Surf","Dive","Ice Beam","Hydro Pump"],"note":"XP e ₽ por hora em hunts viáveis até o Nv. 300, em faixas de 25 níveis.","targets":[{"types":["fire","ground"]},{"types":["ghost"]},{"types":["bug","ghost"]}]},"pvp":{"tier":"A","score":70.8,"role":"special","priority":["spa","hp","spd","def"],"natures":["Modest","Gentle","Lax"],"moves":["Surf","Body Slam","Ice Beam","Growl"],"note":"Duelo de referência: 75,8/100 (perfil especial). Gen 3: UU; set \"Offensive Utility\" com 2/4 golpes por nível (faltam Thunderbolt, Heal Bell / Roar).","smogon":{"tier":"UU","covered":2,"slots":4}},"boss":{"tier":"B","score":41.8,"role":"mixed","priority":["spa","atk"],"natures":["Brave","Quiet","Lonely"],"moves":["Surf","Waterfall","Rain Dance","Ice Beam"],"note":"Dano estimado por segundo contra um alvo só (boss): 102,8, com golpe de reforço mantido ativo."},"general":{"tier":"A","score":60.8}},
      "132": {"id":132,"name":"Ditto","types":["normal"],"stats":{"hp":48,"atk":48,"def":48,"spa":48,"spd":48,"spe":48},"pve":{"tier":"D","score":0,"role":"support","priority":["hp","def","spd"],"natures":[],"moves":[],"note":"Os golpes naturais não causam dano mensurável (Transform, Sketch, Counter ou Present), então a nota fica em zero."},"pvp":{"tier":"D","score":4.8,"role":"support","priority":["hp","def","spd"],"natures":[],"moves":[],"note":"Os golpes naturais não causam dano mensurável (Transform, Sketch, Counter ou Present), então a nota fica em zero.","smogon":{"tier":"ZU","covered":1,"slots":1}},"boss":{"tier":"D","score":0,"role":"support","priority":["hp","def","spd"],"natures":[],"moves":[],"note":"Os golpes naturais não causam dano mensurável (Transform, Sketch, Counter ou Present), então a nota fica em zero."},"general":{"tier":"D","score":1.6}},
      "134": {"id":134,"name":"Vaporeon","types":["water"],"stats":{"hp":130,"atk":65,"def":60,"spa":110,"spd":95,"spe":65},"pve":{"tier":"B","score":70.2,"role":"special","priority":["spa","spe"],"natures":["Hasty","Naive","Timid"],"moves":["Surf","Water Gun","Aurora Beam","Hydro Pump"],"note":"XP e ₽ por hora em hunts viáveis até o Nv. 300, em faixas de 25 níveis.","targets":[{"types":["fire","ground"]},{"types":["ghost"]},{"types":["bug","ghost"]}]},"pvp":{"tier":"A","score":67.4,"role":"special","priority":["spa","hp","spd","def"],"natures":["Modest","Calm","Timid"],"moves":["Surf","Acid Armor","Aurora Beam","Hydro Pump"],"note":"Duelo de referência: 70,9/100 (perfil especial). Gen 3: UUBL; set \"Substitute + WishPass\" com 2/4 golpes por nível (faltam Substitute, Wish).","smogon":{"tier":"UUBL","covered":2,"slots":4}},"boss":{"tier":"B","score":39.3,"role":"special","priority":["spa"],"natures":["Mild","Modest","Rash"],"moves":["Surf","Water Gun","Aurora Beam","Hydro Pump"],"note":"Dano estimado por segundo contra um alvo só (boss): 96,6."},"general":{"tier":"B","score":59}},
      "135": {"id":135,"name":"Jolteon","types":["electric"],"stats":{"hp":65,"atk":65,"def":60,"spa":110,"spd":95,"spe":130},"pve":{"tier":"S","score":87.2,"role":"special","priority":["spa"],"natures":["Quiet","Mild","Modest"],"moves":["Discharge","ThunderShock","Thunder","Agility"],"fillers":["ThunderShock","Thunder","Agility"],"alts":[{"name":"Swift","reason":"cobertura","machine":"Mini"},{"name":"Mud-Slap","reason":"cobertura","machine":"Mini"},{"name":"Thunder Wave","reason":"utilidade"},{"name":"Sand-Attack","reason":"utilidade"}],"note":"XP e ₽ por hora em hunts viáveis até o Nv. 300, em faixas de 25 níveis.","targets":[{"types":["water","ice"]},{"types":["ghost"]},{"types":["water","dark"]}]},"pvp":{"tier":"A","score":71.1,"role":"special","priority":["spa","hp","spd","def"],"natures":["Calm","Bold","Gentle"],"moves":["ThunderShock","Thunder Wave","Agility","Mud-Slap"],"note":"Duelo de referência: 74,1/100 (perfil especial). Gen 3: OU; set \"Standard\" com 2/4 golpes por nível (faltam Thunderbolt, Hidden Power Ice / Hidden Power Grass).","smogon":{"tier":"OU","covered":2,"slots":4}},"boss":{"tier":"B","score":43.9,"role":"special","priority":["spa"],"natures":["Mild","Modest","Rash"],"moves":["ThunderShock","Discharge","Thunder","Swift"],"note":"Dano estimado por segundo contra um alvo só (boss): 108."},"general":{"tier":"S","score":67.4}},
      "136": {"id":136,"name":"Flareon","types":["fire"],"stats":{"hp":65,"atk":130,"def":60,"spa":95,"spd":110,"spe":65},"pve":{"tier":"C","score":49.5,"role":"physical","priority":["atk","spe"],"natures":["Adamant","Brave","Lonely"],"moves":["Bite","Quick Attack","Take Down","Tackle"],"fillers":["Quick Attack","Tackle"],"alts":[{"name":"Sand-Attack","reason":"utilidade"}],"note":"XP e ₽ por hora em hunts viáveis até o Nv. 300, em faixas de 25 níveis.","targets":[{"types":["ground","dragon"]},{"types":["bug","ghost"]},{"types":["psychic"]}]},"pvp":{"tier":"C","score":50.1,"role":"physical","priority":["atk","hp","spd"],"natures":["Adamant","Naughty","Sassy"],"moves":["Bite","Tail Whip","Quick Attack","Sand-Attack"],"note":"Duelo de referência: 56,1/100 (perfil físico). Gen 3: NU; set \"Mixed Attacker\" com 1/4 golpes por nível (faltam Double-Edge, Fire Blast / Overheat, Hidden Power Grass / Hidden Power Electric).","smogon":{"tier":"NU","covered":1,"slots":4}},"boss":{"tier":"B","score":37.3,"role":"physical","priority":["atk"],"natures":["Adamant","Brave","Lonely"],"moves":["Bite","Quick Attack","Sand-Attack","Tail Whip"],"fillers":["Sand-Attack","Tail Whip"],"note":"Dano estimado por segundo contra um alvo só (boss): 91,7."},"general":{"tier":"C","score":45.6}},
      "139": {"id":139,"name":"Omastar","types":["rock","water"],"stats":{"hp":70,"atk":60,"def":125,"spa":115,"spd":70,"spe":55},"pve":{"tier":"B","score":67.2,"role":"special","priority":["spa"],"natures":["Mild","Modest","Rash"],"moves":["Surf","Water Gun","Mud Shot","Hydro Pump"],"note":"XP e ₽ por hora em hunts viáveis até o Nv. 300, em faixas de 25 níveis.","targets":[{"types":["steel","rock"]},{"types":["steel","fairy"]},{"types":["bug","ghost"]}]},"pvp":{"tier":"B","score":61.4,"role":"special","priority":["spa","hp"],"natures":["Modest","Mild","Quiet"],"moves":["Surf","Water Gun","Protect","AncientPower"],"note":"Duelo de referência: 65,5/100 (perfil especial). Gen 3: UU; set \"Defensive Spikes\" com 2/4 golpes por nível (faltam Spikes, Toxic / Ice Beam).","smogon":{"tier":"UU","covered":2,"slots":4}},"boss":{"tier":"B","score":42,"role":"special","priority":["spa","spe"],"natures":["Mild","Modest","Rash"],"moves":["Surf","Water Gun","Hydro Pump","AncientPower"],"note":"Dano estimado por segundo contra um alvo só (boss): 103,4."},"general":{"tier":"B","score":56.9}},
      "141": {"id":141,"name":"Kabutops","types":["rock","water"],"stats":{"hp":60,"atk":115,"def":105,"spa":65,"spd":70,"spe":80},"pve":{"tier":"B","score":60.7,"role":"physical","priority":["atk","spe"],"natures":["Adamant","Lonely","Naughty"],"moves":["Waterfall","Slash","Dive","Harden"],"fillers":["Harden"],"alts":[{"name":"Sand-Attack","reason":"utilidade"},{"name":"Cut","reason":"dano","machine":"HM"}],"note":"XP e ₽ por hora em hunts viáveis até o Nv. 300, em faixas de 25 níveis.","targets":[{"types":["fire","ground"]},{"types":["ice"]},{"types":["bug","ghost"]}]},"pvp":{"tier":"C","score":48,"role":"physical","priority":["atk","hp","spd","def"],"natures":["Adamant","Lonely","Naughty"],"moves":["Slash","Waterfall","Leer","Dive"],"note":"Duelo de referência: 51,9/100 (perfil físico). Gen 3: RU; set \"Swords Dance + Flail\" com 1/4 golpes por nível (faltam Flail, Swords Dance, Rock Slide).","smogon":{"tier":"RU","covered":1,"slots":4}},"boss":{"tier":"B","score":37.6,"role":"physical","priority":["atk","spe"],"natures":["Adamant","Lonely","Naughty"],"moves":["Slash","Scratch","Waterfall","Dive"],"note":"Dano estimado por segundo contra um alvo só (boss): 92,6."},"general":{"tier":"C","score":48.8}},
      "142": {"id":142,"name":"Aerodactyl","types":["rock","flying"],"stats":{"hp":80,"atk":105,"def":65,"spa":60,"spd":75,"spe":130},"pve":{"tier":"A","score":72.4,"role":"physical","priority":["atk","spe"],"natures":["Adamant","Lonely","Naughty"],"moves":["Wing Attack","Fly","Bite","Agility"],"fillers":["Agility"],"alts":[{"name":"Supersonic","reason":"utilidade"},{"name":"Take Down","reason":"cobertura"},{"name":"Strength","reason":"cobertura","machine":"HM"}],"note":"XP e ₽ por hora em hunts viáveis até o Nv. 300, em faixas de 25 níveis.","targets":[{"types":["grass"]},{"types":["bug","flying"]},{"types":["bug","ghost"]}]},"pvp":{"tier":"B","score":60.7,"role":"physical","priority":["atk","hp","spd","def"],"natures":["Careful","Sassy","Impish"],"moves":["Bite","Agility","Wing Attack","Rock Smash"],"note":"Duelo de referência: 63,5/100 (perfil físico). Gen 3: OU; set \"Choice Band\" com 1/4 golpes por nível (faltam Earthquake, Hidden Power Rock, Double-Edge).","smogon":{"tier":"OU","covered":1,"slots":4}},"boss":{"tier":"A","score":46.3,"role":"physical","priority":["atk"],"natures":["Adamant","Lonely","Naughty"],"moves":["Wing Attack","Bite","Take Down","Agility"],"note":"Dano estimado por segundo contra um alvo só (boss): 113,9, com golpe de reforço mantido ativo."},"general":{"tier":"A","score":59.8}},
      "143": {"id":143,"name":"Snorlax","types":["normal"],"stats":{"hp":160,"atk":110,"def":65,"spa":65,"spd":110,"spe":30},"pve":{"tier":"C","score":52.1,"role":"physical","priority":["atk","spe"],"natures":["Hasty","Jolly","Naive"],"moves":["Body Slam","Strength","Covet","Rollout"],"fillers":["Covet","Rollout"],"alts":[{"name":"Rest","reason":"cura"},{"name":"Amnesia","reason":"reforço"},{"name":"Defense Curl","reason":"reforço"},{"name":"Yawn","reason":"utilidade"}],"note":"XP e ₽ por hora em hunts viáveis até o Nv. 300, em faixas de 25 níveis.","targets":[{"types":["ground","dragon"]},{"types":["water","dark"]},{"types":["ice"]}]},"pvp":{"tier":"S","score":80.5,"role":"physical","priority":["atk","hp","spe","def"],"natures":["Jolly","Naive","Impish"],"moves":["Body Slam","Strength","Amnesia","Defense Curl"],"note":"Duelo de referência: 80,9/100 (perfil físico). Gen 3: OU; set \"Amnesia CurseLax\" com 3/4 golpes por nível (faltam Curse).","smogon":{"tier":"OU","covered":3,"slots":4}},"boss":{"tier":"B","score":40.5,"role":"physical","priority":["atk","spe"],"natures":["Adamant","Lonely","Naughty"],"moves":["Body Slam","Strength","Tackle","Headbutt"],"fillers":["Tackle","Headbutt"],"alts":[{"name":"Rest","reason":"cura"},{"name":"Amnesia","reason":"reforço"},{"name":"Defense Curl","reason":"reforço"},{"name":"Rollout","reason":"cobertura"}],"note":"Dano estimado por segundo contra um alvo só (boss): 99,6."},"general":{"tier":"B","score":57.7}},
      "144": {"id":144,"name":"Articuno","types":["ice","flying"],"stats":{"hp":90,"atk":85,"def":100,"spa":95,"spd":125,"spe":85},"pve":{"tier":"A","score":76.1,"role":"special","priority":["spa"],"natures":["Mild","Modest","Rash"],"moves":["Gust","Powder Snow","Ice Beam","Blizzard"],"fillers":["Ice Beam"],"alts":[{"name":"Fly","reason":"área","machine":"HM"},{"name":"Agility","reason":"reforço"},{"name":"Reflect","reason":"utilidade"}],"note":"XP e ₽ por hora em hunts viáveis até o Nv. 300, em faixas de 25 níveis.","targets":[{"types":["ground","dragon"]},{"types":["dragon","flying"]},{"types":["dragon"]}]},"pvp":{"tier":"A","score":70.6,"role":"special","priority":["spa","hp","spd","def"],"natures":["Quiet","Modest","Calm"],"moves":["Agility","Powder Snow","Ice Beam","Swift"],"note":"Duelo de referência: 74,9/100 (perfil especial). Gen 3: UUBL; set \"Heal Bell\" com 2/4 golpes por nível (faltam Rest, Heal Bell).","smogon":{"tier":"UUBL","covered":2,"slots":4}},"boss":{"tier":"C","score":33,"role":"special","priority":["spa"],"natures":["Mild","Modest","Rash"],"moves":["Gust","Powder Snow","Ice Beam","Agility"],"note":"Dano estimado por segundo contra um alvo só (boss): 81,1, com golpe de reforço mantido ativo."},"general":{"tier":"A","score":59.9}},
      "145": {"id":145,"name":"Zapdos","types":["electric","flying"],"stats":{"hp":90,"atk":90,"def":85,"spa":125,"spd":90,"spe":100},"pve":{"tier":"S","score":87.1,"role":"special","priority":["spa"],"natures":["Mild","Modest","Rash"],"moves":["Discharge","ThunderShock","Thunder","Swift"],"fillers":["ThunderShock","Thunder","Swift"],"alts":[{"name":"Agility","reason":"reforço"},{"name":"Detect","reason":"utilidade"},{"name":"Light Screen","reason":"utilidade"}],"note":"XP e ₽ por hora em hunts viáveis até o Nv. 300, em faixas de 25 níveis.","targets":[{"types":["water"]},{"types":["steel","fairy"]},{"types":["water","dark"]}]},"pvp":{"tier":"S","score":76,"role":"special","priority":["spa","hp"],"natures":["Modest","Mild","Rash"],"moves":["ThunderShock","Discharge","Detect","Agility"],"note":"Duelo de referência: 79,2/100 (perfil especial). Gen 3: OU; set \"Mixed\" com 2/4 golpes por nível (faltam Thunderbolt, Hidden Power Grass / Hidden Power Fighting).","smogon":{"tier":"OU","covered":2,"slots":4}},"boss":{"tier":"A","score":46.3,"role":"special","priority":["spa","spe"],"natures":["Mild","Modest","Rash"],"moves":["ThunderShock","Discharge","Thunder","Agility"],"note":"Dano estimado por segundo contra um alvo só (boss): 114, com golpe de reforço mantido ativo."},"general":{"tier":"S","score":69.8}},
      "146": {"id":146,"name":"Moltres","types":["fire","flying"],"stats":{"hp":90,"atk":100,"def":90,"spa":125,"spd":85,"spe":90},"pve":{"tier":"A","score":79.9,"role":"special","priority":["spa"],"natures":["Mild","Modest","Rash"],"moves":["Flamethrower","Heat Wave","Ember","Fire Spin"],"fillers":["Fire Spin"],"alts":[{"name":"Agility","reason":"reforço"},{"name":"Swift","reason":"cobertura","machine":"Mini"},{"name":"Mud-Slap","reason":"cobertura","machine":"Mini"}],"note":"XP e ₽ por hora em hunts viáveis até o Nv. 300, em faixas de 25 níveis.","targets":[{"types":["ice"]},{"types":["steel","fairy"]},{"types":["grass","dark"]}]},"pvp":{"tier":"A","score":68.2,"role":"special","priority":["spa","hp","spd","def"],"natures":["Quiet","Sassy","Relaxed"],"moves":["Ember","Flamethrower","Heat Wave","Agility"],"note":"Duelo de referência: 73,8/100 (perfil especial). Gen 3: OU; set \"Standard\" com 1/4 golpes por nível (faltam Hidden Power Grass, Will-O-Wisp, Roar / Overheat).","smogon":{"tier":"OU","covered":1,"slots":4}},"boss":{"tier":"A","score":51.1,"role":"special","priority":["spa","spe"],"natures":["Mild","Modest","Rash"],"moves":["Ember","Flamethrower","Heat Wave","Swift"],"note":"Dano estimado por segundo contra um alvo só (boss): 125,6."},"general":{"tier":"A","score":66.4}},
      "149": {"id":149,"name":"Dragonite","types":["dragon","flying"],"stats":{"hp":91,"atk":134,"def":95,"spa":100,"spd":100,"spe":80},"pve":{"tier":"A","score":74.1,"role":"physical","priority":["atk"],"natures":["Adamant","Lonely","Naughty"],"moves":["Wing Attack","Fly","Slam","Agility"],"fillers":["Agility"],"alts":[{"name":"Waterfall","reason":"cobertura","machine":"HM"},{"name":"Thunder Wave","reason":"utilidade"}],"note":"XP e ₽ por hora em hunts viáveis até o Nv. 300, em faixas de 25 níveis.","targets":[{"types":["grass"]},{"types":["grass","fighting"]},{"types":["water"]}]},"pvp":{"tier":"S","score":86.5,"role":"physical","priority":["atk"],"natures":["Adamant","Brave","Careful"],"moves":["Outrage","Slam","Waterfall","Fly"],"fillers":["Slam"],"alts":[{"name":"Strength","reason":"cobertura","machine":"HM"},{"name":"Wrap","reason":"cobertura"},{"name":"Wing Attack","reason":"dano"},{"name":"Dive","reason":"dano","machine":"HM"}],"note":"Duelo de referência: 100/100 (perfil físico). Gen 3: UUBL; set \"Standard Dragon Dance\" com 0/4 golpes por nível (faltam Hidden Power Flying, Earthquake, Dragon Dance, Thunder / Thunderbolt / Ice Beam).","smogon":{"tier":"UUBL","covered":0,"slots":4}},"boss":{"tier":"S","score":68.8,"role":"physical","priority":["atk"],"natures":["Adamant","Lonely","Naughty"],"moves":["Outrage","Wing Attack","Slam","Wrap"],"fillers":["Wrap"],"alts":[{"name":"Waterfall","reason":"cobertura","machine":"HM"},{"name":"Dive","reason":"cobertura","machine":"HM"},{"name":"Thunder Wave","reason":"utilidade"},{"name":"Fly","reason":"dano","machine":"HM"}],"note":"Dano estimado por segundo contra um alvo só (boss): 169,2."},"general":{"tier":"S","score":76.5}},
      "150": {"id":150,"name":"Mewtwo","types":["psychic"],"stats":{"hp":106,"atk":110,"def":90,"spa":154,"spd":90,"spe":130},"pve":{"tier":"S","score":86.9,"role":"special","priority":["spa"],"natures":["Mild","Modest","Rash"],"moves":["Psychic","Confusion","Swift","Mud-Slap"],"fillers":["Confusion","Swift","Mud-Slap"],"alts":[{"name":"Recover","reason":"cura"},{"name":"Barrier","reason":"reforço"},{"name":"Amnesia","reason":"reforço"}],"note":"XP e ₽ por hora em hunts viáveis até o Nv. 300, em faixas de 25 níveis.","targets":[{"types":["ground","dragon"]},{"types":["ice"]},{"types":["grass","fighting"]}]},"pvp":{"tier":"S","score":81,"role":"special","priority":["spa","def"],"natures":["Bold","Relaxed","Calm"],"moves":["Psychic","Recover","Confusion","Amnesia"],"note":"Duelo de referência: 83,8/100 (perfil especial). Gen 3: Uber; set \"Calm Mind MonoAttacker\" com 2/4 golpes por nível (faltam Taunt, Calm Mind).","smogon":{"tier":"Uber","covered":2,"slots":4}},"boss":{"tier":"B","score":42.4,"role":"special","priority":["spa","spe"],"natures":["Mild","Modest","Rash"],"moves":["Psychic","Swift","Confusion","Mud-Slap"],"note":"Dano estimado por segundo contra um alvo só (boss): 104,4."},"general":{"tier":"S","score":70.1}},
      "151": {"id":151,"name":"Mew","types":["psychic"],"stats":{"hp":100,"atk":100,"def":100,"spa":100,"spd":100,"spe":100},"pve":{"tier":"A","score":75.8,"role":"special","priority":["spa"],"natures":["Mild","Rash","Modest"],"moves":["Strength","Psychic","Mega Punch","Fly"],"note":"XP e ₽ por hora em hunts viáveis até o Nv. 300, em faixas de 25 níveis.","targets":[{"types":["ground","dragon"]},{"types":["grass","fighting"]},{"types":["bug","ghost"]}]},"pvp":{"tier":"B","score":60.7,"role":"mixed","priority":["spa","atk","hp","def"],"natures":["Sassy","Relaxed","Brave"],"moves":["Mega Punch","Psychic","Surf","Dive"],"note":"Duelo de referência: 66,2/100 (perfil misto). Gen 3: Uber; set \"Lum Berry Explosion Lead\" com 0/4 golpes por nível (faltam Thunder Wave, Thunder, Fire Blast / Taunt, Explosion).","smogon":{"tier":"Uber","covered":0,"slots":4}},"boss":{"tier":"B","score":40.2,"role":"mixed","priority":["atk","spa","spe"],"natures":["Lonely","Naughty","Mild"],"moves":["Metal Claw","Mega Punch","Strength","Psychic"],"note":"Dano estimado por segundo contra um alvo só (boss): 98,9."},"general":{"tier":"B","score":58.9}},
      "154": {"id":154,"name":"Meganium","types":["grass"],"stats":{"hp":80,"atk":82,"def":100,"spa":83,"spd":100,"spe":80},"pve":{"tier":"A","score":75.4,"role":"mixed","priority":["spa","atk"],"natures":["Lonely","Naughty","Brave"],"moves":["Razor Leaf","Leaf Storm","Vine Whip","Energy Ball"],"fillers":["Energy Ball"],"alts":[{"name":"Synthesis","reason":"cura"},{"name":"Reflect","reason":"utilidade"},{"name":"Light Screen","reason":"utilidade"}],"note":"XP e ₽ por hora em hunts viáveis até o Nv. 300, em faixas de 25 níveis.","targets":[{"types":["water"]},{"types":["ground","psychic"]},{"types":["water","ground"]}]},"pvp":{"tier":"A","score":64.4,"role":"mixed","priority":["spa","atk","hp","spd"],"natures":["Lax","Rash","Naughty"],"moves":["Energy Ball","Synthesis","Body Slam","Mud-Slap"],"note":"Duelo de referência: 68,3/100 (perfil misto). Gen 3: RU; set \"Standard\" com 3/4 golpes por nível (faltam Leech Seed).","smogon":{"tier":"RU","covered":3,"slots":4}},"boss":{"tier":"B","score":38.6,"role":"mixed","priority":["spa","atk"],"natures":["Mild","Rash","Lonely"],"moves":["Energy Ball","Razor Leaf","SolarBeam","Strength"],"note":"Dano estimado por segundo contra um alvo só (boss): 94,9."},"general":{"tier":"B","score":59.5}},
      "157": {"id":157,"name":"Typhlosion","types":["fire"],"stats":{"hp":78,"atk":84,"def":78,"spa":109,"spd":85,"spe":100},"pve":{"tier":"B","score":71.9,"role":"special","priority":["spa","spe"],"natures":["Mild","Modest","Rash"],"moves":["Flamethrower","Ember","Smokescreen","Leer"],"fillers":["Smokescreen","Leer"],"alts":[{"name":"Swift","reason":"cobertura"},{"name":"Mud-Slap","reason":"cobertura","machine":"Mini"}],"note":"XP e ₽ por hora em hunts viáveis até o Nv. 300, em faixas de 25 níveis.","targets":[{"types":["ice"]},{"types":["steel","fairy"]},{"types":["grass"]}]},"pvp":{"tier":"B","score":58.4,"role":"special","priority":["spa","hp","def"],"natures":["Modest","Quiet","Timid"],"moves":["Ember","Flamethrower","Swift","Smokescreen"],"note":"Duelo de referência: 62,6/100 (perfil especial). Gen 3: UUBL; set \"Special Sweeper\" com 1/4 golpes por nível (faltam Substitute, Sunny Day, Hidden Power Grass / Thunder Punch).","smogon":{"tier":"UUBL","covered":1,"slots":4}},"boss":{"tier":"B","score":40.9,"role":"special","priority":["spa","spe"],"natures":["Mild","Modest","Rash"],"moves":["Ember","Flamethrower","Swift","Mud-Slap"],"fillers":["Mud-Slap"],"alts":[{"name":"Smokescreen","reason":"utilidade"}],"note":"Dano estimado por segundo contra um alvo só (boss): 100,7."},"general":{"tier":"B","score":57.1}},
      "160": {"id":160,"name":"Feraligatr","types":["water"],"stats":{"hp":85,"atk":105,"def":100,"spa":79,"spd":83,"spe":78},"pve":{"tier":"B","score":67,"role":"physical","priority":["atk"],"natures":["Hasty","Jolly","Naive"],"moves":["Waterfall","Bite","Dive","Slash"],"note":"XP e ₽ por hora em hunts viáveis até o Nv. 300, em faixas de 25 níveis.","targets":[{"types":["ground","psychic"]},{"types":["ghost"]},{"types":["bug","ghost"]}]},"pvp":{"tier":"A","score":66.7,"role":"physical","priority":["atk","hp","spd","def"],"natures":["Careful","Impish","Adamant"],"moves":["Bite","Waterfall","Leer","Dive"],"note":"Duelo de referência: 74,3/100 (perfil físico). Gen 3: UU; set \"Physical Sweeper\" com 1/4 golpes por nível (faltam Earthquake, Hidden Power Flying / Rock Slide, Swords Dance).","smogon":{"tier":"UU","covered":1,"slots":4}},"boss":{"tier":"C","score":36.5,"role":"physical","priority":["atk","spe"],"natures":["Adamant","Lonely","Naughty"],"moves":["Bite","Slash","Waterfall","Dive"],"note":"Dano estimado por segundo contra um alvo só (boss): 89,9."},"general":{"tier":"B","score":56.7}},
      "162": {"id":162,"name":"Furret","types":["normal"],"stats":{"hp":85,"atk":76,"def":64,"spa":45,"spd":55,"spe":90},"pve":{"tier":"C","score":48.9,"role":"physical","priority":["atk"],"natures":["Brave","Adamant","Lonely"],"moves":["Fury Swipes","Strength","Pursuit","Slam"],"note":"XP e ₽ por hora em hunts viáveis até o Nv. 300, em faixas de 25 níveis.","targets":[{"types":["ground","dragon"]},{"types":["bug","ghost"]},{"types":["water"]}]},"pvp":{"tier":"C","score":39.7,"role":"physical","priority":["atk","hp","def","spd"],"natures":["Jolly","Impish","Hasty"],"moves":["Quick Attack","Amnesia","Slam","Scratch"],"note":"Duelo de referência: 43,3/100 (perfil físico). Gen 3: PU; set \"Wallbreaker\" com 1/4 golpes por nível (faltam Double-Edge / Return, Shadow Ball, Brick Break).","smogon":{"tier":"PU","covered":1,"slots":4}},"boss":{"tier":"B","score":40.4,"role":"physical","priority":["atk"],"natures":["Adamant","Brave","Lonely"],"moves":["Quick Attack","Strength","Fury Swipes","Rest"],"fillers":["Rest"],"alts":[{"name":"Defense Curl","reason":"reforço"},{"name":"Amnesia","reason":"reforço"},{"name":"Slam","reason":"dano"}],"note":"Dano estimado por segundo contra um alvo só (boss): 99,5."},"general":{"tier":"C","score":43}},
      "164": {"id":164,"name":"Noctowl","types":["normal","flying"],"stats":{"hp":100,"atk":50,"def":50,"spa":76,"spd":96,"spe":70},"pve":{"tier":"D","score":30.1,"role":"special","priority":["spa"],"natures":["Mild","Modest","Rash"],"moves":["Moonblast","Confusion","Reflect","Hypnosis"],"fillers":["Reflect","Hypnosis"],"note":"XP e ₽ por hora em hunts viáveis até o Nv. 300, em faixas de 25 níveis.","targets":[{"types":["ground","dragon"]},{"types":["bug","ghost"]},{"types":["fighting","psychic"]}]},"pvp":{"tier":"C","score":47,"role":"special","priority":["spa","hp","spd"],"natures":["Modest","Timid","Calm"],"moves":["Reflect","Moonblast","Swift","Growl"],"note":"Duelo de referência: 53,1/100 (perfil especial). Gen 3: ZU; set \"Specially Defensive\" com 2/4 golpes por nível (faltam Psychic, Whirlwind).","smogon":{"tier":"ZU","covered":2,"slots":4}},"boss":{"tier":"D","score":24.3,"role":"special","priority":["spa"],"natures":["Mild","Modest","Rash"],"moves":["Moonblast","Swift","Confusion","Reflect"],"fillers":["Confusion","Reflect"],"alts":[{"name":"Hypnosis","reason":"utilidade"}],"note":"Dano estimado por segundo contra um alvo só (boss): 59,8."},"general":{"tier":"D","score":33.8}},
      "166": {"id":166,"name":"Ledian","types":["bug","flying"],"stats":{"hp":55,"atk":35,"def":50,"spa":55,"spd":110,"spe":85},"pve":{"tier":"D","score":0.4,"role":"special","priority":["spa"],"natures":["Mild","Modest","Quiet"],"moves":["Swift","Agility","Light Screen","Reflect"],"fillers":["Agility","Light Screen","Reflect"],"alts":[{"name":"Supersonic","reason":"utilidade"}],"note":"XP e ₽ por hora em hunts viáveis até o Nv. 300, em faixas de 25 níveis.","targets":[{"types":["bug"]},{"types":["water"]}]},"pvp":{"tier":"D","score":14.6,"role":"special","priority":["spa","hp","spd"],"natures":["Quiet","Modest","Sassy"],"moves":["Swift","Supersonic","Light Screen","Agility"],"note":"Duelo de referência: 13,2/100 (perfil especial). Gen 3: ZU; set \"Dual Screens\" com 3/4 golpes por nível (faltam Substitute).","smogon":{"tier":"ZU","covered":3,"slots":4}},"boss":{"tier":"D","score":6.1,"role":"special","priority":["spa"],"natures":["Mild","Modest","Quiet"],"moves":["Swift","Light Screen","Reflect","Supersonic"],"fillers":["Light Screen","Reflect","Supersonic"],"note":"Dano estimado por segundo contra um alvo só (boss): 15,1."},"general":{"tier":"D","score":7}},
      "168": {"id":168,"name":"Ariados","types":["bug","poison"],"stats":{"hp":70,"atk":90,"def":70,"spa":60,"spd":60,"spe":40},"pve":{"tier":"D","score":17.1,"role":"physical","priority":["atk","spe"],"natures":["Hasty","Jolly","Naive"],"moves":["Pursuit","Poison Sting","Leech Life","Fury Swipes"],"fillers":["Fury Swipes"],"alts":[{"name":"Agility","reason":"reforço"},{"name":"Constrict","reason":"cobertura"}],"note":"XP e ₽ por hora em hunts viáveis até o Nv. 300, em faixas de 25 níveis.","targets":[{"types":["bug","ghost"]},{"types":["normal"]},{"types":["grass"]}]},"pvp":{"tier":"D","score":23.5,"role":"physical","priority":["atk","def","hp"],"natures":["Adamant","Lonely","Impish"],"moves":["Pursuit","Fury Swipes","Agility","Leech Life"],"note":"Duelo de referência: 24,7/100 (perfil físico). Gen 3: ZU; set \"Baton Pass\" com 2/4 golpes por nível (faltam Sludge Bomb, Baton Pass).","smogon":{"tier":"ZU","covered":2,"slots":4}},"boss":{"tier":"D","score":14.5,"role":"physical","priority":["atk","spe"],"natures":["Adamant","Lonely","Naughty"],"moves":["Pursuit","Fury Swipes","Agility","Leech Life"],"note":"Dano estimado por segundo contra um alvo só (boss): 35,6, com golpe de reforço mantido ativo."},"general":{"tier":"D","score":18.4}},
      "169": {"id":169,"name":"Crobat","types":["poison","flying"],"stats":{"hp":85,"atk":90,"def":80,"spa":70,"spd":80,"spe":130},"pve":{"tier":"A","score":72,"role":"physical","priority":["atk","spe"],"natures":["Adamant","Lonely","Naughty"],"moves":["Wing Attack","Poison Fang","Fly","Supersonic"],"fillers":["Supersonic"],"alts":[{"name":"Confuse Ray","reason":"utilidade"},{"name":"Bite","reason":"cobertura"},{"name":"Astonish","reason":"cobertura"}],"note":"XP e ₽ por hora em hunts viáveis até o Nv. 300, em faixas de 25 níveis.","targets":[{"types":["grass"]},{"types":["bug","flying"]},{"types":["bug","ghost"]}]},"pvp":{"tier":"B","score":60.9,"role":"physical","priority":["atk","hp","def"],"natures":["Adamant","Brave","Naughty"],"moves":["Confuse Ray","Wing Attack","Poison Fang","Screech"],"note":"Duelo de referência: 68,4/100 (perfil físico). Gen 3: UUBL; set \"Choice Band\" com 0/4 golpes por nível (faltam Sludge Bomb, Aerial Ace, Hidden Power Ground / Hidden Power Fighting, Shadow Ball).","smogon":{"tier":"UUBL","covered":0,"slots":4}},"boss":{"tier":"B","score":38.3,"role":"physical","priority":["atk"],"natures":["Adamant","Lonely","Naughty"],"moves":["Wing Attack","Bite","Poison Fang","Fly"],"note":"Dano estimado por segundo contra um alvo só (boss): 94,3."},"general":{"tier":"B","score":57.1}},
      "171": {"id":171,"name":"Lanturn","types":["water","electric"],"stats":{"hp":125,"atk":58,"def":58,"spa":76,"spd":76,"spe":67},"pve":{"tier":"A","score":78.2,"role":"special","priority":["spa","spe"],"natures":["Hasty","Naive","Timid"],"moves":["Surf","Discharge","Water Gun","Hydro Pump"],"note":"XP e ₽ por hora em hunts viáveis até o Nv. 300, em faixas de 25 níveis.","targets":[{"types":["steel","rock"]},{"types":["ghost"]},{"types":["bug","ghost"]}]},"pvp":{"tier":"A","score":67,"role":"special","priority":["spa","hp","spd","def"],"natures":["Modest","Mild","Rash"],"moves":["Surf","Thunder Wave","Discharge","Confuse Ray"],"note":"Duelo de referência: 69,5/100 (perfil especial). Gen 3: UU; set \"Parafusion\" com 3/4 golpes por nível (faltam Thunderbolt).","smogon":{"tier":"UU","covered":3,"slots":4}},"boss":{"tier":"C","score":31.6,"role":"special","priority":["spa"],"natures":["Mild","Modest","Rash"],"moves":["Surf","Water Gun","Discharge","Hydro Pump"],"note":"Dano estimado por segundo contra um alvo só (boss): 77,8."},"general":{"tier":"B","score":58.9}},
      "176": {"id":176,"name":"Togetic","types":["fairy","flying"],"stats":{"hp":55,"atk":40,"def":85,"spa":80,"spd":105,"spe":40},"pve":{"tier":"D","score":30.3,"role":"special","priority":["spa"],"natures":["Mild","Modest","Rash"],"moves":["Fairy Wind","Wish","Sweet Kiss","Yawn"],"fillers":["Wish","Sweet Kiss","Yawn"],"note":"XP e ₽ por hora em hunts viáveis até o Nv. 300, em faixas de 25 níveis.","targets":[{"types":["ground","dragon"]},{"types":["bug","ghost"]},{"types":["dark"]}]},"pvp":{"tier":"D","score":34.5,"role":"special","priority":["spa","spe","hp","spd"],"natures":["Timid","Naive","Hasty"],"moves":["Fairy Wind","Wish","Mud-Slap","Charm"],"note":"Duelo de referência: 38,8/100 (perfil especial). Gen 3: PU; set \"Baton Pass\" com 1/4 golpes por nível (faltam Ancient Power, Baton Pass, Fire Blast / Flamethrower).","smogon":{"tier":"PU","covered":1,"slots":4}},"boss":{"tier":"D","score":16.1,"role":"special","priority":["spa"],"natures":["Mild","Modest","Rash"],"moves":["Fairy Wind","Swift","Wish","Sweet Kiss"],"fillers":["Wish","Sweet Kiss"],"alts":[{"name":"Yawn","reason":"utilidade"}],"note":"Dano estimado por segundo contra um alvo só (boss): 39,5."},"general":{"tier":"D","score":27}},
      "178": {"id":178,"name":"Xatu","types":["psychic","flying"],"stats":{"hp":65,"atk":75,"def":70,"spa":95,"spd":70,"spe":95},"pve":{"tier":"C","score":58.9,"role":"special","priority":["spa"],"natures":["Mild","Modest","Quiet"],"moves":["Psychic","Swift","Wish","Confuse Ray"],"fillers":["Wish","Confuse Ray"],"note":"XP e ₽ por hora em hunts viáveis até o Nv. 300, em faixas de 25 níveis.","targets":[{"types":["ground","dragon"]},{"types":["bug","ghost"]},{"types":["water","flying"]}]},"pvp":{"tier":"D","score":38,"role":"special","priority":["spa","hp","def","spd"],"natures":["Modest","Rash","Bold"],"moves":["Psychic","Swift","Night Shade","Wish"],"note":"Duelo de referência: 37,5/100 (perfil especial). Gen 3: RU; set \"Baton Pass\" com 2/4 golpes por nível (faltam Baton Pass, Calm Mind).","smogon":{"tier":"RU","covered":2,"slots":4}},"boss":{"tier":"D","score":19.7,"role":"special","priority":["spa"],"natures":["Mild","Modest","Quiet"],"moves":["Psychic","Swift","Wish","Confuse Ray"],"fillers":["Wish","Confuse Ray"],"note":"Dano estimado por segundo contra um alvo só (boss): 48,5."},"general":{"tier":"C","score":38.9}},
      "181": {"id":181,"name":"Ampharos","types":["electric"],"stats":{"hp":90,"atk":75,"def":75,"spa":115,"spd":90,"spe":55},"pve":{"tier":"S","score":88.1,"role":"special","priority":["spa","spe"],"natures":["Mild","Modest","Rash"],"moves":["Discharge","Dazzling Gleam","Swift","Light Screen"],"fillers":["Swift","Light Screen"],"alts":[{"name":"Thunder Wave","reason":"utilidade"},{"name":"ThunderShock","reason":"dano"}],"note":"XP e ₽ por hora em hunts viáveis até o Nv. 300, em faixas de 25 níveis.","targets":[{"types":["water"]},{"types":["steel","fairy"]},{"types":["water","dark"]}]},"pvp":{"tier":"A","score":66,"role":"special","priority":["spa","hp","def","spd"],"natures":["Timid","Hasty","Naive"],"moves":["ThunderShock","Thunder Wave","Thunder","Light Screen"],"note":"Duelo de referência: 70,7/100 (perfil especial). Gen 3: UU; set \"Focus Punch\" com 2/4 golpes por nível (faltam Focus Punch, Thunderbolt).","smogon":{"tier":"UU","covered":2,"slots":4}},"boss":{"tier":"B","score":37.5,"role":"special","priority":["spa","spe"],"natures":["Mild","Modest","Rash"],"moves":["ThunderShock","Discharge","Thunder","Dazzling Gleam"],"note":"Dano estimado por segundo contra um alvo só (boss): 92,3."},"general":{"tier":"A","score":63.9}},
      "182": {"id":182,"name":"Bellossom","types":["grass"],"stats":{"hp":75,"atk":80,"def":85,"spa":90,"spd":100,"spe":50},"pve":{"tier":"B","score":65.3,"role":"special","priority":["spa","spe"],"natures":["Mild","Modest","Rash"],"moves":["SolarBeam","Energy Ball","Magical Leaf","Razor Leaf"],"note":"XP e ₽ por hora em hunts viáveis até o Nv. 300, em faixas de 25 níveis.","targets":[{"types":["water"]},{"types":["ground","psychic"]},{"types":["water","ground"]}]},"pvp":{"tier":"A","score":67.6,"role":"special","priority":["spa","spd"],"natures":["Rash","Naughty","Naive"],"moves":["Petal Dance","Moonblast","Energy Ball","Moonlight"],"fillers":["Energy Ball"],"alts":[{"name":"Acid","reason":"cobertura"},{"name":"Cut","reason":"cobertura","machine":"HM"},{"name":"SolarBeam","reason":"dano"},{"name":"Magical Leaf","reason":"dano"}],"note":"Duelo de referência: 75,9/100 (perfil especial). Gen 3: NU; set \"Specially Defensive\" com 3/4 golpes por nível (faltam Giga Drain / Hidden Power Grass).","smogon":{"tier":"NU","covered":3,"slots":4}},"boss":{"tier":"A","score":44.1,"role":"special","priority":["spa"],"natures":["Mild","Modest","Rash"],"moves":["Petal Dance","Moonblast","Acid","SolarBeam"],"fillers":["Acid"],"alts":[{"name":"Moonlight","reason":"cura"},{"name":"Cut","reason":"cobertura","machine":"HM"},{"name":"Stun Spore","reason":"utilidade"},{"name":"Sleep Powder","reason":"utilidade"}],"note":"Dano estimado por segundo contra um alvo só (boss): 108,4."},"general":{"tier":"B","score":59}},
      "184": {"id":184,"name":"Azumarill","types":["water","fairy"],"stats":{"hp":100,"atk":50,"def":80,"spa":50,"spd":80,"spe":50},"pve":{"tier":"B","score":61.9,"role":"special","priority":["spa","spe"],"natures":["Mild","Rash","Modest"],"moves":["Surf","BubbleBeam","Water Gun","Hydro Pump"],"note":"XP e ₽ por hora em hunts viáveis até o Nv. 300, em faixas de 25 níveis.","targets":[{"types":["fire","ground"]},{"types":["bug","ghost"]},{"types":["ground"]}]},"pvp":{"tier":"B","score":53.9,"role":"mixed","priority":["atk","spa","hp","spe"],"natures":["Brave","Quiet","Naughty"],"moves":["Surf","Charm","Play Rough","Waterfall"],"note":"Duelo de referência: 59,9/100 (perfil misto). Gen 3: NU (sem Huge Power no jogo); set \"Choice Band\" com 1/4 golpes por nível (faltam Focus Punch, Return, Hidden Power Ghost).","smogon":{"tier":"NU","covered":1,"slots":4}},"boss":{"tier":"C","score":29.6,"role":"mixed","priority":["atk","spa","spe"],"natures":["Mild","Rash","Lonely"],"moves":["Surf","Play Rough","Waterfall","Rain Dance"],"note":"Dano estimado por segundo contra um alvo só (boss): 72,8, com golpe de reforço mantido ativo."},"general":{"tier":"C","score":48.5}},
      "185": {"id":185,"name":"Sudowoodo","types":["rock"],"stats":{"hp":70,"atk":100,"def":115,"spa":30,"spd":65,"spe":30},"pve":{"tier":"B","score":64.2,"role":"physical","priority":["atk","spe"],"natures":["Adamant","Lonely","Naughty"],"moves":["Rock Throw","Rock Slide","Double-Edge","Faint Attack"],"fillers":["Faint Attack"],"alts":[{"name":"Low Kick","reason":"cobertura"},{"name":"Rock Smash","reason":"cobertura","machine":"HM"},{"name":"Slam","reason":"dano"},{"name":"Strength","reason":"dano","machine":"HM"}],"note":"XP e ₽ por hora em hunts viáveis até o Nv. 300, em faixas de 25 níveis.","targets":[{"types":["ice"]},{"types":["dragon","flying"]},{"types":["bug","flying"]}]},"pvp":{"tier":"D","score":31.9,"role":"physical","priority":["atk","hp","def"],"natures":["Adamant","Naughty","Brave"],"moves":["Double-Edge","Rock Slide","Low Kick","Faint Attack"],"note":"Duelo de referência: 32,4/100 (perfil físico). Gen 3: NU; set \"Choice Band\" com 2/4 golpes por nível (faltam Earthquake, Focus Punch / Brick Break).","smogon":{"tier":"NU","covered":2,"slots":4}},"boss":{"tier":"C","score":30.9,"role":"physical","priority":["atk","spe"],"natures":["Adamant","Lonely","Naughty"],"moves":["Double-Edge","Low Kick","Rock Throw","Rock Slide"],"fillers":["Low Kick"],"alts":[{"name":"Faint Attack","reason":"cobertura"},{"name":"Rock Smash","reason":"cobertura","machine":"HM"},{"name":"Slam","reason":"dano"},{"name":"Strength","reason":"dano","machine":"HM"}],"note":"Dano estimado por segundo contra um alvo só (boss): 76."},"general":{"tier":"C","score":42.3}},
      "186": {"id":186,"name":"Politoed","types":["water"],"stats":{"hp":90,"atk":75,"def":75,"spa":90,"spd":100,"spe":70},"pve":{"tier":"B","score":68.4,"role":"special","priority":["spa"],"natures":["Mild","Modest","Rash"],"moves":["Surf","Water Gun","Bubble","Hydro Pump"],"note":"XP e ₽ por hora em hunts viáveis até o Nv. 300, em faixas de 25 níveis.","targets":[{"types":["fire","ground"]},{"types":["steel","rock"]},{"types":["bug","ghost"]}]},"pvp":{"tier":"C","score":53.6,"role":"special","priority":["spa","hp","spd","def"],"natures":["Relaxed","Sassy","Quiet"],"moves":["Surf","Rain Dance","Hydro Pump","Mud-Slap"],"note":"Duelo de referência: 56,7/100 (perfil especial). Gen 3: RU; set \"Special Attacker + Hypnosis\" com 2/4 golpes por nível (faltam Ice Beam, Hidden Power Grass / Counter).","smogon":{"tier":"RU","covered":2,"slots":4}},"boss":{"tier":"C","score":35.2,"role":"special","priority":["spa"],"natures":["Mild","Modest","Rash"],"moves":["Surf","Water Gun","Rain Dance","Hydro Pump"],"note":"Dano estimado por segundo contra um alvo só (boss): 86,7, com golpe de reforço mantido ativo."},"general":{"tier":"B","score":52.4}},
      "189": {"id":189,"name":"Jumpluff","types":["grass","flying"],"stats":{"hp":75,"atk":55,"def":70,"spa":55,"spd":85,"spe":110},"pve":{"tier":"C","score":44.5,"role":"special","priority":["spa"],"natures":["Mild","Modest","Rash"],"moves":["Energy Ball","Mega Drain","Fairy Wind","Confusion"],"note":"XP e ₽ por hora em hunts viáveis até o Nv. 300, em faixas de 25 níveis.","targets":[{"types":["water"]},{"types":["water","ground"]},{"types":["bug","ghost"]}]},"pvp":{"tier":"C","score":44.4,"role":"special","priority":["spa","spd","hp","def"],"natures":["Calm","Gentle","Quiet"],"moves":["Energy Ball","Stun Spore","Leech Seed","Synthesis"],"note":"Duelo de referência: 46/100 (perfil especial). Gen 3: RUBL; set \"SubSeed\" com 2/4 golpes por nível (faltam Substitute, Encore).","smogon":{"tier":"RUBL","covered":2,"slots":4}},"boss":{"tier":"D","score":21.9,"role":"special","priority":["spa"],"natures":["Mild","Modest","Rash"],"moves":["Energy Ball","Fairy Wind","Mega Drain","Confusion"],"note":"Dano estimado por segundo contra um alvo só (boss): 53,9."},"general":{"tier":"D","score":36.9}},
      "190": {"id":190,"name":"Aipom","types":["normal"],"stats":{"hp":55,"atk":70,"def":55,"spa":40,"spd":55,"spe":85},"pve":{"tier":"D","score":30.7,"role":"physical","priority":["atk","spe"],"natures":["Adamant","Lonely","Naughty"],"moves":["Fury Swipes","Strength","Pursuit","Astonish"],"note":"XP e ₽ por hora em hunts viáveis até o Nv. 300, em faixas de 25 níveis.","targets":[{"types":["bug","ghost"]},{"types":["psychic"]},{"types":["normal"]}]},"pvp":{"tier":"C","score":39.5,"role":"physical","priority":["atk","hp","def","spe"],"natures":["Adamant","Naughty","Jolly"],"moves":["Cut","Scratch","Tickle","Agility"],"note":"Duelo de referência: 43,6/100 (perfil físico). Gen 3: ZU; set \"Annoyer\" com 2/4 golpes por nível (faltam Thunder Wave, Thief).","smogon":{"tier":"ZU","covered":2,"slots":4}},"boss":{"tier":"C","score":34.3,"role":"physical","priority":["atk","spe"],"natures":["Adamant","Lonely","Naughty"],"moves":["Cut","Strength","Fury Swipes","Agility"],"note":"Dano estimado por segundo contra um alvo só (boss): 84,4, com golpe de reforço mantido ativo."},"general":{"tier":"D","score":34.8}},
      "192": {"id":192,"name":"Sunflora","types":["grass"],"stats":{"hp":75,"atk":75,"def":55,"spa":105,"spd":85,"spe":30},"pve":{"tier":"B","score":64.5,"role":"special","priority":["spa","spe"],"natures":["Mild","Modest","Rash"],"moves":["SolarBeam","Energy Ball","Leaf Storm","Giga Drain"],"note":"XP e ₽ por hora em hunts viáveis até o Nv. 300, em faixas de 25 níveis.","targets":[{"types":["water"]},{"types":["ground","psychic"]},{"types":["water","ground"]}]},"pvp":{"tier":"B","score":55.7,"role":"special","priority":["spa","hp","def","spd"],"natures":["Bold","Relaxed","Calm"],"moves":["Petal Dance","Energy Ball","SolarBeam","Giga Drain"],"fillers":["Energy Ball","SolarBeam","Giga Drain"],"alts":[{"name":"Leaf Storm","reason":"dano"},{"name":"Synthesis","reason":"cura"},{"name":"Mega Drain","reason":"dano"}],"note":"Duelo de referência: 64,2/100 (perfil especial). Gen 3: ZU; set \"Sunny Beam\" com 3/4 golpes por nível (faltam Hidden Power Fire).","smogon":{"tier":"ZU","covered":3,"slots":4}},"boss":{"tier":"A","score":59.2,"role":"special","priority":["spa"],"natures":["Mild","Modest","Rash"],"moves":["Petal Dance","SolarBeam","Growth","Mega Drain"],"fillers":["Mega Drain"],"alts":[{"name":"Synthesis","reason":"cura"},{"name":"Absorb","reason":"dano"}],"note":"Dano estimado por segundo contra um alvo só (boss): 145,6, com golpe de reforço mantido ativo."},"general":{"tier":"A","score":59.8}},
      "193": {"id":193,"name":"Yanma","types":["bug","flying"],"stats":{"hp":65,"atk":65,"def":45,"spa":75,"spd":45,"spe":95},"pve":{"tier":"D","score":4.9,"role":"special","priority":["spa"],"natures":["Mild","Modest","Quiet"],"moves":["Swift","Double Team","Detect","Supersonic"],"fillers":["Double Team","Detect","Supersonic"],"note":"XP e ₽ por hora em hunts viáveis até o Nv. 300, em faixas de 25 níveis.","targets":[{"types":["bug","ground"]},{"types":["grass"]},{"types":["water"]}]},"pvp":{"tier":"D","score":14.9,"role":"special","priority":["spa","spe"],"natures":["Modest","Quiet","Timid"],"moves":["Swift","Uproar","SonicBoom","Detect"],"note":"Duelo de referência: 14/100 (perfil especial). Gen 3: ZU; set \"Reversal Sweeper\" com 1/4 golpes por nível (faltam Substitute / Endure, Reversal, Aerial Ace).","smogon":{"tier":"ZU","covered":1,"slots":4}},"boss":{"tier":"D","score":11.1,"role":"special","priority":["spa"],"natures":["Mild","Modest","Quiet"],"moves":["Swift","Uproar","Double Team","Detect"],"fillers":["Double Team","Detect"],"alts":[{"name":"Supersonic","reason":"utilidade"}],"note":"Dano estimado por segundo contra um alvo só (boss): 27,2."},"general":{"tier":"D","score":10.3}},
      "195": {"id":195,"name":"Quagsire","types":["water","ground"],"stats":{"hp":95,"atk":85,"def":85,"spa":65,"spd":65,"spe":35},"pve":{"tier":"S","score":85.6,"role":"physical","priority":["atk"],"natures":["Adamant","Lonely","Naughty"],"moves":["Earthquake","Slam","Amnesia","Yawn"],"fillers":["Slam","Amnesia","Yawn"],"alts":[{"name":"Dive","reason":"área","machine":"HM"},{"name":"Waterfall","reason":"cobertura","machine":"HM"},{"name":"Strength","reason":"cobertura","machine":"HM"}],"note":"XP e ₽ por hora em hunts viáveis até o Nv. 300, em faixas de 25 níveis.","targets":[{"types":["steel","fairy"]},{"types":["electric"]},{"types":["psychic","fairy"]}]},"pvp":{"tier":"B","score":57.3,"role":"physical","priority":["atk","spe","hp","def"],"natures":["Jolly","Hasty","Impish"],"moves":["Waterfall","Amnesia","Earthquake","Dive"],"note":"Duelo de referência: 57,9/100 (perfil físico). Gen 3: UU; set \"Counter\" com 3/4 golpes por nível (faltam Counter).","smogon":{"tier":"UU","covered":3,"slots":4}},"boss":{"tier":"C","score":31.4,"role":"physical","priority":["atk"],"natures":["Adamant","Lonely","Naughty"],"moves":["Waterfall","Strength","Earthquake","Rain Dance"],"note":"Dano estimado por segundo contra um alvo só (boss): 77,3, com golpe de reforço mantido ativo."},"general":{"tier":"B","score":58.1}},
      "196": {"id":196,"name":"Espeon","types":["psychic"],"stats":{"hp":65,"atk":65,"def":60,"spa":130,"spd":95,"spe":110},"pve":{"tier":"A","score":81.8,"role":"special","priority":["spa"],"natures":["Mild","Modest","Rash"],"moves":["Psychic","Psybeam","Confusion","Swift"],"fillers":["Psybeam","Confusion","Swift"],"alts":[{"name":"Morning Sun","reason":"cura"},{"name":"Mud-Slap","reason":"cobertura","machine":"Mini"},{"name":"Sand-Attack","reason":"utilidade"}],"note":"XP e ₽ por hora em hunts viáveis até o Nv. 300, em faixas de 25 níveis.","targets":[{"types":["ghost"]},{"types":["ice"]},{"types":["ground"]}]},"pvp":{"tier":"A","score":66.6,"role":"special","priority":["spa","hp","def"],"natures":["Modest","Mild","Rash"],"moves":["Psybeam","Psychic","Mud-Slap","Morning Sun"],"note":"Duelo de referência: 69,2/100 (perfil especial). Gen 3: UUBL; set \"EspyJump\" com 2/4 golpes por nível (faltam Calm Mind, Substitute).","smogon":{"tier":"UUBL","covered":2,"slots":4}},"boss":{"tier":"A","score":48.6,"role":"special","priority":["spa"],"natures":["Mild","Modest","Rash"],"moves":["Psybeam","Psychic","Swift","Confusion"],"note":"Dano estimado por segundo contra um alvo só (boss): 119,6."},"general":{"tier":"A","score":65.7}},
      "197": {"id":197,"name":"Umbreon","types":["dark"],"stats":{"hp":95,"atk":65,"def":110,"spa":60,"spd":130,"spe":65},"pve":{"tier":"B","score":63.4,"role":"mixed","priority":["atk","spa","spe"],"natures":["Hasty","Naive","Lonely"],"moves":["Bite","Faint Attack","Dark Pulse","Take Down"],"fillers":["Dark Pulse","Take Down"],"alts":[{"name":"Moonlight","reason":"cura"},{"name":"Swift","reason":"cobertura","machine":"Mini"},{"name":"Quick Attack","reason":"cobertura"},{"name":"Confuse Ray","reason":"utilidade"}],"note":"XP e ₽ por hora em hunts viáveis até o Nv. 300, em faixas de 25 níveis.","targets":[{"types":["ghost"]},{"types":["psychic"]},{"types":["ground","psychic"]}]},"pvp":{"tier":"A","score":71,"role":"mixed","priority":["spa","atk","hp","spd"],"natures":["Brave","Sassy","Lax"],"moves":["Moonlight","Quick Attack","Dark Pulse","Mud-Slap"],"note":"Duelo de referência: 75,2/100 (perfil misto). Gen 3: UUBL; set \"Mean Look + Baton Pass\" com 3/4 golpes por nível (faltam Taunt).","smogon":{"tier":"UUBL","covered":3,"slots":4}},"boss":{"tier":"C","score":28.3,"role":"physical","priority":["atk"],"natures":["Adamant","Brave","Lonely"],"moves":["Bite","Quick Attack","Moonlight","Dark Pulse"],"fillers":["Moonlight","Dark Pulse"],"alts":[{"name":"Confuse Ray","reason":"utilidade"},{"name":"Sand-Attack","reason":"utilidade"}],"note":"Dano estimado por segundo contra um alvo só (boss): 69,7."},"general":{"tier":"B","score":54.2}},
      "198": {"id":198,"name":"Murkrow","types":["dark","flying"],"stats":{"hp":60,"atk":85,"def":42,"spa":85,"spd":42,"spe":91},"pve":{"tier":"B","score":65.7,"role":"physical","priority":["atk","spe"],"natures":["Brave","Adamant","Lonely"],"moves":["Peck","Faint Attack","Fly","Pursuit"],"fillers":["Peck"],"alts":[{"name":"Swift","reason":"cobertura","machine":"Mini"},{"name":"Astonish","reason":"cobertura"}],"note":"XP e ₽ por hora em hunts viáveis até o Nv. 300, em faixas de 25 níveis.","targets":[{"types":["ghost"]},{"types":["bug","ghost"]},{"types":["grass"]}]},"pvp":{"tier":"D","score":28.9,"role":"physical","priority":["atk"],"natures":["Adamant","Brave","Quiet"],"moves":["Faint Attack","Astonish","Fly","Mud-Slap"],"fillers":["Mud-Slap"],"note":"Duelo de referência: 31,6/100 (perfil físico). Gen 3: NU; set \"Choice Band\" com 0/4 golpes por nível (faltam Drill Peck, Hidden Power Ground / Hidden Power Fighting, Shadow Ball, Double-Edge).","smogon":{"tier":"NU","covered":0,"slots":4}},"boss":{"tier":"C","score":31.9,"role":"physical","priority":["atk","spe"],"natures":["Adamant","Lonely","Naughty"],"moves":["Astonish","Faint Attack","Pursuit","Fly"],"fillers":["Astonish"],"alts":[{"name":"Swift","reason":"cobertura","machine":"Mini"},{"name":"Mud-Slap","reason":"cobertura","machine":"Mini"},{"name":"Peck","reason":"dano"}],"note":"Dano estimado por segundo contra um alvo só (boss): 78,4."},"general":{"tier":"C","score":42.2}},
      "199": {"id":199,"name":"Slowking","types":["water","psychic"],"stats":{"hp":95,"atk":75,"def":80,"spa":100,"spd":110,"spe":30},"pve":{"tier":"B","score":64.3,"role":"special","priority":["spa"],"natures":["Mild","Modest","Rash"],"moves":["Surf","Water Gun","Psychic","Confusion"],"fillers":["Confusion"],"alts":[{"name":"Curse","reason":"reforço"},{"name":"Amnesia","reason":"reforço"},{"name":"Swift","reason":"cobertura","machine":"Mini"},{"name":"Yawn","reason":"utilidade"}],"note":"XP e ₽ por hora em hunts viáveis até o Nv. 300, em faixas de 25 níveis.","targets":[{"types":["ground","dragon"]},{"types":["ice"]},{"types":["bug","ghost"]}]},"pvp":{"tier":"A","score":65.7,"role":"special","priority":["spa","hp","def","spd"],"natures":["Bold","Calm","Modest"],"moves":["Surf","Water Gun","Psychic","Yawn"],"note":"Duelo de referência: 70,4/100 (perfil especial). Gen 3: UU; set \"Calm Mind\" com 2/4 golpes por nível (faltam Calm Mind, Rest).","smogon":{"tier":"UU","covered":2,"slots":4}},"boss":{"tier":"C","score":32.8,"role":"special","priority":["spa","spe"],"natures":["Mild","Modest","Rash"],"moves":["Surf","Water Gun","Psychic","Confusion"],"note":"Dano estimado por segundo contra um alvo só (boss): 80,6."},"general":{"tier":"B","score":54.3}},
      "200": {"id":200,"name":"Misdreavus","types":["ghost"],"stats":{"hp":60,"atk":60,"def":60,"spa":85,"spd":85,"spe":85},"pve":{"tier":"D","score":18.3,"role":"special","priority":["spa"],"natures":["Mild","Modest","Quiet"],"moves":["Psybeam","Swift","Confuse Ray","Growl"],"fillers":["Confuse Ray","Growl"],"note":"XP e ₽ por hora em hunts viáveis até o Nv. 300, em faixas de 25 níveis.","targets":[{"types":["bug","ghost"]},{"types":["bug","ground"]},{"types":["grass"]}]},"pvp":{"tier":"D","score":32.7,"role":"special","priority":["spa"],"natures":["Modest","Quiet","Timid"],"moves":["Psybeam","Swift","Confuse Ray","Growl"],"fillers":["Growl"],"note":"Duelo de referência: 29,8/100 (perfil especial). Gen 3: UU; set \"Perish Trapper\" com 2/4 golpes por nível (faltam Taunt / Destiny Bond, Protect).","smogon":{"tier":"UU","covered":2,"slots":4}},"boss":{"tier":"D","score":17.9,"role":"special","priority":["spa"],"natures":["Mild","Modest","Quiet"],"moves":["Psybeam","Swift","Confuse Ray","Growl"],"fillers":["Confuse Ray","Growl"],"note":"Dano estimado por segundo contra um alvo só (boss): 44,1."},"general":{"tier":"D","score":23}},
      "201": {"id":201,"name":"Unown","types":["psychic"],"stats":{"hp":48,"atk":72,"def":48,"spa":72,"spd":48,"spe":48},"pve":{"tier":"D","score":0,"role":"support","priority":["hp","def","spd"],"natures":[],"moves":["Hidden Power"],"note":"Os golpes naturais não causam dano mensurável (Transform, Sketch, Counter ou Present), então a nota fica em zero."},"pvp":{"tier":"D","score":1.9,"role":"support","priority":["hp","def","spd"],"natures":[],"moves":["Hidden Power"],"note":"Os golpes naturais não causam dano mensurável (Transform, Sketch, Counter ou Present), então a nota fica em zero.","smogon":{"tier":"ZU","covered":0,"slots":1}},"boss":{"tier":"D","score":0,"role":"support","priority":["hp","def","spd"],"natures":[],"moves":["Hidden Power"],"note":"Os golpes naturais não causam dano mensurável (Transform, Sketch, Counter ou Present), então a nota fica em zero."},"general":{"tier":"D","score":0.6}},
      "202": {"id":202,"name":"Wobbuffet","types":["psychic"],"stats":{"hp":190,"atk":33,"def":58,"spa":33,"spd":58,"spe":33},"pve":{"tier":"D","score":0,"role":"support","priority":["hp","def","spd"],"natures":[],"moves":["Safeguard","Charm","Encore"],"note":"Os golpes naturais não causam dano mensurável (Transform, Sketch, Counter ou Present), então a nota fica em zero."},"pvp":{"tier":"D","score":14.4,"role":"support","priority":["hp","def","spd"],"natures":[],"moves":["Safeguard","Charm","Encore"],"note":"Os golpes naturais não causam dano mensurável (Transform, Sketch, Counter ou Present), então a nota fica em zero.","smogon":{"tier":"UU","covered":4,"slots":4}},"boss":{"tier":"D","score":0,"role":"support","priority":["hp","def","spd"],"natures":[],"moves":["Safeguard","Charm","Encore"],"note":"Os golpes naturais não causam dano mensurável (Transform, Sketch, Counter ou Present), então a nota fica em zero."},"general":{"tier":"D","score":4.8}},
      "203": {"id":203,"name":"Girafarig","types":["normal","psychic"],"stats":{"hp":70,"atk":80,"def":65,"spa":90,"spd":65,"spe":85},"pve":{"tier":"C","score":55,"role":"mixed","priority":["atk","spa","spe"],"natures":["Hasty","Naive","Mild"],"moves":["Strength","Psybeam","Crunch","Confusion"],"note":"XP e ₽ por hora em hunts viáveis até o Nv. 300, em faixas de 25 níveis.","targets":[{"types":["ground","dragon"]},{"types":["bug","ghost"]},{"types":["water"]}]},"pvp":{"tier":"B","score":59.5,"role":"special","priority":["spa","hp","def","spd"],"natures":["Quiet","Bold","Relaxed"],"moves":["Psybeam","Swift","Agility","Confusion"],"note":"Duelo de referência: 63,6/100 (perfil especial). Gen 3: UU; set \"WishPasser\" com 2/4 golpes por nível (faltam Wish, Substitute).","smogon":{"tier":"UU","covered":2,"slots":4}},"boss":{"tier":"B","score":39.8,"role":"mixed","priority":["atk","spa"],"natures":["Mild","Quiet","Rash"],"moves":["Agility","Strength","Psybeam","Stomp"],"fillers":["Agility"],"alts":[{"name":"Crunch","reason":"cobertura"},{"name":"Astonish","reason":"cobertura"},{"name":"Confusion","reason":"dano"},{"name":"Swift","reason":"dano","machine":"Mini"}],"note":"Dano estimado por segundo contra um alvo só (boss): 97,9, com golpe de reforço mantido ativo."},"general":{"tier":"C","score":51.4}},
      "205": {"id":205,"name":"Forretress","types":["bug","steel"],"stats":{"hp":75,"atk":90,"def":140,"spa":60,"spd":60,"spe":40},"pve":{"tier":"C","score":44.5,"role":"physical","priority":["atk","spe"],"natures":["Hasty","Jolly","Naive"],"moves":["Double-Edge","Take Down","Strength","Rapid Spin"],"fillers":["Rapid Spin"],"alts":[{"name":"Protect","reason":"utilidade"},{"name":"Rock Smash","reason":"cobertura","machine":"HM"},{"name":"Tackle","reason":"dano"}],"note":"XP e ₽ por hora em hunts viáveis até o Nv. 300, em faixas de 25 níveis.","targets":[{"types":["grass"]},{"types":["water","dark"]},{"types":["psychic","fairy"]}]},"pvp":{"tier":"C","score":47.1,"role":"physical","priority":["atk","hp","def"],"natures":["Adamant","Naughty","Impish"],"moves":["Double-Edge","Strength","Protect","Take Down"],"fillers":["Take Down"],"note":"Duelo de referência: 38,7/100 (perfil físico). Gen 3: OU; set \"Standard\" com 4/4 golpes por nível.","smogon":{"tier":"OU","covered":4,"slots":4}},"boss":{"tier":"C","score":27.8,"role":"physical","priority":["atk","spe"],"natures":["Brave","Adamant","Lonely"],"moves":["Double-Edge","Take Down","Strength","Rapid Spin"],"fillers":["Take Down","Rapid Spin"],"alts":[{"name":"Protect","reason":"utilidade"}],"note":"Dano estimado por segundo contra um alvo só (boss): 68,5."},"general":{"tier":"C","score":39.8}},
      "206": {"id":206,"name":"Dunsparce","types":["normal"],"stats":{"hp":100,"atk":70,"def":70,"spa":65,"spd":65,"spe":45},"pve":{"tier":"D","score":37,"role":"physical","priority":["atk","spe"],"natures":["Brave","Quiet","Relaxed"],"moves":["Take Down","Strength","Pursuit","Astonish"],"note":"XP e ₽ por hora em hunts viáveis até o Nv. 300, em faixas de 25 níveis.","targets":[{"types":["bug","ghost"]},{"types":["water"]},{"types":["psychic","fairy"]}]},"pvp":{"tier":"C","score":38.2,"role":"physical","priority":["atk","hp","def","spe"],"natures":["Relaxed","Brave","Sassy"],"moves":["Glare","Strength","Pursuit","Screech"],"note":"Duelo de referência: 43,1/100 (perfil físico). Gen 3: PUBL; set \"Paraflinch\" com 0/4 golpes por nível (faltam Headbutt, Thunder Wave / Body Slam, Shadow Ball, Rock Slide).","smogon":{"tier":"PUBL","covered":0,"slots":4}},"boss":{"tier":"D","score":23.5,"role":"physical","priority":["atk","spe"],"natures":["Brave","Quiet","Relaxed"],"moves":["Take Down","Strength","Pursuit","Astonish"],"fillers":["Pursuit","Astonish"],"alts":[{"name":"Defense Curl","reason":"reforço"},{"name":"Yawn","reason":"utilidade"},{"name":"Glare","reason":"utilidade"}],"note":"Dano estimado por segundo contra um alvo só (boss): 57,9."},"general":{"tier":"D","score":32.9}},
      "207": {"id":207,"name":"Gligar","types":["ground","flying"],"stats":{"hp":65,"atk":75,"def":105,"spa":35,"spd":65,"spe":85},"pve":{"tier":"C","score":44.9,"role":"physical","priority":["atk"],"natures":["Adamant","Lonely","Naughty"],"moves":["Faint Attack","Strength","Poison Sting","Slash"],"note":"XP e ₽ por hora em hunts viáveis até o Nv. 300, em faixas de 25 níveis.","targets":[{"types":["ground","psychic"]},{"types":["bug","ghost"]},{"types":["psychic"]}]},"pvp":{"tier":"C","score":50.6,"role":"physical","priority":["atk","hp","def"],"natures":["Adamant","Impish","Lonely"],"moves":["Metal Claw","Quick Attack","Sand-Attack","Screech"],"note":"Duelo de referência: 54,2/100 (perfil físico). Gen 3: UU; set \"Swords Dance\" com 1/4 golpes por nível (faltam Swords Dance, Earthquake, Hidden Power Flying).","smogon":{"tier":"UU","covered":1,"slots":4}},"boss":{"tier":"B","score":38.4,"role":"physical","priority":["atk"],"natures":["Adamant","Lonely","Naughty"],"moves":["Metal Claw","Quick Attack","Harden","Poison Sting"],"fillers":["Harden","Poison Sting"],"alts":[{"name":"Sand-Attack","reason":"utilidade"},{"name":"Rock Smash","reason":"cobertura","machine":"HM"}],"note":"Dano estimado por segundo contra um alvo só (boss): 94,4."},"general":{"tier":"C","score":44.6}},
      "208": {"id":208,"name":"Steelix","types":["steel","ground"],"stats":{"hp":75,"atk":85,"def":200,"spa":55,"spd":65,"spe":30},"pve":{"tier":"C","score":51.1,"role":"physical","priority":["atk","spe"],"natures":["Adamant","Lonely","Naughty"],"moves":["Iron Tail","Crunch","Double-Edge","Rock Throw"],"note":"XP e ₽ por hora em hunts viáveis até o Nv. 300, em faixas de 25 níveis.","targets":[{"types":["ghost"]},{"types":["psychic"]},{"types":["psychic","fairy"]}]},"pvp":{"tier":"B","score":60.8,"role":"physical","priority":["atk","spe","hp","spd"],"natures":["Jolly","Adamant","Brave"],"moves":["Iron Tail","Screech","Crunch","Slam"],"fillers":["Slam"],"alts":[{"name":"Harden","reason":"reforço"},{"name":"Rock Throw","reason":"cobertura"},{"name":"Tackle","reason":"cobertura"}],"note":"Duelo de referência: 63,4/100 (perfil físico). Gen 3: UUBL; set \"Choice Band\" com 2/4 golpes por nível (faltam Earthquake, Explosion).","smogon":{"tier":"UUBL","covered":2,"slots":4}},"boss":{"tier":"C","score":30.6,"role":"physical","priority":["atk","spe"],"natures":["Adamant","Lonely","Naughty"],"moves":["Iron Tail","Double-Edge","Rock Throw","Slam"],"fillers":["Rock Throw","Slam"],"alts":[{"name":"Crunch","reason":"cobertura"},{"name":"Harden","reason":"reforço"},{"name":"Sand Tomb","reason":"cobertura"},{"name":"Tackle","reason":"dano"}],"note":"Dano estimado por segundo contra um alvo só (boss): 75,2."},"general":{"tier":"C","score":47.5}},
      "210": {"id":210,"name":"Granbull","types":["fairy"],"stats":{"hp":90,"atk":120,"def":75,"spa":60,"spd":60,"spe":45},"pve":{"tier":"C","score":54.2,"role":"physical","priority":["atk","spe"],"natures":["Adamant","Lonely","Naughty"],"moves":["Bite","Play Rough","Crunch","Take Down"],"note":"XP e ₽ por hora em hunts viáveis até o Nv. 300, em faixas de 25 níveis.","targets":[{"types":["ground","dragon"]},{"types":["ghost"]},{"types":["psychic"]}]},"pvp":{"tier":"C","score":48.9,"role":"physical","priority":["atk","hp","spd"],"natures":["Careful","Adamant","Brave"],"moves":["Bite","Play Rough","Tail Whip","Charm"],"note":"Duelo de referência: 54,5/100 (perfil físico). Gen 3: UU; set \"Offensive Utility\" com 0/4 golpes por nível (faltam Return / Body Slam, Focus Punch / Earthquake, Shadow Ball, Heal Bell / Rest).","smogon":{"tier":"UU","covered":0,"slots":4}},"boss":{"tier":"B","score":37.5,"role":"physical","priority":["atk","spe"],"natures":["Adamant","Lonely","Naughty"],"moves":["Take Down","Play Rough","Crunch","Strength"],"fillers":["Take Down"],"alts":[{"name":"Lick","reason":"cobertura"},{"name":"Rock Smash","reason":"cobertura","machine":"HM"},{"name":"Bite","reason":"dano"},{"name":"Tackle","reason":"dano"}],"note":"Dano estimado por segundo contra um alvo só (boss): 92,3."},"general":{"tier":"C","score":46.9}},
      "211": {"id":211,"name":"Qwilfish","types":["water","poison"],"stats":{"hp":65,"atk":95,"def":75,"spa":55,"spd":55,"spe":85},"pve":{"tier":"C","score":49.1,"role":"physical","priority":["atk","spe"],"natures":["Adamant","Lonely","Naughty"],"moves":["Waterfall","Astonish","Take Down","Dive"],"note":"XP e ₽ por hora em hunts viáveis até o Nv. 300, em faixas de 25 níveis.","targets":[{"types":["bug","ghost"]},{"types":["water"]},{"types":["fire"]}]},"pvp":{"tier":"C","score":44.4,"role":"physical","priority":["atk","hp"],"natures":["Adamant","Naughty","Lonely"],"moves":["Take Down","Waterfall","Harden","Dive"],"note":"Duelo de referência: 43,7/100 (perfil físico). Gen 3: UU; set \"Spiker\" com 2/4 golpes por nível (faltam Sludge Bomb, Destiny Bond / Self-Destruct).","smogon":{"tier":"UU","covered":2,"slots":4}},"boss":{"tier":"C","score":33.4,"role":"physical","priority":["atk","spe"],"natures":["Adamant","Lonely","Naughty"],"moves":["Take Down","Waterfall","Pin Missile","Dive"],"note":"Dano estimado por segundo contra um alvo só (boss): 82,2."},"general":{"tier":"C","score":42.3}},
      "212": {"id":212,"name":"Scizor","types":["bug","steel"],"stats":{"hp":70,"atk":130,"def":100,"spa":55,"spd":80,"spe":65},"pve":{"tier":"C","score":56.3,"role":"physical","priority":["atk","spe"],"natures":["Adamant","Lonely","Naughty"],"moves":["Metal Claw","Slash","Wing Attack","False Swipe"],"fillers":["False Swipe"],"alts":[{"name":"Agility","reason":"reforço"},{"name":"Swords Dance","reason":"reforço"},{"name":"Pursuit","reason":"cobertura"},{"name":"Fury Cutter","reason":"cobertura"}],"note":"XP e ₽ por hora em hunts viáveis até o Nv. 300, em faixas de 25 níveis.","targets":[{"types":["grass"]},{"types":["bug","flying"]},{"types":["bug","ghost"]}]},"pvp":{"tier":"S","score":76.5,"role":"physical","priority":["atk","hp","spe","spd"],"natures":["Jolly","Hasty","Naive"],"moves":["Metal Claw","Agility","Swords Dance","Wing Attack"],"note":"Duelo de referência: 82,8/100 (perfil físico). Gen 3: UUBL; set \"Swords Dance\" com 2/4 golpes por nível (faltam Silver Wind, Hidden Power Rock).","smogon":{"tier":"UUBL","covered":2,"slots":4}},"boss":{"tier":"S","score":100,"role":"physical","priority":["atk","spe"],"natures":["Adamant","Lonely","Naughty"],"moves":["Metal Claw","Quick Attack","Swords Dance","False Swipe"],"fillers":["False Swipe"],"alts":[{"name":"Double Team","reason":"reforço"},{"name":"Pursuit","reason":"cobertura"},{"name":"Fury Cutter","reason":"cobertura"}],"note":"Dano estimado por segundo contra um alvo só (boss): 246, com golpe de reforço mantido ativo."},"general":{"tier":"S","score":77.6}},
      "213": {"id":213,"name":"Shuckle","types":["bug","rock"],"stats":{"hp":20,"atk":10,"def":230,"spa":10,"spd":230,"spe":5},"pve":{"tier":"D","score":3.7,"role":"physical","priority":["atk"],"natures":["Adamant","Brave","Lonely"],"moves":["Mud-Slap","Wrap","Constrict","Rest"],"fillers":["Wrap","Constrict","Rest"],"alts":[{"name":"Withdraw","reason":"reforço"},{"name":"Strength","reason":"cobertura","machine":"HM"},{"name":"Rock Smash","reason":"cobertura","machine":"HM"}],"note":"XP e ₽ por hora em hunts viáveis até o Nv. 300, em faixas de 25 níveis.","targets":[{"types":["bug","ghost"]}]},"pvp":{"tier":"D","score":14.4,"role":"physical","priority":["atk","hp","spd"],"natures":["Sassy","Careful","Brave"],"moves":["Strength","Rest","Withdraw","Mud-Slap"],"note":"Duelo de referência: 11,6/100 (perfil físico). Gen 3: PU; set \"Mixed Wall\" com 3/4 golpes por nível (faltam Toxic).","smogon":{"tier":"PU","covered":3,"slots":4}},"boss":{"tier":"D","score":3.1,"role":"physical","priority":["atk"],"natures":["Adamant","Brave","Lonely"],"moves":["Strength","Rest","Wrap","Mud-Slap"],"fillers":["Rest","Wrap","Mud-Slap"],"alts":[{"name":"Withdraw","reason":"reforço"},{"name":"Rock Smash","reason":"cobertura","machine":"HM"}],"note":"Dano estimado por segundo contra um alvo só (boss): 7,7."},"general":{"tier":"D","score":7.1}},
      "214": {"id":214,"name":"Heracross","types":["bug","fighting"],"stats":{"hp":80,"atk":125,"def":75,"spa":40,"spd":95,"spe":85},"pve":{"tier":"B","score":64.6,"role":"physical","priority":["atk","spe"],"natures":["Hasty","Jolly","Naive"],"moves":["Brick Break","Horn Attack","Megahorn","Take Down"],"note":"XP e ₽ por hora em hunts viáveis até o Nv. 300, em faixas de 25 níveis.","targets":[{"types":["ice"]},{"types":["water","dark"]},{"types":["water"]}]},"pvp":{"tier":"A","score":63.3,"role":"physical","priority":["atk","hp","def","spd"],"natures":["Adamant","Brave","Lonely"],"moves":["Brick Break","Take Down","Leer","Strength"],"note":"Duelo de referência: 61,1/100 (perfil físico). Gen 3: OU; set \"Standard\" com 3/4 golpes por nível (faltam Rock Slide).","smogon":{"tier":"OU","covered":3,"slots":4}},"boss":{"tier":"A","score":53.1,"role":"physical","priority":["atk","spe"],"natures":["Adamant","Lonely","Naughty"],"moves":["Brick Break","Horn Attack","Strength","Megahorn"],"note":"Dano estimado por segundo contra um alvo só (boss): 130,7."},"general":{"tier":"A","score":60.3}},
      "215": {"id":215,"name":"Sneasel","types":["dark","ice"],"stats":{"hp":55,"atk":95,"def":55,"spa":35,"spd":75,"spe":115},"pve":{"tier":"C","score":56.6,"role":"physical","priority":["atk","spe"],"natures":["Hasty","Jolly","Naive"],"moves":["Faint Attack","Slash","Metal Claw","Scratch"],"fillers":["Metal Claw","Scratch"],"alts":[{"name":"Agility","reason":"reforço"},{"name":"Strength","reason":"dano","machine":"HM"}],"note":"XP e ₽ por hora em hunts viáveis até o Nv. 300, em faixas de 25 níveis.","targets":[{"types":["ground","psychic"]},{"types":["ice"]},{"types":["bug","ghost"]}]},"pvp":{"tier":"C","score":45.1,"role":"physical","priority":["atk","hp","def"],"natures":["Adamant","Naughty","Impish"],"moves":["Faint Attack","Slash","Agility","Metal Claw"],"note":"Duelo de referência: 51,1/100 (perfil físico). Gen 3: RU; set \"Physical Attacker\" com 0/4 golpes por nível (faltam Shadow Ball, Brick Break, Double-Edge, Swords Dance).","smogon":{"tier":"RU","covered":0,"slots":4}},"boss":{"tier":"A","score":46.7,"role":"physical","priority":["atk","spe"],"natures":["Adamant","Lonely","Naughty"],"moves":["Faint Attack","Metal Claw","Quick Attack","Scratch"],"fillers":["Faint Attack","Scratch"],"note":"Dano estimado por segundo contra um alvo só (boss): 114,9."},"general":{"tier":"C","score":49.5}},
      "217": {"id":217,"name":"Ursaring","types":["normal"],"stats":{"hp":90,"atk":130,"def":75,"spa":75,"spd":75,"spe":55},"pve":{"tier":"B","score":60.6,"role":"physical","priority":["atk"],"natures":["Adamant","Lonely","Naughty"],"moves":["Slash","Play Rough","Strength","Metal Claw"],"note":"XP e ₽ por hora em hunts viáveis até o Nv. 300, em faixas de 25 níveis.","targets":[{"types":["ground","dragon"]},{"types":["ice"]},{"types":["water"]}]},"pvp":{"tier":"S","score":78.9,"role":"physical","priority":["atk","hp","def","spd"],"natures":["Careful","Impish","Relaxed"],"moves":["Thrash","Leer","Slash","Play Rough"],"fillers":["Slash","Play Rough"],"alts":[{"name":"Rest","reason":"cura"},{"name":"Faint Attack","reason":"cobertura"},{"name":"Metal Claw","reason":"cobertura","machine":"Mini"},{"name":"Fury Swipes","reason":"dano"}],"note":"Duelo de referência: 91,3/100 (perfil físico). Gen 3: UUBL; set \"Choice Band\" com 0/4 golpes por nível (faltam Return, Earthquake, Hidden Power Ghost, Focus Punch / Sleep Talk).","smogon":{"tier":"UUBL","covered":0,"slots":4}},"boss":{"tier":"S","score":77.6,"role":"physical","priority":["atk"],"natures":["Adamant","Lonely","Naughty"],"moves":["Thrash","Slash","Play Rough","Faint Attack"],"fillers":["Play Rough","Faint Attack"],"alts":[{"name":"Rest","reason":"cura"},{"name":"Metal Claw","reason":"cobertura","machine":"Mini"},{"name":"Lick","reason":"cobertura"},{"name":"Fury Swipes","reason":"dano"}],"note":"Dano estimado por segundo contra um alvo só (boss): 191."},"general":{"tier":"S","score":72.4}},
      "219": {"id":219,"name":"Magcargo","types":["fire","rock"],"stats":{"hp":50,"atk":50,"def":120,"spa":80,"spd":80,"spe":30},"pve":{"tier":"C","score":53.4,"role":"special","priority":["spa"],"natures":["Mild","Modest","Rash"],"moves":["Flamethrower","Ember","Smog","Mud-Slap"],"fillers":["Smog","Mud-Slap"],"alts":[{"name":"Harden","reason":"reforço"},{"name":"Amnesia","reason":"reforço"},{"name":"Yawn","reason":"utilidade"}],"note":"XP e ₽ por hora em hunts viáveis até o Nv. 300, em faixas de 25 níveis.","targets":[{"types":["steel","fairy"]},{"types":["ice"]},{"types":["bug","ghost"]}]},"pvp":{"tier":"D","score":36.2,"role":"special","priority":["spa","hp","def"],"natures":["Modest","Bold","Mild"],"moves":["Ember","Flamethrower","Amnesia","Harden"],"note":"Duelo de referência: 41/100 (perfil especial). Gen 3: ZU; set \"Specially Defensive\" com 2/4 golpes por nível (faltam Rest, Sleep Talk).","smogon":{"tier":"ZU","covered":2,"slots":4}},"boss":{"tier":"D","score":22.2,"role":"special","priority":["spa"],"natures":["Mild","Modest","Rash"],"moves":["Ember","Flamethrower","Mud-Slap","Smog"],"fillers":["Mud-Slap","Smog"],"alts":[{"name":"Harden","reason":"reforço"},{"name":"Amnesia","reason":"reforço"},{"name":"Yawn","reason":"utilidade"}],"note":"Dano estimado por segundo contra um alvo só (boss): 54,6."},"general":{"tier":"C","score":37.3}},
      "221": {"id":221,"name":"Piloswine","types":["ice","ground"],"stats":{"hp":100,"atk":100,"def":80,"spa":60,"spd":60,"spe":50},"pve":{"tier":"C","score":43,"role":"physical","priority":["atk","spe"],"natures":["Adamant","Lonely","Naughty"],"moves":["Horn Attack","Take Down","Fury Attack","Tackle"],"fillers":["Fury Attack","Tackle"],"alts":[{"name":"Amnesia","reason":"reforço"},{"name":"Rock Smash","reason":"cobertura","machine":"HM"},{"name":"Strength","reason":"dano","machine":"HM"}],"note":"XP e ₽ por hora em hunts viáveis até o Nv. 300, em faixas de 25 níveis.","targets":[{"types":["ground","dragon"]},{"types":["bug","flying"]},{"types":["psychic"]}]},"pvp":{"tier":"D","score":30,"role":"physical","priority":["atk","spe"],"natures":["Adamant","Jolly","Impish"],"moves":["Horn Attack","Rock Smash","Strength","Amnesia"],"note":"Duelo de referência: 31/100 (perfil físico). Gen 3: PUBL; set \"Choice Band\" com 1/4 golpes por nível (faltam Earthquake, Rock Slide, Double-Edge).","smogon":{"tier":"PUBL","covered":1,"slots":4}},"boss":{"tier":"C","score":26.2,"role":"physical","priority":["atk","spe"],"natures":["Adamant","Lonely","Naughty"],"moves":["Horn Attack","Take Down","Strength","Fury Attack"],"fillers":["Fury Attack"],"alts":[{"name":"Amnesia","reason":"reforço"},{"name":"Rock Smash","reason":"cobertura","machine":"HM"},{"name":"Tackle","reason":"dano"}],"note":"Dano estimado por segundo contra um alvo só (boss): 64,5."},"general":{"tier":"D","score":33.1}},
      "222": {"id":222,"name":"Corsola","types":["water","rock"],"stats":{"hp":55,"atk":55,"def":85,"spa":65,"spd":85,"spe":35},"pve":{"tier":"C","score":53,"role":"special","priority":["spa"],"natures":["Mild","Modest","Rash"],"moves":["Surf","BubbleBeam","AncientPower","Recover"],"fillers":["AncientPower","Recover"],"alts":[{"name":"Harden","reason":"reforço"}],"note":"XP e ₽ por hora em hunts viáveis até o Nv. 300, em faixas de 25 níveis.","targets":[{"types":["rock","bug"]},{"types":["bug","ghost"]},{"types":["fire","ground"]}]},"pvp":{"tier":"D","score":35,"role":"special","priority":["spa","hp"],"natures":["Timid","Calm","Modest"],"moves":["BubbleBeam","Recover","AncientPower","Mud-Slap"],"fillers":["Mud-Slap"],"note":"Duelo de referência: 38,1/100 (perfil especial). Gen 3: ZU; set \"Calm Mind\" com 3/4 golpes por nível (faltam Calm Mind).","smogon":{"tier":"ZU","covered":3,"slots":4}},"boss":{"tier":"C","score":25.5,"role":"special","priority":["spa"],"natures":["Mild","Modest","Rash"],"moves":["Surf","BubbleBeam","AncientPower","Recover"],"fillers":["Recover"],"alts":[{"name":"Harden","reason":"reforço"},{"name":"Mud-Slap","reason":"cobertura","machine":"Mini"},{"name":"Bubble","reason":"dano"}],"note":"Dano estimado por segundo contra um alvo só (boss): 62,7."},"general":{"tier":"C","score":37.8}},
      "224": {"id":224,"name":"Octillery","types":["water"],"stats":{"hp":75,"atk":105,"def":75,"spa":105,"spd":75,"spe":45},"pve":{"tier":"B","score":69.2,"role":"special","priority":["spa","spe"],"natures":["Mild","Modest","Rash"],"moves":["Surf","BubbleBeam","Octazooka","Ice Beam"],"fillers":["Ice Beam"],"alts":[{"name":"Hyper Beam","reason":"área"},{"name":"Psybeam","reason":"área"},{"name":"Swift","reason":"cobertura","machine":"Mini"},{"name":"Constrict","reason":"cobertura"}],"note":"XP e ₽ por hora em hunts viáveis até o Nv. 300, em faixas de 25 níveis.","targets":[{"types":["steel","rock"]},{"types":["fire","ground"]},{"types":["bug","ghost"]}]},"pvp":{"tier":"B","score":57.4,"role":"special","priority":["spa","hp","spd","def"],"natures":["Calm","Sassy","Gentle"],"moves":["Surf","Ice Beam","Psybeam","Octazooka"],"fillers":["Psybeam"],"alts":[{"name":"Swift","reason":"cobertura","machine":"Mini"},{"name":"Constrict","reason":"cobertura"},{"name":"Aurora Beam","reason":"dano"},{"name":"Water Gun","reason":"dano"}],"note":"Duelo de referência: 63,1/100 (perfil especial). Gen 3: NU; set \"Baton Pass Receiver\" com 2/4 golpes por nível (faltam Hidden Power Electric, Substitute).","smogon":{"tier":"NU","covered":2,"slots":4}},"boss":{"tier":"B","score":42.8,"role":"mixed","priority":["spa","atk","spe"],"natures":["Mild","Rash","Hasty"],"moves":["Surf","BubbleBeam","Waterfall","Ice Beam"],"fillers":["Ice Beam"],"alts":[{"name":"Psybeam","reason":"cobertura"},{"name":"Aurora Beam","reason":"cobertura"},{"name":"Octazooka","reason":"dano"},{"name":"Water Gun","reason":"dano"}],"note":"Dano estimado por segundo contra um alvo só (boss): 105,4."},"general":{"tier":"B","score":56.5}},
      "225": {"id":225,"name":"Delibird","types":["ice","flying"],"stats":{"hp":45,"atk":55,"def":45,"spa":65,"spd":45,"spe":75},"pve":{"tier":"D","score":4.3,"role":"special","priority":["spa"],"natures":["Mild","Modest","Quiet"],"moves":["Mud-Slap","Swift"],"note":"XP e ₽ por hora em hunts viáveis até o Nv. 300, em faixas de 25 níveis.","warn":["Só 2 golpes: a espécie não tem outros golpes por nível (HMs e TMs só entram quando rendem)."],"targets":[{"types":["bug","ghost"]},{"types":["bug"]},{"types":["water"]}]},"pvp":{"tier":"D","score":6.8,"role":"special","priority":["spa"],"natures":["Mild","Modest","Quiet"],"moves":["Swift","Mud-Slap"],"note":"Duelo de referência: 5,8/100 (perfil especial). Gen 3: ZU; set \"Substitute + 3 Attacks\" com 0/4 golpes por nível (faltam Substitute, Aerial Ace, Ice Beam, Hidden Power Ground).","warn":["Só 2 golpes: a espécie não tem outros golpes por nível (HMs e TMs só entram quando rendem)."],"smogon":{"tier":"ZU","covered":0,"slots":4}},"boss":{"tier":"D","score":7.2,"role":"special","priority":["spa"],"natures":["Mild","Modest","Quiet"],"moves":["Swift","Mud-Slap"],"note":"Dano estimado por segundo contra um alvo só (boss): 17,8.","warn":["Só 2 golpes: a espécie não tem outros golpes por nível (HMs e TMs só entram quando rendem)."]},"general":{"tier":"D","score":6.1}},
      "226": {"id":226,"name":"Mantine","types":["water","flying"],"stats":{"hp":65,"atk":40,"def":70,"spa":80,"spd":140,"spe":70},"pve":{"tier":"B","score":69.4,"role":"special","priority":["spa"],"natures":["Mild","Modest","Quiet"],"moves":["Surf","Bubble","Water Pulse","Agility"],"fillers":["Agility"],"alts":[{"name":"Supersonic","reason":"utilidade"},{"name":"Confuse Ray","reason":"utilidade"}],"note":"XP e ₽ por hora em hunts viáveis até o Nv. 300, em faixas de 25 níveis.","targets":[{"types":["fire","ground"]},{"types":["ghost"]},{"types":["bug","ghost"]}]},"pvp":{"tier":"B","score":55.1,"role":"special","priority":["spa","hp","spd","def"],"natures":["Quiet","Modest","Calm"],"moves":["Surf","BubbleBeam","Swift","Agility"],"note":"Duelo de referência: 61,4/100 (perfil especial). Gen 3: RU; set \"Hazer\" com 1/4 golpes por nível (faltam Ice Beam, Haze, Toxic).","smogon":{"tier":"RU","covered":1,"slots":4}},"boss":{"tier":"C","score":33.7,"role":"special","priority":["spa"],"natures":["Mild","Modest","Quiet"],"moves":["Surf","BubbleBeam","Water Pulse","Supersonic"],"fillers":["Supersonic"],"alts":[{"name":"Confuse Ray","reason":"utilidade"},{"name":"Agility","reason":"reforço"},{"name":"Swift","reason":"cobertura","machine":"Mini"},{"name":"Twister","reason":"cobertura","machine":"Mini"}],"note":"Dano estimado por segundo contra um alvo só (boss): 82,8."},"general":{"tier":"B","score":52.7}},
      "227": {"id":227,"name":"Skarmory","types":["steel","flying"],"stats":{"hp":65,"atk":80,"def":140,"spa":40,"spd":70,"spe":70},"pve":{"tier":"C","score":57,"role":"physical","priority":["atk","spe"],"natures":["Adamant","Lonely","Naughty"],"moves":["Peck","Steel Wing","Fly","Pursuit"],"note":"XP e ₽ por hora em hunts viáveis até o Nv. 300, em faixas de 25 níveis.","targets":[{"types":["grass"]},{"types":["bug","ghost"]},{"types":["bug","water"]}]},"pvp":{"tier":"S","score":77.7,"role":"physical","priority":["atk","hp","spd"],"natures":["Adamant","Careful","Lonely"],"moves":["Steel Wing","Peck","Agility","Leer"],"note":"Duelo de referência: 80,9/100 (perfil físico). Gen 3: OU; set \"Defensive Spikes\" com 2/4 golpes por nível (faltam Whirlwind / Roar, Toxic / Taunt).","smogon":{"tier":"OU","covered":2,"slots":4}},"boss":{"tier":"C","score":31.3,"role":"physical","priority":["atk"],"natures":["Adamant","Lonely","Naughty"],"moves":["Steel Wing","Peck","Agility","Fly"],"note":"Dano estimado por segundo contra um alvo só (boss): 77, com golpe de reforço mantido ativo."},"general":{"tier":"B","score":55.3}},
      "229": {"id":229,"name":"Houndoom","types":["dark","fire"],"stats":{"hp":75,"atk":90,"def":50,"spa":110,"spd":80,"spe":95},"pve":{"tier":"B","score":69.9,"role":"special","priority":["spa","spe"],"natures":["Mild","Modest","Rash"],"moves":["Flamethrower","Ember","Howl","Leer"],"fillers":["Howl","Leer"],"alts":[{"name":"Smog","reason":"área"},{"name":"Swift","reason":"cobertura","machine":"Mini"},{"name":"Mud-Slap","reason":"cobertura","machine":"Mini"}],"note":"XP e ₽ por hora em hunts viáveis até o Nv. 300, em faixas de 25 níveis.","targets":[{"types":["ice"]},{"types":["steel","fairy"]},{"types":["grass"]}]},"pvp":{"tier":"B","score":60.1,"role":"special","priority":["spa","hp","def","spd"],"natures":["Bold","Relaxed","Modest"],"moves":["Ember","Flamethrower","Mud-Slap","Howl"],"fillers":["Howl"],"alts":[{"name":"Smog","reason":"cobertura"}],"note":"Duelo de referência: 59/100 (perfil especial). Gen 3: UUBL; set \"Pursuit\" com 3/4 golpes por nível (faltam Will-O-Wisp / Toxic).","smogon":{"tier":"UUBL","covered":3,"slots":4}},"boss":{"tier":"B","score":40.7,"role":"special","priority":["spa","spe"],"natures":["Mild","Modest","Rash"],"moves":["Ember","Flamethrower","Swift","Smog"],"fillers":["Smog"],"alts":[{"name":"Howl","reason":"reforço"},{"name":"Mud-Slap","reason":"cobertura","machine":"Mini"}],"note":"Dano estimado por segundo contra um alvo só (boss): 100,2."},"general":{"tier":"B","score":56.9}},
      "230": {"id":230,"name":"Kingdra","types":["water","dragon"],"stats":{"hp":75,"atk":95,"def":95,"spa":95,"spd":95,"spe":85},"pve":{"tier":"A","score":74.2,"role":"special","priority":["spa"],"natures":["Mild","Modest","Quiet"],"moves":["Surf","Water Gun","Hydro Pump","Waterfall"],"note":"XP e ₽ por hora em hunts viáveis até o Nv. 300, em faixas de 25 níveis.","targets":[{"types":["rock","bug"]},{"types":["fire","ground"]},{"types":["ghost"]}]},"pvp":{"tier":"A","score":70.7,"role":"mixed","priority":["atk","spa","hp","spd"],"natures":["Hasty","Naive","Sassy"],"moves":["Surf","Waterfall","Dragon Dance","Smokescreen"],"note":"Duelo de referência: 75,5/100 (perfil misto). Gen 3: UUBL; set \"Rain Dance Sweeper\" com 2/4 golpes por nível (faltam Rain Dance, Ice Beam).","smogon":{"tier":"UUBL","covered":2,"slots":4}},"boss":{"tier":"B","score":44,"role":"mixed","priority":["atk","spa"],"natures":["Lonely","Naughty","Brave"],"moves":["Surf","Waterfall","Dive","Dragon Dance"],"note":"Dano estimado por segundo contra um alvo só (boss): 108,3, com golpe de reforço mantido ativo."},"general":{"tier":"A","score":63}},
      "232": {"id":232,"name":"Donphan","types":["ground"],"stats":{"hp":90,"atk":120,"def":120,"spa":60,"spd":60,"spe":50},"pve":{"tier":"S","score":87.1,"role":"physical","priority":["atk","spe"],"natures":["Adamant","Lonely","Naughty"],"moves":["Earthquake","Horn Attack","Double-Edge","Take Down"],"fillers":["Horn Attack","Take Down"],"alts":[{"name":"Rapid Spin","reason":"área"},{"name":"Defense Curl","reason":"reforço"},{"name":"Rollout","reason":"cobertura"},{"name":"Rock Smash","reason":"cobertura","machine":"HM"}],"note":"XP e ₽ por hora em hunts viáveis até o Nv. 300, em faixas de 25 níveis.","targets":[{"types":["steel","fairy"]},{"types":["electric"]},{"types":["ground"]}]},"pvp":{"tier":"B","score":57,"role":"physical","priority":["atk","hp","def"],"natures":["Brave","Relaxed","Impish"],"moves":["Horn Attack","Growl","Defense Curl","Earthquake"],"note":"Duelo de referência: 58,9/100 (perfil físico). Gen 3: UUBL; set \"Tank\" com 2/4 golpes por nível (faltam Hidden Power Rock, Rest).","smogon":{"tier":"UUBL","covered":2,"slots":4}},"boss":{"tier":"A","score":44.1,"role":"physical","priority":["atk","spe"],"natures":["Adamant","Lonely","Naughty"],"moves":["Double-Edge","Strength","Earthquake","Defense Curl"],"fillers":["Defense Curl"],"alts":[{"name":"Take Down","reason":"dano"},{"name":"Horn Attack","reason":"dano"}],"note":"Dano estimado por segundo contra um alvo só (boss): 108,4."},"general":{"tier":"A","score":62.7}},
      "233": {"id":233,"name":"Porygon2","types":["normal"],"stats":{"hp":85,"atk":80,"def":90,"spa":105,"spd":95,"spe":60},"pve":{"tier":"C","score":47.2,"role":"special","priority":["spa"],"natures":["Mild","Modest","Quiet"],"moves":["Tri Attack","Psybeam","Swift","Recover"],"fillers":["Recover"],"alts":[{"name":"Agility","reason":"reforço"},{"name":"Defense Curl","reason":"reforço"}],"note":"XP e ₽ por hora em hunts viáveis até o Nv. 300, em faixas de 25 níveis.","targets":[{"types":["ground","dragon"]},{"types":["ice"]},{"types":["water","flying"]}]},"pvp":{"tier":"A","score":64.5,"role":"special","priority":["spa","hp","spd","def"],"natures":["Modest","Mild","Rash"],"moves":["Recover","Psybeam","Tri Attack","Zap Cannon"],"note":"Duelo de referência: 74,1/100 (perfil especial). Gen 3: (OU); set \"Standard\" com 1/4 golpes por nível (faltam Ice Beam, Thunderbolt / Thunder / Toxic, Thunder Wave / Toxic).","smogon":{"tier":"(OU)","covered":1,"slots":4}},"boss":{"tier":"C","score":33.7,"role":"special","priority":["spa"],"natures":["Mild","Modest","Rash"],"moves":["Swift","Psybeam","Tri Attack","Agility"],"note":"Dano estimado por segundo contra um alvo só (boss): 83, com golpe de reforço mantido ativo."},"general":{"tier":"C","score":48.5}},
      "234": {"id":234,"name":"Stantler","types":["normal"],"stats":{"hp":73,"atk":95,"def":62,"spa":85,"spd":65,"spe":85},"pve":{"tier":"C","score":45.4,"role":"physical","priority":["atk","spe"],"natures":["Hasty","Naive","Jolly"],"moves":["Stomp","Take Down","Mud-Slap","Astonish"],"note":"XP e ₽ por hora em hunts viáveis até o Nv. 300, em faixas de 25 níveis.","targets":[{"types":["bug","ghost"]},{"types":["water"]},{"types":["water","flying"]}]},"pvp":{"tier":"C","score":44.9,"role":"physical","priority":["atk","spe"],"natures":["Adamant","Jolly","Brave"],"moves":["Take Down","Stomp","Leer","Confuse Ray"],"note":"Duelo de referência: 45,4/100 (perfil físico). Gen 3: RU; set \"Calm Mind\" com 2/4 golpes por nível (faltam Thunderbolt, Psychic / Hidden Power Ice).","smogon":{"tier":"RU","covered":2,"slots":4}},"boss":{"tier":"B","score":41.2,"role":"mixed","priority":["atk","spa","spe"],"natures":["Lonely","Naughty","Brave"],"moves":["Take Down","Astonish","Stomp","Swift"],"fillers":["Astonish"],"alts":[{"name":"Calm Mind","reason":"reforço"},{"name":"Mud-Slap","reason":"cobertura","machine":"Mini"},{"name":"Hypnosis","reason":"utilidade"},{"name":"Confuse Ray","reason":"utilidade"}],"note":"Dano estimado por segundo contra um alvo só (boss): 101,3."},"general":{"tier":"C","score":43.8}},
      "235": {"id":235,"name":"Smeargle","types":["normal"],"stats":{"hp":55,"atk":20,"def":35,"spa":20,"spd":45,"spe":75},"pve":{"tier":"D","score":0,"role":"support","priority":["hp","def","spd"],"natures":[],"moves":[],"note":"Os golpes naturais não causam dano mensurável (Transform, Sketch, Counter ou Present), então a nota fica em zero."},"pvp":{"tier":"D","score":5,"role":"support","priority":["hp","def","spd"],"natures":[],"moves":[],"note":"Os golpes naturais não causam dano mensurável (Transform, Sketch, Counter ou Present), então a nota fica em zero.","smogon":{"tier":"UUBL","covered":0,"slots":4}},"boss":{"tier":"D","score":0,"role":"support","priority":["hp","def","spd"],"natures":[],"moves":[],"note":"Os golpes naturais não causam dano mensurável (Transform, Sketch, Counter ou Present), então a nota fica em zero."},"general":{"tier":"D","score":1.7}},
      "237": {"id":237,"name":"Hitmontop","types":["fighting"],"stats":{"hp":50,"atk":95,"def":95,"spa":35,"spd":110,"spe":70},"pve":{"tier":"C","score":53.6,"role":"physical","priority":["atk","spe"],"natures":["Hasty","Jolly","Naive"],"moves":["Rolling Kick","Strength","Triple Kick","Agility"],"fillers":["Agility"],"alts":[{"name":"Detect","reason":"utilidade"},{"name":"Rapid Spin","reason":"área"},{"name":"Pursuit","reason":"cobertura"},{"name":"Quick Attack","reason":"dano"}],"note":"XP e ₽ por hora em hunts viáveis até o Nv. 300, em faixas de 25 níveis.","targets":[{"types":["ice"]},{"types":["water"]},{"types":["water","dark"]}]},"pvp":{"tier":"B","score":57,"role":"physical","priority":["atk","hp","spd","def"],"natures":["Brave","Sassy","Relaxed"],"moves":["Rock Smash","Detect","Agility","Rolling Kick"],"note":"Duelo de referência: 60,6/100 (perfil físico). Gen 3: UU; set \"Counter\" com 2/4 golpes por nível (faltam Brick Break / High Jump Kick, Hidden Power Ghost).","smogon":{"tier":"UU","covered":2,"slots":4}},"boss":{"tier":"C","score":32.9,"role":"physical","priority":["atk"],"natures":["Adamant","Lonely","Naughty"],"moves":["Quick Attack","Strength","Rolling Kick","Triple Kick"],"note":"Dano estimado por segundo contra um alvo só (boss): 81."},"general":{"tier":"C","score":47.8}},
      "241": {"id":241,"name":"Miltank","types":["normal"],"stats":{"hp":95,"atk":80,"def":105,"spa":40,"spd":70,"spe":100},"pve":{"tier":"C","score":57.3,"role":"physical","priority":["atk"],"natures":["Adamant","Lonely","Naughty"],"moves":["Strength","Body Slam","Rollout","Play Rough"],"fillers":["Rollout"],"alts":[{"name":"Stomp","reason":"área"},{"name":"Milk Drink","reason":"cura"},{"name":"Defense Curl","reason":"reforço"},{"name":"Tackle","reason":"dano"}],"note":"XP e ₽ por hora em hunts viáveis até o Nv. 300, em faixas de 25 níveis.","targets":[{"types":["ground","dragon"]},{"types":["water","dark"]},{"types":["water"]}]},"pvp":{"tier":"S","score":75.4,"role":"physical","priority":["atk","spd","spe","hp"],"natures":["Naughty","Adamant","Naive"],"moves":["Body Slam","Strength","Milk Drink","Play Rough"],"note":"Duelo de referência: 77,5/100 (perfil físico). Gen 3: UUBL; set \"Curse\" com 3/4 golpes por nível (faltam Curse).","smogon":{"tier":"UUBL","covered":3,"slots":4}},"boss":{"tier":"A","score":45,"role":"physical","priority":["atk","spe"],"natures":["Adamant","Lonely","Naughty"],"moves":["Body Slam","Play Rough","Strength","Stomp"],"fillers":["Play Rough"],"alts":[{"name":"Milk Drink","reason":"cura"},{"name":"Defense Curl","reason":"reforço"},{"name":"Rollout","reason":"cobertura"},{"name":"Rock Smash","reason":"cobertura","machine":"HM"}],"note":"Dano estimado por segundo contra um alvo só (boss): 110,7."},"general":{"tier":"B","score":59.2}},
      "242": {"id":242,"name":"Blissey","types":["normal"],"stats":{"hp":255,"atk":10,"def":10,"spa":75,"spd":135,"spe":55},"pve":{"tier":"D","score":8.7,"role":"special","priority":["spa"],"natures":["Mild","Modest","Quiet"],"moves":["Disarming Voice","Mud-Slap","Softboiled","Minimize"],"fillers":["Softboiled","Minimize"],"alts":[{"name":"Defense Curl","reason":"reforço"},{"name":"Light Screen","reason":"utilidade"},{"name":"Sing","reason":"utilidade"}],"note":"XP e ₽ por hora em hunts viáveis até o Nv. 300, em faixas de 25 níveis.","targets":[{"types":["bug","ghost"]},{"types":["rock","ground"]},{"types":["water"]}]},"pvp":{"tier":"C","score":50.5,"role":"special","priority":["spa","hp","spd"],"natures":["Quiet","Calm","Rash"],"moves":["Disarming Voice","Mud-Slap","Softboiled","Light Screen"],"note":"Duelo de referência: 47,6/100 (perfil especial). Gen 3: OU; set \"Blissey\" com 2/4 golpes por nível (faltam Toxic, Heal Bell).","smogon":{"tier":"OU","covered":2,"slots":4}},"boss":{"tier":"D","score":6,"role":"special","priority":["spa"],"natures":["Mild","Modest","Quiet"],"moves":["Disarming Voice","Mud-Slap","Softboiled","Minimize"],"fillers":["Softboiled","Minimize"],"alts":[{"name":"Defense Curl","reason":"reforço"},{"name":"Light Screen","reason":"utilidade"},{"name":"Sing","reason":"utilidade"}],"note":"Dano estimado por segundo contra um alvo só (boss): 14,7."},"general":{"tier":"D","score":21.7}},
      "243": {"id":243,"name":"Raikou","types":["electric"],"stats":{"hp":90,"atk":85,"def":75,"spa":115,"spd":100,"spe":115},"pve":{"tier":"S","score":87.3,"role":"special","priority":["spa"],"natures":["Mild","Modest","Rash"],"moves":["Discharge","ThunderShock","Thunder","Swift"],"fillers":["ThunderShock","Thunder","Swift"],"alts":[{"name":"Calm Mind","reason":"reforço"},{"name":"Mud-Slap","reason":"cobertura","machine":"Mini"},{"name":"Reflect","reason":"utilidade"}],"note":"XP e ₽ por hora em hunts viáveis até o Nv. 300, em faixas de 25 níveis.","targets":[{"types":["water","ice"]},{"types":["steel","fairy"]},{"types":["water","dark"]}]},"pvp":{"tier":"S","score":75.9,"role":"special","priority":["spa","hp","spe","spd"],"natures":["Timid","Calm","Bold"],"moves":["ThunderShock","Discharge","Calm Mind","Reflect"],"note":"Duelo de referência: 79,1/100 (perfil especial). Gen 3: OU; set \"Calm Mind Sweeper\" com 2/4 golpes por nível (faltam Thunderbolt, Hidden Power Grass / Hidden Power Ice).","smogon":{"tier":"OU","covered":2,"slots":4}},"boss":{"tier":"A","score":56.1,"role":"special","priority":["spa"],"natures":["Mild","Modest","Rash"],"moves":["ThunderShock","Discharge","Thunder","Calm Mind"],"note":"Dano estimado por segundo contra um alvo só (boss): 138, com golpe de reforço mantido ativo."},"general":{"tier":"S","score":73.1}},
      "244": {"id":244,"name":"Entei","types":["fire"],"stats":{"hp":115,"atk":115,"def":85,"spa":90,"spd":75,"spe":100},"pve":{"tier":"C","score":52,"role":"physical","priority":["atk","spe"],"natures":["Adamant","Lonely","Naughty"],"moves":["Bite","Stomp","Calm Mind","Swagger"],"fillers":["Calm Mind","Swagger"],"note":"XP e ₽ por hora em hunts viáveis até o Nv. 300, em faixas de 25 níveis.","targets":[{"types":["ghost"]},{"types":["psychic"]},{"types":["psychic","fairy"]}]},"pvp":{"tier":"B","score":61.6,"role":"physical","priority":["atk","hp"],"natures":["Adamant","Sassy","Naughty"],"moves":["Bite","Leer","Calm Mind","Stomp"],"note":"Duelo de referência: 63,2/100 (perfil físico). Gen 3: UUBL; set \"SubCM\" com 2/4 golpes por nível (faltam Substitute, Hidden Power Grass).","smogon":{"tier":"UUBL","covered":2,"slots":4}},"boss":{"tier":"C","score":36.2,"role":"physical","priority":["atk","spe"],"natures":["Adamant","Lonely","Naughty"],"moves":["Bite","Strength","Stomp","Calm Mind"],"fillers":["Calm Mind"],"alts":[{"name":"Swagger","reason":"utilidade"},{"name":"Rock Smash","reason":"cobertura","machine":"HM"},{"name":"Cut","reason":"dano","machine":"HM"}],"note":"Dano estimado por segundo contra um alvo só (boss): 89,1."},"general":{"tier":"C","score":49.9}},
      "245": {"id":245,"name":"Suicune","types":["water"],"stats":{"hp":100,"atk":75,"def":115,"spa":90,"spd":115,"spe":85},"pve":{"tier":"A","score":75.1,"role":"special","priority":["spa","spe"],"natures":["Mild","Modest","Rash"],"moves":["Surf","BubbleBeam","Aurora Beam","Hydro Pump"],"note":"XP e ₽ por hora em hunts viáveis até o Nv. 300, em faixas de 25 níveis.","targets":[{"types":["steel","rock"]},{"types":["fire","ground"]},{"types":["bug","ghost"]}]},"pvp":{"tier":"S","score":78.6,"role":"special","priority":["spa","hp","def"],"natures":["Modest","Rash","Bold"],"moves":["Surf","BubbleBeam","Calm Mind","Hydro Pump"],"note":"Duelo de referência: 79,4/100 (perfil especial). Gen 3: OU; set \"Substitute\" com 3/4 golpes por nível (faltam Substitute).","smogon":{"tier":"OU","covered":3,"slots":4}},"boss":{"tier":"A","score":48.6,"role":"special","priority":["spa"],"natures":["Mild","Modest","Quiet"],"moves":["Surf","BubbleBeam","Rain Dance","Calm Mind"],"note":"Dano estimado por segundo contra um alvo só (boss): 119,6, com golpe de reforço mantido ativo."},"general":{"tier":"S","score":67.4}},
      "248": {"id":248,"name":"Tyranitar","types":["rock","dark"],"stats":{"hp":100,"atk":134,"def":110,"spa":95,"spd":100,"spe":61},"pve":{"tier":"S","score":86.1,"role":"physical","priority":["atk","spe"],"natures":["Adamant","Lonely","Naughty"],"moves":["Earthquake","Crunch","Rock Slide","Bite"],"note":"XP e ₽ por hora em hunts viáveis até o Nv. 300, em faixas de 25 níveis.","targets":[{"types":["steel","fairy"]},{"types":["electric"]},{"types":["rock","psychic"]}]},"pvp":{"tier":"S","score":86,"role":"physical","priority":["atk","hp","spd","def"],"natures":["Careful","Sassy","Impish"],"moves":["Thrash","Leer","Rock Slide","Crunch"],"fillers":["Crunch"],"alts":[{"name":"Earthquake","reason":"cobertura"},{"name":"Bite","reason":"cobertura"},{"name":"Strength","reason":"dano","machine":"HM"},{"name":"Cut","reason":"dano","machine":"HM"}],"note":"Duelo de referência: 92/100 (perfil físico). Gen 3: OU; set \"Fast Dragon Dance\" com 2/4 golpes por nível (faltam Dragon Dance, Hidden Power Bug / Hidden Power Grass / Ice Beam).","smogon":{"tier":"OU","covered":2,"slots":4}},"boss":{"tier":"A","score":54.7,"role":"physical","priority":["atk"],"natures":["Adamant","Lonely","Naughty"],"moves":["Thrash","Bite","Pursuit","Leer"],"fillers":["Pursuit","Leer"],"alts":[{"name":"Rock Smash","reason":"cobertura","machine":"HM"},{"name":"Strength","reason":"dano","machine":"HM"},{"name":"Cut","reason":"dano","machine":"HM"}],"note":"Dano estimado por segundo contra um alvo só (boss): 134,5."},"general":{"tier":"S","score":75.6}},
      "249": {"id":249,"name":"Lugia","types":["psychic","flying"],"stats":{"hp":106,"atk":90,"def":130,"spa":90,"spd":154,"spe":110},"pve":{"tier":"B","score":62.4,"role":"special","priority":["spa"],"natures":["Mild","Modest","Rash"],"moves":["Surf","Gust","Aeroblast","Fly"],"note":"XP e ₽ por hora em hunts viáveis até o Nv. 300, em faixas de 25 níveis.","targets":[{"types":["fire","ground"]},{"types":["bug","flying"]},{"types":["bug","ghost"]}]},"pvp":{"tier":"S","score":84.1,"role":"mixed","priority":["atk","spa","spe","def"],"natures":["Naive","Lonely","Mild"],"moves":["Strength","Waterfall","Gust","Recover"],"note":"Duelo de referência: 87,6/100 (perfil misto). Gen 3: Uber; set \"Great Wall\" com 2/4 golpes por nível (faltam Reflect, Toxic).","smogon":{"tier":"Uber","covered":2,"slots":4}},"boss":{"tier":"C","score":35.6,"role":"mixed","priority":["spa","atk"],"natures":["Mild","Rash","Lonely"],"moves":["Gust","Surf","Waterfall","Rain Dance"],"note":"Dano estimado por segundo contra um alvo só (boss): 87,6, com golpe de reforço mantido ativo."},"general":{"tier":"A","score":60.7}},
      "250": {"id":250,"name":"Ho-Oh","types":["fire","flying"],"stats":{"hp":106,"atk":130,"def":90,"spa":110,"spd":154,"spe":90},"pve":{"tier":"B","score":65,"role":"physical","priority":["atk"],"natures":["Brave","Adamant","Lonely"],"moves":["Sacred Fire","Strength","Fly","Whirlwind"],"note":"XP e ₽ por hora em hunts viáveis até o Nv. 300, em faixas de 25 níveis.","targets":[{"types":["grass"]},{"types":["bug","flying"]},{"types":["water"]}]},"pvp":{"tier":"S","score":82.5,"role":"physical","priority":["atk","hp","def","spd"],"natures":["Naive","Lax","Naughty"],"moves":["Strength","Sacred Fire","Recover","Fly"],"note":"Duelo de referência: 85,6/100 (perfil físico). Gen 3: Uber; set \"Special Attacker\" com 2/4 golpes por nível (faltam Calm Mind, Thunderbolt / Thunder).","smogon":{"tier":"Uber","covered":2,"slots":4}},"boss":{"tier":"C","score":33.7,"role":"physical","priority":["atk"],"natures":["Brave","Adamant","Lonely"],"moves":["Strength","Sacred Fire","Fly","Sunny Day"],"note":"Dano estimado por segundo contra um alvo só (boss): 82,9, com golpe de reforço mantido ativo."},"general":{"tier":"A","score":60.4}},
      "251": {"id":251,"name":"Celebi","types":["psychic","grass"],"stats":{"hp":100,"atk":100,"def":100,"spa":100,"spd":100,"spe":100},"pve":{"tier":"B","score":67,"role":"special","priority":["spa"],"natures":["Hasty","Naive","Timid"],"moves":["Energy Ball","Leaf Storm","Swift","Confusion"],"note":"XP e ₽ por hora em hunts viáveis até o Nv. 300, em faixas de 25 níveis.","targets":[{"types":["water"]},{"types":["ground","psychic"]},{"types":["water","ground"]}]},"pvp":{"tier":"S","score":78,"role":"special","priority":["spa","hp","spd","def"],"natures":["Modest","Quiet","Calm"],"moves":["Energy Ball","Recover","Mud-Slap","Leech Seed"],"note":"Duelo de referência: 75,3/100 (perfil especial). Gen 3: OU; set \"Utility\" com 4/4 golpes por nível.","smogon":{"tier":"OU","covered":4,"slots":4}},"boss":{"tier":"B","score":40.2,"role":"special","priority":["spa"],"natures":["Mild","Modest","Rash"],"moves":["Energy Ball","Swift","Confusion","AncientPower"],"note":"Dano estimado por segundo contra um alvo só (boss): 98,8."},"general":{"tier":"A","score":61.7}},
      "254": {"id":254,"name":"Sceptile","types":["grass"],"stats":{"hp":70,"atk":85,"def":65,"spa":105,"spd":85,"spe":120},"pve":{"tier":"A","score":78.1,"role":"special","priority":["spa","spe"],"natures":["Hasty","Naive","Timid"],"moves":["Energy Ball","Leaf Storm","Giga Drain","Mega Drain"],"note":"XP e ₽ por hora em hunts viáveis até o Nv. 300, em faixas de 25 níveis.","targets":[{"types":["water"]},{"types":["ground","psychic"]},{"types":["water","ground"]}]},"pvp":{"tier":"A","score":69,"role":"special","priority":["spa","hp","spd","def"],"natures":["Calm","Modest","Bold"],"moves":["Energy Ball","Giga Drain","Absorb","Agility"],"note":"Duelo de referência: 76,3/100 (perfil especial). Gen 3: UUBL; set \"SubSeed\" com 1/4 golpes por nível (faltam Leech Seed, Substitute, Hidden Power Ice / Hidden Power Fire).","smogon":{"tier":"UUBL","covered":1,"slots":4}},"boss":{"tier":"B","score":42,"role":"special","priority":["spa"],"natures":["Mild","Modest","Rash"],"moves":["Energy Ball","Giga Drain","Swift","Mega Drain"],"note":"Dano estimado por segundo contra um alvo só (boss): 103,3."},"general":{"tier":"A","score":63}},
      "257": {"id":257,"name":"Blaziken","types":["fire","fighting"],"stats":{"hp":80,"atk":120,"def":70,"spa":110,"spd":70,"spe":80},"pve":{"tier":"A","score":75.8,"role":"mixed","priority":["spa","atk"],"natures":["Mild","Rash","Hasty"],"moves":["Flamethrower","Ember","Blaze Kick","Fire Punch"],"note":"XP e ₽ por hora em hunts viáveis até o Nv. 300, em faixas de 25 níveis.","targets":[{"types":["ice"]},{"types":["steel","fairy"]},{"types":["grass"]}]},"pvp":{"tier":"A","score":72.4,"role":"physical","priority":["atk","hp","def","spd"],"natures":["Impish","Relaxed","Careful"],"moves":["Sand-Attack","Sky Uppercut","Blaze Kick","Fire Punch"],"note":"Duelo de referência: 80,4/100 (perfil físico). Gen 3: UUBL; set \"Mixed Sweeper\" com 1/4 golpes por nível (faltam Swords Dance / Focus Punch, Rock Slide, Fire Blast / Overheat).","smogon":{"tier":"UUBL","covered":1,"slots":4}},"boss":{"tier":"S","score":72.3,"role":"physical","priority":["atk"],"natures":["Adamant","Lonely","Naughty"],"moves":["Quick Attack","Double Kick","Bulk Up","Mud-Slap"],"fillers":["Mud-Slap"],"alts":[{"name":"Blaze Kick","reason":"cobertura"},{"name":"Fire Punch","reason":"cobertura"},{"name":"Sand-Attack","reason":"utilidade"},{"name":"Scratch","reason":"dano"}],"note":"Dano estimado por segundo contra um alvo só (boss): 177,9, com golpe de reforço mantido ativo."},"general":{"tier":"S","score":73.5}},
      "260": {"id":260,"name":"Swampert","types":["water","ground"],"stats":{"hp":100,"atk":110,"def":90,"spa":85,"spd":90,"spe":60},"pve":{"tier":"A","score":83.8,"role":"physical","priority":["atk"],"natures":["Adamant","Lonely","Naughty"],"moves":["Earthquake","Tackle","Take Down","Protect"],"fillers":["Tackle","Take Down","Protect"],"alts":[{"name":"Dive","reason":"área","machine":"HM"},{"name":"Waterfall","reason":"cobertura","machine":"HM"},{"name":"Strength","reason":"cobertura","machine":"HM"}],"note":"XP e ₽ por hora em hunts viáveis até o Nv. 300, em faixas de 25 níveis.","targets":[{"types":["steel","rock"]},{"types":["steel","fairy"]},{"types":["electric"]}]},"pvp":{"tier":"S","score":73.4,"role":"physical","priority":["atk","hp","def","spd"],"natures":["Impish","Careful","Adamant"],"moves":["Protect","Waterfall","Dive","Earthquake"],"note":"Duelo de referência: 74/100 (perfil físico). Gen 3: OU; set \"Standard Defensive\" com 3/4 golpes por nível (faltam Ice Beam).","smogon":{"tier":"OU","covered":3,"slots":4}},"boss":{"tier":"B","score":42.8,"role":"physical","priority":["atk","spe"],"natures":["Adamant","Lonely","Naughty"],"moves":["Take Down","Waterfall","Strength","Earthquake"],"note":"Dano estimado por segundo contra um alvo só (boss): 105,3."},"general":{"tier":"A","score":66.7}},
      "262": {"id":262,"name":"Mightyena","types":["dark"],"stats":{"hp":70,"atk":90,"def":70,"spa":60,"spd":60,"spe":70},"pve":{"tier":"B","score":63.5,"role":"physical","priority":["atk","spe"],"natures":["Adamant","Lonely","Naughty"],"moves":["Bite","Crunch","Thief","Take Down"],"fillers":["Take Down"],"alts":[{"name":"Howl","reason":"reforço"},{"name":"Strength","reason":"cobertura","machine":"HM"},{"name":"Swagger","reason":"utilidade"},{"name":"Sand-Attack","reason":"utilidade"}],"note":"XP e ₽ por hora em hunts viáveis até o Nv. 300, em faixas de 25 níveis.","targets":[{"types":["ghost"]},{"types":["psychic"]},{"types":["ground","psychic"]}]},"pvp":{"tier":"C","score":51.7,"role":"physical","priority":["atk","hp","def","spd"],"natures":["Impish","Careful","Adamant"],"moves":["Bite","Howl","Strength","Play Rough"],"note":"Duelo de referência: 58,2/100 (perfil físico). Gen 3: PU; set \"Bulky Heal Bell\" com 2/4 golpes por nível (faltam Heal Bell, Rest / Protect).","smogon":{"tier":"PU","covered":2,"slots":4}},"boss":{"tier":"A","score":48.1,"role":"physical","priority":["atk","spe"],"natures":["Adamant","Lonely","Naughty"],"moves":["Bite","Crunch","Take Down","Howl"],"note":"Dano estimado por segundo contra um alvo só (boss): 118,4, com golpe de reforço mantido ativo."},"general":{"tier":"B","score":54.4}},
      "264": {"id":264,"name":"Linoone","types":["normal"],"stats":{"hp":78,"atk":70,"def":61,"spa":50,"spd":61,"spe":100},"pve":{"tier":"C","score":51.6,"role":"physical","priority":["atk"],"natures":["Hasty","Jolly","Naive"],"moves":["Pin Missile","Slash","Headbutt","Play Rough"],"note":"XP e ₽ por hora em hunts viáveis até o Nv. 300, em faixas de 25 níveis.","targets":[{"types":["ground","psychic"]},{"types":["grass","dark"]},{"types":["water","flying"]}]},"pvp":{"tier":"C","score":47.9,"role":"physical","priority":["atk","hp"],"natures":["Brave","Adamant","Lonely"],"moves":["Slash","Sand-Attack","Headbutt","Play Rough"],"note":"Duelo de referência: 47,3/100 (perfil físico). Gen 3: UUBL; set \"Substitute + Flail\" com 2/4 golpes por nível (faltam Substitute / Endure, Shadow Ball).","smogon":{"tier":"UUBL","covered":2,"slots":4}},"boss":{"tier":"B","score":38.7,"role":"physical","priority":["atk","spe"],"natures":["Adamant","Lonely","Naughty"],"moves":["Play Rough","Slash","Strength","Headbutt"],"fillers":["Play Rough"],"alts":[{"name":"Rest","reason":"cura"},{"name":"Pin Missile","reason":"cobertura"},{"name":"Pursuit","reason":"cobertura","machine":"Mini"},{"name":"Sand-Attack","reason":"utilidade"}],"note":"Dano estimado por segundo contra um alvo só (boss): 95,3."},"general":{"tier":"C","score":46.1}},
      "267": {"id":267,"name":"Beautifly","types":["bug","flying"],"stats":{"hp":60,"atk":70,"def":50,"spa":90,"spd":50,"spe":65},"pve":{"tier":"C","score":48.5,"role":"special","priority":["spa","spe"],"natures":["Hasty","Naive","Timid"],"moves":["Gust","Silver Wind","Giga Drain","Morning Sun"],"fillers":["Morning Sun"],"alts":[{"name":"Harden","reason":"reforço"},{"name":"Stun Spore","reason":"utilidade"}],"note":"XP e ₽ por hora em hunts viáveis até o Nv. 300, em faixas de 25 níveis.","targets":[{"types":["water","ground"]},{"types":["grass","dark"]},{"types":["bug","ghost"]}]},"pvp":{"tier":"D","score":30.2,"role":"special","priority":["spa"],"natures":["Modest","Timid","Rash"],"moves":["Gust","Morning Sun","Giga Drain","Silver Wind"],"note":"Duelo de referência: 32,7/100 (perfil especial). Gen 3: ZU; set \"Paralyzer\" com 3/4 golpes por nível (faltam Substitute).","smogon":{"tier":"ZU","covered":3,"slots":4}},"boss":{"tier":"C","score":25.8,"role":"special","priority":["spa","spe"],"natures":["Mild","Modest","Rash"],"moves":["Gust","Swift","Giga Drain","Silver Wind"],"note":"Dano estimado por segundo contra um alvo só (boss): 63,5."},"general":{"tier":"D","score":34.8}},
      "269": {"id":269,"name":"Dustox","types":["bug","poison"],"stats":{"hp":60,"atk":50,"def":70,"spa":50,"spd":90,"spe":65},"pve":{"tier":"D","score":10.5,"role":"special","priority":["spa","spe"],"natures":["Mild","Modest","Rash"],"moves":["Gust","Poison Sting","Silver Wind","Whirlwind"],"fillers":["Poison Sting","Whirlwind"],"alts":[{"name":"Psybeam","reason":"área"},{"name":"Moonlight","reason":"cura"},{"name":"Harden","reason":"reforço"},{"name":"Confusion","reason":"cobertura"}],"note":"XP e ₽ por hora em hunts viáveis até o Nv. 300, em faixas de 25 níveis.","targets":[{"types":["bug","ghost"]},{"types":["bug"]}]},"pvp":{"tier":"D","score":26.4,"role":"mixed","priority":["spa","atk","hp","spd"],"natures":["Rash","Quiet","Gentle"],"moves":["Psybeam","Protect","Poison Sting","Silver Wind"],"note":"Duelo de referência: 26,8/100 (perfil misto). Gen 3: ZU; set \"Specially Defensive\" com 3/4 golpes por nível (faltam Sludge Bomb / Psychic).","smogon":{"tier":"ZU","covered":3,"slots":4}},"boss":{"tier":"D","score":14.8,"role":"special","priority":["spa","spe"],"natures":["Mild","Modest","Rash"],"moves":["Gust","Psybeam","Swift","Silver Wind"],"note":"Dano estimado por segundo contra um alvo só (boss): 36,5."},"general":{"tier":"D","score":17.2}},
      "272": {"id":272,"name":"Ludicolo","types":["water","grass"],"stats":{"hp":80,"atk":70,"def":70,"spa":90,"spd":100,"spe":70},"pve":{"tier":"B","score":69.6,"role":"special","priority":["spa"],"natures":["Mild","Modest","Rash"],"moves":["Surf","Water Gun","Energy Ball","Hydro Pump"],"note":"XP e ₽ por hora em hunts viáveis até o Nv. 300, em faixas de 25 níveis.","targets":[{"types":["fire","ground"]},{"types":["ghost"]},{"types":["bug","ghost"]}]},"pvp":{"tier":"B","score":62.3,"role":"special","priority":["spa","hp","spd","spe"],"natures":["Calm","Timid","Bold"],"moves":["Surf","Energy Ball","Growl","Mud-Slap"],"note":"Duelo de referência: 65,7/100 (perfil especial). Gen 3: UUBL; set \"Rain Dance Sweeper\" com 2/4 golpes por nível (faltam Ice Beam, Leech Seed / Hidden Power Grass).","smogon":{"tier":"UUBL","covered":2,"slots":4}},"boss":{"tier":"B","score":42.2,"role":"special","priority":["spa"],"natures":["Mild","Modest","Rash"],"moves":["Surf","Energy Ball","Water Gun","Rain Dance"],"note":"Dano estimado por segundo contra um alvo só (boss): 103,7, com golpe de reforço mantido ativo."},"general":{"tier":"B","score":58}},
      "275": {"id":275,"name":"Shiftry","types":["grass","dark"],"stats":{"hp":90,"atk":100,"def":60,"spa":90,"spd":60,"spe":80},"pve":{"tier":"C","score":60,"role":"mixed","priority":["spa","atk","spe"],"natures":["Lonely","Naughty","Hasty"],"moves":["Faint Attack","Energy Ball","Razor Wind","Pound"],"fillers":["Razor Wind","Pound"],"alts":[{"name":"Synthesis","reason":"cura"},{"name":"Extrasensory","reason":"cobertura"},{"name":"Growth","reason":"reforço"},{"name":"Harden","reason":"reforço"}],"note":"XP e ₽ por hora em hunts viáveis até o Nv. 300, em faixas de 25 níveis.","targets":[{"types":["ghost"]},{"types":["ground","psychic"]},{"types":["psychic"]}]},"pvp":{"tier":"C","score":53.2,"role":"mixed","priority":["spa","atk","hp","spd"],"natures":["Rash","Mild","Relaxed"],"moves":["Faint Attack","Growth","Energy Ball","Synthesis"],"note":"Duelo de referência: 57,9/100 (perfil misto). Gen 3: RU; set \"Choice Band\" com 2/4 golpes por nível (faltam Brick Break, Shadow Ball).","smogon":{"tier":"RU","covered":2,"slots":4}},"boss":{"tier":"A","score":53.7,"role":"mixed","priority":["spa","atk","spe"],"natures":["Hasty","Naive","Lonely"],"moves":["Faint Attack","Growth","Energy Ball","Extrasensory"],"note":"Dano estimado por segundo contra um alvo só (boss): 132, com golpe de reforço mantido ativo."},"general":{"tier":"B","score":55.6}},
      "277": {"id":277,"name":"Swellow","types":["normal","flying"],"stats":{"hp":60,"atk":85,"def":60,"spa":50,"spd":50,"spe":125},"pve":{"tier":"B","score":60.7,"role":"physical","priority":["atk"],"natures":["Adamant","Lonely","Naughty"],"moves":["Aerial Ace","Wing Attack","Fly","Double Team"],"fillers":["Double Team"],"alts":[{"name":"Agility","reason":"reforço"},{"name":"Peck","reason":"dano"}],"note":"XP e ₽ por hora em hunts viáveis até o Nv. 300, em faixas de 25 níveis.","targets":[{"types":["bug","flying"]},{"types":["bug","ghost"]},{"types":["grass"]}]},"pvp":{"tier":"B","score":54.5,"role":"physical","priority":["atk","hp","def"],"natures":["Impish","Relaxed","Lax"],"moves":["Peck","Quick Attack","Agility","Growl"],"note":"Duelo de referência: 55,1/100 (perfil físico). Gen 3: UUBL; set \"Endeavor\" com 2/4 golpes por nível (faltam Substitute, Baton Pass).","smogon":{"tier":"UUBL","covered":2,"slots":4}},"boss":{"tier":"A","score":45.2,"role":"physical","priority":["atk"],"natures":["Adamant","Lonely","Naughty"],"moves":["Quick Attack","Aerial Ace","Wing Attack","Double Team"],"fillers":["Double Team"],"alts":[{"name":"Fly","reason":"dano","machine":"HM"},{"name":"Agility","reason":"reforço"}],"note":"Dano estimado por segundo contra um alvo só (boss): 111,1."},"general":{"tier":"B","score":53.5}},
      "279": {"id":279,"name":"Pelipper","types":["water","flying"],"stats":{"hp":60,"atk":50,"def":100,"spa":85,"spd":70,"spe":65},"pve":{"tier":"B","score":65.7,"role":"special","priority":["spa"],"natures":["Mild","Modest","Rash"],"moves":["Surf","Water Gun","Gust","Hydro Pump"],"note":"XP e ₽ por hora em hunts viáveis até o Nv. 300, em faixas de 25 níveis.","targets":[{"types":["fire","ground"]},{"types":["bug","flying"]},{"types":["bug","ghost"]}]},"pvp":{"tier":"C","score":49.8,"role":"special","priority":["spa","hp","def","spd"],"natures":["Modest","Mild","Rash"],"moves":["Surf","Twister","Agility","Gust"],"note":"Duelo de referência: 55,6/100 (perfil especial). Gen 3: NU; set \"Defensive\" com 1/4 golpes por nível (faltam Ice Beam / Toxic, Rest, Sleep Talk).","smogon":{"tier":"NU","covered":1,"slots":4}},"boss":{"tier":"C","score":31.8,"role":"special","priority":["spa"],"natures":["Mild","Modest","Rash"],"moves":["Surf","Gust","Water Gun","Agility"],"note":"Dano estimado por segundo contra um alvo só (boss): 78,2, com golpe de reforço mantido ativo."},"general":{"tier":"C","score":49.1}},
      "282": {"id":282,"name":"Gardevoir","types":["psychic","fairy"],"stats":{"hp":68,"atk":65,"def":65,"spa":125,"spd":115,"spe":80},"pve":{"tier":"S","score":88.9,"role":"special","priority":["spa","spe"],"natures":["Mild","Modest","Rash"],"moves":["Dazzling Gleam","Psychic","Disarming Voice","Draining Kiss"],"fillers":["Disarming Voice","Draining Kiss"],"alts":[{"name":"Double Team","reason":"reforço"},{"name":"Calm Mind","reason":"reforço"},{"name":"Mud-Slap","reason":"cobertura","machine":"Mini"},{"name":"Hypnosis","reason":"utilidade"}],"note":"XP e ₽ por hora em hunts viáveis até o Nv. 300, em faixas de 25 níveis.","targets":[{"types":["ground","dragon"]},{"types":["dragon"]},{"types":["ground"]}]},"pvp":{"tier":"S","score":81.5,"role":"special","priority":["spa","hp","def","spd"],"natures":["Bold","Relaxed","Lax"],"moves":["Calm Mind","Moonblast","Confusion","Draining Kiss"],"note":"Duelo de referência: 85,7/100 (perfil especial). Gen 3: UUBL; set \"Trapper\" com 3/4 golpes por nível (faltam Mean Look).","smogon":{"tier":"UUBL","covered":3,"slots":4}},"boss":{"tier":"S","score":76.6,"role":"special","priority":["spa"],"natures":["Mild","Modest","Rash"],"moves":["Moonblast","Psychic","Dazzling Gleam","Calm Mind"],"note":"Dano estimado por segundo contra um alvo só (boss): 188,5, com golpe de reforço mantido ativo."},"general":{"tier":"S","score":82.3}},
      "284": {"id":284,"name":"Masquerain","types":["bug","flying"],"stats":{"hp":70,"atk":60,"def":62,"spa":80,"spd":82,"spe":60},"pve":{"tier":"D","score":37.1,"role":"special","priority":["spa","spe"],"natures":["Mild","Modest","Rash"],"moves":["Gust","Silver Wind","Agility","Stun Spore"],"fillers":["Agility","Stun Spore"],"note":"XP e ₽ por hora em hunts viáveis até o Nv. 300, em faixas de 25 níveis.","targets":[{"types":["grass","dark"]},{"types":["bug","ghost"]},{"types":["grass"]}]},"pvp":{"tier":"D","score":32.6,"role":"special","priority":["spa","hp","spd"],"natures":["Modest","Mild","Timid"],"moves":["Agility","BubbleBeam","Swift","Silver Wind"],"note":"Duelo de referência: 36,7/100 (perfil especial). Gen 3: ZU; set \"Defensive\" com 1/4 golpes por nível (faltam Toxic, Hydro Pump, Ice Beam).","smogon":{"tier":"ZU","covered":1,"slots":4}},"boss":{"tier":"D","score":24.3,"role":"special","priority":["spa","spe"],"natures":["Mild","Modest","Rash"],"moves":["Gust","BubbleBeam","Swift","Agility"],"note":"Dano estimado por segundo contra um alvo só (boss): 59,7, com golpe de reforço mantido ativo."},"general":{"tier":"D","score":31.3}},
      "286": {"id":286,"name":"Breloom","types":["grass","fighting"],"stats":{"hp":60,"atk":130,"def":80,"spa":60,"spd":60,"spe":70},"pve":{"tier":"B","score":69.2,"role":"physical","priority":["atk"],"natures":["Adamant","Lonely","Naughty"],"moves":["Seed Bomb","Mach Punch","Sky Uppercut","DynamicPunch"],"fillers":["DynamicPunch"],"alts":[{"name":"Headbutt","reason":"cobertura"},{"name":"Growth","reason":"reforço"},{"name":"Tackle","reason":"cobertura"},{"name":"Leech Seed","reason":"utilidade"}],"note":"XP e ₽ por hora em hunts viáveis até o Nv. 300, em faixas de 25 níveis.","targets":[{"types":["water"]},{"types":["water","dark"]},{"types":["ground"]}]},"pvp":{"tier":"A","score":65.7,"role":"physical","priority":["atk","spe","hp"],"natures":["Jolly","Hasty","Naive"],"moves":["Growth","Sky Uppercut","Spore","Seed Bomb"],"note":"Duelo de referência: 66,1/100 (perfil físico). Gen 3: OU; set \"Spore\" com 3/4 golpes por nível (faltam Focus Punch).","smogon":{"tier":"OU","covered":3,"slots":4}},"boss":{"tier":"S","score":78.4,"role":"physical","priority":["atk","spe"],"natures":["Adamant","Lonely","Naughty"],"moves":["Mach Punch","Sky Uppercut","Cut","Growth"],"note":"Dano estimado por segundo contra um alvo só (boss): 192,8, com golpe de reforço mantido ativo."},"general":{"tier":"S","score":71.1}},
      "289": {"id":289,"name":"Slaking","types":["normal"],"stats":{"hp":110,"atk":130,"def":100,"spa":95,"spd":65,"spe":70},"pve":{"tier":"B","score":66.6,"role":"physical","priority":["atk","spe"],"natures":["Adamant","Lonely","Naughty"],"moves":["Slash","Focus Punch","Strength","Play Rough"],"note":"XP e ₽ por hora em hunts viáveis até o Nv. 300, em faixas de 25 níveis.","targets":[{"types":["ice"]},{"types":["ground","dragon"]},{"types":["water","dark"]}]},"pvp":{"tier":"S","score":77.3,"role":"physical","priority":["atk","hp","def","spd"],"natures":["Jolly","Naive","Impish"],"moves":["Amnesia","Slack Off","Scratch","Focus Punch"],"note":"Duelo de referência: 84,3/100 (perfil físico). Gen 3: OU (sem Truant no jogo); set \"Choice Band\" com 1/4 golpes por nível (faltam Double-Edge, Shadow Ball, Hyper Beam / Earthquake).","smogon":{"tier":"OU","covered":1,"slots":4}},"boss":{"tier":"A","score":57.6,"role":"physical","priority":["atk","spe"],"natures":["Adamant","Lonely","Naughty"],"moves":["Slash","Play Rough","Strength","Focus Punch"],"note":"Dano estimado por segundo contra um alvo só (boss): 141,6."},"general":{"tier":"A","score":67.2}},
      "291": {"id":291,"name":"Ninjask","types":["bug","flying"],"stats":{"hp":61,"atk":90,"def":45,"spa":50,"spd":50,"spe":160},"pve":{"tier":"D","score":22.9,"role":"physical","priority":["atk"],"natures":["Adamant","Lonely","Naughty"],"moves":["Slash","Dig","Fury Swipes","Leech Life"],"fillers":["Fury Swipes","Leech Life"],"alts":[{"name":"Harden","reason":"reforço"},{"name":"Double Team","reason":"reforço"},{"name":"Metal Claw","reason":"cobertura"},{"name":"Fury Cutter","reason":"cobertura"}],"note":"XP e ₽ por hora em hunts viáveis até o Nv. 300, em faixas de 25 níveis.","targets":[{"types":["bug","ghost"]},{"types":["normal"]},{"types":["electric"]}]},"pvp":{"tier":"C","score":39.7,"role":"physical","priority":["atk","hp","def"],"natures":["Impish","Relaxed","Adamant"],"moves":["Slash","Metal Claw","Agility","Swords Dance"],"note":"Duelo de referência: 41,3/100 (perfil físico). Gen 3: RUBL; set \"Swords Dance\" com 1/4 golpes por nível (faltam Silver Wind, Aerial Ace, Hidden Power Ground).","smogon":{"tier":"RUBL","covered":1,"slots":4}},"boss":{"tier":"A","score":58.6,"role":"physical","priority":["atk"],"natures":["Adamant","Lonely","Naughty"],"moves":["Swords Dance","Metal Claw","Scratch","Agility"],"note":"Dano estimado por segundo contra um alvo só (boss): 144,1, com golpe de reforço mantido ativo."},"general":{"tier":"C","score":40.4}},
      "292": {"id":292,"name":"Shedinja","types":["bug","ghost"],"stats":{"hp":1,"atk":90,"def":45,"spa":30,"spd":30,"spe":40},"pve":{"tier":"D","score":12.9,"role":"physical","priority":["atk","spe"],"natures":["Hasty","Jolly","Naive"],"moves":["Dig","Fury Swipes","Harden","Confuse Ray"],"fillers":["Harden","Confuse Ray"],"alts":[{"name":"Sand-Attack","reason":"utilidade"},{"name":"Cut","reason":"dano","machine":"HM"}],"note":"XP e ₽ por hora em hunts viáveis até o Nv. 300, em faixas de 25 níveis.","targets":[{"types":["water"]},{"types":["normal"]},{"types":["electric"]}]},"pvp":{"tier":"D","score":11.3,"role":"physical","priority":["atk","hp","spd"],"natures":["Careful","Gentle","Sassy"],"moves":["Metal Claw","Confuse Ray","Fury Swipes","Dig"],"fillers":["Fury Swipes"],"alts":[{"name":"Scratch","reason":"cobertura"},{"name":"False Swipe","reason":"cobertura"}],"note":"Duelo de referência: 8,6/100 (perfil físico). Gen 3: ZU (sem Wonder Guard no jogo); set \"The Shed\" com 1/4 golpes por nível (faltam Swords Dance / Baton Pass, Hidden Power Fighting, Protect / Toxic / Silver Wind).","smogon":{"tier":"ZU","covered":1,"slots":4}},"boss":{"tier":"D","score":19.4,"role":"physical","priority":["atk","spe"],"natures":["Adamant","Lonely","Naughty"],"moves":["Metal Claw","Fury Swipes","Scratch","False Swipe"],"fillers":["Fury Swipes","Scratch","False Swipe"],"alts":[{"name":"Harden","reason":"reforço"},{"name":"Leech Life","reason":"cobertura"},{"name":"Cut","reason":"cobertura","machine":"HM"},{"name":"Confuse Ray","reason":"utilidade"}],"note":"Dano estimado por segundo contra um alvo só (boss): 47,8."},"general":{"tier":"D","score":14.5}},
      "295": {"id":295,"name":"Exploud","types":["normal"],"stats":{"hp":104,"atk":91,"def":63,"spa":91,"spd":63,"spe":68},"pve":{"tier":"C","score":57.5,"role":"mixed","priority":["atk","spa"],"natures":["Lonely","Naughty","Mild"],"moves":["Stomp","Hyper Voice","Pound","Hyper Beam"],"note":"XP e ₽ por hora em hunts viáveis até o Nv. 300, em faixas de 25 níveis.","targets":[{"types":["ground","dragon"]},{"types":["ice"]},{"types":["water"]}]},"pvp":{"tier":"B","score":54.8,"role":"physical","priority":["atk","hp","spd","def"],"natures":["Brave","Careful","Impish"],"moves":["Strength","Pound","Screech","Rest"],"note":"Duelo de referência: 63,1/100 (perfil físico). Gen 3: RU; set \"Mixed Attacker\" com 0/4 golpes por nível (faltam Return, Shadow Ball / Earthquake, Substitute / Earthquake, Flamethrower / Fire Blast / Overheat).","smogon":{"tier":"RU","covered":0,"slots":4}},"boss":{"tier":"A","score":48.1,"role":"physical","priority":["atk","spe"],"natures":["Adamant","Lonely","Naughty"],"moves":["Strength","Stomp","Hyper Voice","Howl"],"note":"Dano estimado por segundo contra um alvo só (boss): 118,3, com golpe de reforço mantido ativo."},"general":{"tier":"B","score":53.5}},
      "297": {"id":297,"name":"Hariyama","types":["fighting"],"stats":{"hp":144,"atk":120,"def":60,"spa":40,"spd":60,"spe":50},"pve":{"tier":"C","score":57.9,"role":"physical","priority":["atk"],"natures":["Adamant","Lonely","Naughty"],"moves":["Arm Thrust","Vital Throw","Belly Drum","Sand-Attack"],"fillers":["Belly Drum","Sand-Attack"],"alts":[{"name":"Strength","reason":"cobertura","machine":"HM"}],"note":"XP e ₽ por hora em hunts viáveis até o Nv. 300, em faixas de 25 níveis.","warn":["Belly Drum gasta 50% da vida a cada uso (recarga de 30 s; o Ataque fica no máximo por 10 s). Na caça, conte com poções a cada uso."],"targets":[{"types":["ice"]},{"types":["water","dark"]},{"types":["water"]}]},"pvp":{"tier":"B","score":54.9,"role":"physical","priority":["atk","spe","hp"],"natures":["Jolly","Hasty","Naive"],"moves":["Seismic Toss","Strength","Vital Throw","Sand-Attack"],"note":"Duelo de referência: 58,9/100 (perfil físico). Gen 3: UUBL; set \"Offensive\" com 1/4 golpes por nível (faltam Cross Chop / Focus Punch, Brick Break / Rock Slide, Hidden Power Bug / Hidden Power Ghost / Rock Slide).","smogon":{"tier":"UUBL","covered":1,"slots":4}},"boss":{"tier":"C","score":35.3,"role":"physical","priority":["atk"],"natures":["Adamant","Lonely","Naughty"],"moves":["Arm Thrust","Strength","Vital Throw","Sand-Attack"],"fillers":["Sand-Attack"],"alts":[{"name":"Knock Off","reason":"cobertura"}],"note":"Dano estimado por segundo contra um alvo só (boss): 86,9."},"general":{"tier":"C","score":49.4}},
      "299": {"id":299,"name":"Nosepass","types":["rock"],"stats":{"hp":30,"atk":45,"def":135,"spa":45,"spd":90,"spe":30},"pve":{"tier":"D","score":39.5,"role":"physical","priority":["atk","spe"],"natures":["Adamant","Lonely","Naughty"],"moves":["Rock Throw","Rock Slide","Strength","Mud-Slap"],"note":"XP e ₽ por hora em hunts viáveis até o Nv. 300, em faixas de 25 níveis.","targets":[{"types":["bug","flying"]},{"types":["bug","ghost"]},{"types":["normal","flying"]}]},"pvp":{"tier":"D","score":25.3,"role":"physical","priority":["atk","hp","def","spe"],"natures":["Lax","Impish","Relaxed"],"moves":["Harden","Rock Throw","Thunder Wave","Mud-Slap"],"note":"Duelo de referência: 28,3/100 (perfil físico). Gen 3: ZU; set \"Wall\" com 1/4 golpes por nível (faltam Earthquake, Protect, Explosion).","smogon":{"tier":"ZU","covered":1,"slots":4}},"boss":{"tier":"D","score":13.5,"role":"physical","priority":["atk","spe"],"natures":["Adamant","Lonely","Naughty"],"moves":["Strength","Rock Throw","Zap Cannon","Rock Slide"],"fillers":["Zap Cannon"],"alts":[{"name":"Rest","reason":"cura"},{"name":"Harden","reason":"reforço"},{"name":"Mud-Slap","reason":"cobertura","machine":"Mini"},{"name":"Thunder Wave","reason":"utilidade"}],"note":"Dano estimado por segundo contra um alvo só (boss): 33,1."},"general":{"tier":"D","score":26.1}},
      "301": {"id":301,"name":"Delcatty","types":["normal"],"stats":{"hp":70,"atk":65,"def":65,"spa":55,"spd":55,"spe":70},"pve":{"tier":"C","score":50.5,"role":"physical","priority":["atk","spe"],"natures":["Adamant","Lonely","Naughty"],"moves":["Double-Edge","Faint Attack","Strength","Play Rough"],"note":"XP e ₽ por hora em hunts viáveis até o Nv. 300, em faixas de 25 níveis.","targets":[{"types":["ground","dragon"]},{"types":["bug","ghost"]},{"types":["psychic"]}]},"pvp":{"tier":"D","score":30.3,"role":"physical","priority":["atk","hp","spd"],"natures":["Careful","Adamant","Naughty"],"moves":["Double-Edge","Strength","Charm","Tail Whip"],"note":"Duelo de referência: 33,8/100 (perfil físico). Gen 3: ZU; set \"Special Wall\" com 1/4 golpes por nível (faltam Body Slam / Hidden Power Grass, Wish, Protect).","smogon":{"tier":"ZU","covered":1,"slots":4}},"boss":{"tier":"C","score":35.3,"role":"physical","priority":["atk","spe"],"natures":["Adamant","Lonely","Naughty"],"moves":["Double-Edge","Strength","Play Rough","DoubleSlap"],"note":"Dano estimado por segundo contra um alvo só (boss): 86,8."},"general":{"tier":"C","score":38.7}},
      "302": {"id":302,"name":"Sableye","types":["dark","ghost"],"stats":{"hp":50,"atk":75,"def":75,"spa":65,"spd":65,"spe":50},"pve":{"tier":"C","score":46.4,"role":"physical","priority":["atk","spe"],"natures":["Hasty","Jolly","Naive"],"moves":["Faint Attack","Astonish","Fury Swipes","Scratch"],"fillers":["Fury Swipes","Scratch"],"alts":[{"name":"Detect","reason":"utilidade"},{"name":"Cut","reason":"cobertura","machine":"HM"},{"name":"Confuse Ray","reason":"utilidade"},{"name":"Rock Smash","reason":"cobertura","machine":"HM"}],"note":"XP e ₽ por hora em hunts viáveis até o Nv. 300, em faixas de 25 níveis.","targets":[{"types":["ground","psychic"]},{"types":["bug","ghost"]},{"types":["psychic"]}]},"pvp":{"tier":"D","score":29.9,"role":"physical","priority":["atk","spe","hp","def"],"natures":["Impish","Relaxed","Brave"],"moves":["Faint Attack","Detect","Leer","Confuse Ray"],"note":"Duelo de referência: 29,8/100 (perfil físico). Gen 3: NU; set \"Wall\" com 2/4 golpes por nível (faltam Toxic, Recover).","smogon":{"tier":"NU","covered":2,"slots":4}},"boss":{"tier":"D","score":19.3,"role":"physical","priority":["atk"],"natures":["Adamant","Lonely","Naughty"],"moves":["Faint Attack","Fury Swipes","Astonish","Scratch"],"fillers":["Fury Swipes","Scratch"],"alts":[{"name":"Detect","reason":"utilidade"},{"name":"Cut","reason":"cobertura","machine":"HM"},{"name":"Confuse Ray","reason":"utilidade"},{"name":"Rock Smash","reason":"cobertura","machine":"HM"}],"note":"Dano estimado por segundo contra um alvo só (boss): 47,4."},"general":{"tier":"D","score":31.9}},
      "303": {"id":303,"name":"Mawile","types":["steel","fairy"],"stats":{"hp":50,"atk":85,"def":85,"spa":55,"spd":55,"spe":50},"pve":{"tier":"C","score":53.6,"role":"physical","priority":["atk"],"natures":["Adamant","Lonely","Naughty"],"moves":["Bite","Play Rough","Crunch","ViceGrip"],"fillers":["ViceGrip"],"alts":[{"name":"Iron Defense","reason":"reforço"},{"name":"Stockpile","reason":"reforço"},{"name":"Astonish","reason":"cobertura"},{"name":"Strength","reason":"cobertura","machine":"HM"}],"note":"XP e ₽ por hora em hunts viáveis até o Nv. 300, em faixas de 25 níveis.","targets":[{"types":["ghost"]},{"types":["psychic"]},{"types":["normal","flying"]}]},"pvp":{"tier":"C","score":41.8,"role":"physical","priority":["atk","hp","spd"],"natures":["Careful","Gentle","Impish"],"moves":["Iron Defense","Play Rough","Faint Attack","Strength"],"note":"Duelo de referência: 47,7/100 (perfil físico). Gen 3: PU; set \"Defensive\" com 1/4 golpes por nível (faltam Seismic Toss / Hidden Power Steel, Toxic, Protect).","smogon":{"tier":"PU","covered":1,"slots":4}},"boss":{"tier":"C","score":29.1,"role":"physical","priority":["atk"],"natures":["Adamant","Lonely","Naughty"],"moves":["Faint Attack","Play Rough","Crunch","Strength"],"fillers":["Faint Attack"],"alts":[{"name":"Iron Defense","reason":"reforço"},{"name":"Stockpile","reason":"reforço"},{"name":"Astonish","reason":"cobertura"},{"name":"Rock Smash","reason":"cobertura","machine":"HM"}],"note":"Dano estimado por segundo contra um alvo só (boss): 71,6."},"general":{"tier":"C","score":41.5}},
      "306": {"id":306,"name":"Aggron","types":["steel","rock"],"stats":{"hp":70,"atk":110,"def":180,"spa":60,"spd":60,"spe":50},"pve":{"tier":"C","score":60.2,"role":"physical","priority":["atk","spe"],"natures":["Hasty","Jolly","Naive"],"moves":["Metal Claw","Double-Edge","Take Down","Headbutt"],"fillers":["Take Down","Headbutt"],"alts":[{"name":"Harden","reason":"reforço"},{"name":"Iron Defense","reason":"reforço"},{"name":"Protect","reason":"utilidade"},{"name":"Rock Smash","reason":"cobertura","machine":"HM"}],"note":"XP e ₽ por hora em hunts viáveis até o Nv. 300, em faixas de 25 níveis.","targets":[{"types":["ice"]},{"types":["psychic","fairy"]},{"types":["normal"]}]},"pvp":{"tier":"A","score":64.7,"role":"physical","priority":["atk","spe","hp","spd"],"natures":["Jolly","Hasty","Careful"],"moves":["Iron Tail","Roar","Protect","Headbutt"],"note":"Duelo de referência: 70,9/100 (perfil físico). Gen 3: RU; set \"Choice Band\" com 2/4 golpes por nível (faltam Earthquake, Rock Slide).","smogon":{"tier":"RU","covered":2,"slots":4}},"boss":{"tier":"B","score":42.8,"role":"physical","priority":["atk","spe"],"natures":["Adamant","Lonely","Naughty"],"moves":["Metal Claw","Iron Tail","Double-Edge","Headbutt"],"fillers":["Headbutt"],"alts":[{"name":"Harden","reason":"reforço"},{"name":"Iron Defense","reason":"reforço"},{"name":"Protect","reason":"utilidade"},{"name":"Rock Smash","reason":"cobertura","machine":"HM"}],"note":"Dano estimado por segundo contra um alvo só (boss): 105,4."},"general":{"tier":"B","score":55.9}},
      "308": {"id":308,"name":"Medicham","types":["fighting","psychic"],"stats":{"hp":60,"atk":60,"def":75,"spa":60,"spd":75,"spe":80},"pve":{"tier":"C","score":46.4,"role":"physical","priority":["atk","spe"],"natures":["Adamant","Lonely","Naughty"],"moves":["Hi Jump Kick","Ice Punch","Fire Punch","Confusion"],"note":"XP e ₽ por hora em hunts viáveis até o Nv. 300, em faixas de 25 níveis.","targets":[{"types":["ice"]},{"types":["ground","dragon"]},{"types":["bug","ghost"]}]},"pvp":{"tier":"C","score":42.3,"role":"physical","priority":["atk","hp","def","spd"],"natures":["Adamant","Careful","Lonely"],"moves":["Mud-Slap","Fire Punch","ThunderPunch","Detect"],"note":"Duelo de referência: 45,4/100 (perfil físico). Gen 3: NU (sem Pure Power no jogo); set \"Choice Band\" com 1/4 golpes por nível (faltam Shadow Ball, Rock Slide, Fake Out / Focus Punch).","smogon":{"tier":"NU","covered":1,"slots":4}},"boss":{"tier":"C","score":35.8,"role":"physical","priority":["atk","spe"],"natures":["Adamant","Lonely","Naughty"],"moves":["Hi Jump Kick","Ice Punch","Meditate","Fire Punch"],"note":"Dano estimado por segundo contra um alvo só (boss): 88, com golpe de reforço mantido ativo."},"general":{"tier":"C","score":41.5}},
      "310": {"id":310,"name":"Manectric","types":["electric"],"stats":{"hp":70,"atk":75,"def":60,"spa":105,"spd":60,"spe":105},"pve":{"tier":"S","score":87,"role":"special","priority":["spa","spe"],"natures":["Mild","Modest","Rash"],"moves":["Discharge","Swift","Mud-Slap","Howl"],"fillers":["Swift","Mud-Slap","Howl"],"alts":[{"name":"Thunder Wave","reason":"utilidade"},{"name":"Thunder","reason":"área"}],"note":"XP e ₽ por hora em hunts viáveis até o Nv. 300, em faixas de 25 níveis.","targets":[{"types":["water","ice"]},{"types":["water"]},{"types":["water","dark"]}]},"pvp":{"tier":"C","score":47.5,"role":"special","priority":["spa","hp","def","spd"],"natures":["Quiet","Relaxed","Sassy"],"moves":["Discharge","Thunder","Swift","Mud-Slap"],"note":"Duelo de referência: 53/100 (perfil especial). Gen 3: RUBL; set \"Special Sweeper\" com 0/4 golpes por nível (faltam Thunderbolt, Substitute, Crunch, Hidden Power Ice / Hidden Power Grass).","smogon":{"tier":"RUBL","covered":0,"slots":4}},"boss":{"tier":"C","score":32.6,"role":"special","priority":["spa"],"natures":["Mild","Modest","Rash"],"moves":["Discharge","Thunder","Swift","Mud-Slap"],"note":"Dano estimado por segundo contra um alvo só (boss): 80,2."},"general":{"tier":"B","score":55.7}},
      "311": {"id":311,"name":"Plusle","types":["electric"],"stats":{"hp":60,"atk":50,"def":40,"spa":85,"spd":75,"spe":95},"pve":{"tier":"S","score":85.6,"role":"special","priority":["spa"],"natures":["Mild","Modest","Rash"],"moves":["Discharge","Swift","Mud-Slap","Agility"],"fillers":["Swift","Mud-Slap","Agility"],"alts":[{"name":"Thunder Wave","reason":"utilidade"},{"name":"Thunder","reason":"área"}],"note":"XP e ₽ por hora em hunts viáveis até o Nv. 300, em faixas de 25 níveis.","targets":[{"types":["water"]},{"types":["water","dark"]},{"types":["water","flying"]}]},"pvp":{"tier":"C","score":48.9,"role":"special","priority":["spa","hp","spd","def"],"natures":["Relaxed","Quiet","Sassy"],"moves":["Thunder Wave","Thunder","Swift","Fake Tears"],"note":"Duelo de referência: 52,6/100 (perfil especial). Gen 3: NU; set \"Special Attacker\" com 2/4 golpes por nível (faltam Thunderbolt, Hidden Power Ice / Hidden Power Grass).","smogon":{"tier":"NU","covered":2,"slots":4}},"boss":{"tier":"C","score":27.1,"role":"special","priority":["spa"],"natures":["Mild","Modest","Rash"],"moves":["Discharge","Thunder","Swift","Mud-Slap"],"note":"Dano estimado por segundo contra um alvo só (boss): 66,7."},"general":{"tier":"B","score":53.9}},
      "312": {"id":312,"name":"Minun","types":["electric"],"stats":{"hp":60,"atk":40,"def":50,"spa":75,"spd":85,"spe":95},"pve":{"tier":"A","score":81.7,"role":"special","priority":["spa"],"natures":["Mild","Modest","Rash"],"moves":["Discharge","Thunder","Swift","Mud-Slap"],"fillers":["Thunder","Swift","Mud-Slap"],"alts":[{"name":"Agility","reason":"reforço"},{"name":"Thunder Wave","reason":"utilidade"}],"note":"XP e ₽ por hora em hunts viáveis até o Nv. 300, em faixas de 25 níveis.","targets":[{"types":["water"]},{"types":["water","dark"]},{"types":["water","flying"]}]},"pvp":{"tier":"C","score":40,"role":"special","priority":["spa","hp","spd"],"natures":["Calm","Gentle","Modest"],"moves":["Thunder Wave","Thunder","Agility","Mud-Slap"],"note":"Duelo de referência: 42,6/100 (perfil especial). Gen 3: PU; set \"Support\" com 2/4 golpes por nível (faltam Thunderbolt, Hidden Power Grass / Seismic Toss / Hidden Power Ice).","smogon":{"tier":"PU","covered":2,"slots":4}},"boss":{"tier":"D","score":24.5,"role":"special","priority":["spa"],"natures":["Mild","Modest","Rash"],"moves":["Discharge","Thunder","Swift","Mud-Slap"],"note":"Dano estimado por segundo contra um alvo só (boss): 60,3."},"general":{"tier":"C","score":48.7}},
      "313": {"id":313,"name":"Volbeat","types":["bug"],"stats":{"hp":65,"atk":73,"def":55,"spa":47,"spd":75,"spe":85},"pve":{"tier":"D","score":31.2,"role":"physical","priority":["atk"],"natures":["Adamant","Lonely","Naughty"],"moves":["Double-Edge","Play Rough","Moonlight","Double Team"],"fillers":["Moonlight","Double Team"],"alts":[{"name":"Tail Glow","reason":"reforço"},{"name":"Protect","reason":"utilidade"},{"name":"Confuse Ray","reason":"utilidade"}],"note":"XP e ₽ por hora em hunts viáveis até o Nv. 300, em faixas de 25 níveis.","targets":[{"types":["ground","dragon"]},{"types":["bug","ghost"]},{"types":["water"]}]},"pvp":{"tier":"D","score":31.1,"role":"physical","priority":["atk","hp","def"],"natures":["Impish","Adamant","Relaxed"],"moves":["Confuse Ray","Quick Attack","Moonlight","Play Rough"],"note":"Duelo de referência: 31,5/100 (perfil físico). Gen 3: ZU; set \"Wallbreaker\" com 3/4 golpes por nível (faltam Brick Break).","smogon":{"tier":"ZU","covered":3,"slots":4}},"boss":{"tier":"C","score":28.8,"role":"physical","priority":["atk","spe"],"natures":["Adamant","Lonely","Naughty"],"moves":["Double-Edge","Quick Attack","Tackle","Play Rough"],"note":"Dano estimado por segundo contra um alvo só (boss): 70,8."},"general":{"tier":"D","score":30.4}},
      "314": {"id":314,"name":"Illumise","types":["bug"],"stats":{"hp":65,"atk":47,"def":55,"spa":73,"spd":75,"spe":85},"pve":{"tier":"D","score":4.8,"role":"special","priority":["spa"],"natures":["Bold","Brave","Calm"],"moves":["Mud-Slap","Swift","Moonlight","Wish"],"fillers":["Moonlight","Wish"],"alts":[{"name":"Flatter","reason":"utilidade"}],"note":"XP e ₽ por hora em hunts viáveis até o Nv. 300, em faixas de 25 níveis.","targets":[{"types":["bug","ghost"]},{"types":["water"]}]},"pvp":{"tier":"D","score":24.9,"role":"special","priority":["spa","hp","def"],"natures":["Bold","Relaxed","Timid"],"moves":["Swift","Mud-Slap","Moonlight","Charm"],"note":"Duelo de referência: 26,4/100 (perfil especial). Gen 3: ZU; set \"Support\" com 1/4 golpes por nível (faltam Thunderbolt, Ice Punch, Thunder Wave / Light Screen).","smogon":{"tier":"ZU","covered":1,"slots":4}},"boss":{"tier":"D","score":7.9,"role":"special","priority":["spa"],"natures":["Mild","Modest","Quiet"],"moves":["Swift","Mud-Slap","Moonlight","Wish"],"fillers":["Moonlight","Wish"],"alts":[{"name":"Flatter","reason":"utilidade"}],"note":"Dano estimado por segundo contra um alvo só (boss): 19,4."},"general":{"tier":"D","score":12.5}},
      "315": {"id":315,"name":"Roselia","types":["grass","poison"],"stats":{"hp":50,"atk":60,"def":45,"spa":100,"spd":80,"spe":65},"pve":{"tier":"B","score":64.5,"role":"special","priority":["spa"],"natures":["Mild","Modest","Rash"],"moves":["Energy Ball","Magical Leaf","Giga Drain","Mega Drain"],"note":"XP e ₽ por hora em hunts viáveis até o Nv. 300, em faixas de 25 níveis.","targets":[{"types":["water"]},{"types":["bug","ghost"]},{"types":["water","ground"]}]},"pvp":{"tier":"B","score":62.3,"role":"special","priority":["spa","hp","spd","def"],"natures":["Calm","Sassy","Bold"],"moves":["Petal Dance","Stun Spore","Synthesis","Absorb"],"note":"Duelo de referência: 70,2/100 (perfil especial). Gen 3: NU; set \"Defensive Spikes\" com 3/4 golpes por nível (faltam Spikes).","smogon":{"tier":"NU","covered":3,"slots":4}},"boss":{"tier":"A","score":60.7,"role":"special","priority":["spa"],"natures":["Quiet","Mild","Modest"],"moves":["Petal Dance","Magical Leaf","Growth","Mega Drain"],"fillers":["Mega Drain"],"alts":[{"name":"Synthesis","reason":"cura"},{"name":"Swift","reason":"cobertura","machine":"Mini"},{"name":"Mud-Slap","reason":"cobertura","machine":"Mini"},{"name":"Stun Spore","reason":"utilidade"}],"note":"Dano estimado por segundo contra um alvo só (boss): 149,4, com golpe de reforço mantido ativo."},"general":{"tier":"A","score":62.5}},
      "317": {"id":317,"name":"Swalot","types":["poison"],"stats":{"hp":100,"atk":73,"def":83,"spa":73,"spd":83,"spe":55},"pve":{"tier":"C","score":54.7,"role":"special","priority":["spa"],"natures":["Mild","Rash","Modest"],"moves":["Sludge","Sludge Bomb","Amnesia","Stockpile"],"fillers":["Amnesia","Stockpile"],"alts":[{"name":"Yawn","reason":"utilidade"},{"name":"Toxic","reason":"utilidade"}],"note":"XP e ₽ por hora em hunts viáveis até o Nv. 300, em faixas de 25 níveis.","targets":[{"types":["grass"]},{"types":["grass","dark"]},{"types":["normal","fairy"]}]},"pvp":{"tier":"C","score":51,"role":"physical","priority":["atk","hp","spd"],"natures":["Adamant","Careful","Naughty"],"moves":["Body Slam","Strength","Amnesia","Mud-Slap"],"note":"Duelo de referência: 54,2/100 (perfil físico). Gen 3: PU; set \"Specially Defensive\" com 3/4 golpes por nível (faltam Explosion).","smogon":{"tier":"PU","covered":3,"slots":4}},"boss":{"tier":"C","score":28.2,"role":"mixed","priority":["spa","atk","spe"],"natures":["Mild","Rash","Lonely"],"moves":["Sludge","Body Slam","Strength","Sludge Bomb"],"note":"Dano estimado por segundo contra um alvo só (boss): 69,4."},"general":{"tier":"C","score":44.6}},
      "319": {"id":319,"name":"Sharpedo","types":["water","dark"],"stats":{"hp":70,"atk":120,"def":40,"spa":95,"spd":40,"spe":95},"pve":{"tier":"A","score":73.8,"role":"physical","priority":["atk","spe"],"natures":["Adamant","Lonely","Naughty"],"moves":["Bite","Crunch","Waterfall","Dive"],"note":"XP e ₽ por hora em hunts viáveis até o Nv. 300, em faixas de 25 níveis.","targets":[{"types":["fire","ground"]},{"types":["psychic"]},{"types":["ghost"]}]},"pvp":{"tier":"B","score":59.4,"role":"physical","priority":["atk","hp","def","spd"],"natures":["Impish","Careful","Adamant"],"moves":["Crunch","Waterfall","Agility","Screech"],"note":"Duelo de referência: 66,4/100 (perfil físico). Gen 3: RU; set \"Sharknado\" com 1/4 golpes por nível (faltam Hydro Pump, Ice Beam, Endure).","smogon":{"tier":"RU","covered":1,"slots":4}},"boss":{"tier":"A","score":61.2,"role":"physical","priority":["atk"],"natures":["Adamant","Lonely","Naughty"],"moves":["Bite","Crunch","Strength","Agility"],"note":"Dano estimado por segundo contra um alvo só (boss): 150,6, com golpe de reforço mantido ativo."},"general":{"tier":"A","score":64.8}},
      "321": {"id":321,"name":"Wailord","types":["water"],"stats":{"hp":170,"atk":90,"def":45,"spa":90,"spd":45,"spe":60},"pve":{"tier":"A","score":76.6,"role":"special","priority":["spa"],"natures":["Mild","Modest","Rash"],"moves":["Surf","Water Pulse","Water Gun","Rest"],"fillers":["Rest"],"alts":[{"name":"Dive","reason":"área","machine":"HM"},{"name":"Amnesia","reason":"reforço"},{"name":"Waterfall","reason":"dano","machine":"HM"}],"note":"XP e ₽ por hora em hunts viáveis até o Nv. 300, em faixas de 25 níveis.","targets":[{"types":["fire","ground"]},{"types":["steel","rock"]},{"types":["bug","ghost"]}]},"pvp":{"tier":"B","score":60.2,"role":"mixed","priority":["atk","spa","hp","def"],"natures":["Relaxed","Sassy","Quiet"],"moves":["Surf","Waterfall","Strength","Rest"],"note":"Duelo de referência: 66,6/100 (perfil misto). Gen 3: NU; set \"Offensive\" com 2/4 golpes por nível (faltam Self-Destruct, Ice Beam).","smogon":{"tier":"NU","covered":2,"slots":4}},"boss":{"tier":"B","score":41.5,"role":"mixed","priority":["spa","atk"],"natures":["Mild","Rash","Quiet"],"moves":["Surf","Waterfall","Water Pulse","Hydro Pump"],"note":"Dano estimado por segundo contra um alvo só (boss): 102."},"general":{"tier":"B","score":59.4}},
      "323": {"id":323,"name":"Camerupt","types":["fire","ground"],"stats":{"hp":70,"atk":100,"def":70,"spa":105,"spd":75,"spe":40},"pve":{"tier":"A","score":82.4,"role":"mixed","priority":["atk","spa"],"natures":["Lonely","Naughty","Mild"],"moves":["Flamethrower","Earthquake","Rock Slide","Double-Edge"],"note":"XP e ₽ por hora em hunts viáveis até o Nv. 300, em faixas de 25 níveis.","targets":[{"types":["steel","rock"]},{"types":["steel","fairy"]},{"types":["electric"]}]},"pvp":{"tier":"B","score":58.3,"role":"mixed","priority":["spa","atk","hp","def"],"natures":["Quiet","Rash","Mild"],"moves":["Growl","Flamethrower","Amnesia","Earthquake"],"note":"Duelo de referência: 61,8/100 (perfil misto). Gen 3: RU; set \"Physically Defensive\" com 3/4 golpes por nível (faltam Protect / Explosion).","smogon":{"tier":"RU","covered":3,"slots":4}},"boss":{"tier":"B","score":41.7,"role":"mixed","priority":["atk","spa"],"natures":["Lonely","Naughty","Mild"],"moves":["Double-Edge","Flamethrower","Earthquake","Amnesia"],"fillers":["Amnesia"],"alts":[{"name":"Take Down","reason":"dano"},{"name":"Strength","reason":"dano","machine":"HM"}],"note":"Dano estimado por segundo contra um alvo só (boss): 102,6."},"general":{"tier":"A","score":60.8}},
      "324": {"id":324,"name":"Torkoal","types":["fire"],"stats":{"hp":70,"atk":85,"def":140,"spa":85,"spd":70,"spe":20},"pve":{"tier":"B","score":62.2,"role":"special","priority":["spa"],"natures":["Mild","Modest","Rash"],"moves":["Flamethrower","Heat Wave","Ember","Body Slam"],"fillers":["Ember","Body Slam"],"alts":[{"name":"Curse","reason":"reforço"},{"name":"Iron Defense","reason":"reforço"},{"name":"Strength","reason":"cobertura","machine":"HM"},{"name":"Mud-Slap","reason":"cobertura","machine":"Mini"}],"note":"XP e ₽ por hora em hunts viáveis até o Nv. 300, em faixas de 25 níveis.","targets":[{"types":["steel","fairy"]},{"types":["ice"]},{"types":["bug","ghost"]}]},"pvp":{"tier":"B","score":58.1,"role":"mixed","priority":["spa","atk","hp","spd"],"natures":["Sassy","Relaxed","Quiet"],"moves":["Flamethrower","Protect","Body Slam","Amnesia"],"note":"Duelo de referência: 64,6/100 (perfil misto). Gen 3: NU; set \"Tank\" com 2/4 golpes por nível (faltam Toxic, Hidden Power Grass / Rock Slide).","smogon":{"tier":"NU","covered":2,"slots":4}},"boss":{"tier":"C","score":27.1,"role":"mixed","priority":["spa","atk","spe"],"natures":["Mild","Rash","Quiet"],"moves":["Flamethrower","Body Slam","Heat Wave","Iron Defense"],"fillers":["Iron Defense"],"alts":[{"name":"Amnesia","reason":"reforço"},{"name":"Protect","reason":"utilidade"},{"name":"Smokescreen","reason":"utilidade"},{"name":"Strength","reason":"dano","machine":"HM"}],"note":"Dano estimado por segundo contra um alvo só (boss): 66,7."},"general":{"tier":"C","score":49.1}},
      "326": {"id":326,"name":"Grumpig","types":["psychic"],"stats":{"hp":80,"atk":45,"def":65,"spa":90,"spd":110,"spe":80},"pve":{"tier":"B","score":63.1,"role":"special","priority":["spa"],"natures":["Mild","Modest","Rash"],"moves":["Psychic","Psybeam","Swift","Rest"],"fillers":["Rest"],"alts":[{"name":"Confuse Ray","reason":"utilidade"}],"note":"XP e ₽ por hora em hunts viáveis até o Nv. 300, em faixas de 25 níveis.","targets":[{"types":["ghost"]},{"types":["bug","ghost"]},{"types":["water","flying"]}]},"pvp":{"tier":"C","score":53.5,"role":"special","priority":["spa","hp","spd"],"natures":["Calm","Modest","Bold"],"moves":["Psybeam","Confuse Ray","Rest","Mud-Slap"],"note":"Duelo de referência: 55,3/100 (perfil especial). Gen 3: UU; set \"Special Sweeper\" com 2/4 golpes por nível (faltam Calm Mind, Hidden Power Dark / Fire Punch / Ice Punch).","smogon":{"tier":"UU","covered":2,"slots":4}},"boss":{"tier":"C","score":31.4,"role":"special","priority":["spa","spe"],"natures":["Mild","Modest","Rash"],"moves":["Psybeam","Psychic","Swift","Rest"],"fillers":["Rest"],"alts":[{"name":"Mud-Slap","reason":"cobertura","machine":"Mini"},{"name":"Confuse Ray","reason":"utilidade"}],"note":"Dano estimado por segundo contra um alvo só (boss): 77,3."},"general":{"tier":"C","score":49.3}},
      "327": {"id":327,"name":"Spinda","types":["normal"],"stats":{"hp":60,"atk":60,"def":60,"spa":60,"spd":60,"spe":60},"pve":{"tier":"D","score":27.6,"role":"physical","priority":["atk","spe"],"natures":["Adamant","Lonely","Naughty"],"moves":["Thrash","Faint Attack","Mud-Slap","Psybeam"],"note":"XP e ₽ por hora em hunts viáveis até o Nv. 300, em faixas de 25 níveis.","targets":[{"types":["bug","ghost"]},{"types":["water","flying"]},{"types":["normal"]}]},"pvp":{"tier":"D","score":35.7,"role":"physical","priority":["atk"],"natures":["Adamant","Brave","Lonely"],"moves":["Thrash","Psybeam","Faint Attack","Dizzy Punch"],"fillers":["Psybeam","Dizzy Punch"],"alts":[{"name":"Mud-Slap","reason":"cobertura","machine":"Mini"},{"name":"Rock Smash","reason":"cobertura","machine":"HM"},{"name":"Uproar","reason":"dano"},{"name":"Swift","reason":"dano","machine":"Mini"}],"note":"Duelo de referência: 41,3/100 (perfil físico). Gen 3: ZU; set \"Calm Mind + Baton Pass\" com 1/4 golpes por nível (faltam Thunder Punch / Substitute / Snatch, Calm Mind, Baton Pass).","smogon":{"tier":"ZU","covered":1,"slots":4}},"boss":{"tier":"B","score":41.4,"role":"physical","priority":["atk"],"natures":["Adamant","Lonely","Naughty"],"moves":["Thrash","Uproar","Psybeam","Dizzy Punch"],"fillers":["Psybeam"],"alts":[{"name":"Faint Attack","reason":"cobertura"},{"name":"Mud-Slap","reason":"cobertura","machine":"Mini"},{"name":"Hypnosis","reason":"utilidade"},{"name":"Teeter Dance","reason":"utilidade"}],"note":"Dano estimado por segundo contra um alvo só (boss): 101,9."},"general":{"tier":"D","score":34.9}},
      "330": {"id":330,"name":"Flygon","types":["ground","dragon"],"stats":{"hp":80,"atk":100,"def":80,"spa":80,"spd":80,"spe":100},"pve":{"tier":"B","score":67.2,"role":"physical","priority":["atk","spe"],"natures":["Adamant","Lonely","Naughty"],"moves":["Dig","Bite","Faint Attack","Sand Tomb"],"fillers":["Sand Tomb"],"alts":[{"name":"Fly","reason":"área","machine":"HM"},{"name":"Strength","reason":"cobertura","machine":"HM"},{"name":"Sand-Attack","reason":"utilidade"},{"name":"Rock Smash","reason":"cobertura","machine":"HM"}],"note":"XP e ₽ por hora em hunts viáveis até o Nv. 300, em faixas de 25 níveis.","targets":[{"types":["ghost"]},{"types":["psychic"]},{"types":["psychic","fairy"]}]},"pvp":{"tier":"B","score":62.8,"role":"physical","priority":["atk","hp","def","spd"],"natures":["Impish","Relaxed","Careful"],"moves":["Screech","Crunch","Dig","Fly"],"note":"Duelo de referência: 67,1/100 (perfil físico). Gen 3: OU; set \"Choice Band\" com 1/4 golpes por nível (faltam Earthquake, Rock Slide, Hidden Power Bug).","smogon":{"tier":"OU","covered":1,"slots":4}},"boss":{"tier":"C","score":36.5,"role":"physical","priority":["atk","spe"],"natures":["Adamant","Lonely","Naughty"],"moves":["Bite","Crunch","Strength","Dig"],"note":"Dano estimado por segundo contra um alvo só (boss): 89,8."},"general":{"tier":"B","score":55.5}},
      "332": {"id":332,"name":"Cacturne","types":["grass","dark"],"stats":{"hp":70,"atk":115,"def":60,"spa":115,"spd":60,"spe":55},"pve":{"tier":"B","score":60.7,"role":"mixed","priority":["atk","spa"],"natures":["Lonely","Naughty","Brave"],"moves":["Energy Ball","Needle Arm","Faint Attack","Growth"],"fillers":["Growth"],"alts":[{"name":"Strength","reason":"cobertura","machine":"HM"},{"name":"Leech Seed","reason":"utilidade"},{"name":"Sand-Attack","reason":"utilidade"},{"name":"Absorb","reason":"dano"}],"note":"XP e ₽ por hora em hunts viáveis até o Nv. 300, em faixas de 25 níveis.","targets":[{"types":["ghost"]},{"types":["ground"]},{"types":["water","ground"]}]},"pvp":{"tier":"C","score":42.1,"role":"physical","priority":["atk","hp"],"natures":["Adamant","Naughty","Lonely"],"moves":["Faint Attack","Needle Arm","Sand-Attack","Mud-Slap"],"note":"Duelo de referência: 46/100 (perfil físico). Gen 3: NU; set \"Bulky Spikes\" com 2/4 golpes por nível (faltam Giga Drain, Hidden Power Dark).","smogon":{"tier":"NU","covered":2,"slots":4}},"boss":{"tier":"A","score":56,"role":"mixed","priority":["atk","spa","spe"],"natures":["Lonely","Naughty","Hasty"],"moves":["Faint Attack","Energy Ball","Needle Arm","Growth"],"note":"Dano estimado por segundo contra um alvo só (boss): 137,7, com golpe de reforço mantido ativo."},"general":{"tier":"B","score":52.9}},
      "334": {"id":334,"name":"Altaria","types":["dragon","flying"],"stats":{"hp":75,"atk":70,"def":90,"spa":70,"spd":105,"spe":80},"pve":{"tier":"C","score":55,"role":"physical","priority":["atk","spa"],"natures":["Lonely","Naughty","Mild"],"moves":["Peck","DragonBreath","Sky Attack","Fly"],"fillers":["DragonBreath"],"alts":[{"name":"Disarming Voice","reason":"área"},{"name":"Moonblast","reason":"cobertura"},{"name":"Take Down","reason":"cobertura"},{"name":"Dragon Dance","reason":"reforço"}],"note":"XP e ₽ por hora em hunts viáveis até o Nv. 300, em faixas de 25 níveis.","targets":[{"types":["grass"]},{"types":["bug","flying"]},{"types":["bug","ghost"]}]},"pvp":{"tier":"B","score":62.5,"role":"special","priority":["spa","hp","spd","def"],"natures":["Sassy","Relaxed","Timid"],"moves":["Moonblast","DragonBreath","Swift","Dragon Dance"],"note":"Duelo de referência: 69,4/100 (perfil especial). Gen 3: UU; set \"Staller\" com 1/4 golpes por nível (faltam Toxic / Hidden Power Grass, Fire Blast / Flamethrower, Rest).","smogon":{"tier":"UU","covered":1,"slots":4}},"boss":{"tier":"C","score":37,"role":"physical","priority":["atk","spe"],"natures":["Adamant","Lonely","Naughty"],"moves":["Dragon Dance","Take Down","Peck","Sky Attack"],"note":"Dano estimado por segundo contra um alvo só (boss): 91,1, com golpe de reforço mantido ativo."},"general":{"tier":"B","score":51.5}},
      "335": {"id":335,"name":"Zangoose","types":["normal"],"stats":{"hp":73,"atk":115,"def":60,"spa":60,"spd":60,"spe":90},"pve":{"tier":"C","score":56.1,"role":"physical","priority":["atk","spe"],"natures":["Hasty","Jolly","Naive"],"moves":["Slash","Strength","Fury Cutter","Pursuit"],"note":"XP e ₽ por hora em hunts viáveis até o Nv. 300, em faixas de 25 níveis.","targets":[{"types":["ground","dragon"]},{"types":["bug","ghost"]},{"types":["water","flying"]}]},"pvp":{"tier":"A","score":70.7,"role":"physical","priority":["atk","hp","spd","def"],"natures":["Careful","Sassy","Impish"],"moves":["Quick Attack","Scratch","Detect","Swords Dance"],"note":"Duelo de referência: 74,9/100 (perfil físico). Gen 3: UUBL; set \"Swords Dance\" com 2/4 golpes por nível (faltam Return, Shadow Ball).","smogon":{"tier":"UUBL","covered":2,"slots":4}},"boss":{"tier":"S","score":97.4,"role":"physical","priority":["atk"],"natures":["Adamant","Lonely","Naughty"],"moves":["Slash","Swords Dance","Strength","Crush Claw"],"note":"Dano estimado por segundo contra um alvo só (boss): 239,7, com golpe de reforço mantido ativo."},"general":{"tier":"S","score":74.7}},
      "336": {"id":336,"name":"Seviper","types":["poison"],"stats":{"hp":73,"atk":100,"def":60,"spa":100,"spd":60,"spe":65},"pve":{"tier":"C","score":45,"role":"physical","priority":["atk","spe"],"natures":["Hasty","Jolly","Naive"],"moves":["Poison Tail","Bite","Crunch","Poison Fang"],"fillers":["Bite","Crunch"],"alts":[{"name":"Glare","reason":"utilidade"},{"name":"Swagger","reason":"utilidade"}],"note":"XP e ₽ por hora em hunts viáveis até o Nv. 300, em faixas de 25 níveis.","targets":[{"types":["bug","ghost"]},{"types":["grass"]},{"types":["normal"]}]},"pvp":{"tier":"C","score":48.6,"role":"physical","priority":["atk","spe","hp","def"],"natures":["Adamant","Lonely","Brave"],"moves":["Crunch","Strength","Screech","Glare"],"note":"Duelo de referência: 53,1/100 (perfil físico). Gen 3: PU; set \"Mixed Breaker\" com 2/4 golpes por nível (faltam Sludge Bomb, Earthquake).","smogon":{"tier":"PU","covered":2,"slots":4}},"boss":{"tier":"C","score":30.5,"role":"physical","priority":["atk","spe"],"natures":["Adamant","Lonely","Naughty"],"moves":["Poison Tail","Lick","Crunch","Poison Fang"],"fillers":["Lick"],"alts":[{"name":"Swift","reason":"cobertura","machine":"Mini"},{"name":"Strength","reason":"cobertura","machine":"HM"},{"name":"Glare","reason":"utilidade"},{"name":"Swagger","reason":"utilidade"}],"note":"Dano estimado por segundo contra um alvo só (boss): 75."},"general":{"tier":"C","score":41.4}},
      "337": {"id":337,"name":"Lunatone","types":["rock","psychic"],"stats":{"hp":70,"atk":55,"def":65,"spa":95,"spd":85,"spe":70},"pve":{"tier":"B","score":64.9,"role":"special","priority":["spa","spe"],"natures":["Mild","Modest","Rash"],"moves":["Psychic","Moonblast","Confusion","Swift"],"note":"XP e ₽ por hora em hunts viáveis até o Nv. 300, em faixas de 25 níveis.","targets":[{"types":["ghost"]},{"types":["water","flying"]},{"types":["normal"]}]},"pvp":{"tier":"C","score":39.8,"role":"special","priority":["spa"],"natures":["Modest","Mild","Quiet"],"moves":["Moonblast","Psychic","Hypnosis","Confusion"],"note":"Duelo de referência: 38,5/100 (perfil especial). Gen 3: UU; set \"Calm Mind + Baton Pass\" com 2/4 golpes por nível (faltam Baton Pass, Calm Mind).","smogon":{"tier":"UU","covered":2,"slots":4}},"boss":{"tier":"C","score":34.2,"role":"special","priority":["spa","spe"],"natures":["Mild","Modest","Rash"],"moves":["Moonblast","Psychic","Swift","Confusion"],"note":"Dano estimado por segundo contra um alvo só (boss): 84,1."},"general":{"tier":"C","score":46.3}},
      "338": {"id":338,"name":"Solrock","types":["rock","psychic"],"stats":{"hp":70,"atk":95,"def":85,"spa":55,"spd":65,"spe":70},"pve":{"tier":"B","score":66.9,"role":"physical","priority":["atk"],"natures":["Adamant","Brave","Lonely"],"moves":["Rock Throw","Rock Slide","Harden","Cosmic Power"],"fillers":["Harden","Cosmic Power"],"alts":[{"name":"Tackle","reason":"cobertura"}],"note":"XP e ₽ por hora em hunts viáveis até o Nv. 300, em faixas de 25 níveis.","targets":[{"types":["ice"]},{"types":["dragon","flying"]},{"types":["water","flying"]}]},"pvp":{"tier":"D","score":24.7,"role":"physical","priority":["atk"],"natures":["Adamant","Naughty","Careful"],"moves":["Tackle","Rock Throw","Rock Slide","Harden"],"fillers":["Harden"],"alts":[{"name":"Cosmic Power","reason":"reforço"}],"note":"Duelo de referência: 19,6/100 (perfil físico). Gen 3: UU; set \"Reflect\" com 2/4 golpes por nível (faltam Reflect, Earthquake).","smogon":{"tier":"UU","covered":2,"slots":4}},"boss":{"tier":"D","score":22.4,"role":"physical","priority":["atk","spe"],"natures":["Adamant","Lonely","Naughty"],"moves":["Tackle","Rock Throw","Rock Slide","Harden"],"fillers":["Harden"],"alts":[{"name":"Cosmic Power","reason":"reforço"}],"note":"Dano estimado por segundo contra um alvo só (boss): 55."},"general":{"tier":"C","score":38}},
      "340": {"id":340,"name":"Whiscash","types":["water","ground"],"stats":{"hp":110,"atk":78,"def":73,"spa":76,"spd":71,"spe":60},"pve":{"tier":"A","score":85.3,"role":"mixed","priority":["spa","atk","spe"],"natures":["Hasty","Naive","Mild"],"moves":["Earthquake","Water Gun","Rest","Amnesia"],"fillers":["Water Gun","Rest","Amnesia"],"alts":[{"name":"Surf","reason":"área","machine":"HM"},{"name":"Dive","reason":"área","machine":"HM"},{"name":"Waterfall","reason":"cobertura","machine":"HM"},{"name":"Strength","reason":"cobertura","machine":"HM"}],"note":"XP e ₽ por hora em hunts viáveis até o Nv. 300, em faixas de 25 níveis.","targets":[{"types":["steel","fairy"]},{"types":["electric"]},{"types":["fire","ground"]}]},"pvp":{"tier":"A","score":71.2,"role":"physical","priority":["atk","hp","spd","def"],"natures":["Careful","Impish","Adamant"],"moves":["Tickle","Waterfall","Earthquake","Rest"],"note":"Duelo de referência: 79,4/100 (perfil físico). Gen 3: NU; set \"Defensive\" com 2/4 golpes por nível (faltam Ice Beam, Protect / Sleep Talk).","smogon":{"tier":"NU","covered":2,"slots":4}},"boss":{"tier":"B","score":37.7,"role":"mixed","priority":["atk","spa","spe"],"natures":["Lonely","Naughty","Brave"],"moves":["Surf","Waterfall","Strength","Earthquake"],"note":"Dano estimado por segundo contra um alvo só (boss): 92,7."},"general":{"tier":"A","score":64.7}},
      "342": {"id":342,"name":"Crawdaunt","types":["water","dark"],"stats":{"hp":63,"atk":120,"def":85,"spa":90,"spd":55,"spe":55},"pve":{"tier":"B","score":63.3,"role":"physical","priority":["atk","spe"],"natures":["Hasty","Jolly","Naive"],"moves":["Waterfall","Crabhammer","Dive","Harden"],"fillers":["Harden"],"alts":[{"name":"Swords Dance","reason":"reforço"},{"name":"Protect","reason":"utilidade"}],"note":"XP e ₽ por hora em hunts viáveis até o Nv. 300, em faixas de 25 níveis.","targets":[{"types":["fire","ground"]},{"types":["ground","psychic"]},{"types":["ghost"]}]},"pvp":{"tier":"A","score":64.2,"role":"physical","priority":["atk","hp","def","spd"],"natures":["Careful","Impish","Adamant"],"moves":["Waterfall","Crabhammer","Swords Dance","ViceGrip"],"fillers":["ViceGrip"],"alts":[{"name":"Knock Off","reason":"cobertura"},{"name":"Strength","reason":"cobertura","machine":"HM"},{"name":"Dive","reason":"dano","machine":"HM"}],"note":"Duelo de referência: 72/100 (perfil físico). Gen 3: NU; set \"Special Attacker\" com 2/4 golpes por nível (faltam Crunch, Ice Beam).","smogon":{"tier":"NU","covered":2,"slots":4}},"boss":{"tier":"S","score":77.8,"role":"physical","priority":["atk"],"natures":["Adamant","Lonely","Naughty"],"moves":["Waterfall","Crabhammer","Strength","Swords Dance"],"note":"Dano estimado por segundo contra um alvo só (boss): 191,5, com golpe de reforço mantido ativo."},"general":{"tier":"S","score":68.4}},
      "344": {"id":344,"name":"Claydol","types":["ground","psychic"],"stats":{"hp":60,"atk":70,"def":105,"spa":70,"spd":120,"spe":75},"pve":{"tier":"D","score":29,"role":"special","priority":["spa","spe"],"natures":["Mild","Modest","Rash"],"moves":["Psybeam","AncientPower","Rock Tomb","Hyper Beam"],"fillers":["Hyper Beam"],"alts":[{"name":"Harden","reason":"reforço"},{"name":"Cosmic Power","reason":"reforço"}],"note":"XP e ₽ por hora em hunts viáveis até o Nv. 300, em faixas de 25 níveis.","targets":[{"types":["bug","flying"]},{"types":["bug","ghost"]},{"types":["water","flying"]}]},"pvp":{"tier":"C","score":44.9,"role":"special","priority":["spa","hp","spd","def"],"natures":["Calm","Gentle","Bold"],"moves":["Psybeam","Cosmic Power","Mud-Slap","AncientPower"],"note":"Duelo de referência: 42,3/100 (perfil especial). Gen 3: OU; set \"Utility\" com 2/4 golpes por nível (faltam Earthquake, Psychic).","smogon":{"tier":"OU","covered":2,"slots":4}},"boss":{"tier":"C","score":27.5,"role":"mixed","priority":["spa","atk","spe"],"natures":["Mild","Rash","Lonely"],"moves":["Psybeam","Strength","Confusion","AncientPower"],"note":"Dano estimado por segundo contra um alvo só (boss): 67,6."},"general":{"tier":"D","score":33.8}},
      "346": {"id":346,"name":"Cradily","types":["rock","grass"],"stats":{"hp":86,"atk":81,"def":97,"spa":81,"spd":107,"spe":43},"pve":{"tier":"C","score":43,"role":"mixed","priority":["spa","atk","spe"],"natures":["Hasty","Naive","Mild"],"moves":["Energy Ball","Acid","Strength","AncientPower"],"note":"XP e ₽ por hora em hunts viáveis até o Nv. 300, em faixas de 25 níveis.","targets":[{"types":["water"]},{"types":["water","dark"]},{"types":["bug","ghost"]}]},"pvp":{"tier":"B","score":55.5,"role":"mixed","priority":["spa","atk","spe","hp"],"natures":["Naive","Hasty","Gentle"],"moves":["Energy Ball","Strength","Amnesia","AncientPower"],"note":"Duelo de referência: 60,7/100 (perfil misto). Gen 3: UU; set \"Staller\" com 1/4 golpes por nível (faltam Barrier, Toxic, Rest).","smogon":{"tier":"UU","covered":1,"slots":4}},"boss":{"tier":"C","score":29.7,"role":"mixed","priority":["spa","atk","spe"],"natures":["Mild","Rash","Hasty"],"moves":["Energy Ball","Strength","Acid","AncientPower"],"note":"Dano estimado por segundo contra um alvo só (boss): 73."},"general":{"tier":"C","score":42.7}},
      "348": {"id":348,"name":"Armaldo","types":["rock","bug"],"stats":{"hp":75,"atk":125,"def":100,"spa":70,"spd":80,"spe":45},"pve":{"tier":"C","score":48.5,"role":"physical","priority":["atk","spe"],"natures":["Hasty","Jolly","Naive"],"moves":["Rock Blast","Metal Claw","Slash","Scratch"],"note":"XP e ₽ por hora em hunts viáveis até o Nv. 300, em faixas de 25 níveis.","targets":[{"types":["ice"]},{"types":["bug","flying"]},{"types":["bug","ghost"]}]},"pvp":{"tier":"C","score":44.9,"role":"physical","priority":["atk","hp","spe","spd"],"natures":["Adamant","Naughty","Lonely"],"moves":["Metal Claw","Fury Cutter","Rock Blast","Protect"],"fillers":["Fury Cutter"],"alts":[{"name":"Scratch","reason":"cobertura"},{"name":"Cut","reason":"cobertura","machine":"HM"}],"note":"Duelo de referência: 46,4/100 (perfil físico). Gen 3: UUBL; set \"Rapid Spin\" com 1/4 golpes por nível (faltam Hidden Power Bug / Earthquake, Rapid Spin, Swords Dance / Rest).","smogon":{"tier":"UUBL","covered":1,"slots":4}},"boss":{"tier":"C","score":33.5,"role":"physical","priority":["atk","spe"],"natures":["Adamant","Lonely","Naughty"],"moves":["Slash","Strength","Rock Blast","Fury Cutter"],"fillers":["Fury Cutter"],"alts":[{"name":"Harden","reason":"reforço"},{"name":"Protect","reason":"utilidade"},{"name":"Rock Smash","reason":"cobertura","machine":"HM"}],"note":"Dano estimado por segundo contra um alvo só (boss): 82,3."},"general":{"tier":"C","score":42.3}},
      "350": {"id":350,"name":"Milotic","types":["water"],"stats":{"hp":95,"atk":60,"def":79,"spa":100,"spd":125,"spe":81},"pve":{"tier":"A","score":79.5,"role":"special","priority":["spa","spe"],"natures":["Hasty","Naive","Timid"],"moves":["Surf","Water Pulse","Water Gun","Recover"],"fillers":["Recover"],"alts":[{"name":"Hydro Pump","reason":"área"},{"name":"Disarming Voice","reason":"área"},{"name":"Rain Dance","reason":"reforço"},{"name":"Mud-Slap","reason":"cobertura","machine":"Mini"}],"note":"XP e ₽ por hora em hunts viáveis até o Nv. 300, em faixas de 25 níveis.","targets":[{"types":["fire","ground"]},{"types":["steel","rock"]},{"types":["bug","ghost"]}]},"pvp":{"tier":"S","score":79.6,"role":"special","priority":["spa","hp","def","spd"],"natures":["Modest","Bold","Calm"],"moves":["Surf","Recover","Water Gun","Rain Dance"],"note":"Duelo de referência: 81,2/100 (perfil especial). Gen 3: OU; set \"Standard\" com 3/4 golpes por nível (faltam Toxic).","smogon":{"tier":"OU","covered":3,"slots":4}},"boss":{"tier":"B","score":44,"role":"special","priority":["spa"],"natures":["Quiet","Mild","Modest"],"moves":["Surf","Water Pulse","Water Gun","Rain Dance"],"note":"Dano estimado por segundo contra um alvo só (boss): 108,3, com golpe de reforço mantido ativo."},"general":{"tier":"S","score":67.7}},
      "351": {"id":351,"name":"Castform","types":["normal"],"stats":{"hp":70,"atk":70,"def":70,"spa":70,"spd":70,"spe":70},"pve":{"tier":"D","score":22.5,"role":"special","priority":["spa"],"natures":["Mild","Modest","Rash"],"moves":["Powder Snow","Water Gun","Tackle","Ember"],"note":"XP e ₽ por hora em hunts viáveis até o Nv. 300, em faixas de 25 níveis.","targets":[{"types":["bug","ghost"]},{"types":["bug","ground"]},{"types":["electric"]}]},"pvp":{"tier":"D","score":23.5,"role":"special","priority":["spa","spe"],"natures":["Rash","Modest","Naive"],"moves":["Tackle","Sunny Day","Ember","Weather Ball"],"note":"Duelo de referência: 22,9/100 (perfil especial). Gen 3: ZU; set \"Sunny Day\" com 2/4 golpes por nível (faltam Thunderbolt / Ice Beam, Solar Beam).","smogon":{"tier":"ZU","covered":2,"slots":4}},"boss":{"tier":"D","score":22.8,"role":"mixed","priority":["spa","atk","spe"],"natures":["Mild","Rash","Quiet"],"moves":["Tackle","Swift","Rain Dance","Weather Ball"],"note":"Dano estimado por segundo contra um alvo só (boss): 56,2, com golpe de reforço mantido ativo."},"general":{"tier":"D","score":22.9}},
      "352": {"id":352,"name":"Kecleon","types":["normal"],"stats":{"hp":60,"atk":90,"def":70,"spa":60,"spd":120,"spe":40},"pve":{"tier":"C","score":45.9,"role":"physical","priority":["atk"],"natures":["Adamant","Lonely","Naughty"],"moves":["Slash","Faint Attack","Lick","Fury Swipes"],"fillers":["Fury Swipes"],"alts":[{"name":"Rock Smash","reason":"cobertura","machine":"HM"},{"name":"Scratch","reason":"dano"},{"name":"Strength","reason":"dano","machine":"HM"}],"note":"XP e ₽ por hora em hunts viáveis até o Nv. 300, em faixas de 25 níveis.","targets":[{"types":["ground","dragon"]},{"types":["bug","ghost"]},{"types":["psychic"]}]},"pvp":{"tier":"C","score":39.8,"role":"physical","priority":["atk","spe"],"natures":["Relaxed","Sassy","Brave"],"moves":["Slash","Strength","Screech","Tail Whip"],"note":"Duelo de referência: 45,5/100 (perfil físico). Gen 3: NU; set \"Choice Band\" com 0/4 golpes por nível (faltam Return, Shadow Ball, Focus Punch / Brick Break, Trick).","smogon":{"tier":"NU","covered":0,"slots":4}},"boss":{"tier":"C","score":30,"role":"physical","priority":["atk","spe"],"natures":["Brave","Adamant","Lonely"],"moves":["Slash","Cut","Faint Attack","Strength"],"fillers":["Cut","Faint Attack"],"alts":[{"name":"Fury Swipes","reason":"dano"},{"name":"Scratch","reason":"dano"}],"note":"Dano estimado por segundo contra um alvo só (boss): 73,8."},"general":{"tier":"C","score":38.6}},
      "354": {"id":354,"name":"Banette","types":["ghost"],"stats":{"hp":64,"atk":115,"def":65,"spa":83,"spd":63,"spe":65},"pve":{"tier":"C","score":50.9,"role":"physical","priority":["atk"],"natures":["Adamant","Lonely","Naughty"],"moves":["Faint Attack","Astonish","Curse","Will-O-Wisp"],"fillers":["Curse","Will-O-Wisp"],"note":"XP e ₽ por hora em hunts viáveis até o Nv. 300, em faixas de 25 níveis.","targets":[{"types":["ground","psychic"]},{"types":["psychic"]},{"types":["bug","ghost"]}]},"pvp":{"tier":"C","score":40.8,"role":"physical","priority":["atk","hp","def"],"natures":["Impish","Adamant","Careful"],"moves":["Faint Attack","Astonish","Will-O-Wisp","Screech"],"note":"Duelo de referência: 39,7/100 (perfil físico). Gen 3: RU; set \"Support\" com 3/4 golpes por nível (faltam Hidden Power Fighting).","smogon":{"tier":"RU","covered":3,"slots":4}},"boss":{"tier":"D","score":24.7,"role":"physical","priority":["atk","spe"],"natures":["Adamant","Lonely","Naughty"],"moves":["Faint Attack","Astonish","Will-O-Wisp","Curse"],"fillers":["Will-O-Wisp"],"alts":[{"name":"Knock Off","reason":"dano"}],"note":"Dano estimado por segundo contra um alvo só (boss): 60,8, com golpe de reforço mantido ativo."},"general":{"tier":"C","score":38.8}},
      "356": {"id":356,"name":"Dusclops","types":["ghost"],"stats":{"hp":40,"atk":70,"def":130,"spa":60,"spd":130,"spe":25},"pve":{"tier":"D","score":39.4,"role":"physical","priority":["atk","spe"],"natures":["Hasty","Jolly","Naive"],"moves":["Shadow Punch","Strength","Pursuit","Bind"],"fillers":["Bind"],"alts":[{"name":"Curse","reason":"reforço"},{"name":"Confuse Ray","reason":"utilidade"},{"name":"Will-O-Wisp","reason":"utilidade"},{"name":"Rock Smash","reason":"cobertura","machine":"HM"}],"note":"XP e ₽ por hora em hunts viáveis até o Nv. 300, em faixas de 25 níveis.","targets":[{"types":["ground","psychic"]},{"types":["bug","ghost"]},{"types":["psychic"]}]},"pvp":{"tier":"C","score":41.9,"role":"physical","priority":["atk","hp","spd"],"natures":["Careful","Sassy","Relaxed"],"moves":["Shadow Punch","Bind","Curse","Leer"],"fillers":["Bind"],"alts":[{"name":"Pursuit","reason":"cobertura"},{"name":"Strength","reason":"cobertura","machine":"HM"},{"name":"Astonish","reason":"dano"}],"note":"Duelo de referência: 40,7/100 (perfil físico). Gen 3: UUBL; set \"Staller\" com 2/4 golpes por nível (faltam Focus Punch / Seismic Toss, Pain Split / Rest).","smogon":{"tier":"UUBL","covered":2,"slots":4}},"boss":{"tier":"D","score":21,"role":"physical","priority":["atk"],"natures":["Adamant","Lonely","Naughty"],"moves":["Shadow Punch","Curse","Bind","Pursuit"],"fillers":["Bind","Pursuit"],"alts":[{"name":"Strength","reason":"cobertura","machine":"HM"},{"name":"Confuse Ray","reason":"utilidade"},{"name":"Will-O-Wisp","reason":"utilidade"},{"name":"Rock Smash","reason":"cobertura","machine":"HM"}],"note":"Dano estimado por segundo contra um alvo só (boss): 51,7, com golpe de reforço mantido ativo."},"general":{"tier":"D","score":34.1}},
      "357": {"id":357,"name":"Tropius","types":["grass","flying"],"stats":{"hp":99,"atk":68,"def":83,"spa":72,"spd":87,"spe":51},"pve":{"tier":"B","score":66.1,"role":"special","priority":["spa","spe"],"natures":["Hasty","Naive","Mild"],"moves":["Razor Leaf","Energy Ball","Gust","Leaf Storm"],"note":"XP e ₽ por hora em hunts viáveis até o Nv. 300, em faixas de 25 níveis.","targets":[{"types":["water"]},{"types":["water","ground"]},{"types":["bug","ghost"]}]},"pvp":{"tier":"C","score":53.6,"role":"mixed","priority":["spa","atk","hp","def"],"natures":["Sassy","Relaxed","Quiet"],"moves":["Synthesis","Energy Ball","Body Slam","Fly"],"note":"Duelo de referência: 61,6/100 (perfil misto). Gen 3: ZU; set \"Bulky Disruptor\" com 2/4 golpes por nível (faltam Hidden Power Grass, Leech Seed).","smogon":{"tier":"ZU","covered":2,"slots":4}},"boss":{"tier":"B","score":40,"role":"special","priority":["spa"],"natures":["Mild","Modest","Rash"],"moves":["Energy Ball","Growth","Magical Leaf","SolarBeam"],"note":"Dano estimado por segundo contra um alvo só (boss): 98,4, com golpe de reforço mantido ativo."},"general":{"tier":"B","score":53.2}},
      "358": {"id":358,"name":"Chimecho","types":["psychic"],"stats":{"hp":65,"atk":50,"def":70,"spa":95,"spd":80,"spe":65},"pve":{"tier":"B","score":65.8,"role":"special","priority":["spa","spe"],"natures":["Mild","Modest","Quiet"],"moves":["Psychic","Confusion","Uproar","Yawn"],"fillers":["Yawn"],"note":"XP e ₽ por hora em hunts viáveis até o Nv. 300, em faixas de 25 níveis.","targets":[{"types":["ghost"]},{"types":["water","flying"]},{"types":["fighting"]}]},"pvp":{"tier":"D","score":30.3,"role":"special","priority":["spa","spe"],"natures":["Modest","Rash","Timid"],"moves":["Psychic","Confusion","Uproar","Yawn"],"note":"Duelo de referência: 27,9/100 (perfil especial). Gen 3: NU; set \"Defensive Support\" com 3/4 golpes por nível (faltam Reflect / Light Screen).","smogon":{"tier":"NU","covered":3,"slots":4}},"boss":{"tier":"D","score":22.3,"role":"special","priority":["spa"],"natures":["Mild","Modest","Rash"],"moves":["Psychic","Confusion","Uproar","Yawn"],"fillers":["Yawn"],"note":"Dano estimado por segundo contra um alvo só (boss): 54,9."},"general":{"tier":"C","score":39.5}},
      "359": {"id":359,"name":"Absol","types":["dark"],"stats":{"hp":65,"atk":130,"def":60,"spa":75,"spd":60,"spe":75},"pve":{"tier":"C","score":59.7,"role":"physical","priority":["atk"],"natures":["Adamant","Careful","Gentle"],"moves":["Bite","Slash","Scratch","Quick Attack"],"fillers":["Scratch","Quick Attack"],"alts":[{"name":"Swords Dance","reason":"reforço"},{"name":"Double Team","reason":"reforço"},{"name":"Rock Smash","reason":"cobertura","machine":"HM"},{"name":"Strength","reason":"dano","machine":"HM"}],"note":"XP e ₽ por hora em hunts viáveis até o Nv. 300, em faixas de 25 níveis.","targets":[{"types":["ground","psychic"]},{"types":["psychic"]},{"types":["normal"]}]},"pvp":{"tier":"B","score":57.2,"role":"physical","priority":["atk","hp","spd","def"],"natures":["Careful","Sassy","Impish"],"moves":["Bite","Swords Dance","Slash","Leer"],"note":"Duelo de referência: 62/100 (perfil físico). Gen 3: RU; set \"Swords Dance + Baton Pass\" com 2/4 golpes por nível (faltam Shadow Ball / Substitute, Baton Pass).","smogon":{"tier":"RU","covered":2,"slots":4}},"boss":{"tier":"S","score":84.2,"role":"physical","priority":["atk","spe"],"natures":["Adamant","Brave","Lonely"],"moves":["Bite","Quick Attack","Swords Dance","Double Team"],"fillers":["Double Team"],"alts":[{"name":"Strength","reason":"dano","machine":"HM"}],"note":"Dano estimado por segundo contra um alvo só (boss): 207,2, com golpe de reforço mantido ativo."},"general":{"tier":"A","score":67}},
      "362": {"id":362,"name":"Glalie","types":["ice"],"stats":{"hp":80,"atk":80,"def":80,"spa":80,"spd":80,"spe":80},"pve":{"tier":"A","score":76.2,"role":"special","priority":["spa","spe"],"natures":["Quiet","Mild","Modest"],"moves":["Powder Snow","Ice Beam","Icy Wind","Blizzard"],"fillers":["Ice Beam"],"alts":[{"name":"Crunch","reason":"cobertura"},{"name":"Headbutt","reason":"cobertura"},{"name":"Double Team","reason":"reforço"},{"name":"Protect","reason":"utilidade"}],"note":"XP e ₽ por hora em hunts viáveis até o Nv. 300, em faixas de 25 níveis.","targets":[{"types":["ground","dragon"]},{"types":["dragon","flying"]},{"types":["normal","flying"]}]},"pvp":{"tier":"C","score":46.9,"role":"mixed","priority":["spa","atk","hp"],"natures":["Naughty","Lonely","Lax"],"moves":["Crunch","Icy Wind","Protect","Ice Beam"],"note":"Duelo de referência: 52,8/100 (perfil misto). Gen 3: NUBL; set \"Spikes\" com 0/4 golpes por nível (faltam Spikes, Explosion, Earthquake, Hidden Power Grass).","smogon":{"tier":"NUBL","covered":0,"slots":4}},"boss":{"tier":"C","score":31.4,"role":"mixed","priority":["atk","spa"],"natures":["Lonely","Naughty","Mild"],"moves":["Crunch","Headbutt","Ice Beam","Blizzard"],"note":"Dano estimado por segundo contra um alvo só (boss): 77,3."},"general":{"tier":"B","score":51.5}},
      "365": {"id":365,"name":"Walrein","types":["ice","water"],"stats":{"hp":110,"atk":80,"def":90,"spa":95,"spd":90,"spe":65},"pve":{"tier":"A","score":81.5,"role":"special","priority":["spa"],"natures":["Mild","Modest","Rash"],"moves":["Surf","Water Gun","Powder Snow","Blizzard"],"note":"XP e ₽ por hora em hunts viáveis até o Nv. 300, em faixas de 25 níveis.","targets":[{"types":["ground","dragon"]},{"types":["ghost"]},{"types":["dragon"]}]},"pvp":{"tier":"A","score":66.1,"role":"special","priority":["spa","hp"],"natures":["Quiet","Modest","Relaxed"],"moves":["Surf","Aurora Beam","Rest","Mud-Slap"],"note":"Duelo de referência: 67,8/100 (perfil especial). Gen 3: UU; set \"Standard\" com 3/4 golpes por nível (faltam Ice Beam).","smogon":{"tier":"UU","covered":3,"slots":4}},"boss":{"tier":"B","score":37.6,"role":"special","priority":["spa"],"natures":["Mild","Modest","Rash"],"moves":["Surf","Aurora Beam","Water Gun","Blizzard"],"note":"Dano estimado por segundo contra um alvo só (boss): 92,5."},"general":{"tier":"A","score":61.7}},
      "367": {"id":367,"name":"Huntail","types":["water"],"stats":{"hp":55,"atk":104,"def":105,"spa":94,"spd":75,"spe":52},"pve":{"tier":"A","score":74.5,"role":"special","priority":["spa"],"natures":["Mild","Modest","Rash"],"moves":["Surf","Water Pulse","Water Gun","Iron Defense"],"fillers":["Iron Defense"],"alts":[{"name":"Dive","reason":"área","machine":"HM"},{"name":"Mud-Slap","reason":"cobertura","machine":"Mini"},{"name":"Clamp","reason":"dano"}],"note":"XP e ₽ por hora em hunts viáveis até o Nv. 300, em faixas de 25 níveis.","targets":[{"types":["fire","ground"]},{"types":["steel","rock"]},{"types":["bug","ghost"]}]},"pvp":{"tier":"C","score":52.5,"role":"physical","priority":["atk","hp"],"natures":["Impish","Careful","Adamant"],"moves":["Iron Defense","Water Pulse","Waterfall","Crunch"],"note":"Duelo de referência: 57,4/100 (perfil físico). Gen 3: NU; set \"Baton Pass\" com 2/4 golpes por nível (faltam Substitute, Barrier).","smogon":{"tier":"NU","covered":2,"slots":4}},"boss":{"tier":"B","score":43.8,"role":"mixed","priority":["spa","atk"],"natures":["Mild","Rash","Lonely"],"moves":["Surf","Waterfall","Water Pulse","Hydro Pump"],"note":"Dano estimado por segundo contra um alvo só (boss): 107,7."},"general":{"tier":"B","score":56.9}},
      "368": {"id":368,"name":"Gorebyss","types":["water"],"stats":{"hp":55,"atk":84,"def":105,"spa":114,"spd":75,"spe":52},"pve":{"tier":"A","score":74.9,"role":"special","priority":["spa"],"natures":["Mild","Modest","Rash"],"moves":["Surf","Water Pulse","Psychic","Water Gun"],"fillers":["Psychic"],"alts":[{"name":"Whirlpool","reason":"área"},{"name":"Agility","reason":"reforço"},{"name":"Amnesia","reason":"reforço"},{"name":"Confusion","reason":"cobertura"}],"note":"XP e ₽ por hora em hunts viáveis até o Nv. 300, em faixas de 25 níveis.","targets":[{"types":["fire","ground"]},{"types":["ghost"]},{"types":["bug","ghost"]}]},"pvp":{"tier":"A","score":64.4,"role":"special","priority":["spa","hp","spd","def"],"natures":["Calm","Bold","Modest"],"moves":["Surf","Water Pulse","Psychic","Amnesia"],"note":"Duelo de referência: 64,7/100 (perfil especial). Gen 3: UU; set \"Baton Pass\" com 4/4 golpes por nível.","smogon":{"tier":"UU","covered":4,"slots":4}},"boss":{"tier":"B","score":43.5,"role":"special","priority":["spa"],"natures":["Mild","Modest","Rash"],"moves":["Surf","Water Pulse","Water Gun","Hydro Pump"],"note":"Dano estimado por segundo contra um alvo só (boss): 106,9."},"general":{"tier":"A","score":60.9}},
      "369": {"id":369,"name":"Relicanth","types":["water","rock"],"stats":{"hp":100,"atk":90,"def":130,"spa":45,"spd":65,"spe":55},"pve":{"tier":"B","score":63.3,"role":"physical","priority":["atk"],"natures":["Adamant","Lonely","Naughty"],"moves":["Waterfall","Double-Edge","Rock Tomb","Dive"],"note":"XP e ₽ por hora em hunts viáveis até o Nv. 300, em faixas de 25 níveis.","targets":[{"types":["fire","ground"]},{"types":["bug","flying"]},{"types":["bug","water"]}]},"pvp":{"tier":"C","score":48.8,"role":"physical","priority":["atk","hp","def"],"natures":["Impish","Adamant","Careful"],"moves":["Double-Edge","Waterfall","Yawn","Take Down"],"note":"Duelo de referência: 54,3/100 (perfil físico). Gen 3: NU; set \"Physical Wall\" com 1/4 golpes por nível (faltam Rock Slide / Hidden Power Rock, Earthquake, Protect / Sleep Talk).","smogon":{"tier":"NU","covered":1,"slots":4}},"boss":{"tier":"C","score":35.9,"role":"physical","priority":["atk"],"natures":["Adamant","Lonely","Naughty"],"moves":["Double-Edge","Take Down","Waterfall","Rest"],"fillers":["Rest"],"alts":[{"name":"Rock Tomb","reason":"cobertura"},{"name":"Harden","reason":"reforço"},{"name":"Yawn","reason":"utilidade"},{"name":"Dive","reason":"dano","machine":"HM"}],"note":"Dano estimado por segundo contra um alvo só (boss): 88,2."},"general":{"tier":"C","score":49.3}},
      "370": {"id":370,"name":"Luvdisc","types":["water"],"stats":{"hp":43,"atk":30,"def":55,"spa":40,"spd":65,"spe":97},"pve":{"tier":"D","score":29.7,"role":"special","priority":["spa"],"natures":["Mild","Modest","Quiet"],"moves":["Surf","Water Gun","Draining Kiss","Agility"],"fillers":["Agility"],"alts":[{"name":"Sweet Kiss","reason":"utilidade"}],"note":"XP e ₽ por hora em hunts viáveis até o Nv. 300, em faixas de 25 níveis.","targets":[{"types":["bug","ghost"]},{"types":["bug","ground"]},{"types":["fire","rock"]}]},"pvp":{"tier":"D","score":21.1,"role":"special","priority":["spa","spe"],"natures":["Naive","Timid","Hasty"],"moves":["Surf","Water Gun","Agility","Sweet Kiss"],"note":"Duelo de referência: 23,1/100 (perfil especial). Gen 3: ZU; set \"Rain Dance \"Sweeper\"\" com 1/4 golpes por nível (faltam Rain Dance, Ice Beam / Blizzard, Hidden Power Grass).","smogon":{"tier":"ZU","covered":1,"slots":4}},"boss":{"tier":"D","score":18.3,"role":"special","priority":["spa","spe"],"natures":["Mild","Modest","Rash"],"moves":["Surf","Water Gun","Swift","Draining Kiss"],"note":"Dano estimado por segundo contra um alvo só (boss): 45."},"general":{"tier":"D","score":23}},
      "373": {"id":373,"name":"Salamence","types":["dragon","flying"],"stats":{"hp":95,"atk":135,"def":80,"spa":110,"spd":80,"spe":100},"pve":{"tier":"A","score":78.3,"role":"physical","priority":["atk","spe"],"natures":["Hasty","Jolly","Naive"],"moves":["Dragon Claw","Bite","Double-Edge","Fly"],"fillers":["Bite"],"alts":[{"name":"Crunch","reason":"cobertura"},{"name":"Protect","reason":"utilidade"},{"name":"Rock Smash","reason":"cobertura","machine":"HM"},{"name":"Headbutt","reason":"dano"}],"note":"XP e ₽ por hora em hunts viáveis até o Nv. 300, em faixas de 25 níveis.","targets":[{"types":["grass"]},{"types":["bug","flying"]},{"types":["bug","ghost"]}]},"pvp":{"tier":"S","score":77.4,"role":"physical","priority":["atk","hp","def","spd"],"natures":["Impish","Relaxed","Careful"],"moves":["Dragon Claw","Crunch","Protect","Fly"],"note":"Duelo de referência: 84,2/100 (perfil físico). Gen 3: OU; set \"Wish Support\" com 1/4 golpes por nível (faltam Flamethrower, Toxic, Wish).","smogon":{"tier":"OU","covered":1,"slots":4}},"boss":{"tier":"S","score":66.1,"role":"physical","priority":["atk","spe"],"natures":["Adamant","Lonely","Naughty"],"moves":["Dragon Claw","Double-Edge","Crunch","Fly"],"note":"Dano estimado por segundo contra um alvo só (boss): 162,5."},"general":{"tier":"S","score":73.9}},
      "376": {"id":376,"name":"Metagross","types":["steel","psychic"],"stats":{"hp":80,"atk":135,"def":130,"spa":95,"spd":90,"spe":70},"pve":{"tier":"B","score":62.7,"role":"physical","priority":["atk"],"natures":["Adamant","Lonely","Naughty"],"moves":["Metal Claw","Meteor Mash","Take Down","Pursuit"],"fillers":["Meteor Mash","Take Down","Pursuit"],"alts":[{"name":"Iron Defense","reason":"reforço"},{"name":"Agility","reason":"reforço"}],"note":"XP e ₽ por hora em hunts viáveis até o Nv. 300, em faixas de 25 níveis.","targets":[{"types":["ice"]},{"types":["psychic","fairy"]},{"types":["normal","flying"]}]},"pvp":{"tier":"S","score":78,"role":"physical","priority":["atk","hp","spd","def"],"natures":["Jolly","Careful","Impish"],"moves":["Meteor Mash","Metal Claw","Pursuit","Agility"],"fillers":["Pursuit"],"alts":[{"name":"Iron Defense","reason":"reforço"},{"name":"Strength","reason":"cobertura","machine":"HM"},{"name":"Cut","reason":"cobertura","machine":"HM"}],"note":"Duelo de referência: 81,7/100 (perfil físico). Gen 3: OU; set \"Tank\" com 2/4 golpes por nível (faltam Earthquake, Explosion).","smogon":{"tier":"OU","covered":2,"slots":4}},"boss":{"tier":"S","score":73.5,"role":"physical","priority":["atk","spe"],"natures":["Brave","Hasty","Jolly"],"moves":["Metal Claw","Meteor Mash","Agility","Iron Defense"],"fillers":["Agility","Iron Defense"],"note":"Dano estimado por segundo contra um alvo só (boss): 180,8, com golpe de reforço mantido ativo."},"general":{"tier":"S","score":71.4}},
      "377": {"id":377,"name":"Regirock","types":["rock"],"stats":{"hp":80,"atk":100,"def":200,"spa":50,"spd":100,"spe":50},"pve":{"tier":"C","score":49.7,"role":"physical","priority":["atk"],"natures":["Adamant","Lonely","Naughty"],"moves":["Rock Throw","Superpower","Curse","Iron Defense"],"fillers":["Curse","Iron Defense"],"alts":[{"name":"Strength","reason":"cobertura","machine":"HM"},{"name":"Rock Smash","reason":"dano","machine":"HM"}],"note":"XP e ₽ por hora em hunts viáveis até o Nv. 300, em faixas de 25 níveis.","targets":[{"types":["ice"]},{"types":["water","flying"]},{"types":["normal","flying"]}]},"pvp":{"tier":"B","score":55.8,"role":"physical","priority":["atk"],"natures":["Adamant","Lonely","Naughty"],"moves":["Strength","Rock Throw","Curse","Iron Defense"],"fillers":["Iron Defense"],"alts":[{"name":"Rock Smash","reason":"cobertura","machine":"HM"}],"note":"Duelo de referência: 56,7/100 (perfil físico). Gen 3: UUBL; set \"Curse\" com 2/4 golpes por nível (faltam Rock Slide / Hidden Power Rock, Earthquake).","smogon":{"tier":"UUBL","covered":2,"slots":4}},"boss":{"tier":"C","score":28,"role":"physical","priority":["atk","spe"],"natures":["Adamant","Lonely","Naughty"],"moves":["Strength","Rock Throw","Curse","Iron Defense"],"fillers":["Iron Defense"],"alts":[{"name":"Rock Smash","reason":"cobertura","machine":"HM"}],"note":"Dano estimado por segundo contra um alvo só (boss): 68,8, com golpe de reforço mantido ativo."},"general":{"tier":"C","score":44.5}},
      "378": {"id":378,"name":"Regice","types":["ice"],"stats":{"hp":80,"atk":50,"def":100,"spa":100,"spd":200,"spe":50},"pve":{"tier":"C","score":51.5,"role":"special","priority":["spa"],"natures":["Mild","Modest","Rash"],"moves":["Icy Wind","Zap Cannon","AncientPower","Mud-Slap"],"fillers":["Mud-Slap"],"alts":[{"name":"Curse","reason":"reforço"},{"name":"Amnesia","reason":"reforço"}],"note":"XP e ₽ por hora em hunts viáveis até o Nv. 300, em faixas de 25 níveis.","targets":[{"types":["dragon","flying"]},{"types":["normal","flying"]},{"types":["bug","ghost"]}]},"pvp":{"tier":"B","score":58.4,"role":"special","priority":["spa","hp","def","spd"],"natures":["Bold","Modest","Calm"],"moves":["Icy Wind","Amnesia","Zap Cannon","Mud-Slap"],"note":"Duelo de referência: 66,1/100 (perfil especial). Gen 3: (OU); set \"Offensive\" com 1/4 golpes por nível (faltam Ice Beam, Thunderbolt / Thunder, Thunder Wave / Hidden Power Fire).","smogon":{"tier":"(OU)","covered":1,"slots":4}},"boss":{"tier":"D","score":21.3,"role":"special","priority":["spa"],"natures":["Mild","Modest","Quiet"],"moves":["Icy Wind","Hyper Beam","AncientPower","Zap Cannon"],"note":"Dano estimado por segundo contra um alvo só (boss): 52,4."},"general":{"tier":"C","score":43.7}},
      "379": {"id":379,"name":"Registeel","types":["steel"],"stats":{"hp":80,"atk":75,"def":150,"spa":75,"spd":150,"spe":50},"pve":{"tier":"C","score":53.7,"role":"physical","priority":["atk","spe"],"natures":["Hasty","Naive","Adamant"],"moves":["Metal Claw","Superpower","AncientPower","Hyper Beam"],"fillers":["AncientPower","Hyper Beam"],"alts":[{"name":"Curse","reason":"reforço"},{"name":"Amnesia","reason":"reforço"},{"name":"Zap Cannon","reason":"cobertura"},{"name":"Strength","reason":"cobertura","machine":"HM"}],"note":"XP e ₽ por hora em hunts viáveis até o Nv. 300, em faixas de 25 níveis.","targets":[{"types":["rock","grass"]},{"types":["bug","ghost"]},{"types":["psychic","fairy"]}]},"pvp":{"tier":"A","score":70.4,"role":"physical","priority":["atk","hp"],"natures":["Adamant","Naughty","Lonely"],"moves":["Metal Claw","Amnesia","Iron Defense","Curse"],"note":"Duelo de referência: 73,4/100 (perfil físico). Gen 3: OU; set \"Defensive Setup\" com 2/4 golpes por nível (faltam Seismic Toss, Protect / Rest).","smogon":{"tier":"OU","covered":2,"slots":4}},"boss":{"tier":"C","score":29.6,"role":"physical","priority":["atk","spe"],"natures":["Adamant","Lonely","Naughty"],"moves":["Metal Claw","Mud-Slap","AncientPower","Zap Cannon"],"fillers":["Mud-Slap","AncientPower","Zap Cannon"],"alts":[{"name":"Amnesia","reason":"reforço"},{"name":"Iron Defense","reason":"reforço"},{"name":"Rock Smash","reason":"cobertura","machine":"HM"}],"note":"Dano estimado por segundo contra um alvo só (boss): 72,9."},"general":{"tier":"C","score":51.2}},
      "380": {"id":380,"name":"Latias","types":["dragon","psychic"],"stats":{"hp":80,"atk":80,"def":90,"spa":110,"spd":130,"spe":110},"pve":{"tier":"B","score":70.2,"role":"special","priority":["spa"],"natures":["Mild","Modest","Quiet"],"moves":["Psychic","DragonBreath","Swift","Mist Ball"],"fillers":["Swift","Mist Ball"],"alts":[{"name":"Surf","reason":"área","machine":"HM"},{"name":"Wish","reason":"cura"},{"name":"Recover","reason":"cura"}],"note":"XP e ₽ por hora em hunts viáveis até o Nv. 300, em faixas de 25 níveis.","targets":[{"types":["ghost"]},{"types":["normal","flying"]},{"types":["grass"]}]},"pvp":{"tier":"S","score":83.6,"role":"special","priority":["spa","spd","spe"],"natures":["Naive","Rash","Calm"],"moves":["DragonBreath","Psychic","Recover","Wish"],"note":"Duelo de referência: 87/100 (perfil especial). Gen 3: Uber; set \"BoltBeam\" com 2/4 golpes por nível (faltam Thunder, Ice Beam).","smogon":{"tier":"Uber","covered":2,"slots":4}},"boss":{"tier":"A","score":44.5,"role":"special","priority":["spa"],"natures":["Mild","Modest","Rash"],"moves":["DragonBreath","Surf","Psychic","Swift"],"note":"Dano estimado por segundo contra um alvo só (boss): 109,4."},"general":{"tier":"A","score":66.1}},
      "381": {"id":381,"name":"Latios","types":["dragon","psychic"],"stats":{"hp":80,"atk":90,"def":80,"spa":130,"spd":110,"spe":110},"pve":{"tier":"A","score":78,"role":"special","priority":["spa","spe"],"natures":["Mild","Modest","Rash"],"moves":["Surf","Psychic","DragonBreath","Swift"],"fillers":["Swift"],"alts":[{"name":"Recover","reason":"cura"},{"name":"Dragon Dance","reason":"reforço"},{"name":"Mud-Slap","reason":"cobertura","machine":"Mini"},{"name":"Protect","reason":"utilidade"}],"note":"XP e ₽ por hora em hunts viáveis até o Nv. 300, em faixas de 25 níveis.","targets":[{"types":["ground","dragon"]},{"types":["normal","flying"]},{"types":["ground"]}]},"pvp":{"tier":"S","score":81.4,"role":"special","priority":["spa","spd","def"],"natures":["Modest","Mild","Rash"],"moves":["Recover","Surf","Dragon Dance","Luster Purge"],"note":"Duelo de referência: 84,3/100 (perfil especial). Gen 3: Uber; set \"Offensive Utility\" com 2/4 golpes por nível (faltam Thunder / Thunderbolt, Ice Beam / Dragon Claw).","smogon":{"tier":"Uber","covered":2,"slots":4}},"boss":{"tier":"A","score":51.3,"role":"special","priority":["spa"],"natures":["Mild","Modest","Rash"],"moves":["DragonBreath","Surf","Psychic","Swift"],"note":"Dano estimado por segundo contra um alvo só (boss): 126,3."},"general":{"tier":"S","score":70.2}},
      "382": {"id":382,"name":"Kyogre","types":["water"],"stats":{"hp":100,"atk":100,"def":90,"spa":150,"spd":140,"spe":90},"pve":{"tier":"A","score":80,"role":"special","priority":["spa"],"natures":["Mild","Modest","Quiet"],"moves":["Surf","Water Pulse","Ice Beam","AncientPower"],"fillers":["Ice Beam"],"alts":[{"name":"Rest","reason":"cura"},{"name":"Calm Mind","reason":"reforço"},{"name":"Swift","reason":"cobertura","machine":"Mini"},{"name":"Mud-Slap","reason":"cobertura","machine":"Mini"}],"note":"XP e ₽ por hora em hunts viáveis até o Nv. 300, em faixas de 25 níveis.","targets":[{"types":["rock","bug"]},{"types":["steel","rock"]},{"types":["ice"]}]},"pvp":{"tier":"S","score":89.2,"role":"special","priority":["spa","hp","def","spd"],"natures":["Bold","Relaxed","Calm"],"moves":["Surf","Calm Mind","Ice Beam","Water Pulse"],"fillers":["Water Pulse"],"alts":[{"name":"Rest","reason":"cura"},{"name":"AncientPower","reason":"cobertura"},{"name":"Swift","reason":"cobertura","machine":"Mini"}],"note":"Duelo de referência: 90,2/100 (perfil especial). Gen 3: Uber; set \"Substitute + Calm Mind\" com 3/4 golpes por nível (faltam Substitute).","smogon":{"tier":"Uber","covered":3,"slots":4}},"boss":{"tier":"S","score":73.2,"role":"special","priority":["spa"],"natures":["Mild","Modest","Quiet"],"moves":["Surf","Water Pulse","Ice Beam","Calm Mind"],"note":"Dano estimado por segundo contra um alvo só (boss): 180, com golpe de reforço mantido ativo."},"general":{"tier":"S","score":80.8}},
      "383": {"id":383,"name":"Groudon","types":["ground"],"stats":{"hp":100,"atk":150,"def":140,"spa":100,"spd":90,"spe":90},"pve":{"tier":"S","score":91.7,"role":"physical","priority":["atk","spe"],"natures":["Adamant","Lonely","Naughty"],"moves":["Earthquake","Slash","Rest","Bulk Up"],"fillers":["Slash","Rest","Bulk Up"],"alts":[{"name":"Strength","reason":"cobertura","machine":"HM"},{"name":"Cut","reason":"cobertura","machine":"HM"}],"note":"XP e ₽ por hora em hunts viáveis até o Nv. 300, em faixas de 25 níveis.","targets":[{"types":["steel","fairy"]},{"types":["steel","rock"]},{"types":["electric"]}]},"pvp":{"tier":"S","score":78.8,"role":"physical","priority":["atk"],"natures":["Adamant","Brave","Lonely"],"moves":["Slash","Bulk Up","Strength","Earthquake"],"note":"Duelo de referência: 81/100 (perfil físico). Gen 3: Uber; set \"RestTalk\" com 2/4 golpes por nível (faltam Sleep Talk, Hidden Power Ghost / Toxic / Roar).","smogon":{"tier":"Uber","covered":2,"slots":4}},"boss":{"tier":"S","score":69.5,"role":"physical","priority":["atk"],"natures":["Adamant","Lonely","Naughty"],"moves":["Slash","Bulk Up","Strength","Earthquake"],"note":"Dano estimado por segundo contra um alvo só (boss): 171, com golpe de reforço mantido ativo."},"general":{"tier":"S","score":80}},
      "384": {"id":384,"name":"Rayquaza","types":["dragon","flying"],"stats":{"hp":105,"atk":150,"def":90,"spa":150,"spd":90,"spe":95},"pve":{"tier":"A","score":78.2,"role":"mixed","priority":["spa","atk","spe"],"natures":["Mild","Rash","Hasty"],"moves":["Surf","Dragon Claw","Dive","Fly"],"note":"XP e ₽ por hora em hunts viáveis até o Nv. 300, em faixas de 25 níveis.","targets":[{"types":["fire","ground"]},{"types":["normal","flying"]},{"types":["bug","ghost"]}]},"pvp":{"tier":"S","score":94,"role":"physical","priority":["atk"],"natures":["Adamant","Brave","Careful"],"moves":["Outrage","Hyper Beam","Dragon Claw","Fly"],"fillers":["Hyper Beam","Dragon Claw"],"alts":[{"name":"Rest","reason":"cura"},{"name":"Crunch","reason":"cobertura"},{"name":"ExtremeSpeed","reason":"cobertura"},{"name":"Twister","reason":"dano"}],"note":"Duelo de referência: 100/100 (perfil físico). Gen 3: Uber; set \"Dragon Dance\" com 2/4 golpes por nível (faltam Hidden Power Ghost / Hidden Power Bug, Earthquake).","smogon":{"tier":"Uber","covered":2,"slots":4}},"boss":{"tier":"S","score":111.1,"role":"physical","priority":["atk"],"natures":["Adamant","Lonely","Naughty"],"moves":["Outrage","Dragon Claw","Dragon Dance","Crunch"],"note":"Dano estimado por segundo contra um alvo só (boss): 273,3, com golpe de reforço mantido ativo."},"general":{"tier":"S","score":94.4}},
      "385": {"id":385,"name":"Jirachi","types":["steel","psychic"],"stats":{"hp":100,"atk":100,"def":100,"spa":100,"spd":100,"spe":100},"pve":{"tier":"B","score":71.9,"role":"special","priority":["spa"],"natures":["Mild","Modest","Rash"],"moves":["Psychic","Double-Edge","Confusion","Swift"],"note":"XP e ₽ por hora em hunts viáveis até o Nv. 300, em faixas de 25 níveis.","targets":[{"types":["ghost"]},{"types":["grass"]},{"types":["normal"]}]},"pvp":{"tier":"S","score":80.6,"role":"special","priority":["spa","hp","spd","def"],"natures":["Calm","Bold","Modest"],"moves":["Psychic","Cosmic Power","Rest","Mud-Slap"],"note":"Duelo de referência: 84,8/100 (perfil especial). Gen 3: OU; set \"Wish + Calm Mind\" com 2/4 golpes por nível (faltam Calm Mind, Thunder / Thunderbolt / Fire Punch).","smogon":{"tier":"OU","covered":2,"slots":4}},"boss":{"tier":"B","score":41.5,"role":"mixed","priority":["spa","atk"],"natures":["Mild","Rash","Lonely"],"moves":["Double-Edge","Psychic","Swift","Confusion"],"note":"Dano estimado por segundo contra um alvo só (boss): 102,1."},"general":{"tier":"A","score":64.7}},
      "386": {"id":386,"name":"Deoxys","types":["psychic"],"stats":{"hp":50,"atk":150,"def":50,"spa":150,"spd":50,"spe":150},"pve":{"tier":"S","score":86.6,"role":"special","priority":["spa"],"natures":["Mild","Modest","Rash"],"moves":["Psychic","Psycho Boost","Swift","ExtremeSpeed"],"fillers":["ExtremeSpeed"],"alts":[{"name":"Recover","reason":"cura"},{"name":"Double Team","reason":"reforço"},{"name":"Agility","reason":"reforço"},{"name":"Pursuit","reason":"cobertura"}],"note":"XP e ₽ por hora em hunts viáveis até o Nv. 300, em faixas de 25 níveis.","targets":[{"types":["ground","dragon"]},{"types":["ice"]},{"types":["grass","fighting"]}]},"pvp":{"tier":"B","score":56.7,"role":"mixed","priority":["spa","atk","hp","spd"],"natures":["Sassy","Relaxed","Brave"],"moves":["Cut","Psychic","Psycho Boost","ExtremeSpeed"],"note":"Duelo de referência: 57,3/100 (perfil misto). Gen 3: Uber; set \"Choice Band\" com 1/4 golpes por nível (faltam Superpower, Shadow Ball, Fire Punch / Thunder / Ice Beam).","smogon":{"tier":"Uber","covered":1,"slots":4}},"boss":{"tier":"A","score":55,"role":"mixed","priority":["spa","atk"],"natures":["Lonely","Naughty","Hasty"],"moves":["Strength","Psychic","Swift","ExtremeSpeed"],"note":"Dano estimado por segundo contra um alvo só (boss): 135,3."},"general":{"tier":"A","score":66.1}},
      "3-mega": {"id":"3-mega","name":"Mega Venusaur","types":["grass","poison"],"stats":{"hp":80,"atk":100,"def":123,"spa":122,"spd":120,"spe":80},"pve":{"tier":"A","score":73.2,"role":"special","priority":["spa"],"natures":["Mild","Modest","Quiet"],"moves":["SolarBeam","Energy Ball","Leaf Storm","Sludge Bomb"],"note":"XP e ₽ por hora em hunts viáveis até o Nv. 300, em faixas de 25 níveis.","targets":[{"types":["water"]},{"types":["ground","dragon"]},{"types":["water","dark"]}]},"pvp":{"tier":"S","score":84.1,"role":"special","priority":["spa","def"],"natures":["Mild","Quiet","Bold"],"moves":["Energy Ball","Sludge Bomb","Synthesis","Leech Seed"],"note":"Duelo de referência: 86,4/100 (perfil especial). Gen 3: UUBL; set \"Disabler\" com 4/4 golpes por nível.","smogon":{"tier":"UUBL","covered":4,"slots":4}},"boss":{"tier":"S","score":67.2,"role":"special","priority":["spa"],"natures":["Mild","Modest","Quiet"],"moves":["Energy Ball","SolarBeam","Sludge Bomb","Growth"],"note":"Dano estimado por segundo contra um alvo só (boss): 165,3, com golpe de reforço mantido ativo."},"baseId":3,"isMega":true,"general":{"tier":"S","score":74.8}},
      "6-mega-x": {"id":"6-mega-x","name":"Mega Charizard X","types":["fire","dragon"],"stats":{"hp":78,"atk":130,"def":111,"spa":130,"spd":85,"spe":100},"pve":{"tier":"A","score":77,"role":"special","priority":["spa","spe"],"natures":["Modest","Mild","Rash"],"moves":["Flamethrower","Ember","Wing Attack","Slash"],"fillers":["Slash"],"alts":[{"name":"Fire Spin","reason":"área"},{"name":"Fly","reason":"área","machine":"HM"},{"name":"Swift","reason":"cobertura","machine":"Mini"},{"name":"Scratch","reason":"cobertura"}],"note":"XP e ₽ por hora em hunts viáveis até o Nv. 300, em faixas de 25 níveis.","targets":[{"types":["ice"]},{"types":["steel","fairy"]},{"types":["grass","dark"]}]},"pvp":{"tier":"A","score":68.6,"role":"mixed","priority":["spa","atk","hp","spd"],"natures":["Hasty","Naive","Sassy"],"moves":["Flamethrower","Slash","Scary Face","Growl"],"fillers":["Growl"],"alts":[{"name":"Fly","reason":"cobertura","machine":"HM"},{"name":"Strength","reason":"dano","machine":"HM"}],"note":"Duelo de referência: 77,6/100 (perfil misto). Gen 3: OU; set \"Mixed Attacker\" com 0/4 golpes por nível (faltam Fire Blast, Hidden Power Grass, Substitute / Dragon Claw, Focus Punch / Beat Up).","smogon":{"tier":"OU","covered":0,"slots":4}},"boss":{"tier":"A","score":50.4,"role":"mixed","priority":["spa","atk","spe"],"natures":["Lonely","Naughty","Mild"],"moves":["Ember","Flamethrower","Slash","Wing Attack"],"fillers":["Wing Attack"],"alts":[{"name":"Fly","reason":"cobertura","machine":"HM"},{"name":"Mud-Slap","reason":"cobertura","machine":"Mini"},{"name":"Smokescreen","reason":"utilidade"},{"name":"Swift","reason":"dano","machine":"Mini"}],"note":"Dano estimado por segundo contra um alvo só (boss): 124,1."},"baseId":6,"isMega":true,"general":{"tier":"A","score":65.3}},
      "6-mega-y": {"id":"6-mega-y","name":"Mega Charizard Y","types":["fire","flying"],"stats":{"hp":78,"atk":104,"def":78,"spa":159,"spd":115,"spe":100},"pve":{"tier":"A","score":78.2,"role":"special","priority":["spa","spe"],"natures":["Mild","Modest","Rash"],"moves":["Flamethrower","Ember","Smokescreen","Growl"],"fillers":["Smokescreen","Growl"],"alts":[{"name":"Fire Spin","reason":"área"},{"name":"Swift","reason":"cobertura","machine":"Mini"},{"name":"Mud-Slap","reason":"cobertura","machine":"Mini"}],"note":"XP e ₽ por hora em hunts viáveis até o Nv. 300, em faixas de 25 níveis.","targets":[{"types":["ice"]},{"types":["steel","fairy"]},{"types":["grass","dark"]}]},"pvp":{"tier":"A","score":69.6,"role":"special","priority":["spa","hp","spd","def"],"natures":["Calm","Sassy","Bold"],"moves":["Flamethrower","Swift","Mud-Slap","Scary Face"],"note":"Duelo de referência: 78,8/100 (perfil especial). Gen 3: OU; set \"Mixed Attacker\" com 0/4 golpes por nível (faltam Fire Blast, Hidden Power Grass, Substitute / Dragon Claw, Focus Punch / Beat Up).","smogon":{"tier":"OU","covered":0,"slots":4}},"boss":{"tier":"A","score":56.8,"role":"special","priority":["spa","spe"],"natures":["Mild","Modest","Rash"],"moves":["Ember","Flamethrower","Swift","Fire Spin"],"fillers":["Fire Spin"],"alts":[{"name":"Mud-Slap","reason":"cobertura","machine":"Mini"},{"name":"Smokescreen","reason":"utilidade"}],"note":"Dano estimado por segundo contra um alvo só (boss): 139,7."},"baseId":6,"isMega":true,"general":{"tier":"S","score":68.2}},
      "9-mega": {"id":"9-mega","name":"Mega Blastoise","types":["water"],"stats":{"hp":79,"atk":103,"def":120,"spa":135,"spd":115,"spe":78},"pve":{"tier":"A","score":74.8,"role":"special","priority":["spa","spe"],"natures":["Quiet","Mild","Modest"],"moves":["Surf","Water Gun","Bubble","Hydro Pump"],"note":"XP e ₽ por hora em hunts viáveis até o Nv. 300, em faixas de 25 níveis.","targets":[{"types":["steel","rock"]},{"types":["fire","ground"]},{"types":["bug","ghost"]}]},"pvp":{"tier":"S","score":80.5,"role":"special","priority":["spa","hp","spd","def"],"natures":["Calm","Sassy","Bold"],"moves":["Surf","Rain Dance","Protect","Hydro Pump"],"note":"Duelo de referência: 88,6/100 (perfil especial). Gen 3: UU; set \"Standard\" com 2/4 golpes por nível (faltam Ice Beam, Rest).","smogon":{"tier":"UU","covered":2,"slots":4}},"boss":{"tier":"A","score":50,"role":"special","priority":["spa"],"natures":["Mild","Modest","Rash"],"moves":["Surf","Water Gun","Rain Dance","Hydro Pump"],"note":"Dano estimado por segundo contra um alvo só (boss): 123,1, com golpe de reforço mantido ativo."},"baseId":9,"isMega":true,"general":{"tier":"S","score":68.4}},
      "15-mega": {"id":"15-mega","name":"Mega Beedrill","types":["bug","poison"],"stats":{"hp":65,"atk":150,"def":40,"spa":15,"spd":80,"spe":145},"pve":{"tier":"B","score":68.9,"role":"physical","priority":["atk"],"natures":["Adamant","Lonely","Naughty"],"moves":["Pin Missile","Twineedle","Agility","Harden"],"fillers":["Agility","Harden"],"alts":[{"name":"Cut","reason":"cobertura","machine":"HM"},{"name":"Pursuit","reason":"cobertura"}],"note":"XP e ₽ por hora em hunts viáveis até o Nv. 300, em faixas de 25 níveis.","targets":[{"types":["rock","grass"]},{"types":["ground","psychic"]},{"types":["grass","dark"]}]},"pvp":{"tier":"C","score":52.1,"role":"physical","priority":["atk","hp","spd","def"],"natures":["Careful","Impish","Relaxed"],"moves":["Twineedle","Fury Attack","Pursuit","Agility"],"note":"Duelo de referência: 60,6/100 (perfil físico). Gen 3: ZU; set \"Choice Band\" com 1/4 golpes por nível (faltam Sludge Bomb, Hidden Power Bug / Hidden Power Rock, Brick Break).","smogon":{"tier":"ZU","covered":1,"slots":4}},"boss":{"tier":"A","score":50.7,"role":"physical","priority":["atk"],"natures":["Adamant","Lonely","Naughty"],"moves":["Twineedle","Cut","Agility","Pin Missile"],"note":"Dano estimado por segundo contra um alvo só (boss): 124,8, com golpe de reforço mantido ativo."},"baseId":15,"isMega":true,"general":{"tier":"B","score":57.2}},
      "18-mega": {"id":"18-mega","name":"Mega Pidgeot","types":["normal","flying"],"stats":{"hp":83,"atk":80,"def":80,"spa":135,"spd":80,"spe":121},"pve":{"tier":"C","score":52,"role":"special","priority":["spa","spe"],"natures":["Hasty","Naive","Timid"],"moves":["Gust","Swift","Agility","Sand-Attack"],"fillers":["Agility","Sand-Attack"],"alts":[{"name":"Mud-Slap","reason":"cobertura","machine":"Mini"}],"note":"XP e ₽ por hora em hunts viáveis até o Nv. 300, em faixas de 25 níveis.","targets":[{"types":["grass","fighting"]},{"types":["bug","ghost"]},{"types":["grass","dark"]}]},"pvp":{"tier":"A","score":65.2,"role":"special","priority":["spa","hp","spd","def"],"natures":["Calm","Bold","Modest"],"moves":["Gust","Swift","Mud-Slap","Agility"],"note":"Duelo de referência: 74,7/100 (perfil especial). Gen 3: NU; set \"All-out Attacker\" com 1/4 golpes por nível (faltam Double-Edge, Aerial Ace / Hidden Power Flying, Hidden Power Ground / Return / Toxic / Facade).","smogon":{"tier":"NU","covered":1,"slots":4}},"boss":{"tier":"B","score":37.8,"role":"special","priority":["spa"],"natures":["Mild","Modest","Rash"],"moves":["Gust","Swift","Mud-Slap","Agility"],"note":"Dano estimado por segundo contra um alvo só (boss): 93, com golpe de reforço mantido ativo."},"baseId":18,"isMega":true,"general":{"tier":"B","score":51.7}},
      "65-mega": {"id":"65-mega","name":"Mega Alakazam","types":["psychic"],"stats":{"hp":55,"atk":50,"def":65,"spa":175,"spd":105,"spe":150},"pve":{"tier":"S","score":86,"role":"special","priority":["spa"],"natures":["Mild","Modest","Quiet"],"moves":["Psychic","Psybeam","Confusion","Recover"],"fillers":["Psybeam","Confusion","Recover"],"alts":[{"name":"Calm Mind","reason":"reforço"},{"name":"Reflect","reason":"utilidade"},{"name":"Kinesis","reason":"utilidade"}],"note":"XP e ₽ por hora em hunts viáveis até o Nv. 300, em faixas de 25 níveis.","targets":[{"types":["ground","dragon"]},{"types":["poison"]},{"types":["water","flying"]}]},"pvp":{"tier":"S","score":79.2,"role":"special","priority":["spa","hp","def"],"natures":["Modest","Rash","Mild"],"moves":["Psybeam","Psychic","Confusion","Calm Mind"],"note":"Duelo de referência: 82/100 (perfil especial). Gen 3: UUBL; set \"Calm Mind Sweeper\" com 3/4 golpes por nível (faltam Fire Punch).","smogon":{"tier":"UUBL","covered":3,"slots":4}},"boss":{"tier":"S","score":81.6,"role":"special","priority":["spa"],"natures":["Mild","Modest","Rash"],"moves":["Psybeam","Psychic","Confusion","Calm Mind"],"note":"Dano estimado por segundo contra um alvo só (boss): 200,8, com golpe de reforço mantido ativo."},"baseId":65,"isMega":true,"general":{"tier":"S","score":82.3}},
      "80-mega": {"id":"80-mega","name":"Mega Slowbro","types":["water","psychic"],"stats":{"hp":95,"atk":75,"def":180,"spa":130,"spd":80,"spe":30},"pve":{"tier":"A","score":73.4,"role":"special","priority":["spa","spe"],"natures":["Mild","Modest","Rash"],"moves":["Surf","Psychic","Curse","Withdraw"],"fillers":["Curse","Withdraw"],"alts":[{"name":"Amnesia","reason":"reforço"},{"name":"Yawn","reason":"utilidade"}],"note":"XP e ₽ por hora em hunts viáveis até o Nv. 300, em faixas de 25 níveis.","targets":[{"types":["ground","dragon"]},{"types":["dragon"]},{"types":["ground"]}]},"pvp":{"tier":"S","score":74.2,"role":"special","priority":["spa","hp","spd","spe"],"natures":["Calm","Sassy","Timid"],"moves":["Surf","Amnesia","Psychic","Growl"],"note":"Duelo de referência: 80,2/100 (perfil especial). Gen 3: UUBL; set \"Defensive\" com 2/4 golpes por nível (faltam Rest, Calm Mind / Thunder Wave).","smogon":{"tier":"UUBL","covered":2,"slots":4}},"boss":{"tier":"B","score":41,"role":"special","priority":["spa","spe"],"natures":["Mild","Modest","Rash"],"moves":["Surf","Water Gun","Psychic","Confusion"],"note":"Dano estimado por segundo contra um alvo só (boss): 100,8."},"baseId":80,"isMega":true,"general":{"tier":"A","score":62.9}},
      "94-mega": {"id":"94-mega","name":"Mega Gengar","types":["ghost","poison"],"stats":{"hp":60,"atk":65,"def":80,"spa":170,"spd":95,"spe":130},"pve":{"tier":"B","score":70.6,"role":"special","priority":["spa"],"natures":["Mild","Modest","Rash"],"moves":["Shadow Ball","Sludge Bomb","Dark Pulse","Curse"],"fillers":["Dark Pulse","Curse"],"alts":[{"name":"Hypnosis","reason":"utilidade"},{"name":"Confuse Ray","reason":"utilidade"}],"note":"XP e ₽ por hora em hunts viáveis até o Nv. 300, em faixas de 25 níveis.","targets":[{"types":["grass"]},{"types":["ice"]},{"types":["water","flying"]}]},"pvp":{"tier":"S","score":83.7,"role":"special","priority":["spa","spe","hp","def"],"natures":["Timid","Hasty","Naive"],"moves":["Shadow Ball","Confuse Ray","Sludge Bomb","Hypnosis"],"note":"Duelo de referência: 85,5/100 (perfil especial). Gen 3: OU; set \"Utility\" com 3/4 golpes por nível (faltam Ice Punch / Taunt / Explosion / Focus Punch).","smogon":{"tier":"OU","covered":3,"slots":4}},"boss":{"tier":"A","score":59.8,"role":"special","priority":["spa"],"natures":["Mild","Modest","Rash"],"moves":["Shadow Ball","Sludge Bomb","Dark Pulse","Curse"],"fillers":["Curse"],"alts":[{"name":"Hypnosis","reason":"utilidade"},{"name":"Confuse Ray","reason":"utilidade"}],"note":"Dano estimado por segundo contra um alvo só (boss): 147,1."},"baseId":94,"isMega":true,"general":{"tier":"S","score":71.4}},
      "115-mega": {"id":"115-mega","name":"Mega Kangaskhan","types":["normal"],"stats":{"hp":105,"atk":125,"def":100,"spa":60,"spd":100,"spe":100},"pve":{"tier":"B","score":70,"role":"physical","priority":["atk"],"natures":["Adamant","Lonely","Naughty"],"moves":["Bite","Mega Punch","Dizzy Punch","Strength"],"fillers":["Bite"],"alts":[{"name":"Rock Smash","reason":"cobertura","machine":"HM"},{"name":"Comet Punch","reason":"dano"},{"name":"Rage","reason":"dano"}],"note":"XP e ₽ por hora em hunts viáveis até o Nv. 300, em faixas de 25 níveis.","targets":[{"types":["grass"]},{"types":["ice"]},{"types":["psychic"]}]},"pvp":{"tier":"A","score":71.4,"role":"physical","priority":["atk","hp","def","spd"],"natures":["Adamant","Brave","Naughty"],"moves":["Leer","Rage","Strength","Dizzy Punch"],"note":"Duelo de referência: 76,8/100 (perfil físico). Gen 3: UU; set \"Reversal\" com 2/4 golpes por nível (faltam Return, Shadow Ball).","smogon":{"tier":"UU","covered":2,"slots":4}},"boss":{"tier":"A","score":59.9,"role":"physical","priority":["atk","spe"],"natures":["Adamant","Lonely","Naughty"],"moves":["Mega Punch","Strength","Dizzy Punch","Comet Punch"],"note":"Dano estimado por segundo contra um alvo só (boss): 147,4."},"baseId":115,"isMega":true,"general":{"tier":"A","score":67.1}},
      "127-mega": {"id":"127-mega","name":"Mega Pinsir","types":["bug","flying"],"stats":{"hp":65,"atk":155,"def":120,"spa":65,"spd":90,"spe":105},"pve":{"tier":"B","score":66.4,"role":"physical","priority":["atk"],"natures":["Adamant","Lonely","Naughty"],"moves":["Submission","Brick Break","ViceGrip","Strength"],"fillers":["ViceGrip"],"alts":[{"name":"Harden","reason":"reforço"},{"name":"Swords Dance","reason":"reforço"},{"name":"Bind","reason":"dano"},{"name":"Cut","reason":"dano","machine":"HM"}],"note":"XP e ₽ por hora em hunts viáveis até o Nv. 300, em faixas de 25 níveis.","targets":[{"types":["normal"]},{"types":["water","dark"]},{"types":["water"]}]},"pvp":{"tier":"B","score":63,"role":"physical","priority":["atk","hp","spd","def"],"natures":["Careful","Sassy","Impish"],"moves":["Swords Dance","Brick Break","Strength","Seismic Toss"],"note":"Duelo de referência: 69,3/100 (perfil físico). Gen 3: UU; set \"Swords Dance\" com 1/4 golpes por nível (faltam Earthquake, Hidden Power Bug, Rock Slide).","smogon":{"tier":"UU","covered":1,"slots":4}},"boss":{"tier":"S","score":91,"role":"physical","priority":["atk"],"natures":["Adamant","Lonely","Naughty"],"moves":["Submission","Swords Dance","Brick Break","Strength"],"note":"Dano estimado por segundo contra um alvo só (boss): 223,8, com golpe de reforço mantido ativo."},"baseId":127,"isMega":true,"general":{"tier":"S","score":73.5}},
      "130-mega": {"id":"130-mega","name":"Mega Gyarados","types":["water","dark"],"stats":{"hp":95,"atk":155,"def":109,"spa":70,"spd":130,"spe":81},"pve":{"tier":"A","score":72.5,"role":"physical","priority":["atk","spe"],"natures":["Hasty","Jolly","Naive"],"moves":["Bite","Waterfall","Dive","Tackle"],"fillers":["Tackle"],"alts":[{"name":"Dragon Dance","reason":"reforço"},{"name":"Rain Dance","reason":"reforço"},{"name":"Strength","reason":"cobertura","machine":"HM"},{"name":"Rock Smash","reason":"cobertura","machine":"HM"}],"note":"XP e ₽ por hora em hunts viáveis até o Nv. 300, em faixas de 25 níveis.","targets":[{"types":["ghost"]},{"types":["ground","psychic"]},{"types":["ice"]}]},"pvp":{"tier":"S","score":84.9,"role":"physical","priority":["atk","hp","def","spd"],"natures":["Impish","Relaxed","Careful"],"moves":["Thrash","Dragon Dance","Bite","Tackle"],"fillers":["Tackle"],"alts":[{"name":"Waterfall","reason":"cobertura","machine":"HM"},{"name":"Dive","reason":"cobertura","machine":"HM"},{"name":"Strength","reason":"dano","machine":"HM"}],"note":"Duelo de referência: 93,9/100 (perfil físico). Gen 3: OU; set \"Standard\" com 1/4 golpes por nível (faltam Hidden Power Flying / Hidden Power Rock, Earthquake, Double-Edge / Taunt / Thunder Wave).","smogon":{"tier":"OU","covered":1,"slots":4}},"boss":{"tier":"S","score":92.6,"role":"physical","priority":["atk"],"natures":["Adamant","Lonely","Naughty"],"moves":["Bite","Waterfall","Dragon Dance","Strength"],"note":"Dano estimado por segundo contra um alvo só (boss): 227,8, com golpe de reforço mantido ativo."},"baseId":130,"isMega":true,"general":{"tier":"S","score":83.3}},
      "142-mega": {"id":"142-mega","name":"Mega Aerodactyl","types":["rock","flying"],"stats":{"hp":80,"atk":135,"def":85,"spa":70,"spd":95,"spe":150},"pve":{"tier":"A","score":81.3,"role":"physical","priority":["atk","spe"],"natures":["Adamant","Lonely","Naughty"],"moves":["Wing Attack","Bite","Take Down","Fly"],"note":"XP e ₽ por hora em hunts viáveis até o Nv. 300, em faixas de 25 níveis.","targets":[{"types":["grass"]},{"types":["ghost"]},{"types":["bug","ghost"]}]},"pvp":{"tier":"A","score":70.4,"role":"physical","priority":["atk","hp","def","spd"],"natures":["Adamant","Lonely","Naughty"],"moves":["Bite","Wing Attack","Rock Smash","Agility"],"note":"Duelo de referência: 75,6/100 (perfil físico). Gen 3: OU; set \"Choice Band\" com 1/4 golpes por nível (faltam Earthquake, Hidden Power Rock, Double-Edge).","smogon":{"tier":"OU","covered":1,"slots":4}},"boss":{"tier":"A","score":57.2,"role":"physical","priority":["atk"],"natures":["Brave","Adamant","Lonely"],"moves":["Wing Attack","Bite","Take Down","Agility"],"note":"Dano estimado por segundo contra um alvo só (boss): 140,6, com golpe de reforço mantido ativo."},"baseId":142,"isMega":true,"general":{"tier":"S","score":69.6}},
      "181-mega": {"id":"181-mega","name":"Mega Ampharos","types":["electric","dragon"],"stats":{"hp":90,"atk":95,"def":105,"spa":165,"spd":110,"spe":45},"pve":{"tier":"S","score":90.7,"role":"special","priority":["spa","spe"],"natures":["Mild","Modest","Quiet"],"moves":["Discharge","Dazzling Gleam","Swift","Light Screen"],"fillers":["Swift","Light Screen"],"alts":[{"name":"Thunder Wave","reason":"utilidade"},{"name":"Thunder","reason":"área"},{"name":"ThunderShock","reason":"dano"}],"note":"XP e ₽ por hora em hunts viáveis até o Nv. 300, em faixas de 25 níveis.","targets":[{"types":["water"]},{"types":["ground","dragon"]},{"types":["water","dark"]}]},"pvp":{"tier":"A","score":73.1,"role":"special","priority":["spa","hp","spd","def"],"natures":["Quiet","Modest","Calm"],"moves":["Discharge","Thunder","Light Screen","Dazzling Gleam"],"note":"Duelo de referência: 79,6/100 (perfil especial). Gen 3: UU; set \"Focus Punch\" com 2/4 golpes por nível (faltam Focus Punch, Thunderbolt).","smogon":{"tier":"UU","covered":2,"slots":4}},"boss":{"tier":"A","score":48.3,"role":"special","priority":["spa"],"natures":["Quiet","Mild","Modest"],"moves":["Discharge","Thunder","Swift","Dazzling Gleam"],"note":"Dano estimado por segundo contra um alvo só (boss): 118,9."},"baseId":181,"isMega":true,"general":{"tier":"S","score":70.7}},
      "208-mega": {"id":"208-mega","name":"Mega Steelix","types":["steel","ground"],"stats":{"hp":75,"atk":125,"def":230,"spa":55,"spd":95,"spe":30},"pve":{"tier":"C","score":54.8,"role":"physical","priority":["atk"],"natures":["Adamant","Lonely","Naughty"],"moves":["Iron Tail","Crunch","Double-Edge","Rock Throw"],"note":"XP e ₽ por hora em hunts viáveis até o Nv. 300, em faixas de 25 níveis.","targets":[{"types":["ghost"]},{"types":["ground","dragon"]},{"types":["bug","flying"]}]},"pvp":{"tier":"S","score":74.8,"role":"physical","priority":["atk","hp","spd"],"natures":["Careful","Sassy","Gentle"],"moves":["Iron Tail","Screech","Crunch","Slam"],"fillers":["Slam"],"alts":[{"name":"Rock Throw","reason":"cobertura"},{"name":"Tackle","reason":"cobertura"}],"note":"Duelo de referência: 80,9/100 (perfil físico). Gen 3: UUBL; set \"Choice Band\" com 2/4 golpes por nível (faltam Earthquake, Explosion).","smogon":{"tier":"UUBL","covered":2,"slots":4}},"boss":{"tier":"B","score":42.3,"role":"physical","priority":["atk","spe"],"natures":["Adamant","Lonely","Naughty"],"moves":["Iron Tail","Double-Edge","Rock Throw","Slam"],"fillers":["Rock Throw","Slam"],"alts":[{"name":"Crunch","reason":"cobertura"},{"name":"Harden","reason":"reforço"},{"name":"Sand Tomb","reason":"cobertura"},{"name":"Tackle","reason":"dano"}],"note":"Dano estimado por segundo contra um alvo só (boss): 104,1."},"baseId":208,"isMega":true,"general":{"tier":"B","score":57.3}},
      "212-mega": {"id":"212-mega","name":"Mega Scizor","types":["bug","steel"],"stats":{"hp":70,"atk":150,"def":140,"spa":65,"spd":100,"spe":75},"pve":{"tier":"B","score":62.9,"role":"physical","priority":["atk","spe"],"natures":["Hasty","Jolly","Naive"],"moves":["Metal Claw","Slash","Pursuit","Wing Attack"],"fillers":["Pursuit"],"alts":[{"name":"Agility","reason":"reforço"},{"name":"Swords Dance","reason":"reforço"},{"name":"Fury Cutter","reason":"cobertura"},{"name":"Rock Smash","reason":"cobertura","machine":"HM"}],"note":"XP e ₽ por hora em hunts viáveis até o Nv. 300, em faixas de 25 níveis.","targets":[{"types":["grass"]},{"types":["bug","flying"]},{"types":["bug","ghost"]}]},"pvp":{"tier":"S","score":81.1,"role":"physical","priority":["atk","hp","spd","def"],"natures":["Careful","Impish","Gentle"],"moves":["Metal Claw","Slash","Agility","Swords Dance"],"note":"Duelo de referência: 88,6/100 (perfil físico). Gen 3: UUBL; set \"Swords Dance\" com 2/4 golpes por nível (faltam Silver Wind, Hidden Power Rock).","smogon":{"tier":"UUBL","covered":2,"slots":4}},"boss":{"tier":"S","score":125.2,"role":"physical","priority":["atk","spe"],"natures":["Adamant","Lonely","Naughty"],"moves":["Metal Claw","Quick Attack","Swords Dance","False Swipe"],"fillers":["False Swipe"],"alts":[{"name":"Double Team","reason":"reforço"},{"name":"Pursuit","reason":"cobertura"},{"name":"Fury Cutter","reason":"cobertura"}],"note":"Dano estimado por segundo contra um alvo só (boss): 308, com golpe de reforço mantido ativo."},"baseId":212,"isMega":true,"general":{"tier":"S","score":89.7}},
      "214-mega": {"id":"214-mega","name":"Mega Heracross","types":["bug","fighting"],"stats":{"hp":80,"atk":185,"def":115,"spa":40,"spd":105,"spe":75},"pve":{"tier":"B","score":71.1,"role":"physical","priority":["atk","spe"],"natures":["Adamant","Lonely","Naughty"],"moves":["Brick Break","Take Down","Megahorn","Horn Attack"],"fillers":["Horn Attack"],"alts":[{"name":"Strength","reason":"dano","machine":"HM"},{"name":"Rock Smash","reason":"dano","machine":"HM"}],"note":"XP e ₽ por hora em hunts viáveis até o Nv. 300, em faixas de 25 níveis.","targets":[{"types":["ice"]},{"types":["grass"]},{"types":["water","dark"]}]},"pvp":{"tier":"A","score":73.3,"role":"physical","priority":["atk","hp","def","spd"],"natures":["Impish","Relaxed","Careful"],"moves":["Brick Break","Horn Attack","Tackle","Leer"],"fillers":["Leer"],"alts":[{"name":"Fury Attack","reason":"dano"},{"name":"Strength","reason":"dano","machine":"HM"}],"note":"Duelo de referência: 73,6/100 (perfil físico). Gen 3: OU; set \"Standard\" com 3/4 golpes por nível (faltam Rock Slide).","smogon":{"tier":"OU","covered":3,"slots":4}},"boss":{"tier":"S","score":71.5,"role":"physical","priority":["atk"],"natures":["Adamant","Lonely","Naughty"],"moves":["Brick Break","Take Down","Megahorn","Leer"],"fillers":["Leer"],"alts":[{"name":"Horn Attack","reason":"dano"},{"name":"Strength","reason":"dano","machine":"HM"}],"note":"Dano estimado por segundo contra um alvo só (boss): 175,8."},"baseId":214,"isMega":true,"general":{"tier":"S","score":72}},
      "229-mega": {"id":"229-mega","name":"Mega Houndoom","types":["dark","fire"],"stats":{"hp":75,"atk":90,"def":90,"spa":140,"spd":90,"spe":115},"pve":{"tier":"A","score":75.8,"role":"special","priority":["spa"],"natures":["Mild","Modest","Rash"],"moves":["Flamethrower","Ember","Swift","Howl"],"fillers":["Swift","Howl"],"alts":[{"name":"Smog","reason":"área"},{"name":"Mud-Slap","reason":"cobertura","machine":"Mini"}],"note":"XP e ₽ por hora em hunts viáveis até o Nv. 300, em faixas de 25 níveis.","targets":[{"types":["ice"]},{"types":["steel","fairy"]},{"types":["grass","dark"]}]},"pvp":{"tier":"A","score":71.9,"role":"special","priority":["spa","hp","spd","def"],"natures":["Calm","Sassy","Bold"],"moves":["Ember","Flamethrower","Mud-Slap","Howl"],"fillers":["Howl"],"note":"Duelo de referência: 73,7/100 (perfil especial). Gen 3: UUBL; set \"Pursuit\" com 3/4 golpes por nível (faltam Will-O-Wisp / Toxic).","smogon":{"tier":"UUBL","covered":3,"slots":4}},"boss":{"tier":"A","score":52.5,"role":"special","priority":["spa"],"natures":["Mild","Modest","Rash"],"moves":["Ember","Flamethrower","Swift","Howl"],"fillers":["Howl"],"note":"Dano estimado por segundo contra um alvo só (boss): 129,2."},"baseId":229,"isMega":true,"general":{"tier":"A","score":66.7}},
      "248-mega": {"id":"248-mega","name":"Mega Tyranitar","types":["rock","dark"],"stats":{"hp":100,"atk":164,"def":150,"spa":95,"spd":120,"spe":71},"pve":{"tier":"S","score":87.6,"role":"physical","priority":["atk","spe"],"natures":["Adamant","Lonely","Naughty"],"moves":["Bite","Earthquake","Rock Slide","Crunch"],"fillers":["Crunch"],"alts":[{"name":"Strength","reason":"cobertura","machine":"HM"},{"name":"Cut","reason":"cobertura","machine":"HM"},{"name":"Pursuit","reason":"dano","machine":"Mini"}],"note":"XP e ₽ por hora em hunts viáveis até o Nv. 300, em faixas de 25 níveis.","targets":[{"types":["steel","fairy"]},{"types":["electric"]},{"types":["rock","psychic"]}]},"pvp":{"tier":"S","score":87.2,"role":"physical","priority":["atk","hp","spd","def"],"natures":["Careful","Sassy","Impish"],"moves":["Thrash","Earthquake","Leer","Crunch"],"fillers":["Earthquake"],"alts":[{"name":"Rock Slide","reason":"cobertura"},{"name":"Rock Smash","reason":"cobertura","machine":"HM"},{"name":"Bite","reason":"dano"},{"name":"Pursuit","reason":"dano","machine":"Mini"}],"note":"Duelo de referência: 93,5/100 (perfil físico). Gen 3: OU; set \"Fast Dragon Dance\" com 2/4 golpes por nível (faltam Dragon Dance, Hidden Power Bug / Hidden Power Grass / Ice Beam).","smogon":{"tier":"OU","covered":2,"slots":4}},"boss":{"tier":"S","score":65.6,"role":"physical","priority":["atk"],"natures":["Adamant","Lonely","Naughty"],"moves":["Thrash","Bite","Pursuit","Leer"],"fillers":["Pursuit","Leer"],"alts":[{"name":"Rock Smash","reason":"cobertura","machine":"HM"},{"name":"Strength","reason":"dano","machine":"HM"},{"name":"Cut","reason":"dano","machine":"HM"}],"note":"Dano estimado por segundo contra um alvo só (boss): 161,3."},"baseId":248,"isMega":true,"general":{"tier":"S","score":80.1}},
      "254-mega": {"id":"254-mega","name":"Mega Sceptile","types":["grass","dragon"],"stats":{"hp":70,"atk":110,"def":75,"spa":145,"spd":85,"spe":145},"pve":{"tier":"A","score":81,"role":"special","priority":["spa"],"natures":["Mild","Modest","Rash"],"moves":["Energy Ball","Leaf Storm","Giga Drain","Mega Drain"],"note":"XP e ₽ por hora em hunts viáveis até o Nv. 300, em faixas de 25 níveis.","targets":[{"types":["water"]},{"types":["ground","dragon"]},{"types":["water","ground"]}]},"pvp":{"tier":"A","score":67.7,"role":"special","priority":["spa","spd","hp"],"natures":["Calm","Modest","Quiet"],"moves":["Agility","Giga Drain","Mega Drain","Detect"],"note":"Duelo de referência: 74,7/100 (perfil especial). Gen 3: UUBL; set \"SubSeed\" com 1/4 golpes por nível (faltam Leech Seed, Substitute, Hidden Power Ice / Hidden Power Fire).","smogon":{"tier":"UUBL","covered":1,"slots":4}},"boss":{"tier":"A","score":56.4,"role":"special","priority":["spa"],"natures":["Mild","Modest","Rash"],"moves":["Energy Ball","Giga Drain","Swift","Mega Drain"],"note":"Dano estimado por segundo contra um alvo só (boss): 138,8."},"baseId":254,"isMega":true,"general":{"tier":"S","score":68.4}},
      "257-mega": {"id":"257-mega","name":"Mega Blaziken","types":["fire","fighting"],"stats":{"hp":80,"atk":160,"def":80,"spa":130,"spd":80,"spe":100},"pve":{"tier":"A","score":72.4,"role":"physical","priority":["atk","spe"],"natures":["Hasty","Jolly","Naive"],"moves":["Double Kick","Sky Uppercut","Blaze Kick","Fire Punch"],"fillers":["Blaze Kick","Fire Punch"],"alts":[{"name":"Bulk Up","reason":"reforço"},{"name":"Sand-Attack","reason":"utilidade"}],"note":"XP e ₽ por hora em hunts viáveis até o Nv. 300, em faixas de 25 níveis.","targets":[{"types":["normal"]},{"types":["grass"]},{"types":["ice","flying"]}]},"pvp":{"tier":"S","score":74.5,"role":"physical","priority":["atk","hp","def","spd"],"natures":["Careful","Sassy","Impish"],"moves":["Double Kick","Sky Uppercut","Slash","Fire Punch"],"fillers":["Slash"],"alts":[{"name":"Bulk Up","reason":"reforço"},{"name":"Scratch","reason":"cobertura"},{"name":"Quick Attack","reason":"cobertura"},{"name":"Sand-Attack","reason":"utilidade"}],"note":"Duelo de referência: 83,1/100 (perfil físico). Gen 3: UUBL; set \"Mixed Sweeper\" com 1/4 golpes por nível (faltam Swords Dance / Focus Punch, Rock Slide, Fire Blast / Overheat).","smogon":{"tier":"UUBL","covered":1,"slots":4}},"boss":{"tier":"S","score":99.9,"role":"physical","priority":["atk"],"natures":["Adamant","Lonely","Naughty"],"moves":["Double Kick","Bulk Up","Sky Uppercut","Quick Attack"],"note":"Dano estimado por segundo contra um alvo só (boss): 245,7, com golpe de reforço mantido ativo."},"baseId":257,"isMega":true,"general":{"tier":"S","score":82.3}},
      "260-mega": {"id":"260-mega","name":"Mega Swampert","types":["water","ground"],"stats":{"hp":100,"atk":150,"def":110,"spa":95,"spd":110,"spe":70},"pve":{"tier":"S","score":91,"role":"physical","priority":["atk"],"natures":["Adamant","Lonely","Naughty"],"moves":["Earthquake","Take Down","Tackle","Protect"],"fillers":["Take Down","Protect"],"alts":[{"name":"Dive","reason":"área","machine":"HM"},{"name":"Waterfall","reason":"cobertura","machine":"HM"},{"name":"Rock Smash","reason":"cobertura","machine":"HM"},{"name":"Strength","reason":"dano","machine":"HM"}],"note":"XP e ₽ por hora em hunts viáveis até o Nv. 300, em faixas de 25 níveis.","targets":[{"types":["steel","rock"]},{"types":["steel","fairy"]},{"types":["electric"]}]},"pvp":{"tier":"S","score":89.4,"role":"physical","priority":["atk","hp","def","spd"],"natures":["Careful","Impish","Relaxed"],"moves":["Protect","Waterfall","Strength","Earthquake"],"note":"Duelo de referência: 94/100 (perfil físico). Gen 3: OU; set \"Standard Defensive\" com 3/4 golpes por nível (faltam Ice Beam).","smogon":{"tier":"OU","covered":3,"slots":4}},"boss":{"tier":"A","score":58.5,"role":"physical","priority":["atk"],"natures":["Adamant","Lonely","Naughty"],"moves":["Take Down","Waterfall","Strength","Earthquake"],"note":"Dano estimado por segundo contra um alvo só (boss): 143,9."},"baseId":260,"isMega":true,"general":{"tier":"S","score":79.6}},
      "282-mega": {"id":"282-mega","name":"Mega Gardevoir","types":["psychic","fairy"],"stats":{"hp":68,"atk":85,"def":65,"spa":165,"spd":135,"spe":100},"pve":{"tier":"S","score":89.1,"role":"special","priority":["spa"],"natures":["Mild","Modest","Rash"],"moves":["Dazzling Gleam","Psychic","Disarming Voice","Draining Kiss"],"fillers":["Disarming Voice","Draining Kiss"],"alts":[{"name":"Double Team","reason":"reforço"},{"name":"Calm Mind","reason":"reforço"},{"name":"Mud-Slap","reason":"cobertura","machine":"Mini"},{"name":"Hypnosis","reason":"utilidade"}],"note":"XP e ₽ por hora em hunts viáveis até o Nv. 300, em faixas de 25 níveis.","targets":[{"types":["ground","dragon"]},{"types":["fighting","psychic"]},{"types":["dragon"]}]},"pvp":{"tier":"S","score":86.6,"role":"special","priority":["spa","def","hp","spd"],"natures":["Modest","Bold","Rash"],"moves":["Hypnosis","Psychic","Dazzling Gleam","Draining Kiss"],"note":"Duelo de referência: 92,1/100 (perfil especial). Gen 3: UUBL; set \"Trapper\" com 3/4 golpes por nível (faltam Mean Look).","smogon":{"tier":"UUBL","covered":3,"slots":4}},"boss":{"tier":"S","score":99.2,"role":"special","priority":["spa"],"natures":["Mild","Modest","Quiet"],"moves":["Moonblast","Psychic","Dazzling Gleam","Calm Mind"],"note":"Dano estimado por segundo contra um alvo só (boss): 244,1, com golpe de reforço mantido ativo."},"baseId":282,"isMega":true,"general":{"tier":"S","score":91.6}},
      "302-mega": {"id":"302-mega","name":"Mega Sableye","types":["dark","ghost"],"stats":{"hp":50,"atk":85,"def":125,"spa":85,"spd":115,"spe":20},"pve":{"tier":"D","score":41.5,"role":"mixed","priority":["atk","spa"],"natures":["Mild","Rash","Lonely"],"moves":["Shadow Ball","Faint Attack","Astonish","Knock Off"],"fillers":["Astonish","Knock Off"],"alts":[{"name":"Fury Swipes","reason":"cobertura"},{"name":"Scratch","reason":"cobertura"},{"name":"Detect","reason":"utilidade"},{"name":"Confuse Ray","reason":"utilidade"}],"note":"XP e ₽ por hora em hunts viáveis até o Nv. 300, em faixas de 25 níveis.","targets":[{"types":["ghost"]},{"types":["psychic"]},{"types":["ground","psychic"]}]},"pvp":{"tier":"C","score":45.2,"role":"mixed","priority":["spa","atk","spe","hp"],"natures":["Hasty","Mild","Lonely"],"moves":["Faint Attack","Shadow Ball","Detect","Fury Swipes"],"fillers":["Fury Swipes"],"alts":[{"name":"Scratch","reason":"cobertura"},{"name":"Mud-Slap","reason":"cobertura","machine":"Mini"},{"name":"Astonish","reason":"dano"},{"name":"Knock Off","reason":"dano"}],"note":"Duelo de referência: 49/100 (perfil misto). Gen 3: NU; set \"Wall\" com 2/4 golpes por nível (faltam Toxic, Recover).","smogon":{"tier":"NU","covered":2,"slots":4}},"boss":{"tier":"D","score":24.5,"role":"mixed","priority":["spa","atk","spe"],"natures":["Mild","Rash","Hasty"],"moves":["Faint Attack","Shadow Ball","Fury Swipes","Astonish"],"fillers":["Fury Swipes","Astonish"],"alts":[{"name":"Scratch","reason":"cobertura"},{"name":"Mud-Slap","reason":"cobertura","machine":"Mini"},{"name":"Detect","reason":"utilidade"},{"name":"Confuse Ray","reason":"utilidade"}],"note":"Dano estimado por segundo contra um alvo só (boss): 60,2."},"baseId":302,"isMega":true,"general":{"tier":"D","score":37.1}},
      "303-mega": {"id":"303-mega","name":"Mega Mawile","types":["steel","fairy"],"stats":{"hp":50,"atk":105,"def":125,"spa":55,"spd":95,"spe":50},"pve":{"tier":"C","score":57.1,"role":"physical","priority":["atk"],"natures":["Adamant","Lonely","Naughty"],"moves":["Bite","Play Rough","Crunch","Faint Attack"],"fillers":["Faint Attack"],"alts":[{"name":"ViceGrip","reason":"área"},{"name":"Iron Defense","reason":"reforço"},{"name":"Stockpile","reason":"reforço"},{"name":"Astonish","reason":"cobertura"}],"note":"XP e ₽ por hora em hunts viáveis até o Nv. 300, em faixas de 25 níveis.","targets":[{"types":["ghost"]},{"types":["psychic"]},{"types":["normal","flying"]}]},"pvp":{"tier":"B","score":61.1,"role":"physical","priority":["atk","hp","spd","def"],"natures":["Careful","Impish","Adamant"],"moves":["Stockpile","Play Rough","Crunch","Strength"],"note":"Duelo de referência: 71,8/100 (perfil físico). Gen 3: PU; set \"Defensive\" com 1/4 golpes por nível (faltam Seismic Toss / Hidden Power Steel, Toxic, Protect).","smogon":{"tier":"PU","covered":1,"slots":4}},"boss":{"tier":"C","score":34.7,"role":"physical","priority":["atk"],"natures":["Adamant","Lonely","Naughty"],"moves":["Faint Attack","Play Rough","Crunch","Strength"],"fillers":["Faint Attack"],"alts":[{"name":"Iron Defense","reason":"reforço"},{"name":"Stockpile","reason":"reforço"},{"name":"Astonish","reason":"cobertura"},{"name":"Rock Smash","reason":"cobertura","machine":"HM"}],"note":"Dano estimado por segundo contra um alvo só (boss): 85,3."},"baseId":303,"isMega":true,"general":{"tier":"C","score":51}},
      "306-mega": {"id":"306-mega","name":"Mega Aggron","types":["steel"],"stats":{"hp":70,"atk":140,"def":230,"spa":60,"spd":80,"spe":50},"pve":{"tier":"B","score":62.1,"role":"physical","priority":["atk","spe"],"natures":["Adamant","Lonely","Naughty"],"moves":["Metal Claw","Double-Edge","Take Down","Headbutt"],"fillers":["Double-Edge","Take Down","Headbutt"],"alts":[{"name":"Harden","reason":"reforço"},{"name":"Iron Defense","reason":"reforço"},{"name":"Tackle","reason":"cobertura"},{"name":"Strength","reason":"cobertura","machine":"HM"}],"note":"XP e ₽ por hora em hunts viáveis até o Nv. 300, em faixas de 25 níveis.","targets":[{"types":["ice"]},{"types":["psychic","fairy"]},{"types":["rock","bug"]}]},"pvp":{"tier":"S","score":76,"role":"physical","priority":["atk","hp","spd"],"natures":["Careful","Jolly","Gentle"],"moves":["Iron Tail","Iron Defense","Headbutt","Protect"],"note":"Duelo de referência: 85/100 (perfil físico). Gen 3: RU; set \"Choice Band\" com 2/4 golpes por nível (faltam Earthquake, Rock Slide).","smogon":{"tier":"RU","covered":2,"slots":4}},"boss":{"tier":"A","score":52.8,"role":"physical","priority":["atk","spe"],"natures":["Adamant","Lonely","Naughty"],"moves":["Metal Claw","Iron Tail","Double-Edge","Headbutt"],"fillers":["Headbutt"],"alts":[{"name":"Harden","reason":"reforço"},{"name":"Iron Defense","reason":"reforço"},{"name":"Protect","reason":"utilidade"},{"name":"Rock Smash","reason":"cobertura","machine":"HM"}],"note":"Dano estimado por segundo contra um alvo só (boss): 129,9."},"baseId":306,"isMega":true,"general":{"tier":"A","score":63.6}},
      "308-mega": {"id":"308-mega","name":"Mega Medicham","types":["fighting","psychic"],"stats":{"hp":60,"atk":100,"def":85,"spa":80,"spd":85,"spe":100},"pve":{"tier":"B","score":61,"role":"physical","priority":["atk"],"natures":["Adamant","Careful","Gentle"],"moves":["Hi Jump Kick","ThunderPunch","Ice Punch","Fire Punch"],"fillers":["ThunderPunch","Ice Punch"],"alts":[{"name":"Recover","reason":"cura"},{"name":"Meditate","reason":"reforço"},{"name":"Calm Mind","reason":"reforço"},{"name":"Detect","reason":"utilidade"}],"note":"XP e ₽ por hora em hunts viáveis até o Nv. 300, em faixas de 25 níveis.","targets":[{"types":["ice"]},{"types":["bug","ghost"]},{"types":["grass","dark"]}]},"pvp":{"tier":"A","score":64.9,"role":"physical","priority":["atk","hp","def","spd"],"natures":["Sassy","Relaxed","Brave"],"moves":["Hi Jump Kick","Meditate","Ice Punch","Recover"],"note":"Duelo de referência: 73,7/100 (perfil físico). Gen 3: NU (sem Pure Power no jogo); set \"Choice Band\" com 1/4 golpes por nível (faltam Shadow Ball, Rock Slide, Fake Out / Focus Punch).","smogon":{"tier":"NU","covered":1,"slots":4}},"boss":{"tier":"A","score":54.8,"role":"physical","priority":["atk","spe"],"natures":["Brave","Adamant","Lonely"],"moves":["Hi Jump Kick","Meditate","Fire Punch","Ice Punch"],"note":"Dano estimado por segundo contra um alvo só (boss): 134,8, com golpe de reforço mantido ativo."},"baseId":308,"isMega":true,"general":{"tier":"A","score":60.2}},
      "310-mega": {"id":"310-mega","name":"Mega Manectric","types":["electric"],"stats":{"hp":70,"atk":75,"def":80,"spa":135,"spd":80,"spe":135},"pve":{"tier":"S","score":88.6,"role":"special","priority":["spa"],"natures":["Mild","Modest","Quiet"],"moves":["Discharge","Swift","Mud-Slap","Howl"],"fillers":["Swift","Mud-Slap","Howl"],"alts":[{"name":"Thunder","reason":"área"},{"name":"Thunder Wave","reason":"utilidade"}],"note":"XP e ₽ por hora em hunts viáveis até o Nv. 300, em faixas de 25 níveis.","targets":[{"types":["ice","water"]},{"types":["steel","fairy"]},{"types":["water","dark"]}]},"pvp":{"tier":"B","score":62.4,"role":"special","priority":["spa","hp","spd","def"],"natures":["Calm","Bold","Modest"],"moves":["Discharge","Thunder Wave","Swift","Mud-Slap"],"note":"Duelo de referência: 71,6/100 (perfil especial). Gen 3: RUBL; set \"Special Sweeper\" com 0/4 golpes por nível (faltam Thunderbolt, Substitute, Crunch, Hidden Power Ice / Hidden Power Grass).","smogon":{"tier":"RUBL","covered":0,"slots":4}},"boss":{"tier":"B","score":38.9,"role":"special","priority":["spa"],"natures":["Quiet","Mild","Modest"],"moves":["Discharge","Thunder","Swift","Mud-Slap"],"fillers":["Mud-Slap"],"alts":[{"name":"Howl","reason":"reforço"},{"name":"Thunder Wave","reason":"utilidade"}],"note":"Dano estimado por segundo contra um alvo só (boss): 95,8."},"baseId":310,"isMega":true,"general":{"tier":"A","score":63.3}},
      "319-mega": {"id":"319-mega","name":"Mega Sharpedo","types":["water","dark"],"stats":{"hp":70,"atk":140,"def":70,"spa":110,"spd":65,"spe":105},"pve":{"tier":"A","score":76.6,"role":"physical","priority":["atk","spe"],"natures":["Hasty","Jolly","Naive"],"moves":["Bite","Crunch","Dive","Skull Bash"],"note":"XP e ₽ por hora em hunts viáveis até o Nv. 300, em faixas de 25 níveis.","targets":[{"types":["ghost"]},{"types":["psychic"]},{"types":["bug","ghost"]}]},"pvp":{"tier":"A","score":71.8,"role":"physical","priority":["atk","hp","spd","def"],"natures":["Careful","Sassy","Impish"],"moves":["Crunch","Waterfall","Agility","Leer"],"note":"Duelo de referência: 81,9/100 (perfil físico). Gen 3: RU; set \"Sharknado\" com 1/4 golpes por nível (faltam Hydro Pump, Ice Beam, Endure).","smogon":{"tier":"RU","covered":1,"slots":4}},"boss":{"tier":"S","score":69.8,"role":"physical","priority":["atk","spe"],"natures":["Adamant","Lonely","Naughty"],"moves":["Bite","Crunch","Agility","Take Down"],"note":"Dano estimado por segundo contra um alvo só (boss): 171,8, com golpe de reforço mantido ativo."},"baseId":319,"isMega":true,"general":{"tier":"S","score":72.7}},
      "323-mega": {"id":"323-mega","name":"Mega Camerupt","types":["fire","ground"],"stats":{"hp":70,"atk":120,"def":100,"spa":145,"spd":105,"spe":20},"pve":{"tier":"C","score":60,"role":"special","priority":["spa"],"natures":["Mild","Modest","Rash"],"moves":["Flamethrower","Ember","Mud-Slap","Amnesia"],"fillers":["Mud-Slap","Amnesia"],"note":"XP e ₽ por hora em hunts viáveis até o Nv. 300, em faixas de 25 níveis.","targets":[{"types":["ice"]},{"types":["steel","fairy"]},{"types":["grass","dark"]}]},"pvp":{"tier":"A","score":64.8,"role":"special","priority":["spa","spe","hp","def"],"natures":["Timid","Naive","Hasty"],"moves":["Flamethrower","Ember","Growl","Amnesia"],"note":"Duelo de referência: 70/100 (perfil especial). Gen 3: RU; set \"Physically Defensive\" com 3/4 golpes por nível (faltam Protect / Explosion).","smogon":{"tier":"RU","covered":3,"slots":4}},"boss":{"tier":"C","score":32.2,"role":"special","priority":["spa","spe"],"natures":["Mild","Modest","Rash"],"moves":["Flamethrower","Ember","Mud-Slap","Amnesia"],"fillers":["Mud-Slap","Amnesia"],"note":"Dano estimado por segundo contra um alvo só (boss): 79,2."},"baseId":323,"isMega":true,"general":{"tier":"B","score":52.3}},
      "334-mega": {"id":"334-mega","name":"Mega Altaria","types":["dragon","fairy"],"stats":{"hp":75,"atk":110,"def":110,"spa":110,"spd":105,"spe":80},"pve":{"tier":"B","score":66.3,"role":"special","priority":["spa","spe"],"natures":["Mild","Rash","Modest"],"moves":["Moonblast","DragonBreath","Fly","Take Down"],"fillers":["Take Down"],"alts":[{"name":"Disarming Voice","reason":"área"},{"name":"Dragon Dance","reason":"reforço"},{"name":"Swift","reason":"cobertura","machine":"Mini"},{"name":"Fury Attack","reason":"cobertura"}],"note":"XP e ₽ por hora em hunts viáveis até o Nv. 300, em faixas de 25 níveis.","targets":[{"types":["ground","dragon"]},{"types":["dragon"]},{"types":["bug","ghost"]}]},"pvp":{"tier":"S","score":73.7,"role":"special","priority":["spa","hp","spd","def"],"natures":["Sassy","Relaxed","Calm"],"moves":["Moonblast","DragonBreath","Swift","Dragon Dance"],"note":"Duelo de referência: 83,4/100 (perfil especial). Gen 3: UU; set \"Staller\" com 1/4 golpes por nível (faltam Toxic / Hidden Power Grass, Fire Blast / Flamethrower, Rest).","smogon":{"tier":"UU","covered":1,"slots":4}},"boss":{"tier":"A","score":55.9,"role":"mixed","priority":["spa","atk"],"natures":["Mild","Rash","Lonely"],"moves":["Moonblast","Take Down","DragonBreath","Dragon Dance"],"note":"Dano estimado por segundo contra um alvo só (boss): 137,5, com golpe de reforço mantido ativo."},"baseId":334,"isMega":true,"general":{"tier":"A","score":65.3}},
      "354-mega": {"id":"354-mega","name":"Mega Banette","types":["ghost"],"stats":{"hp":64,"atk":165,"def":75,"spa":93,"spd":83,"spe":75},"pve":{"tier":"B","score":60.8,"role":"physical","priority":["atk"],"natures":["Adamant","Brave","Lonely"],"moves":["Faint Attack","Astonish","Curse","Will-O-Wisp"],"fillers":["Curse","Will-O-Wisp"],"alts":[{"name":"Knock Off","reason":"dano"}],"note":"XP e ₽ por hora em hunts viáveis até o Nv. 300, em faixas de 25 níveis.","targets":[{"types":["ground","psychic"]},{"types":["psychic"]},{"types":["bug","ghost"]}]},"pvp":{"tier":"B","score":56.1,"role":"physical","priority":["atk","hp","def","spe"],"natures":["Impish","Jolly","Hasty"],"moves":["Faint Attack","Astonish","Screech","Will-O-Wisp"],"note":"Duelo de referência: 58,8/100 (perfil físico). Gen 3: RU; set \"Support\" com 3/4 golpes por nível (faltam Hidden Power Fighting).","smogon":{"tier":"RU","covered":3,"slots":4}},"boss":{"tier":"C","score":37.1,"role":"physical","priority":["atk","spe"],"natures":["Adamant","Lonely","Naughty"],"moves":["Faint Attack","Astonish","Will-O-Wisp","Curse"],"fillers":["Will-O-Wisp"],"alts":[{"name":"Knock Off","reason":"dano"}],"note":"Dano estimado por segundo contra um alvo só (boss): 91,2, com golpe de reforço mantido ativo."},"baseId":354,"isMega":true,"general":{"tier":"C","score":51.3}},
      "359-mega": {"id":"359-mega","name":"Mega Absol","types":["dark"],"stats":{"hp":65,"atk":150,"def":60,"spa":115,"spd":60,"spe":115},"pve":{"tier":"B","score":70.2,"role":"physical","priority":["atk"],"natures":["Adamant","Brave","Lonely"],"moves":["Bite","Slash","Swords Dance","Double Team"],"fillers":["Swords Dance","Double Team"],"alts":[{"name":"Scratch","reason":"dano"},{"name":"Quick Attack","reason":"dano"}],"note":"XP e ₽ por hora em hunts viáveis até o Nv. 300, em faixas de 25 níveis.","targets":[{"types":["ground","psychic"]},{"types":["psychic"]},{"types":["normal"]}]},"pvp":{"tier":"B","score":58,"role":"physical","priority":["atk","hp","def","spd"],"natures":["Impish","Relaxed","Careful"],"moves":["Bite","Swords Dance","Slash","Scratch"],"fillers":["Scratch"],"alts":[{"name":"Rock Smash","reason":"cobertura","machine":"HM"},{"name":"Quick Attack","reason":"dano"},{"name":"Strength","reason":"dano","machine":"HM"}],"note":"Duelo de referência: 62,9/100 (perfil físico). Gen 3: RU; set \"Swords Dance + Baton Pass\" com 2/4 golpes por nível (faltam Shadow Ball / Substitute, Baton Pass).","smogon":{"tier":"RU","covered":2,"slots":4}},"boss":{"tier":"S","score":112.1,"role":"physical","priority":["atk","spe"],"natures":["Adamant","Lonely","Naughty"],"moves":["Bite","Slash","Quick Attack","Swords Dance"],"note":"Dano estimado por segundo contra um alvo só (boss): 275,7, com golpe de reforço mantido ativo."},"baseId":359,"isMega":true,"general":{"tier":"S","score":80.1}},
      "362-mega": {"id":"362-mega","name":"Mega Glalie","types":["ice"],"stats":{"hp":80,"atk":120,"def":80,"spa":120,"spd":80,"spe":100},"pve":{"tier":"A","score":80,"role":"special","priority":["spa"],"natures":["Mild","Modest","Rash"],"moves":["Powder Snow","Bite","Icy Wind","Blizzard"],"fillers":["Bite"],"alts":[{"name":"Ice Beam","reason":"área"},{"name":"Crunch","reason":"cobertura"},{"name":"Headbutt","reason":"cobertura"},{"name":"Double Team","reason":"reforço"}],"note":"XP e ₽ por hora em hunts viáveis até o Nv. 300, em faixas de 25 níveis.","targets":[{"types":["ground","dragon"]},{"types":["dragon","flying"]},{"types":["dragon"]}]},"pvp":{"tier":"B","score":62.2,"role":"mixed","priority":["atk","spa","hp"],"natures":["Lonely","Naughty","Lax"],"moves":["Bite","Crunch","Protect","Icy Wind"],"note":"Duelo de referência: 71,9/100 (perfil misto). Gen 3: NUBL; set \"Spikes\" com 0/4 golpes por nível (faltam Spikes, Explosion, Earthquake, Hidden Power Grass).","smogon":{"tier":"NUBL","covered":0,"slots":4}},"boss":{"tier":"A","score":46.2,"role":"mixed","priority":["atk","spa","spe"],"natures":["Lonely","Naughty","Mild"],"moves":["Crunch","Headbutt","Powder Snow","Ice Beam"],"note":"Dano estimado por segundo contra um alvo só (boss): 113,7."},"baseId":362,"isMega":true,"general":{"tier":"A","score":62.8}},
      "373-mega": {"id":"373-mega","name":"Mega Salamence","types":["dragon","flying"],"stats":{"hp":95,"atk":145,"def":130,"spa":120,"spd":90,"spe":120},"pve":{"tier":"A","score":79.6,"role":"physical","priority":["atk","spe"],"natures":["Adamant","Lonely","Naughty"],"moves":["Dragon Claw","Double-Edge","Crunch","Fly"],"fillers":["Crunch"],"alts":[{"name":"Bite","reason":"cobertura"},{"name":"Protect","reason":"utilidade"},{"name":"Rock Smash","reason":"cobertura","machine":"HM"},{"name":"Headbutt","reason":"dano"}],"note":"XP e ₽ por hora em hunts viáveis até o Nv. 300, em faixas de 25 níveis.","targets":[{"types":["grass"]},{"types":["bug","flying"]},{"types":["bug","ghost"]}]},"pvp":{"tier":"S","score":80.1,"role":"physical","priority":["atk","hp","spd","def"],"natures":["Careful","Sassy","Impish"],"moves":["Dragon Claw","Crunch","Protect","Fly"],"note":"Duelo de referência: 87,6/100 (perfil físico). Gen 3: OU; set \"Wish Support\" com 1/4 golpes por nível (faltam Flamethrower, Toxic, Wish).","smogon":{"tier":"OU","covered":1,"slots":4}},"boss":{"tier":"S","score":73.2,"role":"physical","priority":["atk"],"natures":["Adamant","Lonely","Naughty"],"moves":["Dragon Claw","Double-Edge","Crunch","Fly"],"fillers":["Fly"],"alts":[{"name":"Protect","reason":"utilidade"},{"name":"Headbutt","reason":"dano"},{"name":"Bite","reason":"dano"}],"note":"Dano estimado por segundo contra um alvo só (boss): 180."},"baseId":373,"isMega":true,"general":{"tier":"S","score":77.6}},
      "376-mega": {"id":"376-mega","name":"Mega Metagross","types":["steel","psychic"],"stats":{"hp":80,"atk":145,"def":150,"spa":105,"spd":110,"spe":110},"pve":{"tier":"B","score":69.3,"role":"physical","priority":["atk","spe"],"natures":["Adamant","Lonely","Naughty"],"moves":["Metal Claw","Meteor Mash","Take Down","Iron Defense"],"fillers":["Take Down","Iron Defense"],"alts":[{"name":"Agility","reason":"reforço"},{"name":"Strength","reason":"cobertura","machine":"HM"}],"note":"XP e ₽ por hora em hunts viáveis até o Nv. 300, em faixas de 25 níveis.","targets":[{"types":["ice"]},{"types":["psychic","fairy"]},{"types":["normal","flying"]}]},"pvp":{"tier":"S","score":82,"role":"physical","priority":["atk","hp","spd"],"natures":["Careful","Sassy","Impish"],"moves":["Metal Claw","Meteor Mash","Iron Defense","Agility"],"note":"Duelo de referência: 86,7/100 (perfil físico). Gen 3: OU; set \"Tank\" com 2/4 golpes por nível (faltam Earthquake, Explosion).","smogon":{"tier":"OU","covered":2,"slots":4}},"boss":{"tier":"S","score":110.1,"role":"physical","priority":["atk","spe"],"natures":["Adamant","Lonely","Naughty"],"moves":["Metal Claw","Meteor Mash","Cut","Agility"],"note":"Dano estimado por segundo contra um alvo só (boss): 270,9, com golpe de reforço mantido ativo."},"baseId":376,"isMega":true,"general":{"tier":"S","score":87.1}}
    }
  } /* GUIDE_DATA_END */;

  // ==== src/data/dex.js ====
  // Gerado por build-data.mjs: espécies por número da Pokédex, "Nome:tipo". Não edite à mão.
  const DEX = /* DEX_DATA_START */ ["","Bulbasaur:grass","Ivysaur:grass","Venusaur:grass","Charmander:fire","Charmeleon:fire","Charizard:fire","Squirtle:water","Wartortle:water","Blastoise:water","Caterpie:bug","Metapod:bug","Butterfree:bug","Weedle:bug","Kakuna:bug","Beedrill:bug","Pidgey:normal","Pidgeotto:normal","Pidgeot:normal","Rattata:normal","Raticate:normal","Spearow:normal","Fearow:normal","Ekans:poison","Arbok:poison","Pikachu:electric","Raichu:electric","Sandshrew:ground","Sandslash:ground","Nidoran♀:poison","Nidorina:poison","Nidoqueen:poison","Nidoran♂:poison","Nidorino:poison","Nidoking:poison","Clefairy:fairy","Clefable:fairy","Vulpix:fire","Ninetales:fire","Jigglypuff:normal","Wigglytuff:normal","Zubat:poison","Golbat:poison","Oddish:grass","Gloom:grass","Vileplume:grass","Paras:bug","Parasect:bug","Venonat:bug","Venomoth:bug","Diglett:ground","Dugtrio:ground","Meowth:normal","Persian:normal","Psyduck:water","Golduck:water","Mankey:fighting","Primeape:fighting","Growlithe:fire","Arcanine:fire","Poliwag:water","Poliwhirl:water","Poliwrath:water","Abra:psychic","Kadabra:psychic","Alakazam:psychic","Machop:fighting","Machoke:fighting","Machamp:fighting","Bellsprout:grass","Weepinbell:grass","Victreebel:grass","Tentacool:water","Tentacruel:water","Geodude:rock","Graveler:rock","Golem:rock","Ponyta:fire","Rapidash:fire","Slowpoke:water","Slowbro:water","Magnemite:electric","Magneton:electric","Farfetch'd:normal","Doduo:normal","Dodrio:normal","Seel:water","Dewgong:water","Grimer:poison","Muk:poison","Shellder:water","Cloyster:water","Gastly:ghost","Haunter:ghost","Gengar:ghost","Onix:rock","Drowzee:psychic","Hypno:psychic","Krabby:water","Kingler:water","Voltorb:electric","Electrode:electric","Exeggcute:grass","Exeggutor:grass","Cubone:ground","Marowak:ground","Hitmonlee:fighting","Hitmonchan:fighting","Lickitung:normal","Koffing:poison","Weezing:poison","Rhyhorn:ground","Rhydon:ground","Chansey:normal","Tangela:grass","Kangaskhan:normal","Horsea:water","Seadra:water","Goldeen:water","Seaking:water","Staryu:water","Starmie:water","Mr. Mime:psychic","Scyther:bug","Jynx:ice","Electabuzz:electric","Magmar:fire","Pinsir:bug","Tauros:normal","Magikarp:water","Gyarados:water","Lapras:water","Ditto:normal","Eevee:normal","Vaporeon:water","Jolteon:electric","Flareon:fire","Porygon:normal","Omanyte:rock","Omastar:rock","Kabuto:rock","Kabutops:rock","Aerodactyl:rock","Snorlax:normal","Articuno:ice","Zapdos:electric","Moltres:fire","Dratini:dragon","Dragonair:dragon","Dragonite:dragon","Mewtwo:psychic","Mew:psychic","Chikorita:grass","Bayleef:grass","Meganium:grass","Cyndaquil:fire","Quilava:fire","Typhlosion:fire","Totodile:water","Croconaw:water","Feraligatr:water","Sentret:normal","Furret:normal","Hoothoot:normal","Noctowl:normal","Ledyba:bug","Ledian:bug","Spinarak:bug","Ariados:bug","Crobat:poison","Chinchou:water","Lanturn:water","Pichu:electric","Cleffa:fairy","Igglybuff:normal","Togepi:fairy","Togetic:fairy","Natu:psychic","Xatu:psychic","Mareep:electric","Flaaffy:electric","Ampharos:electric","Bellossom:grass","Marill:water","Azumarill:water","Sudowoodo:rock","Politoed:water","Hoppip:grass","Skiploom:grass","Jumpluff:grass","Aipom:normal","Sunkern:grass","Sunflora:grass","Yanma:bug","Wooper:water","Quagsire:water","Espeon:psychic","Umbreon:dark","Murkrow:dark","Slowking:water","Misdreavus:ghost","Unown:psychic","Wobbuffet:psychic","Girafarig:normal","Pineco:bug","Forretress:bug","Dunsparce:normal","Gligar:ground","Steelix:steel","Snubbull:fairy","Granbull:fairy","Qwilfish:water","Scizor:bug","Shuckle:bug","Heracross:bug","Sneasel:dark","Teddiursa:normal","Ursaring:normal","Slugma:fire","Magcargo:fire","Swinub:ice","Piloswine:ice","Corsola:water","Remoraid:water","Octillery:water","Delibird:ice","Mantine:water","Skarmory:steel","Houndour:dark","Houndoom:dark","Kingdra:water","Phanpy:ground","Donphan:ground","Porygon2:normal","Stantler:normal","Smeargle:normal","Tyrogue:fighting","Hitmontop:fighting","Smoochum:ice","Elekid:electric","Magby:fire","Miltank:normal","Blissey:normal","Raikou:electric","Entei:fire","Suicune:water","Larvitar:rock","Pupitar:rock","Tyranitar:rock","Lugia:psychic","Ho-Oh:fire","Celebi:psychic","Treecko:grass","Grovyle:grass","Sceptile:grass","Torchic:fire","Combusken:fire","Blaziken:fire","Mudkip:water","Marshtomp:water","Swampert:water","Poochyena:dark","Mightyena:dark","Zigzagoon:normal","Linoone:normal","Wurmple:bug","Silcoon:bug","Beautifly:bug","Cascoon:bug","Dustox:bug","Lotad:water","Lombre:water","Ludicolo:water","Seedot:grass","Nuzleaf:grass","Shiftry:grass","Taillow:normal","Swellow:normal","Wingull:water","Pelipper:water","Ralts:psychic","Kirlia:psychic","Gardevoir:psychic","Surskit:bug","Masquerain:bug","Shroomish:grass","Breloom:grass","Slakoth:normal","Vigoroth:normal","Slaking:normal","Nincada:bug","Ninjask:bug","Shedinja:bug","Whismur:normal","Loudred:normal","Exploud:normal","Makuhita:fighting","Hariyama:fighting","Azurill:normal","Nosepass:rock","Skitty:normal","Delcatty:normal","Sableye:dark","Mawile:steel","Aron:steel","Lairon:steel","Aggron:steel","Meditite:fighting","Medicham:fighting","Electrike:electric","Manectric:electric","Plusle:electric","Minun:electric","Volbeat:bug","Illumise:bug","Roselia:grass","Gulpin:poison","Swalot:poison","Carvanha:water","Sharpedo:water","Wailmer:water","Wailord:water","Numel:fire","Camerupt:fire","Torkoal:fire","Spoink:psychic","Grumpig:psychic","Spinda:normal","Trapinch:ground","Vibrava:ground","Flygon:ground","Cacnea:grass","Cacturne:grass","Swablu:normal","Altaria:dragon","Zangoose:normal","Seviper:poison","Lunatone:rock","Solrock:rock","Barboach:water","Whiscash:water","Corphish:water","Crawdaunt:water","Baltoy:ground","Claydol:ground","Lileep:rock","Cradily:rock","Anorith:rock","Armaldo:rock","Feebas:water","Milotic:water","Castform:normal","Kecleon:normal","Shuppet:ghost","Banette:ghost","Duskull:ghost","Dusclops:ghost","Tropius:grass","Chimecho:psychic","Absol:dark","Wynaut:psychic","Snorunt:ice","Glalie:ice","Spheal:ice","Sealeo:ice","Walrein:ice","Clamperl:water","Huntail:water","Gorebyss:water","Relicanth:water","Luvdisc:water","Bagon:dragon","Shelgon:dragon","Salamence:dragon","Beldum:steel","Metang:steel","Metagross:steel","Regirock:rock","Regice:ice","Registeel:steel","Latias:dragon","Latios:dragon","Kyogre:water","Groudon:ground","Rayquaza:dragon","Jirachi:steel","Deoxys:psychic"] /* DEX_DATA_END */;

  if (ON_GAME && moduleEnabled('tiers')) (() => {
    // ==== src/data/capture.js ====
    // Gerado por build-data.mjs: preço de captura do Pokémon principal de cada hunt. Não edite à mão.
    const CAPTURE = /* CAPTURE_DATA_START */ {"certainAt":3,"profitSchedule":{"start":"2026-11-20","from":0.1,"stepPerDay":-0.025,"to":0.05},"ultraBallValue":130,"hunts":{"hoenn-zigzagoon":[263,30,90000,660],"hoenn-seedot":[273,15,90000,660],"hoenn-wurmple":[265,15,90000,660],"hoenn-lotad":[270,15,90000,660],"hoenn-ralts":[280,15,135000,990],"hoenn-poochyena":[261,30,90000,660],"hoenn-taillow":[276,30,90000,660],"hoenn-shroomish":[285,30,90000,660],"hoenn-azurill":[298,15,90000,660],"hoenn-slakoth":[287,15,135000,990],"hoenn-meditite":[307,30,90000,660],"hoenn-surskit":[283,30,90000,660],"hoenn-nincada":[290,30,90000,660],"hoenn-whismur":[293,15,90000,660],"hoenn-beldum":[374,15,135000,990],"hoenn-cascoon":[268,30,90000,660],"hoenn-silcoon":[266,30,90000,660],"hoenn-skitty":[300,30,90000,660],"hoenn-makuhita":[296,30,90000,660],"hoenn-mudkip":[258,15,135000,990],"hoenn-torchic":[255,15,135000,990],"hoenn-treecko":[252,15,135000,990],"hoenn-wynaut":[360,30,90000,660],"hoenn-aron":[304,15,90000,660],"hoenn-sableye":[302,75,96000,704],"hoenn-electrike":[309,30,90000,660],"hoenn-gulpin":[316,30,90000,660],"hoenn-minun":[312,75,96000,704],"hoenn-plusle":[311,75,96000,704],"hoenn-volbeat":[313,75,96000,704],"hoenn-barboach":[339,30,90000,660],"hoenn-illumise":[314,75,96000,704],"hoenn-carvanha":[318,30,90000,660],"hoenn-corphish":[341,30,90000,660],"hoenn-luvdisc":[370,75,90000,660],"hoenn-nosepass":[299,75,90000,660],"hoenn-wailmer":[320,30,90000,660],"hoenn-beautifly":[267,75,96000,704],"hoenn-wingull":[278,30,90000,660],"hoenn-dustox":[269,75,96000,704],"hoenn-spinda":[327,75,90000,660],"hoenn-torkoal":[324,75,96000,704],"hoenn-delcatty":[301,75,96000,704],"hoenn-lunatone":[337,75,96000,704],"hoenn-seviper":[336,75,96000,704],"hoenn-solrock":[338,75,96000,704],"hoenn-zangoose":[335,75,96000,704],"hoenn-anorith":[347,30,90000,660],"hoenn-lileep":[345,30,90000,660],"hoenn-numel":[322,30,90000,660],"hoenn-lombre":[271,30,90000,660],"hoenn-baltoy":[343,30,90000,660],"hoenn-nuzleaf":[274,30,90000,660],"hoenn-swablu":[333,30,90000,660],"hoenn-combusken":[256,30,135000,990],"hoenn-grovyle":[253,30,135000,990],"hoenn-cacnea":[331,30,90000,660],"hoenn-marshtomp":[259,30,135000,990],"hoenn-spoink":[325,30,90000,660],"hoenn-trapinch":[328,15,135000,990],"hoenn-mightyena":[262,75,96000,704],"hoenn-vigoroth":[288,30,135000,990],"hoenn-clamperl":[366,30,90000,660],"hoenn-feebas":[349,30,90000,660],"hoenn-roselia":[315,75,96000,704],"hoenn-kirlia":[281,30,135000,990],"hoenn-linoone":[264,75,96000,704],"hoenn-loudred":[294,30,90000,660],"hoenn-metang":[375,30,135000,990],"hoenn-kecleon":[352,75,96000,704],"hoenn-ninjask":[291,75,96000,704],"hoenn-shedinja":[292,75,90000,660],"hoenn-absol":[359,75,96000,704],"hoenn-shuppet":[353,30,90000,660],"hoenn-tropius":[357,75,96000,704],"hoenn-bagon":[371,15,135000,990],"hoenn-masquerain":[284,75,96000,704],"hoenn-swellow":[277,75,96000,704],"hoenn-castform":[351,75,96000,704],"hoenn-breloom":[286,75,96000,704],"hoenn-duskull":[355,30,90000,660],"hoenn-snorunt":[361,30,90000,660],"hoenn-chimecho":[358,75,96000,704],"hoenn-hariyama":[297,75,96000,704],"hoenn-spheal":[363,15,90000,660],"hoenn-pelipper":[279,75,96000,704],"hoenn-manectric":[310,75,96000,704],"hoenn-swalot":[317,75,96000,704],"hoenn-ludicolo":[272,75,481000,3525],"hoenn-milotic":[350,75,962000,7049],"hoenn-shiftry":[275,75,481000,3525],"hoenn-relicanth":[369,75,481000,3525],"hoenn-crawdaunt":[342,75,96000,704],"hoenn-sharpedo":[319,75,96000,704],"hoenn-shelgon":[372,30,135000,990],"hoenn-gardevoir":[282,75,962000,7049],"hoenn-whiscash":[340,75,96000,704],"hoenn-cacturne":[332,75,96000,704],"hoenn-gorebyss":[368,75,481000,3525],"hoenn-grumpig":[326,75,96000,704],"hoenn-huntail":[367,75,481000,3525],"hoenn-lairon":[305,30,90000,660],"hoenn-sealeo":[364,30,90000,660],"hoenn-camerupt":[323,75,96000,704],"hoenn-altaria":[334,75,481000,3525],"hoenn-mawile":[303,75,96000,704],"hoenn-vibrava":[329,30,135000,990],"hoenn-banette":[354,75,96000,704],"hoenn-claydol":[344,75,481000,3525],"hoenn-dusclops":[356,75,96000,704],"hoenn-medicham":[308,75,96000,704],"hoenn-blaziken":[257,75,962000,7049],"hoenn-sceptile":[254,75,962000,7049],"hoenn-swampert":[260,75,962000,7049],"hoenn-armaldo":[348,75,481000,3525],"hoenn-cradily":[346,75,481000,3525],"hoenn-exploud":[295,75,481000,3525],"hoenn-slaking":[289,75,962000,7049],"hoenn-wailord":[321,75,481000,3525],"hoenn-aggron":[306,75,481000,3525],"hoenn-glalie":[362,75,481000,3525],"hoenn-walrein":[365,75,481000,3525],"hoenn-flygon":[330,75,962000,7049],"hoenn-metagross":[376,75,962000,7049],"hoenn-salamence":[373,75,962000,7049],"kanto-pidgey":[16,5,30,1],"kanto-rattata":[19,5,30,1],"kanto-caterpie":[10,5,30,1],"kanto-mankey-route22":[56,5,90,2],"kanto-spearow-route22":[21,5,60,2],"kanto-weedle":[13,5,30,1],"kanto-kakuna":[14,8,140,2],"kanto-fish-route22":[118,6,130,2],"kanto-fish-viridian":[60,6,130,2],"kanto-metapod":[11,8,140,2],"kanto-geodude":[74,6,130,2],"kanto-paras":[46,9,260,3],"kanto-horsea":[116,9,260,3],"kanto-krabby":[98,9,260,3],"kanto-magikarp":[129,7,110,2],"kanto-psyduck":[54,15,540,5],"kanto-seel":[86,9,260,3],"kanto-slowpoke":[79,15,540,5],"kanto-tentacool":[72,9,260,3],"kanto-abra":[63,11,360,4],"kanto-drowzee":[96,19,1100,9],"kanto-eevee":[133,19,2500,19],"kanto-ekans":[23,13,450,4],"kanto-spearow":[21,9,170,2],"kanto-diglett":[50,10,210,3],"kanto-pikachu":[25,10,700,6],"kanto-zubat":[41,10,210,3],"kanto-beedrill":[15,19,2500,19],"kanto-butterfree":[12,19,2500,19],"kanto-meowth":[52,13,450,4],"kanto-nidoran-f":[29,11,240,3],"kanto-nidoran-m":[32,11,240,3],"kanto-onix":[95,34,17000,125],"kanto-bellsprout":[69,9,260,3],"kanto-oddish":[43,9,260,3],"kanto-farfetchd":[83,21,1600,13],"kanto-machop":[66,19,1100,9],"kanto-cubone":[104,17,800,7],"kanto-growlithe":[58,13,450,4],"kanto-mankey":[56,13,450,4],"kanto-sandshrew":[27,19,1100,9],"kanto-vulpix":[37,13,450,4],"kanto-clefairy":[35,14,1100,9],"kanto-jigglypuff":[39,14,1100,9],"kanto-voltorb":[100,13,450,4],"kanto-dratini":[147,24,5300,40],"kanto-shellder":[90,19,1100,9],"kanto-kadabra":[64,30,12000,89],"kanto-nidorina":[30,19,2500,19],"kanto-nidorino":[33,19,2500,19],"kanto-tangela":[114,24,5300,40],"kanto-doduo":[84,13,450,4],"kanto-gastly-tower":[92,17,800,7],"kanto-lickitung":[108,19,2500,19],"kanto-pidgeotto":[17,19,2500,19],"kanto-magnemite":[81,17,800,7],"kanto-venonat":[48,17,800,7],"kanto-chansey":[113,32,15000,111],"kanto-exeggcute":[102,19,1100,9],"kanto-fearow":[22,34,17000,125],"kanto-fish-gyarados":[130,41,290000,2125],"kanto-hitmonchan":[107,32,15000,111],"kanto-hitmonlee":[106,32,15000,111],"kanto-raticate":[20,24,5300,40],"kanto-fish-seaking":[119,24,5300,40],"kanto-fish-staryu":[120,15,540,5],"kanto-gloom":[44,24,5300,40],"kanto-pinsir":[127,32,73000,536],"kanto-rhyhorn":[111,26,3100,24],"kanto-scyther":[123,41,145000,1063],"kanto-weepinbell":[70,15,1200,10],"kanto-arbok":[24,24,5300,40],"kanto-golbat":[42,28,9200,68],"kanto-jolteon":[135,41,290000,2125],"kanto-kangaskhan":[115,41,145000,1063],"kanto-sandslash":[28,34,17000,125],"kanto-tauros":[128,28,46000,338],"kanto-vaporeon":[134,41,145000,1063],"kanto-bulbasaur":[1,21,3500,27],"kanto-charmander":[4,21,3500,27],"kanto-ivysaur":[2,30,12000,89],"kanto-squirtle":[7,21,3500,27],"kanto-grimer":[88,21,1600,13],"kanto-koffing":[109,24,2400,18],"kanto-parasect":[47,26,7000,52],"kanto-charmeleon":[5,30,12000,89],"kanto-graveler":[75,24,5300,40],"kanto-haunter":[93,24,5300,40],"kanto-kabuto":[140,23,2100,16],"kanto-omanyte":[138,23,2100,16],"kanto-poliwhirl":[61,24,5300,40],"kanto-wartortle":[8,30,12000,89],"kanto-clefable":[36,26,7000,52],"kanto-dugtrio":[51,26,7000,52],"kanto-raichu":[26,34,17000,125],"kanto-wigglytuff":[40,24,5300,40],"kanto-machoke":[67,34,17000,125],"kanto-kingler":[99,23,4600,35],"kanto-marowak":[105,34,17000,125],"kanto-nidoking":[34,38,118000,865],"kanto-nidoqueen":[31,38,118000,865],"kanto-persian":[53,26,7000,52],"kanto-ponyta":[77,30,12000,89],"kanto-primeape":[57,28,9200,68],"kanto-dragonair":[148,38,24000,177],"kanto-electabuzz":[125,41,145000,1063],"kanto-electrode":[101,26,35000,257],"kanto-jynx":[124,26,7000,52],"kanto-magneton":[82,26,7000,52],"kanto-mr-mime":[122,36,20000,147],"kanto-dodrio":[85,26,7000,52],"kanto-venomoth":[49,26,7000,52],"kanto-seadra":[117,30,12000,89],"kanto-tentacruel":[73,36,102000,748],"kanto-seaking":[119,28,9200,68],"kanto-victreebel":[71,34,87000,638],"kanto-vileplume":[45,30,60000,440],"kanto-dewgong":[87,30,12000,89],"kanto-venusaur":[3,41,290000,2125],"kanto-golduck":[55,30,60000,440],"kanto-weezing":[110,30,60000,440],"kanto-pidgeot":[18,36,20000,147],"kanto-hypno":[97,38,118000,865],"kanto-slowbro":[80,34,87000,638],"kanto-blastoise":[9,41,290000,2125],"kanto-charizard":[6,41,290000,2125],"kanto-machamp":[68,34,87000,638],"kanto-flareon":[136,41,145000,1063],"kanto-magmar":[126,41,145000,1063],"kanto-ninetales":[38,34,87000,638],"kanto-poliwrath":[62,38,118000,865],"kanto-kabutops":[141,45,174000,1276],"kanto-muk":[89,38,118000,865],"kanto-omastar":[139,45,174000,1276],"kanto-rapidash":[78,34,87000,638],"kanto-cloyster":[91,41,145000,1063],"kanto-exeggutor":[103,41,145000,1063],"kanto-lapras":[131,49,207000,1517],"kanto-starmie":[121,41,290000,2125],"kanto-alakazam":[65,41,290000,2125],"kanto-arcanine":[59,49,413000,3027],"kanto-golem":[76,49,207000,1517],"kanto-snorlax":[143,49,413000,3027],"kanto-gengar":[94,45,349000,2558],"kanto-rhydon":[112,49,207000,1517],"kanto-aerodactyl":[142,50,184200000,1349451],"kanto-dragonite":[149,50,430000,3151],"johto-phanpy":[231,30,45000,331],"johto-teddiursa":[216,30,45000,331],"johto-dunsparce":[206,65,72000,528],"johto-sentret":[161,30,45000,331],"johto-hoppip":[187,15,45000,331],"johto-hoothoot":[163,30,45000,331],"johto-unown":[201,65,45000,331],"johto-cleffa":[173,15,45000,331],"johto-igglybuff":[174,15,45000,331],"johto-mareep":[179,15,45000,331],"johto-pichu":[172,15,45000,331],"johto-slugma":[218,30,45000,331],"johto-togepi":[175,30,45000,331],"johto-tyrogue":[236,30,45000,331],"johto-ledyba":[165,30,45000,331],"johto-spinarak":[167,30,45000,331],"johto-larvitar":[246,15,70000,514],"johto-cyndaquil":[155,15,70000,514],"johto-remoraid":[223,30,45000,331],"johto-smoochum":[238,30,45000,331],"johto-aipom":[190,65,45000,331],"johto-heracross":[214,65,724000,5305],"johto-pineco":[204,30,45000,331],"johto-chikorita":[152,15,70000,514],"johto-snubbull":[209,30,45000,331],"johto-totodile":[158,15,70000,514],"johto-yanma":[193,65,72000,528],"johto-houndour":[228,30,45000,331],"johto-miltank":[241,65,362000,2653],"johto-stantler":[234,65,72000,528],"johto-sunkern":[191,30,45000,331],"johto-shuckle":[213,65,72000,528],"johto-wooper":[194,30,45000,331],"johto-marill":[183,30,45000,331],"johto-steelix":[208,65,362000,2653],"johto-elekid":[239,30,45000,331],"johto-magby":[240,30,45000,331],"johto-quilava":[156,30,70000,514],"johto-togetic":[176,65,72000,528],"johto-flaaffy":[180,30,45000,331],"johto-furret":[162,65,72000,528],"johto-mantine":[226,65,72000,528],"johto-wobbuffet":[202,65,72000,528],"johto-bayleef":[153,30,70000,514],"johto-natu":[177,30,45000,331],"johto-smeargle":[235,65,45000,331],"johto-skiploom":[188,30,45000,331],"johto-sunflora":[192,65,72000,528],"johto-croconaw":[159,30,70000,514],"johto-ledian":[166,65,72000,528],"johto-azumarill":[184,65,72000,528],"johto-chinchou":[170,30,45000,331],"johto-delibird":[225,65,45000,331],"johto-sneasel":[215,65,72000,528],"johto-swinub":[220,30,45000,331],"johto-gligar":[207,65,72000,528],"johto-corsola":[222,65,72000,528],"johto-hitmontop":[237,65,72000,528],"johto-noctowl":[164,65,72000,528],"johto-quagsire":[195,65,72000,528],"johto-espeon":[196,65,724000,5305],"johto-murkrow":[198,65,72000,528],"johto-umbreon":[197,65,362000,2653],"johto-ariados":[168,65,72000,528],"johto-skarmory":[227,65,72000,528],"johto-sudowoodo":[185,65,72000,528],"johto-granbull":[210,65,72000,528],"johto-slowking":[199,65,362000,2653],"johto-octillery":[224,65,362000,2653],"johto-houndoom":[229,65,362000,2653],"johto-xatu":[178,65,72000,528],"johto-donphan":[232,65,362000,2653],"johto-misdreavus":[200,65,72000,528],"johto-lanturn":[171,65,72000,528],"johto-jumpluff":[189,65,72000,528],"johto-girafarig":[203,65,72000,528],"johto-pupitar":[247,30,70000,514],"johto-forretress":[205,65,72000,528],"johto-ursaring":[217,65,362000,2653],"johto-ampharos":[181,65,362000,2653],"johto-feraligatr":[160,65,724000,5305],"johto-porygon2":[233,65,362000,2653],"johto-piloswine":[221,65,72000,528],"johto-bellossom":[182,65,362000,2653],"johto-meganium":[154,65,724000,5305],"johto-qwilfish":[211,65,72000,528],"johto-crobat":[169,65,724000,5305],"johto-typhlosion":[157,65,724000,5305],"johto-magcargo":[219,65,72000,528],"johto-politoed":[186,65,362000,2653],"johto-blissey":[242,65,362000,2653],"johto-kingdra":[230,65,724000,5305],"johto-scizor":[212,65,724000,5305],"johto-tyranitar":[248,65,724000,5305],"outland-east":[208,75,481000,3525],"outland-north":[154,75,962000,7049],"outland-south":[157,75,962000,7049],"outland-feraligatr":[160,75,962000,7049],"outland-blastoise":[9,75,962000,7049],"outland-gyarados":[130,75,962000,7049],"outland-mantine":[226,75,96000,704],"outland-pinsir":[127,75,481000,3525],"outland-scyther":[123,75,481000,3525],"outland-heracross":[214,75,962000,7049],"outland-parasect":[47,75,96000,704],"outland-girafarig":[203,75,96000,704],"outland-xatu":[178,75,96000,704],"outland-alakazam":[65,75,962000,7049],"outland-hypno":[97,75,481000,3525],"outland-meganium":[154,75,962000,7049],"outland-venusaur":[3,75,962000,7049],"outland-remoraid":[223,75,45000,331],"outland-octillery":[224,75,481000,3525],"outland-corsola":[222,75,96000,704],"outland-seadra":[117,75,96000,704],"outland-kingdra":[230,75,962000,7049],"outland-charmeleon":[5,75,96000,704],"outland-magby":[240,75,45000,331],"outland-magmar":[126,75,481000,3525],"outland-arcanine":[59,75,962000,7049],"outland-charizard":[6,75,962000,7049],"outland-magnemite":[81,75,43000,316],"outland-magneton":[82,75,96000,704],"outland-electrode":[101,75,481000,3525],"outland-elekid":[239,75,45000,331],"outland-electabuzz":[125,75,481000,3525],"outland-golem":[76,75,481000,3525],"outland-rhydon":[112,75,481000,3525],"outland-pupitar":[247,75,96000,704],"outland-steelix":[208,75,481000,3525],"outland-gengar":[94,75,962000,7049],"outland-misdreavus":[200,75,96000,704],"outland-murkrow":[198,75,96000,704],"outland-hitmonchan":[107,75,96000,704],"outland-hitmonlee":[106,75,96000,704],"outland-hitmontop":[237,75,96000,704],"outland-nidoking":[34,75,481000,3525],"outland-nidoqueen":[31,75,481000,3525],"outland-donphan":[232,75,481000,3525],"outland-sandslash":[28,75,96000,704],"outland-marowak":[105,75,96000,704],"outland-skarmory":[227,75,96000,704],"outland-noctowl":[164,75,96000,704],"outland-pidgeot":[18,75,96000,704],"outland-raichu":[26,75,96000,704],"outland-ampharos":[181,75,481000,3525],"outland-miltank":[241,75,481000,3525],"outland-wigglytuff":[40,75,96000,704],"outland-granbull":[210,75,96000,704],"outland-typhlosion":[157,75,962000,7049],"outland-piloswine":[221,75,96000,704],"outland-jynx":[124,75,96000,704],"outland-dewgong":[87,75,96000,704],"outland-cloyster":[91,75,481000,3525],"outland-dragonair":[148,75,96000,704],"outland-crobat":[169,75,962000,7049],"frontier-300-normal":[217,50,215000,1576],"frontier-300-fire":[126,50,215000,1576],"frontier-300-water":[319,50,90000,660],"frontier-300-grass":[103,50,215000,1576],"frontier-300-electric":[125,50,215000,1576],"frontier-300-ice":[124,50,43000,316],"frontier-300-fighting":[67,50,43000,316],"frontier-300-poison":[34,50,215000,1576],"frontier-300-ground":[75,50,43000,316],"frontier-300-flying":[123,50,215000,1576],"frontier-300-psychic":[64,50,43000,316],"frontier-300-bug":[205,50,45000,331],"frontier-300-rock":[247,50,70000,514],"frontier-300-ghost":[93,50,43000,316],"frontier-300-dragon":[372,50,135000,990],"frontier-300-dark":[359,50,90000,660],"frontier-300-steel":[375,50,135000,990],"frontier-300-fairy":[184,50,45000,331],"frontier-320-normal":[264,50,90000,660],"frontier-320-fire":[157,50,430000,3151],"frontier-320-water":[171,50,45000,331],"frontier-320-grass":[272,50,215000,1576],"frontier-320-electric":[82,50,43000,316],"frontier-320-ice":[91,50,215000,1576],"frontier-320-fighting":[237,50,45000,331],"frontier-320-poison":[89,50,215000,1576],"frontier-320-ground":[51,50,43000,316],"frontier-320-flying":[85,50,43000,316],"frontier-320-psychic":[80,50,215000,1576],"frontier-320-bug":[49,50,43000,316],"frontier-320-rock":[141,50,215000,1576],"frontier-320-ghost":[200,50,45000,331],"frontier-320-dragon":[334,50,215000,1576],"frontier-320-dark":[332,50,90000,660],"frontier-320-steel":[205,50,45000,331],"frontier-320-fairy":[210,50,45000,331],"frontier-340-normal":[335,50,90000,660],"frontier-340-fire":[38,50,215000,1576],"frontier-340-water":[134,50,215000,1576],"frontier-340-grass":[71,50,215000,1576],"frontier-340-electric":[310,50,90000,660],"frontier-340-ice":[362,50,215000,1576],"frontier-340-fighting":[286,50,90000,660],"frontier-340-poison":[110,50,215000,1576],"frontier-340-ground":[195,50,45000,331],"frontier-340-flying":[227,50,45000,331],"frontier-340-psychic":[65,50,430000,3151],"frontier-340-bug":[127,50,215000,1576],"frontier-340-rock":[139,50,215000,1576],"frontier-340-ghost":[354,50,90000,660],"frontier-340-dragon":[330,50,430000,3151],"frontier-340-dark":[319,50,90000,660],"frontier-340-steel":[208,50,215000,1576],"frontier-340-fairy":[184,50,45000,331],"frontier-360-normal":[128,50,215000,1576],"frontier-360-fire":[257,50,430000,3151],"frontier-360-water":[260,50,430000,3151],"frontier-360-grass":[154,50,430000,3151],"frontier-360-electric":[26,50,43000,316],"frontier-360-ice":[365,50,215000,1576],"frontier-360-fighting":[297,50,90000,660],"frontier-360-poison":[169,50,430000,3151],"frontier-360-ground":[112,50,215000,1576],"frontier-360-flying":[130,50,430000,3151],"frontier-360-psychic":[121,50,430000,3151],"frontier-360-bug":[214,50,430000,3151],"frontier-360-rock":[306,50,215000,1576],"frontier-360-ghost":[356,50,90000,660],"frontier-360-dragon":[230,50,430000,3151],"frontier-360-dark":[229,50,215000,1576],"frontier-360-steel":[82,50,43000,316],"frontier-360-fairy":[36,50,43000,316],"frontier-380-normal":[143,50,430000,3151],"frontier-380-fire":[59,50,430000,3151],"frontier-380-water":[350,50,430000,3151],"frontier-380-grass":[254,50,430000,3151],"frontier-380-electric":[181,50,215000,1576],"frontier-380-ice":[131,50,215000,1576],"frontier-380-fighting":[68,50,215000,1576],"frontier-380-poison":[3,50,430000,3151],"frontier-380-ground":[232,50,215000,1576],"frontier-380-flying":[142,50,184200000,1349451],"frontier-380-psychic":[196,50,430000,3151],"frontier-380-bug":[212,50,430000,3151],"frontier-380-rock":[248,50,430000,3151],"frontier-380-ghost":[94,50,430000,3151],"frontier-380-dragon":[373,50,430000,3151],"frontier-380-dark":[197,50,215000,1576],"frontier-380-steel":[376,50,430000,3151],"frontier-380-fairy":[282,50,430000,3151],"orre-venusaur-mega":[3,90,1381000,10118],"orre-sceptile-mega":[254,90,1381000,10118],"orre-beedrill-mega":[15,90,138000,1012],"orre-pinsir-mega":[127,90,690000,5056],"orre-scizor-mega":[212,90,1381000,10118],"orre-blastoise-mega":[9,90,1381000,10118],"orre-swampert-mega":[260,90,1381000,10118],"orre-gyarados-mega":[130,90,1381000,10118],"orre-sharpedo-mega":[319,90,138000,1012],"orre-slowbro-mega":[80,90,690000,5056],"orre-tyranitar-mega":[248,90,1381000,10118],"orre-aggron-mega":[306,90,690000,5056],"orre-steelix-mega":[208,90,690000,5056],"orre-camerupt-mega":[323,90,138000,1012],"orre-ampharos-mega":[181,90,690000,5056],"orre-manectric-mega":[310,90,138000,1012],"orre-metagross-mega":[376,90,1381000,10118],"orre-glalie-mega":[362,90,690000,5056],"orre-sableye-mega":[302,90,138000,1012],"orre-mawile-mega":[303,90,138000,1012],"orre-absol-mega":[359,90,138000,1012],"orre-alakazam-mega":[65,90,1381000,10118],"orre-gardevoir-mega":[282,90,1381000,10118],"orre-charizard-mega-x":[6,90,1381000,10118],"orre-charizard-mega-y":[6,90,1381000,10118],"orre-blaziken-mega":[257,90,1381000,10118],"orre-medicham-mega":[308,90,138000,1012],"orre-heracross-mega":[214,90,1381000,10118],"orre-kangaskhan-mega":[115,90,690000,5056],"orre-gengar-mega":[94,90,1381000,10118],"orre-banette-mega":[354,90,138000,1012],"orre-houndoom-mega":[229,90,690000,5056],"orre-aerodactyl-mega":[142,90,184200000,1349451],"orre-salamence-mega":[373,90,1381000,10118],"orre-altaria-mega":[334,90,690000,5056],"orre-pidgeot-mega":[18,90,138000,1012],"nightmare-scizor":[212,90,1381000,10118],"nightmare-sceptile":[254,90,1381000,10118],"nightmare-crobat":[169,90,1381000,10118],"nightmare-nidoking":[34,90,690000,5056],"nightmare-gengar":[94,90,1381000,10118],"nightmare-dusclops":[356,90,138000,1012],"nightmare-absol":[359,90,138000,1012],"nightmare-umbreon":[197,90,690000,5056],"nightmare-alakazam":[65,90,1381000,10118],"nightmare-espeon":[196,90,1381000,10118],"nightmare-ampharos":[181,90,690000,5056],"nightmare-jolteon":[135,90,1381000,10118],"nightmare-charizard":[6,90,1381000,10118],"nightmare-ninetales":[38,90,690000,5056],"nightmare-houndoom":[229,90,690000,5056],"nightmare-mightyena":[262,90,138000,1012],"nightmare-gyarados":[130,90,1381000,10118],"nightmare-milotic":[350,90,1381000,10118],"nightmare-lapras":[131,90,690000,5056],"nightmare-kingdra":[230,90,1381000,10118],"nightmare-swampert":[260,90,1381000,10118],"nightmare-vaporeon":[134,90,690000,5056],"nightmare-dragonite":[149,90,1381000,10118],"nightmare-salamence":[373,90,1381000,10118],"nightmare-flygon":[330,90,1381000,10118],"nightmare-dragonair":[148,90,138000,1012],"nightmare-tyranitar":[248,90,1381000,10118],"nightmare-steelix":[208,90,690000,5056],"nightmare-aerodactyl":[142,90,184200000,1349451],"nightmare-metagross":[376,90,1381000,10118],"castelo-viridian":[137,50,20592000,150858],"castelo-cerulean":[137,50,20592000,150858],"castelo-pewter":[137,50,20592000,150858],"castelo-vermilion":[137,50,20592000,150858],"castelo-celadon":[137,50,20592000,150858],"castelo-fuchsia":[137,50,20592000,150858],"castelo-saffron":[137,50,20592000,150858],"castelo-cinnabar":[137,50,20592000,150858],"castelo-viridian-campo":[351,50,90000,660],"castelo-cerulean-campo":[235,50,45000,331],"castelo-pewter-campo":[327,50,90000,660],"castelo-vermilion-campo":[83,50,19000,140],"castelo-celadon-campo":[137,50,20592000,150858],"castelo-fuchsia-campo":[335,50,90000,660],"castelo-saffron-campo":[201,50,45000,331],"castelo-cinnabar-campo":[132,50,19000,140]}} /* CAPTURE_DATA_END */;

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
    // Legendary and mythical Pokémon from generations 1–3.
    const LEGENDARY_DEX = new Set([
      144, 145, 146, 150, 151, 243, 244, 245, 249, 250, 251,
      377, 378, 379, 380, 381, 382, 383, 384, 385, 386,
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

    function captureMargin(now = Date.now()) {
      const schedule = CAPTURE.profitSchedule;
      if (!schedule) return 0;
      const day = Math.floor((now - (Date.parse(`${schedule.start}T00:00:00Z`) + 3 * 3600e3)) / 864e5);
      const value = schedule.from + schedule.stepPerDay * Math.max(0, day);
      return Math.min(Math.max(schedule.from, schedule.to), Math.max(Math.min(schedule.from, schedule.to), value));
    }

    function createCaptureSegment(huntId, level, price, name, precomputedAverage, variant = 'row') {
      const ultra = CAPTURE.ultraBallValue;
      const average = precomputedAverage ?? Math.max(1, Math.round(price / (1 + captureMargin()) / ultra));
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
    const HUNT_PAGE = 'https://keter45.github.io/pokeafk-tools/tierlist.html';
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
      const trainerNode = hud?.querySelector('.hud-trainer-level');
      const trainer = (trainerNode?.getAttribute('aria-label') ?? trainerNode?.textContent)?.match(/\d+/)?.[0];
      if (trainer) params.set('trainer', trainer);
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
      const trainerNode = hud?.querySelector('.hud-trainer-level');
      const trainer = (trainerNode?.getAttribute('aria-label') ?? trainerNode?.textContent)?.match(/\d+/)?.[0];
      const { ivs, nature, stats, moves } = leagueObservedPokemon(hud, mon.dataset.mcMon, { dex, level, shiny });
      const params = new URLSearchParams({ dex, lv: level, shiny: shiny ? '1' : '0', src: 'cacas' });
      if (trainer) params.set('trainer', trainer);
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
    const OFFER_LIST = '.mk-offers, .mk-lrs';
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
        const label = stat.querySelector('small')?.textContent.trim().toUpperCase();
        const value = stat.querySelector('b')?.textContent.trim();
        const key = STAT_KEYS.get(label);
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
            <p>A nota Hunt combina XP e ₽ por hora nas hunts até o Nv. 300, em 11 faixas de 25 níveis. A simulação considera área, recarga, Velocidade e dano recebido. Hunts que passam dos limites de golpes por abate ou perda de vida valem zero. Cada faixa compara os melhores rendimentos viáveis de XP e ₽ com o que seria possível no ritmo máximo de aparição. Os ₽ incluem loot e lucro das capturas vendidas ao balconista. “Caçar contra” mostra os tipos de alvos das melhores hunts. O selo “Geral” é a média das notas de Hunt, Boss e Competitivo.</p>
          </details>
          <details data-rank-help="boss" hidden>
            <summary>Como a nota de boss é calculada</summary>
            <p>Dano por segundo contra um alvo só, com muita vida e sem vantagem de tipo (raid Gigantamax, Invasão Lendária): 120 s como o AUTO, sem área. Reforços como Swords Dance e Calm Mind contam muito, porque a luta é longa. A nota 100 é a espécie normal com mais dano por segundo.</p>
          </details>
          <details data-rank-help="pvp" hidden>
            <summary>Como a nota competitiva é calculada</summary>
            <p>Simula duelos de até 180 s contra um atacante físico e um especial de referência, com as regras do jogo e o AUTO da Ranqueada: reforços e reduções de atributo usados uma vez e repetidos quando acabam, sono, paralisia, queimadura, veneno, confusão, recargas de batalha e até 4 curas. No PvP os jogadores desviam: golpes que marcam o chão (projétil, feixe, investida, cone, círculo, área, salto) erram mais quanto maior o tempo de preparo (nada abaixo de 0,4 s, até 70% com aviso longo); corpo a corpo e golpes que seguem o alvo nunca erram por isso. Enquanto prepara um golpe, o Pokémon fica parado e não desvia dos ataques do oponente. Velocidade e reforços como Agility encurtam o intervalo entre golpes. Cobertura de tipos e resistências também contam. 80% da nota vem do duelo e 20% da referência competitiva da Gen 3 (tiers e sets da Smogon e do Pokémon Showdown). Essa referência é reduzida quando o set da Smogon depende de golpes que a espécie não aprende por nível.</p>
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
                <th scope="col">IVs prioritários</th><th scope="col">Golpes recomendados</th><th scope="col" data-gen3-col>Gen 3</th>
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
        #pafk-market-filters .pafk-tier-sort { display: flex; flex-wrap: wrap; align-items: center; gap: 6px 12px; padding: 0 12px 10px; }
        #pafk-market-filters .pafk-tier-sort label { display: inline-flex; align-items: center; gap: 8px; font-weight: 700; }
        #pafk-market-filters .pafk-tier-sort [role="status"] { color: #465982; font-variant-numeric: tabular-nums; }
        .mk-main[data-pafk-sorted] :is(.mk-sptable, .mk-grid, .mk-pager):not([data-pafk], [data-pafk] *) { display: none !important; }
        #pafk-tier-sorted .pafk-sort-group {
          grid-column: 1 / -1; display: flex; align-items: center; gap: 8px;
          margin: 10px 0 4px; padding: 6px 10px; border-radius: 8px;
          background: #eef4ff; color: #152964; font-weight: 800;
        }
        #pafk-tier-sorted .pafk-sort-group[hidden] { display: none; }
        #pafk-tier-sorted .pafk-sort-group .${TIER_BADGE} { margin: 0; font-size: 14px; }
        #pafk-tier-sorted .pafk-sort-group small { margin-inline-start: auto; color: #465982; font-weight: 600; }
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
      `;
      document.head.append(style);
    }

    // ==== src/market/state.js ====
    // Estado do painel do mercado e resultado dos filtros.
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

    // ==== src/market/tier-sort.js ====
    // Helpers shared by the market modules. The tier sort that walked the market pages was removed
    // in 2.0.0: the game now blocks clicks sent by scripts and reports them (see AGENTS.md).
    const SPECIES_ROWS = '.mk-sptable .mk-itr.mk-spr, .mk-grid > article.mk-sp';

    const marketMain = () => document.querySelector('.mk > .mk-main');
    const currentPage = main => {
      const current = main.querySelector('.mk-pager .mk-pg[aria-current="page"]');
      return current ? Number(current.textContent) - 1 : 0;
    };

    function waitFor(test, timeout = 8000) {
      return new Promise(resolve => {
        const started = performance.now();
        const check = () => {
          if (test()) return resolve(true);
          if (performance.now() - started > timeout) return resolve(false);
          setTimeout(check, 120);
        };
        check();
      });
    }

    // ==== src/tiers/nature-tips.js ====
    // Pedido do usuário: o nome da natureza nos cartões do jogo (PC `.pcx-nat`, troca `.t5-mini-nat`,
    // bolsa `.bag-nat`) tem só title="Natureza". O title passa a dizer o que ela faz.
    // Each element is handled once: the new title no longer matches the selector.
    function natureTip(nature) {
      const effect = NATURE_EFFECTS.get(nature);
      if (!effect) return '';
      if (effect.up === effect.down) return `Natureza ${nature}: neutra, não muda nenhum atributo`;
      return `Natureza ${nature}: +10% ${STAT_LABELS.get(effect.up)}, −10% ${STAT_LABELS.get(effect.down)}`;
    }

    function decorateNatures() {
      for (const element of document.querySelectorAll('[title="Natureza"]')) {
        const tip = natureTip(element.textContent.trim());
        if (tip) element.title = tip;
      }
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
    const POT_IV_LABELS = { hp: 'HP', atk: 'ATQ', spa: 'AT.E', spe: 'VEL' };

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
        const stat = STAT_KEYS.get(cell.querySelector('small')?.textContent.trim());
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

    function decoratePcCard(card, mode) {
      const stamp = `${mode}:${potRules.main}-${potRules.hp}-${potRules.spe}-${potRules.tier}:`;
      if (card.getAttribute(POT_ATTR)?.startsWith(stamp)) return;
      card.querySelectorAll('.pafk-pot-iv').forEach(cell => cell.classList.remove('pafk-pot-iv', 'is-low'));
      card.querySelector(':scope .pafk-pot-tag')?.remove();
      card.querySelector('.pcx-nat')?.classList.remove('pafk-pot-nat', 'is-down');
      // The game's own title is kept aside so a mode change does not stack two explanations.
      if (!card.hasAttribute('data-pafk-title')) card.setAttribute('data-pafk-title', card.title);
      card.title = card.getAttribute('data-pafk-title');
      const result = evaluatePotential(card, mode);
      if (!result) {
        card.setAttribute(POT_ATTR, `${stamp}unknown`);
        return;
      }
      card.setAttribute(POT_ATTR, `${stamp}${result.ok ? 'yes' : 'no'}`);
      const natureCell = card.querySelector('.pcx-nat');
      if (natureCell && result.natureFit) {
        natureCell.classList.add('pafk-pot-nat');
        natureCell.classList.toggle('is-down', result.natureFit === 'down');
      }
      // Pedido do usuário: em todos os cartões, os 3 IVs que contam têm borda verde (atinge o mínimo)
      // ou vermelha (abaixo do mínimo), e o motivo vai no title.
      const wanted = new Map(result.checks.map(check => [POT_IV_LABELS[check.stat], check]));
      for (const cell of card.querySelectorAll('.pcx-ivc')) {
        const check = wanted.get(cell.querySelector('small')?.textContent.trim());
        if (check) cell.classList.add('pafk-pot-iv', ...(check.ok ? [] : ['is-low']));
      }
      card.title = `${card.getAttribute('data-pafk-title')} · ${potTitle(result, mode)}`;
      if (!result.ok) return;
      // Nada em cima da foto, só uma tag pequena ao lado do nome.
      const tag = document.createElement('span');
      tag.className = 'pafk-pot-tag';
      tag.dataset.pafk = '';
      tag.textContent = 'POT';
      tag.setAttribute('aria-label', 'Tem potencial');
      card.querySelector('.pcx-top')?.append(tag);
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
        .pafk-pot button:disabled { opacity: .55; cursor: default; }
        .pafk-pot button[hidden], .pafk-pot .pafk-pot-body[hidden] { display: none; }
        .pafk-pot .pafk-pot-body { display: inline-flex; flex-wrap: wrap; align-items: center; gap: 6px; }
        .pafk-pot .pafk-pot-open { min-height: 28px; padding: 2px 10px; box-shadow: none; border-width: 1px; }
        .pafk-pot .pafk-pot-toggle[aria-pressed="true"] { background: #ffd34d; color: #5a3b00; }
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
    const MARKET_POT_ATTR = 'data-pafk-pot';

    function decorateMarketOffer(row, mode) {
      const stamp = `${mode}:${potRules.main}-${potRules.hp}-${potRules.spe}-${potRules.tier}:`;
      if (row.getAttribute(MARKET_POT_ATTR)?.startsWith(stamp)) return;
      row.querySelectorAll('.pafk-pot-iv').forEach(cell => cell.classList.remove('pafk-pot-iv', 'is-low'));
      row.querySelectorAll('.pafk-pot-tag').forEach(tag => tag.remove());
      row.querySelectorAll('.pafk-pot-nat').forEach(cell => cell.classList.remove('pafk-pot-nat', 'is-down'));
      if (!row.hasAttribute('data-pafk-title')) row.setAttribute('data-pafk-title', row.title);
      row.title = row.getAttribute('data-pafk-title');

      const sprite = potentialSprite(row.querySelector('img.mk-front'));
      const dex = row.querySelector('[data-species]')?.dataset.species ?? sprite?.[1];
      const tierCell = row.querySelector('.mk-tier');
      const tier = Number(tierCell?.textContent.trim().match(/^Tier\s+([1-5])$/i)?.[1]);
      const result = assessPotential({ profile: potentialProfile(dex, sprite, mode), ...readOffer(row), tier }, mode);
      if (!result) {
        row.setAttribute(MARKET_POT_ATTR, `${stamp}unknown`);
        return;
      }
      row.setAttribute(MARKET_POT_ATTR, `${stamp}${result.ok ? 'yes' : 'no'}`);

      const wanted = new Map(result.checks.map(check => [POT_IV_LABELS[check.stat], check]));
      for (const cell of row.querySelector('.mk-ivs')?.children ?? []) {
        const check = wanted.get(cell.querySelector('small')?.textContent.trim().toUpperCase());
        if (check) cell.classList.add('pafk-pot-iv', ...(check.ok ? [] : ['is-low']));
      }
      const natureCell = row.querySelector('.mk-lr-nature, :scope > .mk-offer-who > small');
      if (natureCell && result.natureFit) {
        natureCell.classList.add('pafk-pot-nat');
        natureCell.classList.toggle('is-down', result.natureFit === 'down');
      }
      row.title = [row.getAttribute('data-pafk-title'), potTitle(result, mode)].filter(Boolean).join(' · ');
      if (!result.ok || !tierCell) return;
      const tag = document.createElement('span');
      tag.className = 'pafk-pot-tag';
      tag.dataset.pafk = '';
      tag.textContent = 'POT';
      tag.setAttribute('aria-label', 'Tem potencial');
      tierCell.after(tag);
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
    const LEAGUE_EXPORT_PC = '.t5-pc [data-pc-zone] .t5-mon.pcx[data-pc]';
    const LEAGUE_STORE_PREFIX = 'liga:';
    const LEAGUE_STORE_PING = 'liga-at';
    const COTACAO_STORE_KEY = 'cotacao';
    const COTACAO_STORE_PING = 'cotacao-at';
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
    const leagueExportAccount = hud => leagueExportText(hud, '.hud-trainer-name [translate="no"]')
      ?? leagueExportText(hud, '.hud-trainer-name');
    const leagueExportXp = node => leagueExportInt(node?.title.match(/XP total:\s*([\d.]+)/i)?.[1]);
    const leagueSameObservedMon = (a, b) => a.dex === b.dex && a.level === b.level && a.shiny === b.shiny;
    
    function leagueExportCard(card) {
      const asset = card.querySelector('.pcx-spr')?.getAttribute('src') ?? '';
      const dex = Number(asset.match(/\/assets\/mon\/(?:icon|front)\/(\d+)/)?.[1]);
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
        for (const node of gyms.querySelectorAll('.gy-region[data-gyr]')) {
          const region = node.dataset.gyr;
          if (!leagueExportNames.includes(region)) continue;
          const row = cache.progress[region] ??= {};
          const label = leagueExportText(node, '.gy-region-t small') ?? '';
          if (/Hall da Fama/i.test(label)) row.won = true;
          // Other regions only show how many badges they have; the gyms are won in order.
          const count = leagueExportInt(leagueExportText(node, '.gy-region-n'));
          if (count !== undefined && count <= 8 && row.badges?.length !== count) row.badges = Array.from({ length: count }, (_, i) => i + 1);
          if (node.getAttribute('aria-pressed') !== 'true') continue;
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
      const trainerNode = hud.querySelector('.hud-trainer-level');
      const trainer = leagueExportInt(trainerNode?.getAttribute('aria-label') ?? trainerNode?.textContent);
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
      for (const card of document.querySelectorAll(LEAGUE_EXPORT_PC)) {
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
        .filter(row => !row.hidden && !row.classList.contains('pafk-filtered')).map(leagueExportOffer).filter(Boolean);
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
      const url = leagueExportUrl(leagueObserveVisible());
      if (typeof GM_openInTab === 'function') GM_openInTab(url, { active: true });
      else window.open(url, '_blank', 'noopener');
    }
    
    registerSettingsHook('tiers', { openLeagueGuide: openLeagueGuideTab });
    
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
      const abbr = text.match(/(\d+(?:[.,]\d+)?)\s*([KMBT])\b/i);
      if (abbr) {
        const base = Number(abbr[1].replace(',', '.'));
        const mult = { K: 1e3, M: 1e6, B: 1e9, T: 1e12 }[abbr[2].toUpperCase()] ?? 1;
        return Number.isFinite(base) ? Math.round(base * mult) : 0;
      }
      const digits = text.match(/\d[\d.]*/)?.[0];
      if (!digits) return 0;
      const value = Number(digits.replace(/\./g, ''));
      return Number.isFinite(value) && value > 0 ? value : 0;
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

    function gemQuoteAge(at) {
      if (!at) return '';
      const mins = Math.max(0, Math.round((Date.now() - at) / 60000));
      if (mins < 1) return 'agora';
      if (mins < 60) return `há ${mins} min`;
      const hours = Math.round(mins / 60);
      if (hours < 24) return `há ${hours} h`;
      return `há ${Math.round(hours / 24)} d`;
    }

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

    // ==== src/tiers/observer.js ====
    // Sincronização com a tela do jogo: um único MutationObserver para mercado, MAPA, ficha e PC.
    function syncAll() {
      if (document.querySelector('.mk, .modal .mx-row, .modal .mx-card, .mc-hunts, .mc-kept, .mc-capxs, .lab[data-lab-dex], .t5-pc')) ensureStyles();
      decorateMap();
      decorateSheet();
      decorateNatures();
      decoratePc();
      syncLeagueExport();
      decorateHuntGuide();
      decorateCapture();
      syncMarket();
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
      typeBg: type => `/assets/ui/v5/fundos/${type}.webp`,
    };

    function spriteInfo(src, fallbackName = '') {
      const match = String(src ?? '').match(/\/mon\/(?:front|icon)\/(\d+)(s?)(?:-([a-z0-9-]+?))?(s?)\.png/i);
      if (match) {
        return { dex: Number(match[1]), shiny: Boolean(match[2] || match[4]), form: match[3] || null };
      }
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
    const nameKey = value => String(value ?? '').normalize('NFD').replace(/[̀-ͯ]/g, '')
      .toUpperCase().replace(/[^A-Z0-9♀♂]/g, '');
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
    function parseCompactNum(value) {
      const raw = String(value ?? '').trim();
      const match = raw.match(/(-?[\d.]+(?:,\d+)?)\s*(mil|mi|bi|k|m|b)?/i);
      if (!match) return null;
      const unit = (match[2] ?? '').toLowerCase();
      const num = Number(match[1].replace(/\./g, '').replace(',', '.'));
      if (!Number.isFinite(num)) return null;
      const scale = { k: 1e3, mil: 1e3, m: 1e6, mi: 1e6, b: 1e9, bi: 1e9 }[unit] ?? 1;
      return Math.round(num * scale);
    }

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
      const name = text($('.hud-trainer-name [translate="no"]')) || text($('.hud-trainer-name'));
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
        const killsRate = text($('.ha-kills-rate b', haPane)) || null;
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
          type: species?.type ?? null,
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
          // Sprite, type background and type color exactly as the HUD shows them.
          front: frontSrc,
          bg: $('img.hud-mon-bg', portrait ?? document)?.getAttribute('src') ?? null,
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

    // Raid times (Brasília) still ahead today, from every account's record.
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
        if (store.get(ALARM_KEY, null)?.key === key) return;
        store.set(ALARM_KEY, { key, at: now });
        playAlarm();
        return;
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

    function summaryHtml(all, now) {
      if (!all.length) return '<span>Sem contas abertas</span>';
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
      soundButton.textContent = on ? '🔔 Som 5 min antes da raid: ligado' : '🔕 Som 5 min antes da raid: desligado';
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
        if (keep) {
          const all = nicks();
          const value = input.value.trim();
          if (value) all[name] = value;
          else delete all[name];
          store.set(NICKS_KEY, all);
        }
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
    $('.pafk-mon-body > header', box).addEventListener('dblclick', () => {
      saved = null;
      try {
        localStorage.removeItem(POSITION_STORAGE);
      } catch {
        // Nothing to forget.
      }
      if (!('dragging' in box.dataset)) placeBox();
    });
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
        const all = nicks();
        const cleaned = String(value ?? '').trim().slice(0, 24);
        if (cleaned) all[myName] = cleaned;
        else delete all[myName];
        store.set(NICKS_KEY, all);
        tick();
        return Boolean(cleaned);
      },
      togglePanel: () => {
        setOpen(body.hidden);
        return !body.hidden;
      },
      resetPosition: () => {
        saved = null;
        try { localStorage.removeItem(POSITION_STORAGE); } catch {}
        placeBox();
      },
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

    // "129.656" → 129656; "1,2 mil" → 1200; "3,4 mi" → 3400000; "—" → null.
    function parseNum(value) {
      const raw = String(value ?? '').trim();
      const match = raw.match(/(-?[\d.]+(?:,\d+)?)\s*(mil|mi|bi)?/i);
      if (!match) return null;
      const unit = (match[2] ?? '').toLowerCase();
      const number = Number(match[1].replace(/\./g, '').replace(',', '.'));
      const scale = { mil: 1e3, mi: 1e6, bi: 1e9 }[unit] ?? 1;
      return Number.isFinite(number) ? Math.round(number * scale) : null;
    }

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

    const nameKey = value => String(value ?? '').normalize('NFD').replace(/[̀-ͯ]/g, '')
      .toUpperCase().replace(/[^A-Z0-9♀♂]/g, '');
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
    const speciesName = dex => (DEX[dex] ?? '').split(':')[0] || null;

    // Sprite path in the HUD: /assets/mon/front/248.png, 248s.png (shiny), 3-mega.png…
    function spriteInfo(src) {
      const match = String(src ?? '').match(/\/mon\/front\/(\d+)(s?)(?:-([a-z0-9-]+?))?(s?)\.png/i);
      if (!match) return null;
      return { dex: Number(match[1]), shiny: Boolean(match[2] || match[4]), form: match[3] || null };
    }

    function isOn(button) {
      if (!button || button.hidden) return false;
      return button.classList.contains('on') || button.getAttribute('aria-pressed') === 'true'
        || /^parar/i.test(button.getAttribute('aria-label') ?? '');
    }

    function readHud() {
      const hud = $('.hud.world-hud');
      const name = text($('.hud-trainer-name [translate="no"]')) || text($('.hud-trainer-name'));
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
        hunting: $('.ha-state', pane)?.classList.contains('on') ?? null,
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
    const SETUP_URL = 'https://keter45.github.io/pokeafk-tools/obs-widget/';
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
        if (typeof GM_openInTab === 'function') GM_openInTab(url, { active: true });
        else window.open(url, '_blank', 'noopener');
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
  })();
})();
