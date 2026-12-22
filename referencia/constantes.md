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
  "DODGE_SOFTEN": 0.5,
  "INCOMING_DODGE": 0.25,
  "INCOMING_DODGE_MELEE": 0.08,
  "STEP_SECONDS": {
    "normal": 0.267,
    "boosted": 0.133,
    "paralyzed": 0.445
  },
  "KITE_MAX": 0.15,
  "KITE_FAST": {
    "ranged": 0.4,
    "melee": 0.2
  },
  "PVP_DISTANCE": 3,
  "PROTECT_RETRY_SECONDS": 10,
  "PROTECT_RETRY_FAIL": 0.5,
  "CONFUSION_FAIL": 0.33,
  "CONFUSION_SECONDS": 4,
  "CRASH_HP": 0.125,
  "OFF_GCD_SECONDS": 0.2,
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
  "HUNT_HEADROOM": {
    "weight": 0.1,
    "full": 6
  },
  "SPAWN_PER_SECOND": 0.8333333333333334,
  "PACE_SOFT": 4,
  "DAMAGE_ROLL": 0.925,
  "BOSS_SECONDS": 120,
  "HUNT_BANDS": [
    {
      "level": 25,
      "weight": 0.03333333333333333
    },
    {
      "level": 50,
      "weight": 0.03333333333333333
    },
    {
      "level": 75,
      "weight": 0.03333333333333333
    },
    {
      "level": 100,
      "weight": 0.05
    },
    {
      "level": 125,
      "weight": 0.05
    },
    {
      "level": 150,
      "weight": 0.05
    },
    {
      "level": 175,
      "weight": 0.05
    },
    {
      "level": 225,
      "weight": 0.0875
    },
    {
      "level": 250,
      "weight": 0.0875
    },
    {
      "level": 275,
      "weight": 0.0875
    },
    {
      "level": 300,
      "weight": 0.0875
    },
    {
      "level": 425,
      "weight": 0.0875
    },
    {
      "level": 450,
      "weight": 0.0875
    },
    {
      "level": 475,
      "weight": 0.0875
    },
    {
      "level": 500,
      "weight": 0.0875
    }
  ],
  "HUNT_CANDIDATES": 6,
  "HUNT_SEARCH_SECONDS": 30,
  "WILD_IV": 15
}
```
