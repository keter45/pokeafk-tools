# Widget do OBS

Um palco animado para o canto da live com suas contas do PokeAFK: sprites grandes e animados, alternância automática entre as contas, **batalha dramatizada de shiny** (encontro, troca de golpes com barras de HP, arremesso da bola com balanços de suspense e desfecho de captura ou fuga), **fila automática** quando mais de uma conta encontra shiny ao mesmo tempo, e configurações completas direto na URL.

Não precisa instalar nada além do OBS (versão 28 ou mais nova) e do PokeAFK Tools no Tampermonkey.

## Como ligar

O configurador completo, com prévia ao vivo e botões para testar as batalhas, está em **https://keter45.github.io/pokeafk-tools/obs-widget/** (no jogo: menu do Tampermonkey → **⚙ Configurações** → **Como colocar na live ↗**).

1. **No OBS (uma vez só):** **Ferramentas → Configurações do servidor WebSocket** → marque **Ativar servidor WebSocket** → **Mostrar informações de conexão** → copie a **senha do servidor**.
2. **No jogo:** ícone do Tampermonkey → **PokeAFK Tools** → **⚙ Configurações** → ligue **Widget do OBS (live)** e recarregue. Cole a senha do OBS, clique em **Salvar** e em **Testar conexão**.
3. **No configurador:** escolha um preset ou personalize tema, batalha, bola, rotação e informações, teste a animação na prévia e copie a URL.
4. **No OBS:** **Fontes → + → Navegador**, cole a URL e use a **Largura** e **Altura** indicadas. Arraste para o canto da live.
5. **No jogo:** deixe o **Analisador de caça** aberto (tecla H), com o bloco **Atividade da sessão** expandido.

## Visuais (`modo=`)

| `modo=` | Para quê | Tamanho base no OBS |
|---|---|---|
| `palco` **(recomendado)** | Palco compacto para o canto da live: sprites grandes, batalha dramatizada de shiny, fila entre contas e barra de alternância. | 360 × 260 (ajusta conforme os blocos ativos) |
| `lista` | Todas as contas em linhas num painel pequeno. | 350 × (52 + 45 por conta) |
| `compacto` | Uma faixa horizontal por conta, com o shiny do alvo em destaque. | 540 × 95 por conta |
| (nenhum) | Cartão completo de uma conta (XP/h, ₽/h, abates por shiny, taxa de captura). | 400 × 352 por conta |

## Opções na URL (Settings)

| Opção | Valores | Efeito |
|---|---|---|
| `tema=` | `escuro` (padrão), `vidro`, `transparente`, `claro` | Tema visual do modo `palco`. |
| `cor=` | `ouro` (padrão), `azul`, `roxo`, `verde`, `rosa` ou `#hex` | Cor de destaque da arena e da conta ativa. |
| `anim=` | `completa` (padrão), `rapida`, `off` | Estilo da animação de shiny (encontro + batalha + bola, direto pra bola, ou desligada). |
| `vel=` | `rapida` (~7s), `normal` (~11s), `dramatica` (~15s) | Duração/drama da batalha de shiny. |
| `ocioso=` | `vivo` (padrão), `sutil`, `parado` | Movimento durante a caça normal (`vivo` mantém uma batalha contínua contra selvagens comuns com `+XP`). |
| `bola=` | `afk` (padrão), `ultra`, `poke`, `master` | Bola arremessada na animação de captura. |
| `shake=` / `brilho=` | `1` (padrão) ou `0` | Tremidinha de impacto e borda dourada pulsante. |
| `opacidade=` | `0.45` a `1` (padrão `0.95`) | Opacidade em descanso (sempre vai a 100% durante shiny). |
| `rotacao=` | segundos (`0` = fixa, padrão `5`) | Intervalo para alternar entre contas. |
| `som=` / `vol=` | `som=1` (`0` padrão), `vol=0.1..1` | Efeitos sonoros retrô 8-bit via Web Audio. |
| `mostrar=` | lista separada por vírgula: `contas,numeros,tempo,local,totais` ou `nenhum` | Quais blocos de informação aparecem no modo `palco`. |
| `conta=` | `Nome` ou `A,B` | Filtra quais contas aparecem. |
| `escala=` | `0.6` a `1.6` | Aumenta ou diminui com nitidez. |
| `demo=1` | — | Mostra dados de exemplo. |

## Servidor próprio (avançado)

Quem não quer ligar o servidor WebSocket do OBS pode rodar o servidor local (Node.js):

```powershell
node obs-widget/server.mjs
```

Em **⚙ Configurações → Widget do OBS → Avançado: servidor próprio**, selecione **Servidor próprio**, digite a porta (8790) e clique em **Aplicar**. A fonte do OBS fica em `http://127.0.0.1:8790/?modo=palco`.
