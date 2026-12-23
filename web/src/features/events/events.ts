import { CalendarCheck, Egg, Gift, type LucideIcon } from 'lucide-react';

// Eventos do jogo (pedido do usuário, 2026-12-23). Para um evento novo: acrescente um objeto a EVENTS e
// ponha as imagens em eventos/<id>/ na raiz do repositório. A tag (Em breve, Ativo, Encerrado) sai das datas.

export interface EventSpot {
  /** Número do pino no mapa. */
  n: number; place: string; how: string; image: string;
}
export interface EventRegion { id: string; name: string; map: string; mapSize: [number, number]; spots: EventSpot[] }
export interface EventFact { icon: LucideIcon; title: string; text: string }
export interface GameEvent {
  id: string; title: string; tagline: string; cover: string;
  /** Início e fim com fuso, ex.: 2026-12-17T00:00:00-03:00. O fim é o instante em que o evento acaba. */
  start: string; end: string;
  facts?: EventFact[];
  /** O que os pinos marcam ("presentes"). */
  spotsLabel?: string;
  regions?: EventRegion[];
}
export type EventStatus = 'active' | 'soon' | 'ended';

export function eventStatus(event: GameEvent, now: number): EventStatus {
  if (now < Date.parse(event.start)) return 'soon';
  return now < Date.parse(event.end) ? 'active' : 'ended';
}

const RANK: Record<EventStatus, number> = { active: 0, soon: 1, ended: 2 };
/** Ativos primeiro (o que acaba antes no topo), depois os que vão começar e, por fim, os encerrados mais recentes. */
export function sortEvents(events: GameEvent[], now: number) {
  return [...events].sort((a, b) => {
    const [sa, sb] = [eventStatus(a, now), eventStatus(b, now)];
    if (sa !== sb) return RANK[sa] - RANK[sb];
    if (sa === 'soon') return Date.parse(a.start) - Date.parse(b.start);
    return (Date.parse(a.end) - Date.parse(b.end)) * (sa === 'ended' ? -1 : 1);
  });
}

const NATAL = 'eventos/natal-2026/';
const region = (id: string, name: string, mapSize: [number, number], spots: [string, string][]): EventRegion => ({
  id, name, mapSize, map: `${NATAL}${id}.webp`,
  spots: spots.map(([place, how], index) => ({ n: index + 1, place, how, image: `${NATAL}${id[0]}${index + 1}.webp` })),
});

export const EVENTS: GameEvent[] = [
  {
    // Datas, locais e regras do catálogo do jogo (selectStyle-*.js: A7, E7 e a lista Ne("k1", …)).
    id: 'natal-2026',
    title: 'Operação Snorlax de Natal',
    tagline: 'Um Snorlax de gorro e 24 presentes escondidos em Kanto, Johto e Hoenn',
    cover: `${NATAL}cover.webp`,
    start: '2026-12-17T00:00:00-03:00',
    end: '2026-12-27T00:00:00-03:00',
    facts: [
      { icon: CalendarCheck, title: '1 por dia em cada região', text: 'Os dias perdidos acumulam' },
      { icon: Gift, title: '10 AFK Balls por presente', text: 'E um bônus ao achar os 8 da região' },
      { icon: Egg, title: 'Ovo do Snorlax de Natal', text: 'Com os 24 presentes e 5 dias completos' },
    ],
    spotsLabel: 'presentes',
    regions: [
      region('kanto', 'Kanto', [1700, 1294], [
        ['Escola de Viridian', 'Em Viridian, perto do Centro Pokémon.'],
        ['Viridian Forest', 'De Pewter, desça a Route 2 e entre pelo norte da floresta.'],
        ['Museu de Pewter, 2º andar', 'Em Pewter, entre no museu e suba a escada.'],
        ['Mt. Moon, 1º andar', 'De Pewter: Route 3 → Route 4 → Mt. Moon.'],
        ['Convés do S.S. Anne', 'De Vermilion: porto → navio → 3º andar → convés.'],
        ['Terraço da loja de Celadon', 'Em Celadon, suba a loja de departamentos até o terraço.'],
        ['Casa do Bill, Route 25', 'De Cerulean: Route 24 → Route 25 até o fim.'],
        ['Mirante da Route 16', 'De Celadon, entre pela porta de baixo da guarita e suba a escada.'],
      ]),
      region('johto', 'Johto', [1468, 1500], [
        ['Sprout Tower, 3º andar', 'Em Violet: suba ao 2º, desça ao 1º pela outra escada e suba até o 3º.'],
        ['Centro de Pesquisa das Ruins of Alph', 'De Violet: Route 32 → guarita das ruínas → laboratório.'],
        ['National Park', 'De Ecruteak: Route 37 → Route 36 → guarita do parque.'],
        ['Ilex Forest', 'De Azalea, saia pela guarita a oeste da cidade.'],
        ['Teatro de Dança de Ecruteak', 'Na própria cidade de Ecruteak.'],
        ['Celeiro da Route 39', 'De Olivine, suba a Route 39 até a fazenda.'],
        ['Lake of Rage', 'De Mahogany, suba a Route 43 até o lago.'],
        ['Farol de Olivine, 2º andar', 'Em Olivine, entre no farol e suba um andar.'],
      ]),
      region('hoenn', 'Hoenn', [1150, 1500], [
        ['Petalburg Woods', 'De Rustboro, desça a Route 104 e entre pelo norte do bosque.'],
        ['Floricultura da Route 104', 'De Rustboro, desça a Route 104.'],
        ['Devon Corporation, 3º andar', 'Em Rustboro, suba o prédio da Devon até o 3º andar.'],
        ['Loja de bicicletas de Mauville', 'Na própria cidade de Mauville.'],
        ['Museu Oceânico de Slateport, 2º andar', 'Em Slateport, entre no museu e suba a escada.'],
        ['Oficina de vidro da Route 113', 'De Fallarbor, siga a Route 113 para o leste.'],
        ['Meteor Falls', 'De Fallarbor, desça a Route 114 até a caverna.'],
        ['Estaleiro de Slateport, 2º andar', 'Em Slateport, entre no estaleiro e suba a escada.'],
      ]),
    ],
  },
];
