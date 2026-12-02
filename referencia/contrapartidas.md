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
| Petal Dance | 70×3 | 2 s | 2,4 s | 70,2 | S | S |
| Thrash | 90×3 | 2,3 s | 2,4 s | 90,3 | S | S |

### Outrage

| Pokémon | Lista | Com | Sem | Vale | Substituto |
|---|---|---:|---:|---:|---|
| Dragonite | PvP | 100 | 75,3 | 24,7 pts | Wing Attack, Thunder Wave, Agility |
| Rayquaza | PvP | 100 | 85,8 | 14,2 pts | Dragon Dance, Crunch, Rest, Waterfall |

### Petal Dance

| Pokémon | Lista | Com | Sem | Vale | Substituto |
|---|---|---:|---:|---:|---|
| Vileplume | PvE | 459,5 | 141,8 | 69% | Acid, Absorb |
| Vileplume | PvP | 74,8 | 66,4 | 8,4 pts | Energy Ball |
| Bellossom | PvE | 497 | 446,2 | 10% | — |
| Bellossom | PvP | 75,9 | 65,6 | 10,3 pts | Sleep Powder, Magical Leaf |
| Sunflora | PvE | 686,3 | 643 | 6% | Energy Ball, Giga Drain |
| Sunflora | PvP | 64,2 | 52,8 | 11,4 pts | Giga Drain, Growth, Synthesis |
| Roselia | PvE | 623,6 | 502,2 | 19% | Energy Ball, Giga Drain |
| Roselia | PvP | 64,3 | 46 | 18,3 pts | Energy Ball, Magical Leaf, Growth |

### Thrash

| Pokémon | Lista | Com | Sem | Vale | Substituto |
|---|---|---:|---:|---:|---|
| Nidoking | PvP | 49,1 | 48,7 | 0,4 pts | Leer, Strength, Surf |
| Primeape | PvP | 75,4 | 48,3 | 27,1 pts | Strength |
| Tauros | PvE | 162,4 | 133,4 | 18% | Pursuit |
| Tauros | PvP | 73,9 | 64,8 | 9,1 pts | Scary Face, Strength, Tail Whip |
| Ursaring | PvE | 196,6 | 101,2 | 49% | Lick |
| Ursaring | PvP | 91,3 | 76,5 | 14,8 pts | Rest |
| Tyranitar | PvP | 79,9 | 76,7 | 3,2 pts | Crunch, Scary Face, Rock Slide |
| Spinda | PvE | 108,2 | 68,2 | 37% | Faint Attack |
| Spinda | PvP | 41,3 | 27,1 | 14,2 pts | Double-Edge, Strength, Teeter Dance |
| Mega Gyarados | PvP | 93,9 | 87,8 | 6,1 pts | Dragon Dance, Dive |
| Mega Tyranitar | PvP | 86,1 | 84,9 | 1,2 pts | Crunch, Rock Slide |

Aprendem e não usam (2): Gyarados, Marowak.

## Recarga: 1,5 s sem agir

Depois de acertar, fica 1,5 s sem agir (no PvP, parado e sem desviar). Se errar ou for desviado, não trava.

| Golpe | Poder | Recarga | Preparo | Poder/s | Caça | PvP |
|---|---:|---:|---:|---:|:-:|:-:|
| Hyper Beam | 150 | 10 s | 0,6 s | 13,5 | B | C |

### Hyper Beam

| Pokémon | Lista | Com | Sem | Vale | Substituto |
|---|---|---:|---:|---:|---|
| Claydol | PvE | 147,2 | 133,3 | 9% | Mud-Slap |
| Rayquaza | PvP | 100 | 100 | 0 pts | AncientPower |

Aprendem e não usam (4): Exploud, Octillery, Regice, Registeel.

## Recuo: perde vida ao acertar

Perde 1/4 (Take Down, Submission) ou 1/3 (Double-Edge) do dano causado. Não muda o dano: na caça custa poções; no duelo, vida.

| Golpe | Poder | Recarga | Preparo | Poder/s | Caça | PvP |
|---|---:|---:|---:|---:|:-:|:-:|
| Double-Edge | 120 | 3 s | 0,5 s | 40 | S | S |
| Submission | 80 | 2 s | — | 32 | A | A |
| Take Down | 90 | 2,3 s | 0,3 s | 33,3 | A | S |

### Double-Edge

| Pokémon | Lista | Com | Sem | Vale | Substituto |
|---|---|---:|---:|---:|---|
| Wigglytuff | PvE | 128 | 125,4 | 2% | — |
| Marowak | PvE | 228,9 | 226,1 | 1% | Headbutt |
| Sudowoodo | PvE | 228,4 | 217,7 | 5% | Faint Attack |
| Sudowoodo | PvP | 32,4 | 30,8 | 1,6 pts | Strength, Rock Throw |
| Forretress | PvE | 69,6 | 48,4 | 30% | Tackle |
| Forretress | PvP | 41,1 | 37,9 | 3,2 pts | Rock Smash |
| Donphan | PvE | 295,8 | 289,8 | 2% | Horn Attack |
| Delcatty | PvP | 33,8 | 33,4 | 0,4 pts | Covet, Play Rough |
| Volbeat | PvE | 80 | 66,8 | 17% | — |
| Camerupt | PvE | 459,8 | 450,2 | 2% | Rock Slide |
| Relicanth | PvE | 183,2 | 169,7 | 7% | — |
| Relicanth | PvP | 54,3 | 49 | 5,3 pts | Rest, Harden |
| Jirachi | PvE | 225,8 | 197,1 | 13% | — |
| Jirachi | PvP | 83 | 79,4 | 3,6 pts | Swift, Cosmic Power |

Aprendem e não usam (9): Aggron, Azumarill, Golem, Mega Aggron, Mega Salamence, Mega Steelix, Salamence, Spinda, Steelix.

### Submission

| Pokémon | Lista | Com | Sem | Vale | Substituto |
|---|---|---:|---:|---:|---|
| Poliwrath | PvE | 449,7 | 535,3 | -19% | Dive |
| Poliwrath | PvP | 59 | 59 | 0 pts | Body Slam |
| Machamp | PvE | 497,9 | 471,2 | 5% | Karate Chop |
| Pinsir | PvE | 551,7 | 382,9 | 31% | Rock Smash |
| Mega Pinsir | PvE | 568,1 | 231,3 | 59% | ViceGrip, Strength |

### Take Down

| Pokémon | Lista | Com | Sem | Vale | Substituto |
|---|---|---:|---:|---:|---|
| Rapidash | PvE | 132,2 | 153,7 | -16% | Fury Attack |
| Tauros | PvE | 162,4 | 160,8 | 1% | Pursuit |
| Tauros | PvP | 73,9 | 73,9 | 0 pts | Tackle |
| Aerodactyl | PvE | 259 | 248,6 | 4% | Bite |
| Umbreon | PvE | 155 | 155 | 0% | Quick Attack |
| Forretress | PvE | 69,6 | 59,5 | 15% | Tackle |
| Dunsparce | PvE | 57,9 | 41,2 | 29% | — |
| Dunsparce | PvP | 41,7 | 39 | 2,7 pts | Glare |
| Granbull | PvE | 124,8 | 124,8 | 0% | Tackle |
| Qwilfish | PvP | 43,7 | 41,9 | 1,8 pts | Poison Sting, Minimize |
| Heracross | PvE | 311,8 | 307,2 | 1% | Horn Attack |
| Heracross | PvP | 61,1 | 59,6 | 1,5 pts | Megahorn |
| Piloswine | PvE | 65,4 | 59,1 | 10% | — |
| Stantler | PvE | 129,2 | 107,1 | 17% | — |
| Stantler | PvP | 47,7 | 38,9 | 8,8 pts | Tackle, Calm Mind |
| Swampert | PvE | 419,3 | 427,2 | -2% | — |
| Relicanth | PvP | 54,3 | 53,4 | 0,9 pts | Dive |
| Mega Aerodactyl | PvE | 335 | 318,7 | 5% | — |
| Mega Heracross | PvE | 436,6 | 430,4 | 1% | Horn Attack |
| Mega Swampert | PvE | 558,8 | 559,3 | -0% | — |
| Mega Sharpedo | PvE | 307,8 | 306,4 | 0% | Skull Bash |

Aprendem e não usam (14): Aggron, Altaria, Arcanine, Camerupt, Dewgong, Donphan, Flareon, Mega Aggron, Mega Altaria, Mega Metagross, Metagross, Mightyena, Rhydon, Sharpedo.

## Erro custa vida

Se errar (precisão ou desvio no PvP), perde 12,5% da vida máxima.

| Golpe | Poder | Recarga | Preparo | Poder/s | Caça | PvP |
|---|---:|---:|---:|---:|:-:|:-:|
| Hi Jump Kick | 85 | 2,1 s | 0,3 s | 36,4 | A | S |
| Jump Kick | 70 | 1,8 s | 0,3 s | 36,9 | A | S |

### Hi Jump Kick

| Pokémon | Lista | Com | Sem | Vale | Substituto |
|---|---|---:|---:|---:|---|
| Hitmonlee | PvE | 761,2 | 696,1 | 9% | Double Kick |
| Medicham | PvE | 278,2 | 113,4 | 59% | Ice Punch, Strength |
| Mega Medicham | PvE | 436,1 | 171,5 | 61% | Fire Punch, Ice Punch, Strength |
| Mega Medicham | PvP | 73,7 | 64,3 | 9,4 pts | Detect, Fire Punch, ThunderPunch |

### Jump Kick

| Pokémon | Lista | Com | Sem | Vale | Substituto |
|---|---|---:|---:|---:|---|
| Hitmonlee | PvE | 761,2 | 755,1 | 1% | Rolling Kick |

## Queda de atributo depois

Overheat, Leaf Storm e Psycho Boost baixam o Atq. Esp. do próprio Pokémon em 2 estágios por 10 s (os outros golpes especiais ficam mais fracos nesse tempo); Superpower baixa Atq e Def em 1.

| Golpe | Poder | Recarga | Preparo | Poder/s | Caça | PvP |
|---|---:|---:|---:|---:|:-:|:-:|
| Leaf Storm | 130 | 12 s | 0,5 s | 9,8 | C | C |
| Overheat | 140 | 12 s | 0,5 s | 10,5 | B | C |
| Psycho Boost | 140 | 12 s | 0,8 s | 10,5 | B | C |
| Superpower | 120 | 8 s | — | 15 | C | C |

### Leaf Storm

| Pokémon | Lista | Com | Sem | Vale | Substituto |
|---|---|---:|---:|---:|---|
| Exeggutor | PvE | 528,2 | 478,2 | 9% | — |
| Celebi | PvE | 282,1 | 223,4 | 21% | AncientPower |

Aprendem e não usam (8): Mega Sceptile, Mega Venusaur, Meganium, Sceptile, Sunflora, Tropius, Venusaur, Victreebel.

### Psycho Boost

| Pokémon | Lista | Com | Sem | Vale | Substituto |
|---|---|---:|---:|---:|---|
| Deoxys | PvE | 308,5 | 299,2 | 3% | Swift, ExtremeSpeed |

### Superpower

| Pokémon | Lista | Com | Sem | Vale | Substituto |
|---|---|---:|---:|---:|---|
| Regirock | PvE | 168,2 | 177,5 | -6% | — |
| Registeel | PvE | 145,3 | 135,7 | 7% | Zap Cannon |

## Preparo longo (1 s ou mais)

Demora para sair. Na caça só ocupa tempo; no PvP o Pokémon fica parado (o oponente acerta mais) e o alvo tem tempo de sair da marca. Focus Punch falha se levar um golpe na concentração (só na lista com TMs).

| Golpe | Poder | Recarga | Preparo | Poder/s | Caça | PvP |
|---|---:|---:|---:|---:|:-:|:-:|
| Focus Punch | 150 | 6 s | 1 s | 4,2 | D | D |
| Perish Song | 120 | 30 s | 1,5 s | 4 | D | D |
| Razor Wind | 80 | 6 s | 1,2 s | 13,3 | B | D |
| Skull Bash | 100 | 2,7 s | 1 s | 37 | A | C |
| Sky Attack | 140 | 8 s | 1,5 s | 15,8 | C | D |
| SolarBeam | 120 | 6 s | 1,5 s | 20 | A | D |

### Focus Punch

| Pokémon | Lista | Com | Sem | Vale | Substituto |
|---|---|---:|---:|---:|---|
| Slaking | PvP | 84,3 | 82,8 | 1,5 pts | Slash, Play Rough |

### Perish Song

| Pokémon | Lista | Com | Sem | Vale | Substituto |
|---|---|---:|---:|---:|---|
| Jynx | PvE | 420,1 | 414,8 | 1% | — |
| Misdreavus | PvE | 78,1 | 68,7 | 12% | — |
| Misdreavus | PvP | 18,5 | 17,6 | 0,9 pts | — |

Aprendem e não usam (5): Altaria, Celebi, Lapras, Mega Altaria, Politoed.

### Razor Wind

| Pokémon | Lista | Com | Sem | Vale | Substituto |
|---|---|---:|---:|---:|---|
| Shiftry | PvE | 233,6 | 228,4 | 2% | Strength |

### Skull Bash

Aprendem e não usam (3): Blastoise, Mega Sharpedo, Sharpedo.

### Sky Attack

| Pokémon | Lista | Com | Sem | Vale | Substituto |
|---|---|---:|---:|---:|---|
| Altaria | PvE | 359,4 | 289,1 | 20% | — |

Aprendem e não usam (1): Mega Altaria.

### SolarBeam

| Pokémon | Lista | Com | Sem | Vale | Substituto |
|---|---|---:|---:|---:|---|
| Venusaur | PvE | 545,4 | 262,9 | 52% | — |
| Exeggutor | PvE | 528,2 | 318,4 | 40% | Confusion |
| Meganium | PvE | 469,1 | 411,2 | 12% | Leaf Storm |
| Bellossom | PvE | 497 | 427,6 | 14% | Moonblast |
| Sunflora | PvE | 686,3 | 593,4 | 14% | Sunny Day, Mega Drain |
| Sunflora | PvP | 64,2 | 64,2 | 0 pts | Absorb |
| Tropius | PvE | 295,8 | 160 | 46% | Magical Leaf |
| Mega Venusaur | PvE | 646,4 | 311,5 | 52% | — |

## Salto: preparo de 1 s, mas intocável

Demora 1 s, mas "no meio do salto, quase nenhum golpe acerta o seu Pokémon". No duelo, o oponente erra tudo nesse segundo. Vantagem, não contrapartida.

| Golpe | Poder | Recarga | Preparo | Poder/s | Caça | PvP |
|---|---:|---:|---:|---:|:-:|:-:|
| Bounce | 85 | 8 s | 1 s | 9 | D | D |
| Dig | 60 | 4 s | 1 s | 15 | C | D |
| Dive | 60 | 8 s | 1 s | 7,5 | D | D |
| Fly | 70 | 8 s | 1 s | 8,3 | D | D |

### Bounce

| Pokémon | Lista | Com | Sem | Vale | Substituto |
|---|---|---:|---:|---:|---|
| Rapidash | PvE | 132,2 | 115,6 | 13% | Fury Attack |
| Rapidash | PvP | 47 | 40,9 | 6,1 pts | Tackle, Agility |

### Dig

| Pokémon | Lista | Com | Sem | Vale | Substituto |
|---|---|---:|---:|---:|---|
| Dugtrio | PvE | 368,3 | 224,1 | 39% | Slash |
| Dugtrio | PvP | 32,4 | 32,3 | 0,1 pts | — |
| Ninjask | PvP | 39,4 | 32,6 | 6,8 pts | Metal Claw, Harden |
| Shedinja | PvE | 65,3 | 60 | 8% | — |
| Shedinja | PvP | 8,6 | 7,7 | 0,9 pts | False Swipe, Leech Life |
| Flygon | PvE | 176,2 | 130,1 | 26% | Faint Attack |
| Flygon | PvP | 63,7 | 55,7 | 8 pts | Sand-Attack, Bite |

### Dive

| Pokémon | Lista | Com | Sem | Vale | Substituto |
|---|---|---:|---:|---:|---|
| Dewgong | PvE | 454,8 | 435,3 | 4% | Aurora Beam |
| Cloyster | PvE | 343,9 | 416,5 | -21% | Ice Beam |
| Kingler | PvE | 304,2 | 209,1 | 31% | ViceGrip |
| Kingler | PvP | 58,3 | 55,4 | 2,9 pts | Stomp |
| Seaking | PvE | 225 | 145,6 | 35% | Peck, Agility |
| Gyarados | PvE | 325,4 | 265,7 | 18% | Bite |
| Kabutops | PvE | 235,9 | 145,4 | 38% | Scratch |
| Kabutops | PvP | 51,9 | 50 | 1,9 pts | Sand-Attack, Rock Smash |
| Feraligatr | PvE | 251,7 | 182 | 28% | Strength |
| Quagsire | PvE | 339,7 | 295,3 | 13% | Slam, Strength |
| Quagsire | PvP | 57,9 | 51,8 | 6,1 pts | Tail Whip |
| Qwilfish | PvE | 229,1 | 162,2 | 29% | Take Down |
| Qwilfish | PvP | 43,7 | 42 | 1,7 pts | Poison Sting, Minimize |
| Swampert | PvE | 419,3 | 389,2 | 7% | Strength |
| Whiscash | PvE | 475,3 | 461,1 | 3% | Water Gun |
| Crawdaunt | PvE | 747,2 | 640 | 14% | Strength |
| Relicanth | PvE | 183,2 | 147,9 | 19% | Take Down |
| Rayquaza | PvE | 443,1 | 450,9 | -2% | Dragon Claw |
| Mega Swampert | PvE | 558,8 | 503,7 | 10% | Rock Smash |

Aprendem e não usam (15): Azumarill, Blastoise, Dragonite, Huntail, Kingdra, Lapras, Lugia, Mega Gyarados, Mega Sharpedo, Mew, Octillery, Poliwrath, Sharpedo, Tentacruel, Wailord.

### Fly

| Pokémon | Lista | Com | Sem | Vale | Substituto |
|---|---|---:|---:|---:|---|
| Pidgeot | PvE | 356,8 | 331,7 | 7% | Whirlwind |
| Farfetch'd | PvE | 276,7 | 204,2 | 26% | Slash, Fury Attack |
| Farfetch'd | PvP | 36,1 | 31,4 | 4,7 pts | Peck |
| Dodrio | PvE | 492,9 | 437,3 | 11% | Rage |
| Aerodactyl | PvE | 259 | 214,7 | 17% | Bite |
| Dragonite | PvE | 277,1 | 226,9 | 18% | Agility, Cut |
| Dragonite | PvP | 100 | 92,1 | 7,9 pts | Leer, Wing Attack |
| Crobat | PvE | 277,2 | 212,9 | 23% | Astonish |
| Murkrow | PvE | 154,6 | 148,7 | 4% | Peck |
| Murkrow | PvP | 31,5 | 23,9 | 7,6 pts | Peck, Pursuit, Night Shade |
| Delibird | PvE | 53,4 | 0 | 100% | Present |
| Delibird | PvP | 2,3 | 0 | 2,3 pts | Present |
| Skarmory | PvE | 221,5 | 178,9 | 19% | Steel Wing |
| Lugia | PvE | 324 | 277,3 | 14% | — |
| Ho-Oh | PvE | 232,4 | 162,1 | 30% | Whirlwind |
| Ho-Oh | PvP | 85,6 | 80,7 | 4,9 pts | Whirlwind |
| Altaria | PvE | 359,4 | 315 | 12% | Perish Song |
| Salamence | PvE | 207,9 | 179,8 | 14% | Headbutt |
| Rayquaza | PvP | 100 | 100 | 0 pts | AncientPower, Crunch |
| Mega Aerodactyl | PvE | 335 | 266,3 | 21% | Agility |
| Mega Salamence | PvE | 225,2 | 204,3 | 9% | Headbutt |

Aprendem e não usam (8): Articuno, Fearow, Flygon, Mega Altaria, Mega Charizard X, Mew, Swellow, Tropius.
