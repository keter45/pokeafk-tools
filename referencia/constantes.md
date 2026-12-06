# Constantes do ranking

Gerado por `build-reference.mjs` a partir de `MODEL` em `rank-pokemon.mjs`. O que cada uma faz está em `mecanicas.md`.

```json
{
  "GCD": {
    "base": 1.2,
    "min": 0.7,
    "max": 2
  },
  "RECHARGE_SECONDS": 1.5,
  "AREA_FACTOR": 0.75,
  "PACK_SIZE": 3,
  "PACK_SPREAD_TILES": 12,
  "DODGE_MIN_CAST": 0.4,
  "DODGE_PER_SECOND": 1.4,
  "DODGE_MAX": 0.7,
  "INCOMING_DODGE": 0.25,
  "STEP_SECONDS": {
    "normal": 0.267,
    "boosted": 0.133,
    "paralyzed": 0.445
  },
  "KITE_MAX": 0.15,
  "KITE_FAST": {
    "ranged": 0.6,
    "melee": 0.3
  },
  "PVP_DISTANCE": 3,
  "CONFUSION_FAIL": 0.33,
  "CONFUSION_SECONDS": 4,
  "CRASH_HP": 0.125,
  "MAIN_STAT_RATIO": 1.15,
  "PVP_DUEL_WEIGHT": 0.8,
  "WILD_ATTACK_SECONDS": 1.2,
  "HM_MIN_GAIN": 0.03,
  "NEW_TYPE_BONUS": 1.25,
  "PVE_SECONDS": 60,
  "DUEL_SECONDS": 180,
  "OPPONENT_POWER": 70,
  "tierShares": {
    "S": 0.08,
    "A": 0.25,
    "B": 0.5,
    "C": 0.8
  },
  "HUNT_STANDING": 5,
  "SPAWN_PER_SECOND": 0.8333333333333334,
  "PACE_SOFT": 4,
  "DAMAGE_ROLL": 0.925,
  "BOSS_SECONDS": 120,
  "HUNT_PHASES": [
    {
      "level": 100,
      "weight": 0.15,
      "phase": "leveling"
    },
    {
      "level": 150,
      "weight": 0.15,
      "phase": "leveling"
    },
    {
      "level": 300,
      "weight": 0.35,
      "phase": "late"
    },
    {
      "level": 520,
      "weight": 0.35,
      "phase": "late"
    }
  ],
  "PHASE_WINDOW": [
    -10,
    8
  ],
  "PHASE_HUNTS": 2,
  "WILD_IV": 15
}
```
