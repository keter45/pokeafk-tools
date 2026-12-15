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
| Outrage | 90×3 | 2,7 s | 2,4 s | 82 | S | S |
| Petal Dance | 70×3 | 2 s | 2,4 s | 70,2 | A | S |
| Thrash | 90×3 | 2,3 s | 2,4 s | 90,3 | S | S |

### Outrage

| Pokémon | Lista | Com | Sem | Vale | Substituto |
|---|---|---:|---:|---:|---|
| Dragonite | PvP | 91,6 | 80,4 | 11,2 pts | Thunder Wave, Fly |
| Dragonite | Boss | 177,2 | 121,7 | 31% | Strength, Agility |
| Rayquaza | PvP | 100 | 80,8 | 19,2 pts | Dragon Dance, Twister |
| Rayquaza | Boss | 293,9 | 240,7 | 18% | Crunch, Strength |

### Petal Dance

| Pokémon | Lista | Com | Sem | Vale | Substituto |
|---|---|---:|---:|---:|---|
| Vileplume | Hunt | 78,7 | 66,1 | 16% | Razor Leaf |
| Vileplume | PvP | 80,1 | 77,5 | 2,6 pts | Moonblast, Energy Ball |
| Vileplume | Boss | 129,5 | 93,1 | 28% | Razor Leaf |
| Bellossom | Hunt | 78,8 | 63,6 | 19% | Razor Leaf |
| Bellossom | PvP | 79 | 69,1 | 9,9 pts | Moonblast, Energy Ball |
| Bellossom | Boss | 122,4 | 103,9 | 15% | Moonblast |
| Sunflora | Hunt | 78,9 | 69,3 | 12% | Seed Bomb |
| Sunflora | PvP | 63,9 | 39 | 24,9 pts | Energy Ball, Giga Drain, Mega Drain |
| Sunflora | Boss | 165,4 | 136,9 | 17% | Giga Drain |
| Roselia | Hunt | 78,4 | 68 | 13% | Energy Ball |
| Roselia | PvP | 61,6 | 50,9 | 10,7 pts | Energy Ball, Growth |
| Roselia | Boss | 160,9 | 131,3 | 18% | Magical Leaf |

### Thrash

| Pokémon | Lista | Com | Sem | Vale | Substituto |
|---|---|---:|---:|---:|---|
| Nidoking | Hunt | 69 | 58 | 16% | Surf, Strength |
| Nidoking | PvP | 55,3 | 39,9 | 15,4 pts | Horn Attack, Strength |
| Nidoking | Boss | 100,8 | 78,7 | 22% | Double Kick, Strength, Surf |
| Primeape | Boss | 119,4 | 111,8 | 6% | Strength |
| Marowak | Hunt | 62,7 | 55,8 | 11% | Headbutt |
| Marowak | Boss | 93,7 | 91,4 | 2% | Headbutt |
| Tauros | Hunt | 75,8 | 64,1 | 15% | Strength, Rest, Tail Whip |
| Tauros | PvP | 76 | 55,7 | 20,3 pts | Horn Attack, Tail Whip, Strength |
| Tauros | Boss | 168,9 | 146,1 | 13% | Strength |
| Gyarados | Boss | 168,9 | 163,6 | 3% | Waterfall, Strength |
| Ursaring | Hunt | 80 | 62,6 | 22% | Strength |
| Ursaring | PvP | 90,7 | 73 | 17,7 pts | Strength, Metal Claw, Rest |
| Ursaring | Boss | 199,7 | 126,6 | 37% | Slash, Strength, Play Rough |
| Tyranitar | PvP | 88,7 | 80,6 | 8,1 pts | Earthquake, Leer |
| Tyranitar | Boss | 142,9 | 135,5 | 5% | Bite |
| Spinda | Hunt | 68,5 | 47,6 | 31% | Psybeam, Strength |
| Spinda | PvP | 42,4 | 27,2 | 15,2 pts | Double-Edge, Strength |
| Spinda | Boss | 108,3 | 88,6 | 18% | Strength, Swift |
| Mega Gyarados | PvP | 93,5 | 84 | 9,5 pts | Leer, Rain Dance |
| Mega Tyranitar | PvP | 93,1 | 84,5 | 8,6 pts | Bite, Screech |
| Mega Tyranitar | Boss | 173,7 | 167,1 | 4% | Bite |

## Recarga: 1,5 s sem agir

Depois de acertar, fica 1,5 s sem agir (no PvP, parado e sem desviar). Se errar ou for desviado, não trava.

| Golpe | Poder | Recarga | Preparo | Poder/s | Caça | PvP |
|---|---:|---:|---:|---:|:-:|:-:|
| Hyper Beam | 150 | 10 s | 0,6 s | 14,3 | S | C |

### Hyper Beam

| Pokémon | Lista | Com | Sem | Vale | Substituto |
|---|---|---:|---:|---:|---|
| Dragonite | PvP | 91,6 | 91,6 | 0 pts | Slam |
| Regice | Boss | 61,7 | 60,3 | 2% | Zap Cannon |
| Rayquaza | PvP | 100 | 100 | 0 pts | Crunch |

Aprendem e não usam (15): Aerodactyl, Claydol, Exploud, Flygon, Gyarados, Mega Aerodactyl, Mega Gyarados, Mega Metagross, Mega Tyranitar, Metagross, Octillery, Regirock, Registeel, Snorlax, Tyranitar.

## Recuo: perde vida ao acertar

Perde 1/4 (Take Down, Submission) ou 1/3 (Double-Edge) do dano causado. Não muda o dano: na caça custa poções; no duelo, vida.

| Golpe | Poder | Recarga | Preparo | Poder/s | Caça | PvP |
|---|---:|---:|---:|---:|:-:|:-:|
| Double-Edge | 120 | 3 s | 0,5 s | 40 | A | A |
| Submission | 80 | 2 s | — | 32 | B | A |
| Take Down | 90 | 2,3 s | 0,3 s | 36,2 | B | S |

### Double-Edge

| Pokémon | Lista | Com | Sem | Vale | Substituto |
|---|---|---:|---:|---:|---|
| Wigglytuff | Boss | 100,1 | 85,7 | 14% | Strength, Play Rough |
| Golem | Hunt | 88,3 | 88,7 | -0% | Rollout |
| Golem | Boss | 108 | 96,6 | 11% | Strength |
| Marowak | PvP | 49,3 | 48,8 | 0,5 pts | Bone Club |
| Marowak | Boss | 93,7 | 93,1 | 1% | Headbutt |
| Ledian | PvP | 18,6 | 17 | 1,6 pts | Comet Punch |
| Ledian | Boss | 42,9 | 31,1 | 28% | Agility |
| Togetic | Boss | 46,1 | 42 | 9% | Sweet Kiss |
| Sudowoodo | PvP | 30,3 | 29,2 | 1,1 pts | Strength, Low Kick |
| Sudowoodo | Boss | 82,6 | 67 | 19% | Strength |
| Forretress | PvP | 31,1 | 32,5 | -1,4 pts | Strength, Rock Smash |
| Forretress | Boss | 80,4 | 64,6 | 20% | Strength |
| Steelix | Boss | 79,9 | 66,3 | 17% | Crunch |
| Donphan | Hunt | 90,2 | 90,2 | 0% | Rollout |
| Donphan | Boss | 116,5 | 100,5 | 14% | Horn Attack, Strength |
| Blissey | Boss | 34,4 | 26,7 | 22% | DoubleSlap |
| Delcatty | PvP | 30,7 | 30,2 | 0,5 pts | Strength |
| Delcatty | Boss | 94,4 | 66,8 | 29% | DoubleSlap |
| Aggron | Boss | 121,2 | 118,1 | 3% | Mud-Slap, Tackle |
| Volbeat | Boss | 100,8 | 90,7 | 10% | Tail Glow, Swift |
| Camerupt | Hunt | 87,7 | 87,5 | 0% | Ember |
| Camerupt | Boss | 110,2 | 100 | 9% | Strength |
| Spinda | Boss | 108,3 | 103,5 | 4% | Uproar |
| Chimecho | PvP | 29,4 | 28,1 | 1,3 pts | Take Down, Uproar |
| Chimecho | Boss | 77,8 | 72,4 | 7% | Take Down |
| Relicanth | PvP | 54,5 | 52,2 | 2,3 pts | AncientPower, Mud-Slap, Rest |
| Relicanth | Boss | 94,7 | 84,1 | 11% | Take Down, Rest |
| Salamence | Boss | 173,2 | 150,9 | 13% | DragonBreath |
| Kyogre | PvP | 88,9 | 88,9 | 0 pts | Water Pulse |
| Jirachi | Hunt | 79,3 | 78,8 | 1% | Mud-Slap |
| Jirachi | Boss | 108,5 | 73,6 | 32% | Mud-Slap |
| Mega Steelix | Boss | 110,6 | 91,7 | 17% | Crunch |
| Mega Aggron | Hunt | 56,8 | 61,6 | -8% | Tackle, Mud-Slap |
| Mega Aggron | Boss | 149,4 | 145,5 | 3% | Mud-Slap, Tackle |
| Mega Camerupt | Hunt | 89,3 | 89,3 | 0% | Take Down |
| Mega Camerupt | Boss | 115,7 | 102,9 | 11% | Rock Slide |
| Mega Salamence | Boss | 191,8 | 171,8 | 10% | DragonBreath |

Aprendem e não usam (1): Azumarill.

### Submission

| Pokémon | Lista | Com | Sem | Vale | Substituto |
|---|---|---:|---:|---:|---|
| Poliwrath | Boss | 109,8 | 103,9 | 5% | Body Slam |
| Machamp | Boss | 123,9 | 118,2 | 5% | Karate Chop |
| Pinsir | Boss | 180,7 | 175,2 | 3% | ViceGrip |
| Mega Pinsir | PvP | 68,2 | 66,1 | 2,1 pts | ViceGrip, Harden |
| Mega Pinsir | Boss | 237,7 | 228,1 | 4% | ViceGrip |

### Take Down

| Pokémon | Lista | Com | Sem | Vale | Substituto |
|---|---|---:|---:|---:|---|
| Rapidash | Boss | 102,7 | 90,8 | 12% | Ember |
| Rhydon | PvP | 59 | 58,9 | 0,1 pts | Stomp |
| Rhydon | Boss | 119,3 | 118,4 | 1% | Strength |
| Tauros | Hunt | 75,8 | 75,7 | 0% | Tackle |
| Tauros | PvP | 76 | 76 | 0 pts | Horn Attack |
| Tauros | Boss | 168,9 | 168,5 | 0% | Strength |
| Flareon | Boss | 154,5 | 136,2 | 12% | Ember |
| Aerodactyl | Boss | 124,7 | 112,3 | 10% | Strength |
| Noctowl | Boss | 77,6 | 67,6 | 13% | Fly |
| Lanturn | Hunt | 87 | 87 | 0% | Water Gun |
| Forretress | PvP | 31,1 | 31,2 | -0,1 pts | Strength |
| Forretress | Boss | 80,4 | 65 | 19% | Swift |
| Dunsparce | PvP | 43,1 | 40,8 | 2,3 pts | Glare, Mud-Slap |
| Dunsparce | Boss | 68,8 | 43 | 38% | Rage |
| Granbull | Boss | 99,2 | 98,1 | 1% | Strength |
| Qwilfish | PvP | 48,4 | 44,7 | 3,7 pts | Poison Sting |
| Qwilfish | Boss | 104,7 | 85,9 | 18% | Pin Missile |
| Heracross | Boss | 143,4 | 142 | 1% | Strength |
| Piloswine | PvP | 28,8 | 26,3 | 2,5 pts | Strength, Mud-Slap |
| Piloswine | Boss | 74,8 | 66,7 | 11% | Amnesia |
| Donphan | Hunt | 90,2 | 90,2 | 0% | Rollout |
| Donphan | Boss | 116,5 | 115,2 | 1% | Strength |
| Stantler | PvP | 42,4 | 42,4 | 0 pts | Stomp, Astonish, Calm Mind |
| Stantler | Boss | 113,8 | 92,7 | 19% | Tackle |
| Mightyena | Boss | 127,9 | 124,6 | 3% | Play Rough |
| Camerupt | Boss | 110,2 | 109 | 1% | Amnesia |
| Altaria | Boss | 103,4 | 94,4 | 9% | Moonblast |
| Luvdisc | PvP | 23,2 | 22 | 1,2 pts | Water Gun |
| Luvdisc | Boss | 56,6 | 55,4 | 2% | Swift |
| Metagross | Boss | 218,3 | 217,4 | 0% | Cut |
| Mega Aerodactyl | Boss | 153,8 | 149,2 | 3% | Strength, AncientPower |
| Mega Heracross | Boss | 196,4 | 183,8 | 6% | Horn Attack |
| Mega Aggron | Hunt | 56,8 | 61,6 | -8% | Tackle, Mud-Slap |
| Mega Altaria | Boss | 148,5 | 127,3 | 14% | Sky Attack |

Aprendem e não usam (16): Aggron, Arcanine, Chimecho, Dewgong, Espeon, Jolteon, Mantine, Mega Camerupt, Mega Metagross, Mega Sharpedo, Mega Swampert, Relicanth, Sharpedo, Swampert, Umbreon, Vaporeon.

## Erro custa vida

Se errar (precisão ou desvio no PvP), perde 12,5% da vida máxima.

| Golpe | Poder | Recarga | Preparo | Poder/s | Caça | PvP |
|---|---:|---:|---:|---:|:-:|:-:|
| Hi Jump Kick | 85 | 2,1 s | 0,3 s | 38,5 | A | S |
| Jump Kick | 70 | 1,8 s | 0,3 s | 37,9 | B | S |

### Hi Jump Kick

| Pokémon | Lista | Com | Sem | Vale | Substituto |
|---|---|---:|---:|---:|---|
| Hitmonlee | Boss | 209,7 | 186,3 | 11% | Double Kick |
| Medicham | Hunt | 48,5 | 44,2 | 9% | Ice Punch |
| Medicham | PvP | 40,6 | 36,8 | 3,8 pts | Mud-Slap, Confusion |
| Medicham | Boss | 96,7 | 66,7 | 31% | Strength |
| Mega Medicham | Hunt | 62,8 | 61,9 | 1% | Ice Punch |
| Mega Medicham | PvP | 60,9 | 49,4 | 11,5 pts | Ice Punch, ThunderPunch, Fire Punch |
| Mega Medicham | Boss | 147,8 | 99,2 | 33% | ThunderPunch |

### Jump Kick

| Pokémon | Lista | Com | Sem | Vale | Substituto |
|---|---|---:|---:|---:|---|
| Hitmonlee | PvP | 63 | 61,7 | 1,3 pts | Brick Break, Strength |
| Hitmonlee | Boss | 209,7 | 205 | 2% | Double Kick |

## Queda de atributo depois

Overheat, Leaf Storm e Psycho Boost baixam o Atq. Esp. do próprio Pokémon em 2 estágios por 10 s (os outros golpes especiais ficam mais fracos nesse tempo); Superpower baixa Atq e Def em 1.

| Golpe | Poder | Recarga | Preparo | Poder/s | Caça | PvP |
|---|---:|---:|---:|---:|:-:|:-:|
| Leaf Storm | 130 | 12 s | 0,5 s | 8 | A | D |
| Overheat | 140 | 12 s | 0,5 s | 8,6 | S | D |
| Psycho Boost | 140 | 12 s | 0,8 s | 8,6 | S | D |
| Superpower | 120 | 8 s | — | 12,9 | B | C |

### Leaf Storm

| Pokémon | Lista | Com | Sem | Vale | Substituto |
|---|---|---:|---:|---:|---|
| Venusaur | Hunt | 79,4 | 77,1 | 3% | Sludge Bomb |
| Victreebel | Hunt | 74,4 | 69,3 | 7% | Growth |
| Victreebel | PvP | 63,6 | 60,3 | 3,3 pts | Energy Ball, Stun Spore |
| Exeggutor | Hunt | 75,6 | 70,6 | 7% | Egg Bomb, Stomp, Reflect |
| Meganium | Hunt | 75,7 | 70,2 | 7% | Synthesis |
| Sunflora | Hunt | 78,9 | 78,9 | 0% | Energy Ball, Seed Bomb |
| Sunflora | PvP | 63,9 | 63,9 | 0 pts | Energy Ball |
| Celebi | Hunt | 60,1 | 53,9 | 10% | Swift, Mud-Slap |
| Sceptile | Hunt | 79,4 | 76,7 | 3% | Mega Drain |
| Tropius | Hunt | 67,3 | 63,4 | 6% | SolarBeam |
| Mega Venusaur | Hunt | 81,7 | 80,6 | 1% | Sludge Bomb |
| Mega Sceptile | Hunt | 82,6 | 79,1 | 4% | Mega Drain |

### Psycho Boost

| Pokémon | Lista | Com | Sem | Vale | Substituto |
|---|---|---:|---:|---:|---|
| Deoxys | PvP | 65,7 | 49,1 | 16,6 pts | Swift |

### Superpower

| Pokémon | Lista | Com | Sem | Vale | Substituto |
|---|---|---:|---:|---:|---|
| Regice | Hunt | 50,1 | 50,2 | -0% | Strength |

Aprendem e não usam (2): Regirock, Registeel.

## Preparo longo (1 s ou mais)

Demora para sair. Na caça só ocupa tempo; no PvP o Pokémon fica parado (o oponente acerta mais) e o alvo tem tempo de sair da marca. Focus Punch falha se levar um golpe na concentração (só na lista com TMs).

| Golpe | Poder | Recarga | Preparo | Poder/s | Caça | PvP |
|---|---:|---:|---:|---:|:-:|:-:|
| Focus Punch | 150 | 6 s | 1 s | 4,2 | D | D |
| Perish Song | 120 | 30 s | 1,5 s | — | — | — |
| Razor Wind | 80 | 6 s | 1,2 s | 14,1 | S | D |
| Skull Bash | 100 | 2,7 s | 1 s | 37 | A | C |
| Sky Attack | 140 | 8 s | 1,5 s | 17,6 | A | D |
| SolarBeam | 120 | 6 s | 1,5 s | 20 | A | D |

### Focus Punch

| Pokémon | Lista | Com | Sem | Vale | Substituto |
|---|---|---:|---:|---:|---|
| Slaking | PvP | 83,4 | 80,6 | 2,8 pts | Slash, Play Rough |
| Slaking | Boss | 152,9 | 134,5 | 12% | Fury Swipes |

### Razor Wind

| Pokémon | Lista | Com | Sem | Vale | Substituto |
|---|---|---:|---:|---:|---|
| Shiftry | Hunt | 60 | 63,8 | -6% | Strength |
| Mega Absol | Hunt | 78,3 | 78,6 | -0% | Scratch |

Aprendem e não usam (1): Absol.

### Skull Bash

| Pokémon | Lista | Com | Sem | Vale | Substituto |
|---|---|---:|---:|---:|---|
| Blastoise | Boss | 114,9 | 109,9 | 4% | Water Gun |
| Sharpedo | Boss | 161,5 | 157,4 | 3% | Bite, Take Down, Agility |
| Mega Sharpedo | Boss | 190,7 | 187,2 | 2% | Bite |

Aprendem e não usam (1): Mega Blastoise.

### Sky Attack

| Pokémon | Lista | Com | Sem | Vale | Substituto |
|---|---|---:|---:|---:|---|
| Moltres | Boss | 145,1 | 140,2 | 3% | Ember |
| Altaria | Boss | 103,4 | 91,5 | 12% | Moonblast |

Aprendem e não usam (1): Mega Altaria.

### SolarBeam

| Pokémon | Lista | Com | Sem | Vale | Substituto |
|---|---|---:|---:|---:|---|
| Exeggutor | Hunt | 75,6 | 74,8 | 1% | Stomp |
| Exeggutor | Boss | 137 | 115,9 | 15% | Reflect |
| Meganium | Boss | 101,6 | 92,3 | 9% | Strength |
| Bellossom | Hunt | 78,8 | 78,8 | 0% | Moonblast |
| Bellossom | Boss | 122,4 | 118,7 | 3% | Moonblast |
| Sunflora | PvP | 63,9 | 63,9 | 0 pts | Energy Ball |
| Sunflora | Boss | 165,4 | 162,8 | 2% | Giga Drain |
| Solrock | Hunt | 66,2 | 65,2 | 2% | Fire Spin |
| Solrock | Boss | 70,5 | 65,9 | 7% | Swift |
| Tropius | Boss | 105 | 97,6 | 7% | Magical Leaf |
| Groudon | Hunt | 92,1 | 92,2 | -0% | Slash |
| Groudon | PvP | 86,3 | 86,3 | 0 pts | Fire Blast |

Aprendem e não usam (2): Mega Venusaur, Venusaur.

## Salto: preparo de 1 s, mas intocável

Demora 1 s, mas "no meio do salto, quase nenhum golpe acerta o seu Pokémon". No duelo, o oponente erra tudo nesse segundo. Vantagem, não contrapartida.

| Golpe | Poder | Recarga | Preparo | Poder/s | Caça | PvP |
|---|---:|---:|---:|---:|:-:|:-:|
| Bounce | 85 | 8 s | 1 s | 9,8 | B | D |
| Dig | 60 | 4 s | 1 s | 15 | C | D |
| Dive | 60 | 8 s | 1 s | 7,5 | C | D |
| Fly | 70 | 8 s | 1 s | 8,5 | C | D |

### Bounce

| Pokémon | Lista | Com | Sem | Vale | Substituto |
|---|---|---:|---:|---:|---|
| Rapidash | Hunt | 82,6 | 78,8 | 5% | Fury Attack |
| Grumpig | Hunt | 76,6 | 76,5 | 0% | Rest |
| Grumpig | PvP | 47,8 | 47,4 | 0,4 pts | Rest, Mud-Slap |
| Grumpig | Boss | 83,4 | 82,2 | 1% | Rest |

### Dig

| Pokémon | Lista | Com | Sem | Vale | Substituto |
|---|---|---:|---:|---:|---|
| Dugtrio | Hunt | 87,1 | 87,1 | 0% | Sand Tomb |
| Dugtrio | Boss | 88 | 80,6 | 8% | Cut |
| Ninjask | Hunt | 59 | 56,6 | 4% | Fury Swipes |
| Ninjask | Boss | 164,3 | 156,2 | 5% | Cut |
| Shedinja | Hunt | 32,3 | 29,1 | 10% | Fury Swipes |
| Flygon | Hunt | 70,1 | 65,3 | 7% | Bite, Crunch |
| Flygon | Boss | 99,9 | 96,2 | 4% | Faint Attack |

### Dive

| Pokémon | Lista | Com | Sem | Vale | Substituto |
|---|---|---:|---:|---:|---|
| Blastoise | Hunt | 75,2 | 69,6 | 7% | Hydro Pump |
| Blastoise | PvP | 73,6 | 67,7 | 5,9 pts | Waterfall, Water Gun |
| Golduck | Hunt | 75,3 | 70,3 | 7% | Confusion |
| Golduck | PvP | 60,5 | 52,6 | 7,9 pts | Strength |
| Poliwrath | Hunt | 73 | 70,2 | 4% | Waterfall |
| Cloyster | Hunt | 73,6 | 64,4 | 12% | Withdraw |
| Kingler | Hunt | 77,6 | 73,1 | 6% | ViceGrip |
| Kingler | PvP | 59,3 | 57 | 2,3 pts | Strength, Protect |
| Kingler | Boss | 115,6 | 113,6 | 2% | Surf |
| Seaking | Hunt | 68,9 | 61,5 | 11% | Horn Attack |
| Seaking | PvP | 48,7 | 45,5 | 3,2 pts | Surf, Tail Whip |
| Starmie | PvP | 62,5 | 62,3 | 0,2 pts | Swift, Waterfall |
| Gyarados | Hunt | 75,8 | 73,3 | 3% | Thrash, Bite, Hyper Beam |
| Kabutops | Hunt | 76,6 | 69,6 | 9% | Waterfall |
| Kabutops | PvP | 54 | 50,1 | 3,9 pts | AncientPower |
| Kabutops | Boss | 115,6 | 110,9 | 4% | AncientPower |
| Mew | PvP | 66,1 | 61,8 | 4,3 pts | Mega Punch, Karate Chop |
| Feraligatr | Hunt | 74,7 | 68,4 | 8% | Hydro Pump |
| Feraligatr | PvP | 76,1 | 75,5 | 0,6 pts | Cut |
| Politoed | Hunt | 72,7 | 72,5 | 0% | Waterfall |
| Qwilfish | Hunt | 70,3 | 60,4 | 14% | Hydro Pump |
| Qwilfish | PvP | 48,4 | 44,3 | 4,1 pts | Hydro Pump, Minimize |
| Octillery | Hunt | 73,5 | 68,2 | 7% | Water Gun |
| Octillery | PvP | 56,7 | 58,9 | -2,2 pts | Octazooka, Psybeam, Ice Beam |
| Suicune | PvP | 82,3 | 76,9 | 5,4 pts | BubbleBeam, Aurora Beam |
| Sharpedo | Hunt | 77,7 | 73,4 | 6% | Waterfall |
| Wailord | Hunt | 78,6 | 76,1 | 3% | Rest |
| Crawdaunt | Hunt | 75,6 | 68,1 | 10% | Crabhammer |
| Walrein | PvP | 69,9 | 69,9 | 0 pts | Mud-Slap, Rest |
| Relicanth | Hunt | 71,4 | 63,8 | 11% | Waterfall, Hydro Pump |
| Luvdisc | Hunt | 54,1 | 54,5 | -1% | Waterfall |
| Mega Gyarados | Hunt | 78,6 | 75,9 | 3% | Thrash, Hyper Beam |
| Mega Sharpedo | Hunt | 81,3 | 76,9 | 5% | Skull Bash |

Aprendem e não usam (27): Azumarill, Dewgong, Dragonite, Gorebyss, Huntail, Kingdra, Kyogre, Lanturn, Lapras, Latias, Latios, Ludicolo, Lugia, Mantine, Mega Blastoise, Mega Slowbro, Mega Swampert, Milotic, Omastar, Quagsire, Rayquaza, Slowbro, Slowking, Swampert, Tentacruel, Vaporeon, Whiscash.

### Fly

| Pokémon | Lista | Com | Sem | Vale | Substituto |
|---|---|---:|---:|---:|---|
| Charizard | Hunt | 80,2 | 74,5 | 7% | Slash |
| Charizard | PvP | 71,4 | 63,2 | 8,2 pts | Ember, Smokescreen |
| Pidgeot | Hunt | 72,3 | 68,1 | 6% | Agility |
| Fearow | Hunt | 73,5 | 68 | 7% | Pursuit, Peck |
| Farfetch'd | Hunt | 55,7 | 45,8 | 18% | Peck, Cut |
| Dodrio | Hunt | 76,9 | 68,8 | 11% | Fury Attack |
| Aerodactyl | Hunt | 77,9 | 70 | 10% | Bite |
| Aerodactyl | PvP | 54,5 | 52,4 | 2,1 pts | Strength, Supersonic |
| Dragonite | Hunt | 77,3 | 72,3 | 6% | Surf, Twister, Dive |
| Noctowl | Hunt | 47,9 | 41,5 | 13% | Confusion |
| Crobat | Hunt | 75,5 | 68,2 | 10% | Bite |
| Crobat | Boss | 103,2 | 99,2 | 4% | Astonish |
| Togetic | Hunt | 38,2 | 32 | 16% | Yawn |
| Xatu | Hunt | 79,7 | 76,7 | 4% | Confuse Ray |
| Xatu | Boss | 79,4 | 74,2 | 7% | Wish |
| Murkrow | Hunt | 67,5 | 62,4 | 8% | Astonish |
| Murkrow | Boss | 83,6 | 78,4 | 6% | Peck |
| Delibird | Hunt | 15,1 | 3,1 | 79% | — |
| Delibird | PvP | 6,8 | 6 | 0,8 pts | — |
| Delibird | Boss | 29,1 | 18,9 | 35% | — |
| Skarmory | Hunt | 68,6 | 58 | 15% | Air Cutter |
| Skarmory | Boss | 82,2 | 77,6 | 6% | Sand-Attack |
| Lugia | Hunt | 71,7 | 71,3 | 1% | Waterfall |
| Ho-Oh | Hunt | 86,4 | 78,8 | 9% | Sacred Fire |
| Swellow | Hunt | 77,5 | 71,3 | 8% | Peck |
| Flygon | Hunt | 70,1 | 69,1 | 1% | Bite, Crunch |
| Altaria | Hunt | 59,2 | 50,3 | 15% | Sky Attack |
| Salamence | Hunt | 77,3 | 71,4 | 8% | Bite |
| Salamence | Boss | 173,2 | 169,1 | 2% | DragonBreath |
| Rayquaza | Hunt | 79,9 | 77,6 | 3% | Dragon Claw, Crunch |
| Rayquaza | PvP | 100 | 100 | 0 pts | Crunch |
| Rayquaza | Boss | 293,9 | 290,3 | 1% | Crunch |
| Mega Charizard X | Hunt | 81,1 | 77,1 | 5% | Slash |
| Mega Charizard X | PvP | 77,7 | 74,4 | 3,3 pts | Slash, Growl |
| Mega Charizard Y | Hunt | 83,1 | 78,5 | 6% | Slash |
| Mega Aerodactyl | Hunt | 82,5 | 76,1 | 8% | Strength |
| Mega Aerodactyl | PvP | 71,6 | 69,8 | 1,8 pts | Agility, AncientPower |
| Mega Altaria | Hunt | 68,8 | 67,1 | 2% | Disarming Voice |
| Mega Salamence | Hunt | 79,7 | 74,6 | 6% | Bite |
| Mega Salamence | Boss | 191,8 | 189,5 | 1% | Protect |

Aprendem e não usam (9): Articuno, Latias, Latios, Mega Pidgeot, Mew, Moltres, Pelipper, Tropius, Zapdos.
