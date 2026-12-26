# pokeAFK Tools

Ferramentas para o [pokeAFK](https://pokeafk.io/): uma **tier list on-line** com sugestão de hunt, um **userscript** que mostra tiers, potencial e recomendações dentro do jogo e um **widget do OBS** com os shinies da sua hunt para a live.

**Tier list:** https://keter45.github.io/pokeafk-tools/

**Widget do OBS (passo a passo):** https://keter45.github.io/pokeafk-tools/obs-widget/

> Projeto de fã, sem ligação com o pokeAFK. As tiers e as sugestões são estimativas de um modelo que copia as regras do jogo, não dados oficiais.

![Tier list PvE](imagens/tierlist-pve.png)

## Tier list on-line

O menu **Tier list** reúne Geral, Hunt, Boss e Competitivo.

| Aba | O que mostra |
|---|---|
| **Geral** | A média das três listas abaixo; o cartão mostra a tier de cada uma. |
| **Hunt (XP e ₽/h)** | XP e ₽ por hora nas hunts viáveis de Kanto a Sinnoh. A simulação considera área, recarga, Velocidade e dano recebido. Cada Pokémon mostra o moveset, a natureza, os IVs prioritários e até três opções por faixa em **Caçar contra**. |
| **Boss** | Dano por segundo contra um alvo só com muita vida (raid Gigantamax, Invasão Lendária). |
| **Competitivo** | Duelos 1 contra 1 com desvio (golpes com preparo longo erram mais), somados à referência da Smogon (Gen 3, ou Gen 4 nas espécies de Sinnoh). |
| **Sem TMs / Com TMs** | A lista base usa golpes por nível, as HMs da Loja de Celadon e as Mini TMs (Mini TM Box); a lista "Com TMs" também inclui as TMs raras da TM Box e da Sinnoh TM Box. |
| **Farms de shiny** | A melhor hunt por região para linhas que chegam a tier S ou A, com nível recomendado, frequência de cada forma, AFK Balls e tempo médio de captura com VIP. Com vendas gravadas, mostra quanto cada shiny vale e o ₽ por hora de capturar e vender. |
| **Golpes** | Todos os golpes do jogo com a descrição do jogo, poder por segundo, área, preparo, chance de desvio e nota para caça e PvP. |
| **Sugestão de hunt** | Simula o **seu** Pokémon contra todas as hunts (veja abaixo). |
| **Guia da Liga** | Acompanha o progresso em Kanto, Johto e Hoenn, estima chances de vitória na simulação e sugere treino, capturas e equipe-alvo (com sincronização automática do userscript). |
| **Cotação** | Converte Gold (₽), Gemas, Diamantes, USDT e Reais com ou sem taxas oficiais, sincronizando a cotação do Mercado de Gemas via userscript. |
| **Histórico do mercado** | Preço típico de cada Pokémon Tier 1 e shiny; ao abrir, “Quanto vale o seu?”, preço por Classe de IV, gráfico e todas as vendas. A aba “Ofertas baratas” mostra os anúncios que você viu e que estão 30% ou mais abaixo do preço das vendas parecidas. Filtra por tipo, região, tier, clã e outros. Usa as vendas que o userscript gravou enquanto você olhava o Histórico geral do mercado. |
| **Calculadora de status** | Compara dois Pokémon lado a lado para medir o impacto real de IVs, Shiny, natureza, Lab Boost e Star Sign em atributos, DPS efetivo e equivalência de nível. |

Tiers por percentil das espécies normais: S = 8% melhores, A até 25%, B até 50%, C até 80%, D o resto. Lendários e Megas ficam à parte. Como a nota é calculada: [referencia/regras.md](referencia/regras.md).

### Sugestão de hunt

Informe espécie, nível, natureza, IVs, shiny e golpes para ver **XP/h, ₽/h, tempo por abate e dano recebido** em cada hunt. A aba compara o resultado com a sugestão da aba Caças do jogo.

Busque a espécie por nome ou número da Pokédex. A página lembra quais seções do painel você deixou abertas.

Três jeitos de preencher:
- **Pela ficha do jogo:** com o userscript, a ficha do Pokémon tem o botão **Simular hunts deste Pokémon ↗**, que abre a aba com os atributos exatos, o nível e os golpes.
- **Por um print:** **Ler print do jogo** (ou Ctrl+V) lê o cartão do PC ou a ficha no seu navegador. O Poder do cartão confirma os números e descobre se é shiny.
- **À mão**, e **Copiar link** guarda a simulação para abrir de novo ou mandar para alguém.

![Sugestão de hunt](imagens/sugestao-de-hunt.png)

A lista se atualiza sozinha todo dia com a Poképédia do jogo: um patch de balanceamento (golpes, espécies, atributos) recalcula as tiers e gera um relatório em [referencia/patches/](referencia/patches/).

## Userscript (Tampermonkey)

1. Instale o [Tampermonkey](https://www.tampermonkey.net/) no Chrome ou no Firefox.
2. Abra o link e clique em **Instalar**: https://raw.githubusercontent.com/keter45/pokeafk-tools/main/poke-tools.user.js
3. Recarregue o pokeAFK. As versões novas chegam pelo mesmo link.

**Só leitura.** Desde a versão 2.0.0 o script não clica nem aperta teclas no jogo: ele só lê a tela e acrescenta informação. Mesmo assim, o jogo consegue perceber que um script está instalado. Use por sua conta.

O que ele acrescenta:
- **Mercado:** selo de tier Geral, Hunt, Boss e Competitivo em cada espécie; filtros por espécie, tier, potencial, natureza e IV mínimo; destaque dos IVs que contam em cada anúncio (verde atinge o mínimo, vermelho fica abaixo) e da natureza (▲/▼); painel com natureza, IVs, moveset recomendado e contra quais tipos caçar.
- **Preços do mercado:** grava as vendas que você abre em **Mercado → Histórico → Histórico geral** e, ao criar um anúncio, mostra por quanto Pokémon parecidos foram vendidos. Para gravar rápido, escolha **Tipo: Pokémon** e busque vendas mais antigas. Nas próximas visitas, pare na marca “Daqui para baixo já está gravado”.
- **PC:** os 3 IVs que contam para a build de cada Pokémon com contorno verde ou vermelho e a tag **POT** em quem passa nos mínimos que você escolhe.
- **MAPA:** selos Hunt, Boss e Competitivo e média de Ultra Balls para capturar o Pokémon principal de cada hunt, com VIP e sem bônus.
- **Ficha do Pokémon:** selo de tier, seção **Moveset recomendado** (hunt, boss e competitivo, com avisos como o custo do Belly Drum) e o link **Simular hunts deste Pokémon ↗**.
- **Monitor de contas** (para quem joga com várias abas): título e ícone de cada aba com a conta, o estado e as bolas e poções; painel **Contas** com todas as contas abertas (HP, XP por hora, o selvagem caçado, bolas, poções, dinheiro), os diários de cada conta (Liga Indigo, raid da guilda e doação, voto no TopIdle), selo da Invasão Lendária (semanal e extra) no resumo e aviso sonoro 5 min antes das raids (guilda e Invasão Lendária). Funciona entre contêineres do Firefox.

No menu do Tampermonkey, **⚙ Configurações** abre o painel para ligar/desligar **Tiers, filtros do mercado e ficha**, **Monitor de contas** e **Widget do OBS (live)**, configurar apelido da conta e OBS, e verificar atualizações. Quando houver versão nova, aparece também o botão **⬆ Atualizar para vX.Y.Z** direto no menu.

## Widget do OBS (live)

Um painel para a live com a sua hunt: o Pokémon que está caçando (animado), a hunt, o **tempo total na hunt** (somando todas as sessões), os **shinies vistos e capturados**, as **bolas gastas no shiny** e o último shiny. Quando sai um shiny, o widget comemora ("SHINY CAPTURADO!" ou "O shiny escapou…"). Funciona com várias contas ao mesmo tempo.

Precisa só do **OBS 28 ou mais novo** e do userscript acima. Não instala nada no computador.

**Passo a passo completo, com o gerador do endereço e uma prévia:** https://keter45.github.io/pokeafk-tools/obs-widget/ (no jogo: menu do Tampermonkey → **⚙ Configurações** → **Como colocar na live ↗**, que já abre com a sua conta preenchida). Em resumo:

1. **No OBS:** menu **Ferramentas → Configurações do servidor WebSocket**. Marque **Ativar servidor WebSocket**, clique em **Mostrar informações de conexão** e copie a **senha do servidor**.
2. **Em cada aba do jogo:** ícone do Tampermonkey → **PokeAFK Tools** → **⚙ Configurações** → ligue **Widget do OBS (live)** e recarregue a página. Depois abra **⚙ Configurações**, cole a senha e clique em **Salvar**.
3. **Na página do passo a passo:** escolha o visual e copie o endereço e o tamanho.
4. **No OBS:** **Fontes → + → Navegador**, cole o endereço em **URL**, use a largura e a altura da página e arraste para o canto da tela.
5. **No jogo:** deixe o **Analisador de caça** aberto (tecla H), com o bloco **Atividade da sessão** aberto.
6. **Opcional, para contar as bolas de antes:** abra uma vez **Gerenciar captura → Bolas lançadas em shinies** com o shiny da hunt na tela. O widget passa a mostrar as bolas que o jogo contou nesse shiny.

O botão **Testar conexão** em **⚙ Configurações → Widget do OBS** mostra se os dados estão chegando ao OBS.

| Visual | Para quê | Tamanho da fonte no OBS |
|---|---|---|
| Palco (`modo=palco`, recomendado) | Arena animada para o canto da live, alternando contas e rodando batalha dramatizada quando aparece shiny. | 340 × 310 |
| Lista (`modo=lista`) | Todas as contas num painel pequeno, uma linha por conta. Feito para um canto da tela. | 350 × (52 + 45 por conta) |
| Faixa (`modo=compacto`) | Uma faixa por conta, com o shiny do alvo em destaque. | 540 × 95 por conta |
| Cartão | Cartão completo de uma conta, com XP/h, ₽/h, abates por shiny e taxa de captura. | 400 × 352 por conta |

Outras opções do endereço, problemas comuns e o servidor próprio (avançado) estão em [obs-widget/LEIA-ME.md](obs-widget/LEIA-ME.md).

## Para desenvolver

Node.js 18 ou mais recente. Os scripts não têm dependências; a página (`web/`, React com shadcn/ui) usa npm.

```sh
node scripts/atualizar-tierlist.mjs       # baixa a Poképédia, recalcula tudo e escreve o relatório do patch
node scripts/auditar-tierlist.mjs [tm]    # procura anomalias na tier list
node scripts/build-userscript.mjs         # junta src/ em poke-tools.user.js
node scripts/build-tierlist-page.mjs      # recalcula os dados da página (web/src/data/)
npm ci --prefix web                       # instala as dependências da página (uma vez)
npm run build --prefix web                # monta tierlist.html a partir de web/
```

| Pasta ou arquivo | Papel |
|---|---|
| `src/` | Código do userscript (`tiers/`, `market/`, `monitor.js`, `obs.js`); `poke-tools.user.js` é gerado a partir dele. |
| `scripts/` | Comandos: coleta dos dados do jogo (`collect-*`), geração do script, da página e da referência (`build-*`), atualização depois de um patch e auditoria. |
| `modelo/` | Motor da tier list (`rank-pokemon.mjs`: simula caça e duelo e escolhe golpes, natureza e IVs), simulador da Sugestão de hunt, farms de shiny e captura. |
| `dados/` | Dados coletados da Poképédia e da Smogon (gerados). |
| `referencia/` | Regras do modelo, mecânicas do jogo com a fonte, golpes, desvio, contrapartidas e relatórios de patch. |
| `web/` | A página (Vite, React, Tailwind e shadcn/ui); o build gera `tierlist.html`. |
| `obs-widget/` | Widget do OBS e a página de instalação. |
| `tierlist.html`, `index.html`, `beta.html` | A página publicada no GitHub Pages (gerada); `index.html` e `beta.html` redirecionam para ela. |
| `.github/workflows/` | Atualização diária da tier list. |

Ao mudar `src/`, suba o `@version` em `src/meta.js` e rode `node scripts/build-userscript.mjs`. Detalhes do modelo, dos seletores do jogo e das decisões estão em [AGENTS.md](AGENTS.md).
