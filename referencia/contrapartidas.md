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
| Venusaur | Hunt | 71,7 | 59,3 | 17% | Energy Ball, Seed Bomb, Leaf Storm |
| Venusaur | PvP | 87,4 | 72,2 | 15,2 pts | Energy Ball, Power Whip, Sludge Bomb |
| Venusaur | Boss | 168,7 | 148,5 | 12% | Double-Edge |
| Vileplume | Hunt | 71,7 | 54,6 | 24% | Razor Leaf |
| Vileplume | PvP | 80 | 77,5 | 2,5 pts | Moonblast, Energy Ball |
| Vileplume | Boss | 129,5 | 93,1 | 28% | Razor Leaf |
| Meganium | Hunt | 61,4 | 57,6 | 6% | Razor Leaf, Vine Whip |
| Meganium | Boss | 116,5 | 104,9 | 10% | Razor Leaf, Magical Leaf |
| Bellossom | Hunt | 64,8 | 55,7 | 14% | Razor Leaf, Mega Drain |
| Bellossom | PvP | 78,9 | 69,1 | 9,8 pts | Moonblast, Energy Ball |
| Bellossom | Boss | 122,4 | 103,9 | 15% | Moonblast |
| Sunflora | Hunt | 60,9 | 50,1 | 18% | Razor Leaf, Giga Drain |
| Sunflora | PvP | 63,9 | 40,9 | 23 pts | Energy Ball, Giga Drain, Leech Seed |
| Sunflora | Boss | 165,4 | 136,9 | 17% | Giga Drain |
| Roserade | Hunt | 65,1 | 63,1 | 3% | Energy Ball |
| Roserade | PvP | 100 | 79,9 | 20,1 pts | Stun Spore, Giga Drain, Swift, Leech Seed |
| Roserade | Boss | 207,7 | 158,8 | 24% | Magical Leaf |
| Cherrim | Hunt | 53,7 | 36,7 | 32% | SolarBeam, Growth, Sunny Day |
| Cherrim | PvP | 49,2 | 28,9 | 20,3 pts | Growth, Sunny Day |
| Cherrim | Boss | 150,3 | 114,9 | 24% | Take Down |
| Mega Venusaur | Hunt | 72,1 | 64,5 | 11% | Seed Bomb, Leaf Storm |
| Mega Venusaur | PvP | 90,7 | 85,6 | 5,1 pts | Energy Ball, Power Whip, Sludge Bomb |
| Mega Venusaur | Boss | 199,9 | 175,7 | 12% | Double-Edge |

### Thrash

| Pokémon | Lista | Com | Sem | Vale | Substituto |
|---|---|---:|---:|---:|---|
| Nidoking | Boss | 108,2 | 104,2 | 4% | Surf |
| Primeape | Hunt | 52 | 50,6 | 3% | Karate Chop, Close Combat |
| Primeape | PvP | 79,6 | 63,7 | 15,9 pts | Close Combat |
| Primeape | Boss | 127 | 118,5 | 7% | Karate Chop |
| Marowak | Hunt | 50,3 | 44,2 | 12% | Fling |
| Marowak | Boss | 93,7 | 91,4 | 2% | Fling |
| Pinsir | Hunt | 59,1 | 58,2 | 2% | Vital Throw, Strength |
| Pinsir | PvP | 89 | 74,4 | 14,6 pts | Brick Break |
| Pinsir | Boss | 231,3 | 197,1 | 15% | Brick Break, Strength |
| Tauros | PvP | 76 | 58,4 | 17,6 pts | Payback, Strength, Zen Headbutt |
| Tauros | Boss | 168,9 | 146,1 | 13% | Strength |
| Gyarados | PvP | 75,5 | 73,5 | 2 pts | Aqua Tail, Leer, Dragon Dance |
| Gyarados | Boss | 180,5 | 166 | 8% | Bite |
| Feraligatr | Boss | 120 | 120 | 0% | Slash, Waterfall, Surf |
| Ursaring | Hunt | 68,2 | 60,1 | 12% | Strength, Play Rough |
| Ursaring | PvP | 90,7 | 73 | 17,7 pts | Strength, Metal Claw, Rest |
| Ursaring | Boss | 199,7 | 126,6 | 37% | Slash, Strength, Play Rough |
| Tyranitar | PvP | 88,7 | 80,2 | 8,5 pts | Bite, Rock Slide |
| Spinda | Hunt | 51,5 | 26,1 | 49% | Strength, Psybeam |
| Spinda | PvP | 42,4 | 27,2 | 15,2 pts | Double-Edge, Strength |
| Spinda | Boss | 108,3 | 88,6 | 18% | Strength, Swift |
| Mega Pinsir | PvP | 89,6 | 75,8 | 13,8 pts | Superpower |
| Mega Pinsir | Boss | 287,6 | 245,7 | 15% | Brick Break, Submission |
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
| Tauros | Hunt | 73 | 59 | 19% | Thrash, Take Down |
| Aerodactyl | Hunt | 69 | 67,7 | 2% | Iron Head, Fire Fang |
| Snorlax | Hunt | 72 | 42,8 | 41% | Strength |
| Donphan | Hunt | 86,6 | 78 | 10% | Horn Attack |
| Electivire | Hunt | 77,5 | 76,3 | 2% | ThunderPunch |
| Regigigas | Hunt | 82,8 | 65,3 | 21% | Fire Punch, ThunderPunch |
| Regigigas | PvP | 81,9 | 81,6 | 0,3 pts | Ice Punch, ThunderPunch |
| Mega Aerodactyl | Hunt | 71,7 | 72,8 | -2% | Fly, Ice Fang, Fire Fang |

### Hyper Beam

| Pokémon | Lista | Com | Sem | Vale | Substituto |
|---|---|---:|---:|---:|---|
| Gyarados | PvP | 75,5 | 75,5 | 0 pts | Twister |
| Dragonite | PvP | 91,6 | 91,6 | 0 pts | Aqua Tail |
| Rayquaza | PvP | 100 | 100 | 0 pts | Dragon Claw |

Aprendem e não usam (18): Aerodactyl, Arceus, Claydol, Exploud, Flygon, Magmortar, Mega Aerodactyl, Mega Gyarados, Mega Metagross, Mega Tyranitar, Metagross, Octillery, Porygon-Z, Regice, Regirock, Registeel, Snorlax, Tyranitar.

### Roar of Time

Aprendem e não usam (1): Dialga.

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
| Ho-Oh | PvP | 82,3 | 79,7 | 2,6 pts | Extrasensory, AncientPower |
| Ho-Oh | Boss | 129,1 | 116,6 | 10% | AncientPower |

Aprendem e não usam (3): Blaziken, Mega Blaziken, Staraptor.

### Double-Edge

| Pokémon | Lista | Com | Sem | Vale | Substituto |
|---|---|---:|---:|---:|---|
| Raticate | PvP | 48,4 | 41,3 | 7,1 pts | Tail Whip |
| Raticate | Boss | 138,7 | 105 | 24% | Crunch |
| Wigglytuff | Boss | 100,1 | 85,7 | 14% | Strength, Play Rough |
| Golem | Boss | 122,2 | 108,1 | 12% | Rock Throw |
| Marowak | PvP | 49,3 | 48,8 | 0,5 pts | Bone Club |
| Marowak | Boss | 93,7 | 93,1 | 1% | Fling |
| Typhlosion | Boss | 124 | 121,6 | 2% | Ember |
| Ledian | Boss | 55,8 | 43,9 | 21% | Mach Punch, Agility |
| Sudowoodo | PvP | 33,3 | 29,4 | 3,9 pts | Low Kick, Rock Slide |
| Sudowoodo | Boss | 91,9 | 75 | 18% | Strength, Rock Throw |
| Forretress | Boss | 79,8 | 70,6 | 12% | Payback |
| Steelix | Boss | 87,7 | 73,5 | 16% | Stone Edge |
| Donphan | Boss | 124,2 | 111,9 | 10% | Assurance |
| Blissey | Boss | 34,4 | 26,7 | 22% | DoubleSlap |
| Delcatty | PvP | 32,5 | 30,2 | 2,3 pts | Faint Attack, Play Rough |
| Delcatty | Boss | 94,4 | 66,8 | 29% | DoubleSlap |
| Aggron | Boss | 122,9 | 119,1 | 3% | Take Down, Iron Tail |
| Volbeat | Boss | 90 | 82,8 | 8% | Swift |
| Camerupt | Hunt | 80,1 | 80,1 | 0% | Take Down |
| Camerupt | Boss | 119,6 | 110,4 | 8% | Lava Plume |
| Spinda | Boss | 108,3 | 103,6 | 4% | Psybeam |
| Chimecho | Boss | 104,1 | 101,7 | 2% | Swift |
| Relicanth | Boss | 117 | 108,9 | 7% | Take Down |
| Salamence | Boss | 173,2 | 150,9 | 13% | DragonBreath |
| Kyogre | PvP | 88,9 | 88,9 | 0 pts | Aqua Tail |
| Jirachi | Boss | 136,3 | 112,6 | 17% | Last Resort |
| Hippowdon | Boss | 112,4 | 97,8 | 13% | Take Down, Crunch |
| Mega Steelix | Boss | 121,4 | 101,6 | 16% | Stone Edge |
| Mega Aggron | Boss | 151,4 | 146,8 | 3% | Take Down, Iron Tail |
| Mega Camerupt | Hunt | 87 | 86,5 | 1% | Ember |
| Mega Salamence | Boss | 191,8 | 171,8 | 10% | DragonBreath |

Aprendem e não usam (4): Azumarill, Mega Venusaur, Togekiss, Venusaur.

### Flare Blitz

| Pokémon | Lista | Com | Sem | Vale | Substituto |
|---|---|---:|---:|---:|---|
| Charizard | PvP | 73 | 70,4 | 2,6 pts | Ember, Air Slash |
| Charizard | Boss | 153 | 128,7 | 16% | Ember |
| Arcanine | Boss | 169 | 141,5 | 16% | Fire Fang |
| Rapidash | Boss | 149,1 | 127,5 | 14% | Poison Jab |
| Blaziken | Boss | 220,6 | 175,6 | 20% | Blaze Kick |
| Infernape | Boss | 179,8 | 147,4 | 18% | Calm Mind |
| Mega Charizard X | Boss | 198,1 | 164,6 | 17% | Fire Fang |
| Mega Charizard Y | Boss | 202,7 | 178 | 12% | Fire Fang, Air Slash |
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
| Machamp | Boss | 123,9 | 122 | 2% | Wake-Up Slap |
| Pinsir | Boss | 231,3 | 231 | 0% | Brick Break |

Aprendem e não usam (2): Mega Pinsir, Poliwrath.

### Take Down

| Pokémon | Lista | Com | Sem | Vale | Substituto |
|---|---|---:|---:|---:|---|
| Rapidash | Boss | 149,1 | 148,3 | 1% | Poison Jab |
| Tauros | PvP | 76 | 76 | 0 pts | Horn Attack |
| Tauros | Boss | 168,9 | 164,6 | 3% | Tackle |
| Flareon | Boss | 125,7 | 119,7 | 5% | Trump Card |
| Aerodactyl | Boss | 124,5 | 119,6 | 4% | Iron Head, Thunder Fang |
| Noctowl | Boss | 80,8 | 78,9 | 2% | Extrasensory |
| Espeon | Hunt | 80,1 | 80,1 | 0% | Trump Card, Bite |
| Espeon | Boss | 132,8 | 131,2 | 1% | Trump Card, Confusion |
| Dunsparce | Boss | 84 | 55,8 | 34% | Pursuit, Dig |
| Granbull | Boss | 102,6 | 101,5 | 1% | Headbutt |
| Qwilfish | Boss | 119,5 | 116,3 | 3% | Surf |
| Heracross | Boss | 163 | 155,3 | 5% | Horn Attack |
| Donphan | Boss | 124,2 | 120,7 | 3% | Assurance |
| Stantler | Boss | 113,8 | 97,9 | 14% | Zen Headbutt |
| Altaria | Boss | 119,2 | 110,1 | 8% | Peck |
| Luvdisc | PvP | 23,2 | 22,1 | 1,1 pts | Aqua Ring, Dive |
| Luvdisc | Boss | 56,6 | 55,4 | 2% | Swift |
| Staraptor | PvP | 59,2 | 58,8 | 0,4 pts | Wing Attack |
| Staraptor | Boss | 178,7 | 144,3 | 19% | Brave Bird, Close Combat |
| Bibarel | PvP | 56,9 | 52 | 4,9 pts | Curse, Headbutt, Waterfall |
| Bibarel | Boss | 115,2 | 114,9 | 0% | Strength, Waterfall |
| Rampardos | Boss | 169,7 | 160,5 | 5% | Headbutt |
| Bastiodon | Boss | 55,1 | 53,8 | 2% | Strength |
| Cherrim | Hunt | 53,7 | 53,7 | 0% | SolarBeam |
| Cherrim | PvP | 49,2 | 49,2 | 0 pts | Tackle, Sunny Day |
| Garchomp | Boss | 151,2 | 148,1 | 2% | Slash |
| Rhyperior | Boss | 136,3 | 135,4 | 1% | Poison Jab |
| Leafeon | Boss | 241,4 | 240,4 | 0% | Last Resort |
| Mamoswine | Boss | 143,1 | 141,8 | 1% | Ice Fang |
| Mega Aerodactyl | Hunt | 71,7 | 71,4 | 0% | Crunch |
| Mega Aerodactyl | Boss | 160,6 | 155,5 | 3% | Iron Head |
| Mega Heracross | Boss | 222,7 | 212,5 | 5% | Horn Attack |
| Mega Altaria | Boss | 158,5 | 142,6 | 10% | Natural Gift |

Aprendem e não usam (25): Aggron, Arcanine, Camerupt, Chimecho, Dewgong, Forretress, Glaceon, Hippowdon, Jolteon, Lanturn, Mantine, Mega Aggron, Mega Camerupt, Mega Metagross, Mega Sharpedo, Mega Swampert, Mega Venusaur, Metagross, Mightyena, Relicanth, Sharpedo, Swampert, Umbreon, Vaporeon, Venusaur.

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
| Medicham | Hunt | 29,3 | 24,7 | 16% | Fire Punch, Ice Punch |
| Medicham | PvP | 46 | 43,1 | 2,9 pts | Fire Punch, Ice Punch |
| Medicham | Boss | 100,4 | 76,9 | 23% | Strength |
| Mega Medicham | Hunt | 46,1 | 41,5 | 10% | Confusion |
| Mega Medicham | PvP | 67,5 | 62,1 | 5,4 pts | Fire Punch, ThunderPunch |
| Mega Medicham | Boss | 155 | 122,4 | 21% | Strength, Ice Punch |

### Jump Kick

| Pokémon | Lista | Com | Sem | Vale | Substituto |
|---|---|---:|---:|---:|---|
| Hitmonlee | PvP | 63,2 | 63 | 0,2 pts | Brick Break, Close Combat, Tackle |
| Hitmonlee | Boss | 222,2 | 213,7 | 4% | Double Kick |
| Lopunny | PvP | 59,5 | 51,4 | 8,1 pts | Agility, Quick Attack |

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
| Primeape | Boss | 127 | 120,4 | 5% | Assurance |
| Hitmonlee | Boss | 222,2 | 209,7 | 6% | Brick Break |
| Hitmonchan | Hunt | 41,6 | 39,9 | 4% | ThunderPunch, Ice Punch |
| Hitmonchan | Boss | 117,4 | 112,6 | 4% | Strength |
| Heracross | Hunt | 54,6 | 54,6 | 0% | Night Slash |
| Heracross | PvP | 73,2 | 64,7 | 8,5 pts | Horn Attack, Night Slash, Strength |
| Heracross | Boss | 163 | 145,5 | 11% | Night Slash |
| Hitmontop | Boss | 82 | 69,8 | 15% | Quick Attack, Agility |
| Hariyama | PvP | 66,1 | 66,1 | 0 pts | Tackle |
| Hariyama | Boss | 119,8 | 103,2 | 14% | Tackle |
| Zangoose | Hunt | 49 | 48,9 | 0% | Pursuit |
| Infernape | Boss | 179,8 | 164,1 | 9% | Slack Off |
| Lucario | Hunt | 51,6 | 49,7 | 4% | Dark Pulse |
| Lucario | Boss | 246,3 | 213,2 | 13% | Strength |
| Gallade | PvP | 100 | 78,2 | 21,8 pts | False Swipe, Leaf Blade, Swords Dance |
| Gallade | Boss | 217,8 | 202 | 7% | Slash, Psycho Cut |
| Mega Heracross | Hunt | 62,7 | 62,4 | 0% | Night Slash |
| Mega Heracross | PvP | 91,3 | 82 | 9,3 pts | Horn Attack, Night Slash |
| Mega Heracross | Boss | 222,7 | 196,4 | 12% | Leer |

Aprendem e não usam (1): Staraptor.

### Hammer Arm

| Pokémon | Lista | Com | Sem | Vale | Substituto |
|---|---|---:|---:|---:|---|
| Sudowoodo | Hunt | 59,9 | 52 | 13% | Strength, Sucker Punch |
| Sudowoodo | Boss | 91,9 | 91,9 | 0% | Sucker Punch |
| Ursaring | Hunt | 68,2 | 68,2 | 0% | Play Rough, Faint Attack |
| Ursaring | PvP | 90,7 | 90,7 | 0 pts | Play Rough |
| Swampert | Hunt | 85,1 | 85,5 | -0% | Dive |
| Slaking | Hunt | 66,3 | 52,5 | 21% | Strength |
| Metagross | Hunt | 80,4 | 72,6 | 10% | Zen Headbutt |
| Regirock | Hunt | 59,7 | 45,6 | 24% | Curse |
| Regice | Hunt | 40,6 | 38,9 | 4% | Hyper Beam |
| Registeel | Hunt | 54,8 | 42,5 | 22% | AncientPower |
| Groudon | Hunt | 91,5 | 91 | 1% | Fire Blast, Mud Shot |
| Groudon | PvP | 86,3 | 86,3 | 0 pts | SolarBeam |
| Mega Swampert | Hunt | 90,6 | 89,7 | 1% | Tackle |
| Mega Metagross | Hunt | 85 | 79,9 | 6% | Bullet Punch |

Aprendem e não usam (1): Rhyperior.

### Leaf Storm

| Pokémon | Lista | Com | Sem | Vale | Substituto |
|---|---|---:|---:|---:|---|
| Venusaur | PvP | 87,4 | 87,4 | 0 pts | SolarBeam |
| Victreebel | Hunt | 59,4 | 54,9 | 8% | Energy Ball, Growth |
| Victreebel | PvP | 64,1 | 60,4 | 3,7 pts | Leaf Blade, Energy Ball, Stun Spore |
| Exeggutor | Hunt | 57,6 | 53,4 | 7% | SolarBeam, Energy Ball |
| Exeggutor | PvP | 60,4 | 59,9 | 0,5 pts | Energy Ball, Stomp |
| Meganium | Hunt | 61,4 | 61,9 | -1% | Magical Leaf |
| Sunflora | Hunt | 60,9 | 60,9 | 0% | Razor Leaf |
| Sunflora | PvP | 63,9 | 63,9 | 0 pts | Energy Ball |
| Celebi | Hunt | 51,7 | 49 | 5% | Natural Gift |
| Sceptile | Hunt | 65,1 | 62,6 | 4% | X-Scissor |
| Torterra | Hunt | 82,1 | 80,1 | 2% | Crunch, Mega Drain |
| Wormadam | Hunt | 47,4 | 45,7 | 4% | Psybeam |
| Wormadam | PvP | 31,6 | 20,2 | 11,4 pts | Psybeam |
| Wormadam | Boss | 68,9 | 66,1 | 4% | Psychic |

Aprendem e não usam (3): Mega Sceptile, Mega Venusaur, Tropius.

### Psycho Boost

Aprendem e não usam (1): Deoxys.

### Superpower

| Pokémon | Lista | Com | Sem | Vale | Substituto |
|---|---|---:|---:|---:|---|
| Nidoqueen | Hunt | 57,5 | 57,2 | 1% | Crunch |
| Pinsir | Hunt | 59,1 | 59,2 | -0% | Harden, Swords Dance |
| Pinsir | PvP | 89 | 89 | 0 pts | Brick Break |
| Feraligatr | PvP | 77 | 74,2 | 2,8 pts | Aqua Tail |

Aprendem e não usam (5): Bibarel, Mega Pinsir, Regice, Regirock, Registeel.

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
| Slaking | PvP | 83,4 | 80,6 | 2,8 pts | Slash, Play Rough |
| Slaking | Boss | 152,9 | 134,5 | 12% | Fury Swipes |

### Razor Wind

Aprendem e não usam (6): Absol, Floatzel, Mega Absol, Mega Scizor, Scizor, Shiftry.

### Skull Bash

| Pokémon | Lista | Com | Sem | Vale | Substituto |
|---|---|---:|---:|---:|---|
| Blastoise | Hunt | 64,3 | 65,5 | -2% | Dive |
| Blastoise | Boss | 114,9 | 113,2 | 1% | Aqua Tail |

Aprendem e não usam (3): Mega Blastoise, Mega Sharpedo, Sharpedo.

### Sky Attack

| Pokémon | Lista | Com | Sem | Vale | Substituto |
|---|---|---:|---:|---:|---|
| Moltres | Boss | 145,1 | 144,2 | 1% | SolarBeam, Air Slash |
| Altaria | Hunt | 54,6 | 52,4 | 4% | Peck |
| Altaria | Boss | 119,2 | 108,9 | 9% | Moonblast |
| Togekiss | Boss | 96,6 | 96,1 | 1% | Double-Edge, Air Slash |

Aprendem e não usam (1): Mega Altaria.

### SolarBeam

| Pokémon | Lista | Com | Sem | Vale | Substituto |
|---|---|---:|---:|---:|---|
| Venusaur | Hunt | 71,7 | 71,8 | -0% | Seed Bomb |
| Venusaur | Boss | 168,7 | 168,2 | 0% | Power Whip |
| Exeggutor | Boss | 137,1 | 130,1 | 5% | Seed Bomb |
| Meganium | Hunt | 61,4 | 62 | -1% | Magical Leaf, Razor Leaf |
| Meganium | Boss | 116,5 | 113,3 | 3% | Magical Leaf |
| Bellossom | Hunt | 64,8 | 68,7 | -6% | Mega Drain, Absorb |
| Bellossom | Boss | 122,4 | 118,7 | 3% | Moonblast |
| Sunflora | Hunt | 60,9 | 60,9 | 0% | Energy Ball |
| Sunflora | PvP | 63,9 | 63,9 | 0 pts | Energy Ball |
| Sunflora | Boss | 165,4 | 162,8 | 2% | Giga Drain |
| Solrock | Hunt | 47 | 46,6 | 1% | Confusion |
| Solrock | Boss | 70,5 | 66 | 6% | Tackle, Rock Polish |
| Tropius | Hunt | 48,6 | 50,6 | -4% | Leaf Storm, Fly |
| Tropius | Boss | 105 | 97,6 | 7% | Magical Leaf |
| Cherrim | PvP | 49,2 | 49,2 | 0 pts | Sunny Day |
| Cherrim | Boss | 150,3 | 147,1 | 2% | Take Down |
| Mega Venusaur | Hunt | 72,1 | 72,2 | -0% | Seed Bomb |
| Mega Venusaur | Boss | 199,9 | 199,2 | 0% | Power Whip |

Aprendem e não usam (2): Groudon, Moltres.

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
| Rapidash | Hunt | 70,8 | 69 | 3% | Fire Spin |
| Jumpluff | Hunt | 41 | 38,4 | 6% | U-turn |
| Jumpluff | Boss | 66,2 | 59,9 | 10% | U-turn |
| Mantine | Hunt | 54,1 | 53,7 | 1% | BubbleBeam |
| Mantine | Boss | 89,2 | 88 | 1% | Aqua Ring |
| Wailord | Hunt | 58,6 | 60,5 | -3% | Dive |
| Grumpig | Hunt | 72,2 | 71,9 | 0% | Zen Headbutt |
| Lopunny | Hunt | 42,4 | 39,1 | 8% | Defense Curl |
| Lumineon | Hunt | 54 | 51,4 | 5% | Water Gun, Dive |

Aprendem e não usam (1): Politoed.

### Brave Bird

| Pokémon | Lista | Com | Sem | Vale | Substituto |
|---|---|---:|---:|---:|---|
| Ho-Oh | PvP | 82,3 | 79,7 | 2,6 pts | Extrasensory, AncientPower |
| Ho-Oh | Boss | 129,1 | 116,6 | 10% | AncientPower |

Aprendem e não usam (3): Blaziken, Mega Blaziken, Staraptor.

### Close Combat

| Pokémon | Lista | Com | Sem | Vale | Substituto |
|---|---|---:|---:|---:|---|
| Primeape | Boss | 127 | 120,4 | 5% | Assurance |
| Hitmonlee | Boss | 222,2 | 209,7 | 6% | Brick Break |
| Hitmonchan | Hunt | 41,6 | 39,9 | 4% | ThunderPunch, Ice Punch |
| Hitmonchan | Boss | 117,4 | 112,6 | 4% | Strength |
| Heracross | Hunt | 54,6 | 54,6 | 0% | Night Slash |
| Heracross | PvP | 73,2 | 64,7 | 8,5 pts | Horn Attack, Night Slash, Strength |
| Heracross | Boss | 163 | 145,5 | 11% | Night Slash |
| Hitmontop | Boss | 82 | 69,8 | 15% | Quick Attack, Agility |
| Hariyama | PvP | 66,1 | 66,1 | 0 pts | Tackle |
| Hariyama | Boss | 119,8 | 103,2 | 14% | Tackle |
| Zangoose | Hunt | 49 | 48,9 | 0% | Pursuit |
| Infernape | Boss | 179,8 | 164,1 | 9% | Slack Off |
| Lucario | Hunt | 51,6 | 49,7 | 4% | Dark Pulse |
| Lucario | Boss | 246,3 | 213,2 | 13% | Strength |
| Gallade | PvP | 100 | 78,2 | 21,8 pts | False Swipe, Leaf Blade, Swords Dance |
| Gallade | Boss | 217,8 | 202 | 7% | Slash, Psycho Cut |
| Mega Heracross | Hunt | 62,7 | 62,4 | 0% | Night Slash |
| Mega Heracross | PvP | 91,3 | 82 | 9,3 pts | Horn Attack, Night Slash |
| Mega Heracross | Boss | 222,7 | 196,4 | 12% | Leer |

Aprendem e não usam (1): Staraptor.

### Dig

| Pokémon | Lista | Com | Sem | Vale | Substituto |
|---|---|---:|---:|---:|---|
| Dugtrio | Hunt | 72 | 72,1 | -0% | Slash |
| Dugtrio | PvP | 31,6 | 29,5 | 2,1 pts | Pursuit, Earth Power, Sucker Punch |
| Dugtrio | Boss | 91 | 85,5 | 6% | Scratch, Earth Power |
| Dunsparce | Hunt | 26,2 | 24,7 | 6% | Pursuit |
| Shedinja | Hunt | 17,2 | 19 | -10% | Leech Life |
| Shedinja | PvP | 9,7 | 9,7 | 0 pts | Shadow Ball |
| Flygon | Hunt | 65,4 | 59,3 | 9% | Strength, Crunch |
| Flygon | PvP | 56,7 | 54,4 | 2,3 pts | Faint Attack |
| Garchomp | Hunt | 62,9 | 56,5 | 10% | Dragon Rush, Crunch |
| Hippowdon | Hunt | 77,1 | 76,3 | 1% | Crunch |
| Hippowdon | PvP | 66,4 | 59,8 | 6,6 pts | Thunder Fang, Fire Fang |
| Hippowdon | Boss | 112,4 | 108,4 | 4% | Take Down |

Aprendem e não usam (1): Ninjask.

### Dive

| Pokémon | Lista | Com | Sem | Vale | Substituto |
|---|---|---:|---:|---:|---|
| Blastoise | PvP | 73,6 | 67,7 | 5,9 pts | Waterfall, Water Gun |
| Golduck | Hunt | 58,9 | 57,9 | 2% | Waterfall |
| Poliwrath | Hunt | 53,2 | 54,5 | -2% | Hydro Pump, Waterfall |
| Kingler | Hunt | 58,5 | 52,5 | 10% | Harden, Protect |
| Kingler | PvP | 59,9 | 52,6 | 7,3 pts | Metal Claw, Leer |
| Kingler | Boss | 139,1 | 119 | 14% | Stomp, Harden |
| Seaking | Hunt | 48,8 | 43,4 | 11% | Poison Jab |
| Seaking | PvP | 64,4 | 57,8 | 6,6 pts | Surf |
| Gyarados | Hunt | 70,4 | 62,6 | 11% | Thrash, Dragon Dance, Leer |
| Omastar | PvP | 58,5 | 55,8 | 2,7 pts | Withdraw |
| Kabutops | Hunt | 57,8 | 50,4 | 13% | Slash |
| Kabutops | PvP | 54 | 49,9 | 4,1 pts | Aqua Jet, Harden |
| Kabutops | Boss | 115,6 | 106,3 | 8% | Aqua Jet, Night Slash |
| Feraligatr | Hunt | 68,6 | 66,4 | 3% | Waterfall |
| Qwilfish | Hunt | 61,3 | 61,1 | 0% | Waterfall |
| Qwilfish | PvP | 57,6 | 55,7 | 1,9 pts | Surf |
| Octillery | Hunt | 57,2 | 54,8 | 4% | Gunk Shot, Octazooka |
| Octillery | PvP | 56,7 | 59,1 | -2,4 pts | Octazooka, Aurora Beam, Ice Beam |
| Kingdra | PvP | 74,6 | 68,3 | 6,3 pts | Hydro Pump |
| Sharpedo | Hunt | 56 | 60,3 | -8% | Crunch, Assurance |
| Crawdaunt | Hunt | 56,6 | 51,2 | 10% | Harden |
| Walrein | PvP | 69,9 | 66,7 | 3,2 pts | Body Slam, Waterfall, Rest |
| Gorebyss | Hunt | 70,3 | 69 | 2% | Surf |
| Relicanth | Hunt | 50,9 | 46,3 | 9% | Waterfall |
| Luvdisc | Hunt | 31,2 | 31,2 | 0% | Waterfall |
| Bibarel | Hunt | 49,3 | 43,2 | 12% | Waterfall, Water Gun, Rollout |
| Floatzel | Hunt | 56,7 | 53,8 | 5% | Ice Fang, Waterfall |
| Floatzel | PvP | 60,1 | 57,3 | 2,8 pts | Agility, Mud-Slap |
| Phione | Hunt | 47,4 | 43,5 | 8% | Aqua Ring, Acid Armor |
| Phione | Boss | 90,6 | 84,5 | 7% | Bubble |
| Manaphy | Hunt | 61,8 | 55,2 | 11% | Tail Glow |
| Mega Gyarados | Hunt | 75,9 | 71,9 | 5% | Ice Fang |

Aprendem e não usam (34): Azumarill, Cloyster, Dewgong, Dragonite, Empoleon, Gastrodon, Huntail, Kyogre, Lanturn, Lapras, Latias, Latios, Ludicolo, Lugia, Lumineon, Mantine, Mega Blastoise, Mega Sharpedo, Mega Slowbro, Mega Swampert, Mew, Milotic, Politoed, Quagsire, Rayquaza, Slowbro, Slowking, Starmie, Suicune, Swampert, Tentacruel, Vaporeon, Wailord, Whiscash.

### Fly

| Pokémon | Lista | Com | Sem | Vale | Substituto |
|---|---|---:|---:|---:|---|
| Pidgeot | Hunt | 58,7 | 46,6 | 21% | Roost, Agility |
| Fearow | Hunt | 66 | 57,7 | 13% | Drill Peck |
| Farfetch'd | Hunt | 41,5 | 36,5 | 12% | Night Slash |
| Dodrio | Hunt | 67,1 | 61,5 | 8% | Tri Attack |
| Aerodactyl | Hunt | 69 | 66,2 | 4% | Iron Head, Ice Fang |
| Dragonite | Hunt | 71,7 | 66,1 | 8% | Surf, Dive |
| Noctowl | Hunt | 44,1 | 35,4 | 20% | Uproar, Moonblast, Roost |
| Crobat | Hunt | 69,9 | 65,5 | 6% | Air Cutter |
| Xatu | Hunt | 73 | 71,5 | 2% | Swift |
| Delibird | Hunt | 7,9 | 0,4 | 95% | — |
| Delibird | PvP | 6,8 | 6 | 0,8 pts | — |
| Delibird | Boss | 29,1 | 18,9 | 35% | — |
| Skarmory | Hunt | 52,3 | 44,6 | 15% | Steel Wing, Slash |
| Lugia | Hunt | 62,6 | 59,1 | 6% | Gust |
| Ho-Oh | Hunt | 78,5 | 71,8 | 9% | AncientPower, Sacred Fire |
| Swellow | Hunt | 52,2 | 49,7 | 5% | Air Slash |
| Flygon | PvP | 56,7 | 54,5 | 2,2 pts | Faint Attack |
| Altaria | Hunt | 54,6 | 48 | 12% | Peck |
| Salamence | Hunt | 71,4 | 62,4 | 13% | Bite |
| Salamence | Boss | 173,2 | 169,1 | 2% | Zen Headbutt |
| Rayquaza | Hunt | 79,8 | 74,9 | 6% | Surf, AncientPower |
| Staraptor | Hunt | 69,7 | 60,6 | 13% | Double Team, Agility |
| Drifblim | Hunt | 53,8 | 45,2 | 16% | Cut, Payback |
| Honchkrow | Hunt | 70,4 | 63,3 | 10% | Dark Pulse |
| Chatot | Hunt | 45,5 | 43,7 | 4% | Swift |
| Togekiss | Hunt | 60,6 | 58,4 | 4% | Twister |
| Mega Pidgeot | Hunt | 69,8 | 66,6 | 5% | Quick Attack |
| Mega Salamence | Hunt | 73,8 | 65,5 | 11% | DragonBreath, Headbutt |
| Mega Salamence | PvP | 78,2 | 78,2 | 0 pts | Zen Headbutt |
| Mega Salamence | Boss | 191,8 | 187,7 | 2% | Protect |

Aprendem e não usam (13): Articuno, Charizard, Latias, Latios, Mega Aerodactyl, Mega Altaria, Mega Charizard X, Mega Charizard Y, Mew, Moltres, Pelipper, Tropius, Zapdos.

### Shadow Force

| Pokémon | Lista | Com | Sem | Vale | Substituto |
|---|---|---:|---:|---:|---|
| Giratina | Hunt | 73,9 | 59,5 | 19% | DragonBreath, Aura Sphere, Dragon Claw |
| Giratina | Boss | 136,7 | 133,4 | 2% | Slash, Ominous Wind |

### Shadow Sneak

| Pokémon | Lista | Com | Sem | Vale | Substituto |
|---|---|---:|---:|---:|---|
| Shedinja | Hunt | 17,2 | 16,1 | 6% | Fury Swipes |
| Shedinja | PvP | 9,7 | 8,3 | 1,4 pts | Confuse Ray, False Swipe, Shadow Ball |
| Banette | Boss | 85,7 | 83,5 | 3% | Will-O-Wisp |
| Giratina | PvP | 83,4 | 83,4 | 0 pts | Shadow Claw, Aura Sphere |
| Mega Banette | Hunt | 52,1 | 48,4 | 7% | Sucker Punch |
| Mega Banette | PvP | 64,9 | 63,7 | 1,2 pts | Sucker Punch |
| Mega Banette | Boss | 119,2 | 113,6 | 5% | Faint Attack |

Aprendem e não usam (6): Ariados, Dusknoir, Kecleon, Mega Sableye, Sableye, Spiritomb.

### U-turn

| Pokémon | Lista | Com | Sem | Vale | Substituto |
|---|---|---:|---:|---:|---|
| Jumpluff | PvP | 43,2 | 42,6 | 0,6 pts | Leech Seed, Bounce |

Aprendem e não usam (3): Gliscor, Lumineon, Yanmega.
