// Texto e marcação da ajuda embutida em tierlist.html.
const topic = (title, ...content) => `<section class="help-topic"><h2>${title}</h2>${content.join('')}</section>`;
const formulas = (...rows) => `<dl class="help-formulas">${rows.map(([label, expression]) => `
  <div><dt>${label}</dt><dd>= ${expression}</dd></div>`).join('')}
</dl>`;

export function tierlistHelp(repo, { shinyPerHour, outlandMult, afkValue }) {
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
      lead: 'A lista Hunt compara quanto XP cada Pokémon consegue ganhar por hora em quatro níveis do jogo.',
      summary: 'Como a nota de Hunt é calculada',
      body: topic('Peso de cada fase',
        formulas(['Resultado em cada nível', 'XP/h da melhor hunt simulada para a espécie ÷ máximo de XP/h naquele nível']),
        '<p>Os resultados nos níveis 100 e 150 valem 15% cada. Nos níveis 300 e 520, valem 35% cada. A espécie normal com a maior soma ponderada recebe 100.</p>')
        + topic('O que muda o XP por hora', `<ul>
          <li>Simulamos 60 s em AUTO contra cinco selvagens. A área do golpe e a vantagem de tipo influenciam quantos caem de uma vez.</li>
          <li>O ritmo em que os selvagens aparecem limita os abates a até 3.000 por hora.</li>
          <li>Um único moveset é avaliado nos quatro níveis. Abra <strong>Caçar contra</strong> no cartão para ver a melhor hunt de cada nível.</li>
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
      lead: 'A lista Competitivo combina duelos 1 contra 1 no pokeAFK com uma referência da Gen 3.',
      summary: 'Como a nota de Competitivo é calculada',
      body: topic('Peso de cada referência',
        formulas(['Nota de Competitivo', '80% × nota do duelo + 20% × referência da Gen 3']),
        '<p>A referência da Gen 3 leva em conta a tier da Smogon e os golpes daquele set que a espécie consegue aprender. Sem referência disponível, vale a nota do duelo.</p>')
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
          '<p>Nota 100 indica o melhor golpe em cada coluna. A comparação usa os golpes por si só. Golpes de status, dano fixo ou poder variável ficam sem nota de dano.</p>')
        + reference('golpes.md', 'Descrição e métricas dos golpes'),
    },
    farm: {
      lead: 'Veja a hunt mais rápida de cada região para capturar um shiny que chega a tier S ou A.',
      summary: 'Como estimamos o tempo de captura',
      body: topic('O tempo depende dos encontros e das bolas',
        formulas(['Shinies da forma por hora', `${number.format(shinyPerHour)} × fração dos encontros × bônus da região`],
          ['AFK Balls em média', 'preço de captura da forma ÷ (1 + margem VIP) ÷ valor da AFK Ball'],
          ['Horas por captura', 'AFK Balls em média ÷ shinies da forma por hora']),
        `<p>O preço vem da própria forma selvagem. Outland usa bônus de ${number.format(outlandMult)}×. Cada AFK Ball acrescenta ${number.format(afkValue)} à Sorte acumulada do VIP. A conta parte de zero e usa uma bola por encontro shiny.</p>`)
        + topic('Como ordenamos as hunts', `<ul>
          <li>Se o mesmo método encontra várias formas válidas, somamos as capturas por hora de cada uma. Dividimos 1 por essa soma para estimar as horas até uma captura.</li>
          <li>No empate, a forma menos evoluída vem primeiro.</li>
          <li>A estimativa exclui boosts de shiny e hunts de Nightmare.</li>
        </ul>`),
    },
    hunt: {
      lead: 'Simule o seu Pokémon para comparar XP/h, golpes por abate e vida perdida nas hunts.',
      summary: 'Como a simulação funciona',
      body: topic('Quando uma hunt é recomendada', `<ul>
          <li>Até <strong>2 golpes por abate</strong> e perda de vida dentro do limite que você escolheu. O padrão é 100% dos PS por minuto.</li>
          <li>A caça precisa caber na cura das Hiperpoções. O modelo considera 200 PS por poção e um intervalo de 7 s entre usos.</li>
          <li>O selo <strong>jogo sugere</strong> usa os critérios da aba Caças do jogo, que também considera a diferença de nível dos selvagens.</li>
        </ul>`)
        + topic('Como calculamos XP e vida perdida',
          formulas(['XP/h', 'abates por hora × XP médio por abate × multiplicador total de XP'],
            ['Vida perdida por minuto', 'dano recebido por minuto − recuperação entre bandos (mínimo de zero)']),
          '<p>Os abates dependem do ritmo de aparição e de quantos selvagens o Pokémon consegue derrubar. O AUTO escolhe o melhor golpe pronto contra o selvagem mais próximo.</p>',
          '<p>O bônus informado entra no multiplicador de XP. O bônus de veterano acrescenta 10% a cada 10 níveis que o treinador tem acima do Pokémon, até 200%.</p>')
        + topic('Achar o melhor moveset',
          '<p>Testa a troca de um golpe por vez para aumentar o XP/h das hunts recomendadas. Um golpe novo de HM ou TM rara precisa render mais de 3% de ganho. Uma Mini TM precisa render mais de 1%.</p>')
        + topic('Ordenação XP + shiny S/A',
          formulas(['Pontuação', 'fração do melhor XP/h + 0,4 × fração do melhor ritmo de captura']),
          '<p>Para calcular o ritmo de captura, cada shiny S vale 1 e cada shiny A vale 0,6.</p>')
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
  };
  return Object.entries(pages).map(([mode, { lead, summary, body }]) => `<template data-help="${mode}">
  <p class="help-lead">${lead}</p>
  <details id="help-more"><summary>${summary}</summary><div class="help-body">${body}</div></details>
</template>`).join('\n');
}
