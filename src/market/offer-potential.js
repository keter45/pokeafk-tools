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
