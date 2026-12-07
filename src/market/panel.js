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
