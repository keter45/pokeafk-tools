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
