import { useEffect, useRef } from 'react';
import { RefreshCw } from 'lucide-react';
import { buttonVariants } from '@/components/ui/button';
import { CotacaoPage } from '@/features/cotacao/CotacaoPage';
import { FarmsPage } from '@/features/farms/FarmsPage';
import { HuntPage } from '@/features/hunt/HuntPage';
import { LeaguePage } from '@/features/league/LeaguePage';
import { MovesPage } from '@/features/moves/MovesPage';
import { SINNOH } from '@/features/sinnoh/data';
import { SinnohPage } from '@/features/sinnoh/SinnohPage';
import { StatusPage } from '@/features/status/StatusPage';
import { LIST } from '@/features/tierlist/data';
import { TierListPage } from '@/features/tierlist/TierListPage';
import { useRoute, type Route } from '@/lib/router';
import { cn } from '@/lib/utils';

// tierlist.html (React + shadcn/ui; pedido do usuário, 2026-12-08: the old page, rebuilt in five phases,
// replaced it in the sixth). One tab per hash route.
const NAV: { label: string; href: string; page?: Route['page']; badge?: string }[] = [
  { label: 'Tier list', href: '#tier/general', page: 'tier' },
  ...(SINNOH.active ? [{ label: 'Sinnoh', href: '#sinnoh/general', page: 'sinnoh' as const, badge: 'Prévia' }] : []),
  { label: 'Farms de shiny', href: '#farms', page: 'farms' },
  { label: 'Sugestão de hunt', href: '#hunt', page: 'hunt' },
  { label: 'Guia da Liga', href: '#liga', page: 'liga' },
  { label: 'Status', href: '#status', page: 'status' },
  { label: 'Cotação', href: '#cotacao', page: 'cotacao' },
  { label: 'Golpes', href: '#moves', page: 'moves' },
];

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
        <p>Dados da Poképédia e referências da Smogon (Gen 3). Imagens dos Pokémon: PokeAPI/sprites. Código no <a className={link} href={repo}>GitHub</a>.</p>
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
          <nav aria-label="Seções" className="-mx-1 flex max-w-full overflow-x-auto [scrollbar-width:none]">
            <ul className="flex gap-1 px-1">
              {NAV.map(item => {
                const current = item.page === route.page;
                return (
                  <li key={item.label}>
                    <a href={item.href} aria-current={current ? 'page' : undefined}
                      className={cn('inline-flex h-9 items-center gap-1.5 rounded-md px-3 text-sm font-semibold whitespace-nowrap transition-colors',
                        current ? 'bg-primary text-primary-foreground' : 'text-muted-foreground hover:bg-accent hover:text-foreground')}>
                      {item.label}
                      {item.badge && (
                        <span className={cn('rounded px-1.5 py-0 text-[10px] leading-4 font-bold uppercase',
                          current ? 'bg-primary-foreground/20 text-primary-foreground' : 'border border-amber-500/50 bg-amber-500/15 text-amber-800 dark:text-amber-300')}>
                          {item.badge}
                        </span>
                      )}
                    </a>
                  </li>
                );
              })}
            </ul>
          </nav>
        </div>
      </header>
      <main>
        {route.page === 'tier' && <TierListPage mode={route.mode} />}
        {route.page === 'sinnoh' && <SinnohPage mode={route.mode} />}
        {route.page === 'farms' && <FarmsPage />}
        {route.page === 'hunt' && <HuntPage query={route.query} />}
        {route.page === 'moves' && <MovesPage />}
        {route.page === 'liga' && <LeaguePage query={route.query} />}
        {route.page === 'status' && <StatusPage query={route.query} />}
        {route.page === 'cotacao' && <CotacaoPage />}
      </main>
      <Footer />
    </>
  );
}
