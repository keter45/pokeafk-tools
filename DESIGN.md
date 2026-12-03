# Design da página `tierlist.html`

Regras visuais da página gerada por `build-tierlist-page.mjs`. Mude no gerador, nunca no HTML.

## Para quem e para quê

Jogadores do pokeAFK procurando onde uma espécie fica, qual moveset, natureza e IVs usar, e onde caçar o shiny. A tarefa principal é achar um Pokémon (busca, tipo, perfil) e ler o cartão dele; a secundária é abrir um golpe.

## Referências (consultadas em 2026-12-02)

- **PvPoke, rankings** (pvpoke.com/rankings): uma única caixa de filtros no alto, nota em destaque à direita de cada linha, moves numa linha. Transferido: a nota como número forte no canto do cartão e os filtros agrupados num bloco só. Não transferido: a linha colorida pelo tipo (aqui a cor da linha é a tier, decisão do usuário).
- **PatternFly** (já usado na aba Golpes): barra de filtros, tabela ordenável, cartões abaixo de 760 px.

## Regras

- **Identidade:** cores de tier fixas (S vermelho, A laranja, B amarelo, C verde, D azul), sprites `pixelated`, cores dos tipos do jogo, fonte do sistema. O tema escuro é grafite azulado (fundo `#1a1d23`, fileira `#22262e`, cartão `#2a2f38`; escolha do usuário em 2026-12-02 entre três opções, depois de recusar o cinza `#333`, que apagava as cores dos golpes): quase preto, com um toque do azul do HUD, para a cor ficar com os tipos e as tiers. O tema claro continua azulado.
- **Cor dos tipos escurecida** (pedido do usuário, 2026-12-02, versão "B" entre duas): as cores dos tipos do jogo foram feitas para fundo claro e, cheias no grafite, deixavam a página saturada demais, com texto preto em uns golpes e branco em outros. Todo preenchimento de tipo (golpes `.mv`, selos `.type`, chip de tipo ligado) é `color-mix(cor do tipo var(--fill), var(--deep))`: 52% com `#1a1d23` no escuro, 50% com `#1b2440` no claro, sempre com o mesmo texto claro `--fill-ink`. Contraste ≥ 4,5 em todos os tipos (Elétrico e Gelo são o limite; subir `--fill` derruba os dois). No tema escuro a faixa da tier também é escurecida (66% da cor da tier) com texto branco; os selos pequenos de tier continuam na cor cheia com texto escuro.
- **Golpes na cor do tipo** (pedido do usuário, 2026-12-02): cada botão `.mv` tem o fundo do tipo do golpe (`--mt`, escurecido como acima). HM e TM mantêm a cor do tipo e ganham um chip à direita do nome (`.mv-tag`, pedido do usuário, 2026-12-02): HM azul `#1746a2`, TM verde `#15703a`, texto branco e contorno claro de 1 px para destacar sobre qualquer tipo (Surf azul com HM azul continua legível). O nome fica num `span.mv-name` que corta com reticências; o chip nunca é cortado. A dica (`title`) mostra tipo, categoria (Físico, Especial, Status), poder base (`damageText`) ou, nos de status, o efeito (`KINDS`: Reforço, Enfraquece o alvo…), e a descrição do jogo.
- **Uma só cor cheia no cabeçalho:** só a lista aberta (PvE, Competitivo, Farms, Golpes) fica preenchida com `--accent`. "Sem TMs / Com TMs" e os outros filtros ficam em tom claro do acento, para não competir com a navegação.
- **Só a navegação fica fixa:** o título e as quatro listas ficam presos no alto; filtros e tipos rolam com a página (os 18 tipos ocupam duas linhas a 1280 px).
- **Letra da tier sempre visível:** dentro de uma fileira longa, a letra fica presa logo abaixo do cabeçalho (`--head-h`, medido por `ResizeObserver`); no celular a faixa da tier inteira fica presa no topo. A fileira usa `overflow: clip`, porque `hidden` quebra o `sticky`.
- **Chips de tipo:** desligado = fundo com 20% da cor do tipo, borda com 60% e texto na cor do texto, sem ponto (o usuário pediu para tirar, 2026-12-02; antes, 45% de opacidade parecia desabilitado e o texto branco ficava ilegível); ligado = cor do tipo escurecida (veja acima). "Limpar tipos" aparece quando algum está ligado.
- **Explicação em duas camadas:** uma frase curta (`HELP_LEAD`) acima da lista e o texto completo (`HELP`) num `<details>` ("Como a nota é calculada").
- **Cartões:** `align-content: start`, para um cartão esticado pelo vizinho mais alto não espalhar as linhas (antes os selos de tipo ficavam altos e o "→ evolução" das Farms flutuava). Cartão não é link: sem realce de hover no cartão inteiro; os links são o nome e o sprite.
- **Celular (≤ 600 px):** as quatro listas numa grade 2×2, os tipos numa linha que rola de lado, cabeçalho não fixo.
- **Avisos do moveset** (Belly Drum): recolhidos num `<details>` ("⚠ Ver aviso sobre este moveset"), abertos só com clique (pedido do usuário, 2026-12-02).
- **Farms por região** (pedido do usuário, 2026-12-02): dentro do cartão, as hunts ficam em grupos com o nome da região em versalete pequeno (`.regions h4`); fechado, uma hunt por região (a melhor, com fundo levemente tingido); o nível recomendado vem primeiro e em negrito na linha de detalhes.
- **Sugestão de hunt** (pedido do usuário, 2026-12-02: "mais amigável, com a imagem dos Pokémon"): cartão do Pokémon com sprite de 96 px (shiny quando marcado), tipos e atributos; formulário em grade com IVs em 6 colunas (3 no celular) e golpes em selects; botões suaves (tom claro do acento) para "Ler print" e "Copiar link"; destaques (Mais XP, Mais segura, O jogo sugeriria) em cartões com o sprite do principal da hunt e 4 números grandes; tabela com ícone de 32 px na 1ª coluna, números à direita e tabulares, que vira cartões abaixo de 760 px.
- Sem faixas coloridas num lado só de cartões e linhas (a melhor hunt das Farms tem fundo levemente tingido).

## Lista Geral e níveis da Hunt (2026-12-03)

- Cada lista tem um ícone de traço (`currentColor`, traço 2 ao lado de texto 700): mira = Hunt, coroa = Boss, espadas cruzadas = Competitivo. O mesmo ícone aparece na aba e no cartão Geral, para ligar um ao outro.
- No cartão Geral, cada lista é um botão só com o ícone e a letra da tier na cor dela (o nome vai no `title` e no `aria-label`); clicar abre a lista. Altura mínima de 32 px, `scale(0.96)` ao pressionar.
- Na Hunt, "Melhor hunt por nível" começa recolhido (`details`), com o ícone pequeno de cada selvagem alvo (`/assets/mon/icon/{dex}[-forma].png`, dois quadros de 32 px; mostrado em 24 px, `pixelated`). Aberto: nível, lugar e XP/h abreviado ("10,2 mi"), números tabulares; o número exato fica no `title`.
