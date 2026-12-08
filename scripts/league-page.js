const leagueRoot = document.getElementById('league');
const leagueStorage = 'pafk-league-v1';
const leagueV = { profile: '', region: '', stage: null, results: [], plan: null, version: 0, signature: '' };
// goal: 'next' = the first fight still below the goal, with the team as it is now; 'champion' or 'series' = the League ahead.
// Data the userscript sends from the game tabs (src/league-bridge.js), by account.
const leagueSync = { accounts: new Map(), installed: false, settled: false, wanted: '', timer: 0, wantedTimer: 0, pending: false };
const leagueCatches = { goal: 'next', nowOnly: false, target: null, signature: '', version: 0, result: null };
const leagueName = dex => HUNT.species[dex]?.name ?? '';
const leagueNumber = new Intl.NumberFormat('pt-BR', { maximumFractionDigits: 0 });
const leaguePct = value => value == null ? '—' : leagueNumber.format(value * 100) + '%';
const leagueEscape = value => String(value ?? '').replace(/[&<>"']/g, char =>
  ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char]);
const leagueType = type => '<span class="type" style="--t:' + (TYPE_COLORS[type] ?? 'var(--muted)') + '">' + leagueEscape(TYPE_NAMES[type] ?? type) + '</span>';
const leagueArt = (dex, shiny) => '<span class="league-art" style="--species-color:' + (TYPE_COLORS[HUNT.species[dex]?.types[0]] ?? 'var(--accent)')
  + '"><b aria-hidden="true">' + leagueEscape(leagueName(dex).slice(0, 2)) + '</b><img class="league-sprite" crossorigin="anonymous" src="'
  + sprite(dex, shiny) + '" alt="" width="64" height="64"></span>';
const leagueText = name => name.toLowerCase().replace(/(?:^|\s)\p{L}/gu, letter => letter.toUpperCase());
const leaguePath = path => typeof path === 'string' && path.startsWith('/v/')
  ? 'https://pokeafk.io' + path : '';
const leaguePortrait = stage => '<span class="league-portrait"><b aria-hidden="true">' + leagueEscape(stage.name.slice(0, 1))
  + '</b><img src="' + leagueEscape(leaguePath(stage.portrait)) + '" alt="" width="34" height="34"></span>';
const leagueOption = (value, name, current) => '<option value="' + leagueEscape(value) + '"' + (String(current) === String(value) ? ' selected' : '') + '>' + leagueEscape(name) + '</option>';
const leagueCheck = (name, label, checked) => '<label class="league-check"><input type="checkbox" name="' + name + '"' + (checked ? ' checked' : '') + '> ' + label + '</label>';
const leagueInput = (name, label, value, min, max) => '<label>' + label + '<input type="number" name="' + name + '" value="' + (value ?? '') + '" min="' + min + '" max="' + max + '" step="1"></label>';
const leagueDefault = (name = 'Meu treinador') => ({ name, goal: 80, trainer: 5, trainerXp: null, bonus: 0, budget: 0, candies: 0,
  starter: 0, keepStarter: true, machines: { hm: true, mini: false, tm: false }, diver: false, surf: false, rod: '',
  progress: {}, party: [], box: [], wanted: [], offers: [], balls: {}, vip: false, blue: '', manual: {} });
let leagueStore = { current: 'local', profiles: {} };
try {
  const previous = JSON.parse(localStorage.getItem(leagueStorage) ?? 'null');
  if (previous?.profiles && typeof previous.profiles === 'object') leagueStore = previous;
} catch {}
if (!Object.hasOwn(leagueStore.profiles, leagueStore.current)) leagueStore.profiles[leagueStore.current] = leagueDefault();
const leagueProfile = () => leagueStore.profiles[leagueStore.current];
const leagueSave = () => { try { localStorage.setItem(leagueStorage, JSON.stringify(leagueStore)); } catch {} };
const leagueRegion = () => LEAGUE.regions.find(region => region.id === leagueV.region) ?? LEAGUE.regions[0];
const leagueReached = (profile, region) => region.id === 'kanto' || profile.progress[region.id]?.pass
  || profile.progress[region.id === 'hoenn' ? 'johto' : 'kanto']?.won;
const leagueBadgeCount = (profile, id) => profile.progress[id]?.badges?.length ?? 0;
const leagueDefaultRegion = profile => LEAGUE.regions.findLast(region => leagueReached(profile, region) && !profile.progress[region.id]?.won)?.id
  ?? LEAGUE.regions.findLast(region => leagueReached(profile, region)).id;
const leagueIsStepWon = (profile, region, stage) => {
  const progress = profile.progress[region.id];
  if (stage.kind === 'gym') return progress?.badges?.includes(stage.badge);
  return !!progress?.won || (progress?.attempt ?? 0) > stage.index - 8;
};
const leagueNext = (profile, region, stages) => stages.find(stage => !leagueIsStepWon(profile, region, stage));
const leagueStepState = (profile, region, stage, next) => leagueIsStepWon(profile, region, stage) ? 'won'
  : stage === next && leagueReached(profile, region) ? 'next' : 'locked';
const leagueStatus = { won: 'Vencido', next: 'Próximo', locked: 'Bloqueado' };
// Status icons always sit next to their text (PatternFly status pattern); strokes follow currentColor.
const leagueSvg = path => '<svg viewBox="0 0 16 16" aria-hidden="true" focusable="false">' + path + '</svg>';
const leagueIcons = {
  won: leagueSvg('<path d="M3.5 8.5l3 3 6-7"/>'),
  next: leagueSvg('<circle cx="8" cy="8" r="5.5"/><circle cx="8" cy="8" r="2" class="fill"/>'),
  locked: leagueSvg('<rect x="3.5" y="7.5" width="9" height="6" rx="1.5"/><path d="M5.5 7.5V5.5a2.5 2.5 0 0 1 5 0v2"/>'),
  warn: leagueSvg('<path d="M8 2.5l6 11H2z"/><path d="M8 7v3M8 12v.2"/>'),
};
// Chance levels: at the goal, at least half of it, below that. Color is never the only cue: the number is always shown.
const leagueLevel = (chance, goal) => chance == null ? 'none' : chance >= goal / 100 ? 'ok' : chance >= goal / 200 ? 'mid' : 'low';
const leagueMeter = (chance, goal) => '<span class="league-meter" aria-hidden="true" data-level="' + leagueLevel(chance, goal)
  + '" style="--goal:' + goal + '%"><span style="--chance:' + (chance ?? 0) * 100 + '%"></span></span>';
const leaguePill = status => '<span class="league-pill" data-status="' + status + '">' + leagueIcons[status] + leagueStatus[status] + '</span>';
const leaguePartialText = 'Parcial: faltam IVs ou golpes de algum Pokémon, e o guia usou valores médios.';
const leaguePlural = (count, one, many) => count + ' ' + (count === 1 ? one : many);
const leagueHasWater = profile => profile.party.some(mon => HUNT.species[mon.dex]?.types.includes('water'));
// Surf access follows the team unless the player set it by hand.
const leagueSimProfile = profile => profile.manual?.surf ? profile : { ...profile, surf: profile.surf || leagueHasWater(profile) };
// Empty values (undefined, null, false, []) count as equal when deciding what the player edited by hand.
const leagueSame = (a, b) => {
  const plain = value => value === undefined || value === null || value === false || (Array.isArray(value) && !value.length) ? null : value;
  return JSON.stringify(plain(a)) === JSON.stringify(plain(b));
};
const leagueHighest = profile => Math.max(0, ...profile.party.map(mon => mon.level ?? 0));

function leagueMonCard(mon, zone, index, options = {}) {
  if (!mon) return '<button type="button" class="league-mon is-empty" data-league-edit="' + zone + '" data-index="' + index + '"><b>+</b>Adicionar</button>';
  const click = zone && '<button type="button" class="league-mon' + (options.lead ? ' is-active' : '') + (options.warn ? ' is-warn' : '')
    + '" data-league-edit="' + zone + '" data-index="' + index + '" aria-label="' + leagueEscape(leagueName(mon.dex) || 'Adicionar Pokémon') + '">';
  const species = HUNT.species[mon.dex];
  if (!species) return '';
  const status = options.label ?? ('Nv. ' + (mon.level ?? mon.lv));
  return (click || '<div class="league-mon">') + (options.lead ? '<em class="league-lead">Líder</em>' : '') + leagueArt(mon.dex, mon.shiny)
    + '<strong>' + leagueEscape(species.name) + '</strong><small>' + leagueEscape(status) + '</small>'
    + (options.types ? '<span class="league-types">' + species.types.map(leagueType).join('') + '</span>' : '')
    + (click ? '</button>' : '</div>');
}

function leagueBadge(region, stage) {
  const url = leaguePath(region.badges);
  return '<span class="league-badge" style="--badge-color:' + (TYPE_COLORS[stage.type] ?? 'var(--accent)')
    + '" aria-hidden="true" title="' + leagueEscape(stage.badgeName) + '"><b>' + stage.badge + '</b>'
    + (url ? '<img src="' + leagueEscape(url) + '" alt="" style="--badge-offset:' + (stage.badge - 1) * -24 + 'px">' : '') + '</span>';
}

function leagueTrail(profile, region, stages, next) {
  const selected = leagueV.stage;
  const button = stage => {
    const status = leagueStepState(profile, region, stage, next);
    return '<button type="button" class="league-step" data-league-stage="' + stage.index + '" data-status="' + status + '" aria-pressed="'
      + (stage.index === selected) + '" aria-label="' + leagueEscape(leagueText(stage.name) + ' · ' + leagueStatus[status])
      + '" title="' + leagueEscape(leagueText(stage.name) + ' · ' + leagueStatus[status]) + '">'
      + '<i class="league-state">' + leagueIcons[status] + '</i>'
      + (stage.kind === 'gym' ? leagueBadge(region, stage) : leaguePortrait(stage))
      + '<span class="league-step-name">' + leagueEscape(leagueText(stage.name)) + '</span></button>';
  };
  return '<div class="league-route"><div class="league-track" role="group" aria-label="Insígnias">' + stages.slice(0, 8).map(button).join('')
    + '</div><div class="league-track league-track-final" role="group" aria-label="Elite dos Quatro e Campeão">'
    + stages.slice(8).map(button).join('') + '</div></div>';
}

const leagueToolbar = profile => '<div class="league-bar"><div class="league-line"><h2>Guia da Liga</h2></div><div class="league-line">'
  + '<label><span class="league-muted">Treinador</span><select data-league-profile aria-label="Treinador">'
  + Object.entries(leagueStore.profiles).map(([id, other]) => leagueOption(id, other.name, leagueStore.current)).join('')
  + '</select></label><button type="button" class="league-quiet" data-league-action="new-profile">Novo perfil</button>'
  + '<button type="button" class="league-quiet" data-league-action="settings">Ajustes</button>'
  + '<button type="button" data-league-action="import">Importar do jogo</button></div></div>'
  + '<div class="league-sync" data-league-sync hidden></div>';

const leagueExportHelp = 'No jogo, com o PokeAFK Tools instalado, abra o PC e toque em <b>Abrir Guia da Liga</b> '
  + '(também fica no menu do Tampermonkey). As fichas, os Ginásios e Mecânicas que você abrir também são lidos, sem mudar nada na tela. A partir da versão 2.10, o que o script leu chega sozinho a esta página '
  + 'neste navegador. Em outro aparelho, use <b>Copiar para Liga</b> e cole os dados aqui.';

function leagueStartScreen(profile) {
  return leagueToolbar(profile) + '<section class="league-panel league-onboard"><div class="league-card-title"><div>'
    + '<h2>Como você quer começar?</h2><small>Os dados ficam só neste navegador.</small></div></div>'
    + '<div class="league-paths"><article class="league-path is-main"><span class="league-tag">Recomendado</span><h3>Importar do jogo</h3>'
    + '<p class="league-muted">' + leagueExportHelp + '</p>'
    + '<button type="button" class="league-primary" data-league-action="import">Colar dados do jogo</button></article>'
    + '<article class="league-path"><h3>Preencher à mão</h3><p class="league-muted">Informe o nível do treinador, o time e as insígnias que você já tem.</p>'
    + '<button type="button" data-league-action="manual-start">Montar meu time</button></article></div>'
    + '<div class="league-card-title league-starter-title"><div><h3>Começar do zero</h3><small>Escolha o inicial de Kanto</small></div></div>'
    + '<div class="league-starters">'
    + LEAGUE.starters.map(dex => {
      const species = HUNT.species[dex];
      return '<button type="button" class="league-starter" data-league-starter="' + dex + '" style="--species-color:'
        + TYPE_COLORS[species.types[0]] + '">' + leagueArt(dex, false) + '<strong>' + leagueEscape(species.name) + '</strong>'
        + '<span>' + species.types.map(leagueType).join(' ') + '</span></button>';
    }).join('') + '</div></section>';
}

function leagueMainScreen(profile, region, stages) {
  const next = leagueNext(profile, region, stages);
  if (leagueV.stage === null) leagueV.stage = next?.index ?? 12;
  const regionBar = LEAGUE.regions.map(item => {
    const reached = leagueReached(profile, item);
    const count = leagueBadgeCount(profile, item.id);
    const won = profile.progress[item.id]?.won;
    const status = won ? 'won' : reached ? 'next' : 'locked';
    const sub = won ? 'Liga vencida' : reached ? count + '/8 insígnias' : 'bloqueada';
    return '<button type="button" class="league-region" data-league-region="' + item.id + '" data-status="' + status + '" aria-pressed="' + (item.id === region.id)
      + '" aria-label="' + leagueEscape(item.name + ' · ' + sub) + '">' + (won || !reached ? leagueIcons[status] : '') + item.name
      + (won || !reached ? '' : '<small>' + count + '/8</small>') + '</button>';
  }).join('');
  const starter = profile.starter > 0 ? leagueName(profile.starter) : 'Inicial não informado';
  const locked = !leagueReached(profile, region);
  const highest = leagueHighest(profile);
  const summary = region.name + ' · ' + (profile.progress[region.id]?.won ? 'Liga vencida'
    : leagueBadgeCount(profile, region.id) + '/8 insígnias' + (next && !locked ? ' · próximo: ' + leagueText(next.name) : ''));
  const above = highest > profile.trainer
    ? '<div class="league-warn" role="status"><span>' + leagueIcons.warn + leagueEscape('Há Pokémon acima do nível do treinador (Nv. ' + profile.trainer
      + '). O guia deixa esses Pokémon fora das lutas.') + '</span><button type="button" data-league-action="raise-trainer">Subir treinador para Nv. '
      + highest + '</button></div>' : '';
  return leagueToolbar(profile) + '<div class="league-shell">'
    + (locked ? '<p class="league-warn" role="status"><span>' + leagueIcons.locked + leagueEscape('Você ainda não tem o Passe de ' + region.name
      + '. Veja os confrontos; o plano de treino aparece quando a região estiver disponível.') + '</span></p>' : '')
    + '<div class="league-columns">'
    + '<section class="league-panel league-action" data-league-next aria-live="polite"></section>'
    + '<section class="league-panel league-detail" data-league-detail tabindex="-1" aria-label="Confronto selecionado"></section></div>'
    + '<section class="league-panel league-journey"><div class="league-card-title"><div><h3>Jornada</h3><small>' + leagueEscape(summary) + '</small></div>'
    + '<div class="league-line"><div class="league-regions" role="group" aria-label="Região">' + regionBar + '</div>'
    + '<button type="button" class="league-quiet" data-league-action="progress">Editar progresso</button></div></div>'
    + leagueTrail(profile, region, stages, next) + '</section>'
    + '<div class="league-columns">'
    + '<section class="league-panel"><div class="league-card-title"><div><h3>Seu time</h3><small>Treinador Nv. ' + profile.trainer + ' · '
    + leagueEscape(starter) + '</small></div><div class="league-line"><button type="button" data-league-action="box">PC · ' + profile.box.length
    + '</button><button type="button" data-league-action="wanted">Capturar ou comprar</button></div></div>' + above
    + '<div class="league-party">' + Array.from({ length: 6 }, (_, index) => leagueMonCard(profile.party[index], 'party', index,
      { types: true, lead: index === 0, label: profile.party[index]?.level > profile.trainer
        ? 'Nv. ' + profile.party[index].level + ' · acima do treinador' : undefined, warn: profile.party[index]?.level > profile.trainer })).join('') + '</div>'
    + '<details><summary>Time-alvo</summary><div data-league-target class="league-party"></div></details></section>'
    + '<section class="league-panel"><div class="league-card-title"><h3>Chances por batalha</h3><small>AUTO · meta ' + profile.goal + '%</small></div>'
    + '<p class="league-muted" data-league-series style="margin:0 0 10px"></p>'
    + '<div data-league-scores class="league-match-list"></div></section></div>'
    + leagueCapturePanel() + '</div>';
}

function leagueDrawScores(profile, region, stages) {
  const at = leagueV.stage;
  const selected = stages[at];
  const result = leagueV.results[at];
  const next = leagueNext(profile, region, stages);
  const scores = leagueRoot.querySelector('[data-league-scores]');
  if (!scores || !selected) return;
  for (const button of leagueRoot.querySelectorAll('[data-league-stage]')) {
    button.setAttribute('aria-pressed', String(Number(button.dataset.leagueStage) === at));
  }
  if (!scores.children.length) {
    const row = stage => {
      const chance = leagueV.results[stage.index]?.chance;
      return '<button type="button" class="league-match" data-league-stage="' + stage.index + '" aria-pressed="' + (stage.index === at)
        + '" aria-label="' + leagueEscape(leagueText(stage.name) + ' · ' + (chance == null ? 'sem estimativa' : leaguePct(chance))) + '">'
        + leaguePortrait(stage) + '<b>' + (leagueIsStepWon(profile, region, stage) ? leagueIcons.won : '') + leagueEscape(leagueText(stage.name)) + '</b>'
        + leagueMeter(chance, profile.goal) + '<b data-level="' + leagueLevel(chance, profile.goal) + '">' + leaguePct(chance) + '</b></button>';
    };
    // Show the fights up to the next one; later ones stay one click away.
    const cut = next ? Math.max(next.index, at) + 1 : stages.length;
    const later = stages.slice(cut);
    scores.innerHTML = stages.slice(0, cut).map(row).join('') + (later.length ? '<details class="league-later"><summary>'
      + (later.length === 1 ? 'Ver a próxima luta' : 'Ver as próximas ' + later.length + ' lutas') + '</summary><div class="league-match-list">'
      + later.map(row).join('') + '</div></details>' : '');
  } else for (const button of scores.querySelectorAll('[data-league-stage]')) {
    const index = Number(button.dataset.leagueStage);
    const chance = leagueV.results[index]?.chance;
    const meter = button.querySelector('.league-meter');
    meter.dataset.level = leagueLevel(chance, profile.goal);
    meter.firstChild.style.setProperty('--chance', (chance ?? 0) * 100 + '%');
    button.lastChild.textContent = leaguePct(chance);
    button.lastChild.dataset.level = leagueLevel(chance, profile.goal);
    button.setAttribute('aria-label', leagueText(stages[index].name) + ' · ' + (chance == null ? 'sem estimativa' : leaguePct(chance)));
  }
  const series = leagueRoot.querySelector('[data-league-series]');
  if (series) series.textContent = leagueV.series
    ? 'Liga completa (Elite e Campeão em sequência) · ' + leaguePct(leagueV.series.chance) + (leagueV.series.partial ? '. ' + leaguePartialText : '')
    : leagueV.pending && profile.party.length ? 'Calculando a sequência da Liga…' : '';
  const detail = leagueRoot.querySelector('[data-league-detail]');
  const status = leagueStepState(profile, region, selected, next);
  const range = result?.spread && result.spread[0] !== result.spread[1] ? ' · ' + result.spread.map(leaguePct).join('–') + ' entre variantes' : '';
  const rivals = selected.variants.length > 1 && selected.kind === 'champion' ? ' · ' + selected.variants.length + ' times possíveis' : '';
  const regionHint = !leagueReached(profile, region) ? ' · Passe necessário' : '';
  const stageTitle = selected.badgeName ? 'Insígnia ' + leagueText(selected.badgeName) : selected.kind === 'champion' ? 'Campeão' : 'Elite ' + (selected.index - 7);
  const statusLine = result ? (result.partial ? leaguePartialText : 'Estimativa com o seu time') + range
    : leagueV.pending ? 'Calculando…' : 'Adicione um Pokémon apto';
  const squad = LEAGUE.teams[selected.variants[0]];
  const html = '<div class="league-card-title" style="margin:0"><div class="league-line">' + leaguePortrait(selected)
    + '<div><small>' + leagueEscape(stageTitle + (selected.city ? ' · ' + selected.city : '') + rivals) + '</small><h3>'
    + leagueEscape(leagueText(selected.name)) + '</h3></div></div><div class="league-chance-box"><b class="league-chance" data-level="'
    + leagueLevel(result?.chance, profile.goal) + '">' + leaguePct(result?.chance) + '</b><small>chance de vencer</small>'
    + leaguePill(status) + (regionHint ? '<small>' + leagueEscape(regionHint.slice(3)) + '</small>' : '') + '</div></div>'
    + '<div class="league-rival">' + squad.map(mon => leagueMonCard(mon, null, 0, { types: true })).join('') + '</div>'
    + '<div class="league-line"><small>' + leagueEscape(statusLine) + '</small>'
    + (status === 'next' ? '<button type="button" class="league-win" data-league-action="win">' + leagueIcons.won + 'Marcar vitória</button>' : '')
    + (selected.kind === 'champion' || status === 'next' && result && result.chance < profile.goal / 100
      ? '<button type="button" data-league-action="show-captures">Ver capturas recomendadas</button>' : '')
    + (region.id === 'kanto' && selected.kind === 'champion' ? '<button type="button" data-league-action="progress">Escolher time do Blue</button>' : '') + '</div>'
    + '<details><summary>Golpes do adversário</summary><div class="league-alt">' + squad.map(mon => '<div><b>'
      + leagueEscape(leagueName(mon.dex)) + ' · Nv. ' + mon.lv + '</b><small>'
      + mon.moves.map(id => leagueEscape(LEAGUE.moves[id]?.name)).join(' · ') + '</small></div>').join('') + '</div></details>';
  if (detail.dataset.content !== html) {
    const movesOpen = detail.querySelector('details')?.open && detail.dataset.stage === String(at);
    detail.innerHTML = html;
    if (movesOpen) detail.querySelector('details').open = true;
    detail.dataset.content = html;
    detail.dataset.stage = String(at);
  }
}

function leagueActionTitle(action, stage) {
  const name = leagueName(action.pokemon?.dex);
  switch (action.kind) {
    case 'fight': return 'Desafiar ' + leagueText(stage.name);
    case 'moves': return 'Ajustar os golpes de ' + name;
    case 'lead': return 'Liderar com ' + name;
    case 'box': return 'Usar ' + name + ' do PC';
    case 'buy': return 'Comprar ' + name;
    case 'catch': return 'Capturar ' + name;
    case 'trainer': return 'Upar o treinador até Nv. ' + action.to;
    case 'candy': return 'Dar Doce Dourado a ' + name;
    default: return 'Upar ' + name + ' até Nv. ' + action.to;
  }
}

function leagueDuration(hours) {
  if (hours == null) return '—';
  if (hours === 0) return 'Agora';
  if (hours < 1) return '≈ ' + Math.max(1, Math.round(hours * 60)) + ' min';
  return '≈ ' + new Intl.NumberFormat('pt-BR', { maximumFractionDigits: 1 }).format(hours) + ' h';
}

function leagueHuntLink(pokemon, profile, hunt) {
  const mon = pokemon.share?.dex ? pokemon.share : pokemon;
  const params = new URLSearchParams({ dex: mon.dex, lv: mon.level, trainer: profile.trainer,
    shiny: mon.shiny ? '1' : '0', nat: NATURES[mon.nature ?? 0], bonus: profile.bonus, src: 'liga' });
  if (hunt) params.set('region', hunt.region);
  if (hunt) params.set('local', hunt.id);
  if (mon.ivs) params.set('ivs', mon.ivs.join(','));
  if (mon.stats) params.set('stats', mon.stats.join(','));
  if (mon.moves) params.set('moves', mon.moves.map(key => LEAGUE.moves[key]?.name).filter(Boolean).join('|'));
  return '<a class="league-btn league-primary" href="#hunt?' + leagueEscape(params.toString()) + '">Ver hunt</a>';
}

function leagueCapturePanel() {
  return '<section class="league-panel league-captures" aria-labelledby="league-catches-title">'
    + '<div class="league-card-title"><h3 id="league-catches-title" tabindex="-1">Capturas recomendadas</h3>'
    + '<div class="league-line" data-league-capture-target></div></div>'
    + '<div class="league-line league-catch-controls"><label>Objetivo <select data-league-capture="goal">'
    + leagueOption('next', 'Próxima luta difícil', leagueCatches.goal) + leagueOption('champion', 'Campeão', leagueCatches.goal)
    + leagueOption('series', 'Liga inteira', leagueCatches.goal) + '</select></label>'
    + '<label data-league-hunts' + (leagueCatches.goal === 'next' ? ' hidden' : '') + '>Hunts <select data-league-capture="nowOnly">'
    + leagueOption('false', 'Até a Liga', leagueCatches.nowOnly) + leagueOption('true', 'Disponíveis agora', leagueCatches.nowOnly)
    + '</select></label></div>'
    + '<p class="league-muted" role="status" data-league-capture-status></p><div class="league-catch-grid" data-league-capture-results></div></section>';
}

function leagueCaptureAdvantage(trained, final) {
  const rivals = [...new Set(final.variants.flatMap(id => LEAGUE.teams[id].map(mon => mon.dex)))];
  let best = null;
  for (const key of trained.moves) {
    const move = LEAGUE.moves[key];
    if (!move?.power) continue;
    for (const dex of rivals) {
      const effect = LEAGUE_COMBAT.effectiveness(move.type, HUNT.species[dex].types);
      if (effect < 2) continue;
      const score = effect * move.power * (move.accuracy ?? 100) / Math.max(1.2, move.cooldown ?? 0);
      if (!best || score > best.score) best = { move, dex, effect, score };
    }
  }
  return best ? '<small class="league-catch-edge">' + leagueType(best.move.type) + ' '
    + leagueEscape(best.move.name + ' · ' + best.effect + '× contra ' + leagueName(best.dex)) + '</small>' : '';
}

function leagueCaptureCard(idea, data, profile, final) {
  const { caught, trained, capture, open, result, solo } = idea;
  const { hunt } = capture;
  const name = leagueName(caught.dex);
  const place = hunt.name.split(' · ').slice(1).join(' · ') || hunt.name;
  const evolved = trained.dex !== caught.dex;
  const access = open ? 'Hunt aberta' : 'Após a ' + hunt.badge + 'ª insígnia de ' + (REGIONS[hunt.region] ?? hunt.region);
  const availability = caught.level > profile.trainer ? ' · Usável no Nv. ' + caught.level : '';
  const saved = profile.wanted.some(mon => mon.kind === 'catch' && mon.dex === caught.dex);
  const range = (before, after) => before ? leaguePct(before.chance) + ' → ' + leaguePct(after.chance) : leaguePct(after.chance);
  const chance = result ? range(data.baseline, result) : '—';
  const label = leagueCatches.goal === 'series' ? 'Liga inteira' : 'Contra ' + leagueText(final.name);
  const change = idea.replaces ? 'Entra no lugar de ' + leagueName(idea.replaces) : '';
  const rivalCount = Math.max(...final.variants.map(id => LEAGUE.teams[id].length));
  const defeats = rivalCount - solo.remaining;
  const rivalProgress = data.baselineChampion && idea.champion && idea.champion.chance === data.baselineChampion.chance
    && (data.baselineChampion.remaining - idea.champion.remaining) >= 0.05
    ? number.format(rivalCount - data.baselineChampion.remaining) + ' → ' + number.format(rivalCount - idea.champion.remaining) : '';
  // Lead with the number that changes: the chance, else the knockouts, else what it does alone.
  const metrics = [];
  const chanceMoves = result && (!data.baseline || result.chance !== data.baseline.chance);
  if (chanceMoves) metrics.push([label, chance]);
  if (leagueCatches.goal === 'series' && idea.champion && data.baselineChampion?.chance !== idea.champion.chance) {
    metrics.push(['Campeão', range(data.baselineChampion, idea.champion)]);
  }
  if (rivalProgress) metrics.push(['Nocautes contra ' + leagueText(final.name), rivalProgress]);
  if (!metrics.length) metrics.push(['Sozinho contra ' + leagueText(final.name), number.format(defeats) + ' nocautes']);
  const steady = result && !chanceMoves ? label + ': chance continua em ' + leaguePct(result.chance) : '';
  const ballEstimate = capture.minutes == null && LEAGUE.ballValues['ultra-ball']
    ? leagueNumber.format(Math.ceil(capture.price / LEAGUE.ballValues['ultra-ball'])) + ' Ultra Balls (ref.)'
    : leagueNumber.format(capture.throws) + ' bolas';
  const details = [
    'Captura · Nv. ' + caught.level,
    capture.minutes == null ? '' : leagueDuration(capture.minutes / 60) + ' de caça',
    '≈ ' + ballEstimate,
    trained.candy && trained.level > LEAGUE.maxLevel ? 'Requer 1 Doce Dourado' : '',
  ].filter(Boolean);
  return '<article class="league-catch-card"><div class="league-catch-mon">' + leagueArt(caught.dex, false)
    + '<div><h4>' + leagueEscape(name) + '</h4><small>' + leagueEscape((evolved ? leagueName(trained.dex) + ' · ' : '') + 'Alvo Nv. ' + trained.level)
    + '</small></div></div><div class="league-catch-place"><b>' + leagueEscape(place)
    + '</b><small class="' + (open ? 'league-catch-open' : 'league-muted') + '">' + (open ? leagueIcons.won : leagueIcons.locked)
    + leagueEscape(access + availability) + '</small></div>'
    + '<small>' + leagueEscape(details.join(' · ')) + '</small><div class="league-catch-metric">'
    + metrics.map(([name, value]) => '<div><small>' + leagueEscape(name) + '</small><strong>' + leagueEscape(value) + '</strong></div>').join('')
    + '</div>' + (steady || change ? '<small>' + leagueEscape([steady, change].filter(Boolean).join(' · ')) + '</small>' : '')
    + leagueCaptureAdvantage(trained, final)
    + '<div class="league-line league-catch-actions">'
    + (open && profile.party[0] ? leagueHuntLink(profile.party[0], profile, hunt) : '')
    + '<button type="button" data-league-save-capture="' + caught.dex + '"' + (saved ? ' disabled' : '') + '>'
    + (saved ? 'Salvo ✓' : 'Guardar captura') + '</button></div></article>';
}

// The first fight from the next one on that the current team does not win often enough.
// undefined = the chances are still being computed; null = nothing below the goal.
function leagueCaptureTarget(profile, region, stages) {
  const next = leagueNext(profile, region, stages);
  if (!next) return null;
  if (!profile.party.length) return next;
  for (const stage of stages.slice(next.index)) {
    if (leagueIsStepWon(profile, region, stage)) continue;
    if (leagueV.results[stage.index] === undefined) return undefined;
    if ((leagueV.results[stage.index]?.chance ?? 0) < profile.goal / 100) return stage;
  }
  return null;
}

function leagueDrawCaptures(profile, region, stages) {
  const label = leagueRoot.querySelector('[data-league-capture-status]');
  const grid = leagueRoot.querySelector('[data-league-capture-results]');
  if (!label || !grid) return;
  const data = leagueCatches.result;
  const now = leagueCatches.goal === 'next';
  const target = now ? leagueCatches.target : stages.at(-1);
  const hunts = leagueRoot.querySelector('[data-league-hunts]');
  if (hunts) hunts.hidden = now;
  const head = leagueRoot.querySelector('[data-league-capture-target]');
  if (head) head.innerHTML = target ? '<small>' + (now ? 'Para vencer' : 'Objetivo') + '</small>' + leaguePortrait(target)
    + '<b>' + leagueEscape(leagueText(target.name)) + '</b>' : '';
  if (!leagueReached(profile, region)) {
    label.textContent = 'As capturas de ' + region.name + ' aparecem após obter o passe.';
  } else if (now && !leagueNext(profile, region, stages)) {
    label.textContent = 'Liga de ' + region.name + ' vencida. Escolha Campeão ou Liga inteira para reforçar o time.';
  } else if (now && target === undefined) {
    label.textContent = 'Calculando as chances do seu time…';
  } else if (now && !target) {
    label.textContent = 'Seu time já chega à meta de ' + profile.goal + '% em todas as lutas que faltam em ' + region.name
      + '. Para reforçar o time, escolha Campeão ou Liga inteira.';
  } else if (!data) {
    label.textContent = 'Comparando espécies, evoluções e locais de captura…';
  } else if (!data.ideas.length) {
    label.textContent = now ? 'Nenhuma captura nas hunts abertas melhora a luta contra ' + leagueText(target.name)
      + '. Veja o próximo passo acima ou escolha Campeão para ver as hunts até a Liga.'
      : 'Nenhuma captura nova nas hunts deste filtro. Confira os acessos ou veja as opções até a Liga.';
  } else if (now) {
    const reach = data.ideas.some(idea => (idea.result?.chance ?? 0) >= profile.goal / 100);
    label.textContent = 'Cada captura entra no seu time atual, treinada até o Nv. ' + data.trainer
      + ' do treinador. Só hunts que você já pode visitar.' + (reach ? '' : ' Nenhuma chega sozinha à meta de ' + profile.goal
      + '%: combine com o próximo passo acima, e cada insígnia nova abre outras hunts.');
  } else {
    label.textContent = 'Cada captura é comparada com o seu time projetado para a Liga, com o treinador no Nv. ' + data.trainer
      + ' (projeção do guia, não o seu nível atual).';
  }
  grid.innerHTML = target && data?.ideas.map(idea => leagueCaptureCard(idea, data, profile, target)).join('') || '';
}

function leagueScheduleCaptures(profile, region, stages) {
  const { wanted, ...input } = profile;
  const signature = JSON.stringify([leagueStore.current, region.id, input, leagueCatches.goal, leagueCatches.nowOnly]);
  if (signature === leagueCatches.signature) {
    leagueDrawCaptures(profile, region, stages);
    return;
  }
  leagueCatches.signature = signature;
  leagueCatches.result = null;
  leagueCatches.target = leagueCatches.goal === 'next' ? undefined : null;
  const version = ++leagueCatches.version;
  leagueDrawCaptures(profile, region, stages);
  if (!leagueReached(profile, region)) return;
  let task = null;
  const pump = () => {
    if (version !== leagueCatches.version) return;
    if (!task && leagueCatches.goal === 'next') {
      // Wait for the chances panel: the target is the first fight still below the goal.
      const target = leagueCaptureTarget(profile, region, stages);
      if (target === undefined) { setTimeout(pump, 60); return; }
      leagueCatches.target = target;
      if (state.mode === 'league') leagueDrawCaptures(profile, region, stages);
      if (!target) return;
      task = leagueCaptureSuggestions(LEAGUE, leagueSimProfile(profile), region, [target], { now: true });
    }
    task ??= leagueCaptureSuggestions(LEAGUE, leagueSimProfile(profile), region, stages.slice(8),
      { series: leagueCatches.goal === 'series', nowOnly: leagueCatches.nowOnly });
    const until = performance.now() + 18;
    let step;
    do { step = task.next(); } while (!step.done && performance.now() < until);
    if (!step.done) { setTimeout(pump, 0); return; }
    leagueCatches.result = step.value;
    if (state.mode === 'league') leagueDrawCaptures(profile, region, stages);
  };
  setTimeout(pump, 0);
}

function leagueDrawPlan(profile, region, stages) {
  const root = leagueRoot.querySelector('[data-league-next]');
  const target = leagueRoot.querySelector('[data-league-target]');
  if (!root || !target) return;
  const plan = leagueV.plan;
  const next = leagueNext(profile, region, stages);
  const result = plan?.best;
  const title = '<div class="league-card-title" style="margin:0"><h3>Próximo passo</h3>'
    + '<small>' + (next ? leagueEscape(leagueText(next.name)) : region.name) + '</small></div>';
  const alternatives = (open, label) => plan?.alternatives.length ? '<details' + (open ? ' open' : '') + '><summary>' + label + '</summary><div class="league-alt">'
    + plan.alternatives.map(action => '<div><b>' + leagueEscape(leagueActionTitle(action, next)) + '</b><small>'
      + leagueDuration(action.hours) + ' · ' + leaguePct(action.result.chance) + (action.price ? ' · ₽ ' + leagueNumber.format(action.price) : '')
      + (action.kind === 'trainer' ? ' · libera capturas de nível maior' : '') + '</small></div>').join('')
    + '</div></details>' : '';
  if (next && leagueReached(profile, region) && plan?.stuck && plan.current && profile.party.length) {
    root.innerHTML = title + '<p class="league-empty" role="status"><b>' + leagueEscape('Nenhum passo curto aumenta a chance contra '
      + leagueText(next.name) + '.') + '</b><br>' + leagueEscape('Chance atual: ' + leaguePct(plan.current?.chance)
      + '. Confira se o nível do treinador, os níveis e os golpes do time estão atualizados. O Time-alvo, em Seu time, mostra as capturas para a Liga.')
      + '</p>' + alternatives(true, 'Opções mais próximas');
  } else if (!next || !leagueReached(profile, region) || !result) {
    let message = 'Adicione seu time para simular.';
    if (!next) message = 'Liga vencida ✓';
    else if (!leagueReached(profile, region)) message = 'Obtenha o Passe de ' + region.name + '.';
    else if (leagueV.pending) message = 'Calculando a rota…';
    else if (profile.party.length) message = 'Confira o nível do treinador, os golpes e as hunts disponíveis.';
    root.innerHTML = title + '<p class="league-empty" role="status">' + leagueEscape(message) + '</p>';
  } else {
    const mon = result.pokemon ?? { dex: next.ace.dex };
    const spot = result.legs?.[0]?.hunt ?? result.capture?.hunt;
    const steps = [];
    for (const leg of result.legs ?? result.afterCapture ?? []) {
      const previous = steps.at(-1);
      if (previous?.hunt.id === leg.hunt.id) previous.to = leg.to;
      else steps.push({ ...leg });
    }
    const hunts = steps.length > 1 || result.afterCapture?.length ? '<details><summary>Etapas de treino</summary><div class="league-alt">'
      + steps.map(leg => '<div><b>' + leagueEscape(leg.hunt.name) + '</b><small>Até Nv. ' + leg.to + '</small></div>').join('') + '</div></details>' : '';
    const hint = spot ? spot.name + ' · ' + (REGIONS[spot.region] ?? spot.region) + (result.legs?.[0]?.share ? ' · Exp. Share' : '')
      : result.kind === 'moves' ? result.pokemon.moves.map(key => LEAGUE.moves[key]?.name).filter(Boolean).join(' · ') : '';
    const shop = result.kind === 'catch' || result.kind === 'buy'
      ? '<button type="button" data-league-action="save-plan">Guardar plano</button>' : '';
    const nextMoves = result.newMoves ? '<small>Golpes no nível-alvo · ' + result.newMoves.map(key => leagueEscape(LEAGUE.moves[key]?.name)).join(' · ') + '</small>' : '';
    const capture = result.capture ? '<small>Captura Nv. ' + result.capture.level + ' · ≈ ' + leagueNumber.format(result.capture.throws)
      + ' bolas' + (result.to ? ' · depois treine até Nv. ' + result.to : '') + '</small>' : '';
    const improves = result.result.chance !== plan.current?.chance;
    const progress = !improves && result.result.remaining < (plan.current?.remaining ?? 0);
    const winValue = improves ? leaguePct(plan.current?.chance) + ' → ' + leaguePct(result.result.chance)
      : progress ? number.format(plan.current.remaining) + ' → ' + number.format(result.result.remaining) : leaguePct(result.result.chance);
    const winLabel = progress ? 'Rivais de pé no fim' : next.index >= 8 ? 'Chance na Liga' : 'Chance contra o líder';
    root.innerHTML = title + '<div class="league-action-main">' + leagueArt(mon.dex, mon.shiny)
      + '<div><strong>' + leagueEscape(leagueActionTitle(result, next)) + '</strong><small>' + leagueEscape(hint) + '</small></div></div>'
      + '<div class="league-metrics">'
      + '<div class="league-metric"><strong>' + leagueDuration(result.hours) + '</strong><small>Preparo</small></div>'
      + '<div class="league-metric"><strong data-level="' + (progress ? 'mid' : leagueLevel(result.result.chance, profile.goal)) + '">'
      + winValue + '</strong><small>' + winLabel + '</small></div>'
      + '<div class="league-metric"><strong>' + (result.price ? '₽ ' + leagueNumber.format(result.price) : '—') + '</strong><small>Custo estimado</small></div></div>'
      + (result.legs?.some(leg => leg.fallback) ? '<small>Treino inicial lento · mais de 2 golpes por abate</small>' : '') + nextMoves + capture
      + (result.trainer > profile.trainer && result.kind !== 'trainer' ? '<small>Treinador previsto · Nv. ' + result.trainer + '</small>' : '')
      + '<div class="league-line">' + (spot && (result.kind !== 'catch' || profile.party.length)
        ? leagueHuntLink(result.legs?.[0]?.share ?? (result.kind === 'catch' ? profile.party[0] : mon), profile, spot) : '')
      + shop + (result.kind === 'fight' ? '<button type="button" class="league-primary" data-league-stage="' + next.index + '">Ver confronto</button>' : '') + '</div>'
      + hunts + alternatives(false, 'Alternativas');
  }
  target.innerHTML = (plan?.target ?? profile.party).map(mon => {
    const source = mon.acquire?.kind;
    const owned = mon.fromParty ?? profile.party.some(part => part.dex === mon.dex);
    const boxed = mon.fromBox ?? profile.box.some(part => part.dex === mon.dex);
    const when = mon.acquire?.badge && !profile.progress[mon.acquire.region]?.badges?.includes(mon.acquire.badge)
      ? 'Após ' + mon.acquire.badge + 'ª insígnia'
      : owned ? 'No time' : boxed ? 'No PC' : (mon.kind ?? source) === 'buy' ? 'Comprar' : 'Capturar';
    const label = 'Nv. ' + mon.level + ' · ' + when;
    return leagueMonCard(mon, null, 0, { label, types: true });
  }).join('') || '<p class="league-empty" style="grid-column:1/-1">Adicione Pokémon para planejar o time.</p>';
  if (target.nextElementSibling?.matches('[data-league-target-places]')) target.nextElementSibling.remove();
  if (plan?.projected) {
    const notes = plan.target.filter(mon => mon.acquire?.kind === 'catch').map(mon => '<div><b>'
      + leagueEscape(leagueName(mon.plannedDex)) + '</b><small>' + leagueEscape(mon.acquire.hunt) + '</small></div>');
    if (notes.length) target.insertAdjacentHTML('afterend', '<div class="league-alt" data-league-target-places>' + notes.join('') + '</div>');
  }
}

function leagueSchedule(profile, region, stages) {
  const signature = JSON.stringify([leagueStore.current, region.id, profile]);
  if (signature === leagueV.signature) {
    leagueDrawScores(profile, region, stages);
    leagueDrawPlan(profile, region, stages);
    return;
  }
  leagueV.signature = signature;
  leagueV.results = [];
  leagueV.plan = null;
  leagueV.series = null;
  const version = ++leagueV.version;
  const next = leagueNext(profile, region, stages);
  const fights = [next, ...stages].filter(Boolean).filter((stage, index, all) => all.indexOf(stage) === index);
  const task = function* () {
    if (profile.party.length) for (const stage of fights) {
      leagueV.results[stage.index] = leagueEvaluate(LEAGUE, profile.party, profile.trainer, [stage], 48);
      yield;
    }
    if (profile.party.length) {
      leagueV.series = leagueEvaluate(LEAGUE, profile.party, profile.trainer, stages.slice(8), 48);
      yield;
    }
    if (next && leagueReached(profile, region)) {
      const upcoming = stages.slice(next.index);
      leagueV.plan = yield* leaguePlan(LEAGUE, leagueSimProfile(profile), next.kind === 'gym' ? [next] : upcoming,
        upcoming.slice(next.kind === 'gym' ? 1 : 0), region);
      if (leagueV.plan.goalTeam && state.mode === 'league') leagueDrawPlan(profile, region, stages);
      if (leagueV.plan.goalTeam) {
        const target = yield* leagueV.plan.goalTeam;
        leagueV.plan.target = target;
        leagueV.plan.projected = true;
      }
    }
  }();
  leagueV.pending = true;
  leagueDrawScores(profile, region, stages);
  leagueDrawPlan(profile, region, stages);
  const pump = () => {
    if (version !== leagueV.version) return;
    const until = performance.now() + 20;
    do {
      const step = task.next();
      leagueV.pending = !step.done;
    } while (leagueV.pending && performance.now() < until);
    if (state.mode === 'league') leagueDrawScores(profile, region, stages);
    if (leagueV.pending) setTimeout(pump, 0);
    else if (state.mode === 'league') leagueDrawPlan(profile, region, stages);
  };
  setTimeout(pump, 0);
}

function renderLeague() {
  if (!LEAGUE) { leagueRoot.textContent = 'Dados da Liga indisponíveis nesta versão do catálogo.'; return; }
  const profile = leagueProfile();
  if (leagueV.profile !== leagueStore.current) {
    leagueV.profile = leagueStore.current;
    leagueV.region = '';
    leagueV.stage = null;
    leagueV.signature = '';
    leagueV.version++;
  }
  if (!profile.starter && !profile.party.length && !Object.keys(profile.progress).length) {
    leagueCatches.signature = '';
    leagueCatches.version++;
    leagueRoot.innerHTML = leagueStartScreen(profile);
    leagueDrawSync();
    return;
  }
  if (!leagueV.region) leagueV.region = leagueDefaultRegion(profile);
  const region = leagueRegion();
  const stages = leagueOpponents(LEAGUE, region, profile);
  leagueRoot.innerHTML = leagueMainScreen(profile, region, stages);
  leagueDrawSync();
  leagueSchedule(profile, region, stages);
  leagueScheduleCaptures(profile, region, stages);
}

const leagueDialog = document.createElement('dialog');
leagueDialog.className = 'league-dialog';
leagueDialog.setAttribute('aria-labelledby', 'league-dialog-title');
document.body.append(leagueDialog);
for (const root of [leagueRoot, leagueDialog]) {
  root.addEventListener('load', event => {
    const img = event.target;
    if (!img.matches('.league-art img, .league-badge img, .league-portrait img')) return;
    if (img.classList.contains('league-sprite')) {
      const box = measureSprite(img);
      if (box) {
        // Scale the opaque drawing to 78% of the square, including sprites with large transparent margins.
        const scale = 78 / Math.max(box.width, box.height);
        img.style.width = (box.w * scale) + '%';
        img.style.height = (box.h * scale) + '%';
        img.style.left = (50 - (box.left + box.width / 2) * scale) + '%';
        img.style.top = (50 - (box.top + box.height / 2) * scale) + '%';
      }
    }
    img.parentElement.classList.add('has-image');
  }, true);
}
const leagueField = (name, label, content) => '<label>' + label + '<select name="' + name + '">' + content + '</select></label>';
const leagueFields = html => '<div class="league-fields">' + html + '</div>';
const leagueLegend = (title, body) => '<fieldset><legend>' + title + '</legend>' + body + '</fieldset>';

function leagueOpen(title, body, submit, extras = '', submitLabel = 'Salvar') {
  const open = leagueDialog.open;
  leagueDialog.innerHTML = '<div class="dlg-head"><h2 id="league-dialog-title">' + leagueEscape(title)
    + '</h2><button type="button" data-league-close aria-label="Fechar">×</button></div>'
    + '<form class="dlg-body">' + body + '<p role="alert" hidden></p><div class="league-dialog-foot">' + extras
    + (submit ? '<button type="button" data-league-close>Cancelar</button><button type="submit" class="league-primary">'
      + leagueEscape(submitLabel) + '</button>' : '') + '</div></form>';
  const form = leagueDialog.querySelector('form');
  const error = form.querySelector('[role="alert"]');
  for (const button of leagueDialog.querySelectorAll('[data-league-close]')) button.addEventListener('click', () => leagueDialog.close());
  if (submit) form.addEventListener('submit', event => {
    event.preventDefault();
    const message = submit(new FormData(form));
    error.textContent = message ?? '';
    error.hidden = !message;
  });
  if (!open) leagueDialog.showModal();
  else leagueDialog.querySelector('button').focus();
  return form;
}

function leagueChanged(options = {}) {
  if (options.progress) {
    leagueV.region = leagueDefaultRegion(leagueProfile());
    leagueV.stage = null;
  }
  const focus = document.activeElement;
  const attr = focus && [...focus.attributes].find(attribute => ['data-league-action', 'data-league-region',
    'data-league-stage', 'data-league-profile'].includes(attribute.name));
  leagueSave();
  renderLeague();
  if (attr) leagueRoot.querySelector('[' + attr.name + '="' + CSS.escape(attr.value) + '"]')?.focus({ preventScroll: true });
}

function leagueDone(options) {
  leagueDialog.close();
  leagueChanged(options);
}

const leagueDexValue = value => {
  const text = String(value ?? '').trim();
  return Number(Object.values(HUNT.species).find(species => key(species.name) === key(text))?.id ?? (HUNT.species[text] ? text : 0));
};
const leagueMoveValue = value => {
  const text = String(value ?? '').trim();
  return Object.hasOwn(LEAGUE.moves, text) ? text
    : Object.keys(LEAGUE.moves).find(id => key(LEAGUE.moves[id].name) === key(text));
};
const leagueSafeNumber = (value, min, max) => value == null || value === '' || !Number.isFinite(Number(value))
  ? null : Math.round(leagueClamp(Number(value), min, max));
const leagueReadNumbers = (fields, prefix, min, max) => {
  const values = LEAGUE_STATS.map(stat => leagueSafeNumber(fields.get(prefix + stat), min, max));
  if (values.every(value => value === null)) return null;
  return values.every(value => value !== null) ? values : false;
};
const leagueSpeciesList = () => '<datalist id="league-species-options">' + huntSpecies.map(mon =>
  '<option value="' + leagueEscape(mon.name) + '"></option>').join('') + '</datalist>';
const leagueMoveList = () => '<datalist id="league-move-options">' + Object.values(LEAGUE.moves)
  .sort((a, b) => a.name.localeCompare(b.name, 'pt-BR')).map(move => '<option value="' + leagueEscape(move.name) + '"></option>').join('') + '</datalist>';
const leagueSpeciesInput = (dex, label = 'Pokémon') => '<label>' + label
  + '<input name="species" list="league-species-options" placeholder="Nome ou número" value="' + leagueEscape(leagueName(dex))
  + '" autocomplete="off" required></label>';

function leagueCreateProfile() {
  leagueOpen('Novo treinador', '<label>Nome <input name="name" type="text" maxlength="48" required></label>', fields => {
    const name = fields.get('name').trim();
    if (!name) return 'Informe um nome.';
    const id = 'perfil-' + Date.now();
    leagueStore.profiles[id] = leagueDefault(name);
    leagueStore.current = id;
    leagueDone();
  }, '', 'Criar perfil');
}

// Destructive buttons ask for a second click instead of acting at once.
function leagueArm(button, label) {
  if (button.dataset.armed) return true;
  const original = button.textContent;
  button.dataset.armed = '1';
  button.textContent = label;
  setTimeout(() => {
    if (!button.isConnected) return;
    delete button.dataset.armed;
    button.textContent = original;
  }, 4000);
  return false;
}

const leagueHint = text => '<small class="league-hint">' + text + '</small>';
const leagueHinted = (field, text) => field.replace(/<\/label>$/, leagueHint(text) + '</label>');

function leagueSettings() {
  const profile = leagueProfile();
  const water = leagueHasWater(profile);
  const surf = profile.manual?.surf ? profile.surf : profile.surf || water;
  const form = leagueOpen('Ajustes do guia', leagueFields(
    '<label>Nome do treinador<input name="name" maxlength="48" value="' + leagueEscape(profile.name) + '"></label>'
    + leagueInput('trainer', 'Nível do treinador', profile.trainer, 1, 99999)
    + leagueHinted(leagueInput('trainerXp', 'XP total do treinador', profile.trainerXp, 0, 1e15), 'Opcional. Deixa o tempo de treino mais preciso.')
    + leagueHinted(leagueInput('goal', 'Meta de vitória (%)', profile.goal, 1, 100), 'Chance mínima para o guia dizer que uma luta está pronta.')
    + leagueHinted(leagueInput('bonus', 'Bônus de XP (%)', profile.bonus, 0, 10000), 'Soma dos bônus ativos, como o do voto.')
    + leagueHinted(leagueInput('budget', 'Orçamento (₽)', profile.budget, 0, 1e12), 'Limite para comprar TMs, HMs e Pokémon.')
    + leagueInput('candies', 'Doces Dourados na Bolsa', profile.candies, 0, 999)
    + leagueField('starter', 'Inicial', leagueOption(-1, 'Não informado', profile.starter)
      + LEAGUE.starters.map(dex => leagueOption(dex, leagueName(dex), profile.starter)).join(''))
    + leagueCheck('keepStarter', 'Manter o inicial no time-alvo', profile.keepStarter))
    + leagueLegend('Captura', leagueFields(leagueCheck('vip', 'Tenho VIP', profile.vip)
      + ['poke-ball', 'great-ball', 'net-ball', 'ultra-ball'].map((id, i) =>
        leagueInput(id, ['Poké Balls', 'Great Balls', 'Net Balls', 'Ultra Balls'][i], profile.balls?.[id], 0, 1e7)).join('')))
    + leagueLegend('Acesso de caça', leagueFields(leagueCheck('surf', 'Posso usar Surf', surf)
      + leagueCheck('diver', 'Roupa de Mergulhador', profile.diver)
      + leagueField('rod', 'Vara de pesca', [['', 'Nenhuma'], ['old', 'Vara velha'], ['good', 'Vara boa'], ['super', 'Super vara']]
        .map(([id, label]) => leagueOption(id, label, profile.rod)).join(''))
      + '<small class="league-hint league-wide">' + (water ? 'Seu time tem um Pokémon de Água, então o Surf vem marcado.'
        : 'Marque quando tiver um Pokémon de Água no time.') + '</small>'))
    + leagueLegend('Golpes a ensinar', leagueFields(leagueCheck('hm', 'HMs compatíveis', profile.machines.hm)
      + leagueCheck('mini', 'Mini TMs', profile.machines.mini) + leagueCheck('tm', 'TMs raras', profile.machines.tm))), fields => {
    profile.name = fields.get('name').trim() || profile.name;
    for (const [name, fallback, min, max] of [['trainer', 5, 1, 99999], ['trainerXp', null, 0, 1e15], ['goal', 80, 1, 100],
      ['bonus', 0, 0, 10000], ['budget', 0, 0, 1e12], ['candies', 0, 0, 999], ['starter', -1, -1, 386]]) {
      const value = leagueSafeNumber(fields.get(name), min, max) ?? fallback;
      if (profile[name] !== value) {
        profile[name] = value;
        profile.manual[name] = true;
      }
    }
    if (surf !== fields.has('surf')) {
      profile.surf = fields.has('surf');
      profile.manual.surf = true;
    }
    for (const name of ['keepStarter', 'diver', 'vip']) if (profile[name] !== fields.has(name)) {
      profile[name] = fields.has(name);
      profile.manual[name] = true;
    }
    profile.machines = Object.fromEntries(['hm', 'mini', 'tm'].map(id => [id, fields.has(id)]));
    profile.rod = fields.get('rod');
    const balls = Object.fromEntries(['poke-ball', 'great-ball', 'net-ball', 'ultra-ball'].flatMap(id => {
      const count = leagueSafeNumber(fields.get(id), 0, 1e7);
      return count === null ? [] : [[id, count]];
    }));
    if (JSON.stringify(balls) !== JSON.stringify(profile.balls)) {
      profile.balls = balls;
      profile.manual.balls = true;
    }
    leagueDone();
  }, '<button type="button" class="league-remove" data-league-delete-profile>Excluir perfil</button>');
  const remove = form.querySelector('[data-league-delete-profile]');
  remove.addEventListener('click', () => {
    if (!leagueArm(remove, 'Confirmar exclusão de ' + profile.name)) return;
    delete leagueStore.profiles[leagueStore.current];
    leagueStore.current = Object.keys(leagueStore.profiles)[0] ?? 'local';
    if (!leagueStore.profiles[leagueStore.current]) leagueStore.profiles[leagueStore.current] = leagueDefault();
    leagueDone();
  });
}

function leagueProgress() {
  const profile = leagueProfile();
  const region = leagueRegion();
  const current = profile.progress[region.id] ?? {};
  const champions = region.id === 'kanto' ? leagueLegend('Liga de Kanto', leagueFields(
    leagueCheck('rematch', 'Usar times da revanche', current.rematch)
    + leagueField('blue', 'Time do Blue', leagueOption('', 'Considerar as três variantes', profile.blue)
      + LEAGUE.blue.map(id => leagueOption(id, 'Ás: ' + leagueName(LEAGUE.teams[id].at(-1).dex), profile.blue)).join('')))) : '';
  const form = leagueOpen('Progresso · ' + region.name, leagueLegend('Insígnias', leagueFields(region.gyms.map(gym =>
    leagueCheck('badge-' + gym.badge, leagueEscape(leagueText(gym.badgeName) + ' · ' + leagueText(gym.name)), current.badges?.includes(gym.badge))).join('')))
    + leagueFields((region.id !== 'kanto' ? leagueCheck('pass', 'Tenho o Passe de ' + region.name, current.pass) : '')
      + leagueCheck('won', 'Já venci o Campeão', current.won)
      + leagueHinted(leagueInput('attempt', 'Elite vencida nesta tentativa', current.attempt ?? 0, 0, 4), 'Quantos da Elite dos Quatro você já venceu sem perder.')) + champions, fields => {
    const updated = {
      badges: region.gyms.filter(gym => fields.has('badge-' + gym.badge)).map(gym => gym.badge),
      won: fields.has('won'), pass: fields.has('pass'), attempt: leagueSafeNumber(fields.get('attempt'), 0, 4) ?? 0,
      rematch: fields.has('rematch'), manual: { badges: true, won: true, pass: true, attempt: true },
    };
    if (updated.won) updated.badges = region.gyms.map(gym => gym.badge);
    profile.progress[region.id] = updated;
    if (region.id === 'kanto') {
      const pick = fields.get('blue');
      profile.blue = pick && pick.includes(updated.rematch ? '_REMATCH_' : '_FIRST_') ? pick : '';
    }
    leagueV.stage = null;
    leagueDone();
  });
  // The Blue picker lists only the teams that match the rematch box, so a choice is never dropped on save.
  const rematch = form.elements.rematch;
  const blue = form.elements.blue;
  if (rematch && blue) {
    const sync = () => {
      const kind = rematch.checked ? '_REMATCH_' : '_FIRST_';
      for (const option of blue.options) option.hidden = option.disabled = !!option.value && !option.value.includes(kind);
      if (blue.selectedOptions[0]?.disabled) blue.value = '';
    };
    rematch.addEventListener('change', sync);
    sync();
  }
}

function leagueEditMon(zone, index) {
  const profile = leagueProfile();
  const array = profile[zone];
  if (!['party', 'box', 'wanted'].includes(zone)) return;
  const existing = array[index];
  const mon = existing ?? { level: Math.min(profile.trainer, 100), kind: 'catch' };
  const advanced = '<details><summary>IVs e atributos da ficha</summary>'
    + leagueLegend('IVs', '<div class="league-fields league-ivs">' + HUNT_IVS.map(([stat, name], i) =>
      leagueInput('iv-' + stat, name, mon.ivs?.[i], 0, 31)).join('') + '</div>')
    + leagueLegend('Atributos exatos', '<div class="league-fields league-ivs">' + HUNT_IVS.map(([stat, name], i) =>
      leagueInput('stat-' + stat, name, mon.stats?.[i], 1, 1e6)).join('') + '</div>') + '</details>';
  const moveInputs = Array.from({ length: 4 }, (_, i) => '<label>Golpe ' + (i + 1)
    + '<input name="move-' + i + '" list="league-move-options" value="' + leagueEscape(LEAGUE.moves[mon.moves?.[i]]?.name)
    + '" autocomplete="off"></label>').join('');
  const extras = existing ? '<button type="button" data-league-move="remove" class="league-remove">Remover</button>'
    + (zone === 'party' && index > 0 ? '<button type="button" data-league-move="lead">Tornar líder</button>' : '')
    + (zone === 'box' || zone === 'wanted' ? '<button type="button" data-league-move="party">Levar ao time</button>' : '')
    + (zone === 'party' ? '<button type="button" data-league-move="box">Guardar no PC</button>' : '') : '';
  const form = leagueOpen(existing ? leagueName(mon.dex) : 'Adicionar Pokémon', '<div class="league-ocr-box"><label>Preencher com um print'
    + '<input type="file" name="image" accept="image/*"></label><small data-league-ocr role="status">'
    + 'Envie um print da ficha ou do cartão do PC; o guia lê espécie, nível, natureza, IVs e golpes.</small></div>'
    + leagueSpeciesList() + leagueMoveList()
    + leagueFields(leagueSpeciesInput(mon.dex) + leagueInput('level', 'Nível', mon.level, 1, 1000)
      + '<small class="league-hint league-wide" data-league-level-note role="status"></small>'
      + leagueField('nature', 'Natureza', leagueOption('', 'Não informada', mon.nature ?? '')
        + NATURES.map((name, i) => leagueOption(i, name, mon.nature)).join(''))
      + leagueInput('xp', 'XP total do Pokémon', mon.xp, 0, 1e15)
      + leagueCheck('shiny', 'Shiny', mon.shiny) + leagueCheck('candy', 'Já usou Doce Dourado', mon.candy)
      + leagueCheck('share', 'Usa Exp. Share', mon.share) + leagueCheck('pin', 'Fixar no time-alvo', mon.pin)
      + (zone === 'wanted' ? leagueField('kind', 'Como obter', leagueOption('catch', 'Capturar', mon.kind) + leagueOption('buy', 'Comprar', mon.kind))
        + leagueInput('price', 'Preço da oferta (₽)', mon.price, 0, 1e12) : ''))
    + leagueLegend('Golpes conhecidos', leagueFields(moveInputs + '<small class="league-hint league-wide" data-league-move-note role="status"></small>'))
    + advanced, fields => {
    const dex = leagueDexValue(fields.get('species'));
    const level = leagueSafeNumber(fields.get('level'), 1, 1000);
    if (!dex || !level) return 'Informe uma espécie e um nível válidos.';
    if (zone === 'party' && array.some((entry, i) => i !== index && entry.dex === dex)) return 'Essa espécie já está na equipe.';
    const ivs = leagueReadNumbers(fields, 'iv-', 0, 31);
    const stats = leagueReadNumbers(fields, 'stat-', 1, 1e6);
    if (ivs === false || stats === false) return 'Preencha os seis valores de cada grupo ou deixe o grupo em branco.';
    const moves = [];
    for (let i = 0; i < 4; i++) {
      const raw = fields.get('move-' + i);
      if (!raw.trim()) continue;
      const id = leagueMoveValue(raw);
      if (!id) return 'Golpe desconhecido: ' + raw;
      if (!moves.includes(id)) moves.push(id);
    }
    const changedSpeciesOrLevel = !!existing && (existing.dex !== dex || existing.level !== level);
    const xp = leagueSafeNumber(fields.get('xp'), 0, 1e15);
    const entry = { ...mon, dex, level, nature: leagueSafeNumber(fields.get('nature'), 0, 24), ivs,
      stats: changedSpeciesOrLevel && JSON.stringify(stats) === JSON.stringify(existing.stats) ? null : stats, moves,
      xp: changedSpeciesOrLevel && xp === existing.xp ? null : xp, shiny: fields.has('shiny'), candy: fields.has('candy'),
      share: fields.has('share'), pin: fields.has('pin') };
    if (zone === 'wanted') Object.assign(entry, { kind: fields.get('kind'), price: leagueSafeNumber(fields.get('price'), 0, 1e12) });
    entry.manual = { ...existing?.manual };
    for (const field of ['dex', 'level', 'nature', 'ivs', 'stats', 'moves', 'xp', 'shiny', 'candy', 'share', 'pin']) {
      if (!leagueSame(existing?.[field], entry[field])) entry.manual[field] = true;
    }
    // Moves filled by the guide for the new level are not a hand edit.
    if (!movesTouched && !existing?.manual?.moves) delete entry.manual.moves;
    if (existing) array[index] = entry;
    else array.push(entry);
    // A Pokémon never passes the trainer's level in the game.
    if (zone !== 'wanted' && level > profile.trainer) profile.trainer = level;
    leagueDone();
  }, extras);
  const moveFields = Array.from({ length: 4 }, (_, i) => form.elements['move-' + i]);
  let movesTouched = !!existing?.manual?.moves;
  for (const field of moveFields) field.addEventListener('input', () => { movesTouched = true; });
  const refreshForm = () => {
    const dex = leagueDexValue(form.elements.species.value);
    const level = leagueSafeNumber(form.elements.level.value, 1, 1000);
    const levelNote = form.querySelector('[data-league-level-note]');
    levelNote.textContent = zone !== 'wanted' && level > profile.trainer
      ? 'Ao salvar, o treinador sobe do Nv. ' + profile.trainer + ' para o Nv. ' + level + ', porque o Pokémon não passa do nível do treinador.' : '';
    if (movesTouched || !dex || !level || (existing && dex === existing.dex && level === existing.level)) return;
    const moves = leagueMoves(LEAGUE, { dex, level });
    moveFields.forEach((field, i) => { field.value = LEAGUE.moves[moves[i]]?.name ?? ''; });
    form.querySelector('[data-league-move-note]').textContent = 'Golpes preenchidos com os melhores que ' + leagueName(dex)
      + ' aprende até o Nv. ' + level + '. Troque se os dele forem outros.';
  };
  form.elements.level.addEventListener('input', refreshForm);
  form.elements.species.addEventListener('change', refreshForm);
  refreshForm();
  const file = form.elements.image;
  file.addEventListener('change', async () => {
    const image = file.files[0];
    if (!image) return;
    const output = form.querySelector('[data-league-ocr]');
    try {
      const found = await recognizeHuntImage(image, text => { output.textContent = text; });
      if (!form.isConnected) return;
      if (found.species) form.elements.species.value = found.species.name;
      if (found.level) form.elements.level.value = found.level;
      if (found.nature !== undefined) form.elements.nature.value = found.nature;
      if (found.shiny !== undefined) form.elements.shiny.checked = found.shiny;
      for (const [offset, stat] of LEAGUE_STATS.entries()) {
        if (found.ivs) form.elements['iv-' + stat].value = found.ivs[offset];
        if (found.stats) form.elements['stat-' + stat].value = found.stats[offset];
      }
      if (found.moves?.length) movesTouched = true;
      found.moves?.forEach((id, offset) => { form.elements['move-' + offset].value = LEAGUE.moves[id]?.name ?? ''; });
      refreshForm();
      output.textContent = found.species || found.level || found.stats || found.ivs ? 'Confira os dados lidos e salve.'
        : 'A leitura falhou. Tente um recorte da ficha ou do cartão.';
    } catch (error) { output.textContent = 'Erro ao ler o print: ' + error.message; }
  });
  for (const button of form.querySelectorAll('[data-league-move]')) button.addEventListener('click', () => {
    const action = button.dataset.leagueMove;
    const error = form.querySelector('[role="alert"]');
    if (action === 'party' && (profile.party.length === 6 || profile.party.some(entry => entry.dex === mon.dex))) {
      error.textContent = 'Libere uma vaga no time e confira se a espécie já está nele.';
      error.hidden = false;
      return;
    }
    if (action === 'remove' && !leagueArm(button, 'Confirmar remoção')) return;
    if (action === 'lead') array.unshift(array.splice(index, 1)[0]);
    else if (action === 'box' || action === 'party') profile[action].push(array.splice(index, 1)[0]);
    else array.splice(index, 1);
    profile.manual.party = true;
    leagueDone();
  });
}

function leagueCollection(zone) {
  const collection = leagueProfile()[zone];
  const title = zone === 'box' ? 'Pokémon no PC' : 'Planos de captura e compra';
  const cards = collection.map((mon, index) => leagueMonCard(mon, zone, index, {
    types: true, label: zone === 'wanted' ? (mon.kind === 'buy' ? 'Comprar'
      : HUNT.hunts.find(hunt => hunt.id === mon.huntId)?.name ?? 'Capturar') : undefined,
  })).join('');
  const form = leagueOpen(title, cards ? '<div class="league-party">' + cards + '</div>'
    : '<p class="league-empty">' + (zone === 'box' ? 'Adicione Pokémon ou importe as páginas do seu PC.' : 'Guarde aqui as espécies que quer obter.') + '</p>',
  null, (zone === 'wanted' ? '<button type="button" data-league-show-captures>Ver capturas recomendadas</button>' : '')
  + '<button type="button" data-league-edit="' + zone + '" data-index="' + collection.length + '">Adicionar Pokémon</button>');
  form.querySelector('[data-league-show-captures]')?.addEventListener('click', () => {
    leagueDialog.close();
    leagueShowCaptures();
  });
  form.querySelectorAll('[data-league-edit]').forEach(button => button.addEventListener('click', () => leagueEditMon(zone, Number(button.dataset.index))));
}

function leagueImportMon(input) {
  if (!input || typeof input !== 'object') return null;
  const dex = Number(input.dex);
  const level = leagueSafeNumber(input.level, 1, 1000);
  if (!HUNT.species[dex] || level === null) return null;
  const mon = { dex, level };
  if (typeof input.id === 'string' && /^[\w-]{1,100}$/.test(input.id)) mon.id = input.id;
  for (const [field, min, max] of [['nature', 0, 24], ['xp', 0, 1e15]]) {
    const value = field === 'nature' && typeof input.nature === 'string'
      ? NATURES.findIndex(name => key(name) === key(input.nature)) : leagueSafeNumber(input[field], min, max);
    if (value !== null && value >= 0) mon[field] = value;
  }
  for (const [field, min, max] of [['ivs', 0, 31], ['stats', 1, 1e6]]) {
    if (Array.isArray(input[field]) && input[field].length === 6 && input[field].every(value => Number.isInteger(value) && value >= min && value <= max)) {
      mon[field] = [...input[field]];
    }
  }
  for (const name of ['shiny', 'candy', 'share']) if (typeof input[name] === 'boolean') mon[name] = input[name];
  if (Array.isArray(input.moves)) mon.moves = input.moves.slice(0, 4).map(leagueMoveValue).filter(Boolean);
  return mon;
}

function leagueReadImport(text) {
  text = text.trim();
  if (/^(?:https?:\/\/|#liga\?)/i.test(text)) {
    const hash = new URL(text, location.href).hash;
    if (!hash.startsWith('#liga?')) throw new Error('Cole um link de importação do Guia da Liga.');
    const params = new URLSearchParams(hash.slice(6));
    const account = params.get('conta');
    if (account && !params.has('dados')) {
      const synced = leagueSync.accounts.get(account);
      if (synced) return synced;
      throw new Error('Este link só traz o nome da conta (' + account + '). Abra o guia neste navegador, com o PokeAFK Tools 2.10 ou mais novo, '
        + 'ou use Copiar para Liga no jogo e cole os dados aqui.');
    }
    text = params.get('dados') ?? '';
  }
  if (text.length > 300000) throw new Error('Dados muito grandes. Importe em partes.');
  let raw;
  try { raw = JSON.parse(text); } catch (error) {
    if (!(error instanceof SyntaxError)) throw error;
    throw new Error('A exportação está incompleta ou ilegível. Copie os dados novamente no PokeAFK Tools.');
  }
  return leagueParseImport(raw);
}

function leagueParseImport(raw) {
  if (raw?.v !== 1 || raw.type && raw.type !== 'pokeafk-liga') throw new Error('Use uma exportação válida do PokeAFK Tools.');
  const result = { account: typeof raw.account === 'string' ? raw.account.trim().slice(0, 48) : '', progress: {} };
  for (const [field, min, max] of [['trainer', 1, 99999], ['trainerXp', 0, 1e15], ['budget', 0, 1e12], ['candies', 0, 999], ['bonus', 0, 10000],
    ['partySize', 0, 6], ['boxSize', 0, 100000], ['at', 0, 1e14]]) {
    const value = leagueSafeNumber(raw[field], min, max);
    if (value !== null) result[field] = value;
  }
  for (const field of ['diver', 'surf', 'vip']) if (typeof raw[field] === 'boolean') result[field] = raw[field];
  if (raw.balls && typeof raw.balls === 'object') result.balls = Object.fromEntries(
    Object.keys(LEAGUE.ballValues).flatMap(id => {
      const count = leagueSafeNumber(raw.balls[id], 0, 1e7);
      return count === null ? [] : [[id, count]];
    }));
  if (LEAGUE.starters.includes(raw.starter)) result.starter = raw.starter;
  for (const [field, limit] of [['party', 6], ['box', 600], ['sheets', 160]]) {
    if (Array.isArray(raw[field])) result[field] = raw[field].slice(0, limit).map(leagueImportMon).filter(Boolean);
  }
  if (LEAGUE.hunt.species[raw.sighting?.dex]) {
    const offer = leagueImportMon(raw.sighting);
    const price = leagueSafeNumber(raw.sighting.price, 0, 1e12);
    if (offer && price !== null) result.offer = { ...offer, price, kind: 'buy' };
  }
  if (Array.isArray(raw.offers)) result.offers = raw.offers.slice(0, 60).flatMap(input => {
    const offer = leagueImportMon(input);
    const price = leagueSafeNumber(input?.price, 0, 1e12);
    return !offer || price === null ? [] : [{ ...offer, price, kind: 'buy' }];
  });
  for (const { id } of LEAGUE.regions) {
    const source = raw.progress?.[id];
    if (!source || typeof source !== 'object') continue;
    const entry = {};
    if (Array.isArray(source.badges)) entry.badges = [...new Set(source.badges.filter(badge => Number.isInteger(badge) && badge >= 1 && badge <= 8))];
    if (typeof source.won === 'boolean') entry.won = source.won;
    if (typeof source.pass === 'boolean') entry.pass = source.pass;
    const attempt = leagueSafeNumber(source.attempt, 0, 4);
    if (attempt !== null) entry.attempt = attempt;
    result.progress[id] = entry;
  }
  return result;
}

const leagueSameImportMon = (a, b) => a.dex === b.dex && a.level === b.level && !!a.shiny === !!b.shiny;

function leagueImportMatch(input, entries) {
  const exact = input.id && entries.find(entry => entry.id === input.id);
  if (exact) return exact;
  const matches = entries.filter(entry => (!entry.id || !input.id) && leagueSameImportMon(entry, input));
  return matches.length === 1 ? matches[0] : null;
}

function leagueMergeMon(input, existing) {
  if (!existing) return input;
  const merged = { ...existing };
  for (const [key, value] of Object.entries(input)) if (!existing.manual?.[key]) merged[key] = value;
  if (merged.level !== existing.level && input.xp === undefined && !existing.manual?.xp) delete merged.xp;
  if (!existing.manual?.stats && input.stats === undefined && ['dex', 'level', 'shiny', 'nature', 'ivs'].some(field =>
    input[field] !== undefined && JSON.stringify(merged[field]) !== JSON.stringify(existing[field]))) delete merged.stats;
  return merged;
}

// Hand edits block imported values; this lists them so the player can choose the game data instead.
function leagueManualFields(profile) {
  const imported = ['trainer', 'trainerXp', 'budget', 'candies', 'bonus', 'starter', 'diver', 'surf', 'vip', 'balls'];
  const count = Object.keys(profile.manual ?? {}).filter(key => imported.includes(key)).length
    + Object.values(profile.progress).reduce((sum, row) => sum + Object.keys(row.manual ?? {}).length, 0);
  const mons = [...profile.party, ...profile.box].filter(mon => Object.keys(mon.manual ?? {}).length).length;
  return { count, mons };
}

function leagueClearManual(profile) {
  profile.manual = {};
  for (const row of Object.values(profile.progress)) row.manual = {};
  for (const mon of [...profile.party, ...profile.box]) mon.manual = {};
}

// A profile nobody touched (the one the page creates on first visit) is replaced by the first import.
const leagueUntouched = profile => profile && !profile.party.length && !profile.box.length && !(profile.starter > 0)
  && !Object.keys(profile.progress).length && !profile.account && profile.name === leagueDefault().name;

function leagueApplyImport(id, data, override = false, silent = false) {
  const profile = id === '+' ? leagueDefault(data.account || 'Treinador importado') : leagueStore.profiles[id];
  if (!profile) return;
  if (id === '+') {
    id = 'importado-' + Date.now();
    if (leagueUntouched(leagueStore.profiles[leagueStore.current]) && Object.keys(leagueStore.profiles).length === 1) {
      delete leagueStore.profiles[leagueStore.current];
    }
  }
  // One game account feeds one profile.
  if (data.account) {
    for (const other of Object.values(leagueStore.profiles)) if (other !== profile && other.account === data.account) delete other.account;
    profile.account = data.account;
  }
  if (override) leagueClearManual(profile);
  for (const field of ['trainer', 'trainerXp', 'budget', 'candies', 'bonus', 'starter', 'diver', 'surf', 'vip']) {
    if (data[field] !== undefined && !profile.manual[field]) profile[field] = data[field];
  }
  if (data.balls && !profile.manual.balls) profile.balls = { ...profile.balls, ...data.balls };
  if (data.offers) profile.offers = data.offers;
  for (const [region, entry] of Object.entries(data.progress)) {
    const old = profile.progress[region] ?? {};
    profile.progress[region] = { ...old };
    for (const [field, value] of Object.entries(entry)) if (!old.manual?.[field]) profile.progress[region][field] = value;
  }
  const originalTeam = [...profile.party, ...profile.box];
  for (const zone of ['party', 'box']) {
    if (!data[zone]) continue;
    const originals = profile[zone];
    const updated = new Map();
    const additions = [];
    const incoming = data[zone].map(item => {
      const current = leagueImportMatch(item, originals);
      const merged = leagueMergeMon(item, current ?? leagueImportMatch(item, originalTeam));
      if (current) updated.set(current, merged);
      else additions.push(merged);
      return merged;
    });
    if (zone === 'party') {
      profile.party = profile.manual.party
        ? [...originals.map(item => updated.get(item) ?? item), ...additions].slice(0, 6) : incoming;
    } else {
      // With every box Pokémon read, the ones not in it left the game's PC; hand-added ones (no id) stay.
      const complete = data.boxSize !== undefined && data.box.length >= data.boxSize;
      const unseen = originals.filter(item => !updated.has(item) && !(complete && item.id));
      profile.box = [...unseen, ...incoming].slice(0, 600);
    }
  }
  const partyIds = new Set(profile.party.map(mon => mon.id).filter(Boolean));
  profile.box = profile.box.filter(mon => !partyIds.has(mon.id));
  const observed = [...(data.party ?? []), ...(data.box ?? [])];
  for (const sheet of data.sheets ?? []) {
    const card = leagueImportMatch(sheet, observed);
    if (card && !leagueSameImportMon(card, sheet)) continue;
    const entries = [...profile.party, ...profile.box];
    const match = leagueImportMatch(sheet, entries);
    if (match) Object.assign(match, leagueMergeMon(sheet, match));
    else if (profile.box.length < 600 && (sheet.id || (data.sheets.length === 1
      && !entries.some(mon => leagueSameImportMon(mon, sheet))))) profile.box.push(sheet);
  }
  if (data.offer && !profile.wanted.some(mon => mon.kind === 'buy' && mon.dex === data.offer.dex && mon.price === data.offer.price && mon.level === data.offer.level)) {
    profile.wanted.push(data.offer);
  }
  if (!(profile.starter > 0) && !profile.manual.starter) {
    // The Kanto starter is the only starter line in the team, else the only one in the team and the PC.
    const lines = mons => LEAGUE.starters.filter(dex => leagueLine(LEAGUE, dex).some(stage => mons.some(mon => mon.dex === stage)));
    const party = lines(profile.party);
    const all = lines([...profile.party, ...profile.box]);
    profile.starter = party.length === 1 ? party[0] : all.length === 1 ? all[0] : -1;
  }
  profile.observed = Date.now();
  if (data.at) profile.syncedAt = data.at;
  leagueStore.profiles[id] = profile;
  if (silent) {
    leagueSave();
    if (id === leagueStore.current && state.mode === 'league') leagueChanged();
    return;
  }
  leagueStore.current = id;
  leagueDone({ progress: true });
}

const leagueProgressCount = data => Object.values(data.progress).filter(entry => entry.won || entry.pass || entry.attempt
  || entry.badges?.length).length;

function leaguePreviewImport(data) {
  const matching = Object.keys(leagueStore.profiles).find(id => data.account && leagueStore.profiles[id].account === data.account)
    ?? Object.keys(leagueStore.profiles).find(id => !leagueStore.profiles[id].account && key(leagueStore.profiles[id].name) === key(data.account));
  const defaultId = matching ?? (data.account ? '+' : leagueStore.current);
  const facts = [data.trainer ? 'Treinador Nv. ' + data.trainer : '', data.budget !== undefined ? 'Saldo ₽ ' + leagueNumber.format(data.budget) : '',
    data.party ? data.party.length + ' no time' : '',
    data.box?.length ? data.box.length + (data.boxSize > data.box.length ? ' de ' + data.boxSize : '') + ' no PC' : '',
    data.sheets?.length ? leaguePlural(data.sheets.length, 'ficha', 'fichas') : '',
    data.offer ? '1 oferta' : data.offers?.length ? data.offers.length + ' ofertas' : '',
    leagueProgressCount(data) ? 'Progresso de ' + leaguePlural(leagueProgressCount(data), 'região', 'regiões') : ''].filter(Boolean);
  const form = leagueOpen('Conferir importação', '<p><b>' + leagueEscape(data.account || 'Exportação do jogo') + '</b></p><p class="league-muted">'
    + leagueEscape(facts.join(' · ') || 'Nenhum dado de equipe ou de progresso nesta exportação.') + '</p>'
    + leagueFields(leagueField('profile', 'Aplicar ao perfil', Object.entries(leagueStore.profiles).map(([id, profile]) => leagueOption(id, profile.name, defaultId)).join('')
      + leagueOption('+', '+ Criar perfil', defaultId)) + '<div class="league-wide" data-league-manual></div>')
    + (data.at ? '<p class="league-hint">O perfil fica vinculado à conta ' + leagueEscape(data.account)
      + ': os dados novos do jogo entram sozinhos enquanto o guia estiver aberto neste navegador.</p>' : ''),
    fields => { leagueApplyImport(fields.get('profile'), data, fields.has('override')); }, '', 'Aplicar importação');
  const box = form.querySelector('[data-league-manual]');
  const sync = () => {
    const profile = leagueStore.profiles[form.elements.profile.value];
    const { count, mons } = profile ? leagueManualFields(profile) : { count: 0, mons: 0 };
    const parts = [count ? leaguePlural(count, 'dado do perfil', 'dados do perfil') : '', mons ? leaguePlural(mons, 'Pokémon', 'Pokémon') : ''].filter(Boolean);
    box.innerHTML = parts.length ? '<p class="league-muted">' + leagueEscape('Este perfil tem edições feitas à mão (' + parts.join(' e ')
      + '). Por padrão, elas ficam como estão.') + '</p>' + leagueCheck('override', 'Usar os dados do jogo também no que foi editado à mão', false) : '';
  };
  form.elements.profile.addEventListener('change', sync);
  sync();
}

function leagueImport() {
  leagueOpen('Importar do jogo', '<p>' + leagueExportHelp + '</p><p class="league-muted">Para incluir o PC inteiro, passe pelas páginas da caixa antes de exportar.</p>'
    + '<label>Cole os dados ou o link copiado do PokeAFK Tools<textarea name="data" rows="6" required></textarea></label>',
    fields => {
      let data;
      try { data = leagueReadImport(fields.get('data')); } catch (error) { return error.message; }
      leaguePreviewImport(data);
    }, '', 'Continuar');
}

function leagueHash() {
  if (!/^#liga(?:\?|$)/.test(location.hash) || !LEAGUE) return;
  const params = new URLSearchParams(location.hash.split('?')[1]);
  const payload = params.get('dados');
  const account = params.get('conta');
  state.mode = 'league';
  history.replaceState(null, '', location.pathname + location.search + '#liga');
  if (account && !payload) {
    leagueSync.wanted = account;
    clearTimeout(leagueSync.wantedTimer);
    if (leagueSync.accounts.has(account)) leagueSyncWanted();
    else leagueSync.wantedTimer = setTimeout(leagueSyncMissing, 3000);
    return;
  }
  if (payload) {
    try { leaguePreviewImport(leagueReadImport(payload)); }
    catch (error) { leagueOpen('Importação da Liga', '<p>' + leagueEscape(error.message) + '</p>'); }
  }
}

// ---- Sincronização com o PokeAFK Tools ----
const leagueAgo = at => {
  const minutes = Math.round((Date.now() - at) / 60000);
  if (minutes < 1) return 'agora';
  if (minutes < 60) return 'há ' + minutes + ' min';
  if (minutes < 1440) return 'há ' + Math.round(minutes / 60) + ' h';
  return 'há ' + Math.round(minutes / 1440) + ' d';
};

// New game data goes into the linked profiles by itself; hand edits stay (manual marks), as in an import.
function leagueSyncApply() {
  leagueSync.timer = 0;
  if (leagueDialog.open) { leagueSync.pending = true; return; }
  for (const [id, profile] of Object.entries(leagueStore.profiles)) {
    const data = profile.account && leagueSync.accounts.get(profile.account);
    if (data?.at > (profile.syncedAt ?? 0)) leagueApplyImport(id, data, false, true);
  }
  leagueSyncWanted();
  if (LEAGUE && state.mode === 'league') leagueDrawSync();
}

// "Abrir Guia da Liga" in the game names the account: show its profile, or offer to create one.
function leagueSyncWanted() {
  const account = leagueSync.wanted;
  const data = account && leagueSync.accounts.get(account);
  if (!data) return;
  leagueSync.wanted = '';
  clearTimeout(leagueSync.wantedTimer);
  const id = Object.keys(leagueStore.profiles).find(other => leagueStore.profiles[other].account === account);
  if (!id) { leaguePreviewImport(data); return; }
  if (leagueStore.current === id) return;
  leagueStore.current = id;
  leagueChanged({ progress: true });
}

function leagueSyncMissing() {
  const account = leagueSync.wanted;
  if (!account) return;
  leagueSync.wanted = '';
  leagueOpen('Importação da Liga', '<p>' + leagueEscape(leagueSync.installed
    ? 'O PokeAFK Tools está ativo nesta página, mas ainda não salvou dados da conta ' + account
      + '. No jogo, abra o PC e toque de novo em Abrir Guia da Liga.'
    : 'Os dados da conta ' + account + ' não chegaram. O guia recebe os dados do PokeAFK Tools 2.10 ou mais novo, '
      + 'no mesmo navegador do jogo. Atualize o script ou, no jogo, use Copiar para Liga e cole em Importar do jogo.') + '</p>');
}

function leagueDrawSync() {
  const slot = leagueRoot.querySelector('[data-league-sync]');
  if (!slot) return;
  const profile = leagueProfile();
  const linked = profile.account && leagueSync.accounts.get(profile.account);
  const others = [...leagueSync.accounts.values()].filter(data =>
    !Object.values(leagueStore.profiles).some(other => other.account === data.account));
  const rows = [];
  if (profile.account) {
    const text = linked ? 'Conta ' + profile.account + ' · dados do jogo ' + leagueAgo(linked.at)
      : 'Vinculado à conta ' + profile.account + (leagueSync.installed ? ' · sem dados salvos: abra o PC no jogo'
        : leagueSync.settled ? ' · os dados novos chegam com o PokeAFK Tools 2.10 neste navegador' : '');
    rows.push('<div class="league-sync-row" data-status="' + (linked ? 'won' : 'warn') + '"><span>' + (linked ? leagueIcons.won : leagueIcons.warn)
      + leagueEscape(text) + '</span><button type="button" class="league-quiet" data-league-action="unlink">Desvincular</button></div>');
  }
  for (const data of others) {
    rows.push('<div class="league-sync-row"><span>' + leagueEscape('Conta do jogo encontrada: ' + data.account + ' · ' + leagueAgo(data.at))
      + '</span><button type="button" data-league-sync-use="' + leagueEscape(data.account) + '">Usar dados</button></div>');
  }
  slot.innerHTML = rows.join('');
  slot.hidden = !rows.length;
}

window.addEventListener('message', event => {
  const message = event.data;
  if (event.origin !== location.origin || message?.source !== 'pokeafk-tools' || message.type !== 'liga-sync'
    || typeof message.accounts !== 'string' || !LEAGUE) return;
  let list;
  try { list = JSON.parse(message.accounts); } catch { return; }
  const accounts = new Map();
  for (const raw of Array.isArray(list) ? list : []) {
    let data;
    // An account saved by an older or newer format is skipped; the others still sync.
    try { data = leagueParseImport(raw); } catch (error) { console.warn('Guia da Liga: conta ignorada.', error.message); continue; }
    if (data.account && data.at) accounts.set(data.account, data);
  }
  leagueSync.installed = true;
  leagueSync.accounts = accounts;
  clearTimeout(leagueSync.timer);
  // While the player browses the PC, a game tab saves every few seconds: wait for it to settle.
  leagueSync.timer = setTimeout(leagueSyncApply, leagueSync.settled ? 2500 : 0);
  leagueSync.settled = true;
  if (state.mode === 'league') leagueDrawSync();
});
leagueDialog.addEventListener('close', () => {
  if (!leagueSync.pending) return;
  leagueSync.pending = false;
  leagueSyncApply();
});
window.postMessage({ source: 'pokeafk-guide', type: 'liga-request' }, location.origin);
setTimeout(() => { leagueSync.settled = true; if (LEAGUE && state.mode === 'league') leagueDrawSync(); }, 2000);
setInterval(() => { if (LEAGUE && state.mode === 'league') leagueDrawSync(); }, 60000);

leagueRoot.addEventListener('change', event => {
  const filter = event.target.dataset.leagueCapture;
  if (filter === 'goal' || filter === 'nowOnly') {
    leagueCatches[filter] = filter === 'goal' ? event.target.value : event.target.value === 'true';
    const region = leagueRegion();
    const profile = leagueProfile();
    leagueScheduleCaptures(profile, region, leagueOpponents(LEAGUE, region, profile));
    return;
  }
  if (!event.target.matches('[data-league-profile]')) return;
  const id = event.target.value;
  if (Object.hasOwn(leagueStore.profiles, id)) {
    leagueStore.current = id;
    leagueChanged();
  }
});

// Selecting a fight from far away (the trail, the list, "Ver confronto") brings its panel into view.
function leagueRevealDetail() {
  const detail = leagueRoot.querySelector('[data-league-detail]');
  if (!detail) return;
  const box = detail.getBoundingClientRect();
  const head = document.querySelector('header');
  const top = head && /sticky|fixed/.test(getComputedStyle(head).position) ? head.offsetHeight : 0;
  if (box.top >= top && box.top < innerHeight - 120) return;
  const smooth = !matchMedia('(prefers-reduced-motion: reduce)').matches;
  scrollTo({ top: scrollY + box.top - top - 12, behavior: smooth ? 'smooth' : 'auto' });
  detail.focus({ preventScroll: true });
}

// Recording a win also asks for the new levels, since the plan only knows what the player tells it.
function leagueWinDialog(stage) {
  const profile = leagueProfile();
  const region = leagueRegion();
  const plan = leagueV.plan;
  const planned = plan?.best && leagueNext(profile, region, leagueOpponents(LEAGUE, region, profile))?.index === stage.index ? plan.best : null;
  const levelOf = (mon, index) => {
    const trained = planned?.party?.find(entry => entry.dex === mon.dex);
    return Math.max(mon.level, trained?.level ?? 0, planned?.pokemon?.dex === mon.dex && planned.to ? planned.to : 0) || mon.level;
  };
  const levels = profile.party.map(levelOf);
  const trainer = Math.max(profile.trainer, planned?.trainer ?? 0, ...levels);
  const fields = leagueInput('trainer', 'Nível do treinador', trainer, 1, 99999)
    + profile.party.map((mon, index) => leagueInput('level-' + index, leagueName(mon.dex), levels[index], 1, 1000)).join('');
  leagueOpen('Vitória sobre ' + leagueText(stage.name), '<p class="league-muted">Confira os níveis de agora para o guia planejar a próxima luta. '
    + (planned ? 'Os valores vêm do plano que o guia sugeriu.' : 'Os valores são os que estavam salvos.') + '</p>'
    + leagueFields(fields)
    + '<p class="league-muted">Se estiver com o jogo aberto, importar traz tudo de uma vez: <button type="button" data-league-win-import>Importar do jogo</button></p>',
  values => {
    const row = profile.progress[region.id] ?? { badges: [], manual: {} };
    row.manual ??= {};
    if (stage.kind === 'gym') {
      row.badges = [...new Set([...(row.badges ?? []), stage.badge])];
      row.manual.badges = true;
    } else if (stage.kind === 'champion') {
      row.won = true;
      row.manual.won = true;
      if (LEAGUE.prizes[region.id]?.includes(LEAGUE.candy.item)) profile.candies++;
    } else {
      row.attempt = stage.index - 7;
      row.manual.attempt = true;
    }
    profile.progress[region.id] = row;
    profile.party = profile.party.map((mon, index) => {
      const level = leagueSafeNumber(values.get('level-' + index), 1, 1000) ?? mon.level;
      if (level === mon.level) return mon;
      // Levels typed here follow the game, so a later import may still replace them.
      const moves = mon.manual?.moves ? mon.moves : leagueMoves(LEAGUE, { ...mon, level });
      return { ...mon, level, moves, xp: null, stats: mon.manual?.stats ? mon.stats : null };
    });
    profile.trainer = Math.max(leagueSafeNumber(values.get('trainer'), 1, 99999) ?? profile.trainer, leagueHighest(profile));
    leagueV.stage = null;
    leagueDone({ progress: stage.kind === 'champion' });
  }, '', 'Registrar vitória');
  leagueDialog.querySelector('[data-league-win-import]').addEventListener('click', leagueImport);
}

function leagueShowCaptures(stage) {
  // From the Champion's card, show the captures for the Champion unless it is already the next hard fight.
  if (stage?.kind === 'champion' && leagueCatches.goal === 'next' && leagueCatches.target?.index !== stage.index) {
    leagueCatches.goal = 'champion';
    const select = leagueRoot.querySelector('[data-league-capture="goal"]');
    if (select) select.value = 'champion';
    const region = leagueRegion();
    const profile = leagueProfile();
    leagueScheduleCaptures(profile, region, leagueOpponents(LEAGUE, region, profile));
  }
  const title = document.getElementById('league-catches-title');
  title?.focus({ preventScroll: true });
  title?.scrollIntoView({ block: 'start' });
}

leagueRoot.addEventListener('click', event => {
  const control = event.target.closest('button');
  if (!control || !LEAGUE) return;
  const profile = leagueProfile();
  if (control.hasAttribute('data-league-sync-use')) {
    const data = leagueSync.accounts.get(control.dataset.leagueSyncUse);
    if (data) leaguePreviewImport(data);
    return;
  }
  if (control.dataset.leagueAction === 'unlink') {
    delete profile.account;
    delete profile.syncedAt;
    leagueChanged();
    return;
  }
  if (control.hasAttribute('data-league-save-capture')) {
    const captured = leagueCatches.result?.ideas.find(idea => idea.caught.dex === Number(control.dataset.leagueSaveCapture));
    if (captured && !profile.wanted.some(mon => mon.kind === 'catch' && mon.dex === captured.caught.dex)) {
      profile.wanted.push({ ...captured.caught, kind: 'catch', price: captured.capture.price, huntId: captured.capture.hunt.id });
      leagueSave();
      control.disabled = true;
      control.textContent = 'Salvo ✓';
      const region = leagueRegion();
      leagueSchedule(profile, region, leagueOpponents(LEAGUE, region, profile));
    }
    return;
  }
  const { leagueStarter, leagueRegion: region, leagueStage, leagueEdit, index, leagueAction } = control.dataset;
  if (leagueStarter) {
    const dex = Number(leagueStarter);
    const mon = { dex, level: LEAGUE.starterLevel, ivs: Array(6).fill(LEAGUE.starterIv), nature: 0 };
    mon.moves = leagueMoves(LEAGUE, mon);
    profile.starter = dex;
    profile.party = [mon];
    if (!Object.keys(profile.balls ?? {}).length) profile.balls = { 'poke-ball': LEAGUE.startingBag['poke-ball'] };
    profile.trainer = Math.max(profile.trainer, mon.level);
    leagueChanged();
    leagueRoot.querySelector('[aria-pressed="true"][data-league-stage]')?.focus({ preventScroll: true });
  } else if (region) {
    leagueV.region = region;
    leagueV.stage = null;
    leagueChanged();
  } else if (leagueStage !== undefined) {
    leagueV.stage = Number(leagueStage);
    const current = leagueRegion();
    leagueDrawScores(profile, current, leagueOpponents(LEAGUE, current, profile));
    leagueRevealDetail();
  } else if (leagueEdit) leagueEditMon(leagueEdit, Number(index));
  else if (leagueAction === 'new-profile') leagueCreateProfile();
  else if (leagueAction === 'manual-start') {
    profile.starter = -1;
    leagueChanged();
    leagueEditMon('party', 0);
  } else if (leagueAction === 'raise-trainer') {
    profile.trainer = Math.max(profile.trainer, leagueHighest(profile));
    leagueChanged();
  }
  else if (leagueAction === 'settings') leagueSettings();
  else if (leagueAction === 'progress') leagueProgress();
  else if (leagueAction === 'box' || leagueAction === 'wanted') leagueCollection(leagueAction);
  else if (leagueAction === 'import') leagueImport();
  else if (leagueAction === 'show-captures') {
    const region = leagueRegion();
    leagueShowCaptures(leagueOpponents(LEAGUE, region, profile)[leagueV.stage]);
  }
  else if (leagueAction === 'save-plan') {
    const proposed = leagueV.plan?.best;
    if (!proposed) return;
    if (!profile.wanted.some(mon => mon.dex === proposed.pokemon.dex && mon.kind === proposed.kind)) {
      profile.wanted.push({ ...proposed.pokemon, kind: proposed.kind, price: proposed.price });
    }
    leagueChanged();
    leagueCollection('wanted');
  } else if (leagueAction === 'win') {
    const current = leagueRegion();
    leagueWinDialog(leagueOpponents(LEAGUE, current, profile)[leagueV.stage]);
  }
});
leagueHash();
window.addEventListener('hashchange', () => { if (/^#liga(?:\?|$)/.test(location.hash)) { leagueHash(); render(); } });
