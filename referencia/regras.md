# Regras da tier list e do moveset

Como a tier list e os movesets recomendados são calculados, passo a passo. Escrito à mão; o código fica em `rank-pokemon.mjs` e os números atuais das constantes em `constantes.md` (gerado). A origem de cada mecânica (código do jogo, texto do jogo, usuário ou estimativa) está em `mecanicas.md`.

Última revisão: 2026-12-14.

## 1. De onde vêm os dados

| Dado | Fonte | Script |
|---|---|---|
| Espécies, atributos, tipos, evoluções, golpes por nível | catálogo da Poképédia (`selectStyle-*.js`) | `collect-pokepedia.mjs` |
| Golpes: poder, precisão, recarga, preparo, forma, alcance, raio, largura, velocidade, desvio, efeitos | tabela de combate do mesmo catálogo | `collect-pokepedia.mjs` |
| HMs e TMs (e quem é compatível), Megas, hunts, captura | catálogo e configuração (`socialLinks-*.js`) | `collect-pokepedia.mjs` |
| Tiers e sets da Gen 3 (Gen 4 nas espécies de Sinnoh; Smogon, Pokémon Showdown) | data.pkmn.cc | `collect-competitive.mjs` |

Nada é digitado à mão: um patch do jogo muda o catálogo e `atualizar-tierlist.mjs` refaz tudo (veja a seção 9).

## 2. Quais golpes cada Pokémon pode usar

- Golpes por nível da **linha evolutiva inteira** (o jogo deixa relembrar golpes das pré-evoluções).
- **HMs** da Loja de Celadon (Cut, Rock Smash, Strength, Surf, Waterfall, Fly, Dive) e **Mini TMs** da Mini TM Box, só para espécies compatíveis (`cheapMachinesOf`). TMs raras da TM Box e da Sinnoh TM Box entram só na lista "Com TMs" da página. As 52 TMs que o jogo marca como sem fonte ficam fora das duas (`tmsUnavailable`).
- **Linha evolutiva desde Sinnoh** [código]: as espécies até 386 não herdam golpes de parentes novos (Snorlax não aprende golpes de Munchlax); as de Sinnoh usam a linha toda (`inheritsFrom` em `modelo/core.mjs`).
- Ficam de fora: golpes que o jogo marca como não implementados, golpes de poder variável ou que sacrificam o usuário (Explosion, Memento, OHKO, Counter…), e golpes de status sem efeito simulado (Hail, Taunt, Encore…).
- **Atq e Atq. Esp. (revisão de 2026-12-15):** todos os golpes de dano entram na busca, físicos e especiais; a simulação fica com os que rendem mais com os atributos do próprio Pokémon. Antes, com 15% de diferença (`MAIN_STAT_RATIO`), os golpes do atributo menor saíam antes da simulação (Mega Camerupt perdia o Earthquake, Swampert o Surf). `MAIN_STAT_RATIO` ficou só para a coluna "principal" de `especies.md`. Dano fixo (Night Shade, Seismic Toss) vale sempre.
- Pré-evoluções usam a evolução final como referência. Megas e lendários têm categoria própria e não entram no cálculo dos percentis.

## 3. Atributos usados

Nível 100, IV 31 em tudo, sem EV, natureza neutra para escolher o moveset (a natureza é escolhida depois). Dano pela fórmula da Gen 3 × 0,6 (`combat.dmgScale` do jogo), com mesmo tipo (×1,5), tabela de tipos do jogo (com Fada; Fantasma e Sombrio dão dano normal em Aço) e estágios de −6 a +6 que duram 10 s.

## 4. Tempo de cada golpe

- **Intervalo do Pokémon** (pela Velocidade): `clamp(0,7 s; 2,0 s; 1,2 s × √((1,75 × nível + 5) / Velocidade))`; paralisia ×1,5.
- **Espera real** de um golpe = o maior entre o intervalo, a recarga do golpe e o preparo, mais o travamento (Hyper Beam e parecidos: 1,5 s).
- **Uma ação por turno** (2026-12-22, pedido do usuário): os golpes que o jogo descreve como "Sai mesmo logo depois de outro golpe (não espera a vez)" (Quick Attack, Mach Punch, Bullet Punch, ExtremeSpeed, Aqua Jet, Ice Shard, Shadow Sneak, Sucker Punch, Vacuum Wave, Feint, Fake Out, Protect, Detect; `offGcd` no catálogo) gastam um turno inteiro, como os outros, na caça, no Boss, no duelo e na Liga. No vídeo do Scizor, o AUTO fez uma ação a cada 1,0 a 1,4 s, Bullet Punch incluído (intervalo calculado: 1,03 s). O vídeo só mostra o Bullet Punch; para os outros golpes da lista é a mesma marca do catálogo, então é uma suposição. Até a v2.14.0 eles entravam de graça entre os outros golpes. No MANUAL o cliente deixa intercalar, e isso não é modelado.
- **Crítico:** 1/16 dos acertos, 1/8 nos golpes de crítico alto, com dano dobrado (regra da Gen 3; o jogo tem crítico, mas a chance não aparece no cliente). Entra como média nas quatro listas.
- **Precisão:** golpe que marca o chão erra metade do que a precisão diria (`dodgeSoften` 0,5 do jogo), nas quatro listas.
- **Em batalha** (duelo), curas têm recarga de 30 s (Rest 45 s), golpes de sono 20 s, no máximo 4 curas.

## 5. Hunt (XP e ₽ por hora) e Boss (dano em alvo único)

- **Faixas da Hunt (2026-12-07).** O Pokémon fica no nível L, com IV 31, natureza neutra e o mesmo moveset em todas as faixas. Só entram hunts com nível recomendado exibido em (L−25, L], das regiões Kanto, Johto, Hoenn, Outland e Sinnoh (desde 2026-12-22), sem `mode` nem `hand`. As faixas 200 e 325 a 400 estão vazias. As 65 hunts de Outland até o Nv. 300 têm `hand` e ficam fora. As 451 hunts elegíveis se distribuem nas 15 faixas com 49, 66, 24, 23, 26, 28, 17, 33, 35, 35, 22, 18, 33, 27 e 15.
- **Pesos.** Os níveis 25, 50 e 75 somam 10%. Os níveis 100, 125, 150 e 175 somam 20%. Os níveis 225, 250, 275 e 300 somam 35%. Os níveis 425, 450, 475 e 500 (Sinnoh) somam 35% (desde 2026-12-22; antes 15/30/55, sem Sinnoh). As faixas de cada bloco têm peso igual. O início da progressão pesa menos, pois a maioria das espécies consegue derrubar os selvagens de lá.
- **Busca e nota.** Uma estimativa rápida prioriza seis candidatas por faixa (com o `bulk` da hunt e a estrela dos selvagens da região), incluindo as mais promissoras para XP, ₽ e a média. A busca rápida do moveset roda na primeira candidata de cada faixa, com o selvagem principal. O resultado dela é um de cinco pontos de partida da busca final, que troca, tira e acrescenta golpes no simulador da Sugestão de hunt e termina olhando todas as faixas. A nota usa o moveset mostrado em `estimateHunt`, o simulador da Sugestão de hunt. Ele considera a tabela principal inteira, a área, o intervalo entre golpes, a rotação e o dano que o bando causa. Essa simulação considera os golpes de dano do moveset. A nota final percorre todas as hunts elegíveis da faixa, da maior para a menor por teto de XP e de ₽, e para quando o teto da próxima não passa da melhor achada (resultado exato, sem depender das candidatas). IVs prioritários e naturezas continuam vindo da sensibilidade rápida. A simulação permite o conjunto completo nas faixas iniciais, inclusive golpes que seriam aprendidos depois.
- **Resultado (revisão de 2026-12-15).** Hunt com até 2,05 golpes por abate vale inteira; de 2,05 a 2,6 o rendimento cai em linha reta até zero; acima disso, ou perdendo mais vida que o limite (100% por minuto), vale zero. Antes o corte era seco em 2,05, e uma diferença de sorte jogava a faixa a zero. Cada faixa vale 50% da melhor fração de XP/h e 50% da melhor fração de ₽/h líquido (descontadas as poções). Cada ideal é o maior rendimento entre todas as hunts elegíveis, no ritmo máximo de aparição. A nota é a soma ponderada multiplicada por 100. “Caçar contra” mostra até três opções por faixa (XP, ₽ e média), e o ⓘ explica os números em S, A e B.
- **Dinheiro.** ₽/h = abates/h × (loot médio por abate + ₽6,50 de lucro estimado de captura por abate). A venda usa preços de NPC, com VIP, uma Ultra Ball de ₽130 por abate e margem de 5%. Poções influenciam a viabilidade, e na nota o custo delas é descontado do ₽/h (antes ficava separado). As [fórmulas de loot e da luta em bando](caca-do-jogo.md) também se aplicam à Sugestão de hunt.
- **Boss = dano por segundo** contra um alvo neutro por 120 s (`BOSS_SECONDS`), sem área. O AUTO usa o golpe pronto que mais tira do alvo (acertos, Atq ou Atq. Esp. contra Def ou Def. Esp. do chefe, estágios e tipos) e consegue renovar reforços. Efeito secundário de golpe de dano (Metal Claw +1 Atq) só conta quando o golpe acerta. Golpes com custo de vida ficam fora. Nota de Boss = dano por segundo ÷ maior DPS entre as espécies normais × 100.
  - **Contra cada chefe de BOSSES (pedido do usuário, 2026-12-05; só na página):** a aba Boss tem um seletor com os 17 lendários da aba BOSS do jogo (Regirock, Regice e Registeel no Nv. 250 até Rayquaza e Mewtwo no Nv. 1000; lista, nível e vida lidos do catálogo por `collect-pokepedia.mjs`, campo `bosses`). Escolhido um chefe, a mesma luta de 120 s é contra os tipos da espécie dele e contra as defesas base dele, na proporção (`bossTarget`: Def e Def. Esp. escaladas para a média geométrica ser 100; Regirock 141/71, então golpe especial rende o dobro do físico). O moveset é buscado de novo para cada chefe (`boss.vs[id]`), a nota é 100 = espécie normal com mais dano contra ele, e a tier sai do mesmo corte por percentil; natureza e IVs ficam os da lista Boss geral. **Suposições:** (1) o servidor aplica a tabela de tipos da espécie: o cliente não dá tipos a esses chefes na luta (só o Crystal Onix tem `types`, com `maxTypeMult` 2); (2) os ataques do chefe tiram uma fração fixa da vida (`damage: {wave 1, slam 1, beam 0,75, orb 0,5}` em `main-*.js`) e são desviados andando, iguais para qualquer Pokémon, então a defesa e os tipos do nosso Pokémon não mudam quem é o melhor. Exemplos: Regirock → Kyogre, Roselia, Sunflora (Água e Planta especiais); Regice → Scizor, Hitmonlee, Metagross (Aço e Lutador físicos); Rayquaza → Gardevoir, Dragonite, Glalie (Fada, Dragão, Gelo 4×); Mewtwo → Absol, Sharpedo (Sombrio). O seletor tem três categorias: **Chefes (BOSS)**; **Invasão Lendária** (os 17 lendários que podem invadir, lista `Rt` do catálogo: os mesmos da aba BOSS sem o Mewtwo e com o Deoxys; Nv. 1000 e 10 milhões de vida, mas isso não muda a ordem, porque a contribuição é o dano e o dano depende do Pokémon que bate, não do nível do chefe; o lendário só se revela quando a invasão abre); **Raid Gigantamax** da guilda (11 espécies, tabela `Gs`: Venusaur, Charizard, Blastoise, Butterfree, Pikachu, Meowth, Machamp, Gengar, Lapras, Eevee e Snorlax, com os tipos da própria espécie; o jogo mostra "FRACO CONTRA" na raid, então a vantagem de tipo é confirmada lá). Cada espécie é calculada uma vez (29 alvos). Na Invasão sem poção, golpes de cura própria (Recover, Milk Drink) poderiam manter o Pokémon mais tempo na luta, mas o modelo não simula a vida no Boss.
- **Geral.** Média simples das notas de Hunt, Boss e Competitivo. As letras seguem os percentis calculados sobre as espécies normais.

## 6. Competitivo (PvP): ganhar sozinho, com desvio

- **Duelo de referência:** 1 contra 1, até 180 s, contra um atacante físico (corpo a corpo) e um especial (à distância), de tipo neutro, PS 95, ataque principal 110, defesas e Velocidade 90, golpes de poder 70, média de 8 sementes por oponente. Nota do duelo: 50 + 50 × vida que sobrou se venceu; 50 × vida tirada do oponente se perdeu; no empate por tempo, 50 + 25 × (vida tirada − vida perdida).
- **Nota PvP** = 80% duelo + 20% referência da Gen 3, ou da Gen 4 nas espécies de Sinnoh (`PVP_DUEL_WEIGHT`): tier da Smogon × quanto do set competitivo a espécie aprende. Tiers corrigidos para quem depende de habilidade, item equipado ou troca, que o jogo não tem (Slaking, Medicham, Azumarill, Wobbuffet, Dugtrio, Shedinja; Marowak sem Thick Club; desde 2026-12-15 Ninjask, Skarmory, Blissey, Heracross e Weezing). Megas não existiam na Gen 3: usam só o duelo (antes herdavam o tier da forma base).
- Não há troca de Pokémon no meio da luta: quem só enfraquece o oponente para outro bater rende pouco.

### Desvio (o que decide se o golpe acerta)

O jogo marca no chão onde o golpe vai cair. O alvo que vê a marca a tempo sai dela. Cada golpe tem a marca `dodge` do próprio jogo:

- **Nunca desviados:** corpo a corpo, "segue o alvo" (Shadow Ball, Swift, Shock Wave…), fúria (Thrash, Outrage) e campo. São os golpes confiáveis no PvP.
- **Desviáveis:** projétil, feixe, investida, cone, círculo, área, salto.

**Aviso** = quanto tempo a marca fica no chão antes do golpe cair:

```
aviso = preparo + duração dos acertos + atraso do impacto + viagem
viagem = min(alcance, 3 quadrados) ÷ velocidade   (só área com velocidade e golpes que atravessam)
```

- **Viagem** [código, `oT` e `rT` em `main-*.js`, lido em 2026-12-01]: Fire Blast é uma bola de fogo a 7 quadrados/s, Sludge a 5; Wing Attack, Low Kick e Megahorn atravessam a 16 quadrados/s; Night Shade atravessa a 5. A distância de 3 quadrados (`PVP_DISTANCE`) é estimativa.
- **Atraso do impacto** [código]: Future Sight cai 1,5 s depois do preparo.

**Chance de desviar:**

```
passos = quadrados para sair da marca (1; o raio numa área no alvo; metade do raio num cone, círculo ou campo; (largura − 1) ÷ 2 num feixe largo)
desvio = clamp(0; 70%; (aviso − 0,4 s − (passos − 1) × 0,267 s) × 1,4)
```

- Com aviso de até 0,4 s (`DODGE_MIN_CAST`) ninguém desvia reagindo: só avisos de 450 ms ou mais na tela deram para desviar nas lutas gravadas (2026-11-27). Thunderbolt, Ice Beam, Psychic (0,4 s) = 0%.
- Cada passo extra para sair de uma área grande custa 0,267 s: Earthquake e os cones de 4 quase nunca são desviados.
- Velocidade de movimento: com estágio de Velocidade positivo (Agility, Dragon Dance) o passo leva metade do tempo (desvio ×2); paralisado, ×0,6.
- A tabela de todos os golpes desviáveis, com preparo, viagem, aviso e desvio, está em `desvio.md` (gerado).

### Outros efeitos no duelo

- O oponente de referência também é desviado: 25% dos golpes do especial erram (`INCOMING_DODGE`) e 8% dos do físico (`INCOMING_DODGE_MELEE`, estimativa: corpo a corpo nunca é desviado no jogo, então só uma parte pequena dos golpes dele marca o chão), **menos enquanto o nosso Pokémon prepara um golpe ou dorme** (parado não desvia). Preparo longo é ruim duas vezes.
- **Alcance:** atacar de longe afasta o oponente físico; chance extra de ele errar de 15% × clamp((alcance − 2) ÷ 3) (estimativa).
- **Andar mais rápido (pedido do usuário, 2026-12-06):** com estágio de Velocidade positivo (Agility, Dragon Dance), ou o oponente paralisado, o Pokémon anda mais rápido que o físico e o mantém longe: de longe ele bate e se afasta, corpo a corpo bate e corre. A chance extra de o físico errar sobe para 40% × fatia do alcance + 20% × o resto (60% e 30% até 2026-12-15; somados à esquiva, passavam de 80% e o Skarmory subia 30 pontos com um Agility), na proporção da vantagem de passo (estimativa).
- O AUTO do duelo já escolhe o golpe pesando o desvio: poder × precisão × (1 − desvio).

## 6b. Golpes com contrapartida

Regras do jogo (texto dos golpes e do guia "O combate"), simuladas nas duas listas:

| Contrapartida | Golpes | Regra do jogo | Como o modelo conta |
|---|---|---|---|
| Fúria e confusão | Thrash, Outrage, Petal Dance | 3 golpes em 2,4 s; no fim, confuso por 4 s: cada golpe tem 33% de chance de falhar e acertar o próprio Pokémon | preso 2,4 s; confusão a partir do fim; cada falha gasta o intervalo normal entre golpes, o GCD (confirmado pelo usuário; ~18–20% do dano por segundo quando a fúria é repetida); no PvP, também o dano em si mesmo e 2,4 s sem desviar |
| Recarga | Hyper Beam | depois de acertar, 1,5 s sem agir | só trava quando acerta; parado, sem desviar |
| Recuo | Take Down, Submission (1/4), Double-Edge (1/3) | perde parte do dano causado | no duelo e na caça, perde vida (na caça conta na vida perdida e nas poções) |
| Erro custa vida | Jump Kick, Hi Jump Kick | se errar, perde 1/8 da vida | no duelo e na caça, o erro custa 1/8 |
| Dreno | Giga Drain, Mega Drain, Absorb, Draining Kiss | recupera metade do dano | no duelo e na caça, cura metade do dano causado |
| Protect, Detect | "de novo em menos de 10 s, pode falhar" | protege de tudo por 1 s | no duelo, repetido em menos de 10 s falha metade das vezes (estimativa) |
| Queda de atributo | Overheat, Leaf Storm, Psycho Boost (−2 Atq. Esp.), Superpower (−1 Atq, −1 Def) | dura 10 s | os golpes seguintes ficam mais fracos nesse tempo (também na luta contra o bando desde 2026-12-15) |
| Preparo longo | SolarBeam, Sky Attack, Skull Bash, Razor Wind, Focus Punch | demora 1 s ou mais | ocupa o tempo; no PvP, parado e mais fácil de desviar |
| Salto (vantagem) | Dig, Fly, Dive, Bounce | no meio do salto, quase nenhum golpe acerta | no duelo, o oponente erra tudo durante o salto |

Golpe que falha antes de sair (paralisia, atração, confusão) só gasta o intervalo do Pokémon, não o preparo.

**Clima** (texto do jogo): no clima do próprio Pokémon, Thunder na chuva nunca erra e sai em 0,3 s (quase nunca desviado); SolarBeam no sol sai na hora; Weather Ball vira Água (chuva) ou Fogo (sol) com poder 100. Sol e chuva também multiplicam Fogo e Água por 1,5 (o oposto por 0,5). Granizo e areia não são simulados.

**Belly Drum:** leva o Ataque ao máximo por 10 s e custa metade da vida. No duelo a vida conta (não usa com metade ou menos); na caça o modelo não simula a vida do Pokémon, então o custo não entra na nota. Decisão do usuário: o Belly Drum fica no moveset da caça, com um aviso de que pede poções a cada uso (recarga de 30 s).

**Vale a pena?** Depende do Pokémon. A busca do moveset (seção 7, passo 5) testa o conjunto sem cada golpe com contrapartida e fica com o melhor. O preço de cada golpe em cada Pokémon (com e sem ele, e o substituto) está em `contrapartidas.md`.

## 7. Como o moveset é escolhido

Para cada espécie e cada lista (PvE e PvP), separadamente:

1. **Candidatos de dano:** os 6 melhores pelo dano por segundo isolado (no PvP já multiplicado por 1 − desvio), os 2 de maior poder e, no PvP, o melhor de cada um dos 3 primeiros tipos (cobertura).
2. **Combinações:** todas as combinações de 4 (ou menos) candidatos de dano são simuladas.
3. **Hill climb:** a partir das 3 melhores, troca qualquer vaga por qualquer candidato (dano ou status: o melhor reforço próprio, a melhor redução no oponente, cura, sono, clima…) enquanto melhorar mais de 0,5%. No PvE só entram reforços de Atq, Atq. Esp. e Velocidade e clima de sol ou chuva. **No PvP a busca é mais larga (2026-12-28):** parte também do melhor conjunto com cada candidato, dos 6 melhores golpes sozinhos e de cada golpe de status com o melhor golpe, e testa todos os golpes de dano.
4. **HM só se valer a compra:** uma HM sai se um golpe por nível ou a vaga vazia perder no máximo 3% (`HM_MIN_GAIN`). No PvP a regra vale para os 5 melhores resultados, e só então fica o melhor.
5. **Contrapartida:** se o resultado tem um golpe com contrapartida (seção 6b), a busca é refeita sem ele (até 2 golpes) e fica o melhor dos dois. Assim um golpe mais fraco, mas sem custo, entra quando rende mais.
6. **Vagas de reserva:** golpes que a simulação nunca usou (o AUTO preferiu outro) e vagas sobrando são preenchidos com golpes livres (sem HM/TM), na ordem do dano real com o atributo do próprio Pokémon (bônus de 25% para tipo ainda não coberto). Cada troca é **simulada** (`fillSlots`), escolhendo o golpe livre que menos derruba o resultado (todo moveset sai com 4 golpes, salvo espécies que não possuem 4 golpes aprendíveis). A nota é a do moveset mostrado.

## 8. Natureza, IVs e tier

- **IVs prioritários:** o atributo de ataque que carrega pelo menos 23% do dano vem primeiro; depois os atributos que, com +10%, mais melhoram o resultado (pelo menos 30% do maior ganho). Até 4.
- **Natureza:** as 3 melhores entre as que não reduzem um atributo de ataque que carrega 23% do dano, testadas nos 3 melhores movesets.
- **Tier por percentil** entre as espécies normais: S = 8% melhores, A até 25%, B até 50%, C até 80%, D o resto. Megas e lendários recebem a letra pelos mesmos cortes, mas não mudam os cortes.

## 9. Atualização automática (patches de balanceamento)

`node scripts/atualizar-tierlist.mjs` faz tudo:

1. Baixa o catálogo atual da Poképédia (`collect-pokepedia.mjs`). Se o arquivo do catálogo é o mesmo, para aqui.
2. Compara com o anterior (`patch-diff.mjs`): espécies, atributos, golpes aprendidos, golpes novos e alterados (poder, recarga, preparo, forma, alcance, velocidade, desvio, efeitos), HMs, TMs, Megas, hunts e regras de captura.
3. Confere se o jogo trouxe algo que o modelo ainda não conhece: campo novo na tabela de combate, forma nova de golpe, tipo de efeito novo (lista em `KNOWN_SCHEMA`). Se trouxe, o relatório pede revisão.
4. Recalcula tudo (`build-data`, `build-reference`, `build-tierlist-page`, `npm run build --prefix web`, `build-userscript`), sobe a versão do userscript se os dados mudaram e confere a sintaxe.
5. Compara as tiers e os movesets antes e depois (`referencia/tiers.json`).
6. Escreve o relatório em `referencia/patches/AAAA-MM-DD.md`.

No GitHub, o workflow **Atualizar tier list** (`.github/workflows/atualizar-tierlist.yml`) roda isso todo dia e pelo botão "Run workflow". Sem nada para revisar, publica sozinho (commit na `main`, o GitHub Pages e o `@updateURL` pegam a versão nova). Com algo para revisar, abre um pull request com o relatório.

**O que a atualização automática não faz:** golpes novos com uma mecânica nova (forma ou efeito que o modelo não simula) entram com o que o modelo já sabe, e o relatório avisa. Mudança no tipo de luta (ex.: troca de Pokémon no PvP, habilidades) precisa de mudança no modelo.

## 10. O que o modelo ignora de propósito

- `length` (comprimento de feixes e investidas; igual ao alcance), `multi` (golpes que seguem o alvo com vários projéteis), `charge` (só desenho), `back`, `follow` e `push` (onde cada um termina), `impactWall` (Sludge para na parede).
- Esquiva dos selvagens nas faixas 4–6 da caça (premissa do usuário: não desviam).
- Efeitos `disable`, `encore`, `endure`, `imprison`, `root`, `sub`, `taunt`, `torment`, `trap`: não mudam o duelo simulado.
- Life Dew (cura de aliados), tipo `crystal` do jogo, bônus de IV 100 e do Tier 1 de IV (o modelo já supõe IV 31).
