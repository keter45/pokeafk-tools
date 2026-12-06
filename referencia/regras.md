# Regras da tier list e do moveset

Como a tier list e os movesets recomendados são calculados, passo a passo. Escrito à mão; o código fica em `rank-pokemon.mjs` e os números atuais das constantes em `constantes.md` (gerado). A origem de cada mecânica (código do jogo, texto do jogo, usuário ou estimativa) está em `mecanicas.md`.

Última revisão: 2026-12-02.

## 1. De onde vêm os dados

| Dado | Fonte | Script |
|---|---|---|
| Espécies, atributos, tipos, evoluções, golpes por nível | catálogo da Poképédia (`selectStyle-*.js`) | `collect-pokepedia.mjs` |
| Golpes: poder, precisão, recarga, preparo, forma, alcance, raio, largura, velocidade, desvio, efeitos | tabela de combate do mesmo catálogo | `collect-pokepedia.mjs` |
| HMs e TMs (e quem é compatível), Megas, hunts, captura | catálogo e configuração (`socialLinks-*.js`) | `collect-pokepedia.mjs` |
| Tiers e sets da Gen 3 (Smogon, Pokémon Showdown) | data.pkmn.cc | `collect-competitive.mjs` |

Nada é digitado à mão: um patch do jogo muda o catálogo e `atualizar-tierlist.mjs` refaz tudo (veja a seção 9).

## 2. Quais golpes cada Pokémon pode usar

- Golpes por nível da **linha evolutiva inteira** (o jogo deixa relembrar golpes das pré-evoluções).
- **HMs** da Loja de Celadon (Cut, Rock Smash, Strength, Surf, Waterfall, Fly, Dive), só para espécies compatíveis. TMs entram só na lista "Com TMs" da página.
- Ficam de fora: golpes que o jogo marca como não implementados, golpes de poder variável ou que sacrificam o usuário (Explosion, Memento, OHKO, Counter…), e golpes de status sem efeito simulado (Hail, Taunt, Encore…).
- **Ataque principal:** os golpes de dano seguem o maior entre Atq e Atq. Esp. base. Com menos de 15% de diferença (`MAIN_STAT_RATIO`), o Pokémon é misto e usa os dois. Dano fixo (Night Shade, Seismic Toss) vale sempre.
- Pré-evoluções usam a evolução final como referência. Megas e lendários têm categoria própria e não entram no cálculo dos percentis.

## 3. Atributos usados

Nível 100, IV 31 em tudo, sem EV, natureza neutra para escolher o moveset (a natureza é escolhida depois). Dano pela fórmula da Gen 3 × 0,6 (`combat.dmgScale` do jogo), com mesmo tipo (×1,5), tabela de tipos do jogo (com Fada) e estágios de −6 a +6 que duram 10 s.

## 4. Tempo de cada golpe

- **Intervalo do Pokémon** (pela Velocidade): `clamp(0,7 s; 2,0 s; 1,2 s × √((1,75 × nível + 5) / Velocidade))`; paralisia ×1,5.
- **Espera real** de um golpe = o maior entre o intervalo, a recarga do golpe e o preparo, mais o travamento (Hyper Beam e parecidos: 1,5 s).
- **Em batalha** (duelo), curas têm recarga de 30 s (Rest 45 s), golpes de sono 20 s, no máximo 4 curas.

## 5. Hunt (XP por hora) e Boss (dano em alvo único)

- Simulação de 60 s contra um selvagem, média de 3 sementes. O AUTO usa o golpe pronto de maior poder × mesmo tipo × precisão; reforços (Swords Dance…) uma vez e de novo só quando o efeito **daquele golpe** acaba (10 s), mesmo que outro golpe tenha baixado o atributo antes (Leaf Storm depois do Growth). Reforços não acumulam.
- **Selvagens não desviam** (premissa do usuário): o preparo só ocupa tempo.
- **Duas listas desde 2026-12-02 (pedido do usuário: "temos a hunt, com vários bichos, em média 4-5, e temos o raid boss, que tem muito HP, single target"):**
  - **Hunt = XP por hora.** O XP de um abate depende da hunt, então a nota conta **abates por hora**. 5 selvagens de pé ao mesmo tempo (`HUNT_STANDING`), cada um com a vida, as defesas e os tipos do selvagem principal de uma hunt de verdade (veja "Fases" abaixo). Golpe em área acerta `round(1 + 4 × min(1, quadrados extras ÷ 24))` selvagens (o espalhamento cresce com o número de selvagens: 12 quadrados para 3, 24 para 5), 75% do dano em cada: Earthquake 5, Surf 3, Thunderbolt 2. O golpe acerta ou erra (sorteio pela precisão), o dano usa o sorteio médio (92,5%), e o que passa da vida do selvagem se perde; o derrubado é trocado na hora por outro cheio. Os abates param no ritmo em que os selvagens aparecem (faixas 4–6: bandos de 2 ou 3 a cada 3 s, 3.000/h), com mínimo suave `(aparição^−4 + capacidade^−4)^(−1/4)` (ajustado ao Tyranitar do usuário no Magby: 2.929/h). Antes a nota era dano por segundo contra um alvo de vida infinita, o que premiava dano que sobra.
  - **Boss = dano por segundo** contra um alvo só, neutro (o boss da raid muda todo dia), 120 s (`BOSS_SECONDS`), sem área. Reforços contam muito. Não conta a vida do Pokémon nem desvio (na Invasão Lendária poções não funcionam: Belly Drum leva aviso).
  - **Contra cada chefe de BOSSES (pedido do usuário, 2026-12-05; só na página):** a aba Boss tem um seletor com os 17 lendários da aba BOSS do jogo (Regirock, Regice e Registeel no Nv. 250 até Rayquaza e Mewtwo no Nv. 1000; lista, nível e vida lidos do catálogo por `collect-pokepedia.mjs`, campo `bosses`). Escolhido um chefe, a mesma luta de 120 s é contra os tipos da espécie dele e contra as defesas base dele, na proporção (`bossTarget`: Def e Def. Esp. escaladas para a média geométrica ser 100; Regirock 141/71, então golpe especial rende o dobro do físico). O moveset é buscado de novo para cada chefe (`boss.vs[id]`), a nota é 100 = espécie normal com mais dano contra ele, e a tier sai do mesmo corte por percentil; natureza e IVs ficam os da lista Boss geral. **Suposições:** (1) o servidor aplica a tabela de tipos da espécie: o cliente não dá tipos a esses chefes na luta (só o Crystal Onix tem `types`, com `maxTypeMult` 2); (2) os ataques do chefe tiram uma fração fixa da vida (`damage: {wave 1, slam 1, beam 0,75, orb 0,5}` em `main-*.js`) e são desviados andando, iguais para qualquer Pokémon, então a defesa e os tipos do nosso Pokémon não mudam quem é o melhor. Exemplos: Regirock → Kyogre, Roselia, Sunflora (Água e Planta especiais); Regice → Scizor, Hitmonlee, Metagross (Aço e Lutador físicos); Rayquaza → Gardevoir, Dragonite, Glalie (Fada, Dragão, Gelo 4×); Mewtwo → Absol, Sharpedo (Sombrio). O seletor tem três categorias: **Chefes (BOSS)**; **Invasão Lendária** (os 17 lendários que podem invadir, lista `Rt` do catálogo: os mesmos da aba BOSS sem o Mewtwo e com o Deoxys; Nv. 1000 e 10 milhões de vida, mas isso não muda a ordem, porque a contribuição é o dano e o dano depende do Pokémon que bate, não do nível do chefe; o lendário só se revela quando a invasão abre); **Raid Gigantamax** da guilda (11 espécies, tabela `Gs`: Venusaur, Charizard, Blastoise, Butterfree, Pikachu, Meowth, Machamp, Gengar, Lapras, Eevee e Snorlax, com os tipos da própria espécie; o jogo mostra "FRACO CONTRA" na raid, então a vantagem de tipo é confirmada lá). Cada espécie é calculada uma vez (29 alvos). Na Invasão sem poção, golpes de cura própria (Recover, Milk Drink) poderiam manter o Pokémon mais tempo na luta, mas o modelo não simula a vida no Boss.
- **Fases (pedido do usuário, 2026-12-03; v2.2.0):** a Hunt é XP por hora nas hunts de verdade de duas fases do jogo: **leveling** (Pokémon no Nv. 100 e no Nv. 150, 15% cada) e **late game** (Nv. 300 e Nv. 520, 35% cada; Orre começa no Nv. rec. 520 e não há hunts entre 321 e 499) (`HUNT_PHASES`). Em cada nível entram as hunts com nível recomendado (o que o jogo mostra; Hoenn remapeado como na Sugestão de hunt) de 10 abaixo a 8 acima (`PHASE_WINDOW`), cada uma com o selvagem principal no meio da faixa de nível, IVs 15 (`WILD_IV`; forma Mega em Orre), os tipos dele e o XP por abate do jogo (`floor(expYield × corte × nível ÷ 7) × 0,25`, `huntPhases`). O Pokémon (IV 31, atributos no nível) é simulado nas 2 hunts que uma estimativa rápida aponta como melhores para ele (`pickHunts`: 2 melhores golpes por segundo contra o selvagem, com área e vantagem de tipo, ÷ a vida dele, × XP por abate) e vale a melhor. Valor do nível = XP por hora dessa hunt ÷ o melhor XP por hora possível ali (todos os selvagens no ritmo de aparição, na hunt com mais XP por abate). Antes (2026-12-02) a nota era a média nos 3 tipos de selvagem em que o Pokémon batia mais, de hunts de qualquer nível: Azumarill, Golduck e Dugtrio subiam caçando alvos 4× (Fogo/Terra, Pedra/Aço) que só existem no Nv. 160–250 ou em Orre.
- **Vantagem de tipo na caça:** o dano usa a tabela de tipos contra o selvagem de cada hunt, e o AUTO escolhe o golpe pela estimativa já com a vantagem de tipo (suposição: o guia não diz). A busca do moveset roda na melhor hunt de cada nível (velocidade) e decide entre um golpe mais fraco do tipo certo e um mais forte neutro, e se uma vaga livre rende mais (o AUTO usa qualquer golpe pronto, e um golpe fraco pode atrasar o melhor). Natureza e IVs também usam a melhor hunt de cada nível; o moveset mostrado e a nota usam as 2.
- **Nota da Hunt** = soma ponderada dos valores dos 4 níveis ÷ o maior entre as espécies normais × 100. O cartão da página mostra a melhor hunt de cada nível, com abates e XP por hora (sem bônus); "Caçar contra" mostra os tipos delas, late game primeiro.
- **Geral (pedido do usuário, 2026-12-03):** média simples das notas de Hunt, Boss e Competitivo, com tier pelo mesmo corte por percentil. A página tem a aba Geral (a primeira) com a tier de cada lista no cartão; o userscript mostra "Geral" como primeiro segmento do selo. A página, a ficha e o mercado mostram "Caçar contra" com esses tipos. **Nota de Boss** = dano por segundo ÷ o maior entre as espécies normais × 100. Cada lista tem o próprio moveset, natureza e IVs.

## 6. Competitivo (PvP): ganhar sozinho, com desvio

- **Duelo de referência:** 1 contra 1, até 180 s, contra um atacante físico (corpo a corpo) e um especial (à distância), de tipo neutro, PS 95, ataque principal 110, defesas e Velocidade 90, golpes de poder 70, média de 8 sementes por oponente. Nota do duelo: 50 + 50 × vida que sobrou se venceu; 50 × vida tirada do oponente se perdeu; no empate por tempo, 50 + 25 × (vida tirada − vida perdida).
- **Nota PvP** = 80% duelo + 20% referência da Gen 3 (`PVP_DUEL_WEIGHT`): tier da Smogon × quanto do set competitivo a espécie aprende. Tiers corrigidos para quem depende de habilidade ou de item equipado, que o jogo não tem (Slaking, Medicham, Azumarill, Wobbuffet, Dugtrio, Shedinja; Marowak sem Thick Club).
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

- O oponente de referência também é desviado: 25% dos golpes dele erram (`INCOMING_DODGE`), **menos enquanto o nosso Pokémon prepara um golpe ou dorme** (parado não desvia). Preparo longo é ruim duas vezes.
- **Alcance:** atacar de longe afasta o oponente físico; chance extra de ele errar de 15% × clamp((alcance − 2) ÷ 3) (estimativa).
- **Andar mais rápido (pedido do usuário, 2026-12-06):** com estágio de Velocidade positivo (Agility, Dragon Dance), ou o oponente paralisado, o Pokémon anda mais rápido que o físico e o mantém longe: de longe ele bate e se afasta, corpo a corpo bate e corre. A chance extra de o físico errar sobe para 60% × fatia do alcance + 30% × o resto, na proporção da vantagem de passo (estimativa).
- O AUTO do duelo já escolhe o golpe pesando o desvio: poder × precisão × (1 − desvio).

## 6b. Golpes com contrapartida

Regras do jogo (texto dos golpes e do guia "O combate"), simuladas nas duas listas:

| Contrapartida | Golpes | Regra do jogo | Como o modelo conta |
|---|---|---|---|
| Fúria e confusão | Thrash, Outrage, Petal Dance | 3 golpes em 2,4 s; no fim, confuso por 4 s: cada golpe tem 33% de chance de falhar e acertar o próprio Pokémon | preso 2,4 s; confusão a partir do fim; cada falha gasta o intervalo normal entre golpes, o GCD (confirmado pelo usuário; ~18–20% do dano por segundo quando a fúria é repetida); no PvP, também o dano em si mesmo e 2,4 s sem desviar |
| Recarga | Hyper Beam | depois de acertar, 1,5 s sem agir | só trava quando acerta; parado, sem desviar |
| Recuo | Take Down, Submission (1/4), Double-Edge (1/3) | perde parte do dano causado | no duelo, perde vida; na caça não muda o dano (custa poções) |
| Erro custa vida | Jump Kick, Hi Jump Kick | se errar, perde 1/8 da vida | no duelo, erro por precisão ou desvio custa 1/8 |
| Queda de atributo | Overheat, Leaf Storm, Psycho Boost (−2 Atq. Esp.), Superpower (−1 Atq, −1 Def) | dura 10 s | os golpes seguintes ficam mais fracos nesse tempo |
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
3. **Hill climb:** a partir das 3 melhores, troca qualquer vaga por qualquer candidato (dano ou status: o melhor reforço próprio, a melhor redução no oponente, cura, sono, clima…) enquanto melhorar mais de 0,5%. No PvE só entram reforços de Atq, Atq. Esp. e Velocidade e clima de sol ou chuva.
4. **HM só se valer a compra:** uma HM sai se um golpe por nível ou a vaga vazia perder no máximo 3% (`HM_MIN_GAIN`).
5. **Contrapartida:** se o resultado tem um golpe com contrapartida (seção 6b), a busca é refeita sem ele (até 2 golpes) e fica o melhor dos dois. Assim um golpe mais fraco, mas sem custo, entra quando rende mais.
6. **Vagas de reserva:** golpes que a simulação nunca usou (o AUTO preferiu outro) e vagas sobrando podem receber golpes de dano por nível, na ordem do dano real com o atributo do próprio Pokémon (bônus de 25% para tipo ainda não coberto; nunca HM). Cada troca é **simulada** e só fica se o resultado não cair: o AUTO usa qualquer golpe pronto mais forte, então um golpe a mais pode atrapalhar (Superpower baixando o Ataque), e no duelo um golpe pouco usado ainda dá cobertura de tipos. Sem reserva que sirva, a vaga fica livre e o moveset avisa. A nota é a do moveset mostrado.

## 8. Natureza, IVs e tier

- **IVs prioritários:** o atributo de ataque que carrega pelo menos 23% do dano vem primeiro; depois os atributos que, com +10%, mais melhoram o resultado (pelo menos 30% do maior ganho). Até 4.
- **Natureza:** as 3 melhores entre as que não reduzem um atributo de ataque que carrega 23% do dano, testadas nos 3 melhores movesets.
- **Tier por percentil** entre as espécies normais: S = 8% melhores, A até 25%, B até 50%, C até 80%, D o resto. Megas e lendários recebem a letra pelos mesmos cortes, mas não mudam os cortes.

## 9. Atualização automática (patches de balanceamento)

`node scripts/atualizar-tierlist.mjs` faz tudo:

1. Baixa o catálogo atual da Poképédia (`collect-pokepedia.mjs`). Se o arquivo do catálogo é o mesmo, para aqui.
2. Compara com o anterior (`patch-diff.mjs`): espécies, atributos, golpes aprendidos, golpes novos e alterados (poder, recarga, preparo, forma, alcance, velocidade, desvio, efeitos), HMs, TMs, Megas, hunts e regras de captura.
3. Confere se o jogo trouxe algo que o modelo ainda não conhece: campo novo na tabela de combate, forma nova de golpe, tipo de efeito novo (lista em `KNOWN_SCHEMA`). Se trouxe, o relatório pede revisão.
4. Recalcula tudo (`build-data`, `build-reference`, `build-tierlist-page`, `build-userscript`), sobe a versão do userscript se os dados mudaram e confere a sintaxe.
5. Compara as tiers e os movesets antes e depois (`referencia/tiers.json`).
6. Escreve o relatório em `referencia/patches/AAAA-MM-DD.md`.

No GitHub, o workflow **Atualizar tier list** (`.github/workflows/atualizar-tierlist.yml`) roda isso todo dia e pelo botão "Run workflow". Sem nada para revisar, publica sozinho (commit na `main`, o GitHub Pages e o `@updateURL` pegam a versão nova). Com algo para revisar, abre um pull request com o relatório.

**O que a atualização automática não faz:** golpes novos com uma mecânica nova (forma ou efeito que o modelo não simula) entram com o que o modelo já sabe, e o relatório avisa. Mudança no tipo de luta (ex.: troca de Pokémon no PvP, habilidades) precisa de mudança no modelo.

## 10. O que o modelo ignora de propósito

- `length` (comprimento de feixes e investidas; igual ao alcance), `multi` (golpes que seguem o alvo com vários projéteis), `pattern` (formato de cone em cruz ou meia-lua), `impactWall` (Sludge para na parede).
- Esquiva dos selvagens nas faixas 4–6 da caça (premissa do usuário: não desviam).
- Efeitos `disable`, `encore`, `endure`, `imprison`, `root`, `sub`, `taunt`, `torment`, `trap`: não mudam o duelo simulado.
- Life Dew (cura de aliados), tipo `crystal` do jogo, bônus de IV 100 e do Tier 1 de IV (o modelo já supõe IV 31).
