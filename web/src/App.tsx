import { useEffect, useRef, useState } from 'react';
import { ChevronDown, RefreshCw } from 'lucide-react';
import { buttonVariants } from '@/components/ui/button';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { CotacaoPage } from '@/features/cotacao/CotacaoPage';
import { EventsPage } from '@/features/events/EventsPage';
import { FarmsPage } from '@/features/farms/FarmsPage';
import { HuntPage } from '@/features/hunt/HuntPage';
import { LeaguePage } from '@/features/league/LeaguePage';
import { MovesPage } from '@/features/moves/MovesPage';
import { PricesPage } from '@/features/prices/PricesPage';
import { StatusPage } from '@/features/status/StatusPage';
import { LIST } from '@/features/tierlist/data';
import { TierListPage } from '@/features/tierlist/TierListPage';
import { useRoute, type Route } from '@/lib/router';
import { cn } from '@/lib/utils';

// tierlist.html (React + shadcn/ui; pedido do usuário, 2026-12-08: the old page, rebuilt in five phases,
// replaced it in the sixth). One tab per hash route.
// The four main ones stay in the bar; the others go under "Mais" (pedido do usuário, 2026-12-23: the menu was too long).
type NavItem = { label: string; short?: string; href: string; page: Route['page'] };
const NAV: NavItem[] = [
  { label: 'Tier list', href: '#tier/general', page: 'tier' },
  { label: 'Sugestão de hunt', short: 'Hunt', href: '#hunt', page: 'hunt' },
  { label: 'Cotação', href: '#cotacao', page: 'cotacao' },
  { label: 'Eventos', href: '#eventos', page: 'eventos' },
];
const MORE: NavItem[] = [
  { label: 'Histórico do mercado', short: 'Preços', href: '#precos', page: 'precos' },
  { label: 'Farms de shiny', short: 'Farms', href: '#farms', page: 'farms' },
  { label: 'Guia da Liga', short: 'Liga', href: '#liga', page: 'liga' },
  { label: 'Calculadora de status', short: 'Status', href: '#status', page: 'status' },
  { label: 'Golpes', href: '#moves', page: 'moves' },
];
const navClass = (current: boolean) => cn('inline-flex h-9 items-center rounded-md px-2.5 text-sm font-semibold whitespace-nowrap transition-colors sm:px-3',
  current ? 'bg-primary text-primary-foreground' : 'text-muted-foreground hover:bg-accent hover:text-foreground');

/** Short name on phones, where the whole bar has to fit in one line. */
const NavLabel = ({ item }: { item: NavItem }) => item.short
  ? <><span className="sm:hidden">{item.short}</span><span className="hidden sm:inline">{item.label}</span></>
  : item.label;

/** The other sections. On one of them, the button takes its name and the highlight, so the bar always shows where the player is. */
function MoreMenu({ page }: { page: Route['page'] }) {
  const [open, setOpen] = useState(false);
  const active = MORE.find(item => item.page === page);
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger className={cn(navClass(!!active), 'group cursor-pointer gap-1')} aria-label={active ? `Mais seções, em ${active.label}` : 'Mais seções'}>
        {active ? <NavLabel item={active} /> : 'Mais'}
        <ChevronDown className="size-4 transition-transform group-data-[state=open]:rotate-180 motion-reduce:transition-none" aria-hidden />
      </PopoverTrigger>
      <PopoverContent align="end" className="w-56 p-1.5">
        <ul className="grid gap-0.5">
          {MORE.map(item => (
            <li key={item.page}>
              <a href={item.href} onClick={() => setOpen(false)} aria-current={item === active ? 'page' : undefined} className={cn(navClass(item === active), 'flex h-10 w-full', item !== active && 'text-foreground')}>{item.label}</a>
            </li>
          ))}
        </ul>
      </PopoverContent>
    </Popover>
  );
}

/** Where the data comes from, the last balance update and the button that recalculates (GitHub Actions). */
function Footer() {
  const { repo, assets, generated, lastUpdate } = LIST;
  const link = 'font-medium text-primary underline-offset-4 hover:underline';
  return (
    <footer className="mt-6 border-t bg-card/60">
      <div className="mx-auto grid max-w-[1400px] gap-2 px-4 py-4 text-xs text-muted-foreground">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p>
            Dados do jogo <code className="rounded bg-muted px-1">{assets}</code>, recalculado em {generated}.
            {lastUpdate && <> Último balanceamento: <a className={link} href={repo + '/blob/main/' + lastUpdate.report}>{lastUpdate.date}</a> ({lastUpdate.tierChanges} mudanças de tier ou moveset).</>}
            {' '}<a className={link} href={repo + '/blob/main/referencia/regras.md'}>Como a lista é feita</a>.
          </p>
          <a className={buttonVariants({ variant: 'outline', size: 'sm' })} href={repo + '/actions/workflows/atualizar-tierlist.yml'} target="_blank" rel="noopener"
            title="Abre o GitHub Actions (botão Run workflow). Só quem mantém o repositório pode rodar; a lista já se atualiza sozinha todo dia.">
            <RefreshCw aria-hidden />Atualizar com a Poképédia
          </a>
        </div>
        <p>Dados da Poképédia e referências da Smogon (Gen 3 e, em Sinnoh, Gen 4). Imagens dos Pokémon: PokeAPI/sprites. Código no <a className={link} href={repo}>GitHub</a>.</p>
      </div>
    </footer>
  );
}

export function App() {
  const route = useRoute();
  const header = useRef<HTMLElement>(null);
  // Height of the sticky header, so the tier headings stick just below it.
  useEffect(() => {
    const element = header.current;
    if (!element) return;
    const observer = new ResizeObserver(() => document.documentElement.style.setProperty('--head-h', element.offsetHeight + 'px'));
    observer.observe(element);
    return () => observer.disconnect();
  }, []);
  return (
    <>
      <header ref={header} className="z-30 border-b bg-card/95 backdrop-blur md:sticky md:top-0">
        <div className="mx-auto flex max-w-[1400px] flex-wrap items-center gap-x-4 gap-y-2 px-4 py-2.5">
          <a href="#tier/general" className="mr-auto text-lg font-extrabold">pokeAFK Tools</a>
          <nav aria-label="Seções" className="-mx-2.5 sm:mx-0">
            <ul className="flex sm:gap-1">
              {NAV.map(item => (
                <li key={item.page}>
                  <a href={item.href} aria-current={item.page === route.page ? 'page' : undefined} className={navClass(item.page === route.page)}>
                    <NavLabel item={item} />
                  </a>
                </li>
              ))}
              <li><MoreMenu page={route.page} /></li>
            </ul>
          </nav>
        </div>
      </header>
      <main>
        {route.page === 'tier' && <TierListPage mode={route.mode} />}
        {route.page === 'farms' && <FarmsPage />}
        {route.page === 'hunt' && <HuntPage query={route.query} />}
        {route.page === 'moves' && <MovesPage />}
        {route.page === 'liga' && <LeaguePage query={route.query} />}
        {route.page === 'status' && <StatusPage query={route.query} />}
        {route.page === 'cotacao' && <CotacaoPage />}
        {route.page === 'precos' && <PricesPage query={route.query} />}
        {route.page === 'eventos' && <EventsPage />}
      </main>
      <Footer />
    </>
  );
}
