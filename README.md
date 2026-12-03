# pokeAFK Tools

Ferramentas para o [pokeAFK](https://pokeafk.io/): uma **tier list on-line** com sugestão de hunt e um **userscript** que mostra tiers, potencial e recomendações dentro do jogo.

**Tier list:** https://keter45.github.io/pokeafk-tools/

> Projeto de fã, sem ligação com o pokeAFK. As tiers e as sugestões são estimativas de um modelo que copia as regras do jogo, não dados oficiais.

![Tier list PvE](imagens/tierlist-pve.png)

## Tier list on-line

| Aba | O que mostra |
|---|---|
| **Geral** | A média das três listas abaixo; o cartão mostra a tier de cada uma. |
| **Hunt (XP/h)** | XP por hora nas hunts de verdade, no leveling (Nv. 100 e 150) e no late game (Nv. 300 e 520, Orre), com vários selvagens ao mesmo tempo: área, dano que sobra perdido e o ritmo em que os selvagens aparecem (até 3 mil por hora). Cada Pokémon mostra o moveset, a natureza, os IVs que importam e **a melhor hunt de cada nível**. |
| **Boss** | Dano por segundo contra um alvo só com muita vida (raid Gigantamax, Invasão Lendária). |
| **Competitivo** | Duelos 1 contra 1 com desvio (golpes com preparo longo erram mais), somados à referência da Gen 3 (Smogon). |
| **Sem TMs / Com TMs** | A lista original usa golpes por nível e as HMs da Loja de Celadon; a outra também conta as TMs. |
| **Farms de shiny** | Onde caçar o shiny de cada linha que chega a tier S ou A, por região, com o nível recomendado e o tempo médio até capturar com AFK Ball. |
| **Golpes** | Todos os golpes do jogo com a descrição do jogo, poder por segundo, área, preparo, chance de desvio e nota para caça e PvP. |
| **Sugestão de hunt** | Simula o **seu** Pokémon contra todas as hunts (veja abaixo). |

Tiers por percentil das espécies normais: S = 8% melhores, A até 25%, B até 50%, C até 80%, D o resto. Lendários e Megas ficam à parte. Como a nota é calculada: [referencia/regras.md](referencia/regras.md).

### Sugestão de hunt

Informe espécie, nível, natureza, IVs, shiny e golpes, e veja **XP por hora, tempo por abate e dano recebido** em cada hunt, com as mesmas contas da aba Caças do jogo. A aba também mostra quanto você ganha a mais do que a sugestão do jogo, que só considera hunts com selvagens 20 níveis abaixo do seu Pokémon.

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
- **Mercado:** selo de tier Geral, Hunt, Boss e Competitivo em cada espécie; filtros por espécie, tier, potencial, natureza e IV mínimo; destaque dos IVs que contam em cada anúncio (verde atinge o mínimo, vermelho fica abaixo) e da natureza (▲/▼); painel com natureza, IVs, moveset recomendado e contra quais tipos caçar; base de preços com as vendas e os preços que você viu.
- **PC:** os 3 IVs que contam para a build de cada Pokémon com contorno verde ou vermelho, a tag **POT** em quem passa nos mínimos que você escolhe, e o efeito da natureza no texto de ajuda.
- **MAPA:** selo de tier e gasto médio para capturar o Pokémon principal de cada hunt.
- **Ficha do Pokémon:** selo de tier, seção **Moveset recomendado** (hunt, boss e competitivo, com avisos como o custo do Belly Drum) e o link **Simular hunts deste Pokémon ↗**.
- **Monitor de contas** (para quem joga com várias abas): título e ícone de cada aba com a conta, o estado e as bolas e poções; painel **Contas** com todas as contas abertas (HP, XP por hora, o selvagem caçado, bolas, poções, dinheiro), os diários de cada conta (Liga Indigo, raid da guilda e doação, voto no TopIdle) e um aviso sonoro 5 min antes da raid. Funciona entre contêineres do Firefox.

No menu do Tampermonkey dá para ligar e desligar **Tiers, filtros do mercado e ficha** e **Monitor de contas** (vale ao recarregar).

## Para desenvolver

Node.js 18 ou mais recente; sem dependências.

```sh
node scripts/atualizar-tierlist.mjs       # baixa a Poképédia, recalcula tudo e escreve o relatório do patch
node scripts/auditar-tierlist.mjs [tm]    # procura anomalias na tier list
node scripts/build-userscript.mjs         # junta src/ em poke-tools.user.js
node scripts/build-tierlist-page.mjs      # regenera tierlist.html
```

| Pasta ou arquivo | Papel |
|---|---|
| `src/` | Código do userscript (`tiers/`, `market/`, `monitor.js`, `obs.js`); `poke-tools.user.js` é gerado a partir dele. |
| `scripts/` | Comandos: coleta dos dados do jogo (`collect-*`), geração do script, da página e da referência (`build-*`), atualização depois de um patch e auditoria. |
| `modelo/` | Motor da tier list (`rank-pokemon.mjs`: simula caça e duelo e escolhe golpes, natureza e IVs), simulador da Sugestão de hunt, farms de shiny e captura. |
| `dados/` | Dados coletados da Poképédia e da Smogon (gerados). |
| `referencia/` | Regras do modelo, mecânicas do jogo com a fonte, golpes, desvio, contrapartidas e relatórios de patch. |
| `obs-widget/` | Widget do OBS e a página de instalação. |
| `tierlist.html`, `index.html` | A página publicada no GitHub Pages (gerada). |
| `.github/workflows/` | Atualização diária da tier list. |

Ao mudar `src/`, suba o `@version` em `src/meta.js` e rode `node scripts/build-userscript.mjs`. Detalhes do modelo, dos seletores do jogo e das decisões estão em [AGENTS.md](AGENTS.md).
