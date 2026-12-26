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
