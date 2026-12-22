// Looks for anomalies in the tier list, like the Victreebel one (2026-12-02: Growth + Leaf Storm let the
// Attack stack up to +6 and it scored 100). Run after a patch or a model change:
//   node scripts/auditar-tierlist.mjs [tm]
// It prints suspects to review by hand; many are real (Swords Dance doubles the damage, a stage-raising
// attack like Metal Claw stacks in the game). What to look for: a move that adds far more with the others
// than alone, a weak species in S or A, a Mega below its base form.
import { readFile } from 'node:fs/promises';
import { cheapMachinesOf } from '../modelo/core.mjs';
import { INTERNALS, battleStats } from '../modelo/rank-pokemon.mjs';
import { buildGuideParallel } from './guide-parallel.mjs';
import { buildHuntData } from '../modelo/hunt-data.mjs';

const { simulatePve, simulatePvp, simulateBoss, scoreHunt, classify, typeKey, CHART } = INTERNALS;
const withTm = process.argv[2] === 'tm';
const snapshot = JSON.parse(await readFile(new URL('../dados/pokepedia-data.json', import.meta.url), 'utf8'));
const competitive = JSON.parse(await readFile(new URL('../dados/competitive-data.json', import.meta.url), 'utf8'));
const machines = withTm ? [...snapshot.hms, ...snapshot.tms] : cheapMachinesOf(snapshot);
const rules = { focusPunchFails: withTm };
const huntData = buildHuntData(snapshot, CHART);
const guide = await buildGuideParallel(snapshot.species, { megaForms: snapshot.megaForms, competitive, machines, ...rules, snapshot, huntData });
const byName = new Map();
for (const species of snapshot.species) for (const move of species.moves) byName.set(move.name, move);
for (const machine of machines) byName.set(machine.move.name, machine.move);
const forms = new Map([...snapshot.species, ...snapshot.megaForms].map(species => [String(species.id), species]));
const total = stats => Object.values(stats).reduce((sum, value) => sum + value, 0);
const pct = value => `${Math.round(value * 100)}%`;
const LABEL = { pve: 'Hunt', pvp: 'PvP', boss: 'Boss' };

console.log(`Auditoria da lista ${withTm ? 'com TMs' : 'sem TMs'}.\n`);

// 1. Synergy (hunt and boss): the result without each move, and that move alone. The duel score is win or
// lose (not additive), so leaving out the main attack always looks like 100% there. The hunt uses the
// knockout capacity (before the spawn cap, which would hide everything).
const synergy = [];
for (const profile of Object.values(guide.profiles)) {
  const species = forms.get(String(profile.id));
  const types = new Set(species.types.map(typeKey));
  const stats = battleStats(species.stats);
  for (const mode of ['pve', 'boss']) {
    const target = mode === 'pve' ? profile.pve.plan ?? [] : [];
    const simulate = (list) => mode === 'pve' ? simulatePve(stats, list, [...types], target).capacity : simulateBoss(stats, list, [...types]).value;
    const moves = profile[mode].moves.map(name => classify(byName.get(name), types, rules)).filter(Boolean);
    const full = simulate(moves);
    if (!full) continue;
    for (const move of moves) {
      const without = simulate(moves.filter(other => other !== move));
      const alone = simulate([move]);
      const extra = (full - without - alone) / full;
      if ((move.kind !== 'damage' && (full - without) / full > 0.4) || (move.kind === 'damage' && extra > 0.25)) {
        synergy.push({ text: `${profile.name} (${mode === 'pve' ? 'Hunt' : 'Boss'}): ${move.name} soma ${pct((full - without) / full)} do resultado, sozinho ${pct(alone / full)}`, score: (full - without) / full });
      }
    }
  }
}
synergy.sort((a, b) => b.score - a.score);
console.log(`Busca rápida da Hunt e Boss: golpes que valem muito mais junto com os outros (${synergy.length}; confira os do topo):`);
for (const row of synergy.slice(0, 30)) console.log('- ' + row.text);

// 2. The shown moveset must earn the score: simulate it and compare (Marowak, 2026-12-02: coverage
// moves the duel credited were swapped for backups, so the shown set scored 46.8 against 70.2).
const mismatch = [];
for (const profile of Object.values(guide.profiles)) {
  if (profile.unmeasured) continue;
  const species = forms.get(String(profile.id));
  const types = new Set(species.types.map(typeKey));
  const stats = battleStats(species.stats);
  if (profile.pve.plan) {
    const keys = profile.pve.moves.map(name => byName.get(name).key);
    const shown = scoreHunt(huntData, species, keys, profile.pve.plan);
    if (shown.score !== profile.pve.score) mismatch.push({
      text: `${profile.name} (Hunt): nota de ${profile.pve.score}, o moveset mostrado dá ${shown.score}`,
      gap: Math.abs(shown.score - profile.pve.score) / Math.max(1, profile.pve.score),
    });
  }
  for (const [mode, simulate, field] of [['pvp', simulatePvp, 'duel'], ['boss', simulateBoss, 'dps']]) {
    const moves = profile[mode].moves.map(name => classify(byName.get(name), types, rules)).filter(Boolean);
    const shown = simulate(stats, moves, [...types]).value;
    const scored = profile[mode][field];
    if (scored && Math.abs(shown - scored) / scored > 0.05) mismatch.push({ text: `${profile.name} (${LABEL[mode]}): nota de ${scored.toFixed(1)}, o moveset mostrado dá ${shown.toFixed(1)} (${profile[mode].moves.join(' / ')})`, gap: Math.abs(shown - scored) / scored });
  }
}
mismatch.sort((a, b) => b.gap - a.gap);
console.log(`
Moveset mostrado que não dá a nota (qualquer diferença na Hunt, acima de 5% no Boss/PvP: ${mismatch.length}):`);
for (const row of mismatch.slice(0, 30)) console.log('- ' + row.text);

// 3. Weak species high up.
console.log('\nEspécies com total de atributos abaixo de 430 em S ou A:');
for (const profile of Object.values(guide.profiles)) {
  const species = forms.get(String(profile.id));
  for (const mode of ['pve', 'pvp', 'boss']) {
    if (['S', 'A'].includes(profile[mode].tier) && total(species.stats) < 430) {
      console.log(`- ${profile.name} (${LABEL[mode]}): ${profile[mode].tier} ${profile[mode].score}, total ${total(species.stats)}, ${profile[mode].moves.join(' / ')}`);
    }
  }
}

// 4. Megas below their base form (fine only when the Mega loses Speed or attacks with the other stat).
console.log('\nMegas abaixo da forma base:');
for (const mega of snapshot.megaForms) {
  const a = guide.profiles[mega.id];
  const b = guide.profiles[mega.baseId];
  if (!a || !b) continue;
  for (const mode of ['pve', 'pvp', 'boss']) {
    if (a[mode].score < b[mode].score) console.log(`- ${mega.name} (${LABEL[mode]}): ${a[mode].score} < ${b[mode].score}; Vel ${forms.get(String(mega.baseId)).stats.spe} → ${mega.stats.spe}`);
  }
}
