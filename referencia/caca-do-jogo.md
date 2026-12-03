`# A aba Caças do jogo e a Sugestão de hunt
`
`Investigação de 2026-12-02 (pedido do usuário: "a página de caça do jogo recorrentemente não é a hunt ótima"). Cliente lido em `game-copy/` (`main-DwnDwzGZ.js`, `selectStyle-uaB8n7Vo.js`, `socialLinks-Clj6JuBw.js`). A cópia das contas está em `hunt-sim.mjs`, e a aba "Sugestão de hunt" de `tierlist.html` roda essas contas no navegador.
`
`## O que a aba Caças do jogo faz
`
`Mecânicas → Caças mostra 3 hunts para cada Pokémon da equipe: Mais XP, Mais dinheiro e Mais segura. "Como escolhemos: pela XP e pelo loot por hora com os golpes dele, menos as poções. Só lugares abaixo do nível dele."
`
`As contas (função `OMe` e `G3` em `main-*.js`):
`
`| Parte | Conta do jogo |
`|---|---|
`| Atributos (`z1`) | Gen 3 sem EV, natureza ±10% (índice n: sobe `[atk, def, spe, spa, spd][⌊n/5⌋]`, desce `[…][n % 5]`), × `shinyStats` (1,5) se shiny, × bônus de IV (soma 186 = +5%; de 163 a 186, linear até +2,5%) |
`| Intervalo (`Ny`) | `clamp(0,7 s; 2,0 s; 1,2 s × √((1,75 × nível + 5) ÷ Vel))`, com o nível real do Pokémon |
`| Recarga (`Sy`) | `max(intervalo, recarga do golpe)` |
`| Dano (`Ly`, `J1`) | Gen 3: `⌊⌊⌊2×nível/5+2⌋ × poder × Atq ÷ Def⌋ ÷ 50⌋ + 2`, × 1,5 mesmo tipo, × tipo, × sorteio médio 92,5%, × `dmgScale` 0,6, × 0,75 com 2+ alvos, × fator do bando (só no dano recebido) |
`| Precisão (`Py`) | precisão; em golpe que marca o chão a chance de errar cai pela metade (`dodgeSoften`) |
`| Crítico (`Cy`) | +1/16 (1/8 nos golpes de crítico alto) |
`| Dano por segundo (`G3`) | o golpe mais forte na taxa da recarga dele, o seguinte no tempo que sobra, até encher um golpe por intervalo |
`| Bando (`xy`) | `clamp(1, 6, ⌈(nível recomendado − 5) ÷ 10⌉)`; com bando, área conta `1 + 0,65 × (bando − 1)` alvos |
`| Selvagem | nível = meio da faixa (Hoenn remapeado: 175–275 → 200–300), IVs 15, natureza Hardy; vida e defesas × `bulk` em algumas hunts |
`| Tempo por abate | `max(1,8 s ou 2,6 s com bando, 1,4 s + 1,2 × vida ÷ dano por segundo)` |
`| Dano recebido | dano por segundo dos selvagens (4 últimos golpes aprendidos, ou os da hunt) × `[1, 1, 1,35, 3, 4,4, 5,6, 5,2][bando]` × tempo por abate |
`| XP por abate (`xE`, `Q1`) | `max(1, ⌊expYield × corte × nível ÷ 7⌋ × 0,25, piso da região)`, × multiplicador da hunt para aquela espécie |
`| XP/h | abates/h × XP por abate × bônus (VIP, boosts, guilda, Discord; treinador acima do Pokémon: +10% a cada 10 níveis, até +200%) |
`| ₽/h | abates/h × loot por abate × bônus de drop − poções (`poções/h = abates/h × dano × custo por PS da poção × 1,3`) |
`
`## Por que ela nem sempre acerta
`
`O jogo só sugere uma hunt se:
`
`- o nível recomendado não passa de 8 acima do Pokémon;
`- **todos os selvagens estão pelo menos 20 níveis abaixo do Pokémon quando a hunt tem bando** (1 sem bando);
`- o abate leva até 14 s e custa até 25% da vida.
`
`A margem de 20 níveis tira hunts que rendem muito mais. Exemplo (simulação, Tyranitar Nv. 134, Adamant, IVs 31, Bite/Crunch/Earthquake/Rock Slide): Espeon · Mt. Mortar (Nv. 136) dá ~1,2 mi XP/h sem dano (Psíquico não acerta Sombrio), 50% a mais que a melhor que o jogo mostraria (Dragonite · Sevault Canyon, ~0,79 mi). Nas hunts que o jogo sugeriu na captura do usuário (National Park, Pattern Bush, Icefall Cave), a proporção entre elas bate com a simulação; os números absolutos do jogo são ~1,7× maiores pelos bônus de XP da conta.
`
`## O ritmo real é o dos selvagens que aparecem (2026-12-02)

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

`hunt-sim.mjs` (`killCapacity`, `spawnRate`): capacidade de abate = rodízio do G3, com cada golpe valendo vida ÷ golpes para derrubar (golpe que sobra não vale mais que um abate) e golpe em área acertando `min(de pé, 1 + 0,65 × (faixa − 1))` selvagens; ritmo = `(aparição^−4 + capacidade^−4)^(−1/4)` (o 4 ajustado à medida do usuário: capacidade ~5.300/h → 2.927/h). A conta do jogo (`gamePerKill`, `gameHurt`) fica só para "o jogo sugeriria". A esquiva dos selvagens não entra (premissa do usuário: selvagens não desviam). O XP por abate bate com o jogo: 803 medido contra 476 calculado, a mesma proporção (~1,7×) dos bônus da conta.

Consequência: um Pokémon que derruba com 1 ou 2 golpes, e com golpe em área, chega ao teto; daí em diante o que separa as hunts é o XP por abate.

## O que a Sugestão de hunt faz
`
`- O usuário informa espécie, nível, natureza, IVs, shiny e até 4 golpes (por nível na linha evolutiva, HM e TM compatíveis), o nível do treinador e o bônus de XP ativo.
`- Todas as hunts até N níveis acima (padrão 8, como o jogo) são simuladas com as contas acima, ordenadas por XP/h, menos dano ou abate mais rápido, com filtro de região. "Jogo: sugere" marca as que passariam no filtro do jogo.
`
`## Como o Pokémon chega à aba (2026-12-02)
`
`- **Link da ficha (userscript, v2.0.12):** na ficha do Pokémon (PC → Ver ficha), a seção "Moveset recomendado" tem "Simular hunts deste Pokémon ↗". O link leva os **atributos atuais exatos** (`.lab-stats .lab-stat-n strong`, ordem HP, Atq, Def, At. esp., Def. esp., Vel; já com natureza, shiny, IVs e boost), o nível (`.lab-level`), o shiny (`.lab-shiny`) e os golpes conhecidos (`.mv-name`). Só lê a tela; quem clica é o jogador. O cartão do PC é um `<button>` e não aceita link dentro.
`- **Endereço:** `tierlist.html#hunt?dex=248&lv=134&shiny=1&stats=…` ou `&ivs=29,23,24,15,27,23&nat=Naughty`, `&moves=ROCK SLIDE|CRUNCH`, `&trainer=134`. "Copiar link" gera o endereço da simulação aberta.
`- **Print (OCR no navegador, Tesseract.js 5.1.1 da jsdelivr, carregado só ao usar):** botão "Ler print do jogo" ou Ctrl+V. Lê o print 3 vezes (cinza, preto e branco forte para texto vermelho e azul, invertido para texto branco), aceita 1–2 letras erradas no nome da espécie, corrige "1%"→15, "2T"→27, "2324"→23 24, e usa o **Poder** do cartão (soma dos 6 atributos) para descobrir se é shiny e o IV que não foi lido, com o percentual de IV ("76%") para desempatar; se ainda sobrar mais de uma opção, mostra as opções. Testado com o print do usuário (Tyranitar Nv. 134 Naughty, IVs 29/23/24/15/27/23, shiny): tudo certo, com o HP 29 e o Vel 29 empatados (ficou a 1ª opção). O cartão do PC não mostra golpes: ficam os recomendados.
`- **Conferência da fórmula:** o Poder 2.953 do cartão bate exatamente com a soma dos atributos calculados (shiny ×1,5, Naughty, bônus de IV).
`
`## Ainda falta (próximas fases)
`
`- **Loot e ₽/h** (`XJ`, `r9`, `dA`, `KJ` em `main-*.js`) e custo das poções (`EMe`: preço ÷ PS curado da poção mais barata liberada pelo nível do treinador, × 1,3).
`- **Ajustes por hunt** (`n9`/`SM` em `main-*.js`): `bulk` de vida e defesas (Typhlosion 0,63, Politoed 0,51, Blissey 0,53, Magcargo 0,72, Kingdra 0,58, Tyranitar 0,62, Scizor 0,9), multiplicadores de XP (Kingler, Tangela, Weepinbell, Graveler, Pinsir, Beedrill 0,8; Heracross, Delibird 0,85; Kadabra, Magneton, Rhydon, Primeape, Krabby, Pikachu, Haunter, Dugtrio 0,9; Magcargo 1,49; Qwilfish 1,8; Gengar 0,85 com golpes próprios) e mais uma tabela calculada (`zQ`/`VQ`, de outro módulo). Hoje `overrides` fica vazio.
`- **Golpes especiais** no dano (Return, Low Kick, Hidden Power, Weather Ball…) usam só o poder base.
`- **Automatizar**: ler o Pokémon direto da ficha do jogo no userscript (só leitura) e mostrar a sugestão ali.
