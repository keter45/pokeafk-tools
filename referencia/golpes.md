# Golpes por forma

Gerado por `build-reference.mjs` a partir de `pokepedia-data.json` (442 golpes de nível, HM e TM). Não edite à mão.

- **Recarga**: espera do próprio golpe. A espera real é o maior entre ela, o intervalo do Pokémon (pela Velocidade) e o preparo.
- **Preparo**: tempo até o golpe sair (cast + duração dos acertos). Na caça só atrasa; no PvP dá tempo de desviar.
- **Alcance / Raio**: em quadrados (1 passo = 1 quadrado).
- **Alvos na caça**: quantos do bando de 3 a forma alcança, em média; **Dano na caça**: dano total em relação a um alvo (75% em cada com 2 ou mais).
- **Desvio PvP**: chance estimada de o alvo sair da marca a tempo (só formas que marcam o chão; corpo a corpo e "segue o alvo" nunca).
- **Poder/s**: poder × acertos × precisão ÷ max(1,2 s, recarga, preparo + travamento). Só para comparar golpes; não conta atributos, mesmo tipo nem área. Thrash e parecidos perdem ~18–20% pela confusão; Focus Punch conta só as vezes que acerta.
- **Caça / PvP**: letra por percentil entre os golpes com nota (mesmos cortes das espécies: S = 8% melhores). Caça = poder/s × dano na caça; PvP = poder/s × (1 − desvio) × bônus de alcance. Dano fixo, poder variável e Dream Eater ficam sem nota. Mesmas regras da aba Golpes da página (`moves-info.mjs`).
- **Descrição do jogo**: o texto do cartão do golpe, gerado como o jogo gera (`describeMove`).
- **Origem**: nível (quantas espécies aprendem), HM (Loja de Celadon) ou TM (TM Box; entra só na lista com TMs).

## Cone (à frente do usuário) (55)

| Golpe | Tipo | Cat. | Poder | Prec. | Recarga | Preparo | Alcance | Raio | Alvos na caça | Dano na caça | Desvio PvP | Poder/s | Caça | PvP | Origem | Descrição do jogo |
|---|---|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|:-:|:-:|---|---|
| Flamethrower | fire | Especial | 95 | 100% | 4 s | 0,3 s | 4 | 4 | 3 | 225% | — | 23,8 | S | B | nível (23) + TM | 10% de chance de queimar o alvo por 8 s: perde vida aos poucos e bate mais fraco. |
| Surf | water | Especial | 95 | 100% | 4 s | 0,3 s | 4 | 4 | 3 | 225% | — | 23,8 | S | B | nível (2) + HM |  |
| Heat Wave | fire | Especial | 100 | 90% | 6 s | 0,5 s | 4 | 4 | 3 | 225% | — | 15,8 | S | B | nível (5) | 10% de chance de queimar o alvo por 8 s: perde vida aos poucos e bate mais fraco. |
| Bug Buzz | bug | Especial | 90 | 100% | 6 s | 0,3 s | 4 | 4 | 3 | 225% | — | 15 | S | C | nível (13) + TM | 10% de chance de baixar a DEF. ESP. do alvo por 10 s. |
| Hyper Voice | normal | Especial | 90 | 100% | 6 s | 0,3 s | 4 | 4 | 3 | 225% | — | 15 | S | C | nível (9) |  |
| Overheat | fire | Especial | 140 | 90% | 12 s | 0,5 s | 4 | 4 | 3 | 225% | — | 8,6 | S | D | TM | Baixa muito o AT. ESP. do seu Pokémon por 10 s. |
| Muddy Water | water | Especial | 95 | 85% | 6 s | 0,3 s | 4 | 4 | 3 | 225% | — | 14,6 | S | C | nível (4) + TM | 30% de chance de baixar a PRECISÃO do alvo por 10 s. |
| Razor Wind | normal | Especial | 80 | 100% | 6 s | 1,2 s | 4 | 4 | 3 | 225% | 70% | 14,1 | A | D | nível (6) | Mais chance de acerto crítico. Demora 1,2 s para sair. |
| Leaf Storm | grass | Especial | 130 | 90% | 12 s | 0,5 s | 6 | 6 | 3 | 225% | — | 8 | A | D | nível (14) | Baixa muito o AT. ESP. do seu Pokémon por 6 s. |
| Air Cutter | flying | Especial | 55 | 95% | 2,4 s | 0,3 s | 3 | 3 | 3 | 225% | — | 23,7 | A | B | nível (5) | Mais chance de acerto crítico. |
| Razor Leaf | grass | Físico | 55 | 95% | 2,4 s | 0,3 s | 3 | 3 | 3 | 225% | — | 23,7 | A | B | nível (19) + TM | Mais chance de acerto crítico. |
| DragonBreath | dragon | Especial | 60 | 100% | 3 s | 0,3 s | 3 | 3 | 3 | 225% | — | 20 | A | B | nível (13) | 30% de chance de paralisar o alvo por 6 s: mais lento, e 1 em cada 4 golpes dele falha. |
| Dragon Pulse | dragon | Especial | 90 | 100% | 6 s | 0,3 s | 5 | 5 | 2,67 | 200% | — | 15 | A | C | nível (9) + TM |  |
| Gust | flying | Especial | 40 | 100% | 1,7 s | 0,3 s | 3 | 3 | 3 | 225% | — | 23,5 | A | B | nível (20) + TM | Acerta até quem está no meio de um salto. |
| Power Gem | rock | Especial | 70 | 100% | 6 s | 0,3 s | 6 | 6 | 3 | 225% | — | 11,7 | A | C | nível (16) |  |
| Wood Hammer | grass | Físico | 120 | 100% | 6 s | 0,5 s | 3 | 3 | 2 | 150% | 14% | 20 | A | C | nível (5) + TM | O seu Pokémon perde 1/3 do dano que causar. |
| Fairy Wind | fairy | Especial | 40 | 100% | 2 s | 0,3 s | 3 | 3 | 3 | 225% | — | 20 | A | B | nível (5) |  |
| Avalanche | ice | Físico | 60 | 100% | 6 s | 0,9 s | 4 | 4 | 3 | 225% | 70% | 10 | A | D | nível (2) + TM | A neve desce em 4 fileiras, uma depois da outra. Cada inimigo só leva a avalanche uma vez. |
| Icy Wind | ice | Especial | 55 | 95% | 4 s | 0,3 s | 3 | 3 | 3 | 225% | — | 13,4 | A | C | nível (13) | Baixa a VELOCIDADE do alvo por 10 s. |
| Pin Missile | bug | Físico | 14×3 | 85% | 3 s | 0,3 s | 5 | 5 | 3 | 225% | — | 13 | A | C | nível (10) | Espalha agulhas num leque de até 5 passos à frente. Acerta de 2 a 5 vezes seguidas. |
| Chatter | flying | Especial | 60 | 100% | 6 s | 0,3 s | 3 | 3 | 3 | 225% | — | 10 | A | C | nível (1) | 30% de chance de confundir o alvo por 4 s: às vezes ele bate em si mesmo. |
| Dragon Rush | dragon | Físico | 100 | 75% | 6 s | 0,5 s | 7 | 7 | 3 | 225% | 14% | 10,9 | B | C | nível (7) + TM | Corre pelo cabo do martelo e para antes da cabeça: quem está no cabo toma metade do dano; a cabeça, no fim, dá o dano todo. 20% de chance de fazer o alvo recuar: o próximo golpe dele atrasa, e o que ele preparava se perde. |
| Powder Snow | ice | Especial | 40 | 100% | 2,4 s | 0,3 s | 3 | 3 | 3 | 225% | — | 16,7 | B | B | nível (15) + TM | 10% de chance de congelar o alvo por 2 s (um golpe de FOGO descongela). |
| ViceGrip | normal | Físico | 55 | 100% | 2,1 s | 0,3 s | 2 | 2 | 2,17 | 163% | — | 26,2 | B | A | nível (6) | As pinças se fecham sobre os inimigos num cone de 2 passos à frente. |
| Aqua Tail | water | Físico | 90 | 90% | 6 s | 0,4 s | 2 | 2 | 2,17 | 163% | — | 14,3 | B | C | nível (22) |  |
| Ominous Wind | ghost | Especial | 60 | 100% | 8 s | 0,3 s | 3 | 3 | 3 | 225% | — | 7,5 | B | D | nível (10) + TM | 10% de chance de subir o ATAQUE, a DEFESA, o AT. ESP., a DEF. ESP. e a VELOCIDADE do seu Pokémon por 10 s. |
| Rolling Kick | fighting | Físico | 60 | 85% | 4 s | 0,3 s | 2 | 2 | 2,83 | 213% | — | 13,9 | B | C | nível (2) | Um chute em meia-lua atinge os inimigos no semicírculo de 2 passos à frente. 30% de chance de fazer o alvo recuar: o próximo golpe dele atrasa, e o que ele preparava se perde. |
| Twister | dragon | Especial | 40 | 100% | 3 s | 0,3 s | 3 | 3 | 3 | 225% | — | 13,3 | B | C | nível (12) + TM | Acerta até quem está no meio de um salto. 20% de chance de fazer o alvo recuar: o próximo golpe dele atrasa, e o que ele preparava se perde. |
| Air Slash | flying | Especial | 75 | 95% | 6 s | 0,3 s | 3 | 3 | 2,33 | 175% | — | 12,2 | B | C | nível (23) | 30% de chance de fazer o alvo recuar: o próximo golpe dele atrasa, e o que ele preparava se perde. |
| Silver Wind | bug | Especial | 60 | 100% | 12 s | 0,3 s | 3 | 3 | 3 | 225% | — | 5 | B | D | nível (8) | 10% de chance de subir o ATAQUE, a DEFESA, o AT. ESP., a DEF. ESP. e a VELOCIDADE do seu Pokémon por 10 s. |
| Uproar | normal | Especial | 50 | 100% | 6 s | 0,3 s | 3 | 3 | 3 | 225% | — | 8,3 | B | D | nível (18) |  |
| Disarming Voice | fairy | Especial | 40 | 100% | 4 s | 0,3 s | 3 | 3 | 3 | 225% | — | 10 | B | C | nível (15) |  |
| Vacuum Wave | fighting | Especial | 40 | 100% | 1,3 s | — | 3 | 3 | 1,67 | 133% | — | 30,8 | B | A | nível (2) | Sai mesmo logo depois de outro golpe (não espera a vez). |
| Cross Chop | fighting | Físico | 100 | 80% | 12 s | 0,5 s | 3 | 3 | 1,67 | 133% | 14% | 7,9 | B | D | nível (5) | Dois cortes cruzados acertam os inimigos num X de 3 passos à frente. Mais chance de acerto crítico. |
| Night Slash | dark | Físico | 70 | 100% | 6 s | 0,3 s | 3 | 3 | 1,83 | 142% | — | 12,4 | B | C | nível (23) + TM | Mais chance de acerto crítico. |
| Acid | poison | Especial | 40 | 100% | 2 s | 0,3 s | 2 | 2 | 2,17 | 163% | — | 20 | B | B | nível (10) + TM | 10% de chance de baixar a DEFESA do alvo por 10 s. |
| Bubble | water | Especial | 20 | 100% | 2 s | 0,3 s | 3 | 3 | 3 | 225% | — | 10 | C | C | nível (25) | 10% de chance de baixar a VELOCIDADE do alvo por 10 s. |
| Whirlwind | normal | Físico | 30 | 100% | 8 s | 0,9 s | 3 | 3 | 3 | 225% | 33% | 3,8 | D | D | nível (15) | Atinge inimigos em um cone de 90° com alcance de 3 casas. Dano físico NORMAL de poder 30. Empurra cada alvo 5 casas para longe (quem está preso fica). Recarga de 8 s. |
| Cotton Spore | grass | Status | — | 85% | 3 s | 0,3 s | 3 | 3 | — | — | — | — | — | — | nível (8) | Baixa muito a VELOCIDADE do alvo por 10 s. |
| FeatherDance | flying | Status | — | 100% | 8 s | 0,3 s | 3 | 3 | — | — | — | — | — | — | nível (4) | Baixa muito o ATAQUE do alvo por 10 s. |
| GrassWhistle | grass | Status | — | 55% | 10 s | 0,3 s | 3 | 3 | — | — | — | — | — | — | nível (6) | Faz o alvo dormir por 2,5 s. |
| Growl | normal | Status | — | 100% | 3 s | 0,3 s | 3 | 3 | — | — | — | — | — | — | nível (96) | Baixa o ATAQUE do alvo por 10 s. |
| Leer | normal | Status | — | 100% | 4 s | 0,3 s | 3 | 3 | — | — | — | — | — | — | nível (101) | Baixa a DEFESA do alvo por 10 s. |
| Metal Sound | steel | Status | — | 85% | 3 s | 0,3 s | 3 | 3 | — | — | — | — | — | — | nível (13) | Baixa muito a DEF. ESP. do alvo por 10 s. |
| Poison Gas | poison | Status | — | 55% | 3 s | 0,3 s | 2 | 2 | — | — | — | — | — | — | nível (10) | Envenena o alvo por 10 s: perde vida aos poucos. |
| PoisonPowder | poison | Status | — | 75% | 3,4 s | 0,3 s | 2 | 2 | — | — | — | — | — | — | nível (23) | Envenena o alvo por 10 s: perde vida aos poucos. |
| Sand-Attack | ground | Status | — | 100% | 8 s | 0,3 s | 2 | 2 | — | — | — | — | — | — | nível (46) | Baixa a PRECISÃO do alvo por 10 s. |
| Screech | normal | Status | — | 85% | 3 s | 0,3 s | 3 | 3 | — | — | — | — | — | — | nível (65) | Baixa muito a DEFESA do alvo por 10 s. |
| Sing | normal | Status | — | 55% | 10 s | 0,3 s | 3 | 3 | — | — | — | — | — | — | nível (16) | Faz o alvo dormir por 2,5 s. |
| Sleep Powder | grass | Status | — | 75% | 10 s | 0,3 s | 2 | 2 | — | — | — | — | — | — | nível (17) | Faz o alvo dormir por 2,5 s. |
| Smokescreen | normal | Status | — | 100% | 6 s | 0,3 s | 2 | 2 | — | — | — | — | — | — | nível (17) | Baixa a PRECISÃO do alvo por 10 s. |
| Snore | normal | Especial | 40 | 100% | 4 s | 0,3 s | 2 | 2 | 2,17 | 163% | — | — | — | — | nível (10) | 30% de chance de fazer o alvo recuar: o próximo golpe dele atrasa, e o que ele preparava se perde. |
| String Shot | bug | Status | — | 95% | 3 s | 0,3 s | 3 | 3 | — | — | — | — | — | — | nível (5) | Baixa a VELOCIDADE do alvo por 10 s. |
| Stun Spore | grass | Status | — | 75% | 4 s | 0,3 s | 2 | 2 | — | — | — | — | — | — | nível (23) | Paralisa o alvo por 6 s: mais lento, e 1 em cada 4 golpes dele falha. |
| Tail Whip | normal | Status | — | 100% | 4 s | 0,3 s | 3 | 3 | — | — | — | — | — | — | nível (51) | Baixa a DEFESA do alvo por 10 s. |

## Círculo em volta do usuário (24)

| Golpe | Tipo | Cat. | Poder | Prec. | Recarga | Preparo | Alcance | Raio | Alvos na caça | Dano na caça | Desvio PvP | Poder/s | Caça | PvP | Origem | Descrição do jogo |
|---|---|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|:-:|:-:|---|---|
| Giga Impact | normal | Físico | 150 | 90% | 10 s | 0,6 s | — | 3 | 3 | 225% | — | 14,3 | S | C | nível (6) + TM | Depois de acertar, o seu Pokémon fica 1,5 s sem agir. Explode em 3 anéis, um depois do outro, de dentro para fora. Cada inimigo só leva a explosão uma vez. |
| Earthquake | ground | Físico | 100 | 100% | 6 s | 0,6 s | — | 3 | 3 | 225% | — | 16,7 | S | B | nível (25) + TM |  |
| Seed Flare | grass | Especial | 120 | 85% | 12 s | 0,6 s | — | 3 | 3 | 225% | — | 9,3 | S | D | nível (1) | 40% de chance de baixar muito a DEF. ESP. do alvo por 10 s. |
| Psychic | psychic | Especial | 90 | 100% | 6 s | 0,6 s | — | 3 | 3 | 225% | — | 15 | S | C | nível (36) + TM | 10% de chance de baixar a DEF. ESP. do alvo por 10 s. |
| Metal Burst | steel | Físico | 60 | 100% | 6 s | 0,4 s | — | 2 | 3 | 225% | — | 14,2 | A | C | nível (6) | Bate 1,5 vez mais forte (poder 90) se o seu Pokémon levou um golpe nos últimos 3 s. |
| Spark | electric | Físico | 65 | 100% | 3 s | 0,4 s | — | 2 | 3 | 225% | — | 21,7 | A | B | nível (16) | Uma descarga elétrica atinge os inimigos até 2 passos ao redor do seu Pokémon. 30% de chance de paralisar o alvo por 6 s: mais lento, e 1 em cada 4 golpes dele falha. |
| Stomp | normal | Físico | 65 | 100% | 3 s | 0,4 s | — | 2 | 3 | 225% | — | 21,7 | A | B | nível (18) | Um pisão atinge os inimigos até 2 passos ao redor do seu Pokémon. 30% de chance de fazer o alvo recuar: o próximo golpe dele atrasa, e o que ele preparava se perde. |
| Dazzling Gleam | fairy | Especial | 80 | 100% | 6 s | 0,4 s | — | 3 | 3 | 225% | — | 13,3 | A | C | nível (5) |  |
| Discharge | electric | Especial | 80 | 100% | 6 s | 0,4 s | — | 3 | 3 | 225% | — | 13,3 | A | C | nível (32) | 30% de chance de paralisar o alvo por 6 s: mais lento, e 1 em cada 4 golpes dele falha. |
| Lava Plume | fire | Especial | 80 | 100% | 6 s | 0,4 s | — | 3 | 3 | 225% | — | 13,3 | A | C | nível (15) | Explode em 3 anéis, um depois do outro, de dentro para fora. Cada inimigo só leva a explosão uma vez. 30% de chance de queimar o alvo por 8 s: perde vida aos poucos e bate mais fraco. |
| Hammer Arm | fighting | Físico | 100 | 90% | 6 s | 0,6 s | — | 2 | 2,83 | 213% | 28% | 13,6 | A | D | nível (11) | Baixa a VELOCIDADE do seu Pokémon por 10 s. |
| Gyro Ball | steel | Físico | 60 | 100% | 6 s | 0,4 s | — | 1 | 2,17 | 163% | — | 10 | C | C | nível (18) | Gira por 1,5 s: acerta 3 vezes quem fica perto, cada vez com 1/3 do poder. |
| Rapid Spin | normal | Físico | 20 | 100% | 1,5 s | 0,4 s | — | 1 | 2,17 | 163% | — | 13,3 | D | C | nível (14) |  |
| Bide | normal | Físico | 60 | 100% | 15 s | 0,4 s | — | 1 | 2,17 | 163% | — | — | — | — | nível (15) |  |
| Eruption | fire | Especial | — | 100% | 12 s | 0,6 s | — | 4 | — | — | — | — | — | — | nível (6) | Mais forte com a vida cheia: 150 com a vida toda, menos conforme ela cai. |
| Explosion | normal | Físico | 250 | 100% | 30 s | 1 s | — | 4 | 3 | 225% | 47% | — | — | — | nível (22) | O seu Pokémon desmaia ao usar; a DEFESA do alvo conta pela metade. Demora 1 s para sair. |
| Follow Me | normal | Status | — | 100% | 12 s | — | — | 4 | — | — | — | — | — | — | nível (5) | Ainda não faz nada neste jogo: usá-lo só gasta a recarga. |
| Haze | ice | Status | — | 100% | 12 s | 0,4 s | — | 4 | — | — | — | — | — | — | nível (15) | Ainda não faz nada neste jogo: usá-lo só gasta a recarga. |
| Magnitude | ground | Físico | — | 100% | 2,7 s | 0,4 s | — | 3 | — | — | — | — | — | — | nível (10) | Poder ao acaso, de 10 a 150. |
| Perish Song | normal | Especial | 120 | 100% | 30 s | 1,5 s | — | 4 | 3 | 225% | 70% | — | — | — | nível (11) | Demora 1,5 s para sair. |
| Selfdestruct | normal | Físico | 200 | 100% | 30 s | 1 s | — | 3 | 3 | 225% | 47% | — | — | — | nível (11) | O seu Pokémon desmaia ao usar; a DEFESA do alvo conta pela metade. Demora 1 s para sair. |
| Sweet Scent | normal | Status | — | 100% | 6 s | 0,4 s | — | 3 | — | — | — | — | — | — | nível (20) | Baixa a EVASÃO do alvo por 10 s. |
| Teeter Dance | normal | Status | — | 100% | 6 s | 0,4 s | — | 3 | — | — | — | — | — | — | nível (1) | Confunde o alvo por 4 s: às vezes ele bate em si mesmo. |
| Water Spout | water | Especial | — | 100% | 12 s | 0,6 s | — | 4 | — | — | — | — | — | — | nível (3) | Mais forte com a vida cheia: 150 com a vida toda, menos conforme ela cai. |

## Campo em volta do usuário (13)

| Golpe | Tipo | Cat. | Poder | Prec. | Recarga | Preparo | Alcance | Raio | Alvos na caça | Dano na caça | Desvio PvP | Poder/s | Caça | PvP | Origem | Descrição do jogo |
|---|---|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|:-:|:-:|---|---|
| Hail | ice | Status | — | 100% | 30 s | 0,3 s | — | 5 | — | — | — | — | — | — | nível (9) | Faz cair granizo por 15 s em volta (por enquanto, só a WEATHER BALL sente). |
| Helping Hand | normal | Status | — | 100% | 12 s | — | — | 4 | — | — | — | — | — | — | nível (25) | Ainda não faz nada neste jogo: usá-lo só gasta a recarga. |
| Imprison | psychic | Status | — | 100% | 20 s | 0,3 s | — | 5 | — | — | — | — | — | — | nível (9) | Ainda não faz nada neste jogo: usá-lo só gasta a recarga. |
| Life Dew | water | Status | — | 100% | 30 s | 0,3 s | — | 3 | — | — | — | — | — | — | nível (5) | Ainda não faz nada neste jogo: usá-lo só gasta a recarga. |
| Light Screen | psychic | Status | — | 100% | 20 s | 0,3 s | — | 2 | — | — | — | — | — | — | nível (22) | Por 8 s, quem estiver perto do seu Pokémon leva metade do dano especial. |
| Mist | ice | Status | — | 100% | 20 s | 0,3 s | — | 2 | — | — | — | — | — | — | nível (23) | Por 8 s, os inimigos não baixam os status de quem estiver perto do seu Pokémon. |
| Mud Sport | ground | Status | — | 100% | 20 s | 0,3 s | — | 2 | — | — | — | — | — | — | nível (18) | Por 15 s, golpes ELÉTRICOS em quem estiver perto do seu Pokémon têm metade do poder. |
| Rain Dance | water | Status | — | 100% | 30 s | 0,3 s | — | 5 | — | — | — | — | — | — | nível (23) | Faz chover por 15 s em volta: golpes de ÁGUA mais fortes e de FOGO mais fracos. |
| Reflect | psychic | Status | — | 100% | 20 s | 0,3 s | — | 2 | — | — | — | — | — | — | nível (14) | Por 8 s, quem estiver perto do seu Pokémon leva metade do dano físico. |
| Safeguard | normal | Status | — | 100% | 20 s | 0,3 s | — | 2 | — | — | — | — | — | — | nível (38) | Por 8 s, os inimigos não causam estados (sono, veneno, confusão...) em quem estiver perto do seu Pokémon. |
| Sandstorm | rock | Status | — | 100% | 30 s | 0,3 s | — | 5 | — | — | — | — | — | — | nível (19) | Levanta uma tempestade de areia por 15 s em volta (por enquanto, só a WEATHER BALL sente). |
| Sunny Day | fire | Status | — | 100% | 30 s | 0,3 s | — | 5 | — | — | — | — | — | — | nível (12) | Faz sol por 15 s em volta: golpes de FOGO mais fortes e de ÁGUA mais fracos. |
| Water Sport | water | Status | — | 100% | 20 s | 0,3 s | — | 2 | — | — | — | — | — | — | nível (19) | Por 15 s, golpes de FOGO em quem estiver perto do seu Pokémon têm metade do poder. |

## Área no ponto mirado (30)

| Golpe | Tipo | Cat. | Poder | Prec. | Recarga | Preparo | Alcance | Raio | Alvos na caça | Dano na caça | Desvio PvP | Poder/s | Caça | PvP | Origem | Descrição do jogo |
|---|---|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|:-:|:-:|---|---|
| Blast Burn | fire | Especial | 150 | 90% | 12 s | 0,8 s | 6 | 2 | 3 | 225% | 19% | 11,9 | S | C | TM | Depois de acertar, o seu Pokémon fica 1,5 s sem agir. |
| Focus Blast | fighting | Especial | 120 | 70% | 8 s | 0,8 s | 6 | 2 | 3 | 225% | 70% | 12,8 | S | D | TM | 10% de chance de baixar a DEF. ESP. do alvo por 10 s. |
| Fire Blast | fire | Especial | 120 | 85% | 12 s | 0,8 s | 6 | 2 | 3 | 225% | 70% | 9,3 | S | D | nível (8) + TM | 10% de chance de queimar o alvo por 8 s: perde vida aos poucos e bate mais fraco. |
| Judgment | normal | Especial | 100 | 100% | 6 s | 0,8 s | 6 | 3 | 3 | 225% | 19% | 16,7 | S | C | nível (1) |  |
| Psycho Boost | psychic | Especial | 140 | 90% | 12 s | 0,8 s | 6 | 2 | 3 | 225% | 19% | 8,6 | S | D | nível (1) | Baixa muito o AT. ESP. do seu Pokémon por 10 s. |
| Blizzard | ice | Especial | 120 | 70% | 12 s | 0,8 s | 6 | 2 | 3 | 225% | 19% | 8,5 | S | D | nível (15) + TM | 10% de chance de congelar o alvo por 2 s (um golpe de FOGO descongela). |
| Magma Storm | fire | Especial | 120 | 70% | 12 s | 0,8 s | 6 | 2 | 3 | 225% | 19% | 8,5 | S | D | nível (1) | Prende o alvo por 3 s: ele não anda e perde vida. |
| Spacial Rend | dragon | Especial | 100 | 95% | 8 s | 0,6 s | 6 | 3 | 3 | 225% | — | 12,9 | A | C | nível (1) | Mais chance de acerto crítico. |
| X-Scissor | bug | Físico | 80 | 100% | 5 s | 0,6 s | 3 | 2 | 3 | 225% | — | 16 | A | C | nível (13) |  |
| Thunder | electric | Especial | 120 | 70% | 6 s | 0,3 s | 6 | 1 | 2,33 | 175% | — | 17 | A | B | nível (14) + TM | Na chuva, nunca erra e sai em 0,3 s. Acerta até quem está no meio de um salto. 30% de chance de paralisar o alvo por 6 s: mais lento, e 1 em cada 4 golpes dele falha. |
| Cross Poison | poison | Físico | 70 | 100% | 6 s | 0,3 s | 3 | 2 | 3 | 225% | — | 12,4 | A | C | nível (4) + TM | Mais chance de acerto crítico. 10% de chance de envenenar o alvo por 10 s: perde vida aos poucos. |
| Gunk Shot | poison | Físico | 120 | 70% | 8 s | 0,8 s | 6 | 1 | 2,33 | 175% | 56% | 12,8 | A | D | nível (7) + TM | 30% de chance de envenenar o alvo por 10 s: perde vida aos poucos. |
| Seed Bomb | grass | Físico | 80 | 100% | 4 s | 0,6 s | 6 | 1 | 2,33 | 175% | 28% | 20 | A | C | nível (7) + TM |  |
| Earth Power | ground | Especial | 90 | 100% | 6 s | 0,5 s | 6 | 1 | 2,33 | 175% | 14% | 15 | A | C | nível (20) + TM | 10% de chance de baixar a DEF. ESP. do alvo por 10 s. |
| Sludge Bomb | poison | Especial | 90 | 100% | 6 s | 0,6 s | 6 | 1 | 2,33 | 175% | 28% | 15 | A | C | nível (10) + TM | 30% de chance de envenenar o alvo por 10 s: perde vida aos poucos. |
| Egg Bomb | normal | Físico | 100 | 75% | 6 s | 0,8 s | 6 | 1 | 2,33 | 175% | 56% | 14,6 | A | D | nível (3) |  |
| Sludge | poison | Especial | 65 | 100% | 3 s | 0,6 s | 6 | 1 | 2,33 | 175% | 70% | 21,7 | A | D | nível (6) | Lança uma bola de lodo até 6 passos, que explode a 1 passo ao redor do impacto; paredes bloqueiam a bola e a explosão. 30% de chance de envenenar o alvo por 10 s: perde vida aos poucos. |
| Water Pulse | water | Especial | 60 | 100% | 3 s | 0,6 s | 6 | 1 | 2,33 | 175% | 28% | 20 | B | C | nível (15) + TM | 20% de chance de confundir o alvo por 4 s: às vezes ele bate em si mesmo. |
| Mud Bomb | ground | Especial | 65 | 85% | 6 s | 0,6 s | 6 | 2 | 3 | 225% | — | 10 | B | C | nível (21) | 30% de chance de baixar a PRECISÃO do alvo por 10 s. |
| Rock Slide | rock | Físico | 75 | 90% | 6 s | 0,6 s | 6 | 1 | 2,33 | 175% | 28% | 11,9 | B | D | nível (11) | 30% de chance de fazer o alvo recuar: o próximo golpe dele atrasa, e o que ele preparava se perde. |
| Magnet Bomb | steel | Físico | 60 | 100% | 6 s | 0,6 s | 5 | 1 | 2,33 | 175% | — | 10 | B | C | nível (4) | Gruda no alvo e explode 1 s depois, onde ele estiver. |
| Attack Order | bug | Físico | 35 | 100% | 8 s | 0,6 s | 6 | 3 | 3 | 225% | — | 4,6 | C | D | nível (1) | Chove na área: 3 ondas, 1 por segundo, cada uma em quadrados diferentes. Quem fica parado leva só 1. Mais chance de acerto crítico. |
| Rock Tomb | rock | Físico | 50 | 80% | 6 s | 0,6 s | 6 | 1 | 2,33 | 175% | 28% | 7,5 | C | D | nível (7) | Baixa a VELOCIDADE do alvo por 10 s. |
| Fire Spin | fire | Especial | 15 | 70% | 4 s | 0,6 s | 6 | 1 | 2,33 | 175% | 28% | 3,2 | D | D | nível (20) | Prende o alvo por 3 s: ele não anda e perde vida. |
| Sand Tomb | ground | Físico | 15 | 70% | 4 s | 0,6 s | 6 | 1 | 2,33 | 175% | 28% | 3,2 | D | D | nível (12) | Prende o alvo por 3 s: ele não anda e perde vida. |
| Whirlpool | water | Especial | 15 | 70% | 4 s | 0,6 s | 6 | 1 | 2,33 | 175% | 28% | 3,2 | D | D | nível (16) | Prende o alvo por 3 s: ele não anda e perde vida. |
| Dark Void | dark | Status | — | 80% | 12 s | 0,3 s | 5 | 2 | — | — | 70% | — | — | — | nível (1) | O buraco se fecha 1,2 s depois: quem sair dele a tempo escapa. Faz o alvo dormir por 2,5 s. |
| Doom Desire | steel | Especial | 120 | 85% | 12 s | 0,3 s | 6 | 1 | 2,33 | 175% | — | — | — | — | nível (1) |  |
| Future Sight | psychic | Especial | 80 | 90% | 6 s | 0,3 s | 6 | 1 | 2,33 | 175% | 70% | — | — | — | nível (29) |  |
| Present | normal | Físico | — | 90% | 4 s | 0,6 s | 6 | 1 | — | — | 28% | — | — | — | nível (1) | Poder 40, 80 ou 120 ao acaso; 1 vez em 5 não tira nada. |

## Salto (área onde cai) (9)

| Golpe | Tipo | Cat. | Poder | Prec. | Recarga | Preparo | Alcance | Raio | Alvos na caça | Dano na caça | Desvio PvP | Poder/s | Caça | PvP | Origem | Descrição do jogo |
|---|---|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|:-:|:-:|---|---|
| Shadow Force | ghost | Físico | 120 | 100% | 8 s | 1,2 s | 5 | 3 | 3 | 225% | 70% | 15 | S | D | nível (1) | No meio do salto, quase nenhum golpe acerta o seu Pokémon. Demora 1,2 s para sair. |
| Brave Bird | flying | Físico | 120 | 100% | 8 s | 0,5 s | 6 | 1 | 2,33 | 175% | 14% | 15 | A | C | nível (5) + TM | O seu Pokémon perde 1/3 do dano que causar. No meio do salto, quase nenhum golpe acerta o seu Pokémon. |
| Bounce | flying | Físico | 85 | 85% | 8 s | 1 s | 5 | 1 | 2,33 | 175% | 70% | 9,8 | B | D | nível (16) | No meio do salto, quase nenhum golpe acerta o seu Pokémon. 30% de chance de paralisar o alvo por 6 s: mais lento, e 1 em cada 4 golpes dele falha. Demora 1 s para sair. |
| Dig | ground | Físico | 60 | 100% | 4 s | 1 s | 5 | 1 | 2,33 | 175% | 70% | 15 | B | D | nível (10) | No meio do salto, quase nenhum golpe acerta o seu Pokémon. Demora 1 s para sair. |
| Fly | flying | Físico | 70 | 95% | 8 s | 1 s | 5 | 1 | 2,33 | 175% | 70% | 8,5 | B | D | nível (2) + HM | No meio do salto, quase nenhum golpe acerta o seu Pokémon. Demora 1 s para sair. |
| Dive | water | Físico | 60 | 100% | 8 s | 1 s | 5 | 1 | 2,33 | 175% | 70% | 7,5 | C | D | nível (2) + HM | No meio do salto, quase nenhum golpe acerta o seu Pokémon. Demora 1 s para sair. |
| Close Combat | fighting | Físico | 120 | 100% | 8 s | 0,3 s | 5 | 0 | 1 | 100% | — | 12,9 | C | C | nível (14) + TM | No meio do salto, quase nenhum golpe acerta o seu Pokémon. Baixa a DEFESA e a DEF. ESP. do seu Pokémon por 10 s. |
| Shadow Sneak | ghost | Físico | 40 | 100% | 1,3 s | — | 3 | 0 | 1 | 100% | — | 30,8 | C | A | nível (12) | No meio do salto, quase nenhum golpe acerta o seu Pokémon. Sai mesmo logo depois de outro golpe (não espera a vez). |
| U-turn | bug | Físico | 70 | 100% | 5 s | 0,2 s | 3 | 0 | 1 | 100% | — | 14 | C | C | nível (9) | No meio do salto, quase nenhum golpe acerta o seu Pokémon. Volta para onde estava logo depois de bater. |

## Feixe (linha reta) (28)

| Golpe | Tipo | Cat. | Poder | Prec. | Recarga | Preparo | Alcance | Raio | Alvos na caça | Dano na caça | Desvio PvP | Poder/s | Caça | PvP | Origem | Descrição do jogo |
|---|---|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|:-:|:-:|---|---|
| Roar of Time | dragon | Especial | 150 | 90% | 12 s | 0,6 s | 8 | — | 3 | 225% | 28% | 11,9 | S | D | nível (1) | Depois de acertar, o seu Pokémon fica 1,5 s sem agir. |
| SolarBeam | grass | Especial | 120 | 100% | 6 s | 1,5 s | 8 | — | 3 | 225% | 70% | 20 | S | D | nível (15) + TM | Demora 1,5 s para sair; no sol, sai na hora. |
| Rock Wrecker | rock | Físico | 150 | 90% | 8 s | 0,6 s | 5 | — | 3 | 225% | 28% | 17,8 | S | C | nível (1) + TM | Depois de acertar, o seu Pokémon fica 1,5 s sem agir. |
| Hyper Beam | normal | Especial | 150 | 90% | 10 s | 0,6 s | 8 | — | 2,17 | 163% | 28% | 14,3 | A | C | nível (25) + TM | Depois de acertar, o seu Pokémon fica 1,5 s sem agir. |
| Frenzy Plant | grass | Especial | 150 | 90% | 12 s | 0,6 s | 8 | — | 2,17 | 163% | 28% | 11,9 | A | D | TM | Depois de acertar, o seu Pokémon fica 1,5 s sem agir. |
| Hydro Cannon | water | Especial | 150 | 90% | 12 s | 0,6 s | 8 | — | 2,17 | 163% | 28% | 11,9 | A | D | TM | Depois de acertar, o seu Pokémon fica 1,5 s sem agir. |
| Thunderbolt | electric | Especial | 95 | 100% | 4 s | 0,4 s | 8 | — | 2,17 | 163% | — | 23,8 | A | A | nível (5) + TM | 10% de chance de paralisar o alvo por 6 s: mais lento, e 1 em cada 4 golpes dele falha. |
| Tri Attack | normal | Especial | 80 | 100% | 6 s | 0,4 s | 4 | — | 2,83 | 213% | — | 13,3 | A | C | nível (7) + TM | Dispara três faixas paralelas até 4 passos à frente; cada inimigo é atingido uma vez. 20% de chance de queimar, congelar ou paralisar o alvo. |
| Psycho Cut | psychic | Físico | 70 | 100% | 6 s | 0,4 s | 4 | — | 2,83 | 213% | — | 12,4 | A | C | nível (6) + TM | Mais chance de acerto crítico. |
| Ice Beam | ice | Especial | 95 | 100% | 6 s | 0,4 s | 8 | — | 2,17 | 163% | — | 15,8 | A | B | nível (10) + TM | 10% de chance de congelar o alvo por 2 s (um golpe de FOGO descongela). |
| Flash Cannon | steel | Especial | 80 | 100% | 6 s | 0,4 s | 10 | — | 2,5 | 188% | — | 13,3 | A | C | nível (3) + TM | 10% de chance de baixar a DEF. ESP. do alvo por 10 s. |
| Hydro Pump | water | Especial | 120 | 80% | 12 s | 0,6 s | 8 | — | 2,17 | 163% | 28% | 9 | A | D | nível (43) |  |
| Aeroblast | flying | Especial | 100 | 95% | 12 s | 0,6 s | 8 | — | 2,17 | 163% | 28% | 8,6 | B | D | nível (1) | Mais chance de acerto crítico. |
| Dark Pulse | dark | Especial | 80 | 100% | 4 s | 0,4 s | 7 | — | 2 | 150% | — | 20 | B | B | nível (10) + TM | 20% de chance de fazer o alvo recuar: o próximo golpe dele atrasa, e o que ele preparava se perde. |
| Signal Beam | bug | Especial | 75 | 100% | 4 s | 0,4 s | 7 | — | 2 | 150% | — | 18,8 | B | B | nível (2) + TM | 10% de chance de confundir o alvo por 4 s: às vezes ele bate em si mesmo. |
| Aurora Beam | ice | Especial | 65 | 100% | 3 s | 0,4 s | 7 | — | 2 | 150% | — | 21,7 | B | B | nível (12) | 10% de chance de baixar o ATAQUE do alvo por 10 s. |
| BubbleBeam | water | Especial | 65 | 100% | 3 s | 0,4 s | 7 | — | 2 | 150% | — | 21,7 | B | B | nível (30) | 10% de chance de baixar a VELOCIDADE do alvo por 10 s. |
| Psybeam | psychic | Especial | 65 | 100% | 3 s | 0,4 s | 7 | — | 2 | 150% | — | 21,7 | B | B | nível (26) | 10% de chance de confundir o alvo por 4 s: às vezes ele bate em si mesmo. |
| Stone Edge | rock | Físico | 100 | 80% | 6 s | 0,6 s | 5 | — | 1,67 | 133% | 28% | 15,9 | B | C | nível (15) + TM | Mais chance de acerto crítico. |
| Brine | water | Especial | 65 | 100% | 6 s | 0,4 s | 9 | — | 2,33 | 175% | — | 10,8 | B | C | nível (19) |  |
| Mirror Shot | steel | Especial | 65 | 85% | 4 s | 0,4 s | 7 | — | 2 | 150% | — | 15 | C | C | nível (4) | 30% de chance de baixar a PRECISÃO do alvo por 10 s. |
| Aqua Jet | water | Físico | 40 | 100% | 1,5 s | — | 3 | — | 1,33 | 117% | — | 26,7 | C | A | nível (10) | Sai mesmo logo depois de outro golpe (não espera a vez). |
| Water Gun | water | Especial | 40 | 100% | 2,4 s | 0,4 s | 6 | — | 1,83 | 142% | — | 16,7 | C | B | nível (58) + TM |  |
| Charge Beam | electric | Especial | 50 | 90% | 4 s | 0,4 s | 6 | — | 1,83 | 142% | — | 11,9 | C | C | nível (5) + TM | 70% de chance de subir o AT. ESP. do seu Pokémon por 10 s. |
| Comet Punch | normal | Físico | 18×3 | 85% | 4 s | 0,4 s | 3 | — | 1,33 | 117% | — | 12,5 | D | C | nível (4) | Uma sequência de socos atinge os inimigos numa faixa de 3 passos à frente. Acerta de 2 a 5 vezes seguidas. |
| Smog | poison | Especial | 20 | 70% | 3 s | 0,4 s | 3 | — | 2,33 | 175% | — | 5,7 | D | D | nível (11) | Uma nuvem de veneno cobre três faixas por até 3 passos à frente. 40% de chance de envenenar o alvo por 10 s: perde vida aos poucos. |
| Dragon Rage | dragon | Especial | — | 100% | 6 s | 0,4 s | 6 | — | — | — | — | — | — | — | nível (10) | Dano fixo: o mesmo em qualquer alvo, sem contar ATAQUE, DEFESA nem tipo. |
| Fissure | ground | Físico | — | 30% | 15 s | 0,8 s | 5 | — | — | — | 56% | — | — | — | nível (9) | Derruba de uma vez um selvagem do nível do seu Pokémon ou menor (acerta 30% mais a diferença de nível); de um chefe ou de um treinador, tira 1/4 da vida. |

## Projétil (38)

| Golpe | Tipo | Cat. | Poder | Prec. | Recarga | Preparo | Alcance | Raio | Alvos na caça | Dano na caça | Desvio PvP | Poder/s | Caça | PvP | Origem | Descrição do jogo |
|---|---|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|:-:|:-:|---|---|
| Moonblast | fairy | Especial | 95 | 100% | 2,7 s | 0,2 s | 7 | — | 1 | 100% | — | 35,2 | B | S | nível (12) | 30% de chance de baixar o AT. ESP. do alvo por 10 s. |
| Ice Shard | ice | Físico | 20×6 | 100% | 8 s | — | 5 | — | 1 | 100% | 25% | 15 | B | C | nível (12) | Dispara 5 pedras, 1 por segundo, para onde o Pokémon está olhando. A última bate com o dobro do poder. Sai mesmo logo depois de outro golpe (não espera a vez). |
| Bonemerang | ground | Físico | 50×2 | 90% | 4 s | 0,2 s | 5 | — | 1 | 100% | — | 23,8 | B | A | nível (2) | Acerta 2 vezes seguidas. |
| Bone Club | ground | Físico | 65 | 85% | 2 s | 0,2 s | 6 | — | 1 | 100% | — | 30,1 | C | S | nível (2) | 10% de chance de fazer o alvo recuar: o próximo golpe dele atrasa, e o que ele preparava se perde. |
| Sacred Fire | fire | Físico | 100 | 95% | 8 s | 0,2 s | 7 | — | 1 | 100% | — | 12,2 | C | C | nível (1) | 50% de chance de queimar o alvo por 8 s: perde vida aos poucos e bate mais fraco. |
| ThunderShock | electric | Especial | 40 | 100% | 1,3 s | 0,2 s | 5 | — | 1 | 100% | — | 30,8 | C | S | nível (16) + TM | 10% de chance de paralisar o alvo por 6 s: mais lento, e 1 em cada 4 golpes dele falha. |
| Natural Gift | normal | Físico | 60 | 100% | 2,7 s | 0,2 s | 5 | — | 1 | 100% | — | 22,2 | C | B | nível (24) |  |
| Spike Cannon | normal | Físico | 20×3 | 100% | 2,7 s | 0,2 s | 5 | — | 1 | 100% | — | 22,2 | C | B | nível (3) | Acerta de 2 a 5 vezes seguidas. |
| Twineedle | bug | Físico | 25×2 | 100% | 2 s | 0,2 s | 5 | — | 1 | 100% | — | 25 | C | A | nível (1) | Acerta 2 vezes seguidas. 20% de chance de envenenar o alvo por 10 s: perde vida aos poucos. |
| Bone Rush | ground | Físico | 25×3 | 80% | 4 s | 0,2 s | 5 | — | 1 | 100% | — | 16,9 | C | B | nível (3) | Acerta de 2 a 5 vezes seguidas. |
| Rock Blast | rock | Físico | 25×3 | 80% | 4 s | 0,2 s | 5 | — | 1 | 100% | — | 16,9 | C | B | nível (11) | Acerta de 2 a 5 vezes seguidas. |
| Mud Shot | ground | Especial | 55 | 95% | 2,7 s | 0,2 s | 5 | — | 1 | 100% | — | 19,9 | D | B | nível (13) | Baixa a VELOCIDADE do alvo por 10 s. |
| Ember | fire | Especial | 40 | 100% | 1,6 s | 0,2 s | 5 | — | 1 | 100% | — | 25 | D | A | nível (35) + TM | 10% de chance de queimar o alvo por 8 s: perde vida aos poucos e bate mais fraco. |
| Zap Cannon | electric | Especial | 100 | 50% | 8 s | 0,2 s | 7 | — | 1 | 100% | — | 9,4 | D | C | nível (11) + TM | Paralisa o alvo por 6 s: mais lento, e 1 em cada 4 golpes dele falha. |
| Octazooka | water | Especial | 65 | 85% | 4 s | 0,2 s | 6 | — | 1 | 100% | — | 15 | D | C | nível (1) | 50% de chance de baixar a PRECISÃO do alvo por 10 s. |
| Fling | dark | Físico | — | 100% | 4 s | 0,2 s | 5 | — | — | — | — | 15 | D | C | nível (16) | Arremessa um objeto ao acaso: ovo (poder 40), osso (60) ou bola de ferro (80). |
| Barrage | normal | Físico | 15×3 | 85% | 2 s | 0,2 s | 5 | — | 1 | 100% | — | 20,8 | D | B | nível (2) | Acerta de 2 a 5 vezes seguidas. |
| Rock Throw | rock | Físico | 50 | 90% | 2,7 s | 0,2 s | 5 | — | 1 | 100% | — | 17,6 | D | B | nível (13) + TM |  |
| Luster Purge | psychic | Especial | 70 | 100% | 8 s | 0,2 s | 6 | — | 1 | 100% | — | 8,8 | D | C | nível (1) | 50% de chance de baixar a DEF. ESP. do alvo por 10 s. |
| Mist Ball | psychic | Especial | 70 | 100% | 8 s | 0,2 s | 6 | — | 1 | 100% | — | 8,8 | D | C | nível (1) | 50% de chance de baixar o AT. ESP. do alvo por 10 s. |
| Pay Day | normal | Físico | 40 | 100% | 2 s | 0,2 s | 5 | — | 1 | 100% | — | 20 | D | B | nível (2) |  |
| Bullet Seed | grass | Físico | 10×3 | 100% | 1,3 s | 0,2 s | 5 | — | 1 | 100% | — | 23,1 | D | A | nível (7) | Acerta de 2 a 5 vezes seguidas. |
| Feint | normal | Físico | 50 | 100% | 4 s | — | 5 | — | 1 | 100% | — | 12,5 | D | C | nível (26) | Quebra o Protect ou o Detect do alvo e acerta mesmo assim. Sai mesmo logo depois de outro golpe (não espera a vez). |
| Weather Ball | normal | Especial | 50 | 100% | 4 s | 0,2 s | 5 | — | 1 | 100% | — | 12,5 | D | C | nível (2) | No clima, vira ÁGUA, FOGO, PEDRA ou GELO, com poder 100. |
| AncientPower | rock | Especial | 60 | 100% | 8 s | 0,2 s | 5 | — | 1 | 100% | — | 7,5 | D | D | nível (46) | 10% de chance de subir o ATAQUE, a DEFESA, o AT. ESP., a DEF. ESP. e a VELOCIDADE do seu Pokémon por 10 s. |
| Poison Sting | poison | Físico | 15 | 100% | 1,1 s | 0,2 s | 5 | — | 1 | 100% | — | 12,5 | D | C | nível (27) + TM | 30% de chance de envenenar o alvo por 10 s: perde vida aos poucos. |
| Mud-Slap | ground | Especial | 20 | 100% | 4 s | 0,2 s | 5 | — | 1 | 100% | — | 5 | D | D | nível (18) + TM | Baixa a PRECISÃO do alvo por 10 s. |
| Confuse Ray | ghost | Status | — | 100% | 12 s | 0,2 s | 5 | — | — | — | — | — | — | — | nível (39) | Confunde o alvo por 4 s: às vezes ele bate em si mesmo. |
| Hidden Power | normal | Especial | — | 100% | 2,7 s | 0,2 s | 5 | — | — | — | — | — | — | — | nível (8) | O tipo e o poder (30 a 70) dependem dos IVs do seu Pokémon. |
| Hypnosis | psychic | Status | — | 60% | 10 s | 0,2 s | 5 | — | — | — | — | — | — | — | nível (25) | Faz o alvo dormir por 2,5 s. |
| Leech Seed | grass | Status | — | 90% | 12 s | 0,2 s | 5 | — | — | — | — | — | — | — | nível (21) | Planta uma semente no alvo por 10 s: ela tira vida dele e cura o seu Pokémon. |
| Night Shade | ghost | Especial | — | 100% | 2,7 s | 0,2 s | 5 | — | — | — | 56% | — | — | — | nível (15) | Lança uma bola fantasma até 5 passos à frente e acerta uma vez cada inimigo no caminho. Dano pelo nível do seu Pokémon, sem contar ATAQUE nem DEFESA. |
| SonicBoom | normal | Especial | — | 90% | 2 s | 0,2 s | 5 | — | — | — | — | — | — | — | nível (9) | Dano fixo: o mesmo em qualquer alvo, sem contar ATAQUE, DEFESA nem tipo. |
| Spit Up | normal | Especial | 100 | 100% | 6 s | 0,2 s | 7 | — | 1 | 100% | — | — | — | — | nível (13) |  |
| Supersonic | normal | Status | — | 55% | 6 s | 0,2 s | 5 | — | — | — | — | — | — | — | nível (33) | Confunde o alvo por 4 s: às vezes ele bate em si mesmo. |
| Thunder Wave | electric | Status | — | 100% | 6 s | 0,2 s | 5 | — | — | — | — | — | — | — | nível (22) | Paralisa o alvo por 6 s: mais lento, e 1 em cada 4 golpes dele falha. |
| Toxic | poison | Status | — | 85% | 12 s | 0,2 s | 5 | — | — | — | — | — | — | — | nível (7) | Envenena gravemente o alvo por 10 s: perde cada vez mais vida. |
| Will-O-Wisp | fire | Status | — | 75% | 8 s | 0,2 s | 5 | — | — | — | — | — | — | — | nível (6) | Queima o alvo por 8 s: perde vida aos poucos e bate mais fraco. |

## Investida (18)

| Golpe | Tipo | Cat. | Poder | Prec. | Recarga | Preparo | Alcance | Raio | Alvos na caça | Dano na caça | Desvio PvP | Poder/s | Caça | PvP | Origem | Descrição do jogo |
|---|---|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|:-:|:-:|---|---|
| Double-Edge | normal | Físico | 120 | 100% | 3 s | 0,5 s | 5 | — | 1 | 100% | 14% | 40 | B | S | nível (45) | O seu Pokémon perde 1/3 do dano que causar. |
| Megahorn | bug | Físico | 120 | 85% | 6 s | 0,5 s | 4 | — | 1,5 | 125% | 40% | 18,5 | B | C | nível (4) + TM | Avança até 4 passos e acerta os inimigos no caminho; termina num espaço livre, sem atravessar paredes. |
| Skull Bash | normal | Físico | 100 | 100% | 2,7 s | 1 s | 4 | — | 1 | 100% | 70% | 37 | B | C | nível (4) | Sobe a DEFESA do seu Pokémon por 10 s. Demora 1 s para sair. |
| Flare Blitz | fire | Físico | 120 | 100% | 3,5 s | 0,5 s | 5 | — | 1 | 100% | 14% | 34,3 | B | A | nível (8) + TM | O seu Pokémon perde 1/3 do dano que causar. 10% de chance de queimar o alvo por 8 s: perde vida aos poucos e bate mais fraco. |
| Head Smash | rock | Físico | 150 | 80% | 5 s | 0,5 s | 7 | — | 1 | 100% | 14% | 27 | B | B | nível (3) + TM | O seu Pokémon perde 1/3 do dano que causar. Quem leva o golpe é arremessado 2 quadrados para longe. |
| Sky Attack | flying | Físico | 140 | 90% | 8 s | 1,5 s | 6 | — | 1 | 100% | 70% | 17,6 | B | D | nível (3) + TM | Mais chance de acerto crítico. 30% de chance de fazer o alvo recuar: o próximo golpe dele atrasa, e o que ele preparava se perde. Demora 1,5 s para sair. |
| Hi Jump Kick | fighting | Físico | 85 | 90% | 2,1 s | 0,3 s | 4 | — | 1 | 100% | — | 38,5 | B | S | nível (3) | Se errar, o seu Pokémon perde 1/8 da vida. |
| Take Down | normal | Físico | 90 | 85% | 2,3 s | 0,3 s | 4 | — | 1 | 100% | — | 36,2 | B | S | nível (67) | O seu Pokémon perde 1/4 do dano que causar. |
| Jump Kick | fighting | Físico | 70 | 95% | 1,8 s | 0,3 s | 4 | — | 1 | 100% | — | 37,9 | B | S | nível (3) | Se errar, o seu Pokémon perde 1/8 da vida. |
| Wing Attack | flying | Físico | 60 | 100% | 2,3 s | 0,3 s | 4 | — | 1,5 | 125% | 12% | 26,1 | B | B | nível (23) | Avança num rasante até 4 passos, atingindo os inimigos no caminho e terminando num espaço livre. |
| Flame Wheel | fire | Físico | 60 | 100% | 1,6 s | 0,3 s | 3 | — | 1 | 100% | — | 37,5 | B | S | nível (9) | 10% de chance de queimar o alvo por 8 s: perde vida aos poucos e bate mais fraco. |
| Aerial Ace | flying | Físico | 60 | 100% | 2 s | 0,3 s | 3 | — | 1 | 100% | — | 30 | C | A | nível (7) + TM |  |
| Low Kick | fighting | Físico | 60 | 100% | 3 s | 0,3 s | 3 | — | 1,33 | 117% | 12% | 20 | C | B | nível (10) | Avança com uma bicuda por até 3 passos e acerta os inimigos no caminho; termina num espaço livre. Poder 60 em qualquer alvo (o peso ainda não conta). |
| Mach Punch | fighting | Físico | 40 | 100% | 1,3 s | — | 2 | — | 1 | 100% | — | 30,8 | C | A | nível (6) | Sai mesmo logo depois de outro golpe (não espera a vez). |
| Quick Attack | normal | Físico | 40 | 100% | 1,3 s | — | 3 | — | 1 | 100% | — | 30,8 | C | A | nível (67) | Sai mesmo logo depois de outro golpe (não espera a vez). |
| ExtremeSpeed | normal | Físico | 80 | 100% | 8 s | — | 5 | — | 1 | 100% | — | 10 | C | C | nível (6) | Sai mesmo logo depois de outro golpe (não espera a vez). |
| Ice Ball | ice | Físico | 30 | 90% | 2 s | 0,3 s | 3 | — | 1 | 100% | — | 14,3 | D | C | nível (3) |  |
| Rollout | rock | Físico | 30 | 90% | 2 s | 0,3 s | 3 | — | 1 | 100% | — | 14,3 | D | C | nível (28) |  |

## Corpo a corpo (106)

| Golpe | Tipo | Cat. | Poder | Prec. | Recarga | Preparo | Alcance | Raio | Alvos na caça | Dano na caça | Desvio PvP | Poder/s | Caça | PvP | Origem | Descrição do jogo |
|---|---|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|:-:|:-:|---|---|
| Leaf Blade | grass | Físico | 90 | 100% | 2,7 s | — | 1 | — | 1 | 100% | — | 35,3 | B | S | nível (5) | Mais chance de acerto crítico. |
| Drill Peck | flying | Físico | 80 | 100% | 2 s | — | 1 | — | 1 | 100% | — | 40 | B | S | nível (8) |  |
| Double Kick | fighting | Físico | 30×2 | 100% | 1,3 s | — | 1 | — | 1 | 100% | — | 46,2 | B | S | nível (10) | Acerta 2 vezes seguidas. |
| Last Resort | normal | Físico | 130 | 100% | 8 s | — | 1 | — | 1 | 100% | — | 16,3 | B | C | nível (19) | Bate 1,5 vez mais forte (poder 195) quando todos os outros golpes do seu Pokémon estão em recarga. |
| Horn Attack | normal | Físico | 65 | 100% | 1,6 s | — | 1 | — | 1 | 100% | — | 40,6 | B | S | nível (11) |  |
| Slash | normal | Físico | 70 | 100% | 2 s | — | 1 | — | 1 | 100% | — | 37,1 | B | S | nível (51) | Mais chance de acerto crítico. |
| Body Slam | normal | Físico | 85 | 100% | 2,7 s | — | 1 | — | 1 | 100% | — | 31,5 | B | A | nível (24) | 30% de chance de paralisar o alvo por 6 s: mais lento, e 1 em cada 4 golpes dele falha. |
| Facade | normal | Físico | 70 | 100% | 2 s | — | 1 | — | 1 | 100% | — | 35 | B | S | nível (1) |  |
| Bite | dark | Físico | 60 | 100% | 1,6 s | — | 1 | — | 1 | 100% | — | 37,5 | B | S | nível (69) | 30% de chance de fazer o alvo recuar: o próximo golpe dele atrasa, e o que ele preparava se perde. |
| Crunch | dark | Físico | 80 | 100% | 2,7 s | — | 1 | — | 1 | 100% | — | 29,6 | B | A | nível (55) | 20% de chance de baixar a DEF. ESP. do alvo por 10 s. |
| Dragon Claw | dragon | Físico | 80 | 100% | 2,7 s | — | 1 | — | 1 | 100% | — | 29,6 | B | A | nível (10) + TM |  |
| Iron Head | steel | Físico | 80 | 100% | 2,7 s | — | 1 | — | 1 | 100% | — | 29,6 | B | A | nível (10) + TM | 30% de chance de fazer o alvo recuar: o próximo golpe dele atrasa, e o que ele preparava se perde. |
| Payback | dark | Físico | 50 | 100% | 3,5 s | — | 1 | — | 1 | 100% | — | 25,7 | B | B | nível (25) | Poder em dobro se o alvo bateu no seu Pokémon nos últimos 3 s. |
| Mega Punch | normal | Físico | 80 | 85% | 2 s | — | 1 | — | 1 | 100% | — | 34 | B | A | nível (3) |  |
| Steel Wing | steel | Físico | 70 | 90% | 1,8 s | — | 1 | — | 1 | 100% | — | 35 | B | S | nível (1) | 10% de chance de subir a DEFESA do seu Pokémon por 10 s. |
| Sky Uppercut | fighting | Físico | 85 | 90% | 2,7 s | — | 1 | — | 1 | 100% | — | 28,3 | B | A | nível (4) | Acerta até quem está no meio de um salto. |
| Poison Jab | poison | Físico | 80 | 100% | 3 s | — | 1 | — | 1 | 100% | — | 26,7 | B | A | nível (16) | 30% de chance de envenenar o alvo por 10 s: perde vida aos poucos. |
| Strength | normal | Físico | 80 | 100% | 3 s | — | 1 | — | 1 | 100% | — | 26,7 | B | A | HM |  |
| Brick Break | fighting | Físico | 75 | 100% | 2,7 s | — | 1 | — | 1 | 100% | — | 27,8 | C | A | nível (3) + TM |  |
| Iron Tail | steel | Físico | 100 | 75% | 2,7 s | — | 1 | — | 1 | 100% | — | 27,8 | C | A | nível (5) + TM | 30% de chance de baixar a DEFESA do alvo por 10 s. |
| Shadow Claw | ghost | Físico | 70 | 100% | 2,7 s | — | 1 | — | 1 | 100% | — | 27,5 | C | A | nível (4) + TM | Mais chance de acerto crítico. |
| Metal Claw | steel | Físico | 50 | 95% | 1,3 s | — | 1 | — | 1 | 100% | — | 36,5 | C | S | nível (18) + TM | 10% de chance de subir o ATAQUE do seu Pokémon por 10 s. |
| Trump Card | normal | Especial | — | 100% | 4 s | — | 1 | — | — | — | — | 21,5 | C | B | nível (3) | Cada uso é uma carta: poder 40, 50, 60, 80 e, na quinta, 200. Depois dela, ou de 15 s sem usar, volta à primeira. |
| Hyper Fang | normal | Físico | 80 | 90% | 2,7 s | — | 1 | — | 1 | 100% | — | 26,7 | C | A | nível (4) | 10% de chance de fazer o alvo recuar: o próximo golpe dele atrasa, e o que ele preparava se perde. |
| Zen Headbutt | psychic | Físico | 80 | 90% | 2,7 s | — | 1 | — | 1 | 100% | — | 26,7 | C | A | nível (35) + TM | 20% de chance de fazer o alvo recuar: o próximo golpe dele atrasa, e o que ele preparava se perde. |
| Meteor Mash | steel | Físico | 100 | 85% | 4 s | — | 1 | — | 1 | 100% | — | 21,3 | C | B | nível (3) | 20% de chance de subir o ATAQUE do seu Pokémon por 10 s. |
| Submission | fighting | Físico | 80 | 80% | 2 s | — | 1 | — | 1 | 100% | — | 32 | C | A | nível (5) | O seu Pokémon perde 1/4 do dano que causar. |
| Assurance | dark | Físico | 50 | 100% | 3,5 s | — | 1 | — | 1 | 100% | — | 22,9 | C | B | nível (22) | Poder em dobro se o alvo levou algum golpe nos últimos 2 s. |
| Karate Chop | fighting | Físico | 50 | 100% | 1,6 s | — | 1 | — | 1 | 100% | — | 33,1 | C | A | nível (5) + TM | Mais chance de acerto crítico. |
| Poison Tail | poison | Físico | 50 | 100% | 1,6 s | — | 1 | — | 1 | 100% | — | 33,1 | C | A | nível (1) | Mais chance de acerto crítico. 10% de chance de envenenar o alvo por 10 s: perde vida aos poucos. |
| Bug Bite | bug | Físico | 60 | 100% | 2 s | — | 1 | — | 1 | 100% | — | 30 | C | A | nível (16) |  |
| Pluck | flying | Físico | 60 | 100% | 2 s | — | 1 | — | 1 | 100% | — | 30 | C | A | nível (5) |  |
| Shadow Punch | ghost | Físico | 60 | 100% | 2 s | — | 1 | — | 1 | 100% | — | 30 | C | A | nível (4) |  |
| Slam | normal | Físico | 80 | 75% | 2 s | — | 1 | — | 1 | 100% | — | 30 | C | A | nível (26) |  |
| Headbutt | normal | Físico | 70 | 100% | 2,7 s | — | 1 | — | 1 | 100% | — | 25,9 | C | B | nível (30) | 30% de chance de fazer o alvo recuar: o próximo golpe dele atrasa, e o que ele preparava se perde. |
| Superpower | fighting | Físico | 120 | 100% | 8 s | — | 1 | — | 1 | 100% | — | 12,9 | C | C | nível (10) | Baixa o ATAQUE e a DEFESA do seu Pokémon por 10 s. |
| Blaze Kick | fire | Físico | 85 | 90% | 4 s | — | 1 | — | 1 | 100% | — | 20,3 | C | B | nível (2) | Mais chance de acerto crítico. 10% de chance de queimar o alvo por 8 s: perde vida aos poucos e bate mais fraco. |
| Crabhammer | water | Físico | 90 | 85% | 4 s | — | 1 | — | 1 | 100% | — | 20,3 | C | B | nível (4) + TM | Mais chance de acerto crítico. |
| Play Rough | fairy | Físico | 90 | 90% | 4 s | — | 1 | — | 1 | 100% | — | 20,3 | C | B | nível (21) | 10% de chance de baixar o ATAQUE do alvo por 10 s. |
| Crush Grip | normal | Físico | — | 100% | 4 s | — | 1 | — | — | — | — | 20 | C | B | nível (1) | Mais forte quanto mais vida o alvo tem: de 120, com a vida cheia, a 60. |
| Waterfall | water | Físico | 80 | 100% | 4 s | — | 1 | — | 1 | 100% | — | 20 | C | B | nível (2) + HM |  |
| Wring Out | normal | Especial | — | 100% | 4 s | — | 1 | — | — | — | — | 20 | C | B | nível (18) | Mais forte quanto mais vida o alvo tem: de 120, com a vida cheia, a 60. |
| Cut | normal | Físico | 50 | 95% | 1,5 s | — | 1 | — | 1 | 100% | — | 31,7 | C | A | HM |  |
| Covet | normal | Físico | 40 | 100% | 1 s | — | 1 | — | 1 | 100% | — | 33,3 | C | A | nível (7) |  |
| False Swipe | normal | Físico | 40 | 100% | 1 s | — | 1 | — | 1 | 100% | — | 33,3 | C | A | nível (10) | Nunca derruba: deixa o alvo com pelo menos 1 de vida (bom para capturar). |
| Pound | normal | Físico | 40 | 100% | 1,1 s | — | 1 | — | 1 | 100% | — | 33,3 | C | A | nível (30) |  |
| Scratch | normal | Físico | 40 | 100% | 1,1 s | — | 1 | — | 1 | 100% | — | 33,3 | C | A | nível (53) |  |
| Drain Punch | fighting | Físico | 75 | 100% | 4 s | — | 1 | — | 1 | 100% | — | 18,8 | C | B | TM | Recupera metade do dano que causar. |
| Fire Punch | fire | Físico | 75 | 100% | 4 s | — | 1 | — | 1 | 100% | — | 18,8 | C | B | nível (9) + TM | 10% de chance de queimar o alvo por 8 s: perde vida aos poucos e bate mais fraco. |
| Ice Punch | ice | Físico | 75 | 100% | 4 s | — | 1 | — | 1 | 100% | — | 18,8 | C | B | nível (6) + TM | 10% de chance de congelar o alvo por 2 s (um golpe de FOGO descongela). |
| ThunderPunch | electric | Físico | 75 | 100% | 4 s | — | 1 | — | 1 | 100% | — | 18,8 | C | B | nível (9) + TM | 10% de chance de paralisar o alvo por 6 s: mais lento, e 1 em cada 4 golpes dele falha. |
| Bullet Punch | steel | Físico | 40 | 100% | 1,3 s | — | 1 | — | 1 | 100% | — | 30,8 | C | A | nível (4) + TM | Sai mesmo logo depois de outro golpe (não espera a vez). |
| Mega Kick | normal | Físico | 120 | 75% | 8 s | — | 1 | — | 1 | 100% | — | 11,3 | C | C | nível (1) |  |
| Vine Whip | grass | Físico | 45 | 100% | 1,6 s | — | 1 | — | 1 | 100% | — | 28,1 | C | A | nível (9) + TM |  |
| Needle Arm | grass | Físico | 60 | 100% | 2,7 s | — | 1 | — | 1 | 100% | — | 22,2 | C | B | nível (2) | 30% de chance de fazer o alvo recuar: o próximo golpe dele atrasa, e o que ele preparava se perde. |
| Double Hit | normal | Físico | 35×2 | 90% | 3 s | — | 1 | — | 1 | 100% | — | 21 | C | B | nível (9) | Acerta 2 vezes seguidas. |
| Crush Claw | normal | Físico | 75 | 95% | 4 s | — | 1 | — | 1 | 100% | — | 17,8 | C | B | nível (4) | 50% de chance de baixar a DEFESA do alvo por 10 s. |
| Dizzy Punch | normal | Físico | 70 | 100% | 4 s | — | 1 | — | 1 | 100% | — | 17,5 | C | B | nível (5) | 20% de chance de confundir o alvo por 4 s: às vezes ele bate em si mesmo. |
| Vital Throw | fighting | Físico | 70 | 100% | 4 s | 0,2 s | 1 | — | 1 | 100% | — | 17,5 | C | B | nível (6) |  |
| Force Palm | fighting | Físico | 60 | 100% | 3 s | — | 1 | — | 1 | 100% | — | 20 | C | B | nível (7) | 30% de chance de paralisar o alvo por 6 s: mais lento, e 1 em cada 4 golpes dele falha. |
| Wake-Up Slap | fighting | Físico | 60 | 100% | 3 s | — | 1 | — | 1 | 100% | — | 20 | C | B | nível (13) | Poder em dobro num alvo dormindo, que acorda com o tapa. |
| Peck | flying | Físico | 35 | 100% | 1,1 s | — | 1 | — | 1 | 100% | — | 29,2 | C | A | nível (29) |  |
| Fire Fang | fire | Físico | 65 | 95% | 3,5 s | — | 1 | — | 1 | 100% | — | 17,6 | C | B | nível (24) | 10% de chance de queimar o alvo por 8 s: perde vida aos poucos e bate mais fraco. 10% de chance de fazer o alvo recuar: o próximo golpe dele atrasa, e o que ele preparava se perde. |
| Ice Fang | ice | Físico | 65 | 95% | 3,5 s | — | 1 | — | 1 | 100% | — | 17,6 | C | B | nível (25) + TM | 10% de chance de congelar o alvo por 2 s (um golpe de FOGO descongela). 10% de chance de fazer o alvo recuar: o próximo golpe dele atrasa, e o que ele preparava se perde. |
| Thunder Fang | electric | Físico | 65 | 95% | 3,5 s | — | 1 | — | 1 | 100% | — | 17,6 | C | B | nível (21) | 10% de chance de paralisar o alvo por 6 s: mais lento, e 1 em cada 4 golpes dele falha. 10% de chance de fazer o alvo recuar: o próximo golpe dele atrasa, e o que ele preparava se perde. |
| Sucker Punch | dark | Físico | 80 | 100% | 8 s | — | 1 | — | 1 | 100% | — | 10 | C | C | nível (29) | Corta o golpe que o alvo estiver preparando. Sai mesmo logo depois de outro golpe (não espera a vez). |
| Tackle | normal | Físico | 35 | 95% | 1,1 s | — | 1 | — | 1 | 100% | — | 27,7 | D | A | nível (141) |  |
| Arm Thrust | fighting | Físico | 15×3 | 100% | 2 s | — | 1 | — | 1 | 100% | — | 22,5 | D | B | nível (2) | Acerta de 2 a 5 vezes seguidas. |
| Punishment | dark | Físico | — | 100% | 4 s | — | 1 | — | — | — | — | 15 | D | C | nível (8) | Cada aumento de atributo do alvo soma 20 de poder (de 60 a 120). |
| Poison Fang | poison | Físico | 50 | 100% | 2,7 s | — | 1 | — | 1 | 100% | — | 18,5 | D | B | nível (10) | 30% de chance de envenenar gravemente o alvo por 10 s: perde cada vez mais vida. |
| Pursuit | dark | Físico | 40 | 100% | 2 s | — | 1 | — | 1 | 100% | — | 20 | D | B | nível (38) + TM |  |
| Fury Attack | normal | Físico | 15×3 | 85% | 2 s | — | 1 | — | 1 | 100% | — | 19,1 | D | B | nível (24) | Acerta de 2 a 5 vezes seguidas. |
| Fury Swipes | normal | Físico | 18×3 | 80% | 2,7 s | — | 1 | — | 1 | 100% | — | 16 | D | C | nível (36) | Acerta de 2 a 5 vezes seguidas. |
| Draining Kiss | fairy | Especial | 50 | 100% | 4 s | — | 1 | — | 1 | 100% | — | 12,5 | D | C | nível (6) | Recupera metade do dano que causar. |
| DynamicPunch | fighting | Físico | 100 | 50% | 8 s | — | 1 | — | 1 | 100% | — | 6,3 | D | D | nível (5) | Confunde o alvo por 4 s: às vezes ele bate em si mesmo. |
| Thief | dark | Físico | 40 | 100% | 4 s | — | 1 | — | 1 | 100% | — | 10 | D | C | nível (4) |  |
| DoubleSlap | normal | Físico | 15×3 | 85% | 4 s | — | 1 | — | 1 | 100% | — | 9,6 | D | D | nível (15) | Acerta de 2 a 5 vezes seguidas. |
| Lick | ghost | Físico | 20 | 100% | 1,3 s | — | 1 | — | 1 | 100% | — | 15,4 | D | C | nível (14) | 30% de chance de paralisar o alvo por 6 s: mais lento, e 1 em cada 4 golpes dele falha. |
| Astonish | ghost | Físico | 30 | 100% | 2,7 s | — | 1 | — | 1 | 100% | — | 11,1 | D | C | nível (39) + TM | 30% de chance de fazer o alvo recuar: o próximo golpe dele atrasa, e o que ele preparava se perde. |
| Knock Off | dark | Físico | 20 | 100% | 2 s | — | 1 | — | 1 | 100% | — | 10 | D | C | nível (21) |  |
| Rage | normal | Físico | 20 | 100% | 2 s | — | 1 | — | 1 | 100% | — | 10 | D | C | nível (24) |  |
| Rock Smash | fighting | Físico | 20 | 100% | 2 s | — | 1 | — | 1 | 100% | — | 10 | D | C | HM | 50% de chance de baixar a DEFESA do alvo por 10 s. |
| Triple Kick | fighting | Físico | 10×3 | 90% | 4 s | — | 1 | — | 1 | 100% | — | 6,8 | D | D | nível (1) | Acerta 3 vezes seguidas. |
| Clamp | water | Físico | 35 | 75% | 4 s | — | 1 | — | 1 | 100% | — | 6,6 | D | D | nível (2) | Prende o alvo por 3 s: ele não anda e perde vida. |
| Leech Life | bug | Físico | 20 | 100% | 2,7 s | — | 1 | — | 1 | 100% | — | 7,4 | D | D | nível (13) + TM | Recupera metade do dano que causar. |
| Focus Punch | fighting | Físico | 150 | 100% | 6 s | 1 s | 1 | — | 1 | 100% | — | 4,2 | D | D | nível (1) + TM | Falha se o seu Pokémon levar um golpe enquanto se concentra. Demora 1 s para sair. |
| Constrict | normal | Físico | 10 | 100% | 1,1 s | — | 1 | — | 1 | 100% | — | 8,3 | D | D | nível (14) | 10% de chance de baixar a VELOCIDADE do alvo por 10 s. |
| Wrap | normal | Físico | 15 | 85% | 2 s | — | 1 | — | 1 | 100% | — | 6,4 | D | D | nível (17) | Prende o alvo por 3 s: ele não anda e perde vida. |
| Bind | normal | Físico | 15 | 75% | 2 s | — | 1 | — | 1 | 100% | — | 5,6 | D | D | nível (9) | Prende o alvo por 3 s: ele não anda e perde vida. |
| Fury Cutter | bug | Físico | 10 | 95% | 2 s | — | 1 | — | 1 | 100% | — | 4,8 | D | D | nível (16) |  |
| Endeavor | normal | Físico | — | 100% | 8 s | — | 1 | — | — | — | — | — | — | — | nível (19) | Deixa a vida do alvo igual à do seu Pokémon (de um chefe ou de um treinador, tira no máximo 10%). |
| Fake Out | normal | Físico | 40 | 100% | 10 s | — | 1 | — | 1 | 100% | — | — | — | — | nível (10) | Sai mesmo logo depois de outro golpe (não espera a vez). Faz o alvo recuar: o próximo golpe dele atrasa, e o que ele preparava se perde. |
| Flail | normal | Físico | — | 100% | 2,7 s | — | 1 | — | — | — | — | — | — | — | nível (22) | Mais forte quanto menos vida o seu Pokémon tem (até 200). |
| Frustration | normal | Físico | — | 100% | 2,6 s | — | 1 | — | — | — | — | — | — | — | nível (1) | Mais forte quanto menos o seu Pokémon gosta de você (até 102). |
| Guillotine | normal | Físico | — | 30% | 15 s | 0,8 s | 1 | — | — | — | — | — | — | — | nível (7) | Derruba de uma vez um selvagem do nível do seu Pokémon ou menor (acerta 30% mais a diferença de nível); de um chefe ou de um treinador, tira 1/4 da vida. |
| Horn Drill | normal | Físico | — | 30% | 15 s | 0,8 s | 1 | — | — | — | — | — | — | — | nível (7) | Derruba de uma vez um selvagem do nível do seu Pokémon ou menor (acerta 30% mais a diferença de nível); de um chefe ou de um treinador, tira 1/4 da vida. |
| Lovely Kiss | normal | Status | — | 75% | 10 s | — | 1 | — | — | — | — | — | — | — | nível (1) | Faz o alvo dormir por 2,5 s. |
| Return | normal | Físico | — | 100% | 2,6 s | — | 1 | — | — | — | — | — | — | — | nível (1) | Mais forte quanto mais o seu Pokémon gosta de você (até 102). |
| Revenge | fighting | Físico | 60 | 100% | 4 s | 0,6 s | 1 | — | 1 | 100% | — | — | — | — | nível (12) |  |
| Reversal | fighting | Físico | — | 100% | 2,7 s | — | 1 | — | — | — | — | — | — | — | nível (10) | Mais forte quanto menos vida o seu Pokémon tem (até 200). |
| Seismic Toss | fighting | Físico | — | 100% | 2 s | — | 1 | — | — | — | — | — | — | — | nível (9) | Dano pelo nível do seu Pokémon, sem contar ATAQUE nem DEFESA. |
| SmellingSalt | normal | Físico | 60 | 100% | 4 s | — | 1 | — | 1 | 100% | — | — | — | — | nível (2) |  |
| Spore | grass | Status | — | 100% | 10 s | — | 1 | — | — | — | — | — | — | — | nível (3) | Faz o alvo dormir por 2,5 s. |
| Super Fang | normal | Físico | — | 90% | 4 s | — | 1 | — | — | — | — | — | — | — | nível (5) | Tira metade da vida que o alvo tem (de um chefe ou de um treinador, no máximo 10%). |
| Sweet Kiss | fairy | Status | — | 75% | 12 s | — | 1 | — | — | — | — | — | — | — | nível (10) | Confunde o alvo por 4 s: às vezes ele bate em si mesmo. |
| Tickle | normal | Status | — | 100% | 6 s | — | 1 | — | — | — | — | — | — | — | nível (8) | Baixa o ATAQUE e a DEFESA do alvo por 10 s. |

## Segue o alvo (50)

| Golpe | Tipo | Cat. | Poder | Prec. | Recarga | Preparo | Alcance | Raio | Alvos na caça | Dano na caça | Desvio PvP | Poder/s | Caça | PvP | Origem | Descrição do jogo |
|---|---|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|:-:|:-:|---|---|
| Extrasensory | psychic | Especial | 80 | 100% | 2 s | 0,2 s | 6 | — | 1 | 100% | — | 40 | B | S | nível (15) | 10% de chance de fazer o alvo recuar: o próximo golpe dele atrasa, e o que ele preparava se perde. |
| Shadow Ball | ghost | Especial | 80 | 100% | 2,7 s | 0,2 s | 6 | — | 1 | 100% | — | 29,6 | B | A | nível (9) + TM | 20% de chance de baixar a DEF. ESP. do alvo por 10 s. |
| Power Whip | grass | Físico | 120 | 85% | 5 s | 0,2 s | 3 | — | 1 | 100% | — | 20,4 | B | B | nível (10) |  |
| Energy Ball | grass | Especial | 90 | 100% | 3,8 s | 0,2 s | 6 | — | 1 | 100% | — | 23,7 | B | A | nível (26) | 10% de chance de baixar a DEF. ESP. do alvo por 10 s. |
| Faint Attack | dark | Físico | 60 | 100% | 2 s | 0,2 s | 5 | — | 1 | 100% | — | 30 | C | S | nível (41) |  |
| Aura Sphere | fighting | Especial | 80 | 100% | 4 s | 0,2 s | 6 | — | 1 | 100% | — | 20 | C | B | nível (7) |  |
| Giga Drain | grass | Especial | 75 | 100% | 5 s | 0,2 s | 6 | — | 1 | 100% | — | 15 | C | C | nível (11) + TM | Recupera metade do dano que causar. |
| Magical Leaf | grass | Especial | 60 | 100% | 3 s | 0,2 s | 5 | — | 1 | 100% | — | 20 | C | B | nível (17) |  |
| Shock Wave | electric | Especial | 60 | 100% | 3 s | 0,2 s | 5 | — | 1 | 100% | — | 20 | C | B | nível (4) |  |
| Swift | normal | Especial | 60 | 100% | 3 s | 0,2 s | 5 | — | 1 | 100% | — | 20 | C | B | nível (30) + TM |  |
| Confusion | psychic | Especial | 50 | 100% | 4 s | 0,2 s | 5 | — | 1 | 100% | — | 12,5 | D | C | nível (48) + TM | 10% de chance de confundir o alvo por 4 s: às vezes ele bate em si mesmo. |
| Pain Split | normal | Físico | 60 | 100% | 20 s | 0,2 s | 5 | — | 1 | 100% | — | 3 | D | D | nível (1) |  |
| Mega Drain | grass | Especial | 40 | 100% | 4 s | 0,2 s | 5 | — | 1 | 100% | — | 10 | D | C | nível (22) | Recupera metade do dano que causar. |
| Absorb | grass | Especial | 20 | 100% | 2 s | 0,2 s | 5 | — | 1 | 100% | — | 10 | D | C | nível (26) + TM | Recupera metade do dano que causar. |
| Attract | normal | Status | — | 100% | 8 s | 0,2 s | 5 | — | — | — | — | — | — | — | nível (10) | Deixa o alvo apaixonado por 5 s: 1 em cada 4 golpes dele falha. |
| Beat Up | dark | Físico | 10 | 100% | 4 s | 0,2 s | 5 | — | 1 | 100% | — | — | — | — | nível (3) |  |
| Block | normal | Status | — | 100% | 24 s | 0,2 s | 5 | — | — | — | — | — | — | — | nível (8) | Impede o alvo de andar por 4 s. |
| Charm | fairy | Status | — | 100% | 6 s | 0,2 s | 5 | — | — | — | — | — | — | — | nível (23) | Baixa muito o ATAQUE do alvo por 10 s. |
| Curse | mystery | Status | — | 100% | 12 s | 0,2 s | 5 | — | — | — | — | — | — | — | nível (21) | Sobe o ATAQUE e a DEFESA e baixa a VELOCIDADE do seu Pokémon por 10 s. |
| Disable | normal | Status | — | 55% | 6 s | 0,2 s | 5 | — | — | — | — | — | — | — | nível (22) | Trava por 6 s o último golpe que o alvo usou. |
| Dream Eater | psychic | Especial | 100 | 100% | 2,7 s | 0,4 s | 7 | — | 1 | 100% | — | 37 | — | — | nível (10) | Só acerta um alvo dormindo; recupera metade do dano que causar. |
| Encore | normal | Status | — | 100% | 24 s | 0,2 s | 5 | — | — | — | — | — | — | — | nível (21) | Faz o alvo só repetir o último golpe que usou, por 4 s. |
| Fake Tears | dark | Status | — | 100% | 6 s | 0,2 s | 5 | — | — | — | — | — | — | — | nível (7) | Baixa muito a DEF. ESP. do alvo por 10 s. |
| Flatter | dark | Status | — | 100% | 8 s | 0,2 s | 5 | — | — | — | — | — | — | — | nível (7) | Sobe o AT. ESP. do alvo por 10 s. Confunde o alvo por 4 s: às vezes ele bate em si mesmo. |
| Foresight | normal | Status | — | 100% | 3 s | 0,2 s | 5 | — | — | — | — | — | — | — | nível (22) | Ainda não faz nada neste jogo: usá-lo só gasta a recarga. |
| Glare | normal | Status | — | 75% | 4 s | 0,2 s | 5 | — | — | — | — | — | — | — | nível (4) | Paralisa o alvo por 6 s: mais lento, e 1 em cada 4 golpes dele falha. |
| Kinesis | psychic | Status | — | 80% | 8 s | 0,2 s | 5 | — | — | — | — | — | — | — | nível (2) | Baixa a PRECISÃO do alvo por 10 s. |
| Lock-On | normal | Status | — | 100% | 24 s | 0,2 s | 5 | — | — | — | — | — | — | — | nível (12) | Ainda não faz nada neste jogo: usá-lo só gasta a recarga. |
| Mean Look | normal | Status | — | 100% | 24 s | 0,2 s | 5 | — | — | — | — | — | — | — | nível (15) | Impede o alvo de andar por 4 s. |
| Memento | dark | Status | — | 100% | 30 s | 0,2 s | 5 | — | — | — | — | — | — | — | nível (9) | Baixa muito o ATAQUE e o AT. ESP. do alvo por 10 s. |
| Mimic | normal | Status | — | 100% | 20 s | 0,2 s | 5 | — | — | — | — | — | — | — | nível (5) | Ainda não faz nada neste jogo: usá-lo só gasta a recarga. |
| Mind Reader | normal | Status | — | 100% | 24 s | 0,2 s | 5 | — | — | — | — | — | — | — | nível (9) | Ainda não faz nada neste jogo: usá-lo só gasta a recarga. |
| Miracle Eye | psychic | Status | — | 100% | 3 s | 0,2 s | 5 | — | — | — | — | — | — | — | nível (5) | Ainda não faz nada neste jogo: usá-lo só gasta a recarga. |
| Nightmare | ghost | Status | — | 100% | 8 s | 0,2 s | 5 | — | — | — | — | — | — | — | nível (1) | Ainda não faz nada neste jogo: usá-lo só gasta a recarga. |
| Odor Sleuth | normal | Status | — | 100% | 3 s | 0,2 s | 5 | — | — | — | — | — | — | — | nível (19) | Ainda não faz nada neste jogo: usá-lo só gasta a recarga. |
| Psych Up | normal | Status | — | 100% | 12 s | 0,2 s | 5 | — | — | — | — | — | — | — | nível (11) | Ainda não faz nada neste jogo: usá-lo só gasta a recarga. |
| Psywave | psychic | Especial | — | 80% | 2,7 s | 0,2 s | 6 | — | — | — | — | — | — | — | nível (9) | Dano ao acaso pelo nível do seu Pokémon (de metade a 1,5 vez). |
| Roar | normal | Status | — | 100% | 6 s | 0,9 s | 3 | — | — | — | — | — | — | — | nível (22) | Reduz a DEFESA de um único alvo em 1 estágio por 10 s, como Leer. Alcance de 3 casas. Não causa dano, empurra ou força troca. Recarga de 6 s. |
| Role Play | psychic | Status | — | 100% | 20 s | 0,2 s | 5 | — | — | — | — | — | — | — | nível (3) | Ainda não faz nada neste jogo: usá-lo só gasta a recarga. |
| Scary Face | normal | Status | — | 90% | 12 s | 0,2 s | 5 | — | — | — | — | — | — | — | nível (48) | Baixa muito a VELOCIDADE do alvo por 10 s. |
| Sheer Cold | ice | Especial | — | 30% | 15 s | 0,8 s | 7 | — | — | — | — | — | — | — | nível (10) | Derruba de uma vez um selvagem do nível do seu Pokémon ou menor (acerta 30% mais a diferença de nível); de um chefe ou de um treinador, tira 1/4 da vida. |
| Sketch | normal | Status | — | 100% | 30 s | 0,2 s | 5 | — | — | — | — | — | — | — | nível (1) | Ainda não faz nada neste jogo: usá-lo só gasta a recarga. |
| Spider Web | bug | Status | — | 100% | 12 s | 0,2 s | 5 | — | — | — | — | — | — | — | nível (2) | Impede o alvo de andar por 4 s. |
| Spite | ghost | Status | — | 100% | 12 s | 0,2 s | 5 | — | — | — | — | — | — | — | nível (10) | Ainda não faz nada neste jogo: usá-lo só gasta a recarga. |
| Swagger | normal | Status | — | 90% | 8 s | 0,2 s | 5 | — | — | — | — | — | — | — | nível (23) | Sobe muito o ATAQUE do alvo por 10 s. Confunde o alvo por 4 s: às vezes ele bate em si mesmo. |
| Taunt | dark | Status | — | 100% | 6 s | 0,2 s | 5 | — | — | — | — | — | — | — | nível (19) | Faz o alvo usar só golpes de dano por 5 s. |
| Torment | dark | Status | — | 100% | 8 s | 0,2 s | 5 | — | — | — | — | — | — | — | nível (3) | Impede o alvo de repetir o mesmo golpe por 8 s. |
| Transform | normal | Status | — | 100% | 30 s | 0,2 s | 5 | — | — | — | — | — | — | — | nível (2) | Ainda não faz nada neste jogo: usá-lo só gasta a recarga. |
| Trick | psychic | Status | — | 100% | 20 s | 0,2 s | 5 | — | — | — | — | — | — | — | nível (5) | Ainda não faz nada neste jogo: usá-lo só gasta a recarga. |
| Yawn | normal | Status | — | 100% | 12 s | 0,2 s | 5 | — | — | — | — | — | — | — | nível (22) | Faz o alvo dormir por 2,5 s, 2 s depois de acertar. |

## Fúria (vários golpes seguidos) (3)

| Golpe | Tipo | Cat. | Poder | Prec. | Recarga | Preparo | Alcance | Raio | Alvos na caça | Dano na caça | Desvio PvP | Poder/s | Caça | PvP | Origem | Descrição do jogo |
|---|---|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|:-:|:-:|---|---|
| Thrash | normal | Físico | 90×3 | 100% | 2,3 s | 2,4 s | 1 | — | 1 | 100% | — | 90,3 | A | S | nível (17) | Depois, o seu Pokémon fica confuso por 4 s. |
| Outrage | dragon | Físico | 90×3 | 100% | 2,7 s | 2,4 s | 1 | — | 1 | 100% | — | 82 | A | S | nível (4) + TM | Depois, o seu Pokémon fica confuso por 4 s. |
| Petal Dance | grass | Especial | 70×3 | 100% | 2 s | 2,4 s | 1 | — | 1 | 100% | — | 70,2 | A | S | nível (9) | Depois, o seu Pokémon fica confuso por 4 s. |

## No próprio Pokémon (62)

| Golpe | Tipo | Cat. | Poder | Prec. | Recarga | Preparo | Alcance | Raio | Alvos na caça | Dano na caça | Desvio PvP | Poder/s | Caça | PvP | Origem | Descrição do jogo |
|---|---|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|:-:|:-:|---|---|
| Acid Armor | poison | Status | — | 100% | 3 s | — | — | — | — | — | — | — | — | — | nível (5) | Sobe muito a DEFESA do seu Pokémon por 10 s. |
| Agility | psychic | Status | — | 100% | 4 s | — | — | — | — | — | — | — | — | — | nível (69) | Sobe muito a VELOCIDADE do seu Pokémon por 10 s. |
| Amnesia | psychic | Status | — | 100% | 6 s | — | — | — | — | — | — | — | — | — | nível (32) | Sobe muito a DEF. ESP. do seu Pokémon por 10 s. |
| Aqua Ring | water | Status | — | 100% | 20 s | — | — | — | — | — | — | — | — | — | nível (20) | Recupera 10% da vida na hora e mais 10% a cada 2 s, até somar 50%. O seu Pokémon continua andando e lutando. |
| Aromatherapy | grass | Status | — | 100% | 20 s | — | — | — | — | — | — | — | — | — | nível (5) | Cura o estado do seu Pokémon (veneno, queimadura, paralisia...). |
| Barrier | psychic | Status | — | 100% | 4 s | — | — | — | — | — | — | — | — | — | nível (7) | Sobe muito a DEFESA do seu Pokémon por 10 s. |
| Baton Pass | normal | Status | — | 100% | 15 s | — | — | — | — | — | — | — | — | — | nível (19) | Não troca Pokémon: durante o combate, o próximo só entra após um desmaio |
| Belly Drum | normal | Status | — | 100% | 30 s | — | — | — | — | — | — | — | — | — | nível (7) | Gasta metade da vida e leva o ATAQUE do seu Pokémon ao máximo por 10 s. |
| Bulk Up | fighting | Status | — | 100% | 6 s | — | — | — | — | — | — | — | — | — | nível (3) | Sobe o ATAQUE e a DEFESA do seu Pokémon por 10 s. |
| Calm Mind | psychic | Status | — | 100% | 6 s | — | — | — | — | — | — | — | — | — | nível (12) | Sobe o AT. ESP. e a DEF. ESP. do seu Pokémon por 10 s. |
| Camouflage | normal | Status | — | 100% | 20 s | — | — | — | — | — | — | — | — | — | nível (2) | Ainda não faz nada neste jogo: usá-lo só gasta a recarga. |
| Charge | electric | Status | — | 100% | 12 s | — | — | — | — | — | — | — | — | — | nível (16) | Ainda não faz nada neste jogo: usá-lo só gasta a recarga. |
| Conversion | normal | Status | — | 100% | 15 s | — | — | — | — | — | — | — | — | — | nível (3) | Ainda não faz nada neste jogo: usá-lo só gasta a recarga. |
| Conversion 2 | normal | Status | — | 100% | 20 s | — | — | — | — | — | — | — | — | — | nível (3) | Ainda não faz nada neste jogo: usá-lo só gasta a recarga. |
| Cosmic Power | psychic | Status | — | 100% | 6 s | — | — | — | — | — | — | — | — | — | nível (8) | Sobe a DEFESA e a DEF. ESP. do seu Pokémon por 10 s. |
| Counter | fighting | Físico | — | 100% | 10 s | — | — | — | — | — | — | — | — | — | nível (11) | Ainda não faz nada neste jogo: usá-lo só gasta a recarga. |
| Defend Order | bug | Status | — | 100% | 12 s | — | — | — | — | — | — | — | — | — | nível (1) | Sobe a DEFESA e a DEF. ESP. do seu Pokémon por 10 s. |
| Defense Curl | normal | Status | — | 100% | 3 s | — | — | — | — | — | — | — | — | — | nível (28) | Sobe a DEFESA do seu Pokémon por 10 s. |
| Destiny Bond | ghost | Status | — | 100% | 20 s | — | — | — | — | — | — | — | — | — | nível (10) | Somente no manual: aura azul por 4 s, recarga de 20 s. Devolve ao agressor 50% do HP perdido em cada golpe direto ao qual sobreviver, sem reduzir o dano recebido. Golpes fatais, veneno, recuo e outros reflexos não ativam o efeito. Não funciona contra lendários nem bosses. |
| Detect | fighting | Status | — | 100% | 8 s | — | — | — | — | — | — | — | — | — | nível (14) | Sai mesmo logo depois de outro golpe (não espera a vez). Protege o seu Pokémon de todo golpe, menos o Feint, por 1 s; de novo em menos de 10 s, pode falhar. |
| Double Team | normal | Status | — | 100% | 8 s | — | — | — | — | — | — | — | — | — | nível (24) | Sobe a EVASÃO do seu Pokémon por 10 s. |
| Dragon Dance | dragon | Status | — | 100% | 6 s | — | — | — | — | — | — | — | — | — | nível (7) | Sobe o ATAQUE e a VELOCIDADE do seu Pokémon por 10 s. |
| Endure | normal | Status | — | 100% | 6 s | — | — | — | — | — | — | — | — | — | nível (20) | Sai mesmo logo depois de outro golpe (não espera a vez). Aguenta por 3 s: o primeiro golpe que derrubaria o seu Pokémon deixa ele com 1 de vida. Numa batalha, só 1 vez. |
| Focus Energy | normal | Status | — | 100% | 20 s | — | — | — | — | — | — | — | — | — | nível (41) | Ainda não faz nada neste jogo: usá-lo só gasta a recarga. |
| Growth | normal | Status | — | 100% | 3 s | — | — | — | — | — | — | — | — | — | nível (25) | Sobe o ATAQUE e o AT. ESP. do seu Pokémon por 10 s. |
| Grudge | ghost | Status | — | 100% | 20 s | — | — | — | — | — | — | — | — | — | nível (5) | Ainda não faz nada neste jogo: usá-lo só gasta a recarga. |
| Harden | normal | Status | — | 100% | 4 s | — | — | — | — | — | — | — | — | — | nível (41) | Sobe a DEFESA do seu Pokémon por 10 s. |
| Heal Bell | normal | Status | — | 100% | 20 s | — | — | — | — | — | — | — | — | — | nível (4) | Cura o estado do seu Pokémon (veneno, queimadura, paralisia...). |
| Heal Order | bug | Status | — | 100% | 20 s | — | — | — | — | — | — | — | — | — | nível (1) | Recupera metade da vida do seu Pokémon. |
| Howl | normal | Status | — | 100% | 3 s | — | — | — | — | — | — | — | — | — | nível (9) | Sobe o ATAQUE do seu Pokémon por 10 s. |
| Ingrain | grass | Status | — | 100% | 20 s | — | — | — | — | — | — | — | — | — | nível (12) | Enraíza o seu Pokémon por 10 s: não anda, mas recupera vida aos poucos. |
| Iron Defense | steel | Status | — | 100% | 8 s | — | — | — | — | — | — | — | — | — | nível (15) | Sobe muito a DEFESA do seu Pokémon por 10 s. |
| Magic Coat | psychic | Status | — | 100% | 8 s | — | — | — | — | — | — | — | — | — | nível (4) | Ainda não faz nada neste jogo: usá-lo só gasta a recarga. |
| Meditate | psychic | Status | — | 100% | 3 s | — | — | — | — | — | — | — | — | — | nível (7) | Sobe o ATAQUE do seu Pokémon por 10 s. |
| Milk Drink | normal | Status | — | 100% | 20 s | — | — | — | — | — | — | — | — | — | nível (1) | Recupera metade da vida do seu Pokémon. |
| Minimize | normal | Status | — | 100% | 6 s | — | — | — | — | — | — | — | — | — | nível (10) | Sobe a EVASÃO do seu Pokémon por 10 s. |
| Mirror Coat | psychic | Especial | — | 100% | 10 s | — | — | — | — | — | — | — | — | — | nível (9) | Ainda não faz nada neste jogo: usá-lo só gasta a recarga. |
| Moonlight | fairy | Status | — | 100% | 20 s | — | — | — | — | — | — | — | — | — | nível (8) | Recupera metade da vida do seu Pokémon. |
| Morning Sun | normal | Status | — | 100% | 20 s | — | — | — | — | — | — | — | — | — | nível (2) | Recupera metade da vida do seu Pokémon. |
| Nasty Plot | dark | Status | — | 100% | 6 s | — | — | — | — | — | — | — | — | — | nível (24) | Sobe muito o AT. ESP. do seu Pokémon por 10 s. |
| Protect | normal | Status | — | 100% | 8 s | — | — | — | — | — | — | — | — | — | nível (37) | Sai mesmo logo depois de outro golpe (não espera a vez). Protege o seu Pokémon de todo golpe, menos o Feint, por 1 s; de novo em menos de 10 s, pode falhar. |
| Recover | normal | Status | — | 100% | 20 s | — | — | — | — | — | — | — | — | — | nível (21) | Recupera metade da vida do seu Pokémon. |
| Recycle | normal | Status | — | 100% | 20 s | — | — | — | — | — | — | — | — | — | nível (5) | Ainda não faz nada neste jogo: usá-lo só gasta a recarga. |
| Refresh | normal | Status | — | 100% | 6 s | — | — | — | — | — | — | — | — | — | nível (13) | Cura o estado do seu Pokémon (veneno, queimadura, paralisia...). |
| Rest | psychic | Status | — | 100% | 30 s | — | — | — | — | — | — | — | — | — | nível (34) | Recupera toda a vida e cura o estado, mas o seu Pokémon dorme 3 s. |
| Rock Polish | rock | Status | — | 100% | 6 s | — | — | — | — | — | — | — | — | — | nível (7) | Sobe muito a VELOCIDADE do seu Pokémon por 10 s. |
| Roost | flying | Status | — | 100% | 20 s | — | — | — | — | — | — | — | — | — | nível (15) | Recupera metade da vida do seu Pokémon. |
| Sharpen | normal | Status | — | 100% | 4 s | — | — | — | — | — | — | — | — | — | nível (1) | Sobe o ATAQUE do seu Pokémon por 10 s. |
| Slack Off | normal | Status | — | 100% | 20 s | — | — | — | — | — | — | — | — | — | nível (4) | Recupera metade da vida do seu Pokémon. |
| Snatch | dark | Status | — | 100% | 10 s | — | — | — | — | — | — | — | — | — | nível (2) | Ainda não faz nada neste jogo: usá-lo só gasta a recarga. |
| Softboiled | normal | Status | — | 100% | 20 s | — | — | — | — | — | — | — | — | — | nível (2) | Recupera metade da vida do seu Pokémon. |
| Splash | normal | Status | — | 100% | 3 s | — | — | — | — | — | — | — | — | — | nível (13) | Ainda não faz nada neste jogo: usá-lo só gasta a recarga. |
| Stockpile | normal | Status | — | 100% | 4 s | — | — | — | — | — | — | — | — | — | nível (12) | Sobe a DEFESA e a DEF. ESP. do seu Pokémon por 20 s. |
| Substitute | normal | Status | — | 100% | 20 s | — | — | — | — | — | — | — | — | — | nível (4) | Gasta 1/4 da vida num boneco que leva os golpes no lugar do seu Pokémon, por até 15 s. |
| Swallow | normal | Status | — | 100% | 12 s | — | — | — | — | — | — | — | — | — | nível (12) | Ainda não faz nada neste jogo: usá-lo só gasta a recarga. |
| Swords Dance | normal | Status | — | 100% | 4 s | — | — | — | — | — | — | — | — | — | nível (15) | Sobe muito o ATAQUE do seu Pokémon por 10 s. |
| Synthesis | grass | Status | — | 100% | 20 s | — | — | — | — | — | — | — | — | — | nível (18) | Recupera metade da vida do seu Pokémon. |
| Tail Glow | bug | Status | — | 100% | 6 s | — | — | — | — | — | — | — | — | — | nível (2) | Sobe muito o AT. ESP. do seu Pokémon por 10 s. |
| Tailwind | flying | Status | — | 100% | 10 s | — | — | — | — | — | — | — | — | — | nível (8) | Sobe muito a VELOCIDADE do seu Pokémon por 10 s. Os aliados a até 3 passos recebem o mesmo. |
| Teleport | psychic | Status | — | 100% | 8 s | — | 4 | — | — | — | — | — | — | — | nível (10) | Ainda não faz nada neste jogo: usá-lo só gasta a recarga. |
| Wish | normal | Status | — | 100% | 20 s | — | — | — | — | — | — | — | — | — | nível (7) | 2 s depois, recupera metade da vida do seu Pokémon. |
| Withdraw | water | Status | — | 100% | 3 s | — | — | — | — | — | — | — | — | — | nível (12) | Sobe a DEFESA do seu Pokémon por 10 s. |

## Usa outro golpe (5)

| Golpe | Tipo | Cat. | Poder | Prec. | Recarga | Preparo | Alcance | Raio | Alvos na caça | Dano na caça | Desvio PvP | Poder/s | Caça | PvP | Origem | Descrição do jogo |
|---|---|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|:-:|:-:|---|---|
| Assist | normal | Status | — | 100% | 6 s | — | — | — | — | — | — | — | — | — | nível (3) | Ainda não faz nada neste jogo: usá-lo só gasta a recarga. |
| Metronome | normal | Status | — | 100% | 6 s | — | — | — | — | — | — | — | — | — | nível (6) | Ainda não faz nada neste jogo: usá-lo só gasta a recarga. |
| Mirror Move | flying | Status | — | 100% | 6 s | — | — | — | — | — | — | — | — | — | nível (10) | Ainda não faz nada neste jogo: usá-lo só gasta a recarga. |
| Nature Power | normal | Status | — | 95% | 4 s | — | — | — | — | — | — | — | — | — | nível (6) | Ainda não faz nada neste jogo: usá-lo só gasta a recarga. |
| Sleep Talk | normal | Status | — | 100% | 3 s | — | — | — | — | — | — | — | — | — | nível (3) | Ainda não faz nada neste jogo: usá-lo só gasta a recarga. |

## Armadilha (1)

| Golpe | Tipo | Cat. | Poder | Prec. | Recarga | Preparo | Alcance | Raio | Alvos na caça | Dano na caça | Desvio PvP | Poder/s | Caça | PvP | Origem | Descrição do jogo |
|---|---|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|:-:|:-:|---|---|
| Spikes | ground | Status | — | 100% | 20 s | 0,3 s | 5 | 2 | — | — | — | — | — | — | nível (7) | Ainda não faz nada neste jogo: usá-lo só gasta a recarga. |
