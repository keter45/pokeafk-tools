# Widget do OBS

Um cartão por conta para a live: o Pokémon que está caçando (animado), a hunt, o **tempo total na hunt** (somando todas as sessões), os **shinies vistos e capturados**, as **AFK Balls gastas** nos shinies, o último shiny (capturado ou escapou), abates, 1 shiny a cada N abates, taxa de captura, tempo sem shiny, XP/h e ₽/h. Quando sai um shiny, o cartão comemora ("SHINY CAPTURADO!" ou "O shiny escapou…").

Não precisa instalar nada além do OBS (versão 28 ou mais nova) e do PokeAFK Tools no Tampermonkey.

## Como ligar

O passo a passo completo, com o gerador do endereço e uma prévia, está em **https://keter45.github.io/pokeafk-tools/obs-widget/** (no jogo: menu do Tampermonkey → **Widget do OBS: como colocar na live**, que já abre com a conta preenchida). Em resumo:

1. **No OBS:** menu **Ferramentas → Configurações do servidor WebSocket**. Marque **Ativar servidor WebSocket**, clique em **Mostrar informações de conexão** e copie a **senha do servidor**. Clique em OK.
2. **Em cada aba do jogo:** ícone do Tampermonkey → **PokeAFK Tools** → ligue **Widget do OBS (live)** e deixe a página recarregar. Depois **Widget do OBS: senha do OBS** e cole a senha.
3. **Na página do passo a passo:** escolha o visual e copie o endereço e o tamanho.
4. **No OBS:** **Fontes → + → Navegador**, cole o endereço em **URL**, use a largura e a altura da página, OK. Arraste para o canto.
5. **No jogo:** deixe o **Analisador de caça** aberto (tecla H), com o bloco **Atividade da sessão** aberto.
6. **Bolas de antes da hunt (opcional):** abra uma vez **Gerenciar captura → Bolas lançadas em shinies** com o shiny da hunt na tela. O widget passa a mostrar as bolas que o jogo contou nesse shiny (ainda não capturado, ou desde o último capturado) e soma as AFK Balls gastas depois. Com a janela fechada, ele mostra as AFK Balls gastas na hunt desde que o módulo foi ligado.

**Widget do OBS: testar conexão** no menu do Tampermonkey diz se os dados estão chegando ao OBS.

## Visuais

| `modo=` | Para quê | Tamanho da fonte no OBS |
|---|---|---|
| `lista` | Todas as contas num painel pequeno (uma linha por conta: Pokémon animado, hunt, tempo na hunt, shinies vistos/capturados, AFK Balls, último shiny). Feito para um canto da tela. | 350 × (52 + 45 por conta) |
| `compacto` | Uma faixa por conta, com o shiny do alvo em destaque. | 540 × 95 por conta |
| (nenhum) | Cartão completo de uma conta (XP/h, ₽/h, abates por shiny, taxa de captura). | 400 × 352 por conta |

## Outras opções no endereço

| Opção | Efeito |
|---|---|
| `conta=Nome` ou `conta=A,B` | Só essas contas. |
| `titulo=Texto` | Título do painel no modo lista (padrão "Shiny hunt"). |
| `layout=linha` | Cartões lado a lado (faixa e cartão). |
| `escala=1.3` | Aumenta ou diminui. |
| `festa=0` | Sem a comemoração de shiny. |
| `demo=1` | Dados de exemplo. |

## Problemas comuns

- **"Esperando o jogo" no OBS:** use "Widget do OBS: testar conexão". Ele diz se o OBS está fechado, se o servidor WebSocket está desligado ou se a senha está errada.
- **Números parados:** o Analisador de caça precisa estar aberto no jogo, com o bloco "Atividade da sessão" aberto.
- **Contagem errada numa hunt:** "Widget do OBS: zerar a hunt atual" recomeça a contagem da hunt aberta.
- A contagem por hunt começa quando o módulo é ligado: a primeira leitura soma a sessão atual do Analisador. Sessões anteriores do jogo não entram.

## Servidor próprio (avançado)

Quem não quer ligar o servidor WebSocket do OBS pode rodar um servidor local (precisa do Node.js):

```powershell
node obs-widget/server.mjs
```

No menu do Tampermonkey, **Widget do OBS: servidor próprio (avançado)** e digite a porta (8790). A fonte do OBS fica em `http://127.0.0.1:8790/`. Para voltar ao OBS direto, use o mesmo item e digite `obs`. O servidor só escuta em `127.0.0.1` e guarda o último estado em `obs-widget/.estado.json` (fora do git).
