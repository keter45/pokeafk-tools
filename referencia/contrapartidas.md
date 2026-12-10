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
| Rayquaza | PvP | 100 | 84,5 | 15,5 pts | Dragon Dance, Crunch, Twister |
| Rayquaza | Boss | 273,3 | 226,6 | 17% | Strength |

### Petal Dance

| Pokémon | Lista | Com | Sem | Vale | Substituto |
|---|---|---:|---:|---:|---|
| Vileplume | PvP | 80,9 | 68,7 | 12,2 pts | Moonblast, Energy Ball |
| Vileplume | Boss | 117 | 84,5 | 28% | Energy Ball, Acid |
| Bellossom | PvP | 75,9 | 69,2 | 6,7 pts | Magical Leaf, Stun Spore |
| Bellossom | Boss | 108,4 | 97,8 | 10% | Energy Ball, Magical Leaf |
| Sunflora | PvP | 64,2 | 52,8 | 11,4 pts | Giga Drain, Growth, Synthesis |
| Sunflora | Boss | 145,6 | 128,8 | 12% | Energy Ball, Giga Drain |
| Roselia | PvP | 70,2 | 51,5 | 18,7 pts | Energy Ball |
| Roselia | Boss | 149,6 | 123,5 | 17% | Energy Ball, Giga Drain |

### Thrash

| Pokémon | Lista | Com | Sem | Vale | Substituto |
|---|---|---:|---:|---:|---|
| Nidoking | PvP | 49,1 | 48,7 | 0,4 pts | Leer, Strength, Surf |
| Nidoking | Boss | 91,4 | 74,1 | 19% | Strength, Surf |
| Primeape | PvP | 75,4 | 48,3 | 27,1 pts | Strength |
| Primeape | Boss | 111 | 101,5 | 9% | Strength |
| Marowak | Hunt | 43,2 | 58,1 | -34% | Headbutt |
| Marowak | Boss | 85,2 | 79,3 | 7% | Bone Club, Double-Edge |
| Tauros | PvP | 73,9 | 64,8 | 9,1 pts | Scary Face, Strength, Tail Whip |
| Tauros | Boss | 157,7 | 133,4 | 15% | Pursuit |
| Gyarados | Boss | 150,8 | 154 | -2% | Waterfall, Strength |
| Ursaring | PvP | 91,3 | 76,5 | 14,8 pts | Rest |
| Ursaring | Boss | 191 | 113 | 41% | Scratch, Strength |
| Tyranitar | PvP | 79,9 | 76,7 | 3,2 pts | Crunch, Scary Face, Rock Slide |
| Tyranitar | Boss | 123,5 | 126,2 | -2% | Earthquake |
| Spinda | PvP | 41,3 | 27,1 | 14,2 pts | Double-Edge, Strength, Teeter Dance |
| Spinda | Boss | 101,9 | 82,2 | 19% | Double-Edge, Strength |
| Mega Gyarados | PvP | 93,9 | 87,4 | 6,5 pts | Dragon Dance, Dive |
| Mega Tyranitar | PvP | 86,1 | 84,9 | 1,2 pts | Crunch, Rock Slide |
| Mega Tyranitar | Boss | 152 | 155,6 | -2% | Earthquake |

## Recarga: 1,5 s sem agir

Depois de acertar, fica 1,5 s sem agir (no PvP, parado e sem desviar). Se errar ou for desviado, não trava.

| Golpe | Poder | Recarga | Preparo | Poder/s | Caça | PvP |
|---|---:|---:|---:|---:|:-:|:-:|
| Hyper Beam | 150 | 10 s | 0,6 s | 13,5 | C | C |

### Hyper Beam

| Pokémon | Lista | Com | Sem | Vale | Substituto |
|---|---|---:|---:|---:|---|
| Exploud | Hunt | 57,5 | 37 | 36% | Strength |
| Claydol | Hunt | 22,8 | 18,1 | 21% | Strength |
| Claydol | Boss | 61,3 | 59,2 | 3% | Strength, Mud-Slap |
| Regice | Hunt | 50 | 51,4 | -3% | Curse |
| Regice | Boss | 52,4 | 43,9 | 16% | Curse |
| Registeel | Boss | 48,1 | 26,6 | 45% | AncientPower |
| Rayquaza | PvP | 100 | 100 | 0 pts | AncientPower |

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
| Wigglytuff | Boss | 92,2 | 80,7 | 12% | Strength |
| Golem | Hunt | 84,8 | 85,9 | -1% | Rollout |
| Golem | Boss | 95,7 | 85 | 11% | Strength |
| Sudowoodo | Hunt | 64,2 | 60,6 | 6% | Low Kick |
| Sudowoodo | PvP | 32,4 | 30,8 | 1,6 pts | Strength, Rock Throw |
| Sudowoodo | Boss | 76 | 61,3 | 19% | Strength |
| Forretress | Hunt | 44,5 | 27,6 | 38% | Tackle |
| Forretress | PvP | 38,7 | 33,8 | 4,9 pts | Rock Smash |
| Forretress | Boss | 68,5 | 47,2 | 31% | Tackle |
| Steelix | Hunt | 51,1 | 47,4 | 7% | Slam |
| Steelix | Boss | 75,2 | 62,4 | 17% | Crunch |
| Donphan | Hunt | 87,1 | 87 | 0% | Rollout |
| Donphan | Boss | 107,6 | 92,2 | 14% | Horn Attack |
| Delcatty | Hunt | 50,5 | 31,4 | 38% | Covet |
| Delcatty | PvP | 33,8 | 33,4 | 0,4 pts | Covet, Play Rough |
| Delcatty | Boss | 86,7 | 59,8 | 31% | Faint Attack |
| Aggron | Hunt | 56,3 | 56,1 | 0% | Headbutt |
| Aggron | Boss | 105,4 | 89,5 | 15% | Tackle, Take Down |
| Volbeat | Hunt | 28,9 | 8,5 | 71% | Confuse Ray |
| Volbeat | Boss | 70,8 | 56,2 | 21% | Confuse Ray |
| Camerupt | Boss | 102,3 | 92,8 | 9% | Strength |
| Spinda | Hunt | 40,7 | 30,8 | 24% | Dizzy Punch |
| Relicanth | Hunt | 63,3 | 61,7 | 3% | Take Down |
| Relicanth | PvP | 54,3 | 49 | 5,3 pts | Rest, Harden |
| Relicanth | Boss | 82,8 | 67,7 | 18% | Dive |
| Salamence | Hunt | 78,3 | 69,6 | 11% | Crunch, Strength |
| Salamence | Boss | 162,5 | 139,8 | 14% | Headbutt |
| Jirachi | Hunt | 71,9 | 67,8 | 6% | Wish |
| Jirachi | PvP | 78,7 | 76,4 | 2,3 pts | Confusion, Cosmic Power |
| Jirachi | Boss | 102,1 | 68 | 33% | Wish |
| Mega Steelix | Hunt | 54,8 | 52,6 | 4% | Tackle |
| Mega Steelix | Boss | 104,1 | 86,3 | 17% | Crunch |
| Mega Aggron | Hunt | 59,3 | 59 | 1% | Headbutt |
| Mega Aggron | Boss | 129,9 | 110,2 | 15% | Tackle, Take Down |
| Mega Salamence | Hunt | 79,6 | 72,8 | 9% | Bite, Headbutt |
| Mega Salamence | Boss | 180 | 160,4 | 11% | Headbutt |

Aprendem e não usam (2): Azumarill, Marowak.

### Submission

| Pokémon | Lista | Com | Sem | Vale | Substituto |
|---|---|---:|---:|---:|---|
| Poliwrath | Hunt | 59,2 | 58,8 | 1% | Strength |
| Poliwrath | Boss | 89,1 | 80,3 | 10% | Strength |
| Machamp | Hunt | 69 | 70,7 | -2% | Karate Chop |
| Machamp | Boss | 113,7 | 106,9 | 6% | Karate Chop |
| Pinsir | Hunt | 54,5 | 57,3 | -5% | Strength |
| Pinsir | Boss | 170,1 | 164,9 | 3% | ViceGrip |
| Mega Pinsir | Hunt | 66,4 | 61,5 | 7% | Bind |
| Mega Pinsir | Boss | 223,8 | 214,7 | 4% | ViceGrip |

### Take Down

| Pokémon | Lista | Com | Sem | Vale | Substituto |
|---|---|---:|---:|---:|---|
| Rapidash | Hunt | 35,7 | 36,2 | -1% | Strength |
| Rapidash | Boss | 87,7 | 76,8 | 12% | Fury Attack |
| Tauros | Hunt | 64,8 | 20,4 | 69% | Thrash, Tackle |
| Tauros | PvP | 73,9 | 73,9 | 0 pts | Tackle |
| Tauros | Boss | 157,7 | 155,9 | 1% | Pursuit |
| Flareon | Hunt | 49,5 | 43,6 | 12% | Tail Whip |
| Flareon | Boss | 83,3 | 74,9 | 10% | Tail Whip |
| Aerodactyl | Hunt | 69,9 | 70,1 | -0% | Strength |
| Aerodactyl | Boss | 113,9 | 105,7 | 7% | Strength |
| Umbreon | Hunt | 63,4 | 63,4 | 0% | Quick Attack |
| Forretress | Hunt | 44,5 | 34,8 | 22% | Tackle |
| Forretress | PvP | 38,7 | 32,2 | 6,5 pts | Tackle |
| Forretress | Boss | 68,5 | 57,9 | 15% | Tackle |
| Dunsparce | Hunt | 34,1 | 18,1 | 47% | Defense Curl |
| Dunsparce | Boss | 57,9 | 40,4 | 30% | Defense Curl |
| Granbull | Hunt | 54,2 | 53,8 | 1% | Strength |
| Granbull | Boss | 92,3 | 92,3 | 0% | Tackle |
| Qwilfish | Hunt | 42,3 | 32,1 | 24% | Tackle |
| Qwilfish | PvP | 43,7 | 41,9 | 1,8 pts | Poison Sting, Minimize |
| Qwilfish | Boss | 82,2 | 64,8 | 21% | Tackle |
| Heracross | Hunt | 64,6 | 63,2 | 2% | Strength |
| Heracross | PvP | 61,1 | 59,6 | 1,5 pts | Megahorn |
| Piloswine | Hunt | 43 | 20,4 | 53% | Strength, Tackle |
| Piloswine | Boss | 64,5 | 52,1 | 19% | Tackle |
| Donphan | Hunt | 87,1 | 85,8 | 1% | Fury Attack |
| Donphan | Boss | 107,6 | 105,3 | 2% | Horn Attack |
| Stantler | Hunt | 39,6 | 38,2 | 4% | Leer |
| Stantler | PvP | 47,7 | 38,9 | 8,8 pts | Tackle, Calm Mind |
| Stantler | Boss | 90,6 | 68,5 | 24% | Leer |
| Swampert | Hunt | 83,5 | 85,1 | -2% | Strength |
| Swampert | Boss | 105,3 | 103,4 | 2% | Dive |
| Mightyena | Boss | 118,4 | 117,3 | 1% | Play Rough |
| Aggron | Hunt | 56,3 | 56 | 1% | Headbutt |
| Camerupt | Boss | 102,3 | 100,9 | 1% | Rock Slide |
| Altaria | Boss | 91,1 | 85,4 | 6% | Moonblast |
| Relicanth | PvP | 54,3 | 53,4 | 0,9 pts | Dive |
| Relicanth | Boss | 82,8 | 86 | -4% | Dive |
| Metagross | Hunt | 62,7 | 58,8 | 6% | Scary Face |
| Metagross | Boss | 175,1 | 143,4 | 18% | Pursuit |
| Mega Aerodactyl | Hunt | 81,3 | 81,3 | 0% | Strength |
| Mega Aerodactyl | Boss | 140,6 | 138,5 | 1% | Strength, Fly |
| Mega Heracross | Hunt | 71,1 | 69 | 3% | Strength |
| Mega Heracross | Boss | 174 | 176 | -1% | Strength |
| Mega Swampert | Hunt | 91,3 | 91,4 | -0% | Growl |
| Mega Swampert | Boss | 143,9 | 138,2 | 4% | Dive |
| Mega Aggron | Hunt | 59,3 | 58,5 | 1% | Headbutt |
| Mega Sharpedo | Boss | 171,8 | 169,9 | 1% | Slash |
| Mega Altaria | Boss | 137,5 | 118,1 | 14% | Fury Attack |
| Mega Metagross | Hunt | 68,5 | 65,4 | 5% | Scary Face |

Aprendem e não usam (4): Arcanine, Dewgong, Rhydon, Sharpedo.

## Erro custa vida

Se errar (precisão ou desvio no PvP), perde 12,5% da vida máxima.

| Golpe | Poder | Recarga | Preparo | Poder/s | Caça | PvP |
|---|---:|---:|---:|---:|:-:|:-:|
| Hi Jump Kick | 85 | 2,1 s | 0,3 s | 36,4 | A | S |
| Jump Kick | 70 | 1,8 s | 0,3 s | 36,9 | A | S |

### Hi Jump Kick

| Pokémon | Lista | Com | Sem | Vale | Substituto |
|---|---|---:|---:|---:|---|
| Hitmonlee | Hunt | 67,6 | 67,3 | 0% | Double Kick, Mega Kick |
| Hitmonlee | Boss | 190,3 | 173,8 | 9% | Double Kick |
| Medicham | Hunt | 48,4 | 36 | 26% | Strength |
| Medicham | Boss | 88 | 62,7 | 29% | Strength |
| Mega Medicham | Hunt | 61 | 47,9 | 21% | Strength |
| Mega Medicham | PvP | 73,7 | 64,3 | 9,4 pts | Detect, Fire Punch, ThunderPunch |
| Mega Medicham | Boss | 134,8 | 93,4 | 31% | ThunderPunch |

### Jump Kick

| Pokémon | Lista | Com | Sem | Vale | Substituto |
|---|---|---:|---:|---:|---|
| Hitmonlee | Hunt | 67,6 | 67 | 1% | Double Kick, Mega Kick |
| Hitmonlee | Boss | 190,3 | 186,9 | 2% | Double Kick |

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
| Venusaur | Hunt | 72 | 61 | 15% | Growl |
| Victreebel | Hunt | 72,6 | 58,6 | 19% | Energy Ball, Acid, Wrap |
| Exeggutor | Hunt | 68,3 | 56,8 | 17% | Confusion |
| Meganium | Hunt | 70,1 | 65,9 | 6% | Energy Ball |
| Sunflora | Hunt | 64,5 | 58,3 | 10% | Mega Drain |
| Celebi | Hunt | 61 | 49,2 | 19% | Confusion, Perish Song |
| Sceptile | Hunt | 78,1 | 70,6 | 10% | Absorb |
| Tropius | Hunt | 64,3 | 60,6 | 6% | Energy Ball |
| Mega Venusaur | Hunt | 73,2 | 63,6 | 13% | Growl |
| Mega Sceptile | Hunt | 81 | 74,6 | 8% | Absorb |

### Psycho Boost

| Pokémon | Lista | Com | Sem | Vale | Substituto |
|---|---|---:|---:|---:|---|
| Deoxys | Hunt | 86,6 | 87,5 | -1% | Cut, ExtremeSpeed |

### Superpower

| Pokémon | Lista | Com | Sem | Vale | Substituto |
|---|---|---:|---:|---:|---|
| Regirock | Hunt | 49,7 | 41,7 | 16% | — |
| Regirock | PvP | 50,2 | 59,5 | -9,3 pts | Iron Defense |
| Regirock | Boss | 34,3 | 68,8 | -101% | Iron Defense |
| Registeel | Hunt | 54,3 | 49,2 | 9% | Hyper Beam, Zap Cannon |
| Registeel | Boss | 48,1 | 59,8 | -24% | AncientPower |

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
| Slaking | Hunt | 66,6 | 64,2 | 4% | Faint Attack, Fury Swipes |
| Slaking | PvP | 84,3 | 82,8 | 1,5 pts | Slash, Play Rough |
| Slaking | Boss | 141,6 | 122,7 | 13% | Scratch |

### Perish Song

| Pokémon | Lista | Com | Sem | Vale | Substituto |
|---|---|---:|---:|---:|---|
| Jynx | Hunt | 77,9 | 77,7 | 0% | Draining Kiss |
| Misdreavus | Hunt | 29,1 | 12,1 | 58% | — |
| Misdreavus | PvP | 18,5 | 17,2 | 1,3 pts | — |
| Misdreavus | Boss | 27,1 | 22,9 | 15% | — |

Aprendem e não usam (5): Altaria, Celebi, Lapras, Mega Altaria, Politoed.

### Razor Wind

Aprendem e não usam (1): Shiftry.

### Skull Bash

| Pokémon | Lista | Com | Sem | Vale | Substituto |
|---|---|---:|---:|---:|---|
| Blastoise | Hunt | 68,2 | 69,5 | -2% | Bubble |
| Blastoise | Boss | 108,3 | 103,4 | 5% | Water Gun |
| Mega Sharpedo | Hunt | 75 | 74,6 | 1% | Take Down |

Aprendem e não usam (1): Sharpedo.

### Sky Attack

| Pokémon | Lista | Com | Sem | Vale | Substituto |
|---|---|---:|---:|---:|---|
| Altaria | Hunt | 55 | 45,4 | 17% | Moonblast |
| Altaria | Boss | 91,1 | 83,1 | 9% | Moonblast |

Aprendem e não usam (1): Mega Altaria.

### SolarBeam

| Pokémon | Lista | Com | Sem | Vale | Substituto |
|---|---|---:|---:|---:|---|
| Venusaur | Hunt | 72 | 67,1 | 7% | Growl |
| Venusaur | Boss | 139,4 | 45,5 | 67% | Leaf Storm |
| Exeggutor | Hunt | 68,3 | 59,5 | 13% | Confusion |
| Exeggutor | Boss | 117,6 | 71,9 | 39% | Leaf Storm |
| Meganium | Hunt | 70,1 | 73,6 | -5% | Energy Ball |
| Meganium | Boss | 90,2 | 85,4 | 5% | Strength |
| Bellossom | Hunt | 63,7 | 58,5 | 8% | Absorb |
| Bellossom | Boss | 108,4 | 107,2 | 1% | Absorb |
| Sunflora | Hunt | 64,5 | 64,2 | 0% | Mega Drain |
| Sunflora | PvP | 64,2 | 64,2 | 0 pts | Absorb |
| Sunflora | Boss | 145,6 | 143 | 2% | Absorb |
| Tropius | Hunt | 64,3 | 66,1 | -3% | Energy Ball |
| Tropius | Boss | 98,4 | 91,7 | 7% | Body Slam |
| Mega Venusaur | Hunt | 73,2 | 69,3 | 5% | Growl |
| Mega Venusaur | Boss | 165,3 | 53,9 | 67% | Leaf Storm |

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
| Rapidash | Hunt | 35,7 | 34,7 | 3% | Strength |
| Rapidash | PvP | 50,5 | 45,9 | 4,6 pts | Tail Whip |
| Rapidash | Boss | 87,7 | 86,7 | 1% | Fury Attack |

### Dig

| Pokémon | Lista | Com | Sem | Vale | Substituto |
|---|---|---:|---:|---:|---|
| Dugtrio | Hunt | 85,1 | 85,1 | 0% | Slash |
| Dugtrio | PvP | 32,4 | 26,8 | 5,6 pts | Scratch |
| Dugtrio | Boss | 80,1 | 69,5 | 13% | Scratch |
| Ninjask | Hunt | 23,7 | 32,2 | -36% | Leech Life |
| Shedinja | Hunt | 17,1 | 8,7 | 49% | Leech Life, False Swipe |
| Shedinja | PvP | 8,6 | 7,7 | 0,9 pts | False Swipe, Leech Life |
| Shedinja | Boss | 45,1 | 47,8 | -6% | Harden |
| Flygon | Hunt | 67,8 | 64,9 | 4% | Fly |
| Flygon | PvP | 63,7 | 55,7 | 8 pts | Sand-Attack, Bite |
| Flygon | Boss | 89,8 | 84,8 | 6% | Faint Attack |

### Dive

| Pokémon | Lista | Com | Sem | Vale | Substituto |
|---|---|---:|---:|---:|---|
| Poliwrath | Hunt | 59,2 | 51,4 | 13% | DoubleSlap |
| Poliwrath | PvP | 60,3 | 59,6 | 0,7 pts | Submission, DoubleSlap |
| Kingler | Hunt | 68,3 | 46,9 | 31% | Strength |
| Kingler | PvP | 58,3 | 55,4 | 2,9 pts | Stomp |
| Kingler | Boss | 106,4 | 101,3 | 5% | ViceGrip |
| Seaking | Hunt | 59,7 | 50,7 | 15% | Fury Attack |
| Gyarados | Hunt | 68 | 62,9 | 8% | Strength |
| Kabutops | Hunt | 60 | 51,1 | 15% | Harden |
| Kabutops | PvP | 51,9 | 50 | 1,9 pts | Sand-Attack, Rock Smash |
| Kabutops | Boss | 92,6 | 89,7 | 3% | Harden |
| Feraligatr | Hunt | 67 | 61,2 | 9% | Strength |
| Feraligatr | Boss | 89,9 | 87,1 | 3% | Scratch |
| Quagsire | Hunt | 84,8 | 85,2 | -0% | Strength |
| Quagsire | PvP | 57,9 | 51,8 | 6,1 pts | Tail Whip |
| Qwilfish | Hunt | 42,3 | 35,4 | 16% | Tackle |
| Qwilfish | PvP | 43,7 | 42 | 1,7 pts | Poison Sting, Minimize |
| Qwilfish | Boss | 82,2 | 68,2 | 17% | Tackle |
| Swampert | Hunt | 83,5 | 83,6 | -0% | Strength |
| Sharpedo | Hunt | 73,8 | 72,1 | 2% | Skull Bash |
| Crawdaunt | Hunt | 62,3 | 54,2 | 13% | Knock Off |
| Relicanth | Hunt | 63,3 | 57,6 | 9% | Take Down |
| Mega Gyarados | Hunt | 72,5 | 69,3 | 4% | Strength |
| Mega Swampert | Hunt | 91,3 | 91 | 0% | Waterfall |

Aprendem e não usam (16): Azumarill, Blastoise, Cloyster, Dewgong, Dragonite, Huntail, Kingdra, Lapras, Lugia, Mega Sharpedo, Mew, Octillery, Rayquaza, Tentacruel, Wailord, Whiscash.

### Fly

| Pokémon | Lista | Com | Sem | Vale | Substituto |
|---|---|---:|---:|---:|---|
| Pidgeot | Hunt | 50 | 43 | 14% | Whirlwind |
| Fearow | Hunt | 73,4 | 69,1 | 6% | Pursuit |
| Farfetch'd | Hunt | 40,6 | 31,5 | 22% | Fury Attack |
| Farfetch'd | PvP | 42,3 | 36,6 | 5,7 pts | Peck |
| Dodrio | Hunt | 76,9 | 58,5 | 24% | Rage |
| Aerodactyl | Hunt | 69,9 | 63,8 | 9% | Agility |
| Dragonite | Hunt | 69,8 | 31,4 | 55% | Outrage |
| Dragonite | PvP | 100 | 92,1 | 7,9 pts | Leer, Wing Attack |
| Crobat | Hunt | 68,7 | 58,4 | 15% | Astonish |
| Crobat | Boss | 94,3 | 89,5 | 5% | Leech Life |
| Murkrow | Hunt | 65,7 | 63,5 | 3% | Astonish |
| Murkrow | PvP | 26,9 | 23,9 | 3 pts | Peck, Night Shade |
| Murkrow | Boss | 78,4 | 73,8 | 6% | Peck |
| Delibird | Hunt | 17,5 | 0 | 100% | Present |
| Delibird | PvP | 2,3 | 0 | 2,3 pts | Present |
| Delibird | Boss | 9,4 | 0 | 100% | Present |
| Skarmory | Hunt | 55,1 | 45,7 | 17% | Leer |
| Skarmory | Boss | 77 | 67 | 13% | Fury Attack |
| Ho-Oh | Hunt | 65 | 50,7 | 22% | Rock Smash |
| Ho-Oh | PvP | 85,6 | 80,7 | 4,9 pts | Whirlwind |
| Ho-Oh | Boss | 82,9 | 78,4 | 5% | Whirlwind |
| Altaria | Hunt | 55 | 44,3 | 19% | Moonblast |
| Salamence | Hunt | 78,3 | 69,7 | 11% | Crunch |
| Salamence | Boss | 162,5 | 159,2 | 2% | Headbutt |
| Rayquaza | Hunt | 76 | 70,6 | 7% | ExtremeSpeed |
| Rayquaza | PvP | 100 | 100 | 0 pts | AncientPower, Crunch |
| Mega Aerodactyl | Hunt | 81,3 | 71,9 | 12% | Agility |
| Mega Salamence | Hunt | 79,6 | 72,8 | 9% | Bite, Headbutt |
| Mega Salamence | Boss | 180 | 171,9 | 4% | Headbutt |

Aprendem e não usam (8): Articuno, Flygon, Lugia, Mega Altaria, Mega Charizard X, Mew, Swellow, Tropius.
