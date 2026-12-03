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
| Dragonite | Hunt | 1.571 | 1.729 | -10% | Wrap |
| Dragonite | PvP | 100 | 75,3 | 24,7 pts | Wing Attack, Thunder Wave, Agility |
| Dragonite | Boss | 169,2 | 114,5 | 32% | Strength, Agility |
| Rayquaza | PvP | 100 | 85,8 | 14,2 pts | Dragon Dance, Crunch, Rest, Waterfall |
| Rayquaza | Boss | 273,3 | 226,6 | 17% | Strength |

### Petal Dance

| Pokémon | Lista | Com | Sem | Vale | Substituto |
|---|---|---:|---:|---:|---|
| Vileplume | PvP | 74,8 | 66,4 | 8,4 pts | Energy Ball |
| Vileplume | Boss | 117 | 84,5 | 28% | Energy Ball, Acid |
| Bellossom | PvP | 75,9 | 65,6 | 10,3 pts | Sleep Powder, Magical Leaf |
| Bellossom | Boss | 108,4 | 97,8 | 10% | Energy Ball, Magical Leaf |
| Sunflora | PvP | 64,2 | 52,8 | 11,4 pts | Giga Drain, Growth, Synthesis |
| Sunflora | Boss | 145,6 | 128,8 | 12% | Energy Ball, Giga Drain |
| Roselia | PvP | 64,3 | 46 | 18,3 pts | Energy Ball, Magical Leaf, Growth |
| Roselia | Boss | 149,6 | 123,5 | 17% | Energy Ball, Giga Drain |

### Thrash

| Pokémon | Lista | Com | Sem | Vale | Substituto |
|---|---|---:|---:|---:|---|
| Nidoking | PvP | 49,1 | 48,7 | 0,4 pts | Leer, Strength, Surf |
| Nidoking | Boss | 91,4 | 74,1 | 19% | Strength, Surf |
| Primeape | PvP | 75,4 | 48,3 | 27,1 pts | Strength |
| Primeape | Boss | 111 | 101,5 | 9% | Strength |
| Marowak | Boss | 85,2 | 79,3 | 7% | Bone Club, Double-Edge |
| Tauros | Hunt | 1.115 | 839 | 25% | Strength |
| Tauros | PvP | 73,9 | 64,8 | 9,1 pts | Scary Face, Strength, Tail Whip |
| Tauros | Boss | 157,7 | 133,4 | 15% | Pursuit |
| Gyarados | Boss | 150,8 | 154 | -2% | Waterfall, Strength |
| Ursaring | Hunt | 1.076 | 653 | 39% | Lick |
| Ursaring | PvP | 91,3 | 76,5 | 14,8 pts | Rest |
| Ursaring | Boss | 191 | 113 | 41% | Scratch, Strength |
| Tyranitar | PvP | 79,9 | 76,7 | 3,2 pts | Crunch, Scary Face, Rock Slide |
| Tyranitar | Boss | 123,5 | 126,2 | -2% | Earthquake |
| Spinda | PvP | 41,3 | 27,1 | 14,2 pts | Double-Edge, Strength, Teeter Dance |
| Spinda | Boss | 101,9 | 82,2 | 19% | Double-Edge, Strength |
| Mega Gyarados | PvP | 93,9 | 85,6 | 8,3 pts | Dragon Dance, Dive, Tackle |
| Mega Tyranitar | PvP | 86,1 | 84,9 | 1,2 pts | Crunch, Rock Slide |
| Mega Tyranitar | Boss | 152 | 155,6 | -2% | Earthquake |

## Recarga: 1,5 s sem agir

Depois de acertar, fica 1,5 s sem agir (no PvP, parado e sem desviar). Se errar ou for desviado, não trava.

| Golpe | Poder | Recarga | Preparo | Poder/s | Caça | PvP |
|---|---:|---:|---:|---:|:-:|:-:|
| Hyper Beam | 150 | 10 s | 0,6 s | 13,5 | B | C |

### Hyper Beam

| Pokémon | Lista | Com | Sem | Vale | Substituto |
|---|---|---:|---:|---:|---|
| Octillery | Hunt | 2.831 | 2.831 | 0% | Ice Beam |
| Claydol | Hunt | 938 | 859 | 8% | Strength, Mud-Slap |
| Claydol | Boss | 61,3 | 59,2 | 3% | Strength, Mud-Slap |
| Regice | Boss | 52,4 | 43,9 | 16% | Curse |
| Registeel | Boss | 48,1 | 26,6 | 45% | AncientPower |
| Rayquaza | PvP | 100 | 100 | 0 pts | AncientPower |

Aprendem e não usam (1): Exploud.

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
| Wigglytuff | Hunt | 785 | 746 | 5% | Body Slam |
| Wigglytuff | Boss | 92,2 | 80,7 | 12% | Strength |
| Golem | Boss | 95,7 | 85 | 11% | Strength |
| Marowak | Hunt | 1.156 | 1.150 | 1% | False Swipe |
| Sudowoodo | Hunt | 1.231 | 1.231 | 0% | Faint Attack, Low Kick |
| Sudowoodo | PvP | 32,4 | 30,8 | 1,6 pts | Strength, Rock Throw |
| Sudowoodo | Boss | 76 | 61,3 | 19% | Strength |
| Forretress | Hunt | 500 | 360 | 28% | Tackle |
| Forretress | PvP | 38,7 | 33,8 | 4,9 pts | Rock Smash |
| Forretress | Boss | 68,5 | 47,2 | 31% | Tackle |
| Steelix | Boss | 75,2 | 62,4 | 17% | Crunch |
| Donphan | Hunt | 2.229 | 2.169 | 3% | Fury Attack |
| Donphan | Boss | 107,6 | 92,2 | 14% | Horn Attack |
| Delcatty | PvP | 33,8 | 33,4 | 0,4 pts | Covet, Play Rough |
| Delcatty | Boss | 86,7 | 59,8 | 31% | Faint Attack |
| Aggron | Boss | 105,4 | 89,5 | 15% | Tackle, Take Down |
| Volbeat | Hunt | 547 | 473 | 14% | Confuse Ray |
| Volbeat | Boss | 70,8 | 56,2 | 21% | Confuse Ray |
| Camerupt | Hunt | 2.673 | 2.617 | 2% | Rock Slide |
| Camerupt | Boss | 102,3 | 92,8 | 9% | Strength |
| Spinda | Hunt | 719 | 660 | 8% | Uproar |
| Relicanth | Hunt | 1.049 | 990 | 6% | Tackle |
| Relicanth | PvP | 54,3 | 49 | 5,3 pts | Rest, Harden |
| Relicanth | Boss | 82,8 | 67,7 | 18% | Dive |
| Salamence | Boss | 162,5 | 139,8 | 14% | Headbutt |
| Jirachi | Hunt | 1.746 | 1.746 | 0% | Wish |
| Jirachi | PvP | 83 | 79,4 | 3,6 pts | Swift, Cosmic Power |
| Jirachi | Boss | 107,8 | 65,2 | 40% | Wish |
| Mega Steelix | Boss | 104,1 | 86,3 | 17% | Crunch |
| Mega Aggron | Boss | 129,9 | 110,2 | 15% | Tackle, Take Down |
| Mega Salamence | Boss | 180 | 160,4 | 11% | Headbutt |

Aprendem e não usam (1): Azumarill.

### Submission

| Pokémon | Lista | Com | Sem | Vale | Substituto |
|---|---|---:|---:|---:|---|
| Poliwrath | Hunt | 1.635 | 1.173 | 28% | Waterfall |
| Poliwrath | PvP | 59 | 59 | 0 pts | Body Slam |
| Poliwrath | Boss | 89,1 | 80,3 | 10% | Strength |
| Machamp | Boss | 113,7 | 106,9 | 6% | Karate Chop |
| Pinsir | Hunt | 1.847 | 1.299 | 30% | Rock Smash, Strength |
| Pinsir | Boss | 170,1 | 164,9 | 3% | ViceGrip |
| Mega Pinsir | Hunt | 1.699 | 1.365 | 20% | Swords Dance, Strength |
| Mega Pinsir | Boss | 223,8 | 214,7 | 4% | ViceGrip |

### Take Down

| Pokémon | Lista | Com | Sem | Vale | Substituto |
|---|---|---:|---:|---:|---|
| Rapidash | Hunt | 990 | 1.076 | -9% | Tackle |
| Rapidash | Boss | 87,7 | 76,8 | 12% | Fury Attack |
| Rhydon | Hunt | 1.953 | 1.951 | 0% | Megahorn |
| Tauros | Hunt | 1.115 | 1.095 | 2% | Tackle |
| Tauros | PvP | 73,9 | 73,9 | 0 pts | Tackle |
| Tauros | Boss | 157,7 | 155,9 | 1% | Pursuit |
| Flareon | Hunt | 898 | 660 | 27% | Tail Whip |
| Flareon | Boss | 83,3 | 74,9 | 10% | Tail Whip |
| Aerodactyl | Hunt | 1.533 | 1.431 | 7% | Agility |
| Aerodactyl | Boss | 113,9 | 105,7 | 7% | Strength |
| Umbreon | Hunt | 1.192 | 1.192 | 0% | Quick Attack |
| Forretress | Hunt | 500 | 420 | 16% | Tackle |
| Forretress | PvP | 38,7 | 32,2 | 6,5 pts | Tackle |
| Forretress | Boss | 68,5 | 57,9 | 15% | Tackle |
| Dunsparce | Hunt | 360 | 300 | 17% | Defense Curl |
| Dunsparce | PvP | 35,6 | 38,4 | -2,8 pts | Glare |
| Dunsparce | Boss | 57,9 | 40,4 | 30% | Defense Curl |
| Granbull | Hunt | 733 | 733 | 0% | Strength |
| Granbull | Boss | 92,3 | 92,3 | 0% | Tackle |
| Qwilfish | Hunt | 1.199 | 839 | 30% | Tackle, Poison Sting |
| Qwilfish | PvP | 43,7 | 41,9 | 1,8 pts | Poison Sting, Minimize |
| Qwilfish | Boss | 82,2 | 64,8 | 21% | Tackle |
| Heracross | Hunt | 1.465 | 1.349 | 8% | Fury Attack |
| Heracross | PvP | 61,1 | 59,6 | 1,5 pts | Megahorn |
| Piloswine | Hunt | 480 | 360 | 25% | Tackle |
| Piloswine | Boss | 64,5 | 52,1 | 19% | Tackle |
| Donphan | Hunt | 2.229 | 2.213 | 1% | Fury Attack |
| Donphan | Boss | 107,6 | 105,3 | 2% | Horn Attack |
| Stantler | Hunt | 918 | 819 | 11% | Leer |
| Stantler | PvP | 47,7 | 38,9 | 8,8 pts | Tackle, Calm Mind |
| Stantler | Boss | 90,6 | 68,5 | 24% | Leer |
| Swampert | Hunt | 2.523 | 2.523 | 0% | Protect |
| Swampert | Boss | 105,3 | 103,4 | 2% | Dive |
| Mightyena | Hunt | 1.166 | 1.270 | -9% | Play Rough, Thief |
| Mightyena | Boss | 118,4 | 117,3 | 1% | Play Rough |
| Camerupt | Boss | 102,3 | 100,9 | 1% | Rock Slide |
| Altaria | Boss | 91,1 | 85,4 | 6% | Moonblast |
| Relicanth | PvP | 54,3 | 53,4 | 0,9 pts | Dive |
| Relicanth | Boss | 82,8 | 86 | -4% | Dive |
| Metagross | Hunt | 1.723 | 1.611 | 7% | Pursuit |
| Metagross | Boss | 175,1 | 143,4 | 18% | Pursuit |
| Mega Aerodactyl | Hunt | 1.959 | 1.850 | 6% | Agility |
| Mega Aerodactyl | Boss | 140,6 | 138,5 | 1% | Strength, Fly |
| Mega Heracross | Hunt | 1.440 | 1.440 | 0% | Fury Attack |
| Mega Heracross | Boss | 174 | 176 | -1% | Strength |
| Mega Swampert | Hunt | 2.653 | 2.653 | 0% | Rock Smash |
| Mega Swampert | Boss | 143,9 | 138,2 | 4% | Dive |
| Mega Sharpedo | Boss | 171,8 | 169,9 | 1% | Slash |
| Mega Altaria | Boss | 137,5 | 118,1 | 14% | Fury Attack |
| Mega Metagross | Hunt | 2.153 | 2.190 | -2% | Scary Face |

Aprendem e não usam (5): Aggron, Arcanine, Dewgong, Mega Aggron, Sharpedo.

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
| Medicham | Hunt | 1.440 | 759 | 47% | Strength, Meditate |
| Medicham | Boss | 88 | 62,7 | 29% | Strength |
| Mega Medicham | Hunt | 1.089 | 858 | 21% | Meditate |
| Mega Medicham | PvP | 73,7 | 64,3 | 9,4 pts | Detect, Fire Punch, ThunderPunch |
| Mega Medicham | Boss | 134,8 | 93,4 | 31% | ThunderPunch |

### Jump Kick

| Pokémon | Lista | Com | Sem | Vale | Substituto |
|---|---|---:|---:|---:|---|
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
| Venusaur | Hunt | 2.035 | 1.944 | 4% | Growl |
| Exeggutor | Hunt | 2.203 | 1.797 | 18% | Uproar |
| Sunflora | Hunt | 2.122 | 2.122 | 0% | Mega Drain |
| Celebi | Hunt | 1.671 | 898 | 46% | Perish Song, AncientPower |
| Tropius | Hunt | 1.294 | 1.236 | 4% | Magical Leaf |
| Mega Venusaur | Hunt | 2.035 | 1.944 | 4% | Growl |
| Mega Sceptile | Hunt | 2.163 | 2.163 | 0% | Absorb |

Aprendem e não usam (3): Meganium, Sceptile, Victreebel.

### Psycho Boost

Aprendem e não usam (1): Deoxys.

### Superpower

| Pokémon | Lista | Com | Sem | Vale | Substituto |
|---|---|---:|---:|---:|---|
| Regirock | Hunt | 977 | 977 | 0% | Iron Defense |
| Regirock | PvP | 50,2 | 59,5 | -9,3 pts | Iron Defense |
| Regirock | Boss | 34,3 | 68,8 | -101% | Iron Defense |
| Registeel | Hunt | 467 | 852 | -82% | Amnesia |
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
| Slaking | PvP | 84,3 | 82,8 | 1,5 pts | Slash, Play Rough |
| Slaking | Boss | 141,6 | 122,7 | 13% | Scratch |

### Perish Song

| Pokémon | Lista | Com | Sem | Vale | Substituto |
|---|---|---:|---:|---:|---|
| Jynx | Hunt | 2.358 | 2.065 | 12% | Draining Kiss |
| Lapras | Hunt | 2.804 | 2.787 | 1% | Ice Beam |
| Politoed | Hunt | 2.760 | 2.760 | 0% | Belly Drum |
| Misdreavus | Hunt | 540 | 480 | 11% | — |
| Misdreavus | PvP | 18,5 | 17,2 | 1,3 pts | — |
| Misdreavus | Boss | 27,1 | 22,9 | 15% | — |
| Altaria | Hunt | 1.659 | 1.605 | 3% | Sky Attack |

Aprendem e não usam (2): Celebi, Mega Altaria.

### Razor Wind

Aprendem e não usam (1): Shiftry.

### Skull Bash

| Pokémon | Lista | Com | Sem | Vale | Substituto |
|---|---|---:|---:|---:|---|
| Blastoise | Boss | 108,3 | 103,4 | 5% | Water Gun |
| Sharpedo | Hunt | 1.134 | 1.134 | 0% | Take Down |
| Mega Sharpedo | Hunt | 1.847 | 1.527 | 17% | Slash, Waterfall |

### Sky Attack

| Pokémon | Lista | Com | Sem | Vale | Substituto |
|---|---|---:|---:|---:|---|
| Altaria | Boss | 91,1 | 83,1 | 9% | Moonblast |

Aprendem e não usam (1): Mega Altaria.

### SolarBeam

| Pokémon | Lista | Com | Sem | Vale | Substituto |
|---|---|---:|---:|---:|---|
| Venusaur | Hunt | 2.035 | 1.365 | 33% | Growl |
| Venusaur | Boss | 139,4 | 45,5 | 67% | Leaf Storm |
| Exeggutor | Hunt | 2.203 | 1.694 | 23% | Uproar |
| Exeggutor | Boss | 117,6 | 71,9 | 39% | Leaf Storm |
| Meganium | Hunt | 2.431 | 1.928 | 21% | Leaf Storm |
| Meganium | Boss | 90,2 | 85,4 | 5% | Strength |
| Bellossom | Hunt | 2.163 | 1.694 | 22% | Acid |
| Bellossom | Boss | 108,4 | 107,2 | 1% | Absorb |
| Sunflora | Hunt | 2.122 | 1.797 | 15% | Mega Drain |
| Sunflora | PvP | 64,2 | 64,2 | 0 pts | Absorb |
| Sunflora | Boss | 145,6 | 143 | 2% | Absorb |
| Tropius | Hunt | 1.294 | 833 | 36% | Whirlwind |
| Tropius | Boss | 98,4 | 91,7 | 7% | Body Slam |
| Mega Venusaur | Hunt | 2.035 | 1.440 | 29% | Growl |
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
| Rapidash | Hunt | 990 | 878 | 11% | Fury Attack |
| Rapidash | PvP | 47 | 40,9 | 6,1 pts | Tackle, Agility |
| Rapidash | Boss | 87,7 | 86,7 | 1% | Fury Attack |

### Dig

| Pokémon | Lista | Com | Sem | Vale | Substituto |
|---|---|---:|---:|---:|---|
| Dugtrio | Hunt | 2.665 | 2.098 | 21% | Slash |
| Dugtrio | PvP | 32,4 | 26,8 | 5,6 pts | Scratch |
| Dugtrio | Boss | 80,1 | 69,5 | 13% | Scratch |
| Ninjask | PvP | 39,4 | 32,6 | 6,8 pts | Metal Claw, Harden |
| Shedinja | Hunt | 506 | 480 | 5% | Harden |
| Shedinja | PvP | 8,6 | 7,7 | 0,9 pts | False Swipe, Leech Life |
| Shedinja | Boss | 45,1 | 47,8 | -6% | Harden |
| Flygon | Hunt | 1.303 | 936 | 28% | Faint Attack |
| Flygon | PvP | 63,7 | 55,7 | 8 pts | Sand-Attack, Bite |
| Flygon | Boss | 89,8 | 84,8 | 6% | Faint Attack |

### Dive

| Pokémon | Lista | Com | Sem | Vale | Substituto |
|---|---|---:|---:|---:|---|
| Poliwrath | Hunt | 1.635 | 1.599 | 2% | Waterfall |
| Kingler | Hunt | 1.514 | 858 | 43% | Strength |
| Kingler | PvP | 58,3 | 55,4 | 2,9 pts | Stomp |
| Kingler | Boss | 106,4 | 101,3 | 5% | ViceGrip |
| Seaking | Hunt | 897 | 839 | 6% | Fury Attack |
| Gyarados | Hunt | 1.381 | 1.238 | 10% | Thrash, Tackle |
| Kabutops | Hunt | 1.113 | 839 | 25% | Harden |
| Kabutops | PvP | 51,9 | 50 | 1,9 pts | Sand-Attack, Rock Smash |
| Kabutops | Boss | 92,6 | 89,7 | 3% | Harden |
| Feraligatr | Hunt | 1.192 | 779 | 35% | Strength |
| Feraligatr | Boss | 89,9 | 87,1 | 3% | Scratch |
| Quagsire | PvP | 57,9 | 51,8 | 6,1 pts | Tail Whip |
| Qwilfish | Hunt | 1.199 | 918 | 23% | Tackle |
| Qwilfish | PvP | 43,7 | 42 | 1,7 pts | Poison Sting, Minimize |
| Qwilfish | Boss | 82,2 | 68,2 | 17% | Tackle |
| Kingdra | Hunt | 2.508 | 2.513 | -0% | Waterfall, Hydro Pump |
| Crawdaunt | Hunt | 2.093 | 1.308 | 38% | ViceGrip, Knock Off |
| Relicanth | Hunt | 1.049 | 898 | 14% | Take Down |
| Rayquaza | Hunt | 2.340 | 2.036 | 13% | Twister |

Aprendem e não usam (18): Azumarill, Blastoise, Cloyster, Dewgong, Dragonite, Huntail, Lapras, Lugia, Mega Gyarados, Mega Sharpedo, Mega Swampert, Mew, Octillery, Sharpedo, Swampert, Tentacruel, Wailord, Whiscash.

### Fly

| Pokémon | Lista | Com | Sem | Vale | Substituto |
|---|---|---:|---:|---:|---|
| Pidgeot | Hunt | 2.122 | 1.797 | 15% | Agility, Tackle |
| Farfetch'd | Hunt | 1.538 | 1.265 | 18% | False Swipe |
| Farfetch'd | PvP | 36,1 | 31,4 | 4,7 pts | Peck |
| Aerodactyl | Hunt | 1.533 | 1.198 | 22% | Strength |
| Articuno | Hunt | 2.223 | 2.172 | 2% | Gust |
| Dragonite | Hunt | 1.571 | 1.307 | 17% | Agility |
| Dragonite | PvP | 100 | 92,1 | 7,9 pts | Leer, Wing Attack |
| Crobat | Hunt | 1.659 | 1.308 | 21% | Astonish |
| Crobat | Boss | 94,3 | 89,5 | 5% | Leech Life |
| Murkrow | Hunt | 1.121 | 1.076 | 4% | Peck |
| Murkrow | PvP | 26,9 | 23,9 | 3 pts | Peck, Night Shade |
| Murkrow | Boss | 78,4 | 73,8 | 6% | Peck |
| Delibird | Hunt | 400 | 0 | 100% | Present |
| Delibird | PvP | 2,3 | 0 | 2,3 pts | Present |
| Delibird | Boss | 9,4 | 0 | 100% | Present |
| Skarmory | Hunt | 1.327 | 1.017 | 23% | Rock Smash, Steel Wing |
| Skarmory | Boss | 77 | 67 | 13% | Fury Attack |
| Ho-Oh | Hunt | 1.308 | 620 | 53% | Recover |
| Ho-Oh | PvP | 85,6 | 80,7 | 4,9 pts | Whirlwind |
| Ho-Oh | Boss | 82,9 | 78,4 | 5% | Whirlwind |
| Altaria | Hunt | 1.659 | 1.327 | 20% | Sky Attack |
| Salamence | Hunt | 1.250 | 1.036 | 17% | Headbutt |
| Salamence | Boss | 162,5 | 159,2 | 2% | Headbutt |
| Rayquaza | PvP | 100 | 100 | 0 pts | AncientPower, Crunch |
| Mega Aerodactyl | Hunt | 1.959 | 1.396 | 29% | Agility |
| Mega Salamence | Hunt | 1.363 | 1.231 | 10% | Headbutt |
| Mega Salamence | Boss | 180 | 171,9 | 4% | Headbutt |

Aprendem e não usam (9): Dodrio, Fearow, Flygon, Lugia, Mega Altaria, Mega Charizard X, Mew, Swellow, Tropius.
