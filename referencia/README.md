# Referência da tier list

Dados do jogo e regras do ranking, já categorizados, para atualizar a tier list sem refazer a pesquisa.

| Arquivo | O que tem | Como atualizar |
|---|---|---|
| [`regras.md`](regras.md) | As regras da tier list e do moveset, passo a passo (dados, golpes, PvE, PvP, desvio, escolha do moveset, natureza, IVs, tiers, atualização automática). | À mão |
| [`mecanicas.md`](mecanicas.md) | Regras de combate, com a fonte de cada uma (código, texto do jogo, usuário ou estimativa) e onde achar no cliente. | À mão |
| [`golpes.md`](golpes.md) | Golpes por forma: tipo, categoria, poder, precisão, recarga, preparo, alcance, raio, alvos na caça, desvio no PvP, poder por segundo, notas de Caça e PvP, origem (nível, HM, TM) e a descrição do jogo. | `node scripts/build-reference.mjs` |
| [`especies.md`](especies.md) | Espécies e Megas por ataque principal (físico, especial, misto), com atributos base e intervalo entre golpes. | `node scripts/build-reference.mjs` |
| [`constantes.md`](constantes.md) | Constantes do modelo (`MODEL` em `rank-pokemon.mjs`). | `node scripts/build-reference.mjs` |
| [`desvio.md`](desvio.md) | Golpes que marcam o chão: preparo, viagem, aviso, passos para sair, chance de desvio no PvP e em quantos movesets PvP aparecem. | `node scripts/build-reference.mjs` |
| [`contrapartidas.md`](contrapartidas.md) | Golpes com contrapartida (fúria e confusão, recarga, recuo, erro que custa vida, queda de atributo, preparo longo, salto): o custo pelo jogo e quanto cada Pokémon perde sem o golpe. | `node scripts/build-reference.mjs` |
| [`tiers.json`](tiers.json), [`tiers-tm.json`](tiers-tm.json) | Tier, nota, moveset, naturezas e IVs de cada perfil (lista sem TMs e lista com TMs), para comparar antes e depois de um patch. | `node scripts/build-reference.mjs` |
| [`patches/`](patches/) | Relatório de cada atualização: o que o jogo mudou, o que precisa de revisão e quais tiers e movesets mudaram. | `node scripts/atualizar-tierlist.mjs` |
| [`caca-do-jogo.md`](caca-do-jogo.md) | Como a aba Caças do jogo calcula XP/h, ₽/h, tempo por abate e dano, por que ela deixa hunts melhores de fora, e o que a Sugestão de hunt da página faz. | À mão |
| [`dados.json`](dados.json) | Os mesmos dados de golpes e espécies em JSON, para scripts. | `node scripts/build-reference.mjs` |

Os arquivos gerados vêm de `pokepedia-data.json`. Para atualizar depois de um patch do jogo, rode `node scripts/atualizar-tierlist.mjs` (coleta, compara, recalcula e escreve o relatório em `patches/`).
