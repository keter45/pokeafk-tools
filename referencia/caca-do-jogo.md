# A aba Caças do jogo e a Sugestão de hunt

Investigação de 2026-12-02 (pedido do usuário: "a página de caça do jogo recorrentemente não é a hunt ótima"). Cliente lido em `game-copy/` (`main-DwnDwzGZ.js`, `selectStyle-uaB8n7Vo.js`, `socialLinks-Clj6JuBw.js`). A cópia das contas está em `hunt-sim.mjs`, e a aba "Sugestão de hunt" de `tierlist.html` roda essas contas no navegador.

## O que a aba Caças do jogo faz

Mecânicas → Caças mostra 3 hunts para cada Pokémon da equipe: Mais XP, Mais dinheiro e Mais segura. "Como escolhemos: pela XP e pelo loot por hora com os golpes dele, menos as poções. Só lugares abaixo do nível dele."

As contas (função `OMe` e `G3` em `main-*.js`):

| Parte | Conta do jogo |
|---|---|
| Atributos (`z1`) | Gen 3 sem EV, natureza ±10% (índice n: sobe `[atk, def, spe, spa, spd][⌊n/5⌋]`, desce `[…][n % 5]`), × `shinyStats` (1,5) se shiny, × bônus de IV (soma 186 = +5%; de 163 a 186, linear até +2,5%) |
| Intervalo (`Ny`) | `clamp(0,7 s; 2,0 s; 1,2 s × √((1,75 × nível + 5) ÷ Vel))`, com o nível real do Pokémon |
| Recarga (`Sy`) | `max(intervalo, recarga do golpe)` |
| Dano (`Ly`, `J1`) | Gen 3: `⌊⌊⌊2×nível/5+2⌋ × poder × Atq ÷ Def⌋ ÷ 50⌋ + 2`, × 1,5 mesmo tipo, × tipo, × sorteio médio 92,5%, × `dmgScale` 0,6, × 0,75 com 2+ alvos, × fator do bando (só no dano recebido) |
| Precisão (`Py`) | precisão; em golpe que marca o chão a chance de errar cai pela metade (`dodgeSoften`) |
| Crítico (`Cy`) | +1/16 (1/8 nos golpes de crítico alto) |
| Dano por segundo (`G3`) | o golpe mais forte na taxa da recarga dele, o seguinte no tempo que sobra, até encher um golpe por intervalo |
| Bando (`xy`) | `clamp(1, 6, ⌈(nível recomendado − 5) ÷ 10⌉)`; com bando, área conta `1 + 0,65 × (bando − 1)` alvos |
| Selvagem | nível = meio da faixa (Hoenn remapeado: 175–275 → 200–300), IVs 15, natureza Hardy; vida e defesas × `bulk` em algumas hunts |
| Tempo por abate | `max(1,8 s ou 2,6 s com bando, 1,4 s + 1,2 × vida ÷ dano por segundo)` |
| Dano recebido | dano por segundo dos selvagens (4 últimos golpes aprendidos, ou os da hunt) × `[1, 1, 1,35, 3, 4,4, 5,6, 5,2][bando]` × tempo por abate |
| XP por abate (`xE`, `Q1`) | `max(1, ⌊expYield × corte × nível ÷ 7⌋ × 0,25, piso da região)`, × multiplicador da hunt para aquela espécie |
| XP/h | abates/h × XP por abate × bônus (VIP, boosts, guilda, Discord; treinador acima do Pokémon: +10% a cada 10 níveis, até +200%) |
| ₽/h | abates/h × loot por abate × bônus de drop − poções (`poções/h = abates/h × dano × custo por PS da poção × 1,3`) |

## Por que ela nem sempre acerta

O jogo só sugere uma hunt se:

- o nível recomendado não passa de 8 acima do Pokémon;
- **todos os selvagens estão pelo menos 20 níveis abaixo do Pokémon quando a hunt tem bando** (1 sem bando);
- o abate leva até 14 s e custa até 25% da vida.

A margem de 20 níveis tira hunts que rendem muito mais. Exemplo (simulação, Tyranitar Nv. 134, Adamant, IVs 31, Bite/Crunch/Earthquake/Rock Slide): Espeon · Mt. Mortar (Nv. 136) dá ~1,2 mi XP/h sem dano (Psíquico não acerta Sombrio), 50% a mais que a melhor que o jogo mostraria (Dragonite · Sevault Canyon, ~0,79 mi). Nas hunts que o jogo sugeriu na captura do usuário (National Park, Pattern Bush, Icefall Cave), a proporção entre elas bate com a simulação; os números absolutos do jogo são ~1,7× maiores pelos bônus de XP da conta.

## O ritmo real é o dos selvagens que aparecem (2026-12-02)

Medido pelo usuário: Tyranitar shiny Nv. 134 (Bite, Crunch, Earthquake, Rock Slide) no Magby · Burned Tower (Nv. rec. 114) fez **2.929 abates por hora** (Atividade da sessão: 3.364 abates), com 5 selvagens de pé por vez, juntos. A aba Caças do jogo estima ~1.385 (piso de 2,6 s por abate com bando).

O limite é o guia "Faixas das caças" (tabela em `shell-*.js`, valores em `socialLinks-*.js`, coletados em `hunting.spawn`):

| Faixa | Nv. rec. | Selvagens de pé por treinador | Como aparecem | Esquiva | Dano de cada um |
|---|---|---|---|---|---|
| 1 | até 15 | 4 | um a cada 1,5 s | — | 100% |
| 2–3 | 16–35 | 5–6 | um a cada 1,5 s | — | 50%, 33% |
| 4 | 36–45 | 7 | bandos de 2 ou 3 a cada 3 s | 30% | 25% |
| 5 | 46–55 | 8 | bandos de 2 ou 3 a cada 3 s | 40% | 20% |
| 6 | 56+ | 9 | bandos de 2 ou 3 a cada 3 s | 50% | 17% |

De pé = `max(instanceWildsPerPlayer 4, faixa + quotaPlus 3)`. Teto: **3.000 abates por hora** da faixa 4 em diante, 2.400 antes. O Tyranitar ficou a 98% do teto.

`hunt-sim.mjs` (`groupFight`, `spawnRate`): capacidade de abate = abates ÷ tempo da luta contra o bando (veja abaixo); ritmo = `(aparição^−p + capacidade^−p)^(−1/p)`, com p = 3,1 ajustado à medida do usuário (Tyranitar no Magby: capacidade ~6.800/h → 2.928/h; com a conta antiga, `killCapacity`, a capacidade era ~5.300/h e p = 4). A conta do jogo (`gamePerKill`, `gameHurt`) fica só para "o jogo sugeriria". A esquiva dos selvagens não entra (premissa do usuário: selvagens não desviam). O XP por abate bate com o jogo: 803 medido contra 476 calculado, a mesma proporção (~1,7×) dos bônus da conta.

Consequência: um Pokémon que derruba com 1 ou 2 golpes, e com golpe em área, chega ao teto; daí em diante o que separa as hunts é o XP por abate.

## Luta contra o bando (2026-12-04)

Pedido do usuário: "numa hunt ficam 3 a 5 selvagens ao mesmo tempo, em volta do Pokémon ou aglomerados (3 de um lado, 2 do outro); matar o alvo com 1 ou 2 golpes é crucial, senão os 5 batem juntos por um tempo indeterminado. É quase improvável recomendar uma hunt que demora mais de 2 golpes."

Antes, a capacidade de abate supunha que golpe em área acertava sempre `1 + 0,65 × (faixa − 1)` selvagens, e o dano recebido era o dano de um selvagem × o multiplicador de bando do jogo × o tempo por abate (que, no teto de aparição, ficava curto e escondia o dano). `groupFight` em `hunt-sim.mjs` troca isso por uma luta:

- Bando de 3 e de 5 selvagens (2 e 3 antes do Nv. rec. 36), da espécie de cada slot da hunt, em duas arrumações: **em volta** (cada um numa direção sorteada, a 1–2 quadrados) e **dois grupos** (metade de cada lado, a 2 quadrados, lado a lado). 6 sorteios de cada (`PACK`), com gerador próprio, então a página e o Node dão o mesmo número.
- O AUTO: alvo = o selvagem mais perto; golpe = o pronto que mais tira dele (dano × golpes × precisão). Intervalo = o do jogo; o golpe ocupa `max(intervalo, preparo + duração dos acertos)` e volta em `max(intervalo, recarga)`. Erro pela precisão e crítico (×2) sorteados.
- Quem o golpe acerta, pela forma (`target` do catálogo; `range`, `radius`, `width`, `pierce` entraram em `hunt-data.mjs`), com meio quadrado de folga: cone = leque de 90° cortado reto na frente, na direção do alvo (desenhos próprios em `modelo/patterns.mjs`); círculo = em volta do Pokémon; área e salto = em volta do alvo; feixe = linha até o alcance, com a largura; investida que atravessa (Wing Attack, Megahorn) = linha de 1 quadrado; o resto = só o alvo. Com 2+ alvos cada um leva 75% (`areaFactor`).
- Enquanto um selvagem está de pé, ele bate: dano por segundo dele contra o Pokémon (4 últimos golpes) × 1 ÷ faixa ("Dano de cada um").
- Resultado por hunt: **golpes por abate** (quantos golpes cada selvagem levou até cair), **vida perdida por minuto** (dano por abate × abates por minuto, em % da vida) e a capacidade de abate.

Efeito, Dragonite shiny Nv. 131 Impish (Wing Attack, Fly, Strength, Slam): Berry Forest 1,2 golpes por abate, ~1,9 mi XP/h, 18% da vida por minuto; Espeon · Mt. Mortar pedia 2,8 golpes e tira ~130% da vida por minuto (antes aparecia como 14% "por abate"). Na página, as hunts com mais de 2 golpes por abate (`PACK.maxHits`, `fewHits`) vão para o fim da tabela, depois de uma linha que explica, e nunca viram destaque (Mais XP, XP + shiny, Mais segura). "O jogo sugeriria" continua sendo o filtro do jogo e diz quando a hunt pede mais de 2 golpes.

Estimativas: os pontos de nascimento reais, o caminho até o bando, o tempo de virar para o alvo e a cura (poções, Leftovers) não entram.

**Desde 2026-12-22 este modelo (`fight: 'pack'`) vale só para a nota Hunt da tier list e para o Guia da Liga.** A Sugestão de hunt usa a caça contínua, abaixo.

## Caça contínua (2026-12-22)

Pedido do usuário: "a nossa sugestão de hunt está distante do real". O modelo do bando luta com um grupo por vez, com o Pokémon parado e cheio de vida. No jogo os selvagens chegam sem parar e se acumulam. `streamFight` (`modelo/hunt-sim.mjs`, `estimateHunt(..., { fight: 'stream' })`) joga 240 s da hunt em passos de 0,1 s, depois de 30 s de aquecimento.

| Regra | Valor | Fonte |
|---|---|---|
| Selvagens de pé por jogador | o maior entre 4 e faixa + 3 (9 na faixa 6) | `instanceWildsPerPlayer`, `quotaPlus` |
| Nascimento | um a cada 1,5 s; do Nv. rec. 36 em diante, bando de 2 ou 3 a cada 3 s | `wildSpawnEveryMs`, `packSpawn` |
| Lugar | raio de 6 quadrados, a 5 ou mais do Pokémon | `spawnAway`; o raio é **estimativa**: `huntRadius` é 9, mas no vídeo os selvagens só nascem no mato, uma mancha de ~8–13 × 8–10 quadrados |
| Golpes dos selvagens | os 4 últimos por nível, com recarga, alcance, precisão e efeitos; o melhor em 85% das vezes; dano dividido pelo bando | `combat.ai`, `packDamage`; a ordem (status útil antes do dano) é estimativa |
| Turno do Pokémon | uma ação por intervalo, também Bullet Punch e parecidos; o intervalo segue os estágios de Velocidade; com tudo em recarga, um golpe básico (poder 40) que vale 2 turnos | vídeo de 2026-12-22; `basicGcds` |
| Nível e dano | a vida de cada selvagem varia com o nível dentro da faixa; o dano varia de 85% a 100% | `levels` da hunt; fórmula do jogo |
| Status no Pokémon | queimadura e veneno 1/16 da vida a cada 2 s; Toxic de 1/32 a 5/32; sono e congelamento param, com 8 s de imunidade; paralisia: intervalo ×1,5 e 25% de falha; confusão, preso, semente, recuo | tabela `Ag` de `selectStyle-*.js`; queimadura (74 de 1.185) e sono vistos no vídeo |
| Reforço próprio | Calm Mind, Swords Dance e parecidos gastam um turno, de novo só quando o efeito acaba | premissa do usuário |
| Quem luta | quem vê o Pokémon a 6 quadrados, ou tem um vizinho lutando a 5 | `sight`, `assist` |
| Passo | 0,267 s por quadrado, dos dois lados | `stepMs` |
| Esquiva dos selvagens | 30%, 40% e 50% nas faixas 4, 5 e 6, só contra golpe que marca o chão com aviso de 0,52 s ou mais, e nunca enquanto preparam um golpe | chances: `dodge` e guia "Faixas das caças"; 0,52 s = `dodgeReactMs` (250 ms) + um passo (interpretação nossa) |
| Poção | abaixo de 70% da vida, uma a cada 7 s | "Usar Poção abaixo de" do usuário, lido no vídeo; `healCooldownMs` |
| Recuperação | 1% da vida por segundo, só sem selvagem lutando | `regenPerSec` |
| Desmaio | volta na hora com metade da vida | guia; o Reviver automático começa desligado, e o tempo até voltar não está no cliente |

- **Resultado:** o ritmo é o de abates na simulação, com teto no ritmo de nascimento. `standing` = média de selvagens de pé. `faintsHour` = desmaios por hora; com mais de um a hunt conta como "cai", e a página mostra em quanto tempo.
- **Medições (2026-12-22):** Analisador do usuário (79 h, 45 h, 6,8 h e 52 min, sem Reviver) contra o modelo com os atributos e golpes exatos das fichas (6.000 s simulados). Na página são 240 s, e os números variam alguns por cento:

  | Caça | Abates/h medido → modelo | Poções/h medido → modelo |
  |---|---|---|
  | Tyranitar Nv. 281 · Kirlia, Safari Zone | 2.967 → 2.994 | 0 → 0 |
  | Dragonite Nv. 261 · Combusken, Rota 113 | 2.983 → 2.963 | 122 → **325** |
  | Gardevoir Nv. 250 · Bagon, Meteor Falls | 2.967 → 2.968 | 190 → 226 |
  | Scizor Nv. 200 · Ralts, Rota 102 (Poção abaixo de 50%) | 2.595 → **2.922** | 37 → 26 |

  Antes desta revisão o modelo dava 207, 0 e 0 poções/h no Dragonite, no Gardevoir e no Scizor, e 3.000 abates/h no Scizor. O Dragonite piorou (o modelo já exagerava) e os outros dois melhoraram. O Scizor ainda sai 13% rápido demais.
- **Vídeos (40,7 s de Tyranitar e Dragonite; 63,5 s de Scizor e Gardevoir), contados quadro a quadro:**
  - **Uma ação por turno.** O Bullet Punch do Scizor gasta o turno inteiro no AUTO: 8 ações seguidas com 1,0 a 1,4 s entre elas (intervalo calculado: 1,03 s), embora o jogo o descreva como golpe que "não espera a vez". O modelo o intercalava de graça. Desde a v2.14.1 a tier list e a Liga também contam um turno.
  - **Golpe básico.** Com tudo em recarga, o Gardevoir dá um golpe fraco (65 a 86 de dano; a fórmula com poder 40 físico dá ~83) e perde ~2 turnos.
  - **Velocidade.** O Scary Face dos Bagon acumula e o intervalo dele vai de 0,93 s para 1,3 a 1,8 s.
  - **Esquiva do jogador.** Aparece "DESVIOU" sobre o Dragonite. No modelo, um golpe que marca o chão erra se o Pokémon já saiu dali andando ou na investida.
  - **Os selvagens batem demais no modelo.** Golpes recebidos por segundo, vídeo → modelo: Tyranitar ~0,4 → 0,9; Dragonite ~0,55 → 1,4; Gardevoir ~0,8 → 1,3; Scizor ~0,7 → 1,0. A causa não foi achada. Esperar um turno antes do primeiro golpe (regra anterior) ou alongar o intervalo deles aproxima o Dragonite e zera ou derruba as poções dos outros, então a espera saiu.
  - No Scizor e no Gardevoir havia outro jogador na mesma área. O modelo supõe que o Pokémon caça sozinho.
- **O que foi escolhido olhando estas caças:** o raio de 6 e o bando em quadrados vizinhos. Por isso elas não servem de prova independente. Nenhum valor muda de hunt para hunt.
- **Comparação anterior:** no Magby da Burned Tower o usuário mediu 2.929 abates/h, com ~5 selvagens de pé. O modelo dá 3.000 abates/h e ~2 de pé. O ritmo bate; os 5 de pé podem ser o pico, como no vídeo (até 5 ou 6, média de 2 a 3).
- **Efeito (versão de antes dos status):** o dano recebido sobe muito onde os selvagens se acumulam. Tyranitar no Magcargo: 2.992 → 2.610 abates/h e vida de 0% para 48% por minuto. Dragonite no Volbeat: vida de 90% para 229% por minuto.
- **Precisão do sorteio:** contra 6.000 s simulados, 240 s erram ~1,4% a 3,3% nos abates (mediana), e nenhuma hunt mudou de lado entre recomendada e não recomendada em dois Pokémon testados.
- **Estimativas:** o AUTO anda até o selvagem mais próximo e usa o melhor golpe pronto que alcança. Os efeitos dos golpes do Pokémon nos selvagens (paralisia do ThunderPunch, por exemplo) não entram.
- **Na página** (`web/src/features/hunt/simulation.ts`) as 693 hunts rodam em fatias de ~15 ms, com "Simulando… N%". Filtros e ordem não simulam de novo. A busca do melhor moveset usa o mesmo motor e pula a hunt em que nem o golpe mais forte derruba em 2 golpes.

## O que a Sugestão de hunt faz

- O usuário informa espécie, nível, natureza, IVs, shiny e até 4 golpes (por nível na linha evolutiva, HM e TM compatíveis), o nível do treinador e o bônus de XP ativo.
- Todas as hunts (sem limite de nível por padrão desde 2026-12-10; o usuário pode restringir por níveis acima) são simuladas com as contas acima, ordenadas por XP/h, ₽/h líquido, XP + shiny S/A, menos dano ou abate mais rápido, com filtro de região. "Jogo: sugere" marca as que passariam no filtro do jogo.

## Melhor moveset para caçar (2026-12-06)

Pedido do usuário: "analisar a troca do moveset para todos os possíveis para o Pokémon, incluindo HM, para melhorar ou achar uma hunt melhor"; as TMs da Mini TM Box "são baratas, dá para usar".

- **Golpes testados:** os por nível da linha evolutiva até o nível do Pokémon, mais, se marcados no painel, as HMs da Loja de Celadon, as 20 TMs da Mini TM Box e as TMs raras da TM Box e da Sinnoh TM Box (desligadas por padrão). A Mini TM Box sorteia 1 entre 20 TMs de ataque básico, 5% cada (lista `s0` em `selectStyle-*.js`; `collect-pokepedia.mjs` marca essas TMs com `mini: true`). Só golpes de dano contam: a simulação deixa os de status de fora.
- **Busca** (`searchMovesetSteps` em `hunt-sim.mjs`): subida de encosta a partir dos golpes atuais e dos 4 golpes mais fortes sozinhos; a cada passo, troca, acrescenta ou tira um golpe e fica com o que mais melhora. A nota de um moveset é a XP/h da melhor hunt com até 2 golpes por abate, com os filtros da aba (região, níveis acima). Para não simular todas as hunts a cada moveset, as hunts vão do maior teto de XP/h para o menor (`huntCeiling`: todos os selvagens que aparecem derrubados, XP por abate × ritmo de aparição) e a conta para quando nenhuma hunt restante passa do valor a bater.
- **Golpe pago precisa compensar:** uma HM ou TM rara que ele ainda não tem só entra se der 3% a mais de XP/h (a regra `HM_MIN_GAIN` da tier list); uma Mini TM, 1%. Sem isso, a busca trocava um golpe grátis por 3 HMs (₽5,5 mi) por menos de 1% (Dragonite).
- **Custos de golpes fortes, agora na luta contra o bando:** depois da fúria (Thrash, Outrage, Petal Dance) o Pokémon fica confuso (`selfConf`, 4 s) e cada golpe tem 33% de falhar e acertar a si mesmo (poder 40 sem tipo), gastando só o intervalo; Hyper Beam trava 1,5 s depois de acertar. Antes a busca sugeria Thrash no lugar de HMs. Isso também muda os números da tabela para quem usa esses golpes (Dragonite com Outrage e Hyper Beam: ~1,18 mi → ~0,97 mi XP/h).
- **Na página:** "✨ Achar o melhor moveset" no bloco de golpes roda a busca em fatias de ~30 ms (a página continua respondendo; 1 a 5 s). O cartão "Moveset sugerido" fica acima dos destaques com os golpes (de onde vem cada um: nível, preço da HM, Mini TM Box, TM Box), a melhor hunt e o ganho sobre os golpes atuais, e "Usar este moveset" troca os golpes do formulário. Se sobrar vaga, ela fica livre: outro golpe de dano não ajuda e os de status não entram na conta.
- Exemplos (Node, IVs 31, HMs e Mini TMs): Dragonite Nv. 150 (Hyper Beam, Surf, Outrage, Slam; ~0,95 mi) → Wing Attack, Fly, Slam em Berry Forest, ~1,81 mi; com TMs raras, Earthquake e Dive levam a Rota 43 (Houndoom), ~2,8 mi. Tyranitar Nv. 134 (Rock Slide, Crunch) → + Surf, ~1,84 mi em Ice Path. Feraligatr Nv. 100 → Hydro Pump, Surf, Water Gun, Waterfall, +8%.

## Vida perdida e poções (2026-12-06)

Pedido do usuário: "temos muitas sugestões que mostram o dano tomado muito alto por minuto, ou seja, não é viável para hunt: o Pokémon morre e não mata o alvo". Regras do jogo (módulo de configuração `socialLinks-*.js` e guias "Vida e Centro Pokémon" e "Itens e bolsa" da Poképédia em `shell-*.js`, lidos em 2026-12-06):

- Na caça, o Pokémon em campo recupera `regenPerSec` = 1% da vida por segundo **quando nenhum selvagem está lutando com ele**; fora da caça, a equipe toda.
- Poções e frutas dividem uma espera de `healCooldownMs` = 7 s. Cada cura recupera PS fixos: fruta 10, Poção 20, Superpoção 60, Hiperpoção 200 (₽1.200; Superpoção ₽700, Fruta Oran ₽2). Abaixo de `healDangerFrac` (50%) da vida o AUTO usa a cura marcada mais barata que recupera pelo menos 75% do que falta.
- As curas automáticas ficam desligadas contra treinadores, chefes, duelos e guerra de guildas.

No modelo (`estimateHunt`): **vida perdida por minuto** (`lossMinute`) = o que o bando tira lutando (`hurtMinute`) menos o que ele recupera parado esperando o próximo bando (1%/s × fração parada, `1 − ritmo ÷ capacidade`). Hiperpoções por hora = `lossMinute × PS × 60 ÷ 200` (`potionsHour`, `potionCostHour`, no `title` da coluna). Perder mais PS por minuto do que as poções curam (60 ÷ 7 × 200 = ~1.714 PS) = cai (`dies`, a coluna mostra "cai"). `viable(row, maxLoss)` = até 2 golpes por abate, não cai e vida perdida até `maxLoss` (`PACK.maxLoss`, 100% por minuto; ~2,5 Hiperpoções por minuto num Pokémon de 480 PS, ~₽180 mil/h). A página tem o seletor "Vida perdida até" (25%, 50%, 100%, 150%, 200% ou "até as poções darem conta"; `huntForm.maxLoss`, `Infinity` salvo como `null`). As que não são recomendadas vão para baixo da linha de separação com o motivo no `title` e nunca são destacadas; a busca do melhor moveset só conta hunts recomendadas. O limite de 100% é escolha do modelo, não do jogo (a aba Caças do jogo usa até 25% da vida por abate na estimativa dela).

## Loot, venda de capturas e ₽/h (2026-12-07)

A coluna ₽/h multiplica os abates estimados por hora pela soma do loot médio e do lucro das capturas. A tabela tem os mesmos números usados pela tier list Hunt quando os parâmetros são iguais.

- **Loot** (`modelo/loot.mjs`): a Poképédia fornece os drops por espécie (`Kl`) e o preço de venda dos itens (`y[item].sell`, com a regra de itens sem venda de `he`). A chance usa a escala de `ec`/`eu`: o valor de referência é nível × curva de loot no ponto médio da hunt principal da espécie. O valor cresce no nível selvagem, preserva drops marcados como fixos e concentra o excedente no item comum variável de maior valor, quando há um. Em Kanto, a regra `Zm` reserva pedras a evoluções e espécies fortes da lista do jogo.
- **Cortes** (`To`, `nc`, `ru` e `su`): chance efetiva pela taxa do principal (25% na maioria das hunts), pelo corte do local e pelos tetos. O teto por hunt (Johto ₽200, Hoenn ₽250; por hunt em Sinnoh, na Fronteira e na Outland, veja abaixo) usa a média ponderada de todos os slots e níveis. O mesmo fator é aplicado à tabela principal da simulação (terra, Surf ou vara). Os números consideram Boost de Drop igual a 1.
- **Teto de ₽ por hunt** (`iu`, `i8`, `E8`, lido em 2026-12-25; `huntGold` na coleta): vale para cada selvagem e para a média da hunt. Sinnoh: 0,97 milhão de ₽/h, 1 milhão do Nv. 450, 1,05 milhão do Nv. 470 e 1,1 milhão com as oito insígnias, dividido por 2.450 abates/h (₽396 a ₽449). Fronteira: ₽270 a ₽316, com taxa de loot 3,85 vezes a normal. Outland: ₽370 + 0,99 por nível acima do 306, com a mesma taxa (Gyarados, 17 vezes). O aumento de 25% da venda na Fronteira e na Outland vem depois do teto. Fora do modelo: os freios da Outland pelo nível do Pokémon (`brake`) e pelo ritmo de ₽ por hora (`lootPace`).
- **Venda das capturas e custo de poções:** VIP ligado, uma Ultra Ball de ₽130 por abate e margem de 5% sobre o gasto (₽6,50 por abate em média). O saldo líquido (`netGoldHour`) já desconta o custo das poções usadas por hora (Hiperpoção, Poção Sagrada e Poção da Névoa conforme região e nível). Preços do Mercado da Comunidade ficam fora de ₽/h. A perda de vida continua determinando se uma hunt é recomendada.

## Como o Pokémon chega à aba (2026-12-02)

- **Link da ficha (userscript, v2.0.12):** na ficha do Pokémon (PC → Ver ficha), a seção "Moveset recomendado" tem "Simular hunts deste Pokémon ↗". O link leva os **atributos atuais exatos** (`.lab-stats .lab-stat-n strong`, ordem HP, Atq, Def, At. esp., Def. esp., Vel; já com natureza, shiny, IVs e boost), o nível (`.lab-level`), o shiny (`.lab-shiny`) e os golpes conhecidos (`.mv-name`). Só lê a tela; quem clica é o jogador. O cartão do PC é um `<button>` e não aceita link dentro.
- **Endereço:** `tierlist.html#hunt?dex=248&lv=134&shiny=1&stats=…` ou `&ivs=29,23,24,15,27,23&nat=Naughty`, `&moves=ROCK SLIDE|CRUNCH`, `&trainer=134`. "Copiar link" gera o endereço da simulação aberta.
- **Print (OCR no navegador, Tesseract.js 5.1.1 da jsdelivr, carregado só ao usar):** botão "Ler print do jogo" ou Ctrl+V. Lê o print 3 vezes (cinza, preto e branco forte, invertido) e usa a **posição de cada palavra** (2026-12-04, depois de prints de um Dragonite shiny que saíam com os atributos errados):
  - **Ficha ("Atributos e potencial"):** os seis números grandes numa grade 2×3 (HP, Ataque, Defesa / At. esp., Def. esp., Velocidade) viram os **atributos exatos** (`sheetStats`), e o primeiro número pequeno à direita de cada um é o IV. O nível só vale escrito "Nv." (na ficha, "IV 28" era lido "NV 28").
  - **Cartão do PC:** a linha dos IVs por posição (`cardIvSlots`; "2719" lido como uma palavra vale duas casas). As casas que a leitura geral perdeu (o contorno colorido que o PokeAFK Tools põe nos IVs que contam atrapalhava: HP 12 e Vel 28 sumiam) são lidas de novo uma a uma, recortadas, sem as cores fortes, por um leitor só de dígitos (`readCell`); cada casa ganha mais um voto dele. O número do **Poder** (laranja) também é relido assim quando falta (`powerFromCrop`); o ponto do milhar às vezes vira dígito ("25869"), então as duas leituras são tentadas.
  - A natureza aceita até 2 letras erradas na linha do Poder, juntando palavras partidas ("Ir gish" → Impish), e o Poder decide quando a natureza lida não fecha a conta.
  - O **Poder** (soma dos 6 atributos) escolhe, entre os valores lidos de cada IV (qualquer valor para até 2 IVs não lidos), a combinação que fecha a conta, e diz se é shiny; o percentual de IV ("75%") desempata. Sem Poder, o shiny fica como estava e o aviso pede para marcar (o ★ ao lado do nome).
  - O status diz o que foi lido e o que não foi. Os atributos ficam num bloco editável (abaixo).
  - Testado com 4 prints do usuário (cartão do PC claro e escuro, ficha clara e escura, Dragonite shiny Nv. 131 Impish, IVs 12/27/19/26/27/28): os quatro dão 592/586/457/405/453/376, iguais à ficha. As fichas recortadas não mostram espécie nem nível: ficam os do formulário, e o status avisa.
- **Atributos editáveis (pedido do usuário, 2026-12-04):** bloco "Atributos" no painel, com os 6 números em uso. Calculados (nível, natureza, IVs, shiny) por padrão; digitar por cima faz os seis valerem (`statsFrom` = `manual`, borda de destaque e "↺ Calcular pelos IVs" para voltar). Os do link da ficha (`ficha`) e do print da ficha (`print`) entram do mesmo jeito. Mudar espécie, nível, natureza, IVs ou shiny volta a calcular.
- **Conferência da fórmula:** o Poder 2.953 do cartão bate exatamente com a soma dos atributos calculados (shiny ×1,5, Naughty, bônus de IV).

## Ainda falta (próximas fases)

- **Calibrar a caça contínua** com medições do usuário e mostrar a margem de erro; depois, trocar a nota Hunt da tier list e o Guia da Liga para ela.
- **Bônus de XP**: começa em 0% na aba e o link da ficha não o leva.
- **Golpes especiais** no dano (Return, Low Kick, Hidden Power, Weather Ball…) usam só o poder base.
- **Automatizar**: ler o Pokémon direto da ficha do jogo no userscript (só leitura) e mostrar a sugestão ali.
