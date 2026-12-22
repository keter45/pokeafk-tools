# Golpes com contrapartida: quanto valem

Gerado por `build-reference.mjs`. Não edite à mão. Regras em `regras.md`.

Golpes fortes com um custo: confusão, recarga, recuo, queda de atributo, preparo longo. O preço de cada um é medido no próprio Pokémon: a simulação é refeita **sem o golpe**, e o modelo escolhe o melhor substituto.

- **Com / Sem**: dano por segundo na caça (PvE) ou nota do duelo de referência (PvP, 0–100), com o golpe e sem ele.
- **Vale**: quanto se perde tirando o golpe. Positivo = o golpe compensa a contrapartida; perto de zero = tanto faz.
- **Substituto**: golpes que entram no lugar.
- Valores negativos pequenos (até ~3) não vêm do golpe: ele só ocupa uma vaga de reserva, e sem ele a busca do moveset segue outro caminho.
- **Aprendem e não usam**: espécies que poderiam usar o golpe, mas o modelo preferiu golpes sem contrapartida (já pesando o custo).
- Lista sem TMs (golpes por nível e HMs), como no userscript.

## Fúria: confusão depois

Dá 3 golpes em 2,4 s (cada um num inimigo colado, ao acaso, na caça) e fica preso nesse tempo. No fim, fica confuso por 4 s: cada golpe tem 33% de chance de falhar e acertar o próprio Pokémon. Repetindo a fúria, quase toda vez seguinte é feita confuso: cada falha custa um intervalo, ~18–20% do dano por segundo. No PvP, também fica 2,4 s parado, sem desviar.

| Golpe | Poder | Recarga | Preparo | Poder/s | Caça | PvP |
|---|---:|---:|---:|---:|:-:|:-:|
| Outrage | 90×3 | 2,7 s | 2,4 s | 82 | A | S |
| Petal Dance | 70×3 | 2 s | 2,4 s | 70,2 | A | S |
| Thrash | 90×3 | 2,3 s | 2,4 s | 90,3 | A | S |

### Outrage

| Pokémon | Lista | Com | Sem | Vale | Substituto |
|---|---|---:|---:|---:|---|
| Dragonite | PvP | 91,6 | 80,4 | 11,2 pts | Fly, Thunder Wave |
| Dragonite | Boss | 180,6 | 121,8 | 33% | Waterfall |
| Rayquaza | PvP | 100 | 84,2 | 15,8 pts | Fly, Surf |
| Rayquaza | Boss | 294 | 240,7 | 18% | Crunch, Strength |

### Petal Dance

| Pokémon | Lista | Com | Sem | Vale | Substituto |
|---|---|---:|---:|---:|---|
| Vileplume | Hunt | 70,3 | 54 | 23% | Razor Leaf |
| Vileplume | PvP | 80 | 77,5 | 2,5 pts | Moonblast, Energy Ball |
| Vileplume | Boss | 129,5 | 93,1 | 28% | Razor Leaf |
| Bellossom | Hunt | 63,3 | 48,5 | 23% | Razor Leaf |
| Bellossom | PvP | 78,9 | 69,1 | 9,8 pts | Moonblast, Energy Ball |
| Bellossom | Boss | 122,4 | 103,9 | 15% | Moonblast |
| Sunflora | Hunt | 59,8 | 49,6 | 17% | Razor Leaf, Giga Drain |
| Sunflora | PvP | 63,9 | 39 | 24,9 pts | Energy Ball, Giga Drain, Mega Drain |
| Sunflora | Boss | 165,4 | 136,9 | 17% | Giga Drain |
| Roserade | PvP | 100 | 78,5 | 21,5 pts | Leech Seed, Giga Drain, Stun Spore |
| Roserade | Boss | 207,7 | 158,8 | 24% | Magical Leaf |
| Cherrim | Hunt | 52,3 | 37,1 | 29% | SolarBeam, Growth, Sunny Day |
| Cherrim | PvP | 49,2 | 28,9 | 20,3 pts | Growth, Sunny Day |
| Cherrim | Boss | 150,3 | 114,9 | 24% | Take Down |

### Thrash

| Pokémon | Lista | Com | Sem | Vale | Substituto |
|---|---|---:|---:|---:|---|
| Nidoking | Boss | 108,2 | 104,2 | 4% | Surf |
| Primeape | PvP | 79,6 | 63,7 | 15,9 pts | Close Combat |
| Primeape | Boss | 127 | 118,5 | 7% | Karate Chop |
| Marowak | Hunt | 50 | 43,3 | 13% | Fling |
| Marowak | Boss | 93,7 | 91,4 | 2% | Fling |
| Tauros | PvP | 76 | 58,4 | 17,6 pts | Payback, Strength, Zen Headbutt |
| Tauros | Boss | 168,9 | 146,1 | 13% | Strength |
| Gyarados | PvP | 75,5 | 73,5 | 2 pts | Aqua Tail, Leer, Dragon Dance |
| Gyarados | Boss | 180,5 | 166 | 8% | Bite |
| Ursaring | PvP | 90,7 | 73 | 17,7 pts | Strength, Metal Claw, Rest |
| Ursaring | Boss | 199,7 | 126,6 | 37% | Slash, Strength, Play Rough |
| Tyranitar | PvP | 88,7 | 80,2 | 8,5 pts | Bite, Rock Slide |
| Spinda | Hunt | 50,8 | 27 | 47% | Dizzy Punch, Psybeam |
| Spinda | PvP | 42,4 | 27,2 | 15,2 pts | Double-Edge, Strength |
| Spinda | Boss | 108,3 | 88,6 | 18% | Strength, Swift |
| Mega Gyarados | PvP | 93,5 | 87 | 6,5 pts | Waterfall, Aqua Tail |

Aprendem e não usam (1): Mega Tyranitar.

## Recarga: 1,5 s sem agir

Depois de acertar, fica 1,5 s sem agir (no PvP, parado e sem desviar). Se errar ou for desviado, não trava.

| Golpe | Poder | Recarga | Preparo | Poder/s | Caça | PvP |
|---|---:|---:|---:|---:|:-:|:-:|
| Blast Burn | 150 | 12 s | 0,8 s | 11,9 | S | C |
| Frenzy Plant | 150 | 12 s | 0,6 s | 11,9 | A | D |
| Giga Impact | 150 | 10 s | 0,6 s | 14,3 | S | C |
| Hydro Cannon | 150 | 12 s | 0,6 s | 11,9 | A | D |
| Hyper Beam | 150 | 10 s | 0,6 s | 14,3 | A | C |
| Roar of Time | 150 | 12 s | 0,6 s | 11,9 | S | D |
| Rock Wrecker | 150 | 8 s | 0,6 s | 17,8 | S | C |

### Giga Impact

| Pokémon | Lista | Com | Sem | Vale | Substituto |
|---|---|---:|---:|---:|---|
| Tauros | Hunt | 72,4 | 57,7 | 20% | Thrash |
| Aerodactyl | Hunt | 65,4 | 67,2 | -3% | Fly, Iron Head, Fire Fang |
| Snorlax | Hunt | 70,7 | 40,8 | 42% | Headbutt, Rollout, Covet |
| Donphan | Hunt | 85,2 | 76,3 | 10% | Last Resort |
| Electivire | Hunt | 76,6 | 74,8 | 2% | ThunderPunch |
| Regigigas | Hunt | 82,1 | 65,4 | 20% | ThunderPunch |
| Regigigas | PvP | 81,9 | 81,6 | 0,3 pts | Ice Punch, ThunderPunch |
| Mega Aerodactyl | Hunt | 71,2 | 71,9 | -1% | Fly, Iron Head, Ice Fang |

### Hyper Beam

| Pokémon | Lista | Com | Sem | Vale | Substituto |
|---|---|---:|---:|---:|---|
| Gyarados | PvP | 75,5 | 75,5 | 0 pts | Twister |
| Snorlax | Hunt | 70,7 | 71,8 | -2% | Rollout, Headbutt |
| Dragonite | PvP | 91,6 | 91,6 | 0 pts | Aqua Tail |
| Rayquaza | PvP | 100 | 100 | 0 pts | Dragon Claw |
| Porygon-Z | Boss | 171,5 | 166,4 | 3% | Psybeam, Discharge |

Aprendem e não usam (16): Aerodactyl, Arceus, Claydol, Exploud, Flygon, Magmortar, Mega Aerodactyl, Mega Gyarados, Mega Metagross, Mega Tyranitar, Metagross, Octillery, Regice, Regirock, Registeel, Tyranitar.

### Roar of Time

| Pokémon | Lista | Com | Sem | Vale | Substituto |
|---|---|---:|---:|---:|---|
| Dialga | Hunt | 81,7 | 83 | -2% | Dragon Claw, Aura Sphere |

### Rock Wrecker

| Pokémon | Lista | Com | Sem | Vale | Substituto |
|---|---|---:|---:|---:|---|
| Rhyperior | PvP | 77,7 | 64,5 | 13,2 pts | Megahorn |

## Recuo: perde vida ao acertar

Perde 1/4 (Take Down, Submission) ou 1/3 (Double-Edge) do dano causado. Não muda o dano: na caça custa poções; no duelo, vida.

| Golpe | Poder | Recarga | Preparo | Poder/s | Caça | PvP |
|---|---:|---:|---:|---:|:-:|:-:|
| Brave Bird | 120 | 8 s | 0,5 s | 15 | A | C |
| Double-Edge | 120 | 3 s | 0,5 s | 40 | B | S |
| Flare Blitz | 120 | 3,5 s | 0,5 s | 34,3 | B | A |
| Head Smash | 150 | 5 s | 0,5 s | 27 | B | B |
| Submission | 80 | 2 s | — | 32 | C | A |
| Take Down | 90 | 2,3 s | 0,3 s | 36,2 | B | S |
| Wood Hammer | 120 | 6 s | 0,5 s | 20 | A | C |

### Brave Bird

| Pokémon | Lista | Com | Sem | Vale | Substituto |
|---|---|---:|---:|---:|---|
| Ho-Oh | PvP | 82,3 | 79,6 | 2,7 pts | AncientPower, Punishment |
| Ho-Oh | Boss | 126,2 | 113 | 10% | Natural Gift, Fire Blast |

Aprendem e não usam (3): Blaziken, Mega Blaziken, Staraptor.

### Double-Edge

| Pokémon | Lista | Com | Sem | Vale | Substituto |
|---|---|---:|---:|---:|---|
| Wigglytuff | Boss | 100,1 | 85,7 | 14% | Strength, Play Rough |
| Golem | Boss | 122,2 | 108,1 | 12% | Rock Throw |
| Marowak | PvP | 49,3 | 48,8 | 0,5 pts | Bone Club |
| Marowak | Boss | 93,7 | 93,1 | 1% | Fling |
| Ledian | PvP | 26,4 | 25,2 | 1,2 pts | Swift |
| Ledian | Boss | 55,8 | 41,9 | 25% | Tackle, Agility |
| Sudowoodo | PvP | 33,3 | 29,4 | 3,9 pts | Low Kick, Rock Slide |
| Sudowoodo | Boss | 91,9 | 75 | 18% | Strength, Rock Throw |
| Forretress | Boss | 79,8 | 70,6 | 12% | Payback |
| Steelix | Boss | 87,7 | 73,5 | 16% | Stone Edge |
| Donphan | Hunt | 85,2 | 85,3 | -0% | Fire Fang |
| Donphan | Boss | 124,2 | 111,9 | 10% | Assurance |
| Blissey | Boss | 34,4 | 26,7 | 22% | DoubleSlap |
| Delcatty | PvP | 32,5 | 30,2 | 2,3 pts | Faint Attack, Play Rough |
| Delcatty | Boss | 94,4 | 66,8 | 29% | DoubleSlap |
| Aggron | Boss | 122,9 | 119,1 | 3% | Take Down, Iron Tail |
| Volbeat | Boss | 90 | 82,8 | 8% | Swift |
| Camerupt | Boss | 119,6 | 110,4 | 8% | Lava Plume |
| Spinda | Boss | 108,3 | 103,6 | 4% | Psybeam |
| Chimecho | PvP | 29,4 | 28,1 | 1,3 pts | Take Down, Uproar |
| Chimecho | Boss | 77,8 | 72,4 | 7% | Take Down |
| Relicanth | Boss | 117 | 108,9 | 7% | Take Down |
| Salamence | Boss | 173,2 | 150,9 | 13% | DragonBreath |
| Kyogre | PvP | 88,9 | 88,9 | 0 pts | Aqua Tail |
| Jirachi | Boss | 136,3 | 112,6 | 17% | Last Resort |
| Hippowdon | Hunt | 75,2 | 74,5 | 1% | Bite |
| Hippowdon | Boss | 112,4 | 97,8 | 13% | Take Down, Crunch |
| Togekiss | Boss | 96,1 | 95,2 | 1% | Sky Attack |
| Mega Steelix | Boss | 121,4 | 101,6 | 16% | Stone Edge |
| Mega Aggron | Hunt | 82,2 | 82,6 | -0% | Metal Claw |
| Mega Aggron | Boss | 151,4 | 146,8 | 3% | Take Down, Iron Tail |
| Mega Camerupt | Hunt | 86,1 | 85,7 | 0% | Ember |
| Mega Salamence | Boss | 191,8 | 171,8 | 10% | DragonBreath |

Aprendem e não usam (1): Azumarill.

### Flare Blitz

| Pokémon | Lista | Com | Sem | Vale | Substituto |
|---|---|---:|---:|---:|---|
| Charizard | Boss | 146 | 123,7 | 15% | Fire Fang |
| Arcanine | Boss | 164,3 | 133,4 | 19% | Bite, Flamethrower |
| Rapidash | Boss | 135 | 107,3 | 21% | Strength |
| Blaziken | Boss | 220,6 | 175,6 | 20% | Blaze Kick |
| Infernape | Boss | 179,8 | 147,4 | 18% | Calm Mind |
| Mega Charizard X | Boss | 188,1 | 147,4 | 22% | Slash |
| Mega Charizard Y | Boss | 178,9 | 165,3 | 8% | Fire Fang, Air Slash |
| Mega Blaziken | Boss | 304,3 | 251,5 | 17% | Sky Uppercut |

### Head Smash

| Pokémon | Lista | Com | Sem | Vale | Substituto |
|---|---|---:|---:|---:|---|
| Relicanth | PvP | 58,1 | 54,5 | 3,6 pts | Double-Edge, Waterfall, Yawn |
| Relicanth | Boss | 117 | 94,7 | 19% | Hydro Pump |
| Rampardos | Boss | 169,7 | 120,6 | 29% | Headbutt |

### Submission

| Pokémon | Lista | Com | Sem | Vale | Substituto |
|---|---|---:|---:|---:|---|
| Poliwrath | Boss | 109,8 | 106,5 | 3% | Wake-Up Slap |
| Machamp | Boss | 123,9 | 122 | 2% | Wake-Up Slap |
| Mega Pinsir | Boss | 245,7 | 235,2 | 4% | ViceGrip |

Aprendem e não usam (1): Pinsir.

### Take Down

| Pokémon | Lista | Com | Sem | Vale | Substituto |
|---|---|---:|---:|---:|---|
| Rapidash | Boss | 135 | 133,2 | 1% | Strength |
| Tauros | Hunt | 72,4 | 72,5 | -0% | Zen Headbutt |
| Tauros | PvP | 76 | 76 | 0 pts | Horn Attack |
| Tauros | Boss | 168,9 | 164,6 | 3% | Tackle |
| Flareon | Boss | 125,7 | 119,7 | 5% | Trump Card |
| Aerodactyl | Boss | 124,7 | 116,3 | 7% | Iron Head, Fly |
| Noctowl | Boss | 80,8 | 74,6 | 8% | Roost |
| Espeon | Boss | 132,8 | 131,2 | 1% | Trump Card, Confusion |
| Dunsparce | Boss | 68,8 | 43 | 38% | Rage |
| Granbull | Boss | 102,6 | 101,5 | 1% | Thunder Fang |
| Qwilfish | Boss | 119,5 | 116,3 | 3% | Surf |
| Heracross | Boss | 163 | 155,3 | 5% | Horn Attack |
| Donphan | Boss | 124,2 | 120,7 | 3% | Assurance |
| Stantler | Boss | 113,8 | 97,9 | 14% | Zen Headbutt |
| Altaria | Boss | 119,2 | 110,1 | 8% | Peck |
| Luvdisc | PvP | 23,2 | 22,1 | 1,1 pts | Aqua Ring, Dive |
| Luvdisc | Boss | 56,6 | 55,4 | 2% | Swift |
| Staraptor | PvP | 59,2 | 58,8 | 0,4 pts | Wing Attack |
| Staraptor | Boss | 178,7 | 144,3 | 19% | Brave Bird, Close Combat |
| Bibarel | PvP | 56,9 | 50,3 | 6,6 pts | Headbutt |
| Bibarel | Boss | 115,2 | 114,9 | 0% | Strength, Waterfall |
| Rampardos | Boss | 169,7 | 160,5 | 5% | Headbutt |
| Bastiodon | Boss | 55,1 | 53,8 | 2% | Strength |
| Cherrim | Hunt | 52,3 | 52,3 | 0% | SolarBeam |
| Cherrim | PvP | 49,2 | 49,2 | 0 pts | Tackle, Sunny Day |
| Garchomp | Boss | 151,2 | 148,1 | 2% | Slash |
| Rhyperior | Boss | 136,3 | 135,4 | 1% | Poison Jab |
| Leafeon | Boss | 241,4 | 240,4 | 0% | Last Resort |
| Mamoswine | Boss | 143,1 | 141,8 | 1% | Ice Fang |
| Mega Aerodactyl | Hunt | 71,2 | 71,3 | -0% | Fire Fang |
| Mega Aerodactyl | Boss | 160,6 | 155,3 | 3% | Bite |
| Mega Heracross | Boss | 222,7 | 212,5 | 5% | Horn Attack |
| Mega Altaria | Boss | 158,5 | 142,6 | 10% | Natural Gift |

Aprendem e não usam (23): Aggron, Arcanine, Camerupt, Chimecho, Dewgong, Forretress, Glaceon, Hippowdon, Jolteon, Lanturn, Mantine, Mega Aggron, Mega Camerupt, Mega Metagross, Mega Sharpedo, Mega Swampert, Metagross, Mightyena, Relicanth, Sharpedo, Swampert, Umbreon, Vaporeon.

### Wood Hammer

| Pokémon | Lista | Com | Sem | Vale | Substituto |
|---|---|---:|---:|---:|---|
| Exeggutor | PvP | 60,4 | 59,9 | 0,5 pts | Energy Ball, Stomp |
| Exeggutor | Boss | 137,1 | 134,7 | 2% | Seed Bomb |
| Sudowoodo | PvP | 33,3 | 30,8 | 2,5 pts | Sucker Punch |
| Sudowoodo | Boss | 91,9 | 83,4 | 9% | Sucker Punch, Rock Throw |
| Torterra | Boss | 131,8 | 111,7 | 15% | Razor Leaf, Crunch |
| Abomasnow | PvP | 53,7 | 45,4 | 8,3 pts | Strength |
| Abomasnow | Boss | 107,7 | 98,8 | 8% | Blizzard |

## Erro custa vida

Se errar (precisão ou desvio no PvP), perde 12,5% da vida máxima.

| Golpe | Poder | Recarga | Preparo | Poder/s | Caça | PvP |
|---|---:|---:|---:|---:|:-:|:-:|
| Hi Jump Kick | 85 | 2,1 s | 0,3 s | 38,5 | B | S |
| Jump Kick | 70 | 1,8 s | 0,3 s | 37,9 | B | S |

### Hi Jump Kick

| Pokémon | Lista | Com | Sem | Vale | Substituto |
|---|---|---:|---:|---:|---|
| Hitmonlee | Boss | 222,2 | 198,5 | 11% | Double Kick |
| Medicham | Hunt | 29,2 | 25,2 | 14% | Ice Punch |
| Medicham | PvP | 46 | 43,1 | 2,9 pts | Fire Punch, Ice Punch |
| Medicham | Boss | 100,4 | 76,9 | 23% | Strength |
| Mega Medicham | Hunt | 45,2 | 41,2 | 9% | Ice Punch |
| Mega Medicham | PvP | 67,5 | 62,1 | 5,4 pts | Fire Punch, ThunderPunch |
| Mega Medicham | Boss | 155 | 122,4 | 21% | Strength, Ice Punch |

### Jump Kick

| Pokémon | Lista | Com | Sem | Vale | Substituto |
|---|---|---:|---:|---:|---|
| Hitmonlee | Boss | 222,2 | 213,7 | 4% | Double Kick |
| Lopunny | PvP | 59,5 | 52,3 | 7,2 pts | Pound, Agility |

## Queda de atributo depois

Overheat, Leaf Storm e Psycho Boost baixam o Atq. Esp. do próprio Pokémon em 2 estágios por 10 s (os outros golpes especiais ficam mais fracos nesse tempo); Superpower baixa Atq e Def em 1.

| Golpe | Poder | Recarga | Preparo | Poder/s | Caça | PvP |
|---|---:|---:|---:|---:|:-:|:-:|
| Close Combat | 120 | 8 s | 0,3 s | 12,9 | C | C |
| Hammer Arm | 100 | 6 s | 0,6 s | 13,6 | A | D |
| Leaf Storm | 130 | 12 s | 0,5 s | 8 | A | D |
| Overheat | 140 | 12 s | 0,5 s | 8,6 | S | D |
| Psycho Boost | 140 | 12 s | 0,8 s | 8,6 | S | D |
| Superpower | 120 | 8 s | — | 12,9 | C | C |

### Close Combat

| Pokémon | Lista | Com | Sem | Vale | Substituto |
|---|---|---:|---:|---:|---|
| Primeape | Hunt | 50,4 | 51,6 | -2% | Thrash, Fling |
| Primeape | Boss | 127 | 120,4 | 5% | Assurance |
| Hitmonlee | Hunt | 46,5 | 50,6 | -9% | Meditate |
| Hitmonlee | PvP | 63 | 63 | 0 pts | Jump Kick, Feint, Rolling Kick |
| Hitmonlee | Boss | 222,2 | 209,7 | 6% | Brick Break |
| Hitmonchan | Hunt | 41,3 | 38,3 | 7% | Ice Punch |
| Hitmonchan | Boss | 117,4 | 112,6 | 4% | Strength |
| Heracross | Hunt | 51,5 | 52,3 | -2% | Strength, Night Slash |
| Heracross | PvP | 73,2 | 64,9 | 8,3 pts | Horn Attack |
| Heracross | Boss | 163 | 145,5 | 11% | Night Slash |
| Hitmontop | Boss | 82 | 69,8 | 15% | Quick Attack, Agility |
| Hariyama | PvP | 66,1 | 66,1 | 0 pts | Tackle |
| Hariyama | Boss | 119,8 | 103,2 | 14% | Tackle |
| Zangoose | Hunt | 48,4 | 48,1 | 1% | Pursuit |
| Infernape | Boss | 179,8 | 164,1 | 9% | Slack Off |
| Lucario | PvP | 78,7 | 78 | 0,7 pts | Aura Sphere, Metal Sound, Dark Pulse, Dragon Pulse |
| Lucario | Boss | 246,3 | 213,2 | 13% | Strength |
| Gallade | PvP | 100 | 78,2 | 21,8 pts | False Swipe, Leaf Blade, Swords Dance |
| Gallade | Boss | 217,8 | 202 | 7% | Slash, Psycho Cut |
| Mega Heracross | Hunt | 61,3 | 59,4 | 3% | Feint, Night Slash |
| Mega Heracross | PvP | 91,3 | 82 | 9,3 pts | Tackle, Night Slash |
| Mega Heracross | Boss | 222,7 | 196,4 | 12% | Leer |

Aprendem e não usam (1): Staraptor.

### Hammer Arm

| Pokémon | Lista | Com | Sem | Vale | Substituto |
|---|---|---:|---:|---:|---|
| Sudowoodo | Hunt | 57,4 | 46,5 | 19% | Strength, Slam |
| Sudowoodo | Boss | 91,9 | 91,9 | 0% | Sucker Punch |
| Ursaring | Hunt | 59,1 | 67,8 | -15% | Thrash, Faint Attack |
| Ursaring | PvP | 90,7 | 90,7 | 0 pts | Play Rough |
| Swampert | Hunt | 83,4 | 84,4 | -1% | Dive, Mud Bomb |
| Slaking | Hunt | 65,1 | 53 | 19% | Strength, Faint Attack |
| Metagross | Hunt | 78,7 | 71,8 | 9% | Zen Headbutt |
| Regirock | Hunt | 59,1 | 44,8 | 24% | Curse |
| Regice | Hunt | 40 | 37,8 | 6% | Hyper Beam |
| Registeel | Hunt | 54,7 | 42,3 | 23% | Metal Claw, AncientPower |
| Groudon | Hunt | 90,7 | 90,5 | 0% | Mud Shot |
| Groudon | PvP | 86,3 | 86,3 | 0 pts | SolarBeam |
| Mega Swampert | Hunt | 89,9 | 88,7 | 1% | Hydro Pump |
| Mega Metagross | Hunt | 83,4 | 76,1 | 9% | Zen Headbutt |

Aprendem e não usam (1): Rhyperior.

### Leaf Storm

| Pokémon | Lista | Com | Sem | Vale | Substituto |
|---|---|---:|---:|---:|---|
| Venusaur | Hunt | 58,3 | 54,9 | 6% | SolarBeam, Sludge Bomb |
| Victreebel | Hunt | 57,4 | 52,2 | 9% | Power Whip |
| Victreebel | PvP | 64,1 | 60 | 4,1 pts | Energy Ball |
| Exeggutor | Hunt | 56 | 51,4 | 8% | Strength |
| Exeggutor | PvP | 60,4 | 59,9 | 0,5 pts | Energy Ball, Stomp |
| Meganium | Hunt | 56,3 | 52,1 | 7% | SolarBeam |
| Sunflora | Hunt | 59,8 | 59,8 | 0% | Razor Leaf |
| Sunflora | PvP | 63,9 | 63,9 | 0 pts | Energy Ball |
| Celebi | Hunt | 44 | 38,9 | 12% | Cut |
| Tropius | Hunt | 45,2 | 48,1 | -6% | SolarBeam, Air Slash |
| Torterra | Hunt | 80,5 | 78,6 | 2% | Crunch, Mega Drain |
| Wormadam | PvP | 31,6 | 20,2 | 11,4 pts | Psybeam |
| Wormadam | Boss | 68,9 | 66,1 | 4% | Psychic |
| Mega Venusaur | Hunt | 62,3 | 58,5 | 6% | Vine Whip |

Aprendem e não usam (2): Mega Sceptile, Sceptile.

### Psycho Boost

Aprendem e não usam (1): Deoxys.

### Superpower

Aprendem e não usam (4): Bibarel, Regice, Regirock, Registeel.

## Preparo longo (1 s ou mais)

Demora para sair. Na caça só ocupa tempo; no PvP o Pokémon fica parado (o oponente acerta mais) e o alvo tem tempo de sair da marca. Focus Punch falha se levar um golpe na concentração (só na lista com TMs).

| Golpe | Poder | Recarga | Preparo | Poder/s | Caça | PvP |
|---|---:|---:|---:|---:|:-:|:-:|
| Focus Punch | 150 | 6 s | 1 s | 4,2 | D | D |
| Perish Song | 120 | 30 s | 1,5 s | — | — | — |
| Razor Wind | 80 | 6 s | 1,2 s | 14,1 | A | D |
| Skull Bash | 100 | 2,7 s | 1 s | 37 | B | C |
| Sky Attack | 140 | 8 s | 1,5 s | 17,6 | B | D |
| SolarBeam | 120 | 6 s | 1,5 s | 20 | A | D |

### Focus Punch

| Pokémon | Lista | Com | Sem | Vale | Substituto |
|---|---|---:|---:|---:|---|
| Slaking | Hunt | 65,1 | 64,9 | 0% | Fury Swipes, Fling |
| Slaking | PvP | 83,4 | 80,6 | 2,8 pts | Slash, Play Rough |
| Slaking | Boss | 152,9 | 134,5 | 12% | Fury Swipes |

### Razor Wind

| Pokémon | Lista | Com | Sem | Vale | Substituto |
|---|---|---:|---:|---:|---|
| Shiftry | Hunt | 42,4 | 44,6 | -5% | Strength |
| Floatzel | Hunt | 47,2 | 51,5 | -9% | Waterfall, Crunch |

Aprendem e não usam (2): Absol, Mega Absol.

### Skull Bash

| Pokémon | Lista | Com | Sem | Vale | Substituto |
|---|---|---:|---:|---:|---|
| Blastoise | Boss | 114,9 | 113,2 | 1% | Aqua Tail |

Aprendem e não usam (3): Mega Blastoise, Mega Sharpedo, Sharpedo.

### Sky Attack

| Pokémon | Lista | Com | Sem | Vale | Substituto |
|---|---|---:|---:|---:|---|
| Moltres | Boss | 145,1 | 140,8 | 3% | Air Slash |
| Altaria | Hunt | 54,3 | 51,7 | 5% | Peck |
| Altaria | Boss | 119,2 | 108,9 | 9% | Moonblast |
| Togekiss | Hunt | 54,4 | 52,2 | 4% | Aura Sphere |

Aprendem e não usam (1): Mega Altaria.

### SolarBeam

| Pokémon | Lista | Com | Sem | Vale | Substituto |
|---|---|---:|---:|---:|---|
| Venusaur | Boss | 148,2 | 140,6 | 5% | Power Whip, Razor Leaf |
| Exeggutor | Hunt | 56 | 56,4 | -1% | Energy Ball |
| Exeggutor | Boss | 137,1 | 130,1 | 5% | Seed Bomb |
| Meganium | Boss | 101,6 | 92,3 | 9% | Strength |
| Bellossom | Hunt | 63,3 | 63,3 | 0% | Natural Gift |
| Bellossom | Boss | 122,4 | 118,7 | 3% | Moonblast |
| Sunflora | Hunt | 59,8 | 59,8 | 0% | Energy Ball |
| Sunflora | PvP | 63,9 | 63,9 | 0 pts | Energy Ball |
| Sunflora | Boss | 165,4 | 162,8 | 2% | Giga Drain |
| Solrock | Hunt | 45,2 | 45,4 | -0% | Confusion, Harden |
| Solrock | Boss | 70,5 | 66 | 6% | Tackle, Rock Polish |
| Tropius | Boss | 105 | 97,6 | 7% | Magical Leaf |
| Cherrim | PvP | 49,2 | 49,2 | 0 pts | Sunny Day |
| Cherrim | Boss | 150,3 | 147,1 | 2% | Take Down |
| Mega Venusaur | Boss | 175,6 | 166 | 5% | Power Whip, Razor Leaf |

Aprendem e não usam (1): Groudon.

## Salto: preparo de 1 s, mas intocável

Demora 1 s, mas "no meio do salto, quase nenhum golpe acerta o seu Pokémon". No duelo, o oponente erra tudo nesse segundo. Vantagem, não contrapartida.

| Golpe | Poder | Recarga | Preparo | Poder/s | Caça | PvP |
|---|---:|---:|---:|---:|:-:|:-:|
| Bounce | 85 | 8 s | 1 s | 9,8 | B | D |
| Brave Bird | 120 | 8 s | 0,5 s | 15 | A | C |
| Close Combat | 120 | 8 s | 0,3 s | 12,9 | C | C |
| Dig | 60 | 4 s | 1 s | 15 | B | D |
| Dive | 60 | 8 s | 1 s | 7,5 | C | D |
| Fly | 70 | 8 s | 1 s | 8,5 | B | D |
| Shadow Force | 120 | 8 s | 1,2 s | 15 | S | D |
| Shadow Sneak | 40 | 1,3 s | — | 30,8 | C | A |
| U-turn | 70 | 5 s | 0,2 s | 14 | C | C |

### Bounce

| Pokémon | Lista | Com | Sem | Vale | Substituto |
|---|---|---:|---:|---:|---|
| Rapidash | Hunt | 66,6 | 60,5 | 9% | Poison Jab |
| Lopunny | Hunt | 39,5 | 38,9 | 2% | Cut |
| Lumineon | Hunt | 50,5 | 48,1 | 5% | U-turn |

Aprendem e não usam (1): Grumpig.

### Brave Bird

| Pokémon | Lista | Com | Sem | Vale | Substituto |
|---|---|---:|---:|---:|---|
| Ho-Oh | PvP | 82,3 | 79,6 | 2,7 pts | AncientPower, Punishment |
| Ho-Oh | Boss | 126,2 | 113 | 10% | Natural Gift, Fire Blast |

Aprendem e não usam (3): Blaziken, Mega Blaziken, Staraptor.

### Close Combat

| Pokémon | Lista | Com | Sem | Vale | Substituto |
|---|---|---:|---:|---:|---|
| Primeape | Hunt | 50,4 | 51,6 | -2% | Thrash, Fling |
| Primeape | Boss | 127 | 120,4 | 5% | Assurance |
| Hitmonlee | Hunt | 46,5 | 50,6 | -9% | Meditate |
| Hitmonlee | PvP | 63 | 63 | 0 pts | Jump Kick, Feint, Rolling Kick |
| Hitmonlee | Boss | 222,2 | 209,7 | 6% | Brick Break |
| Hitmonchan | Hunt | 41,3 | 38,3 | 7% | Ice Punch |
| Hitmonchan | Boss | 117,4 | 112,6 | 4% | Strength |
| Heracross | Hunt | 51,5 | 52,3 | -2% | Strength, Night Slash |
| Heracross | PvP | 73,2 | 64,9 | 8,3 pts | Horn Attack |
| Heracross | Boss | 163 | 145,5 | 11% | Night Slash |
| Hitmontop | Boss | 82 | 69,8 | 15% | Quick Attack, Agility |
| Hariyama | PvP | 66,1 | 66,1 | 0 pts | Tackle |
| Hariyama | Boss | 119,8 | 103,2 | 14% | Tackle |
| Zangoose | Hunt | 48,4 | 48,1 | 1% | Pursuit |
| Infernape | Boss | 179,8 | 164,1 | 9% | Slack Off |
| Lucario | PvP | 78,7 | 78 | 0,7 pts | Aura Sphere, Metal Sound, Dark Pulse, Dragon Pulse |
| Lucario | Boss | 246,3 | 213,2 | 13% | Strength |
| Gallade | PvP | 100 | 78,2 | 21,8 pts | False Swipe, Leaf Blade, Swords Dance |
| Gallade | Boss | 217,8 | 202 | 7% | Slash, Psycho Cut |
| Mega Heracross | Hunt | 61,3 | 59,4 | 3% | Feint, Night Slash |
| Mega Heracross | PvP | 91,3 | 82 | 9,3 pts | Tackle, Night Slash |
| Mega Heracross | Boss | 222,7 | 196,4 | 12% | Leer |

Aprendem e não usam (1): Staraptor.

### Dig

| Pokémon | Lista | Com | Sem | Vale | Substituto |
|---|---|---:|---:|---:|---|
| Dugtrio | Hunt | 70,7 | 70,7 | 0% | Mud Bomb, Scratch |
| Dugtrio | Boss | 91 | 85,5 | 6% | Scratch, Earth Power |
| Shedinja | Hunt | 17,2 | 15,5 | 10% | Fury Swipes |
| Shedinja | PvP | 9,7 | 9,7 | 0 pts | Shadow Ball |
| Flygon | Hunt | 63 | 57,4 | 9% | Strength, Crunch |
| Flygon | PvP | 56,7 | 54,4 | 2,3 pts | Faint Attack |
| Garchomp | Hunt | 62,2 | 57 | 8% | Surf, Dragon Rush |
| Hippowdon | Hunt | 75,2 | 73,6 | 2% | Bite |
| Hippowdon | PvP | 66,4 | 59,8 | 6,6 pts | Thunder Fang, Fire Fang |
| Hippowdon | Boss | 112,4 | 108,4 | 4% | Take Down |

Aprendem e não usam (1): Ninjask.

### Dive

| Pokémon | Lista | Com | Sem | Vale | Substituto |
|---|---|---:|---:|---:|---|
| Blastoise | Hunt | 61,8 | 58,4 | 6% | Hydro Pump |
| Blastoise | PvP | 73,6 | 67,7 | 5,9 pts | Waterfall, Water Gun |
| Golduck | Hunt | 54,3 | 53,9 | 1% | Waterfall |
| Kingler | Hunt | 57,6 | 50,2 | 13% | Crabhammer |
| Kingler | PvP | 59,3 | 53,5 | 5,8 pts | ViceGrip, Leer |
| Kingler | Boss | 115,6 | 113,6 | 2% | Surf |
| Seaking | Hunt | 47,5 | 42,1 | 11% | Horn Attack |
| Seaking | PvP | 64,4 | 57,8 | 6,6 pts | Surf |
| Gyarados | Hunt | 69,3 | 61,2 | 12% | Bite |
| Omastar | PvP | 58,5 | 56,7 | 1,8 pts | AncientPower |
| Kabutops | Hunt | 57,1 | 49,9 | 13% | Waterfall |
| Kabutops | PvP | 54 | 49,9 | 4,1 pts | Aqua Jet, Harden |
| Kabutops | Boss | 115,6 | 106,3 | 8% | Aqua Jet, Night Slash |
| Feraligatr | Hunt | 67,4 | 63,2 | 6% | Water Gun |
| Lanturn | Hunt | 67,8 | 66,3 | 2% | Surf |
| Politoed | Hunt | 48,6 | 53,5 | -10% | Water Gun, Waterfall, Hydro Pump |
| Qwilfish | Hunt | 58,6 | 58,4 | 0% | Poison Jab |
| Qwilfish | PvP | 57,6 | 55,7 | 1,9 pts | Surf |
| Octillery | PvP | 56,7 | 58,9 | -2,2 pts | Octazooka, Psybeam, Ice Beam |
| Kingdra | PvP | 73,2 | 68,3 | 4,9 pts | Hydro Pump |
| Suicune | PvP | 82,3 | 78,4 | 3,9 pts | BubbleBeam, Tailwind, Aurora Beam |
| Sharpedo | Hunt | 56,3 | 52 | 8% | Slash |
| Crawdaunt | Hunt | 54,1 | 49,5 | 9% | BubbleBeam |
| Walrein | PvP | 69,9 | 66,7 | 3,2 pts | Body Slam, Waterfall, Rest |
| Relicanth | Hunt | 48,6 | 44,6 | 8% | Waterfall, Hydro Pump |
| Luvdisc | Hunt | 31,9 | 31,2 | 2% | Draining Kiss |
| Phione | Hunt | 46,7 | 43 | 8% | Aqua Ring, Acid Armor |
| Phione | Boss | 90,6 | 84,5 | 7% | Bubble |
| Manaphy | Hunt | 59,9 | 50,3 | 16% | Bubble, Whirlpool |
| Mega Gyarados | Hunt | 73,6 | 71,1 | 3% | Surf, Ice Fang |

Aprendem e não usam (30): Azumarill, Cloyster, Dewgong, Dragonite, Gorebyss, Huntail, Kyogre, Lapras, Latias, Latios, Ludicolo, Lugia, Mantine, Mega Blastoise, Mega Sharpedo, Mega Slowbro, Mega Swampert, Mew, Milotic, Poliwrath, Quagsire, Rayquaza, Slowbro, Slowking, Starmie, Swampert, Tentacruel, Vaporeon, Wailord, Whiscash.

### Fly

| Pokémon | Lista | Com | Sem | Vale | Substituto |
|---|---|---:|---:|---:|---|
| Charizard | Hunt | 74,3 | 71,6 | 4% | Fire Fang |
| Pidgeot | Hunt | 57,8 | 46,3 | 20% | Roost, Agility |
| Fearow | Hunt | 65,4 | 57,5 | 12% | Drill Peck |
| Farfetch'd | Hunt | 38,5 | 33,8 | 12% | Night Slash |
| Dodrio | Hunt | 66,8 | 60,8 | 9% | Tri Attack, Peck |
| Dragonite | Hunt | 71,2 | 65,2 | 8% | Surf, Dive |
| Noctowl | Hunt | 43,6 | 34,9 | 20% | Moonblast, Swift |
| Crobat | Hunt | 69,1 | 65 | 6% | Air Cutter |
| Xatu | Hunt | 71,5 | 69,6 | 3% | Swift |
| Delibird | Hunt | 8,5 | 0,4 | 95% | — |
| Delibird | PvP | 6,8 | 6 | 0,8 pts | — |
| Delibird | Boss | 29,1 | 18,9 | 35% | — |
| Skarmory | Hunt | 51 | 44,1 | 14% | Peck, Pursuit |
| Lugia | Hunt | 59,2 | 57,2 | 3% | Waterfall |
| Ho-Oh | Hunt | 75,2 | 70,4 | 6% | AncientPower |
| Swellow | Hunt | 51,8 | 49,3 | 5% | Air Slash |
| Pelipper | Hunt | 53,1 | 52,7 | 1% | Gust |
| Flygon | PvP | 56,7 | 54,5 | 2,2 pts | Faint Attack |
| Altaria | Hunt | 54,3 | 47,7 | 12% | Peck |
| Salamence | Hunt | 70,9 | 56 | 21% | DragonBreath, Bite |
| Salamence | Boss | 173,2 | 169,1 | 2% | Zen Headbutt |
| Rayquaza | Hunt | 77,3 | 72,9 | 6% | Surf |
| Staraptor | Hunt | 69,1 | 60,5 | 12% | Double Team, Agility |
| Drifblim | Hunt | 52,4 | 43 | 18% | Astonish |
| Honchkrow | Hunt | 66,9 | 61,3 | 8% | Wing Attack, Night Slash |
| Chatot | Hunt | 42 | 39 | 7% | Peck |
| Mega Charizard X | Hunt | 71,7 | 72,7 | -1% | Ember, Air Slash |
| Mega Charizard Y | PvP | 82,5 | 80,5 | 2 pts | Wing Attack, Fire Fang |
| Mega Salamence | Hunt | 72,6 | 65,3 | 10% | Bite, Crunch |
| Mega Salamence | PvP | 78,2 | 78,2 | 0 pts | Zen Headbutt |
| Mega Salamence | Boss | 191,8 | 187,7 | 2% | Protect |

Aprendem e não usam (12): Aerodactyl, Articuno, Latias, Latios, Mega Aerodactyl, Mega Altaria, Mega Pidgeot, Mew, Moltres, Togekiss, Tropius, Zapdos.

### Shadow Force

| Pokémon | Lista | Com | Sem | Vale | Substituto |
|---|---|---:|---:|---:|---|
| Giratina | Hunt | 73,1 | 57 | 22% | Aura Sphere, Earth Power, Slash |
| Giratina | Boss | 136,7 | 133,4 | 2% | Slash, Ominous Wind |

### Shadow Sneak

| Pokémon | Lista | Com | Sem | Vale | Substituto |
|---|---|---:|---:|---:|---|
| Shedinja | Hunt | 17,2 | 16,1 | 6% | Fury Swipes |
| Shedinja | PvP | 9,7 | 8,3 | 1,4 pts | Confuse Ray, False Swipe, Shadow Ball |
| Banette | Boss | 85,7 | 83,5 | 3% | Will-O-Wisp |
| Giratina | PvP | 83,4 | 83,4 | 0 pts | Shadow Claw, Aura Sphere |
| Mega Banette | Hunt | 49,9 | 48,5 | 3% | Shadow Ball |
| Mega Banette | PvP | 64,9 | 63,7 | 1,2 pts | Sucker Punch |
| Mega Banette | Boss | 119,2 | 113,6 | 5% | Faint Attack |

Aprendem e não usam (6): Ariados, Dusknoir, Kecleon, Mega Sableye, Sableye, Spiritomb.

### U-turn

| Pokémon | Lista | Com | Sem | Vale | Substituto |
|---|---|---:|---:|---:|---|
| Jumpluff | Hunt | 31 | 27,1 | 13% | Confusion |
| Jumpluff | PvP | 43,2 | 41,9 | 1,3 pts | Leech Seed |
| Gliscor | Hunt | 47,1 | 46,5 | 1% | Fire Fang |

Aprendem e não usam (2): Lumineon, Yanmega.
