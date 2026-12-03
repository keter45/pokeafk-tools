# Widget do OBS

Um cartão por conta para a live: o Pokémon que está caçando (animado), a hunt, o **tempo total na hunt** (somando todas as sessões), os **shinies vistos e capturados**, as **AFK Balls gastas** nos shinies, o último shiny (capturado ou escapou), abates, 1 shiny a cada N abates, taxa de captura, tempo sem shiny, XP/h e ₽/h. Quando sai um shiny, o cartão comemora ("SHINY CAPTURADO!" ou "O shiny escapou…").

Não precisa instalar nada além do OBS (versão 28 ou mais nova) e do PokeAFK Tools no Tampermonkey.

## Como ligar (uma vez só)

1. **No OBS:** menu **Ferramentas → Configurações do servidor WebSocket**. Marque **Ativar servidor WebSocket**, clique em **Mostrar informações de conexão** e copie a **senha do servidor**. Clique em OK.
2. **No jogo:** clique no ícone do Tampermonkey → **PokeAFK Tools**:
   - ligue **Widget do OBS (live)** e deixe a página recarregar;
   - clique em **Widget do OBS: senha do OBS** e cole a senha do passo 1.
3. **Ainda no menu do Tampermonkey:** clique em **Widget do OBS: endereço para o OBS** e copie o endereço que aparece.
4. **No OBS:** em **Fontes**, clique em **+ → Navegador**, cole o endereço em **URL**, largura **420**, altura **360**, OK.
5. **No jogo:** deixe o **Analisador de caça** aberto (tecla H), com o bloco **Atividade da sessão** aberto. É dali que vêm o tempo, os abates e os shinies.

Para conferir: **Widget do OBS: testar conexão** no menu do Tampermonkey diz se os dados estão chegando ao OBS. Com várias contas, faça os passos 2 a 4 em cada aba do jogo (cada endereço já vem com o nome da conta).

## Opções no endereço

Acrescente no fim do endereço, separando com `&` (ou `?` se for a primeira):

| Opção | Efeito |
|---|---|
| `conta=Nome` ou `conta=A,B` | Só essas contas (o endereço do menu já vem com a conta da aba). |
| `modo=compacto` | Versão compacta: uma faixa de 520×87 com o Pokémon caçando, a hunt, o tempo na hunt, shinies vistos e capturados, AFK Balls e o último shiny. Na fonte do OBS, use 540×100. |
| `layout=linha` | Cartões lado a lado (padrão: um embaixo do outro). |
| `escala=1.3` | Aumenta ou diminui o cartão. |
| `festa=0` | Sem a comemoração de shiny. |
| `demo=1` | Dados de exemplo (para posicionar no OBS sem o jogo aberto). |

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
