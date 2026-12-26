# Base compartilhada de preços

Worker da Cloudflare com banco D1. Junta as vendas do Histórico geral do mercado enviadas por quem ligou **Base de preços compartilhada** em ⚙ Configurações. Não consulta o servidor do jogo.

| Arquivo | Papel |
|---|---|
| `worker.mjs` | O servidor. Importa o formato e a validação de `modelo/precos.mjs`. |
| `esquema.sql` | Tabelas, índices e a contagem de confirmações. |
| `local.mjs` | O mesmo servidor na sua máquina, com SQLite em memória. |

## O que guarda

Por venda: id, Pokémon, forma, shiny, data, preço, IV, nível, Boost, Star Sign e, se alguém abriu os detalhes, os 6 IVs. **Sem nomes de jogadores.** De quem envia, guarda um código da conexão (HMAC do IP com o segredo `SEGREDO`), usado para contar uma confirmação por conexão. O IP não é gravado.

Se duas pessoas enviarem valores diferentes para a mesma venda, vale o mais confirmado. Uma venda inventada, com um id que ninguém mais viu, não é barrada: a mediana e a faixa reduzem o efeito, mas a base não é à prova de má-fé.

## Endereços

- `POST /v1/vendas` com `{"v": 1, "vendas": [linha, …]}`, até 200 por envio. Devolve `{"novas", "conhecidas": [id, …]}`.
- `GET /v1/vendas`: as 20 mil vendas mais recentes (cache de 1 h).
- `GET /v1/vendas?dex=94`: até 1.000 vendas da espécie (cache de 5 min).

## Ligações do Worker

| Nome | Tipo |
|---|---|
| `DB` | Banco D1 com `esquema.sql` aplicado |
| `SEGREDO` | Segredo aleatório. Trocar o valor faz todos contarem como conexões novas. |
| `LIMITE` | Limite de envios: 10 por minuto por conexão |

Depois de publicar, ponha o endereço em `PRICE_SERVER` (`modelo/precos.mjs`), suba `@version` e gere o userscript e a página. Com `PRICE_SERVER` vazio, a opção de compartilhar não aparece e cada um usa só as próprias vendas.

## Testar na sua máquina

```powershell
node servidor/precos/local.mjs 8791
```

Com a página servida pelo `tierlist-8777`, abra `/.claude/teste-precos.html?servidor=http://127.0.0.1:8791`.
