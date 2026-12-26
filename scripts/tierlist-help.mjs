// Texto e marcação da ajuda embutida em tierlist.html.
const topic = (title, ...content) => `<section class="help-topic"><h2>${title}</h2>${content.join('')}</section>`;
const formulas = (...rows) => `<dl class="help-formulas">${rows.map(([label, expression]) => `
  <div><dt>${label}</dt><dd>= ${expression}</dd></div>`).join('')}
</dl>`;

// The help of each tab ({lead, summary, body}): tierlist.html puts it in templates, the beta page (web/) reads it as data.
export function helpPages(repo, { shinyPerHour, outlandMult, afkValue }) {
  const number = new Intl.NumberFormat('pt-BR');
  const reference = (file, label) => `<p class="help-reference"><a href="${repo}/blob/main/referencia/${file}">${label}</a></p>`;
  const rules = reference('regras.md', 'Regras da tier list e dos movesets');
  const pages = {
    general: {
      lead: 'A nota geral combina Hunt, Boss e Competitivo com o mesmo peso.',
      summary: 'Como a nota geral é calculada',
      body: topic('As três notas',
        formulas(['Nota geral', '(Hunt + Boss + Competitivo) ÷ 3']),
        '<p>Cada nota tem sua própria escala de 0 a 100 entre as espécies normais. Selecione uma das três letras no cartão para abrir a lista correspondente.</p>')
        + topic('Onde cada tier começa', `<ul>
          <li><strong>S</strong> fica entre os 8% melhores. <strong>A</strong> vai até 25%.</li>
          <li><strong>B</strong> vai até 50%. <strong>C</strong> vai até 80%. <strong>D</strong> reúne os demais.</li>
        </ul><p>As espécies normais definem os cortes. Megas e lendários também recebem uma letra pelos mesmos cortes.</p>`)
        + rules,
    },
    pve: {
      lead: 'A lista Hunt compara XP e ₽ por hora nas hunts de Kanto a Sinnoh, em 15 faixas de 25 níveis.',
      summary: 'Como a nota de Hunt é calculada',
      body: topic('Peso de cada faixa',
        formulas(['Resultado na faixa', '50% × fração do XP/h ideal + 50% × fração do ₽/h ideal']),
        '<p>As faixas até o Nv. 75 (Kanto) somam 10%. Do Nv. 100 ao 175 (Johto) somam 20%. Do Nv. 225 ao 300 (Hoenn) somam 35%. Do Nv. 425 ao 500 (Sinnoh) somam 35%. A nota vai de 0 a 100 e as letras seguem os percentis.</p>')
        + topic('O que rende XP e ₽ por hora', `<ul>
          <li>O mesmo moveset é avaliado em cada faixa, com área, recarga, velocidade, dano recebido e cura.</li>
          <li>O ideal derruba todos os selvagens no ritmo em que aparecem. Hunts acima dos limites de golpes por abate ou de perda de vida não pontuam.</li>
          <li>Os ₽ vêm do loot e do lucro com capturas vendidas ao balconista. Abra <strong>Caçar contra</strong> para comparar até três opções por faixa.</li>
        </ul>`) + rules,
    },
    boss: {
      lead: 'A lista Boss compara dano por segundo em um alvo. Escolha um chefe para ver o moveset para aquela luta.',
      summary: 'Como a nota de Boss é calculada',
      body: topic('Dano em 120 segundos',
        formulas(['Dano por segundo', 'dano total ÷ 120 s'], ['Nota de Boss', '100 × dano por segundo ÷ maior dano por segundo entre as espécies normais']),
        '<p>O Pokémon luta em AUTO. A simulação considera recarga, preparo e reforços. Cada golpe tem um único alvo.</p>')
        + topic('O efeito de escolher um chefe', `<ul>
          <li>Em <strong>Todos</strong>, o alvo é neutro e tem Def. e Def. Esp. iguais.</li>
          <li>Ao escolher um chefe, o modelo recalcula o moveset usando os tipos e a proporção entre as defesas da espécie. A natureza e os IVs vêm da lista geral de Boss.</li>
          <li>A fraqueza aparece no jogo nas raids Gigantamax. Para os lendários, o modelo assume os tipos da espécie.</li>
        </ul>`) + rules,
    },
    pvp: {
      lead: 'A lista Competitivo combina duelos 1 contra 1 no pokeAFK com uma referência da Smogon (Gen 3; Gen 4 nas espécies de Sinnoh).',
      summary: 'Como a nota de Competitivo é calculada',
      body: topic('Peso de cada referência',
        formulas(['Nota de Competitivo', '80% × nota do duelo + 20% × referência da Smogon']),
        '<p>A referência usa a Gen 3 e, nas espécies de Sinnoh, a Gen 4. Ela leva em conta a tier da Smogon e os golpes daquele set que a espécie consegue aprender. Sem referência disponível, vale a nota do duelo.</p>')
        + topic('Como o duelo funciona', `<ul>
          <li>O Pokémon enfrenta separadamente um atacante físico e um especial, em lutas de até 180 s sem troca.</li>
          <li>A nota considera quem venceu e a vida que sobrou. Alcance, mobilidade, preparo e chance de desvio influenciam o resultado.</li>
        </ul>`) + rules,
    },
    moves: {
      lead: 'Compare os golpes em Caça e PvP. Selecione um golpe para abrir a descrição e os detalhes.',
      summary: 'Como as notas dos golpes são calculadas',
      body: topic('Poder por segundo',
        formulas(['Intervalo entre usos', 'maior valor entre 1,2 s, recarga e preparo + travamento'],
          ['Poder/s antes dos ajustes', '(poder × acertos × precisão) ÷ intervalo entre usos']),
        '<p>O cálculo reduz o poder/s quando a confusão atrasa o próximo uso ou quando um ataque interrompe a concentração de Focus Punch.</p>')
        + topic('Caça e PvP pesam coisas diferentes',
          formulas(['Caça', 'poder/s × multiplicador de área'], ['PvP', 'poder/s × (1 − chance de desvio) × bônus de alcance']),
          '<p>A área estima quantos alvos o golpe alcança. O alcance premia golpes que mantêm o Pokémon longe de atacantes corpo a corpo.</p>',
          '<p>Nota 100 indica o melhor golpe em cada coluna. A comparação usa os golpes por si só. Golpes de status, dano fixo ou poder variável ficam sem nota de dano. Payback, Punishment e outros golpes de poder condicional entram com um poder médio estimado.</p>')
        + reference('golpes.md', 'Descrição e métricas dos golpes'),
    },
    farm: {
      lead: 'Veja a hunt mais rápida para capturar um shiny que evolui para S ou A na lista Geral, Hunt ou Competitivo. O selo mostra o tier Geral.',
      summary: 'Como estimamos o tempo de captura',
      body: topic('O tempo depende dos encontros e das bolas',
        formulas(['Shinies da forma por hora', `${number.format(shinyPerHour)} × fração dos encontros × bônus da região`],
          ['AFK Balls em média', 'média da calculadora do jogo com VIP (margem de 10% nos shinies, partindo de zero)'],
          ['Horas por captura', 'AFK Balls em média ÷ shinies da forma por hora']),
        `<p>O preço vem da própria forma selvagem. ${outlandMult === 0
          ? 'Em Outland, os shinies são de encontros aleatórios ou do Totem das Almas. Essas caças ficam fora da estimativa por espécie.'
          : 'Outland usa bônus de ' + number.format(outlandMult) + '×.'} Cada AFK Ball acrescenta ${number.format(afkValue)} à Sorte acumulada do VIP. A conta parte de zero e usa uma bola por encontro shiny.</p>`)
        + topic('Como ordenamos as hunts', `<ul>
          <li>Se o mesmo método encontra várias formas válidas, somamos as capturas por hora de cada uma. Dividimos 1 por essa soma para estimar as horas até uma captura.</li>
          <li>No empate, a forma menos evoluída vem primeiro.</li>
          <li>A estimativa exclui boosts de shiny e hunts de Nightmare.</li>
        </ul>`)
        + topic('Quanto o shiny vale',
          formulas(['₽ por hora', 'preço de venda × 0,95 ÷ horas por captura, somando os shinies do mesmo método']),
          '<p>O preço é a mediana das vendas do <strong>Histórico do mercado</strong>, só de shinies sem Boost nem Star Sign e com IV perto de 139, o normal de um recém-capturado. Vendas em gemas viram ₽ pela última cotação lida. Os 5% são a taxa do mercado, e o custo das AFK Balls não é descontado.</p>',
          '<p>Com menos de 3 vendas o preço aparece, mas não entra no ₽ por hora.</p>'),
    },
    hunt: {
      lead: 'Simule o seu Pokémon para comparar XP/h, ₽/h, golpes por abate e vida perdida nas hunts.',
      summary: 'Como a simulação funciona',
      body: topic('Quando uma hunt é recomendada', `<ul>
          <li>Até <strong>2 golpes por abate</strong> e perda de vida dentro do limite que você escolheu. O padrão é 100% dos PS por minuto.</li>
          <li>A caça precisa caber na cura das poções (1 uso a cada 7 s): Hiperpoção (200 PS · ₽1.200) em geral; na Outland, na Frontier e em Sinnoh, Poção Sagrada (600 PS · ₽720, Nv. 200+) e Poção da Névoa (1.000 PS · ₽1.500, Nv. 300+).</li>
          <li>O selo <strong>jogo sugere</strong> usa os critérios da aba Caças do jogo, que também considera a diferença de nível dos selvagens.</li>
        </ul>`)
        + topic('Como calculamos XP, ₽ e vida perdida',
          formulas(['XP/h', 'abates por hora × XP médio por abate × multiplicador total de XP'],
            ['₽/h líquido', 'abates por hora × (loot médio × bônus de Drop + lucro estimado da captura) − custo de poções/h'],
            ['Vida perdida por minuto', 'dano recebido por minuto − recuperação quando nenhum selvagem luta com ele (mínimo de zero)']),
          '<p>Cada hunt é uma caça contínua simulada: os selvagens nascem a 5 quadrados ou mais, chegam sem parar até o limite da faixa (4 a 9 de pé), andam até o Pokémon e, do Nv. rec. 36 em diante, podem desviar dos golpes que marcam o chão. O AUTO anda até o selvagem mais próximo e escolhe o melhor golpe pronto que alcança. Os selvagens usam os próprios golpes: queimadura, veneno, sono e paralisia entram na conta, assim como a Poção (abaixo de 70% da vida), a recuperação e os desmaios. Ainda é uma estimativa: em 4 caças medidas, os abates por hora bateram em 3 e saíram 13% altos na outra. O gasto de poções ficou perto em 3 e saiu 2,7 vezes maior que o real na outra. Em Outland, os selvagens incluem +20% de Star Sign e os ajustes de vida/dano de cada hunt.</p>',
          '<p>O bônus informado entra no multiplicador de XP e o Bônus de Drop multiplica o loot. O bônus de veterano acrescenta 10% a cada 10 níveis que o treinador tem acima do Pokémon, até 200%. Também é possível simular formas Mega.</p>')
        + topic('Achar o melhor moveset',
          '<p>Testa a troca de um golpe por vez para aumentar o XP/h (ou ₽/h líquido, quando ordenado por ₽/h) das hunts recomendadas. Um golpe novo de HM ou TM rara precisa render mais de 3% de ganho. Uma Mini TM precisa render mais de 1%.</p>')
        + topic('Caçar um Pokémon alvo',
          '<p>Em <strong>Caçar Pokémon alvo</strong> você escolhe um selvagem específico (ou busca pela evolução dele). A tela compara a melhor hunt onde ele aparece com a melhor hunt sugerida para o seu Pokémon — mostrando o ganho ou a perda em <strong>XP/h</strong>, <strong>₽/h líquido</strong>, golpes por abate e vida perdida — e libera o botão <strong>Achar melhor moveset</strong> focado exatamente nessa hunt.</p>')
        + topic('Ordenação XP + shiny',
          formulas(['Pontuação', 'fração do melhor XP/h + 0,4 × nota dos shinies'],
            ['Nota dos shinies', 'metade pelo ritmo de captura dos shinies S e A, metade pelo ₽/h de vender os shinies da hunt']),
          '<p>No ritmo de captura, cada shiny S vale 1 e cada shiny A vale 0,6. Quando os shinies S e A da hunt não têm venda gravada, a nota usa só o ritmo.</p>')
        + topic('Valor dos shinies',
          '<p>O preço vem das vendas do <strong>Histórico do mercado</strong>. A média de ₽/h com a venda dos shinies entra na coluna ₽/h, na ordenação por ₽/h e no destaque de mais ₽. Supõe AFK Ball e VIP, já com os 5% de taxa e sem descontar o custo das AFK Balls. Não muda quais hunts são recomendadas: o Pokémon continua precisando aguentar a caça.</p>')
        + reference('caca-do-jogo.md', 'Simulação de bandos, fórmulas do jogo e limites do modelo'),
    },
    league: {
      lead: 'Acompanhe o progresso na Liga e estime a chance de vencer com o seu time atual.',
      summary: 'Como o Guia da Liga calcula as chances',
      body: topic('Chance de vencer',
        formulas(['Chance estimada', 'vitórias na simulação ÷ tentativas simuladas × 100%']),
        '<p>O guia simula o time em AUTO com os adversários da etapa. O cálculo varia as lutas e considera as equipes alternativas quando a etapa tem mais de uma.</p>',
        '<p>Na Liga completa, uma tentativa conta como vitória quando passa por todas as lutas da sequência.</p>')
        + topic('Como o próximo passo é escolhido',
          '<p>O guia compara lutar, treinar e preparar a equipe. Entre as ações que atingem a chance definida no seu perfil, prioriza as de menor tempo estimado e usa o custo como desempate.</p>'),
    },
    cotacao: {
      lead: 'Veja quanto vale cada moeda do pokeAFK (Gold, Gemas e Diamantes) em relação a USDT e Reais, com ou sem as taxas do jogo.',
      summary: 'Como as conversões e taxas funcionam no jogo',
      body: topic('As três moedas do jogo', `<ul>
          <li><strong>Diamantes:</strong> compram VIP, boosts, skins e itens da Loja de Diamantes. Custam <strong>R$ 0,60 no Pix</strong> e <strong>nunca</strong> viram gemas nem podem ser sacados.</li>
          <li><strong>Gemas:</strong> moeda do Mercado da Comunidade e do saque. <strong>100 gemas = 1 USDT</strong> no depósito (rede Solana). Viram diamantes em <em>GEMAS &gt; TRANSFERIR</em> na taxa fixa de <strong>12 gemas = 1 diamante</strong> (só de ida).</li>
          <li><strong>Gold (₽):</strong> farmado nas caças e negociado por gemas com outros treinadores no Mercado de Gemas.</li>
        </ul>`)
        + topic('Taxas oficiais aplicadas no modo "Com taxas"', `<ul>
          <li><strong>Comprar gemas com ₽ (Mercado):</strong> quem recebe gemas paga <strong>10% em gemas</strong> (recebe 90% das gemas).</li>
          <li><strong>Vender gemas por ₽ (Mercado):</strong> quem recebe ₽ paga <strong>5% em ₽</strong> (recebe 95% do valor).</li>
          <li><strong>Sacar gemas em USDT:</strong> taxa de <strong>10%</strong> no saque.</li>
          <li><strong>Gemas → Diamantes:</strong> 12 gemas = 1 diamante, sem taxa extra (irreversível).</li>
        </ul>`)
        + topic('Sincronização automática com o jogo',
          '<p>Com o userscript <strong>PokeAFK Tools</strong> instalado, basta abrir a aba <strong>Gemas</strong> no Mercado da Comunidade dentro do jogo para a cotação atual aparecer aqui automaticamente.</p>'),
    },
    status: {
      lead: 'Compare dois Pokémon lado a lado para medir o impacto real de IVs, Shiny, natureza, Lab Boost e Star Sign.',
      summary: 'Como o pokeAFK calcula os atributos',
      body: topic('Fórmula oficial dos atributos',
        formulas(['HP', '⌊(⌊(2 × Base + IV efetivo) × Nv ÷ 100⌋ + Nv + 10) × Mult⌋'],
          ['Demais atributos', '⌊⌊(⌊(2 × Base + IV efetivo) × Nv ÷ 100⌋ + 5) × Natureza⌋ × Mult⌋'],
          ['Multiplicador global', '(Shiny + Star Sign) × Bônus de IV']),
        '<p><strong>Shedinja</strong> tem HP fixo em 1. O jogo não usa EVs.</p>')
        + topic('Shiny, Natureza e Bônus de IV', `<ul>
          <li><strong>Shiny:</strong> multiplica os 6 atributos por <strong>1,5× (+50%)</strong>. Como HP e Defesas sobem juntos, a sobrevivência sobe ~2,25×.</li>
          <li><strong>Natureza:</strong> <strong>+10%</strong> em um atributo e <strong>−10%</strong> em outro (ou neutra).</li>
          <li><strong>Bônus de IV (Tier 1):</strong> só conta pelos <strong>IVs originais</strong>. Soma <strong>186/186 (6×31)</strong> dá <strong>+5%</strong>; de <strong>163 a 185</strong> dá até <strong>+2,5%</strong> lineares.</li>
          <li><strong>Lab Boost e Star Sign:</strong> Lab soma até +10 IV (Nv. 10) e +0,5 por nível até o Nv. 15 (+12,5 IV), sem alterar o Bônus de IV. Star Sign soma +20%, +50% ou +100% ao multiplicador base.</li>
        </ul>`)
        + topic('DPS efetivo e equivalência de nível',
          '<p>No pokeAFK, <strong>Velocidade</strong> reduz o intervalo entre golpes (GCD, entre 0,7 s e 2,0 s). O <strong>DPS efetivo</strong> combina o ataque principal com a cadência (<code>Ataque ÷ GCD</code>) para mostrar qual Pokémon causa mais dano por segundo.</p>',
          '<p>A <strong>equivalência de nível</strong> mostra até que nível o Pokémon mais fraco precisaria upar para alcançar o mesmo DPS do mais forte.</p>'),
    },
  };
  return pages;
}

