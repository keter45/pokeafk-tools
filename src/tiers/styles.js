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
