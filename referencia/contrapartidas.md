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
| Dragonite | PvE | 177,7 | 116,5 | 34% | Strength, Agility |
| Dragonite | PvP | 100 | 75,3 | 24,7 pts | Thunder Wave, Agility |
| Rayquaza | PvE | 287 | 238,2 | 17% | Surf, Strength |
| Rayquaza | PvP | 100 | 85,8 | 14,2 pts | Dragon Dance, Crunch, Rest, Waterfall |

### Petal Dance

| Pokémon | Lista | Com | Sem | Vale | Substituto |
|---|---|---:|---:|---:|---|
| Vileplume | PvE | 116,9 | 90,5 | 23% | Mega Drain |
| Vileplume | PvP | 74,8 | 66,4 | 8,4 pts | Energy Ball |
| Bellossom | PvE | 124,3 | 116,4 | 6% | Magical Leaf |
| Bellossom | PvP | 75,9 | 65,6 | 10,3 pts | Moonblast, Sleep Powder, Magical Leaf |
| Sunflora | PvE | 171,6 | 168 | 2% | Energy Ball |
| Sunflora | PvP | 64,2 | 52,8 | 11,4 pts | Giga Drain, Growth, Synthesis |
| Roselia | PvE | 155,9 | 125,6 | 19% | Energy Ball, Giga Drain |
| Roselia | PvP | 64,3 | 46 | 18,3 pts | Energy Ball, Magical Leaf, Growth |

### Thrash

| Pokémon | Lista | Com | Sem | Vale | Substituto |
|---|---|---:|---:|---:|---|
| Nidoking | PvE | 112,2 | 104,2 | 7% | Strength |
| Nidoking | PvP | 49,1 | 48,7 | 0,4 pts | Leer, Strength, Surf |
| Primeape | PvE | 119,7 | 110,2 | 8% | Strength |
| Primeape | PvP | 75,4 | 48,3 | 27,1 pts | Karate Chop, Strength |
| Marowak | PvE | 84,8 | 79,3 | 6% | Bone Club, Bone Rush |
| Tauros | PvE | 160,8 | 133,4 | 17% | Pursuit |
| Tauros | PvP | 73,9 | 64,8 | 9,1 pts | Scary Face, Strength, Tail Whip |
| Gyarados | PvE | 161 | 156,1 | 3% | Waterfall, Strength |
| Ursaring | PvE | 194,5 | 114,7 | 41% | Scratch, Strength |
| Ursaring | PvP | 91,3 | 76,5 | 14,8 pts | Rest |
| Tyranitar | PvP | 79,9 | 76,7 | 3,2 pts | Scary Face, Earthquake |
| Spinda | PvE | 104,2 | 82,6 | 21% | Dizzy Punch |
| Spinda | PvP | 41,3 | 27,1 | 14,2 pts | Strength, Teeter Dance |
| Mega Gyarados | PvP | 93,9 | 87,8 | 6,1 pts | Dragon Dance, Dive |
| Mega Tyranitar | PvP | 85,8 | 84,9 | 0,9 pts | Bite |

## Recarga: 1,5 s sem agir

Depois de acertar, fica 1,5 s sem agir (no PvP, parado e sem desviar). Se errar ou for desviado, não trava.

| Golpe | Poder | Recarga | Preparo | Poder/s | Caça | PvP |
|---|---:|---:|---:|---:|:-:|:-:|
| Hyper Beam | 150 | 10 s | 0,6 s | 13,5 | B | C |

### Hyper Beam

| Pokémon | Lista | Com | Sem | Vale | Substituto |
|---|---|---:|---:|---:|---|
| Octillery | PvP | 57,8 | 57,6 | 0,2 pts | Ice Beam |
| Claydol | PvE | 86,3 | 73,5 | 15% | Rock Tomb |
| Regice | PvE | 78,1 | 62,9 | 19% | — |
| Rayquaza | PvP | 100 | 100 | 0 pts | Crunch |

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
| Wigglytuff | PvE | 110,9 | 104,7 | 6% | Disarming Voice |
| Golem | PvE | 145,3 | 122,9 | 15% | Tackle |
| Marowak | PvE | 84,8 | 84,8 | 0% | Bone Rush |
| Sudowoodo | PvE | 82,3 | 68,3 | 17% | Strength |
| Sudowoodo | PvP | 32,4 | 30,8 | 1,6 pts | Strength, Rock Throw |
| Forretress | PvE | 69,6 | 48,4 | 30% | Rapid Spin |
| Forretress | PvP | 38,7 | 35,5 | 3,2 pts | Tackle |
| Steelix | PvE | 75,3 | 62,7 | 17% | Rock Throw |
| Steelix | PvP | 63,4 | 63,4 | 0 pts | Slam |
| Donphan | PvE | 149,1 | 129,2 | 13% | Fury Attack |
| Delcatty | PvE | 88,2 | 60,6 | 31% | Faint Attack |
| Delcatty | PvP | 33,8 | 33,4 | 0,4 pts | Covet, Play Rough |
| Aggron | PvE | 113,5 | 107,3 | 5% | Headbutt |
| Volbeat | PvE | 70,8 | 56,8 | 20% | — |
| Camerupt | PvE | 192,5 | 177,6 | 8% | Take Down |
| Spinda | PvE | 104,2 | 103,7 | 0% | Dizzy Punch |
| Spinda | PvP | 41,3 | 41,3 | 0 pts | Uproar |
| Relicanth | PvE | 92 | 70,8 | 23% | Take Down, Tackle |
| Relicanth | PvP | 54,3 | 49 | 5,3 pts | Rest, Harden |
| Salamence | PvE | 160,7 | 147,8 | 8% | Headbutt |
| Jirachi | PvE | 149 | 105,8 | 29% | — |
| Jirachi | PvP | 83 | 79,4 | 3,6 pts | Swift, Cosmic Power |
| Mega Steelix | PvE | 104,2 | 86,7 | 17% | Rock Throw |
| Mega Steelix | PvP | 80,9 | 80,9 | 0 pts | Slam |
| Mega Aggron | PvE | 139,9 | 132,2 | 6% | Headbutt |
| Mega Salamence | PvE | 187 | 166,7 | 11% | Headbutt |

Aprendem e não usam (1): Azumarill.

### Submission

| Pokémon | Lista | Com | Sem | Vale | Substituto |
|---|---|---:|---:|---:|---|
| Poliwrath | PvE | 166 | 146,1 | 12% | Strength |
| Poliwrath | PvP | 59 | 59 | 0 pts | Body Slam |
| Machamp | PvE | 124,5 | 117,8 | 5% | Karate Chop |

Aprendem e não usam (2): Mega Pinsir, Pinsir.

### Take Down

| Pokémon | Lista | Com | Sem | Vale | Substituto |
|---|---|---:|---:|---:|---|
| Rapidash | PvE | 115,6 | 109 | 6% | Fury Attack |
| Tauros | PvE | 160,8 | 160,8 | 0% | Pursuit |
| Tauros | PvP | 73,9 | 73,9 | 0 pts | Tackle |
| Flareon | PvE | 84,3 | 75,7 | 10% | — |
| Aerodactyl | PvE | 113,9 | 111,9 | 2% | Strength, Fly |
| Umbreon | PvE | 77,5 | 77,5 | 0% | Pursuit |
| Forretress | PvE | 69,6 | 59,5 | 15% | Rapid Spin |
| Forretress | PvP | 38,7 | 36,6 | 2,1 pts | Rock Smash, Tackle |
| Dunsparce | PvE | 57,9 | 40,4 | 30% | — |
| Dunsparce | PvP | 41 | 39 | 2 pts | Pursuit |
| Granbull | PvE | 92,3 | 92,3 | 0% | Bite |
| Qwilfish | PvE | 99,2 | 70 | 29% | Tackle |
| Qwilfish | PvP | 43,7 | 41,9 | 1,8 pts | Poison Sting, Minimize |
| Heracross | PvE | 134,1 | 131,7 | 2% | Horn Attack |
| Heracross | PvP | 61,1 | 59,6 | 1,5 pts | Megahorn |
| Piloswine | PvE | 65,4 | 53,2 | 19% | Tackle |
| Donphan | PvE | 149,1 | 143,1 | 4% | Fury Attack |
| Stantler | PvE | 129,2 | 107,1 | 17% | — |
| Stantler | PvP | 47,7 | 38,9 | 8,8 pts | Tackle, Calm Mind |
| Mightyena | PvE | 118,8 | 117,3 | 1% | Play Rough |
| Aggron | PvE | 113,5 | 113,5 | 0% | Headbutt |
| Relicanth | PvP | 54,3 | 53,4 | 0,9 pts | Dive |
| Mega Aerodactyl | PvE | 148,6 | 147,1 | 1% | Strength |
| Mega Swampert | PvE | 201,3 | 199,6 | 1% | Strength |
| Mega Aggron | PvE | 139,9 | 139,9 | 0% | Headbutt |
| Mega Sharpedo | PvE | 173,4 | 169,6 | 2% | Skull Bash |
| Mega Altaria | PvE | 158,4 | 145 | 8% | Disarming Voice |
| Mega Metagross | PvE | 230,7 | 230,7 | 0% | Pursuit |

Aprendem e não usam (9): Altaria, Arcanine, Camerupt, Dewgong, Mega Heracross, Metagross, Rhydon, Sharpedo, Swampert.

## Erro custa vida

Se errar (precisão ou desvio no PvP), perde 12,5% da vida máxima.

| Golpe | Poder | Recarga | Preparo | Poder/s | Caça | PvP |
|---|---:|---:|---:|---:|:-:|:-:|
| Hi Jump Kick | 85 | 2,1 s | 0,3 s | 36,4 | A | S |
| Jump Kick | 70 | 1,8 s | 0,3 s | 36,9 | A | S |

### Hi Jump Kick

| Pokémon | Lista | Com | Sem | Vale | Substituto |
|---|---|---:|---:|---:|---|
| Hitmonlee | PvE | 190,3 | 174 | 9% | Double Kick |
| Medicham | PvE | 89,1 | 61,3 | 31% | ThunderPunch |
| Mega Medicham | PvE | 135,4 | 96,7 | 29% | Strength, ThunderPunch |
| Mega Medicham | PvP | 73,7 | 64,3 | 9,4 pts | Detect, Fire Punch, ThunderPunch |

### Jump Kick

| Pokémon | Lista | Com | Sem | Vale | Substituto |
|---|---|---:|---:|---:|---|
| Hitmonlee | PvE | 190,3 | 188,8 | 1% | Rolling Kick |
| Hitmonlee | PvP | 58 | 57,4 | 0,6 pts | Tackle, Rolling Kick, Mega Kick |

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
| Venusaur | PvE | 186,1 | 179,8 | 3% | Energy Ball |
| Victreebel | PvE | 345,3 | 178,5 | 48% | Energy Ball |
| Meganium | PvE | 128,2 | 123 | 4% | Energy Ball, Cut |
| Sunflora | PvE | 171,6 | 171,6 | 0% | Energy Ball |
| Sunflora | PvP | 64,2 | 64,2 | 0 pts | Giga Drain |
| Tropius | PvE | 232,1 | 141,2 | 39% | SolarBeam |
| Mega Venusaur | PvE | 220,6 | 213,1 | 3% | Energy Ball |

Aprendem e não usam (4): Celebi, Exeggutor, Mega Sceptile, Sceptile.

### Psycho Boost

Aprendem e não usam (1): Deoxys.

### Superpower

| Pokémon | Lista | Com | Sem | Vale | Substituto |
|---|---|---:|---:|---:|---|
| Regirock | PvE | 70,4 | 70,4 | 0% | — |
| Regirock | PvP | 57 | 59,5 | -2,5 pts | Iron Defense |
| Registeel | PvE | 72,6 | 72,6 | 0% | Hyper Beam |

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
| Slaking | PvE | 142,6 | 124,6 | 13% | Scratch |
| Slaking | PvP | 84,3 | 82,8 | 1,5 pts | Slash, Play Rough |

### Perish Song

| Pokémon | Lista | Com | Sem | Vale | Substituto |
|---|---|---:|---:|---:|---|
| Misdreavus | PvE | 43,8 | 34,3 | 22% | — |
| Misdreavus | PvP | 18,5 | 17,6 | 0,9 pts | — |

Aprendem e não usam (6): Altaria, Celebi, Jynx, Lapras, Mega Altaria, Politoed.

### Razor Wind

| Pokémon | Lista | Com | Sem | Vale | Substituto |
|---|---|---:|---:|---:|---|
| Shiftry | PvE | 139,1 | 133,1 | 4% | Extrasensory |

### Skull Bash

Aprendem e não usam (3): Blastoise, Mega Sharpedo, Sharpedo.

### Sky Attack

| Pokémon | Lista | Com | Sem | Vale | Substituto |
|---|---|---:|---:|---:|---|
| Altaria | PvE | 98,2 | 95,2 | 3% | Moonblast, Take Down |

Aprendem e não usam (1): Mega Altaria.

### SolarBeam

| Pokémon | Lista | Com | Sem | Vale | Substituto |
|---|---|---:|---:|---:|---|
| Venusaur | PvE | 186,1 | 153,5 | 18% | Energy Ball |
| Exeggutor | PvE | 147,9 | 98,8 | 33% | Leaf Storm |
| Meganium | PvE | 128,2 | 112,1 | 13% | Energy Ball |
| Bellossom | PvE | 124,3 | 107,1 | 14% | Magical Leaf |
| Bellossom | PvP | 75,9 | 75,9 | 0 pts | Moonblast |
| Sunflora | PvE | 171,6 | 148,4 | 14% | Mega Drain |
| Sunflora | PvP | 64,2 | 64,2 | 0 pts | Giga Drain |
| Mega Venusaur | PvE | 220,6 | 181,9 | 18% | Energy Ball |

Aprendem e não usam (1): Tropius.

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
| Rapidash | PvE | 115,6 | 115,6 | 0% | Fury Attack |
| Rapidash | PvP | 47 | 40,9 | 6,1 pts | Tackle, Agility |

### Dig

| Pokémon | Lista | Com | Sem | Vale | Substituto |
|---|---|---:|---:|---:|---|
| Dugtrio | PvE | 117,3 | 102,5 | 13% | Sand Tomb |
| Dugtrio | PvP | 32,4 | 32,3 | 0,1 pts | Scratch |
| Ninjask | PvE | 155,3 | 148,3 | 5% | Cut |
| Ninjask | PvP | 39,4 | 32,6 | 6,8 pts | Metal Claw, Harden |
| Shedinja | PvE | 52,9 | 45 | 15% | False Swipe |
| Shedinja | PvP | 8,6 | 7,7 | 0,9 pts | Scratch |
| Flygon | PvE | 99,8 | 89,6 | 10% | Fly |
| Flygon | PvP | 63,7 | 55,7 | 8 pts | Sand-Attack, Bite |

### Dive

| Pokémon | Lista | Com | Sem | Vale | Substituto |
|---|---|---:|---:|---:|---|
| Cloyster | PvE | 173 | 162,6 | 6% | Spike Cannon |
| Kingler | PvE | 134,4 | 129,6 | 4% | Strength |
| Kingler | PvP | 58,3 | 55,4 | 2,9 pts | Stomp |
| Seaking | PvE | 79 | 75,6 | 4% | Peck |
| Kabutops | PvE | 99 | 91 | 8% | — |
| Kabutops | PvP | 51,9 | 50 | 1,9 pts | Sand-Attack, Rock Smash |
| Feraligatr | PvE | 94,5 | 87,1 | 8% | Scratch |
| Quagsire | PvE | 108 | 107,9 | 0% | Strength |
| Quagsire | PvP | 57,9 | 51,8 | 6,1 pts | Tail Whip |
| Qwilfish | PvE | 99,2 | 69,8 | 30% | Tackle |
| Qwilfish | PvP | 43,7 | 42 | 1,7 pts | Poison Sting, Minimize |
| Swampert | PvE | 150,8 | 148 | 2% | Take Down |
| Whiscash | PvE | 164,3 | 158,3 | 4% | Water Gun |
| Relicanth | PvE | 92 | 85,7 | 7% | Take Down |
| Mega Swampert | PvE | 201,3 | 198,3 | 1% | Strength |

Aprendem e não usam (19): Azumarill, Blastoise, Crawdaunt, Dewgong, Dragonite, Gyarados, Huntail, Kingdra, Lapras, Lugia, Mega Gyarados, Mega Sharpedo, Mew, Octillery, Poliwrath, Rayquaza, Sharpedo, Tentacruel, Wailord.

### Fly

| Pokémon | Lista | Com | Sem | Vale | Substituto |
|---|---|---:|---:|---:|---|
| Farfetch'd | PvP | 36,1 | 31,4 | 4,7 pts | Peck |
| Crobat | PvE | 99,3 | 90,5 | 9% | Astonish |
| Murkrow | PvE | 83,3 | 74,4 | 11% | Astonish |
| Delibird | PvE | 13,4 | 0 | 100% | Present |
| Delibird | PvP | 2,3 | 0 | 2,3 pts | Present |
| Skarmory | PvE | 81,4 | 73,4 | 10% | Fury Attack |
| Ho-Oh | PvE | 99,3 | 87,4 | 12% | Sunny Day |
| Ho-Oh | PvP | 85,6 | 80,7 | 4,9 pts | Whirlwind |
| Salamence | PvE | 160,7 | 160,7 | 0% | Headbutt |
| Rayquaza | PvE | 287 | 286,8 | 0% | AncientPower |
| Rayquaza | PvP | 100 | 100 | 0 pts | Crunch |
| Mega Aerodactyl | PvE | 148,6 | 141,3 | 5% | Agility |
| Mega Salamence | PvE | 187 | 180 | 4% | Headbutt |

Aprendem e não usam (14): Aerodactyl, Altaria, Articuno, Dodrio, Dragonite, Fearow, Flygon, Lugia, Mega Altaria, Mega Charizard X, Mew, Pidgeot, Swellow, Tropius.
