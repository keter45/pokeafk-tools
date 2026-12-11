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
