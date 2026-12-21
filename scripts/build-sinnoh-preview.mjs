// Builds the hypothetical Sinnoh (Gen 4, #387–#493 + 5 classic Megas) tier list preview into
// web/src/data/sinnoh.json using the exact same combat engine (modelo/rank-pokemon.mjs) and the
// exact same score scale & S/A/B/C/D tier thresholds as the official tier list.
//
// Auto-deactivates once the real game catalog includes Sinnoh species (id >= 387):
// writes { active: false, released: true } so the UI hides the hypothetical preview cleanly.
//
//   node scripts/build-sinnoh-preview.mjs

import { readFile, writeFile } from 'node:fs/promises';
import { pathToFileURL } from 'node:url';
import { LEGENDARY_DEX, POKEAPI_MEGA, cheapMachinesOf, normalizeName } from '../modelo/core.mjs';
import { buildHuntData } from '../modelo/hunt-data.mjs';
import { describeMove, moveMetrics } from '../modelo/moves-info.mjs';
import { INTERNALS } from '../modelo/rank-pokemon.mjs';
import { resolveSinnohMove } from '../modelo/sinnoh-moves.mjs';
import { buildGuides } from './guide-parallel.mjs';

const SINNOH_OUT = new URL('../web/src/data/sinnoh.json', import.meta.url);

// Derive scaling (topBoss, topBossVs) from an existing tierlist.json when run standalone.
function baselineFromTierlist(tierlist, isTm) {
  const thresholds = isTm ? tierlist.tmThresholds : tierlist.thresholds;
  const saved = isTm ? tierlist.tmScaling : tierlist.scaling;
  if (saved) return { ...saved, thresholds };
  const normal = tierlist.entries.filter(e => !e.mega && !e.legendary);
  const parseDps = note => {
    const m = String(note ?? '').match(/([\d.,]+)(?=\s*(?:de dano|,|\.|$))/);
    return m ? Number(m[1].replaceAll('.', '').replace(',', '.')) : 0;
  };
  let topBoss = 0;
  const topBossVs = {};
  for (const e of normal) {
    const b = (isTm ? e.tm : e).boss;
    if (b.score > 0) {
      const dps = parseDps(b.note);
      if (dps > 0) topBoss = Math.max(topBoss, dps / (b.score / 100));
    }
    for (const [id, v] of Object.entries(b.vs ?? {})) {
      if (v[0] > 0 && v[4] > 0) topBossVs[id] = Math.max(topBossVs[id] ?? 0, v[4] / (v[0] / 100));
    }
  }
  return { topKph: 3000, topBoss: topBoss || 100, topBossVs, thresholds };
}

export async function buildSinnohPreview({ snapshot, baseGuide, tmGuide, tierlistData } = {}) {
  snapshot ??= JSON.parse(await readFile(new URL('../dados/pokepedia-data.json', import.meta.url), 'utf8'));

  // Auto-disable once Sinnoh is officially released in Poképédia.
  if ((snapshot.species ?? []).some(sp => sp.id >= 387)) {
    const inactive = { active: false, released: true, generated: new Date().toISOString().slice(0, 10), entries: [], moves: [] };
    await writeFile(SINNOH_OUT, JSON.stringify(inactive), 'utf8');
    console.log('Sinnoh já está no catálogo oficial: prévia hipotética desativada.');
    return inactive;
  }

  const sinnohSource = JSON.parse(await readFile(new URL('../dados/sinnoh-source.json', import.meta.url), 'utf8'));
  const existingTierlist = tierlistData ?? JSON.parse(await readFile(new URL('../web/src/data/tierlist.json', import.meta.url), 'utf8'));

  // Map all existing game moves by normalized name so any move already in pokeAFK uses its real stats.
  const gameMovesByName = new Map();
  for (const sp of snapshot.species) for (const mv of sp.moves) gameMovesByName.set(normalizeName(mv.name), mv);
  for (const m of [...(snapshot.hms ?? []), ...(snapshot.tms ?? [])]) gameMovesByName.set(normalizeName(m.move.name), m.move);

  const resolvedMoves = new Map();
  const getMove = mvId => {
    if (resolvedMoves.has(mvId)) return resolvedMoves.get(mvId);
    const mv = resolveSinnohMove(mvId, sinnohSource.moves[mvId], gameMovesByName);
    resolvedMoves.set(mvId, mv);
    return mv;
  };

  // Clone Gen 1–3 species and wire the 22 cross-gen evolutions into Sinnoh (in memory only).
  const crossGenByPrevo = new Map();
  for (const sp of sinnohSource.species) {
    if (sp.prevo && sp.prevo <= 386) {
      const list = crossGenByPrevo.get(sp.prevo) ?? [];
      list.push(sp.id);
      crossGenByPrevo.set(sp.prevo, list);
    }
  }
  const combinedSpecies = snapshot.species.map(sp => {
    const added = crossGenByPrevo.get(sp.id);
    return added ? { ...sp, evolutions: [...new Set([...(sp.evolutions ?? []), ...added])] } : sp;
  });

  const sinnohSpeciesRows = sinnohSource.species.map(sp => {
    const moves = sp.levelMoves
      .map(([level, mvId]) => {
        const mv = getMove(mvId);
        return mv ? { ...mv, level } : null;
      })
      .filter(Boolean);
    return {
      id: sp.id,
      key: sp.key,
      name: sp.name,
      types: sp.types,
      stats: sp.stats,
      evolutions: sp.evolutions,
      moves,
    };
  });
  combinedSpecies.push(...sinnohSpeciesRows);

  const sinnohMegas = sinnohSource.megaForms.map(mega => {
    if (!POKEAPI_MEGA[mega.id]) console.warn(`Sem sprite PokeAPI para ${mega.id}`);
    return {
      id: mega.id,
      baseId: mega.baseId,
      form: mega.form,
      name: mega.name,
      types: mega.types,
      stats: mega.stats,
      movesFromBase: true,
    };
  });

  // Extend existing game HMs, Mini TMs and rare TMs with Sinnoh compatibility from Gen 4 learnsets.
  const sinnohTmDexByMoveNorm = new Map();
  for (const sp of sinnohSource.species) {
    for (const mvId of sp.tmMoves) {
      const meta = sinnohSource.moves[mvId];
      if (!meta) continue;
      const norm = normalizeName(meta.name);
      const set = sinnohTmDexByMoveNorm.get(norm) ?? new Set();
      set.add(sp.id);
      sinnohTmDexByMoveNorm.set(norm, set);
    }
  }
  const extendMachine = entry => {
    const extra = sinnohTmDexByMoveNorm.get(normalizeName(entry.move.name));
    if (!extra?.size) return entry;
    return { ...entry, dex: [...new Set([...entry.dex, ...extra])] };
  };
  const extendedHms = (snapshot.hms ?? []).map(extendMachine);
  const extendedTms = (snapshot.tms ?? []).map(extendMachine);
  const existingMachineNorms = new Set([...extendedHms, ...extendedTms].map(m => normalizeName(m.move.name)));

  // Gen 4 new TMs (only included in the "Com TMs" preview list).
  const gen4OnlyTms = [];
  const seenGen4Tm = new Set();
  for (const sp of sinnohSource.species) {
    for (const mvId of sp.tmMoves) {
      if (seenGen4Tm.has(mvId)) continue;
      seenGen4Tm.add(mvId);
      const mv = getMove(mvId);
      if (!mv || !mv.implemented || existingMachineNorms.has(normalizeName(mv.name))) continue;
      const dex = [...(sinnohTmDexByMoveNorm.get(normalizeName(mv.name)) ?? [])];
      if (!dex.length) continue;
      gen4OnlyTms.push({ item: `tm-gen4-${mvId}`, move: mv, dex });
    }
  }

  const baseMachines = [...extendedHms, ...extendedTms.filter(tm => tm.mini)];
  const allMachines = [...extendedHms, ...extendedTms, ...gen4OnlyTms];

  // Final Sinnoh species + 5 Sinnoh Megas to simulate.
  const sinnohFinalIds = sinnohSpeciesRows
    .filter(sp => !sp.evolutions.length)
    .map(sp => String(sp.id));
  const only = new Set([...sinnohFinalIds, ...sinnohMegas.map(m => String(m.id))]);

  const combinedSnapshot = {
    ...snapshot,
    species: combinedSpecies,
    megaForms: [...(snapshot.megaForms ?? []), ...sinnohMegas],
    hms: extendedHms,
    tms: [...extendedTms, ...gen4OnlyTms],
  };
  const huntData = buildHuntData(combinedSnapshot, INTERNALS.CHART);

  const bossTargetDex = [...new Set([...(snapshot.bosses ?? []).map(b => b.dex), ...(snapshot.invasion?.dex ?? []),
    ...(snapshot.gigantamax ?? []).map(e => e.dex)])];
  const bosses = bossTargetDex.length ? bossTargetDex.map(dex => ({ id: String(dex), dex })) : null;

  const baseBaseline = baseGuide
    ? { ...baseGuide.scaling, thresholds: baseGuide.tierThresholds }
    : baselineFromTierlist(existingTierlist, false);
  const tmBaseline = tmGuide
    ? { ...tmGuide.scaling, thresholds: tmGuide.tierThresholds }
    : baselineFromTierlist(existingTierlist, true);

  const shared = {
    megaForms: sinnohMegas,
    competitive: sinnohSource.competitive,
    snapshot: combinedSnapshot,
    huntData,
    bosses,
    only,
  };
  const [sinnohBase, sinnohTm] = await buildGuides([
    { rows: combinedSpecies, options: { ...shared, machines: baseMachines, baseline: baseBaseline } },
    { rows: combinedSpecies, options: { ...shared, machines: allMachines, focusPunchFails: true, baseline: tmBaseline } },
  ], { label: 'Sinnoh' });

  // Build move dictionary for estimated Gen 4 moves (so DetailSheet and MoveDialog work seamlessly).
  const existingMoveIndex = new Map(existingTierlist.moves.map((m, idx) => [m.name, idx]));
  const extraMoves = [];
  const extraMoveIndex = new Map();
  const estimatedMoveNames = new Set();
  const round = (v, d = 2) => (Number.isFinite(v) ? Math.round(v * 10 ** d) / 10 ** d : null);
  for (const mv of resolvedMoves.values()) {
    if (!mv?.estimated || !mv.implemented) continue;
    estimatedMoveNames.add(mv.name);
    if (existingMoveIndex.has(mv.name) || extraMoveIndex.has(mv.name)) continue;
    const metrics = moveMetrics(mv);
    extraMoveIndex.set(mv.name, existingTierlist.moves.length + extraMoves.length);
    extraMoves.push({
      name: mv.name, type: mv.type, category: mv.category, power: mv.power ?? null, hits: metrics.hits,
      accuracy: mv.alwaysHits || !mv.accuracy ? null : mv.accuracy, cooldown: mv.cooldown ?? null,
      cast: round(metrics.cast), shape: mv.target, range: mv.range ?? null, radius: mv.radius ?? null,
      reach: metrics.reach, tiles: metrics.tiles, targets: round(metrics.targets), huntMult: round(metrics.huntMult),
      dodge: round(metrics.dodge), damage: metrics.damage ?? null, dps: round(metrics.dps, 1),
      hunt: null, pvp: null, kind: metrics.kind, fixed: metrics.fixed, variable: mv.powerMode === 'variable',
      learn: 0, machine: null, desc: describeMove(mv), huntTier: null, pvpTier: null, estimated: true,
    });
  }

  const moveIdxOf = name => existingMoveIndex.get(name) ?? extraMoveIndex.get(name);
  const sinnohById = new Map(sinnohSource.species.map(s => [s.id, s]));
  const officialEntryByDex = new Map(existingTierlist.entries.filter(e => !e.mega).map(e => [e.dex, e]));
  const officialSpeciesById = new Map(snapshot.species.map(s => [s.id, s]));

  // Walk prevo chain to find if this Sinnoh species evolves from any Gen 1-3 species currently in game.
  const findOrigin = dex => {
    let cur = sinnohById.get(dex);
    while (cur?.prevo) {
      if (cur.prevo <= 386) {
        const pre = officialSpeciesById.get(cur.prevo);
        const entry = officialEntryByDex.get(cur.prevo);
        return {
          dex: cur.prevo,
          name: pre?.name ?? cur.prevoName,
          ...(entry ? {
            current: {
              general: entry.general.tier,
              pve: entry.pve.tier,
              boss: entry.boss.tier,
              pvp: entry.pvp.tier,
            },
          } : {}),
        };
      }
      cur = sinnohById.get(cur.prevo);
    }
    return null;
  };

  const trimLevels = levels => levels.map(({ lv, options }) => ({
    lv,
    options: options.map(({ hunt, region, recLv, dex, kph, xph, gph }) => ({ hunt, region, recLv, dex, kph, xph, gph })),
  }));
  const packVs = vs => {
    if (!vs) return undefined;
    return Object.fromEntries(Object.entries(vs).map(([id, v]) => [id, [
      v.score, v.tier,
      v.moves.map(name => {
        const idx = moveIdxOf(name);
        if (idx === undefined) throw new Error('Golpe de Sinnoh sem índice: ' + name);
        return idx;
      }),
      v.moves.reduce((mask, name, i) => mask | (v.machine.includes(name) ? 1 << i : 0), 0),
      v.dps,
    ]]));
  };
  const mode = (build, kind) => ({
    tier: build.tier, score: build.score, role: build.role, moves: build.moves, machine: build.machine ?? [],
    ...(build.fillers?.length ? { fillers: build.fillers } : {}),
    ...(build.alts?.length ? { alts: build.alts } : {}),
    natures: build.natures, priority: build.priority,
    ...(kind !== 'pve' && build.note ? { note: build.note } : {}),
    ...(build.warn ? { warn: build.warn } : {}),
    ...(build.levels ? { levels: trimLevels(build.levels) } : {}),
    ...(build.why ? { why: build.why } : {}),
    ...(build.strong?.length ? { strong: build.strong } : {}),
    ...(build.smogon ? { gen4: build.smogon.tier, covered: build.smogon.covered, slots: build.smogon.slots } : {}),
    ...(build.vs ? { vs: packVs(build.vs) } : {}),
  });

  const entries = Object.values(sinnohBase.profiles).map(profile => {
    const dex = profile.baseId ?? profile.id;
    const tmProfile = sinnohTm.profiles[profile.id];
    const pve = mode(profile.pve, 'pve');
    const pvp = mode(profile.pvp, 'pvp');
    const boss = mode(profile.boss, 'boss');
    const general = { tier: profile.general.tier, score: profile.general.score, role: profile.pve.role };
    const tm = {
      pve: mode(tmProfile.pve, 'pve'),
      pvp: mode(tmProfile.pvp, 'pvp'),
      boss: mode(tmProfile.boss, 'boss'),
      general: { tier: tmProfile.general.tier, score: tmProfile.general.score, role: tmProfile.pve.role },
    };
    const usedNames = new Set([
      ...pve.moves, ...pvp.moves, ...boss.moves,
      ...tm.pve.moves, ...tm.pvp.moves, ...tm.boss.moves,
      ...(pve.alts ?? []).map(a => a.name), ...(tm.pve.alts ?? []).map(a => a.name),
    ]);
    const estimatedMoves = [...usedNames].filter(n => estimatedMoveNames.has(n));
    const evolvesFrom = findOrigin(dex);
    return {
      id: String(profile.id),
      dex,
      name: profile.name,
      types: profile.types.map(t => t.toLowerCase()),
      stats: profile.stats,
      mega: Boolean(profile.isMega),
      legendary: LEGENDARY_DEX.has(dex),
      ...(evolvesFrom ? { evolvesFrom } : {}),
      ...(estimatedMoves.length ? { estimatedMoves } : {}),
      pve, pvp, boss, general, tm,
    };
  });

  const payload = {
    active: true,
    released: false,
    generated: new Date().toISOString().slice(0, 10),
    sourceDate: sinnohSource.collectedAt,
    counts: {
      total: entries.length,
      normal: entries.filter(e => !e.mega && !e.legendary).length,
      evolutions: entries.filter(e => !e.mega && e.evolvesFrom).length,
      legendary: entries.filter(e => e.legendary).length,
      mega: entries.filter(e => e.mega).length,
    },
    extraMoves,
    gen4Tms: gen4OnlyTms.map(m => m.move.name),
    entries,
  };

  await writeFile(SINNOH_OUT, JSON.stringify(payload), 'utf8');
  console.log(`Prévia de Sinnoh gravada em web/src/data/sinnoh.json: ${entries.length} perfis (${payload.counts.evolutions} evoluções de Gen 1–3, ${payload.counts.legendary} lendários, ${payload.counts.mega} Megas, ${extraMoves.length} golpes novos estimados).`);
  return payload;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  await buildSinnohPreview();
}
