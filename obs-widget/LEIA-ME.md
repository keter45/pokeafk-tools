# Widget do OBS

Um cartão por conta para a live: o Pokémon que está caçando (animado), a hunt, o **tempo total na hunt** (somando todas as sessões), os **shinies vistos e capturados**, as **AFK Balls gastas** nos shinies, o último shiny (capturado ou escapou), abates, 1 shiny a cada N abates, taxa de captura, tempo sem shiny, XP/h e ₽/h. Quando sai um shiny, o cartão comemora ("SHINY CAPTURADO!" ou "O shiny escapou…").

## Como ligar

1. No menu do Tampermonkey, ligue **Widget do OBS (live)** e recarregue as abas do jogo.
2. Rode o servidor (deixe a janela aberta durante a live):

   ```powershell
   node obs-widget/server.mjs
   ```

3. No OBS: **Fontes → + → Navegador**, URL `http://127.0.0.1:8790/`, largura 420, altura 360. Para uma conta só: `http://127.0.0.1:8790/?conta=Keterz`. Uma fonte por conta permite pôr cada cartão embaixo da sua janela do jogo.
4. No jogo, deixe o **Analisador de caça** aberto (tecla H) com o bloco **Atividade da sessão** aberto: é dali que vêm o tempo, os abates e os shinies. As AFK Balls vêm do HUD.

## Opções no endereço

| Opção | Efeito |
|---|---|
| `conta=Nome` ou `conta=A,B` | Só essas contas. |
| `modo=compacto` | Versão compacta: uma faixa de 520×87 com o Pokémon caçando, a hunt, o tempo na hunt, shinies vistos e capturados, AFK Balls e o último shiny. Na fonte do OBS, use 540×100 por conta. |
| `layout=linha` | Cartões lado a lado (padrão: um embaixo do outro). |
| `escala=1.3` | Aumenta ou diminui o cartão. |
| `festa=0` | Sem a comemoração de shiny. |
| `demo=1` | Dados de exemplo (para posicionar no OBS sem o jogo aberto). |

## Observações

- A contagem por hunt começa quando o módulo é ligado: a primeira leitura soma a sessão atual do Analisador (com os shinies dela, sem o "último shiny"). Sessões anteriores do jogo não entram.
- "Zerar a hunt atual" no menu do Tampermonkey recomeça a contagem da hunt aberta.
- Porta ocupada: `node obs-widget/server.mjs 8791` e mude em "Widget do OBS: porta" no menu do Tampermonkey.
- O servidor só escuta em `127.0.0.1`. O último estado fica em `obs-widget/.estado.json` (fora do git).
