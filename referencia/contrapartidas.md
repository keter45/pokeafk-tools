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
| Dragonite | PvP | 100 | 80 | 20 pts | Wing Attack, Thunder Wave, Agility |
| Dragonite | Boss | 169,2 | 114,5 | 32% | Strength, Agility |
| Rayquaza | PvP | 100 | 89 | 11 pts | Crunch, Dragon Dance, ExtremeSpeed |
| Rayquaza | Boss | 273,3 | 226,6 | 17% | Strength |

### Petal Dance

| Pokémon | Lista | Com | Sem | Vale | Substituto |
|---|---|---:|---:|---:|---|
| Vileplume | PvP | 80,9 | 68,7 | 12,2 pts | Moonblast, Energy Ball |
| Vileplume | Boss | 117 | 84,5 | 28% | Energy Ball |
| Bellossom | PvP | 75,9 | 69,2 | 6,7 pts | Magical Leaf, Stun Spore |
| Bellossom | Boss | 108,4 | 97,8 | 10% | Energy Ball, Magical Leaf |
| Sunflora | PvP | 64,2 | 52,8 | 11,4 pts | Growth, Synthesis |
| Sunflora | Boss | 145,6 | 128,8 | 12% | Energy Ball, Giga Drain |
| Roselia | PvP | 70,2 | 51,5 | 18,7 pts | Energy Ball, Giga Drain |
| Roselia | Boss | 149,4 | 123,5 | 17% | Energy Ball, Giga Drain |

### Thrash

| Pokémon | Lista | Com | Sem | Vale | Substituto |
|---|---|---:|---:|---:|---|
| Nidoking | Hunt | 21,7 | 40,5 | -87% | Double Kick, Mud-Slap |
| Nidoking | PvP | 49,1 | 48,7 | 0,4 pts | Strength, Surf, Leer |
| Nidoking | Boss | 91,4 | 74,1 | 19% | Strength, Surf |
| Primeape | PvP | 77,5 | 48,3 | 29,2 pts | Karate Chop, Strength |
| Primeape | Boss | 112,6 | 101,5 | 10% | Low Kick, Strength |
| Marowak | Boss | 86,9 | 81,6 | 6% | Double-Edge, Tail Whip |
| Tauros | PvP | 73,9 | 64,8 | 9,1 pts | Scary Face, Strength, Tail Whip |
| Tauros | Boss | 157,7 | 133,4 | 15% | Pursuit |
| Gyarados | Boss | 153,4 | 154 | -0% | Waterfall, Strength |
| Ursaring | PvP | 91,3 | 76,5 | 14,8 pts | Rest |
| Ursaring | Boss | 191 | 120,4 | 37% | Strength, Metal Claw |
| Tyranitar | PvP | 92 | 86 | 6 pts | Earthquake |
| Tyranitar | Boss | 134,5 | 126,2 | 6% | Crunch, Rock Slide, Earthquake |
| Spinda | Hunt | 27,6 | 40,7 | -47% | Double-Edge, Strength |
| Spinda | PvP | 41,3 | 27,1 | 14,2 pts | Double-Edge, Strength, Teeter Dance |
| Spinda | Boss | 101,9 | 83,4 | 18% | Double-Edge, Strength, Swift |
| Mega Gyarados | PvP | 93,9 | 87,7 | 6,2 pts | Dive, Leer |
| Mega Tyranitar | PvP | 93,5 | 88,6 | 4,9 pts | Bite |
| Mega Tyranitar | Boss | 161,3 | 155,6 | 4% | Crunch, Rock Slide, Earthquake |

## Recarga: 1,5 s sem agir

Depois de acertar, fica 1,5 s sem agir (no PvP, parado e sem desviar). Se errar ou for desviado, não trava.

| Golpe | Poder | Recarga | Preparo | Poder/s | Caça | PvP |
|---|---:|---:|---:|---:|:-:|:-:|
| Hyper Beam | 150 | 10 s | 0,6 s | 13,5 | C | C |

### Hyper Beam

| Pokémon | Lista | Com | Sem | Vale | Substituto |
|---|---|---:|---:|---:|---|
| Exploud | Hunt | 57,5 | 50,9 | 11% | Strength, Uproar |
| Claydol | Hunt | 29 | 29,6 | -2% | Harden |
| Regice | Boss | 52,4 | 47,6 | 9% | Mud-Slap |
| Registeel | Hunt | 53,7 | 54 | -1% | Zap Cannon |
| Rayquaza | PvP | 100 | 100 | 0 pts | ExtremeSpeed, Crunch |

Aprendem e não usam (1): Octillery.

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
| Wigglytuff | Hunt | 51,7 | 48,1 | 7% | Hyper Voice |
| Wigglytuff | Boss | 94,2 | 80,7 | 14% | Strength, Play Rough |
| Golem | Boss | 95,7 | 85 | 11% | Strength |
| Marowak | Hunt | 58,4 | 58,1 | 1% | Headbutt |
| Sudowoodo | Hunt | 64,2 | 60,6 | 6% | Low Kick |
| Sudowoodo | PvP | 32,4 | 30,8 | 1,6 pts | Strength, Rock Throw |
| Sudowoodo | Boss | 76 | 61,3 | 19% | Strength |
| Forretress | Hunt | 44,5 | 27,6 | 38% | Protect, Tackle |
| Forretress | PvP | 38,7 | 33,8 | 4,9 pts | Rock Smash |
| Forretress | Boss | 68,5 | 47,2 | 31% | Tackle, Protect |
| Steelix | Hunt | 51,1 | 47,4 | 7% | Slam |
| Steelix | Boss | 75,2 | 62,4 | 17% | Crunch |
| Donphan | Hunt | 87,1 | 87 | 0% | Rollout |
| Donphan | Boss | 108,4 | 92,2 | 15% | Horn Attack, Take Down |
| Delcatty | Hunt | 50,5 | 31,4 | 38% | Covet |
| Delcatty | PvP | 33,8 | 33,4 | 0,4 pts | Covet, Play Rough |
| Delcatty | Boss | 86,8 | 59,8 | 31% | Covet, Faint Attack |
| Aggron | Hunt | 60,2 | 59,1 | 2% | Tackle |
| Aggron | Boss | 105,4 | 99,9 | 5% | Harden, Tackle |
| Volbeat | Hunt | 31,2 | 8,5 | 73% | Quick Attack, Tackle |
| Volbeat | Boss | 70,8 | 56,2 | 21% | Moonlight |
| Camerupt | Hunt | 82,4 | 80,9 | 2% | Ember |
| Camerupt | Boss | 102,6 | 92,8 | 10% | Strength, Take Down |
| Relicanth | Hunt | 63,3 | 61,7 | 3% | Take Down |
| Relicanth | PvP | 54,3 | 49 | 5,3 pts | Rest, Harden |
| Relicanth | Boss | 88,2 | 69,5 | 21% | Dive |
| Salamence | Hunt | 78,3 | 75,5 | 4% | Crunch, Strength |
| Salamence | Boss | 162,5 | 139,8 | 14% | Headbutt |
| Jirachi | Hunt | 71,9 | 67,8 | 6% | Wish |
| Jirachi | Boss | 102,1 | 69,3 | 32% | Mud-Slap |
| Mega Steelix | Hunt | 54,8 | 52,6 | 4% | Tackle |
| Mega Steelix | Boss | 104,1 | 86,3 | 17% | Crunch |
| Mega Aggron | Hunt | 62,1 | 62 | 0% | Tackle |
| Mega Aggron | Boss | 129,9 | 123,1 | 5% | Harden, Tackle |
| Mega Salamence | Hunt | 79,6 | 77,4 | 3% | Headbutt |
| Mega Salamence | Boss | 180 | 160,4 | 11% | Headbutt |

Aprendem e não usam (2): Azumarill, Spinda.

### Submission

| Pokémon | Lista | Com | Sem | Vale | Substituto |
|---|---|---:|---:|---:|---|
| Poliwrath | Hunt | 59,2 | 59 | 0% | Strength |
| Poliwrath | Boss | 89,1 | 80,3 | 10% | Strength |
| Machamp | Hunt | 72,1 | 70,7 | 2% | Karate Chop, Low Kick |
| Machamp | Boss | 113,7 | 106,9 | 6% | Karate Chop |
| Pinsir | Hunt | 54,5 | 57,3 | -5% | Cut, Strength |
| Pinsir | Boss | 170,1 | 164,9 | 3% | ViceGrip |
| Mega Pinsir | Hunt | 66,4 | 61,9 | 7% | Cut |
| Mega Pinsir | Boss | 223,8 | 214,7 | 4% | ViceGrip |

### Take Down

| Pokémon | Lista | Com | Sem | Vale | Substituto |
|---|---|---:|---:|---:|---|
| Rapidash | Boss | 87,7 | 76,8 | 12% | Fury Attack |
| Tauros | Hunt | 64,8 | 58,8 | 9% | Tackle |
| Tauros | PvP | 73,9 | 73,9 | 0 pts | Tackle |
| Tauros | Boss | 157,7 | 155,9 | 1% | Pursuit |
| Flareon | Hunt | 49,5 | 51,1 | -3% | Sand-Attack, Tail Whip, Leer |
| Aerodactyl | Boss | 113,9 | 105,7 | 7% | Strength |
| Umbreon | Hunt | 63,4 | 63,4 | 0% | Quick Attack |
| Forretress | Hunt | 44,5 | 34,8 | 22% | Protect, Tackle |
| Forretress | PvP | 38,7 | 32,2 | 6,5 pts | Tackle |
| Forretress | Boss | 68,5 | 57,9 | 15% | Tackle, Protect |
| Dunsparce | Hunt | 37 | 31,2 | 16% | Rage |
| Dunsparce | Boss | 57,9 | 40,4 | 30% | Rage |
| Granbull | Hunt | 54,2 | 52,5 | 3% | Tackle |
| Granbull | Boss | 92,3 | 92,3 | 0% | Tackle |
| Qwilfish | Hunt | 49,1 | 38,7 | 21% | Tackle |
| Qwilfish | PvP | 43,7 | 41,9 | 1,8 pts | Poison Sting, Minimize |
| Qwilfish | Boss | 82,2 | 64,8 | 21% | Tackle |
| Heracross | Hunt | 64,6 | 63,2 | 2% | Strength |
| Heracross | PvP | 61,1 | 59,6 | 1,5 pts | Megahorn |
| Piloswine | Hunt | 43 | 20,4 | 53% | Strength, Amnesia |
| Piloswine | Boss | 64,5 | 54 | 16% | Amnesia |
| Donphan | Hunt | 87,1 | 87,1 | 0% | Rollout |
| Stantler | Hunt | 45,4 | 42,5 | 6% | Swift, Calm Mind, Hypnosis |
| Stantler | PvP | 45,4 | 43,5 | 1,9 pts | Swift, Astonish, Calm Mind |
| Stantler | Boss | 101,3 | 87 | 14% | Tackle, Calm Mind |
| Swampert | Hunt | 83,8 | 83,9 | -0% | Growl |
| Swampert | Boss | 105,3 | 103,4 | 2% | Dive |
| Mightyena | Hunt | 63,5 | 64 | -1% | Howl |
| Mightyena | Boss | 118,4 | 117,3 | 1% | Play Rough |
| Aggron | Hunt | 60,2 | 60,3 | -0% | Tackle |
| Altaria | Boss | 91,1 | 85,4 | 6% | Moonblast |
| Relicanth | PvP | 54,3 | 53,4 | 0,9 pts | Dive |
| Relicanth | Boss | 88,2 | 86 | 2% | Dive, Rock Tomb |
| Metagross | Hunt | 62,7 | 64,7 | -3% | Iron Defense, Agility |
| Mega Aerodactyl | Hunt | 81,3 | 79,7 | 2% | Pursuit |
| Mega Aerodactyl | Boss | 140,6 | 138,5 | 1% | Strength, Fly |
| Mega Heracross | Hunt | 71,1 | 69 | 3% | Strength |
| Mega Heracross | Boss | 175,8 | 176 | -0% | Horn Attack, Strength |
| Mega Swampert | Hunt | 91 | 91 | 0% | Growl |
| Mega Swampert | Boss | 143,9 | 138,2 | 4% | Dive |
| Mega Aggron | Hunt | 62,1 | 62,1 | 0% | Tackle |
| Mega Sharpedo | Boss | 171,8 | 169,9 | 1% | Slash |
| Mega Altaria | Hunt | 66,3 | 67,2 | -1% | Disarming Voice, Peck |
| Mega Altaria | Boss | 137,5 | 118,1 | 14% | Fury Attack |
| Mega Metagross | Hunt | 69,3 | 68,8 | 1% | Agility |

Aprendem e não usam (5): Arcanine, Camerupt, Dewgong, Rhydon, Sharpedo.

## Erro custa vida

Se errar (precisão ou desvio no PvP), perde 12,5% da vida máxima.

| Golpe | Poder | Recarga | Preparo | Poder/s | Caça | PvP |
|---|---:|---:|---:|---:|:-:|:-:|
| Hi Jump Kick | 85 | 2,1 s | 0,3 s | 36,4 | A | S |
| Jump Kick | 70 | 1,8 s | 0,3 s | 36,9 | A | S |

### Hi Jump Kick

| Pokémon | Lista | Com | Sem | Vale | Substituto |
|---|---|---:|---:|---:|---|
| Hitmonlee | Boss | 190,3 | 173,8 | 9% | Double Kick |
| Medicham | Hunt | 46,4 | 35,1 | 24% | ThunderPunch |
| Medicham | Boss | 88 | 62,7 | 29% | Strength |
| Mega Medicham | Hunt | 61 | 47,9 | 21% | Strength |
| Mega Medicham | PvP | 73,7 | 64,3 | 9,4 pts | Detect, Fire Punch, ThunderPunch |
| Mega Medicham | Boss | 134,8 | 93,4 | 31% | ThunderPunch |

### Jump Kick

| Pokémon | Lista | Com | Sem | Vale | Substituto |
|---|---|---:|---:|---:|---|
| Hitmonlee | Hunt | 66,9 | 67 | -0% | Hi Jump Kick, Mega Kick |
| Hitmonlee | Boss | 190,3 | 186,9 | 2% | Double Kick |

## Queda de atributo depois

Overheat, Leaf Storm e Psycho Boost baixam o Atq. Esp. do próprio Pokémon em 2 estágios por 10 s (os outros golpes especiais ficam mais fracos nesse tempo); Superpower baixa Atq e Def em 1.

| Golpe | Poder | Recarga | Preparo | Poder/s | Caça | PvP |
|---|---:|---:|---:|---:|:-:|:-:|
| Leaf Storm | 130 | 12 s | 0,5 s | 9,8 | C | C |
| Overheat | 140 | 12 s | 0,5 s | 10,5 | B | C |
| Psycho Boost | 140 | 12 s | 0,8 s | 10,5 | B | D |
| Superpower | 120 | 8 s | — | 15 | C | C |

### Leaf Storm

| Pokémon | Lista | Com | Sem | Vale | Substituto |
|---|---|---:|---:|---:|---|
| Venusaur | Hunt | 72 | 61,2 | 15% | Mud-Slap |
| Victreebel | Hunt | 74,8 | 71,5 | 4% | Energy Ball |
| Exeggutor | Hunt | 68,3 | 56,8 | 17% | Confusion |
| Meganium | Hunt | 75,4 | 71,7 | 5% | Synthesis |
| Sunflora | Hunt | 64,5 | 58,3 | 10% | Mega Drain |
| Celebi | Hunt | 67 | 53,4 | 20% | Mud-Slap |
| Sceptile | Hunt | 78,1 | 70,6 | 10% | Absorb |
| Tropius | Hunt | 66,1 | 62,6 | 5% | Magical Leaf |
| Mega Venusaur | Hunt | 73,2 | 63,4 | 13% | Mud-Slap |
| Mega Sceptile | Hunt | 81 | 74,6 | 8% | Absorb |

### Psycho Boost

| Pokémon | Lista | Com | Sem | Vale | Substituto |
|---|---|---:|---:|---:|---|
| Deoxys | Hunt | 86,6 | 87,5 | -1% | Pursuit |
| Deoxys | PvP | 57,3 | 55,3 | 2 pts | Leer |

### Superpower

| Pokémon | Lista | Com | Sem | Vale | Substituto |
|---|---|---:|---:|---:|---|
| Regirock | Hunt | 49,7 | 41,7 | 16% | — |
| Registeel | Hunt | 53,7 | 49,2 | 8% | Zap Cannon |

## Preparo longo (1 s ou mais)

Demora para sair. Na caça só ocupa tempo; no PvP o Pokémon fica parado (o oponente acerta mais) e o alvo tem tempo de sair da marca. Focus Punch falha se levar um golpe na concentração (só na lista com TMs).

| Golpe | Poder | Recarga | Preparo | Poder/s | Caça | PvP |
|---|---:|---:|---:|---:|:-:|:-:|
| Focus Punch | 150 | 6 s | 1 s | 4,2 | D | D |
| Perish Song | 120 | 30 s | 1,5 s | — | — | — |
| Razor Wind | 80 | 6 s | 1,2 s | 13,3 | B | D |
| Skull Bash | 100 | 2,7 s | 1 s | 37 | A | C |
| Sky Attack | 140 | 8 s | 1,5 s | 15,8 | C | D |
| SolarBeam | 120 | 6 s | 1,5 s | 20 | A | D |

### Focus Punch

| Pokémon | Lista | Com | Sem | Vale | Substituto |
|---|---|---:|---:|---:|---|
| Slaking | Hunt | 66,6 | 65,4 | 2% | Faint Attack, Pursuit |
| Slaking | PvP | 84,3 | 82,8 | 1,5 pts | Slash, Play Rough |
| Slaking | Boss | 141,6 | 124 | 12% | Fury Swipes |

### Razor Wind

| Pokémon | Lista | Com | Sem | Vale | Substituto |
|---|---|---:|---:|---:|---|
| Shiftry | Hunt | 60 | 59,8 | 0% | Extrasensory |

### Skull Bash

| Pokémon | Lista | Com | Sem | Vale | Substituto |
|---|---|---:|---:|---:|---|
| Blastoise | Boss | 108,3 | 103,4 | 5% | Water Gun |
| Mega Sharpedo | Hunt | 76,6 | 76,5 | 0% | Slash |

Aprendem e não usam (1): Sharpedo.

### Sky Attack

| Pokémon | Lista | Com | Sem | Vale | Substituto |
|---|---|---:|---:|---:|---|
| Altaria | Hunt | 55 | 53,9 | 2% | Moonblast, Take Down |
| Altaria | Boss | 91,1 | 83,1 | 9% | Moonblast |

Aprendem e não usam (1): Mega Altaria.

### SolarBeam

| Pokémon | Lista | Com | Sem | Vale | Substituto |
|---|---|---:|---:|---:|---|
| Venusaur | Hunt | 72 | 67,4 | 6% | Mud-Slap |
| Venusaur | Boss | 139,4 | 99,6 | 29% | Mud-Slap |
| Exeggutor | Hunt | 68,3 | 59,5 | 13% | Confusion |
| Exeggutor | Boss | 117,6 | 85,7 | 27% | Reflect |
| Meganium | Boss | 94,9 | 85,4 | 10% | Body Slam |
| Bellossom | Hunt | 65,3 | 64 | 2% | Moonblast |
| Bellossom | Boss | 108,4 | 107,2 | 1% | Magical Leaf |
| Sunflora | Hunt | 64,5 | 64,2 | 0% | Mega Drain |
| Sunflora | PvP | 64,2 | 64,2 | 0 pts | Mega Drain |
| Sunflora | Boss | 145,6 | 143 | 2% | Absorb |
| Tropius | Boss | 98,4 | 91,7 | 7% | Body Slam |
| Mega Venusaur | Hunt | 73,2 | 70 | 4% | Mud-Slap |
| Mega Venusaur | Boss | 165,3 | 118 | 29% | Mud-Slap |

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
| Rapidash | PvP | 50,5 | 45,9 | 4,6 pts | Tail Whip |
| Rapidash | Boss | 87,7 | 86,7 | 1% | Fury Attack |

### Dig

| Pokémon | Lista | Com | Sem | Vale | Substituto |
|---|---|---:|---:|---:|---|
| Dugtrio | Hunt | 86,7 | 86,2 | 1% | Growl |
| Dugtrio | PvP | 32,4 | 29,1 | 3,3 pts | Growl |
| Dugtrio | Boss | 80,1 | 74,3 | 7% | Sand-Attack |
| Ninjask | Hunt | 22,9 | 32,4 | -41% | Metal Claw, Scratch |
| Shedinja | Hunt | 12,9 | 8,7 | 33% | Metal Claw, Leech Life, Scratch |
| Shedinja | PvP | 8,6 | 7,7 | 0,9 pts | False Swipe, Leech Life |
| Flygon | Hunt | 67,2 | 64,9 | 3% | Fly, Crunch |
| Flygon | PvP | 67,1 | 57,3 | 9,8 pts | Faint Attack |
| Flygon | Boss | 89,8 | 84,8 | 6% | Faint Attack |

### Dive

| Pokémon | Lista | Com | Sem | Vale | Substituto |
|---|---|---:|---:|---:|---|
| Blastoise | Hunt | 73,1 | 71,9 | 2% | Waterfall |
| Poliwrath | Hunt | 59,2 | 51,4 | 13% | DoubleSlap |
| Poliwrath | PvP | 60,3 | 59,6 | 0,7 pts | Submission, DoubleSlap |
| Cloyster | Hunt | 69,4 | 55,9 | 19% | Spike Cannon |
| Kingler | Hunt | 68,3 | 48,9 | 28% | Harden |
| Kingler | PvP | 58,3 | 55,4 | 2,9 pts | Stomp |
| Kingler | Boss | 106,4 | 101,3 | 5% | ViceGrip |
| Seaking | Hunt | 59,7 | 50,7 | 15% | Fury Attack |
| Gyarados | Hunt | 71,8 | 62,4 | 13% | Dragon Dance, Rain Dance |
| Gyarados | PvP | 82,2 | 79,6 | 2,6 pts | Tackle |
| Lapras | Hunt | 69,9 | 68,1 | 3% | Water Gun |
| Kabutops | Hunt | 60,7 | 51,1 | 16% | Scratch |
| Kabutops | PvP | 51,9 | 50 | 1,9 pts | Sand-Attack, Rock Smash |
| Kabutops | Boss | 92,6 | 89,7 | 3% | Harden |
| Mew | PvP | 66,2 | 66,2 | 0 pts | Fly |
| Feraligatr | Hunt | 67 | 61,1 | 9% | Scratch |
| Feraligatr | PvP | 74,3 | 72,4 | 1,9 pts | Slash, Screech, Strength |
| Feraligatr | Boss | 89,9 | 87,1 | 3% | Scratch |
| Quagsire | PvP | 57,9 | 51,8 | 6,1 pts | Tail Whip |
| Qwilfish | Hunt | 49,1 | 34,1 | 31% | Pin Missile |
| Qwilfish | PvP | 43,7 | 41,9 | 1,8 pts | Minimize, Poison Sting |
| Qwilfish | Boss | 82,2 | 73,4 | 11% | Harden |
| Kingdra | Boss | 108,3 | 104,5 | 4% | Water Gun |
| Swampert | PvP | 74 | 72,8 | 1,2 pts | Strength |
| Sharpedo | Hunt | 73,8 | 72,1 | 2% | Skull Bash |
| Crawdaunt | Hunt | 63,3 | 54,7 | 14% | Knock Off |
| Relicanth | Hunt | 63,3 | 57,6 | 9% | Take Down |
| Rayquaza | Hunt | 78,2 | 76 | 3% | Twister |
| Mega Gyarados | Hunt | 72,5 | 67,7 | 7% | Dragon Dance, Rain Dance |
| Mega Sharpedo | Hunt | 76,6 | 75 | 2% | Waterfall |

Aprendem e não usam (10): Azumarill, Dewgong, Dragonite, Huntail, Lugia, Mega Swampert, Octillery, Tentacruel, Wailord, Whiscash.

### Fly

| Pokémon | Lista | Com | Sem | Vale | Substituto |
|---|---|---:|---:|---:|---|
| Pidgeot | Hunt | 55,6 | 43,6 | 22% | Gust, Sand-Attack |
| Pidgeot | PvP | 64,6 | 64 | 0,6 pts | Wing Attack, Mud-Slap |
| Fearow | Hunt | 73,4 | 69,1 | 6% | Pursuit, Peck |
| Farfetch'd | Hunt | 35,7 | 27,8 | 22% | Peck, Swift, Fury Attack |
| Dodrio | Hunt | 76,9 | 58,5 | 24% | Rage |
| Aerodactyl | Hunt | 72,4 | 65,8 | 9% | Take Down, Strength |
| Dragonite | Hunt | 74,1 | 61,1 | 18% | Thunder Wave |
| Dragonite | PvP | 100 | 92,1 | 7,9 pts | Leer, Wing Attack |
| Mew | Hunt | 75,8 | 76 | -0% | Surf, Razor Leaf, AncientPower |
| Crobat | Hunt | 72 | 58,4 | 19% | Bite, Astonish |
| Crobat | Boss | 94,3 | 89,5 | 5% | Astonish |
| Murkrow | Hunt | 65,7 | 63,5 | 3% | Astonish |
| Murkrow | PvP | 31,6 | 24,4 | 7,2 pts | Peck, Swift |
| Murkrow | Boss | 78,4 | 73,8 | 6% | Peck |
| Skarmory | Hunt | 57 | 45,8 | 20% | Fury Attack |
| Skarmory | Boss | 77 | 73,1 | 5% | Sand-Attack |
| Lugia | Hunt | 62,4 | 70,3 | -13% | Waterfall, Dive |
| Ho-Oh | Hunt | 65 | 50,7 | 22% | Rock Smash |
| Ho-Oh | PvP | 85,6 | 80,7 | 4,9 pts | Whirlwind |
| Ho-Oh | Boss | 82,9 | 78,4 | 5% | Whirlwind |
| Swellow | Hunt | 60,7 | 53,9 | 11% | Quick Attack, Peck |
| Flygon | PvP | 67,1 | 63,7 | 3,4 pts | Strength |
| Altaria | Hunt | 55 | 44,8 | 19% | Disarming Voice |
| Tropius | PvP | 61,6 | 60,8 | 0,8 pts | Leer, Razor Leaf |
| Salamence | Hunt | 78,3 | 69,7 | 11% | Crunch |
| Salamence | PvP | 84,2 | 75,9 | 8,3 pts | Leer, Bite |
| Salamence | Boss | 162,5 | 159,2 | 2% | Headbutt |
| Rayquaza | Hunt | 78,2 | 73,7 | 6% | Twister |
| Rayquaza | PvP | 100 | 100 | 0 pts | AncientPower, Crunch, ExtremeSpeed |
| Mega Aerodactyl | Hunt | 81,3 | 72,9 | 10% | Pursuit |
| Mega Altaria | Hunt | 66,3 | 65,1 | 2% | Sky Attack |
| Mega Salamence | Hunt | 79,6 | 72,8 | 9% | Bite, Headbutt |
| Mega Salamence | PvP | 87,6 | 86,4 | 1,2 pts | Leer, Headbutt |
| Mega Salamence | Boss | 180 | 176,7 | 2% | Protect |

Aprendem e não usam (2): Articuno, Mega Charizard X.
