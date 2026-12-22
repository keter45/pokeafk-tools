// Data of the Guia da Liga (league-sim.mjs): the league slice of the catalog plus the evolution lines, every
// move, the ball values and the capture price of each species in each hunt. Used by build-tierlist-page.mjs,
// which embeds it in tierlist.html and writes web/src/data/league.json for the beta page.
import { captureMargin, captureRules } from './capture.mjs';
import { inheritsFrom } from './core.mjs';

export function buildLeagueData(snapshot) {
  if (!snapshot.league) return null;
  const capture = captureRules(snapshot);
  const { passes: _passes, ...leagueRest } = snapshot.league;
  const data = { ...leagueRest, parents: {}, captures: {}, moves: { ...snapshot.league.moves },
    ballValues: { 'poke-ball': snapshot.capture?.balls?.poke, 'great-ball': snapshot.capture?.balls?.great,
      'net-ball': snapshot.capture?.balls?.net, 'ultra-ball': snapshot.capture?.balls?.ultra, 'afk-ball': snapshot.capture?.balls?.afk },
  };
  for (const species of snapshot.species) {
    data.parents[species.id] = [species.id];
    for (const move of species.moves) data.moves[move.key] = move;
  }
  for (const { move } of [...snapshot.hms, ...snapshot.tms]) data.moves[move.key] = move;
  for (const line of Object.values(data.parents)) {
    const next = line[0];
    for (const [parent, details] of Object.entries(data.pokemon)) {
      if (inheritsFrom(next, Number(parent)) && details.evolutions.some(rule => rule.into === next)) line.push(Number(parent));
    }
  }
  for (const line of Object.values(data.parents)) {
    for (let i = 1; i < line.length; i++) for (const parent of data.parents[line[i]] ?? []) {
      if (!line.includes(parent)) line.push(parent);
    }
  }
  for (const hunt of snapshot.hunts ?? []) {
    if (!data.regions.some(region => region.id === hunt.region)) continue;
    const entries = new Map();
    for (const { dex, fm } of hunt.slots) {
      if (fm || entries.has(dex)) continue;
      const caught = capture?.inHunt(hunt, dex);
      if (caught) entries.set(dex, [caught.level, Math.ceil(caught.price / (1 + captureMargin(snapshot.capture.profitSchedule)))]);
    }
    data.captures[hunt.id] = Object.fromEntries(entries);
  }
  return data;
}
