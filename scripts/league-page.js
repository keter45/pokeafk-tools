const leagueRoot = document.getElementById('league');
const leagueStorage = 'pafk-league-v1';
const leagueV = { profile: '', region: '', stage: null, results: [], plan: null, version: 0, signature: '' };
const leagueCatches = { series: false, nowOnly: false, signature: '', version: 0, result: null };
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
const leagueStatus = { won: '✓ Vencido', next: 'Próximo', locked: 'Bloqueado' };

function leagueMonCard(mon, zone, index, options = {}) {
  if (!mon) return '<button type="button" class="league-mon is-empty" data-league-edit="' + zone + '" data-index="' + index + '"><b>+</b>Adicionar</button>';
  const click = zone && '<button type="button" class="league-mon' + (options.lead ? ' is-active' : '')
    + '" data-league-edit="' + zone + '" data-index="' + index + '" aria-label="' + leagueEscape(leagueName(mon.dex) || 'Adicionar Pokémon') + '">';
  const species = HUNT.species[mon.dex];
  if (!species) return '';
  const status = options.label ?? ('Nv. ' + (mon.level ?? mon.lv));
  return (click || '<div class="league-mon">') + leagueArt(mon.dex, mon.shiny)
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
      + (stage.index === selected) + '" aria-label="' + leagueEscape(leagueText(stage.name) + ' · ' + leagueStatus[status]) + '">'
      + (stage.kind === 'gym' ? leagueBadge(region, stage) : leaguePortrait(stage))
      + '<span>' + leagueEscape(leagueText(stage.name)) + '</span><small>' + leagueStatus[status] + '</small></button>';
  };
  return '<div class="league-route"><div class="league-track" role="group" aria-label="Insígnias">' + stages.slice(0, 8).map(button).join('')
    + '</div><div class="league-track league-track-final" role="group" aria-label="Elite dos Quatro e Campeão">'
    + stages.slice(8).map(button).join('') + '</div></div>';
}

const leagueToolbar = profile => '<div class="league-bar"><div class="league-line"><h2>Guia da Liga</h2></div><div class="league-line">'
  + '<label><span class="league-muted">Treinador</span><select data-league-profile aria-label="Treinador">'
  + Object.entries(leagueStore.profiles).map(([id, other]) => leagueOption(id, other.name, leagueStore.current)).join('')
  + leagueOption('+', '+ Novo perfil', '') + '</select></label>'
  + '<button type="button" data-league-action="import">Importar</button><button type="button" data-league-action="settings">Ajustes'
  + (profile.starter ? ' · ' + profile.goal + '%' : '') + '</button></div></div>';

function leagueStartScreen(profile) {
  return leagueToolbar(profile) + '<section class="league-panel league-onboard"><div class="league-card-title"><div>'
    + '<small>Kanto</small><h2>Escolha seu inicial</h2></div></div><div class="league-starters">'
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
    const sub = won ? '✓ Liga vencida' : reached ? count + '/8 insígnias' : 'Bloqueada';
    return '<button type="button" class="league-region" data-league-region="' + item.id + '" aria-pressed="' + (item.id === region.id)
      + '"><b>' + item.name + '</b><small>' + sub + '</small><span class="league-meter" data-ready="' + !!won + '" aria-hidden="true">'
      + '<span style="--chance:' + (won ? 100 : count * 12.5) + '%"></span></span></button>';
  }).join('');
  const starter = profile.starter > 0 ? leagueName(profile.starter) : 'Inicial não informado';
  const locked = !leagueReached(profile, region);
  return leagueToolbar(profile) + '<div class="league-shell"><section class="league-panel"><div class="league-card-title">'
    + '<h3>Jornada</h3><button type="button" data-league-action="progress">Editar progresso</button></div>'
    + '<div class="league-regions" role="group" aria-label="Regiões">' + regionBar + '</div><div style="height:12px"></div>'
    + leagueTrail(profile, region, stages, next) + '</section>'
    + '<div class="league-columns"><div class="league-stack">'
    + '<section class="league-panel league-action" data-league-next aria-live="polite"></section>'
    + '<section class="league-panel"><div class="league-card-title"><div><h3>Seu time</h3><small>Nv. ' + profile.trainer + ' · '
    + leagueEscape(starter) + '</small></div><div class="league-line"><button type="button" data-league-action="box">PC · ' + profile.box.length
    + '</button><button type="button" data-league-action="wanted">Capturar ou comprar</button></div></div>'
    + '<div class="league-party">' + Array.from({ length: 6 }, (_, index) => leagueMonCard(profile.party[index], 'party', index,
      { types: true, lead: index === 0, label: profile.party[index]?.level > profile.trainer ? 'Acima do seu nível' : undefined })).join('') + '</div>'
    + '<details><summary>Time-alvo</summary><div data-league-target class="league-party"></div></details>'
    + '</section>' + leagueCapturePanel(stages.at(-1)) + '</div><div class="league-stack"><section class="league-panel league-detail" data-league-detail></section>'
    + '<section class="league-panel"><div class="league-card-title"><h3>Chances por batalha</h3><small>AUTO · meta ' + profile.goal + '%</small></div>'
    + '<p class="league-muted" data-league-series style="margin:0 0 10px"></p>'
    + '<div data-league-scores class="league-match-list"></div></section></div></div>'
    + (locked ? '<span class="league-muted">Veja os confrontos. O plano de treino aparece quando esta região estiver disponível.</span>' : '')
    + '</div>';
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
  if (!scores.children.length) scores.innerHTML = stages.map(stage => {
    const chance = leagueV.results[stage.index]?.chance;
    return '<button type="button" class="league-match" data-league-stage="' + stage.index + '" aria-pressed="' + (stage.index === at)
      + '" aria-label="' + leagueEscape(leagueText(stage.name) + ' · ' + (chance == null ? 'sem estimativa' : leaguePct(chance))) + '">'
      + leaguePortrait(stage) + '<b>' + leagueEscape(leagueText(stage.name)) + '</b><span class="league-meter" aria-hidden="true" data-ready="'
      + (chance >= profile.goal / 100) + '"><span style="--chance:' + (chance ?? 0) * 100 + '%"></span></span>'
      + '<b>' + leaguePct(chance) + '</b></button>';
  }).join('');
  else for (const [index, button] of [...scores.children].entries()) {
    const chance = leagueV.results[index]?.chance;
    const meter = button.querySelector('.league-meter');
    meter.dataset.ready = String(chance >= profile.goal / 100);
    meter.firstChild.style.setProperty('--chance', (chance ?? 0) * 100 + '%');
    button.lastChild.textContent = leaguePct(chance);
    button.setAttribute('aria-label', leagueText(stages[index].name) + ' · ' + (chance == null ? 'sem estimativa' : leaguePct(chance)));
  }
  const series = leagueRoot.querySelector('[data-league-series]');
  if (series) series.textContent = leagueV.series
    ? 'Liga completa · ' + leaguePct(leagueV.series.chance) + (leagueV.series.partial ? ' · estimativa parcial' : '')
    : leagueV.pending && profile.party.length ? 'Calculando a sequência da Liga…' : '';
  const detail = leagueRoot.querySelector('[data-league-detail]');
  const status = leagueStepState(profile, region, selected, next);
  const range = result?.spread && result.spread[0] !== result.spread[1] ? ' · ' + result.spread.map(leaguePct).join('–') + ' entre variantes' : '';
  const rivals = selected.variants.length > 1 && selected.kind === 'champion' ? ' · ' + selected.variants.length + ' times possíveis' : '';
  const regionHint = !leagueReached(profile, region) ? ' · Passe necessário' : '';
  const stageTitle = selected.badgeName ? 'Insígnia ' + leagueText(selected.badgeName) : selected.kind === 'champion' ? 'Campeão' : 'Elite ' + (selected.index - 7);
  const statusLine = result ? (result.partial ? 'Estimativa parcial' : 'Estimativa') + range
    : leagueV.pending ? 'Calculando…' : 'Adicione um Pokémon apto';
  const squad = LEAGUE.teams[selected.variants[0]];
  const html = '<div class="league-card-title" style="margin:0"><div class="league-line">' + leaguePortrait(selected)
    + '<div><small>' + leagueEscape(stageTitle + (selected.city ? ' · ' + selected.city : '') + rivals) + '</small><h3>'
    + leagueEscape(leagueText(selected.name)) + '</h3></div></div><div><b>' + leaguePct(result?.chance) + '</b><br><small>'
    + leagueEscape(leagueStatus[status] + regionHint) + '</small></div></div>'
    + '<div class="league-rival">' + squad.map(mon => leagueMonCard(mon, null, 0, { types: true })).join('') + '</div>'
    + '<div class="league-line"><small>' + leagueEscape(statusLine) + '</small>'
    + (status === 'next' ? '<button type="button" data-league-action="win">Marcar vitória</button>' : '')
    + (selected.kind === 'champion' ? '<button type="button" data-league-action="show-captures">Ver capturas recomendadas</button>' : '')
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

function leagueCapturePanel(final) {
  return '<section class="league-panel league-captures" aria-labelledby="league-catches-title">'
    + '<div class="league-card-title"><h3 id="league-catches-title" tabindex="-1">Capturas recomendadas</h3>'
    + '<div class="league-line">' + leaguePortrait(final) + '<b>' + leagueEscape(leagueText(final.name)) + '</b></div></div>'
    + '<div class="league-line league-catch-controls"><label>Objetivo <select data-league-capture="series">'
    + leagueOption('false', 'Campeão', leagueCatches.series) + leagueOption('true', 'Liga inteira', leagueCatches.series) + '</select></label>'
    + '<label>Hunts <select data-league-capture="nowOnly">'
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
  const label = leagueCatches.series ? 'Liga inteira' : 'Contra ' + leagueText(final.name);
  const change = idea.replaces ? 'Entra no lugar de ' + leagueName(idea.replaces) : '';
  const rivalCount = Math.max(...final.variants.map(id => LEAGUE.teams[id].length));
  const defeats = rivalCount - solo.remaining;
  const rivalProgress = data.baselineChampion && idea.champion && idea.champion.chance === data.baselineChampion.chance
    && (data.baselineChampion.remaining - idea.champion.remaining) >= 0.05
    ? number.format(rivalCount - data.baselineChampion.remaining) + ' → ' + number.format(rivalCount - idea.champion.remaining) : '';
  const backup = 'Sozinho contra ' + leagueText(final.name) + ' · ' + number.format(defeats) + ' nocautes em média';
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
    + '</b><small class="' + (open ? 'league-catch-open' : 'league-muted') + '">' + leagueEscape(access + availability) + '</small></div>'
    + '<small>' + leagueEscape(details.join(' · ')) + '</small><div class="league-catch-metric">'
    + '<div><small>' + leagueEscape(label) + '</small><strong>' + chance + '</strong></div>'
    + (leagueCatches.series && idea.champion ? '<div><small>Campeão</small><strong>' + range(data.baselineChampion, idea.champion) + '</strong></div>' : '')
    + (rivalProgress ? '<div><small>Nocautes contra ' + leagueEscape(leagueText(final.name)) + '</small><strong>' + rivalProgress + '</strong></div>' : '')
    + '</div>' + (change ? '<small>' + leagueEscape(change) + '</small>' : '')
    + '<small>' + leagueEscape(backup) + '</small>' + leagueCaptureAdvantage(trained, final)
    + '<div class="league-line league-catch-actions">'
    + (open && profile.party[0] ? leagueHuntLink(profile.party[0], profile, hunt) : '')
    + '<button type="button" data-league-save-capture="' + caught.dex + '"' + (saved ? ' disabled' : '') + '>'
    + (saved ? 'Salvo ✓' : 'Guardar captura') + '</button></div></article>';
}

function leagueDrawCaptures(profile, region, stages) {
  const label = leagueRoot.querySelector('[data-league-capture-status]');
  const grid = leagueRoot.querySelector('[data-league-capture-results]');
  if (!label || !grid) return;
  const data = leagueCatches.result;
  if (!leagueReached(profile, region)) {
    label.textContent = 'As capturas de ' + region.name + ' aparecem após obter o passe.';
  } else if (!data) {
    label.textContent = 'Comparando espécies, evoluções e locais de captura…';
  } else if (!data.ideas.length) {
    label.textContent = 'Nenhuma captura nova nas hunts deste filtro. Confira os acessos ou veja as opções até a Liga.';
  } else {
    label.textContent = 'Chances estimadas com o time preparado para a Liga · Treinador Nv. ' + data.trainer;
  }
  grid.innerHTML = data?.ideas.map(idea => leagueCaptureCard(idea, data, profile, stages.at(-1))).join('') ?? '';
}

function leagueScheduleCaptures(profile, region, stages) {
  const { wanted, ...input } = profile;
  const signature = JSON.stringify([leagueStore.current, region.id, input, leagueCatches.series, leagueCatches.nowOnly]);
  if (signature === leagueCatches.signature) {
    leagueDrawCaptures(profile, region, stages);
    return;
  }
  leagueCatches.signature = signature;
  leagueCatches.result = null;
  const version = ++leagueCatches.version;
  leagueDrawCaptures(profile, region, stages);
  if (!leagueReached(profile, region)) return;
  const task = leagueCaptureSuggestions(LEAGUE, profile, region, stages.slice(8), leagueCatches);
  const pump = () => {
    if (version !== leagueCatches.version) return;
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
  if (!next || !leagueReached(profile, region) || !result) {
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
      + '<div class="league-metric"><strong>' + winValue + '</strong><small>' + winLabel + '</small></div>'
      + '<div class="league-metric"><strong>' + (result.price ? '₽ ' + leagueNumber.format(result.price) : '—') + '</strong><small>Custo estimado</small></div></div>'
      + (result.legs?.some(leg => leg.fallback) ? '<small>Treino inicial lento · mais de 2 golpes por abate</small>' : '') + nextMoves + capture
      + (result.trainer > profile.trainer && result.kind !== 'trainer' ? '<small>Treinador previsto · Nv. ' + result.trainer + '</small>' : '')
      + '<div class="league-line">' + (spot && (result.kind !== 'catch' || profile.party.length)
        ? leagueHuntLink(result.legs?.[0]?.share ?? (result.kind === 'catch' ? profile.party[0] : mon), profile, spot) : '')
      + shop + (result.kind === 'fight' ? '<button type="button" class="league-primary" data-league-stage="' + next.index + '">Ver confronto</button>' : '') + '</div>'
      + hunts + (plan.alternatives.length ? '<details><summary>Alternativas</summary><div class="league-alt">'
        + plan.alternatives.map(action => '<div><b>' + leagueEscape(leagueActionTitle(action, next)) + '</b><small>'
          + leagueDuration(action.hours) + ' · ' + leaguePct(action.result.chance) + (action.price ? ' · ₽ ' + leagueNumber.format(action.price) : '') + '</small></div>').join('')
        + '</div></details>' : '');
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
      leagueV.plan = yield* leaguePlan(LEAGUE, profile, next.kind === 'gym' ? [next] : upcoming,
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
    return;
  }
  if (!leagueV.region) leagueV.region = leagueDefaultRegion(profile);
  const region = leagueRegion();
  const stages = leagueOpponents(LEAGUE, region, profile);
  leagueRoot.innerHTML = leagueMainScreen(profile, region, stages);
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

function leagueOpen(title, body, submit, extras = '') {
  const open = leagueDialog.open;
  leagueDialog.innerHTML = '<div class="dlg-head"><h2 id="league-dialog-title">' + leagueEscape(title)
    + '</h2><button type="button" data-league-close aria-label="Fechar">×</button></div>'
    + '<form class="dlg-body">' + body + '<p role="alert" hidden></p><div class="league-dialog-foot">' + extras
    + (submit ? '<button type="submit" class="league-primary">Salvar</button>' : '') + '</div></form>';
  const form = leagueDialog.querySelector('form');
  const error = form.querySelector('[role="alert"]');
  leagueDialog.querySelector('[data-league-close]').addEventListener('click', () => leagueDialog.close());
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
  });
}

function leagueSettings() {
  const profile = leagueProfile();
  leagueOpen('Ajustes do guia', leagueFields(
    '<label>Nome do treinador<input name="name" maxlength="48" value="' + leagueEscape(profile.name) + '"></label>'
    + leagueInput('trainer', 'Nível do treinador', profile.trainer, 1, 99999)
    + leagueInput('trainerXp', 'XP total do treinador', profile.trainerXp, 0, 1e15)
    + leagueInput('goal', 'Meta de vitória (%)', profile.goal, 1, 100)
    + leagueInput('bonus', 'Bônus de XP (%)', profile.bonus, 0, 10000)
    + leagueInput('budget', 'Orçamento (₽)', profile.budget, 0, 1e12)
    + leagueInput('candies', 'Doces Dourados na Bolsa', profile.candies, 0, 999)
    + leagueField('starter', 'Inicial', leagueOption(-1, 'Não informado', profile.starter)
      + LEAGUE.starters.map(dex => leagueOption(dex, leagueName(dex), profile.starter)).join(''))
    + leagueCheck('keepStarter', 'Manter o inicial no time-alvo', profile.keepStarter))
    + leagueLegend('Captura', leagueFields(leagueCheck('vip', 'Tenho VIP', profile.vip)
      + ['poke-ball', 'great-ball', 'net-ball', 'ultra-ball'].map((id, i) =>
        leagueInput(id, ['Poké Balls', 'Great Balls', 'Net Balls', 'Ultra Balls'][i], profile.balls?.[id], 0, 1e7)).join('')))
    + leagueLegend('Acesso de caça', leagueFields(leagueCheck('surf', 'Time tem Pokémon de Água', profile.surf)
      + leagueCheck('diver', 'Roupa de Mergulhador', profile.diver)
      + leagueField('rod', 'Vara de pesca', [['', 'Nenhuma'], ['old', 'Vara velha'], ['good', 'Vara boa'], ['super', 'Super vara']]
        .map(([id, label]) => leagueOption(id, label, profile.rod)).join(''))))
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
    for (const name of ['keepStarter', 'surf', 'diver', 'vip']) if (profile[name] !== fields.has(name)) {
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
  });
}

function leagueProgress() {
  const profile = leagueProfile();
  const region = leagueRegion();
  const current = profile.progress[region.id] ?? {};
  const champions = region.id === 'kanto' ? leagueLegend('Liga de Kanto', leagueFields(
    leagueCheck('rematch', 'Usar times da revanche', current.rematch)
    + leagueField('blue', 'Time do Blue', leagueOption('', 'Considerar as três variantes', profile.blue)
      + LEAGUE.blue.map(id => leagueOption(id, leagueName(LEAGUE.teams[id].at(-1).dex)
        + (id.includes('_REMATCH_') ? ' · revanche' : ' · primeira Liga'), profile.blue)).join('')))) : '';
  leagueOpen('Progresso · ' + region.name, leagueLegend('Insígnias', leagueFields(region.gyms.map(gym =>
    leagueCheck('badge-' + gym.badge, leagueEscape(leagueText(gym.badgeName)), current.badges?.includes(gym.badge))).join('')))
    + leagueFields((region.id !== 'kanto' ? leagueCheck('pass', 'Tenho o Passe de ' + region.name, current.pass) : '')
      + leagueCheck('won', 'Já venci o Campeão', current.won)
      + leagueInput('attempt', 'Vitórias na tentativa atual', current.attempt ?? 0, 0, 4)) + champions, fields => {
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
  const form = leagueOpen(existing ? leagueName(mon.dex) : 'Adicionar Pokémon', leagueSpeciesList() + leagueMoveList()
    + leagueFields(leagueSpeciesInput(mon.dex) + leagueInput('level', 'Nível', mon.level, 1, 1000)
      + leagueField('nature', 'Natureza', leagueOption('', 'Não informada', mon.nature ?? '')
        + NATURES.map((name, i) => leagueOption(i, name, mon.nature)).join(''))
      + leagueInput('xp', 'XP total do Pokémon', mon.xp, 0, 1e15)
      + leagueCheck('shiny', 'Shiny', mon.shiny) + leagueCheck('candy', 'Já usou Doce Dourado', mon.candy)
      + leagueCheck('share', 'Usa Exp. Share', mon.share) + leagueCheck('pin', 'Fixar no time-alvo', mon.pin)
      + (zone === 'wanted' ? leagueField('kind', 'Como obter', leagueOption('catch', 'Capturar', mon.kind) + leagueOption('buy', 'Comprar', mon.kind))
        + leagueInput('price', 'Preço da oferta (₽)', mon.price, 0, 1e12) : ''))
    + leagueLegend('Golpes conhecidos', leagueFields(moveInputs)) + advanced
    + '<label>Ler ficha ou cartão <input type="file" name="image" accept="image/*"></label><small data-league-ocr role="status"></small>', fields => {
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
      if (JSON.stringify(existing?.[field]) !== JSON.stringify(entry[field])) entry.manual[field] = true;
    }
    if (existing) array[index] = entry;
    else array.push(entry);
    leagueDone();
  }, extras);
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
      found.moves?.forEach((id, offset) => { form.elements['move-' + offset].value = LEAGUE.moves[id]?.name ?? ''; });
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
    text = new URLSearchParams(hash.slice(6)).get('dados') ?? '';
  }
  if (text.length > 300000) throw new Error('Dados muito grandes. Importe em partes.');
  let raw;
  try { raw = JSON.parse(text); } catch (error) {
    if (!(error instanceof SyntaxError)) throw error;
    throw new Error('A exportação está incompleta ou ilegível. Copie os dados novamente no PokeAFK Tools.');
  }
  if (raw?.v !== 1 || raw.type && raw.type !== 'pokeafk-liga') throw new Error('Use uma exportação válida do PokeAFK Tools.');
  const result = { account: typeof raw.account === 'string' ? raw.account.trim().slice(0, 48) : '', progress: {} };
  for (const [field, min, max] of [['trainer', 1, 99999], ['trainerXp', 0, 1e15], ['budget', 0, 1e12], ['candies', 0, 999], ['bonus', 0, 10000]]) {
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
    if (/^\d{4}-\d{2}-\d{2}$/.test(source.today)) entry.today = source.today;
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

function leagueApplyImport(id, data) {
  const profile = id === '+' ? leagueDefault(data.account || 'Treinador importado') : leagueStore.profiles[id];
  if (!profile) return;
  if (id === '+') id = 'importado-' + Date.now();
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
      const unseen = originals.filter(item => !updated.has(item));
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
  if (!profile.starter) profile.starter = -1;
  profile.observed = Date.now();
  leagueStore.profiles[id] = profile;
  leagueStore.current = id;
  leagueDone({ progress: true });
}

function leaguePreviewImport(data) {
  const matching = Object.keys(leagueStore.profiles).find(id => key(leagueStore.profiles[id].name) === key(data.account));
  const defaultId = matching ?? (data.account ? '+' : leagueStore.current);
  const facts = [data.trainer ? 'Treinador Nv. ' + data.trainer : '', data.budget !== undefined ? 'Saldo ₽ ' + leagueNumber.format(data.budget) : '',
    data.party ? data.party.length + ' no time' : '',
    data.box?.length ? data.box.length + ' no PC' : '', data.sheets?.length ? data.sheets.length + ' fichas' : '',
    data.offer ? '1 oferta' : data.offers?.length ? data.offers.length + ' ofertas' : '',
    Object.keys(data.progress).length ? 'Progresso de ' + Object.keys(data.progress).length + ' região(ões)' : ''].filter(Boolean);
  leagueOpen('Conferir importação', '<p><b>' + leagueEscape(data.account || 'Exportação do jogo') + '</b></p><p class="league-muted">'
    + leagueEscape(facts.join(' · ') || 'Nenhum dado de equipe ou de progresso nesta exportação.') + '</p>'
    + leagueFields(leagueField('profile', 'Aplicar ao perfil', Object.entries(leagueStore.profiles).map(([id, profile]) => leagueOption(id, profile.name, defaultId)).join('')
      + leagueOption('+', '+ Criar perfil', defaultId))), fields => { leagueApplyImport(fields.get('profile'), data); });
}

function leagueImport() {
  leagueOpen('Importar do jogo', '<p>Abra o PC no jogo e visite as páginas que deseja incluir. Use “Abrir Guia da Liga” para carregar os dados direto nesta página.</p>'
    + '<label>Cole os dados ou o link copiado do PokeAFK Tools<textarea name="data" rows="6" required></textarea></label>',
    fields => {
      let data;
      try { data = leagueReadImport(fields.get('data')); } catch (error) { return error.message; }
      leaguePreviewImport(data);
    });
}

function leagueHash() {
  if (!/^#liga(?:\?|$)/.test(location.hash) || !LEAGUE) return;
  const params = new URLSearchParams(location.hash.split('?')[1]);
  const payload = params.get('dados');
  state.mode = 'league';
  history.replaceState(null, '', location.pathname + location.search + '#liga');
  if (payload) {
    try { leaguePreviewImport(leagueReadImport(payload)); }
    catch (error) { leagueOpen('Importação da Liga', '<p>' + leagueEscape(error.message) + '</p>'); }
  }
}

leagueRoot.addEventListener('change', event => {
  const filter = event.target.dataset.leagueCapture;
  if (filter === 'series' || filter === 'nowOnly') {
    leagueCatches[filter] = event.target.value === 'true';
    const region = leagueRegion();
    const profile = leagueProfile();
    leagueScheduleCaptures(profile, region, leagueOpponents(LEAGUE, region, profile));
    return;
  }
  if (!event.target.matches('[data-league-profile]')) return;
  const id = event.target.value;
  if (id === '+') {
    event.target.value = leagueStore.current;
    leagueCreateProfile();
  } else if (Object.hasOwn(leagueStore.profiles, id)) {
    leagueStore.current = id;
    leagueChanged();
  }
});

function leagueShowCaptures() {
  const title = document.getElementById('league-catches-title');
  title?.focus({ preventScroll: true });
  title?.scrollIntoView({ block: 'start' });
}

leagueRoot.addEventListener('click', event => {
  const control = event.target.closest('button');
  if (!control || !LEAGUE) return;
  const profile = leagueProfile();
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
  } else if (leagueEdit) leagueEditMon(leagueEdit, Number(index));
  else if (leagueAction === 'settings') leagueSettings();
  else if (leagueAction === 'progress') leagueProgress();
  else if (leagueAction === 'box' || leagueAction === 'wanted') leagueCollection(leagueAction);
  else if (leagueAction === 'import') leagueImport();
  else if (leagueAction === 'show-captures') leagueShowCaptures();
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
    const stage = leagueOpponents(LEAGUE, current, profile)[leagueV.stage];
    const row = profile.progress[current.id] ?? { badges: [], manual: {} };
    row.manual ??= {};
    if (stage.kind === 'gym') {
      row.badges = [...new Set([...(row.badges ?? []), stage.badge])];
      row.manual.badges = true;
    } else if (stage.kind === 'champion') {
      row.won = true;
      row.manual.won = true;
      if (LEAGUE.prizes[current.id]?.includes(LEAGUE.candy.item)) profile.candies++;
    } else {
      row.attempt = stage.index - 7;
      row.manual.attempt = true;
    }
    profile.progress[current.id] = row;
    leagueV.stage = null;
    leagueChanged({ progress: stage.kind === 'champion' });
  }
});
leagueHash();
window.addEventListener('hashchange', () => { if (/^#liga(?:\?|$)/.test(location.hash)) { leagueHash(); render(); } });
