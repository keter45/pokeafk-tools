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
| Primeape | Boss | 112,6 | 101,5 | 10% | Low Kick, Strength |
| Marowak | Boss | 85,2 | 79,3 | 7% | Bone Club, Double-Edge |
| Tauros | Hunt | 1.115 | 839 | 25% | Strength |
| Tauros | PvP | 73,9 | 64,8 | 9,1 pts | Scary Face, Strength, Tail Whip |
| Tauros | Boss | 157,7 | 133,4 | 15% | Pursuit |
| Gyarados | Boss | 154,5 | 154 | 0% | Waterfall, Strength |
| Ursaring | Hunt | 1.076 | 653 | 39% | Lick |
| Ursaring | PvP | 91,3 | 76,5 | 14,8 pts | Rest |
| Ursaring | Boss | 191 | 113 | 41% | Scratch, Strength |
| Tyranitar | PvP | 79,9 | 76,7 | 3,2 pts | Crunch, Scary Face, Rock Slide |
| Tyranitar | Boss | 134,5 | 126,2 | 6% | Crunch, Rock Slide, Earthquake |
| Spinda | PvP | 41,3 | 27,1 | 14,2 pts | Double-Edge, Strength, Teeter Dance |
| Spinda | Boss | 101,9 | 82,2 | 19% | Double-Edge, Strength |
| Mega Gyarados | PvP | 93,9 | 87,8 | 6,1 pts | Dragon Dance, Dive |
| Mega Tyranitar | PvP | 86,1 | 84,9 | 1,2 pts | Crunch, Rock Slide |
| Mega Tyranitar | Boss | 161,3 | 155,6 | 4% | Crunch, Rock Slide, Earthquake |

## Recarga: 1,5 s sem agir

Depois de acertar, fica 1,5 s sem agir (no PvP, parado e sem desviar). Se errar ou for desviado, não trava.

| Golpe | Poder | Recarga | Preparo | Poder/s | Caça | PvP |
|---|---:|---:|---:|---:|:-:|:-:|
| Hyper Beam | 150 | 10 s | 0,6 s | 13,5 | B | C |

### Hyper Beam

| Pokémon | Lista | Com | Sem | Vale | Substituto |
|---|---|---:|---:|---:|---|
| Octillery | Hunt | 2.831 | 2.831 | 0% | Ice Beam |
| Claydol | Hunt | 938 | 898 | 4% | Strength |
| Claydol | Boss | 61,3 | 59,2 | 3% | Strength, Mud-Slap |
| Regice | Boss | 52,4 | 43,9 | 16% | — |
| Rayquaza | PvP | 100 | 100 | 0 pts | AncientPower |

Aprendem e não usam (2): Exploud, Registeel.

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
| Wigglytuff | Boss | 94,2 | 80,7 | 14% | Strength, Play Rough |
| Golem | Boss | 104,6 | 87,4 | 16% | Strength |
| Marowak | Hunt | 1.156 | 1.150 | 1% | False Swipe |
| Sudowoodo | Hunt | 1.231 | 1.231 | 0% | Faint Attack, Low Kick |
| Sudowoodo | PvP | 32,4 | 30,8 | 1,6 pts | Strength, Rock Throw |
| Sudowoodo | Boss | 76 | 61,3 | 19% | Strength |
| Forretress | Hunt | 500 | 360 | 28% | Tackle |
| Forretress | PvP | 41,1 | 37,9 | 3,2 pts | Rock Smash |
| Forretress | Boss | 68,5 | 47,2 | 31% | Tackle |
| Steelix | Boss | 75,2 | 62,4 | 17% | Crunch |
| Donphan | Boss | 108,4 | 92,2 | 15% | Horn Attack, Take Down |
| Delcatty | PvP | 33,8 | 33,4 | 0,4 pts | Covet, Play Rough |
| Delcatty | Boss | 86,7 | 59,8 | 31% | Faint Attack |
| Aggron | Boss | 105,4 | 99,9 | 5% | Tackle |
| Volbeat | Hunt | 547 | 473 | 14% | — |
| Volbeat | Boss | 70,8 | 56,2 | 21% | — |
| Camerupt | Hunt | 2.480 | 2.446 | 1% | Rock Slide |
| Camerupt | Boss | 103,8 | 92,8 | 11% | Strength, Take Down |
| Spinda | Hunt | 719 | 660 | 8% | Uproar |
| Relicanth | Hunt | 1.049 | 990 | 6% | Tackle |
| Relicanth | PvP | 54,3 | 49 | 5,3 pts | Rest, Harden |
| Relicanth | Boss | 88,2 | 69,5 | 21% | Dive |
| Salamence | Boss | 162,5 | 139,8 | 14% | Headbutt |
| Jirachi | Hunt | 1.746 | 1.746 | 0% | — |
| Jirachi | PvP | 83 | 79,4 | 3,6 pts | Swift, Cosmic Power |
| Jirachi | Boss | 107,8 | 65,2 | 40% | — |
| Mega Steelix | Boss | 104,1 | 86,3 | 17% | Crunch |
| Mega Aggron | Boss | 129,9 | 123,1 | 5% | Tackle |
| Mega Salamence | Boss | 180 | 160,4 | 11% | Headbutt |

Aprendem e não usam (1): Azumarill.

### Submission

| Pokémon | Lista | Com | Sem | Vale | Substituto |
|---|---|---:|---:|---:|---|
| Poliwrath | Hunt | 1.635 | 1.173 | 28% | Waterfall |
| Poliwrath | PvP | 59 | 59 | 0 pts | Body Slam |
| Poliwrath | Boss | 165,2 | 146,1 | 12% | Strength |
| Machamp | Boss | 113,7 | 106,9 | 6% | Karate Chop |
| Pinsir | Hunt | 2.093 | 1.299 | 38% | Rock Smash, Strength |
| Pinsir | Boss | 170,1 | 164,9 | 3% | ViceGrip |
| Mega Pinsir | Hunt | 1.699 | 1.365 | 20% | Swords Dance, Strength |
| Mega Pinsir | Boss | 223,8 | 214,7 | 4% | ViceGrip |

### Take Down

| Pokémon | Lista | Com | Sem | Vale | Substituto |
|---|---|---:|---:|---:|---|
| Rapidash | Hunt | 990 | 1.076 | -9% | Tackle |
| Rapidash | Boss | 87,7 | 76,8 | 12% | Fury Attack |
| Tauros | Hunt | 1.115 | 1.095 | 2% | Tackle |
| Tauros | PvP | 73,9 | 73,9 | 0 pts | Tackle |
| Tauros | Boss | 157,7 | 155,9 | 1% | Pursuit |
| Aerodactyl | Boss | 113,9 | 105,7 | 7% | Strength |
| Umbreon | Hunt | 1.192 | 1.192 | 0% | Quick Attack |
| Forretress | Hunt | 500 | 420 | 16% | Tackle |
| Forretress | Boss | 68,5 | 57,9 | 15% | Tackle |
| Dunsparce | Hunt | 360 | 300 | 17% | — |
| Dunsparce | PvP | 41,7 | 39 | 2,7 pts | Glare |
| Dunsparce | Boss | 57,9 | 40,4 | 30% | — |
| Granbull | Hunt | 733 | 733 | 0% | Strength |
| Granbull | Boss | 92,3 | 92,3 | 0% | Tackle |
| Qwilfish | Hunt | 1.199 | 898 | 25% | — |
| Qwilfish | PvP | 43,7 | 41,9 | 1,8 pts | Poison Sting, Minimize |
| Qwilfish | Boss | 82,2 | 64,8 | 21% | Tackle |
| Heracross | Hunt | 1.616 | 1.520 | 6% | — |
| Heracross | PvP | 61,1 | 59,6 | 1,5 pts | Megahorn |
| Piloswine | Hunt | 480 | 420 | 13% | — |
| Piloswine | Boss | 64,5 | 58,5 | 9% | — |
| Stantler | Hunt | 918 | 819 | 11% | — |
| Stantler | PvP | 47,7 | 38,9 | 8,8 pts | Tackle, Calm Mind |
| Stantler | Boss | 90,6 | 68,5 | 24% | — |
| Swampert | Hunt | 2.523 | 2.523 | 0% | — |
| Swampert | Boss | 105,3 | 103,4 | 2% | Dive |
| Mightyena | Hunt | 1.166 | 1.270 | -9% | Play Rough, Thief |
| Mightyena | Boss | 118,4 | 117,3 | 1% | Play Rough |
| Altaria | Boss | 91,1 | 85,4 | 6% | Moonblast |
| Relicanth | PvP | 54,3 | 53,4 | 0,9 pts | Dive |
| Relicanth | Boss | 88,2 | 86 | 2% | Dive, Rock Tomb |
| Mega Aerodactyl | Boss | 140,6 | 138,5 | 1% | Strength, Fly |
| Mega Heracross | Boss | 177,7 | 176 | 1% | Horn Attack, Strength |
| Mega Swampert | Hunt | 2.722 | 2.726 | -0% | Rock Smash |
| Mega Swampert | Boss | 143,9 | 138,2 | 4% | Dive |
| Mega Sharpedo | Boss | 171,8 | 169,9 | 1% | Slash |
| Mega Altaria | Boss | 137,5 | 118,1 | 14% | Fury Attack |
| Mega Metagross | Hunt | 2.153 | 2.190 | -2% | Scary Face |

Aprendem e não usam (10): Aggron, Arcanine, Camerupt, Dewgong, Donphan, Flareon, Mega Aggron, Metagross, Rhydon, Sharpedo.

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
| Mega Medicham | Hunt | 1.569 | 699 | 55% | Fire Punch, Ice Punch, ThunderPunch |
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
| Venusaur | Hunt | 2.035 | 1.944 | 4% | — |
| Exeggutor | Hunt | 2.203 | 1.944 | 12% | Uproar |
| Celebi | Hunt | 1.671 | 898 | 46% | Perish Song, AncientPower |
| Mega Venusaur | Hunt | 2.035 | 1.944 | 4% | — |
| Mega Sceptile | Hunt | 2.163 | 2.163 | 0% | Absorb |

Aprendem e não usam (5): Meganium, Sceptile, Sunflora, Tropius, Victreebel.

### Psycho Boost

Aprendem e não usam (1): Deoxys.

### Superpower

Aprendem e não usam (2): Regirock, Registeel.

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
| Jynx | Hunt | 2.358 | 2.203 | 7% | — |
| Lapras | Hunt | 2.804 | 2.807 | -0% | — |
| Politoed | Hunt | 2.760 | 2.760 | 0% | Belly Drum |
| Misdreavus | Hunt | 540 | 480 | 11% | — |
| Misdreavus | PvP | 18,5 | 17,6 | 0,9 pts | — |
| Misdreavus | Boss | 27,1 | 22,9 | 15% | — |
| Altaria | Hunt | 1.659 | 1.641 | 1% | — |

Aprendem e não usam (2): Celebi, Mega Altaria.

### Razor Wind

Aprendem e não usam (1): Shiftry.

### Skull Bash

| Pokémon | Lista | Com | Sem | Vale | Substituto |
|---|---|---:|---:|---:|---|
| Blastoise | Boss | 108,3 | 103,4 | 5% | Water Gun |
| Mega Sharpedo | Hunt | 1.847 | 1.527 | 17% | Slash, Waterfall |

Aprendem e não usam (1): Sharpedo.

### Sky Attack

| Pokémon | Lista | Com | Sem | Vale | Substituto |
|---|---|---:|---:|---:|---|
| Altaria | Boss | 91,1 | 83,1 | 9% | Moonblast |

Aprendem e não usam (1): Mega Altaria.

### SolarBeam

| Pokémon | Lista | Com | Sem | Vale | Substituto |
|---|---|---:|---:|---:|---|
| Venusaur | Hunt | 2.035 | 1.365 | 33% | — |
| Venusaur | Boss | 139,4 | 95 | 32% | — |
| Exeggutor | Hunt | 2.203 | 1.694 | 23% | Uproar |
| Exeggutor | Boss | 117,6 | 84,4 | 28% | — |
| Meganium | Hunt | 2.431 | 2.228 | 8% | Leaf Storm |
| Meganium | Boss | 90,2 | 85,4 | 5% | Strength |
| Bellossom | Hunt | 2.163 | 1.694 | 22% | Acid |
| Bellossom | Boss | 108,4 | 107,2 | 1% | Absorb |
| Sunflora | Hunt | 2.241 | 1.797 | 20% | Leaf Storm, Mega Drain |
| Sunflora | PvP | 64,2 | 64,2 | 0 pts | Absorb |
| Sunflora | Boss | 145,6 | 143 | 2% | Absorb |
| Tropius | Hunt | 1.329 | 859 | 35% | Leaf Storm |
| Tropius | Boss | 98,4 | 91,7 | 7% | Body Slam |
| Mega Venusaur | Hunt | 2.035 | 1.440 | 29% | — |
| Mega Venusaur | Boss | 165,3 | 112,6 | 32% | — |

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
| Dugtrio | Hunt | 2.719 | 2.174 | 20% | Sand Tomb |
| Dugtrio | PvP | 32,4 | 32,3 | 0,1 pts | — |
| Dugtrio | Boss | 80,1 | 73,8 | 8% | — |
| Ninjask | PvP | 39,4 | 32,6 | 6,8 pts | Metal Claw, Harden |
| Shedinja | Hunt | 506 | 480 | 5% | — |
| Shedinja | PvP | 8,6 | 7,7 | 0,9 pts | False Swipe, Leech Life |
| Flygon | Hunt | 1.303 | 936 | 28% | Faint Attack |
| Flygon | PvP | 63,7 | 55,7 | 8 pts | Sand-Attack, Bite |
| Flygon | Boss | 89,8 | 84,8 | 6% | Faint Attack |

### Dive

| Pokémon | Lista | Com | Sem | Vale | Substituto |
|---|---|---:|---:|---:|---|
| Poliwrath | Hunt | 1.635 | 1.599 | 2% | Waterfall |
| Kingler | Hunt | 1.659 | 858 | 48% | ViceGrip, Strength |
| Kingler | PvP | 58,3 | 55,4 | 2,9 pts | Stomp |
| Kingler | Boss | 106,4 | 101,3 | 5% | ViceGrip |
| Seaking | Hunt | 1.035 | 839 | 19% | Peck, Fury Attack |
| Gyarados | Hunt | 1.198 | 1.365 | -14% | Thrash |
| Kabutops | Hunt | 1.171 | 839 | 28% | Scratch |
| Kabutops | PvP | 51,9 | 50 | 1,9 pts | Sand-Attack, Rock Smash |
| Kabutops | Boss | 92,6 | 89,7 | 3% | — |
| Feraligatr | Hunt | 1.035 | 898 | 13% | Strength |
| Feraligatr | Boss | 89,9 | 87,1 | 3% | Scratch |
| Quagsire | PvP | 57,9 | 51,8 | 6,1 pts | Tail Whip |
| Qwilfish | Hunt | 1.199 | 970 | 19% | — |
| Qwilfish | PvP | 43,7 | 42 | 1,7 pts | Poison Sting, Minimize |
| Qwilfish | Boss | 82,2 | 74,5 | 9% | — |
| Kingdra | Hunt | 2.508 | 2.514 | -0% | Waterfall, Hydro Pump |
| Crawdaunt | Hunt | 2.093 | 1.659 | 21% | — |
| Relicanth | Hunt | 1.049 | 898 | 14% | Take Down |
| Rayquaza | Hunt | 2.340 | 2.036 | 13% | Twister |

Aprendem e não usam (18): Azumarill, Blastoise, Cloyster, Dewgong, Dragonite, Huntail, Lapras, Lugia, Mega Gyarados, Mega Sharpedo, Mega Swampert, Mew, Octillery, Sharpedo, Swampert, Tentacruel, Wailord, Whiscash.

### Fly

| Pokémon | Lista | Com | Sem | Vale | Substituto |
|---|---|---:|---:|---:|---|
| Pidgeot | Hunt | 2.122 | 1.797 | 15% | Agility, Tackle |
| Farfetch'd | Hunt | 1.538 | 1.265 | 18% | False Swipe |
| Farfetch'd | PvP | 36,1 | 31,4 | 4,7 pts | Peck |
| Aerodactyl | Hunt | 1.462 | 1.218 | 17% | Take Down, Strength |
| Articuno | Hunt | 2.223 | 2.172 | 2% | Gust |
| Dragonite | Hunt | 1.665 | 1.307 | 22% | Outrage, Agility |
| Dragonite | PvP | 100 | 92,1 | 7,9 pts | Leer, Wing Attack |
| Crobat | Hunt | 1.577 | 1.308 | 17% | Bite, Astonish |
| Crobat | Boss | 94,3 | 89,5 | 5% | Leech Life |
| Murkrow | Hunt | 1.121 | 1.076 | 4% | Peck |
| Murkrow | PvP | 31,5 | 23,9 | 7,6 pts | Peck, Pursuit, Night Shade |
| Murkrow | Boss | 78,4 | 73,8 | 6% | Peck |
| Delibird | Hunt | 400 | 0 | 100% | Present |
| Delibird | PvP | 2,3 | 0 | 2,3 pts | Present |
| Delibird | Boss | 9,4 | 0 | 100% | Present |
| Skarmory | Hunt | 1.327 | 1.076 | 19% | Rock Smash |
| Skarmory | Boss | 77 | 73,1 | 5% | — |
| Ho-Oh | Hunt | 1.308 | 620 | 53% | — |
| Ho-Oh | PvP | 85,6 | 80,7 | 4,9 pts | Whirlwind |
| Ho-Oh | Boss | 82,9 | 78,4 | 5% | Whirlwind |
| Altaria | Hunt | 1.659 | 1.421 | 14% | Sky Attack |
| Salamence | Hunt | 1.250 | 1.036 | 17% | Headbutt |
| Salamence | Boss | 162,5 | 159,2 | 2% | Headbutt |
| Rayquaza | PvP | 100 | 100 | 0 pts | AncientPower, Crunch |
| Mega Aerodactyl | Hunt | 1.891 | 1.396 | 26% | Bite, Take Down, Agility |
| Mega Salamence | Hunt | 1.363 | 1.231 | 10% | Headbutt |
| Mega Salamence | Boss | 180 | 178,3 | 1% | — |

Aprendem e não usam (9): Dodrio, Fearow, Flygon, Lugia, Mega Altaria, Mega Charizard X, Mew, Swellow, Tropius.
