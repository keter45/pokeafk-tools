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
| Vileplume | Hunt | 72,1 | 59,9 | 17% | Razor Leaf, Absorb |
| Vileplume | PvP | 80 | 77,5 | 2,5 pts | Moonblast, Energy Ball |
| Vileplume | Boss | 129,5 | 93,1 | 28% | Razor Leaf |
| Bellossom | Hunt | 72,2 | 57 | 21% | Razor Leaf, Magical Leaf |
| Bellossom | PvP | 78,9 | 69,1 | 9,8 pts | Moonblast, Energy Ball |
| Bellossom | Boss | 122,4 | 103,9 | 15% | Moonblast |
| Sunflora | Hunt | 72,2 | 58,2 | 19% | Razor Leaf, Giga Drain |
| Sunflora | PvP | 63,9 | 39 | 24,9 pts | Energy Ball, Giga Drain, Mega Drain |
| Sunflora | Boss | 165,4 | 136,9 | 17% | Giga Drain |
| Roserade | Hunt | 72,5 | 67,1 | 7% | Energy Ball |
| Roserade | PvP | 100 | 78,5 | 21,5 pts | Leech Seed, Giga Drain, Stun Spore |
| Roserade | Boss | 207,7 | 158,8 | 24% | Magical Leaf |
| Cherrim | Hunt | 72 | 46,4 | 36% | SolarBeam, Growth, Sunny Day |
| Cherrim | PvP | 49,2 | 28,9 | 20,3 pts | Growth, Sunny Day |
| Cherrim | Boss | 150,3 | 114,9 | 24% | Take Down |

### Thrash

| Pokémon | Lista | Com | Sem | Vale | Substituto |
|---|---|---:|---:|---:|---|
| Nidoking | Boss | 108,2 | 104,2 | 4% | Surf |
| Primeape | PvP | 79,6 | 63,7 | 15,9 pts | Close Combat |
| Primeape | Boss | 127 | 118,5 | 7% | Karate Chop |
| Marowak | Boss | 93,7 | 91,4 | 2% | Fling |
| Tauros | PvP | 76 | 58,4 | 17,6 pts | Payback, Strength, Zen Headbutt |
| Tauros | Boss | 168,9 | 146,1 | 13% | Strength |
| Gyarados | PvP | 75,5 | 73,5 | 2 pts | Aqua Tail, Leer, Dragon Dance |
| Gyarados | Boss | 180,5 | 166 | 8% | Bite |
| Ursaring | PvP | 90,7 | 73 | 17,7 pts | Strength, Metal Claw, Rest |
| Ursaring | Boss | 199,7 | 126,6 | 37% | Slash, Strength, Play Rough |
| Tyranitar | PvP | 88,7 | 80,2 | 8,5 pts | Bite, Rock Slide |
| Spinda | Hunt | 61,4 | 48,5 | 21% | Strength, Dizzy Punch, Sucker Punch |
| Spinda | PvP | 42,4 | 27,2 | 15,2 pts | Strength, Hypnosis, Sucker Punch |
| Spinda | Boss | 117 | 89,5 | 24% | Swift, Dizzy Punch |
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
| Tauros | Hunt | 78,4 | 69,4 | 11% | Thrash, Take Down |
| Aerodactyl | Hunt | 74 | 72,4 | 2% | Fly, Iron Head, Fire Fang |
| Snorlax | Hunt | 73,3 | 46,1 | 37% | Headbutt, Tackle |
| Donphan | Hunt | 88,3 | 87,6 | 1% | Last Resort |
| Regigigas | Hunt | 81,6 | 65,6 | 20% | ThunderPunch, Zen Headbutt |
| Regigigas | PvP | 81,9 | 81,6 | 0,3 pts | Ice Punch, ThunderPunch |
| Mega Aerodactyl | Hunt | 78,7 | 77,8 | 1% | Fly, Ice Fang, Iron Head |

Aprendem e não usam (1): Electivire.

### Hyper Beam

| Pokémon | Lista | Com | Sem | Vale | Substituto |
|---|---|---:|---:|---:|---|
| Gyarados | PvP | 75,5 | 75,5 | 0 pts | Twister |
| Snorlax | Hunt | 73,3 | 73,8 | -1% | Headbutt |
| Dragonite | PvP | 91,6 | 91,6 | 0 pts | Aqua Tail |
| Rayquaza | PvP | 100 | 100 | 0 pts | Dragon Claw |
| Porygon-Z | Boss | 171,5 | 166,4 | 3% | Psybeam, Discharge |

Aprendem e não usam (16): Aerodactyl, Arceus, Claydol, Exploud, Flygon, Magmortar, Mega Aerodactyl, Mega Gyarados, Mega Metagross, Mega Tyranitar, Metagross, Octillery, Regice, Regirock, Registeel, Tyranitar.

### Roar of Time

| Pokémon | Lista | Com | Sem | Vale | Substituto |
|---|---|---:|---:|---:|---|
| Dialga | Hunt | 83,4 | 85,6 | -3% | DragonBreath |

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
| Staraptor | Boss | 222,8 | 213,9 | 4% | Close Combat |

Aprendem e não usam (2): Blaziken, Mega Blaziken.

### Double-Edge

| Pokémon | Lista | Com | Sem | Vale | Substituto |
|---|---|---:|---:|---:|---|
| Wigglytuff | Boss | 100,1 | 85,7 | 14% | Strength, Play Rough |
| Golem | Boss | 122,2 | 108,1 | 12% | Rock Throw |
| Marowak | PvP | 49,3 | 48,8 | 0,5 pts | Bone Club |
| Marowak | Boss | 93,7 | 93,1 | 1% | Fling |
| Ledian | PvP | 26,4 | 25,2 | 1,2 pts | Swift |
| Ledian | Boss | 55,8 | 41,9 | 25% | Tackle, Agility |
| Sudowoodo | PvP | 37,9 | 37 | 0,9 pts | Strength, Rock Slide |
| Sudowoodo | Boss | 93,2 | 83,1 | 11% | Rock Throw, Wood Hammer |
| Forretress | Boss | 83,2 | 71,5 | 14% | Gyro Ball |
| Steelix | Boss | 87,7 | 73,5 | 16% | Stone Edge |
| Donphan | Hunt | 88,3 | 88,3 | 0% | Take Down |
| Donphan | Boss | 124,2 | 111,9 | 10% | Assurance |
| Blissey | Boss | 34,4 | 26,7 | 22% | DoubleSlap |
| Delcatty | PvP | 32,5 | 30,2 | 2,3 pts | Faint Attack, Play Rough |
| Delcatty | Boss | 94,4 | 66,8 | 29% | DoubleSlap |
| Aggron | Boss | 122,9 | 119,1 | 3% | Take Down, Iron Tail |
| Volbeat | Boss | 104,5 | 97,7 | 7% | Tail Glow, Signal Beam |
| Camerupt | Boss | 119,6 | 110,4 | 8% | Lava Plume |
| Spinda | Hunt | 61,4 | 61,9 | -1% | Dizzy Punch, Sucker Punch |
| Spinda | Boss | 117 | 113,9 | 3% | Dizzy Punch |
| Chimecho | PvP | 29,4 | 28,1 | 1,3 pts | Take Down, Uproar |
| Chimecho | Boss | 77,8 | 72,4 | 7% | Take Down |
| Relicanth | Boss | 117 | 108,9 | 7% | Take Down |
| Salamence | Boss | 173,2 | 150,9 | 13% | DragonBreath |
| Kyogre | PvP | 88,9 | 88,9 | 0 pts | Aqua Tail |
| Jirachi | Boss | 136,3 | 112,6 | 17% | Last Resort |
| Hippowdon | Hunt | 85,2 | 85,4 | -0% | Take Down, Crunch |
| Hippowdon | Boss | 112,4 | 97,8 | 13% | Take Down, Crunch |
| Togekiss | Boss | 96,1 | 95,2 | 1% | Sky Attack |
| Mega Steelix | Boss | 121,4 | 101,6 | 16% | Stone Edge |
| Mega Aggron | Hunt | 85,2 | 85,7 | -1% | Metal Claw |
| Mega Aggron | PvP | 87,2 | 87,2 | 0 pts | Metal Burst |
| Mega Aggron | Boss | 151,4 | 146,8 | 3% | Take Down, Iron Tail |
| Mega Camerupt | Hunt | 85,3 | 85,3 | 0% | Rock Slide |
| Mega Salamence | Boss | 191,8 | 171,8 | 10% | DragonBreath |

Aprendem e não usam (1): Azumarill.

### Flare Blitz

| Pokémon | Lista | Com | Sem | Vale | Substituto |
|---|---|---:|---:|---:|---|
| Charizard | Boss | 146 | 123,7 | 15% | Fire Fang |
| Arcanine | Boss | 164,3 | 133,4 | 19% | Bite, Flamethrower |
| Rapidash | Boss | 135 | 107,3 | 21% | Strength |
| Blaziken | Boss | 220,6 | 219,2 | 1% | Quick Attack, Blaze Kick |
| Infernape | Boss | 221,4 | 204,7 | 8% | Nasty Plot |
| Mega Charizard X | Boss | 188,1 | 147,4 | 22% | Slash |
| Mega Charizard Y | Boss | 178,9 | 165,3 | 8% | Fire Fang, Air Slash |

Aprendem e não usam (1): Mega Blaziken.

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
| Tauros | PvP | 76 | 76 | 0 pts | Horn Attack |
| Tauros | Boss | 168,9 | 164,6 | 3% | Tackle |
| Flareon | Boss | 162,5 | 155,6 | 4% | Trump Card |
| Aerodactyl | Boss | 124,7 | 116,3 | 7% | Iron Head, Fly |
| Noctowl | Boss | 80,8 | 74,6 | 8% | Roost |
| Lanturn | Hunt | 75,4 | 75,8 | -1% | Aqua Ring |
| Dunsparce | Boss | 68,8 | 43 | 38% | Rage |
| Granbull | Boss | 102,6 | 101,5 | 1% | Thunder Fang |
| Qwilfish | Boss | 119,5 | 116,3 | 3% | Surf |
| Heracross | Boss | 163 | 155,3 | 5% | Horn Attack |
| Donphan | Boss | 124,2 | 120,7 | 3% | Assurance |
| Stantler | Boss | 113,8 | 97,9 | 14% | Zen Headbutt |
| Altaria | Boss | 119,2 | 110,1 | 8% | Peck |
| Luvdisc | PvP | 23,2 | 22,1 | 1,1 pts | Aqua Ring, Dive |
| Luvdisc | Boss | 56,6 | 55,4 | 2% | Swift |
| Staraptor | Boss | 222,8 | 204,5 | 8% | Wing Attack |
| Bibarel | PvP | 56,9 | 50,3 | 6,6 pts | Headbutt |
| Bibarel | Boss | 115,2 | 114,9 | 0% | Strength, Waterfall |
| Rampardos | Boss | 169,7 | 160,5 | 5% | Headbutt |
| Bastiodon | Hunt | 70,7 | 70,4 | 0% | Tackle |
| Bastiodon | Boss | 55,1 | 53,8 | 2% | Strength |
| Cherrim | Hunt | 72 | 72 | 0% | SolarBeam |
| Cherrim | PvP | 49,2 | 49,2 | 0 pts | Tackle, Sunny Day |
| Garchomp | Boss | 151,2 | 148,1 | 2% | Slash |
| Rhyperior | Boss | 136,3 | 135,4 | 1% | Poison Jab |
| Mamoswine | Boss | 159,2 | 154,7 | 3% | Ice Fang |
| Mega Aerodactyl | Hunt | 78,7 | 78,5 | 0% | Bite, Iron Head |
| Mega Aerodactyl | Boss | 160,6 | 155,3 | 3% | Bite |
| Mega Heracross | Boss | 222,7 | 217,4 | 2% | Feint |
| Mega Altaria | Boss | 158,5 | 142,6 | 10% | Natural Gift |

Aprendem e não usam (24): Aggron, Arcanine, Camerupt, Chimecho, Dewgong, Espeon, Forretress, Glaceon, Hippowdon, Jolteon, Leafeon, Mantine, Mega Aggron, Mega Camerupt, Mega Metagross, Mega Sharpedo, Mega Swampert, Metagross, Mightyena, Relicanth, Sharpedo, Swampert, Umbreon, Vaporeon.

### Wood Hammer

| Pokémon | Lista | Com | Sem | Vale | Substituto |
|---|---|---:|---:|---:|---|
| Exeggutor | PvP | 60,4 | 59,9 | 0,5 pts | Energy Ball, Stomp |
| Exeggutor | Boss | 137,1 | 134,7 | 2% | Seed Bomb |
| Torterra | Boss | 131,8 | 111,7 | 15% | Razor Leaf, Crunch |
| Abomasnow | PvP | 61,9 | 56,9 | 5 pts | Razor Leaf, Leer |
| Abomasnow | Boss | 117,3 | 112,8 | 4% | Icy Wind |

Aprendem e não usam (1): Sudowoodo.

## Erro custa vida

Se errar (precisão ou desvio no PvP), perde 12,5% da vida máxima.

| Golpe | Poder | Recarga | Preparo | Poder/s | Caça | PvP |
|---|---:|---:|---:|---:|:-:|:-:|
| Hi Jump Kick | 85 | 2,1 s | 0,3 s | 38,5 | B | S |
| Jump Kick | 70 | 1,8 s | 0,3 s | 37,9 | B | S |

### Hi Jump Kick

| Pokémon | Lista | Com | Sem | Vale | Substituto |
|---|---|---:|---:|---:|---|
| Hitmonlee | PvP | 66,8 | 63 | 3,8 pts | Close Combat, Brick Break, Tackle |
| Hitmonlee | Boss | 222,2 | 200,8 | 10% | Double Kick, Feint |
| Medicham | Hunt | 50,5 | 38 | 25% | Strength, Fire Punch |
| Medicham | PvP | 49 | 43,1 | 5,9 pts | Fire Punch, Ice Punch |
| Medicham | Boss | 103,8 | 76,9 | 26% | Strength, Fire Punch |
| Mega Medicham | Hunt | 57,1 | 56,5 | 1% | Strength, Feint |
| Mega Medicham | PvP | 74,7 | 62,1 | 12,6 pts | Fire Punch, Recover, ThunderPunch |
| Mega Medicham | Boss | 155 | 122,4 | 21% | Strength, Ice Punch |

### Jump Kick

| Pokémon | Lista | Com | Sem | Vale | Substituto |
|---|---|---:|---:|---:|---|
| Hitmonlee | Boss | 222,2 | 218,8 | 2% | Double Kick, Feint |
| Lopunny | Hunt | 64,5 | 59,9 | 7% | Pound, Dizzy Punch |
| Lopunny | PvP | 64,7 | 61 | 3,7 pts | Pound |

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
| Primeape | Hunt | 62,7 | 61,2 | 2% | Assurance |
| Primeape | Boss | 127 | 120,4 | 5% | Assurance |
| Hitmonlee | Boss | 222,2 | 218,8 | 2% | Double Kick, Feint |
| Heracross | PvP | 73,2 | 64,9 | 8,3 pts | Horn Attack |
| Heracross | Boss | 163 | 162,1 | 1% | Feint |
| Hitmontop | Boss | 114,9 | 102,9 | 10% | Feint |
| Hariyama | Hunt | 55,5 | 55,1 | 1% | Arm Thrust |
| Hariyama | PvP | 66,1 | 66,1 | 0 pts | Tackle |
| Hariyama | Boss | 119,8 | 103,2 | 14% | Tackle |
| Infernape | Hunt | 74,3 | 73,1 | 2% | Facade |
| Lucario | PvP | 89,3 | 80,2 | 9,1 pts | Force Palm |
| Lucario | Boss | 316,2 | 284,5 | 10% | Force Palm |
| Gallade | PvP | 100 | 78,2 | 21,8 pts | False Swipe, Leaf Blade, Swords Dance |
| Gallade | Boss | 217,8 | 202 | 7% | Slash, Psycho Cut |
| Mega Heracross | Hunt | 70,4 | 71,5 | -2% | Night Slash, Horn Attack |
| Mega Heracross | PvP | 91,3 | 82 | 9,3 pts | Tackle, Night Slash |
| Mega Heracross | Boss | 222,7 | 212,5 | 5% | Horn Attack, Feint |

Aprendem e não usam (3): Hitmonchan, Staraptor, Zangoose.

### Hammer Arm

| Pokémon | Lista | Com | Sem | Vale | Substituto |
|---|---|---:|---:|---:|---|
| Sudowoodo | Hunt | 67,5 | 64,3 | 5% | Strength |
| Ursaring | Hunt | 68,7 | 73,3 | -7% | Thrash, Faint Attack |
| Ursaring | PvP | 90,7 | 90,7 | 0 pts | Play Rough |
| Swampert | Hunt | 85,7 | 85,6 | 0% | Mud Bomb |
| Slaking | Hunt | 69,4 | 59,6 | 14% | Strength, Faint Attack, Play Rough |
| Metagross | Hunt | 83 | 81,3 | 2% | Meteor Mash |
| Regirock | Hunt | 67,3 | 50,3 | 25% | Strength, Superpower |
| Regice | Hunt | 50,2 | 46,1 | 8% | Superpower |
| Registeel | Hunt | 60,7 | 52,9 | 13% | Flash Cannon, AncientPower |
| Groudon | Hunt | 90,9 | 90,6 | 0% | Mud Shot, Fire Blast |
| Groudon | PvP | 86,3 | 86,3 | 0 pts | SolarBeam |
| Rhyperior | Hunt | 88,3 | 88,4 | -0% | Rock Blast |
| Mega Metagross | Hunt | 85,3 | 84,7 | 1% | Meteor Mash |

Aprendem e não usam (1): Mega Swampert.

### Leaf Storm

| Pokémon | Lista | Com | Sem | Vale | Substituto |
|---|---|---:|---:|---:|---|
| Venusaur | Hunt | 69 | 68 | 1% | Sludge Bomb |
| Victreebel | Hunt | 67,8 | 62,4 | 8% | Growth |
| Victreebel | PvP | 64,1 | 60 | 4,1 pts | Energy Ball |
| Exeggutor | Hunt | 65 | 59,1 | 9% | Egg Bomb |
| Exeggutor | PvP | 60,4 | 59,9 | 0,5 pts | Energy Ball, Stomp |
| Meganium | Hunt | 69,4 | 63,6 | 8% | Synthesis |
| Sunflora | Hunt | 72,2 | 72,2 | 0% | Energy Ball, Giga Drain |
| Sunflora | PvP | 63,9 | 63,9 | 0 pts | Energy Ball |
| Celebi | Hunt | 56,8 | 50 | 12% | Confusion |
| Sceptile | Hunt | 71,9 | 71,2 | 1% | Energy Ball |
| Tropius | Hunt | 60,3 | 57,4 | 5% | Gust, SolarBeam, Air Slash |
| Torterra | Hunt | 86,1 | 86,2 | -0% | Mega Drain |
| Wormadam | PvP | 31,6 | 25,6 | 6 pts | Psychic, Protect |
| Wormadam | Boss | 68,9 | 66,1 | 4% | Psychic |
| Mega Venusaur | Hunt | 71,7 | 71,5 | 0% | Sludge Bomb |
| Mega Sceptile | Hunt | 76,9 | 76,1 | 1% | Giga Drain |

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
| Slaking | Hunt | 69,4 | 72,8 | -5% | Strength, Play Rough |
| Slaking | PvP | 83,4 | 80,6 | 2,8 pts | Slash, Play Rough |
| Slaking | Boss | 152,9 | 134,5 | 12% | Fury Swipes |

### Razor Wind

| Pokémon | Lista | Com | Sem | Vale | Substituto |
|---|---|---:|---:|---:|---|
| Shiftry | Hunt | 53,3 | 56,9 | -7% | Strength |

Aprendem e não usam (3): Absol, Floatzel, Mega Absol.

### Skull Bash

| Pokémon | Lista | Com | Sem | Vale | Substituto |
|---|---|---:|---:|---:|---|
| Blastoise | Boss | 114,9 | 113,2 | 1% | Aqua Tail |

Aprendem e não usam (3): Mega Blastoise, Mega Sharpedo, Sharpedo.

### Sky Attack

| Pokémon | Lista | Com | Sem | Vale | Substituto |
|---|---|---:|---:|---:|---|
| Moltres | Boss | 145,1 | 140,8 | 3% | Air Slash |
| Altaria | Boss | 119,2 | 108,9 | 9% | Moonblast |

Aprendem e não usam (2): Mega Altaria, Togekiss.

### SolarBeam

| Pokémon | Lista | Com | Sem | Vale | Substituto |
|---|---|---:|---:|---:|---|
| Venusaur | Boss | 148,2 | 140,6 | 5% | Power Whip, Razor Leaf |
| Exeggutor | Hunt | 65 | 64 | 2% | Stomp |
| Exeggutor | Boss | 137,1 | 130,1 | 5% | Seed Bomb |
| Meganium | Boss | 101,6 | 92,3 | 9% | Strength |
| Bellossom | Hunt | 72,2 | 72,2 | 0% | Magical Leaf, Natural Gift |
| Bellossom | Boss | 122,4 | 118,7 | 3% | Moonblast |
| Sunflora | Hunt | 72,2 | 72,2 | 0% | Giga Drain |
| Sunflora | PvP | 63,9 | 63,9 | 0 pts | Energy Ball |
| Sunflora | Boss | 165,4 | 162,8 | 2% | Giga Drain |
| Solrock | Hunt | 57,6 | 57,4 | 0% | Confusion |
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
| Rapidash | Hunt | 77,2 | 72,4 | 6% | Fury Attack |
| Lopunny | Hunt | 64,5 | 63,4 | 2% | Dizzy Punch |
| Lumineon | Hunt | 67,6 | 66,9 | 1% | Silver Wind |

Aprendem e não usam (1): Grumpig.

### Brave Bird

| Pokémon | Lista | Com | Sem | Vale | Substituto |
|---|---|---:|---:|---:|---|
| Ho-Oh | PvP | 82,3 | 79,6 | 2,7 pts | AncientPower, Punishment |
| Ho-Oh | Boss | 126,2 | 113 | 10% | Natural Gift, Fire Blast |
| Staraptor | Boss | 222,8 | 213,9 | 4% | Close Combat |

Aprendem e não usam (2): Blaziken, Mega Blaziken.

### Close Combat

| Pokémon | Lista | Com | Sem | Vale | Substituto |
|---|---|---:|---:|---:|---|
| Primeape | Hunt | 62,7 | 61,2 | 2% | Assurance |
| Primeape | Boss | 127 | 120,4 | 5% | Assurance |
| Hitmonlee | Boss | 222,2 | 218,8 | 2% | Double Kick, Feint |
| Heracross | PvP | 73,2 | 64,9 | 8,3 pts | Horn Attack |
| Heracross | Boss | 163 | 162,1 | 1% | Feint |
| Hitmontop | Boss | 114,9 | 102,9 | 10% | Feint |
| Hariyama | Hunt | 55,5 | 55,1 | 1% | Arm Thrust |
| Hariyama | PvP | 66,1 | 66,1 | 0 pts | Tackle |
| Hariyama | Boss | 119,8 | 103,2 | 14% | Tackle |
| Infernape | Hunt | 74,3 | 73,1 | 2% | Facade |
| Lucario | PvP | 89,3 | 80,2 | 9,1 pts | Force Palm |
| Lucario | Boss | 316,2 | 284,5 | 10% | Force Palm |
| Gallade | PvP | 100 | 78,2 | 21,8 pts | False Swipe, Leaf Blade, Swords Dance |
| Gallade | Boss | 217,8 | 202 | 7% | Slash, Psycho Cut |
| Mega Heracross | Hunt | 70,4 | 71,5 | -2% | Night Slash, Horn Attack |
| Mega Heracross | PvP | 91,3 | 82 | 9,3 pts | Tackle, Night Slash |
| Mega Heracross | Boss | 222,7 | 212,5 | 5% | Horn Attack, Feint |

Aprendem e não usam (3): Hitmonchan, Staraptor, Zangoose.

### Dig

| Pokémon | Lista | Com | Sem | Vale | Substituto |
|---|---|---:|---:|---:|---|
| Dugtrio | Hunt | 86,3 | 86,3 | 0% | Slash |
| Dugtrio | Boss | 91 | 90,2 | 1% | Earth Power, Sucker Punch |
| Shedinja | Hunt | 31,7 | 30,5 | 4% | Leech Life |
| Shedinja | PvP | 15,7 | 15,7 | 0 pts | Fury Swipes |
| Flygon | Hunt | 77 | 67,3 | 13% | Crunch, Feint |
| Flygon | PvP | 56,7 | 54,4 | 2,3 pts | Faint Attack |
| Garchomp | Hunt | 70,2 | 64,1 | 9% | Slash |
| Hippowdon | Hunt | 85,2 | 85,2 | 0% | Crunch, Fire Fang |
| Hippowdon | PvP | 66,4 | 59,8 | 6,6 pts | Thunder Fang, Fire Fang |
| Hippowdon | Boss | 112,4 | 108,4 | 4% | Take Down |

Aprendem e não usam (1): Ninjask.

### Dive

| Pokémon | Lista | Com | Sem | Vale | Substituto |
|---|---|---:|---:|---:|---|
| Blastoise | PvP | 73,6 | 67,7 | 5,9 pts | Waterfall, Water Gun |
| Golduck | Hunt | 76,6 | 74,1 | 3% | Waterfall |
| Poliwrath | Hunt | 65,6 | 59,9 | 9% | Hydro Pump |
| Kingler | Hunt | 72,6 | 67,8 | 7% | Harden |
| Kingler | PvP | 59,3 | 57 | 2,3 pts | Strength, Protect |
| Kingler | Boss | 115,6 | 113,6 | 2% | Surf |
| Seaking | Hunt | 63,2 | 54,8 | 13% | Waterfall, Aqua Ring |
| Seaking | PvP | 64,4 | 57,8 | 6,6 pts | Surf |
| Gyarados | Hunt | 77,8 | 73,7 | 5% | Waterfall, Hydro Pump |
| Kabutops | PvP | 72,1 | 72,1 | 0 pts | Waterfall |
| Dragonite | Hunt | 74,1 | 70,4 | 5% | Wing Attack, Dragon Rush |
| Feraligatr | Hunt | 76,5 | 74,2 | 3% | Ice Fang |
| Politoed | Hunt | 67 | 62,8 | 6% | Hydro Pump |
| Qwilfish | Hunt | 73,7 | 70,5 | 4% | Brine |
| Qwilfish | PvP | 57,6 | 55,7 | 1,9 pts | Surf |
| Octillery | Hunt | 65,7 | 62,9 | 4% | Octazooka, Gunk Shot |
| Octillery | PvP | 56,7 | 58,9 | -2,2 pts | Octazooka, Psybeam, Ice Beam |
| Kingdra | PvP | 73,2 | 68,3 | 4,9 pts | Hydro Pump |
| Suicune | PvP | 82,3 | 78,4 | 3,9 pts | BubbleBeam, Tailwind, Aurora Beam |
| Crawdaunt | Hunt | 68,6 | 63 | 8% | ViceGrip |
| Walrein | PvP | 69,9 | 66,7 | 3,2 pts | Body Slam, Waterfall, Rest |
| Relicanth | Hunt | 64,1 | 55,2 | 14% | Waterfall, Hydro Pump |
| Luvdisc | Hunt | 48,4 | 48,4 | 0% | Waterfall |
| Phione | Hunt | 66,6 | 61 | 8% | BubbleBeam, Aqua Ring, Acid Armor |
| Phione | Boss | 90,6 | 84,5 | 7% | Bubble |
| Manaphy | Hunt | 73,9 | 68,4 | 7% | BubbleBeam |
| Mega Gyarados | Hunt | 79,9 | 75,8 | 5% | Ice Fang |

Aprendem e não usam (31): Azumarill, Cloyster, Dewgong, Gorebyss, Huntail, Kyogre, Lanturn, Lapras, Latias, Latios, Ludicolo, Lugia, Mantine, Mega Blastoise, Mega Sharpedo, Mega Slowbro, Mega Swampert, Mew, Milotic, Omastar, Quagsire, Rayquaza, Sharpedo, Slowbro, Slowking, Starmie, Swampert, Tentacruel, Vaporeon, Wailord, Whiscash.

### Fly

| Pokémon | Lista | Com | Sem | Vale | Substituto |
|---|---|---:|---:|---:|---|
| Pidgeot | Hunt | 69 | 65,5 | 5% | Gust |
| Fearow | Hunt | 70,5 | 62,9 | 11% | Drill Peck |
| Farfetch'd | Hunt | 59 | 54,7 | 7% | Slash |
| Dodrio | Hunt | 71,2 | 64,9 | 9% | Tri Attack |
| Noctowl | Hunt | 55,7 | 50,9 | 9% | Peck |
| Crobat | Hunt | 74,5 | 70,9 | 5% | Air Cutter |
| Delibird | Hunt | 13,3 | 0,5 | 96% | — |
| Delibird | PvP | 6,8 | 6 | 0,8 pts | — |
| Delibird | Boss | 29,1 | 18,9 | 35% | — |
| Skarmory | Hunt | 62,2 | 57,1 | 8% | Peck, Night Slash, Pursuit |
| Lugia | Hunt | 65,6 | 60,9 | 7% | Aeroblast |
| Ho-Oh | Hunt | 80,5 | 72 | 11% | AncientPower |
| Swellow | Hunt | 71,8 | 68,6 | 4% | Aerial Ace, Air Slash |
| Flygon | PvP | 56,7 | 54,5 | 2,2 pts | Faint Attack |
| Altaria | Hunt | 60,8 | 53,6 | 12% | DragonBreath |
| Salamence | Hunt | 70,6 | 62,1 | 12% | Twister, Crunch |
| Salamence | Boss | 173,2 | 169,1 | 2% | Zen Headbutt |
| Rayquaza | Hunt | 79,9 | 78,3 | 2% | Surf, ExtremeSpeed |
| Staraptor | Hunt | 76,8 | 73,5 | 4% | Close Combat |
| Drifblim | Hunt | 60,6 | 55,2 | 9% | Astonish, Shadow Ball |
| Honchkrow | Hunt | 75,4 | 71,7 | 5% | Assurance |
| Chatot | Hunt | 58,5 | 54 | 8% | Peck |
| Mega Charizard Y | PvP | 82,5 | 80,5 | 2 pts | Wing Attack, Fire Fang |
| Mega Salamence | Hunt | 73,4 | 66,2 | 10% | Twister, Protect |
| Mega Salamence | PvP | 86,6 | 85,2 | 1,4 pts | Bite |
| Mega Salamence | Boss | 191,8 | 189,5 | 1% | Protect |

Aprendem e não usam (17): Aerodactyl, Articuno, Charizard, Dragonite, Latias, Latios, Mega Aerodactyl, Mega Altaria, Mega Charizard X, Mega Pidgeot, Mew, Moltres, Pelipper, Togekiss, Tropius, Xatu, Zapdos.

### Shadow Force

| Pokémon | Lista | Com | Sem | Vale | Substituto |
|---|---|---:|---:|---:|---|
| Giratina | Hunt | 82,3 | 75,7 | 8% | DragonBreath |
| Giratina | PvP | 89,7 | 87,7 | 2 pts | Slash, Ominous Wind |

### Shadow Sneak

| Pokémon | Lista | Com | Sem | Vale | Substituto |
|---|---|---:|---:|---:|---|
| Ariados | Hunt | 65,3 | 56 | 14% | Leech Life, Psychic |
| Ariados | PvP | 56,8 | 45 | 11,8 pts | Agility |
| Ariados | Boss | 128,7 | 91,9 | 29% | String Shot |
| Shedinja | Hunt | 31,7 | 24,7 | 22% | Fury Swipes |
| Shedinja | PvP | 15,7 | 8,3 | 7,4 pts | Confuse Ray, False Swipe |
| Shedinja | Boss | 110,5 | 56,4 | 49% | Scratch, False Swipe |
| Sableye | Hunt | 64,5 | 53,5 | 17% | Punishment |
| Sableye | PvP | 62,5 | 40,2 | 22,3 pts | Detect, Shadow Ball, Scratch, Zen Headbutt |
| Sableye | Boss | 125 | 80,3 | 36% | Zen Headbutt |
| Kecleon | Hunt | 66,5 | 66,7 | -0% | Slash, Strength |
| Kecleon | PvP | 65 | 61,4 | 3,6 pts | Sucker Punch |
| Kecleon | Boss | 134,5 | 106,5 | 21% | Shadow Claw |
| Banette | Hunt | 75 | 61,1 | 19% | Curse |
| Banette | PvP | 74,6 | 54,2 | 20,4 pts | Shadow Ball, Faint Attack |
| Banette | Boss | 169,6 | 97,4 | 43% | Sucker Punch |
| Spiritomb | Hunt | 70,5 | 59,4 | 16% | Ominous Wind |
| Spiritomb | PvP | 79,6 | 57,5 | 22,1 pts | Nasty Plot, Dark Pulse, Dream Eater, Ominous Wind |
| Spiritomb | Boss | 167,6 | 110,2 | 34% | Nasty Plot, Dark Pulse, Ominous Wind |
| Dusknoir | Hunt | 68,9 | 53,1 | 23% | Payback, Fire Punch, ThunderPunch |
| Dusknoir | PvP | 81,1 | 57,9 | 23,2 pts | Payback, Ice Punch, Leer |
| Dusknoir | Boss | 166,3 | 83,3 | 50% | Fire Punch |
| Giratina | Hunt | 82,3 | 78,1 | 5% | Dragon Claw, Shadow Claw |
| Giratina | PvP | 89,7 | 83,4 | 6,3 pts | Shadow Claw, Aura Sphere, Ominous Wind |
| Giratina | Boss | 181,8 | 138,9 | 24% | Shadow Force, Ominous Wind |
| Mega Sableye | Hunt | 69,4 | 46 | 34% | Faint Attack |
| Mega Sableye | PvP | 75,9 | 48,8 | 27,1 pts | Shadow Ball, Power Gem |
| Mega Sableye | Boss | 121,8 | 70,2 | 42% | Faint Attack |
| Mega Banette | Hunt | 78,5 | 66,8 | 15% | Astonish |
| Mega Banette | PvP | 85,7 | 73,1 | 12,6 pts | Shadow Ball |
| Mega Banette | Boss | 235 | 131,1 | 44% | Shadow Ball |

### U-turn

| Pokémon | Lista | Com | Sem | Vale | Substituto |
|---|---|---:|---:|---:|---|
| Jumpluff | Hunt | 48 | 42,1 | 12% | Confusion |
| Jumpluff | PvP | 43,2 | 41,9 | 1,3 pts | Leech Seed |
| Yanmega | PvP | 60 | 59 | 1 pts | Wing Attack |

Aprendem e não usam (2): Gliscor, Lumineon.
