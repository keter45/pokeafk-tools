# Mecânicas de combate usadas na tier list

Resumo do que já foi pesquisado no cliente do jogo (`game-copy/`) e combinado com o usuário, para não precisar procurar de novo a cada atualização da tier list. Escrito à mão; os números de golpes e espécies ficam nos arquivos gerados (`golpes.md`, `especies.md`, `dados.json`) e as constantes do modelo em `constantes.md`.

Cada item diz de onde veio:

- **[código]**: lido no cliente do jogo (arquivo e chave indicados).
- **[jogo]**: texto dos guias da Poképédia ou da interface.
- **[usuário]**: premissa ou decisão do usuário.
- **[estimativa]**: número nosso, sem medição; ajuste em `rank-pokemon.mjs` se o jogo mostrar outra coisa.

Última revisão: 2026-12-22 (cliente com Sinnoh, baixado no mesmo dia). As regras do ranking passo a passo estão em `regras.md`.

## Onde procurar no cliente

| O quê | Arquivo em `game-copy/assets/` | Como achar |
|---|---|---|
| Configuração de combate | `socialLinks-*.js` | `combat:{dmgScale:.6,gcd:{…}` (também `manual:` e `arena:`) |
| Catálogo de golpes e espécies | `selectStyle-*.js` | coletado por `collect-pokepedia.mjs` |
| Movimento do jogador | `main-*.js` | `stepMs(e,t){…}` e a constante de 267 ms |
| Precisão contra golpes que marcam o chão | `selectStyle-*.js` | `dodgeSoften` |
| Textos dos guias (pt-BR são as chaves) | `en-*.js` | procure a frase em português |

## Atributos

- **Atq e Atq. Esp.** [usuário, revisto em 2026-12-15]: até 2026-12-15 os golpes de dano seguiam o maior entre Atq e Atq. Esp. (corte de 15%, `MAIN_STAT_RATIO`). Agora todos entram na busca e a simulação escolhe pelos atributos reais: o jogo separa físico e especial por golpe, e o corte tirava golpes que rendiam mais (Earthquake da Mega Camerupt, Surf do Swampert, Shadow Ball do Banette).
- **Velocidade** [código + jogo]: encurta o intervalo geral entre golpes: `clamp(0,7 s; 2,0 s; 1,2 s × √((1,75·nível + 5) / Vel))` ("+10% de Velocidade, a espera fica cerca de 5% menor"). Paralisia multiplica o intervalo por 1,5.
- **Velocidade e movimento** [código]: o passo do Pokémon **não** depende do atributo Velocidade. Em `main-*.js`, `stepMs` devolve 445 ms com paralisia, 133 ms (`combat.stepMs.run`) com estágio de Velocidade positivo (Agility, Dragon Dance…) e 267 ms nos outros casos. O guia confirma: a paralisia deixa "o passo mais lento".
  - O usuário partiu da premissa de que Velocidade também é velocidade de movimento. O código mostra que só o estágio de Velocidade conta. O ranking segue o código: esquiva ×2 com estágio positivo, ×0,6 paralisado (`STEP_SECONDS`). A Velocidade base ainda conta pelo intervalo entre golpes. Se o jogo mudar isso, troque `walk()` no duelo.

## Golpes

Cada golpe tem forma, alcance (ou raio), recarga e preparo. O cartão do golpe no jogo mostra os três primeiros [jogo].

- **Recarga** [código + jogo]: a espera real é o maior entre a recarga do golpe, o intervalo do Pokémon e o preparo. Em batalha (treinadores, duelos), curas têm recarga 30 s (Rest 45 s) e golpes de sono 20 s (`arena.battleCd`); no máximo 4 curas (`arena.battleHeals`; Roost, Heal Order, Aqua Ring e Wish não estão nessa lista e não contam no limite). Hyper Beam e similares travam o usuário 1,5 s depois (`combat.rechargeMs`). O dano por segundo da simulação já usa isso.
- **Preparo (cast)** [jogo + usuário]: golpes com preparo marcam no chão onde vão acertar. Na caça não atrapalha a mira (selvagens não desviam, premissa do usuário), só ocupa o tempo. No PvP, dá tempo para o alvo sair.
- **Área** [código + usuário]: forma e raio. Na caça, mais alvos do bando de 3 (`PACK_SIZE`); com 2 ou mais alvos cada um leva 75% (`combat.areaFactor`). No PvP, área maior é mais difícil de desviar: sair dela custa passos (veja "Esquiva").
  - **Quadrados exatos** [código, 2026-12-22; `modelo/patterns.mjs`]: o disco de raio r cobre os quadrados com d² ≤ r² + r (raio 1 = 9, raio 2 = 21, raio 3 = 37); o cone de 90° cobre (r + 1)² − 1 (raio 2 = 8, raio 3 = 15, raio 4 = 24). A regra já existia no cliente anterior; o modelo usava um quarto de disco e contava quadrados a menos.
  - **Desenhos próprios** (`pattern`): cruz, X, meia-lua, martelo do Dragon Rush e outros têm os quadrados copiados do cliente. Um desenho desconhecido vira aviso no relatório do patch (`patternWarnings`).
- **Alcance** [usuário + estimativa]: quão longe o golpe chega. No PvP, atacar de longe mantém o atacante corpo a corpo afastado (veja "Alcance no PvP"). Corpo a corpo alcança 2 quadrados no MANUAL (`manual.meleeReach`).
- **Precisão** [código]: contra golpes que marcam o chão, a chance de errar pela precisão cai pela metade (`dodgeSoften: 0.5`). Em batalhas de arena (`arena.sureSleep: true`, Poképédia), golpes de sono nunca erram pela precisão: só esquiva, Protect ou imunidade ao sono os param.
- **Corpo a corpo e "segue o alvo"** [jogo]: não marcam o chão e acertam o alvo onde ele estiver, se continuar ao alcance; nunca são esquivados.
- **Não esperam a vez** [código + jogo, 2026-12-15]: Quick Attack, Mach Punch, ExtremeSpeed, Fake Out, Protect e Detect (`offGcd` na tabela de combate). Texto: "Sai mesmo logo depois de outro golpe (não espera a vez)". Em `main-*.js` o botão desses golpes ignora `gcdUntil` e usá-los não o muda. Os simuladores os põem entre os outros golpes, cada um na própria recarga (1,3 s no Quick Attack), ocupando 0,2 s (`OFF_GCD_SECONDS`, estimativa: investida de 2–5 quadrados a 16 por segundo). Por isso Scizor e Zangoose rendem muito no Boss: Metal Claw ou Slash no intervalo e Quick Attack no meio. Se o AUTO do servidor faz isso não aparece no cliente.
- **Crítico** [jogo + Gen 3]: o jogo tem crítico ("Um golpe crítico!", "Mais chance de acerto crítico"); a chance e o dano vêm da Gen 3: 1/16, 1/8 nos de crítico alto, dano 2×.
- **Recuo e dreno** [jogo]: "O seu Pokémon perde 1/3 (1/4) do dano que causar"; os golpes de dreno recuperam metade (Gen 3).

Formas (campo `target` do catálogo): `cone`, `circle` (em volta do usuário), `field`, `area` (no ponto mirado), `leap`, `beam` (linha), `projectile`, `dash` (investida), `melee`, `homing` (segue o alvo), `rampage` (Thrash/Outrage/Petal Dance), `self`, `borrow`, `trap`.

## Esquiva

- **Quem esquiva** [jogo]: só projéteis, feixes, investidas, cones, círculos, áreas e saltos (`TELEGRAPH_SHAPES`).
- **Caça** [jogo + usuário]: o guia "Faixas das caças" fala em esquiva de 30%, 40% e 50% nas faixas 4–6 (`combat.dodge`). Premissa do usuário: selvagens não desviam; o PvE ignora isso.
- **Treinadores** [jogo]: líderes desviam ou usam Protect contra um golpe que veem chegando, com chance de 10% no 1º ginásio até 38% no 8º e na Elite, e 60% no Campeão (`arena.dodge`); chefes de missão 10%; os outros treinadores não desviam.
- **PvP** [jogo + estimativa]: a Ranqueada é automática, "com a mesma inteligência dos dois lados"; duelos amistosos podem ser AUTO ou MANUAL. O código do servidor não está no cliente, então a esquiva do PvP é estimada:
  - nossos golpes: `clamp(0; 0,7; (aviso − 0,4 s − (passos para sair − 1) × 0,267 s) × 1,4)`. Passos para sair: o raio numa área centrada no alvo (`area`, `leap`), metade do raio num cone, círculo ou campo (o alvo pode estar em qualquer ponto), 1 nos outros. Assim área grande (Earthquake, Eruption, cones de 4) quase não é desviada, e golpe pequeno com preparo longo (Thunder, Fire Blast, SolarBeam) é. O mínimo subiu de 0,25 s para 0,4 s em 2026-11-28 (lutas gravadas).
  - **aviso** [código, 2026-12-01]: preparo + duração dos acertos + atraso do impacto (`impactDelayMs`: Future Sight 1,5 s) + viagem. A marca no chão dura `cast + distância ÷ speed` nos golpes em área com velocidade (Fire Blast 7, Sludge 5 quadrados/s; função `oT` em `main-*.js`) e nos que atravessam (`pierce`: Wing Attack, Low Kick, Megahorn a 16, Night Shade a 5; função `rT`). Outros projéteis e investidas caem no fim do preparo. A distância no PvP é estimada em 3 quadrados (`PVP_DISTANCE`).
  - **quem pode desviar** [código]: cada golpe da tabela de combate tem `dodge` (verdadeiro em projétil, feixe, investida, cone, círculo, área, salto e armadilha; falso em corpo a corpo, segue o alvo, fúria, campo e próprio). O modelo usa essa marca.
  - o oponente de referência: 25% (`INCOMING_DODGE`) dos golpes do especial erram e 8% (`INCOMING_DODGE_MELEE`, estimativa) dos do físico, porque corpo a corpo não marca o chão; menos enquanto o nosso Pokémon prepara um golpe ou dorme;
  - os dois lados: esquiva ×2 com estágio de Velocidade positivo e ×0,6 paralisado (passo de 133 ou 445 ms contra 267 ms).

## Arena: avisos e ritmo (gravado em 2026-11-27)

[código + medição] Gravado em 19 lutas contra treinadores (Daily, líder Giovanni e Elite Lorelei, conta Issues com Alakazam Nv. 80, sempre no AUTO). O gravador e os dados brutos saíram do projeto em 2026-12-03 e ficam fora do git, em `F:\Projetos\pokeafk-arquivo-automacao`; os números abaixo são o que ficou deles.

- **Desenho do aviso** [código, `drawTelegraphs` em `main-*.js`]: borda opaca `#f86048` (nossos: branca, 0,9) em volta dos quadrados. O preenchimento cresce do centro para fora: progresso `(agora − t0) / w`, quadrados já cheios com `rgba(248,96,72,0.25)` e a frente crescendo com `0.55`. O golpe cai quando a forma fica cheia (`w` = preparo + viagem); o aviso some 100 ms depois e esmaece em 150 ms.
- **Câmera na arena** [código]: `frameField` enquadra o campo inteiro e não segue o Pokémon. O campo (`field`: x, y, w, h e obstáculos `boxes`) limita os passos (`inPatch`).
- **Tempo visível dos avisos do oponente** (do primeiro quadro com a borda até sumir): 41 de 80 duraram menos de 200 ms (projéteis de 0,2 s, cones de 0,3 s); 13 entre 300 e 500 ms (linhas de 3–4 quadrados da Lorelei, losango 7×7 de raio 3 do Nidoqueen e do Gloom); 10 entre 450 ms e 1,5 s (3×3 de Koffing, Weezing, Kadabra e Drowzee: Poison Gas, Smog, Hypnosis e parecidos). Um passo leva 267 ms e a resposta chega depois da latência: **só os avisos de 450 ms ou mais dão para desviar reagindo**.
- **Golpes sem aviso**: 35 de 55 danos recebidos vieram sem aviso vermelho antes (corpo a corpo, `homing`, golpes rápidos demais para o quadro de 33 ms).
- **Ritmo do oponente** [medição]: os golpes do oponente vêm em intervalos regulares, quase sempre o intervalo geral dele ou a recarga do golpe: 2,0 s ± 30 ms (Treinador Ás Yuji, Campista Bryce), 1,2 s (Giovanni, Lorelei), 1,5 s. Depois de um golpe, o próximo dificilmente vem antes desse intervalo: é a janela para atacar e se reposicionar.

## Alcance no PvP

[usuário + estimativa] Atacar de longe afasta o atacante corpo a corpo. No duelo, contra o oponente de referência físico (corpo a corpo), cada golpe dele tem uma chance extra de não chegar de `KITE_MAX × clamp((alcance − 2) / 3)`: 0 com alcance de 2 quadrados ou menos, 15% com 5 ou mais. Vale o alcance do último golpe de dano usado e só quando o nosso Pokémon pode se mexer (sem preparo nem sono). O oponente especial (à distância) não é afetado.

**Andar mais rápido (2026-12-06)** [usuário + estimativa]: "no PvP, velocidade de movimento é um status muito poderoso, então Agility é uma skill muito forte: possibilita bater e correr, desviar de golpes e manter a distância, evitando golpes corpo a corpo". Com estágio de Velocidade positivo o passo cai de 267 para 133 ms (código), então o oponente corpo a corpo quase não alcança. A chance extra de ele errar passa a ser `KITE_FAST.ranged` (40%; 60% até 2026-12-15) × fatia do alcance + `KITE_FAST.melee` (20%; antes 30%, bater e correr) × o resto, na proporção de quanto o nosso Pokémon anda mais rápido que ele (`walk` nosso ÷ `walk` dele − 1, até 1: o dobro = tudo; oponente paralisado sem estágio nosso = 67%). Sem vantagem de passo, continua `KITE_MAX`. Soma-se à esquiva, que já dobrava com o estágio (25% → 50%). Os valores são estimativas. Com 60% e 30% e a esquiva de 25% também contra o físico, ~80% dos golpes dele não chegavam e um Agility valia 30 pontos de duelo (Skarmory); por isso foram reduzidos em 2026-12-15.

## PvP sem troca

[usuário + jogo] Não dá para trocar de Pokémon quando quiser no meio da luta, e a Ranqueada é automática. O Pokémon precisa ganhar sozinho: quem só aplica debuffs, ou prepara o oponente para outro bater, rende pouco. Por isso:

- o duelo de referência é 1 contra 1 e pesa 80% da nota (`PVP_DUEL_WEIGHT`);
- a referência da Gen 3 (Smogon/Showdown) pesa 20% (antes 30%), porque premia paredes e suportes que dependem do time;
- as Megas não existiam na Gen 3 e usam só o duelo (desde 2026-12-15; antes herdavam o tier da forma base);
- Protect e Detect: "de novo em menos de 10 s, pode falhar" [jogo]; o modelo falha metade das vezes nesse caso (estimativa).

## Caça (PvE)

- Bandos de 2 ou 3 a partir da faixa 4 (`combat.packSpawn`); o modelo usa 3.
- O AUTO usa o golpe pronto de maior poder × mesmo tipo × precisão [usuário], e reforços (Swords Dance…) uma vez, repetindo quando acabam.
- O dano por segundo vem de 3 simulações de 60 s, com recargas, intervalo e preparo.

## Golpes especiais

- **Fúria, recarga, recuo, erro, salto** [jogo, 2026-12-02]: textos de `describeMove` (`selectStyle-*.js`) e do guia "O combate" (`shell-*.js`): fúria "No fim, o Pokémon fica confuso" (4 s, `conf.ms`); "Na confusão, cada golpe tem 33% de chance de falhar e acertar o próprio Pokémon" (`conf.selfHitChance`); "Depois de acertar, o seu Pokémon fica 1,5 s sem agir" (`rechargeMs`); "Se errar, o seu Pokémon perde 1/8 da vida"; "No meio do salto, quase nenhum golpe acerta o seu Pokémon" (exceto Gust, Twister, Thunder e Sky Uppercut). Uma falha por confusão gasta o intervalo normal entre golpes (GCD) do Pokémon [usuário, 2026-12-02]; é o que o modelo usa. Detalhes em `regras.md` (6b) e o preço de cada golpe em `contrapartidas.md`.
- **Focus Punch** [jogo]: "falha se o seu Pokémon levar um golpe enquanto se concentra" (1 s). Modelado só na lista com TMs (decisão do usuário; veja `AGENTS.md`).
- **TMs** [jogo]: "usado num Pokémon compatível… é consumido". Saem ao acaso da TM Box. HMs são vendidas na Loja de Celadon e também são de uso único. Uma HM ou TM só entra no moveset se valer mais de 3% (`HM_MIN_GAIN`).
- **Golpes em ondas (Sinnoh)** [código, 2026-12-22]: `volley` (Ice Shard e parecidos: n pedras, 1 por segundo, a última com o dobro do poder), `spin` (Gyro Ball: n acertos de 1/n do poder), `rain` (ondas em quadrados diferentes; quem fica parado leva 1), `ripple` (anéis ou fileiras; cada alvo leva 1 vez), `stick` (gruda e explode depois). `back`, `follow` e `push` só mudam onde cada um termina e ficam fora do modelo.
- **Poder condicional** [código + estimativa, 2026-12-22]: o cliente dá as regras (Payback dobra se o alvo bateu no seu Pokémon em 3 s, Assurance se o alvo levou golpe em 2 s, Metal Burst ×1,5 se levou golpe em 3 s, Punishment 60 + 20 por aumento, Crush Grip e Wring Out de 60 a 120 pela vida do alvo, Trump Card 40/50/60/80/200, Fling 40/60/80). A simulação usa um poder médio fixo para cada um (`MODEL_POWER` em `patterns.mjs`): o de Trump Card (86) é a média do próprio jogo, os outros são estimativas nossas.
- Habilidades não existem no jogo (tiers da Smogon ajustados em `ABILITY_TIER_OVERRIDES`).

## Como atualizar

1. Se o jogo mudou, rode `node scripts/download-game.mjs` e confira as chaves da tabela "Onde procurar".
2. `node scripts/collect-pokepedia.mjs` (golpes e espécies) e, se preciso, `node scripts/collect-competitive.mjs`.
3. `node scripts/build-reference.mjs` regenera `golpes.md`, `especies.md`, `constantes.md` e `dados.json`.
4. Ajuste este arquivo à mão se alguma regra mudou, depois rode `build-data.mjs`, `build-userscript.mjs` e `build-tierlist-page.mjs`.
