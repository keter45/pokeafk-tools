import { useEffect, useRef } from 'react';
import { Badge } from '@/components/ui/badge';
import { FarmsPage } from '@/features/farms/FarmsPage';
import { HuntPage } from '@/features/hunt/HuntPage';
import { LeaguePage } from '@/features/league/LeaguePage';
import { MovesPage } from '@/features/moves/MovesPage';
import { TierListPage } from '@/features/tierlist/TierListPage';
import { useRoute, type Route } from '@/lib/router';
import { cn } from '@/lib/utils';

// Beta page (React + shadcn/ui; pedido do usuário, 2026-12-08). Every tab of tierlist.html lives here
// (hash routes); tierlist.html stays up until the beta replaces it (phase 6).
const NAV: { label: string; href: string; page?: Route['page'] }[] = [
  { label: 'Tier list', href: '#tier/general', page: 'tier' },
  { label: 'Farms de shiny', href: '#farms', page: 'farms' },
  { label: 'Sugestão de hunt', href: '#hunt', page: 'hunt' },
  { label: 'Guia da Liga', href: '#liga', page: 'liga' },
  { label: 'Golpes', href: '#moves', page: 'moves' },
];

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
          <a href="#tier/general" className="mr-auto flex items-center gap-2 text-lg font-extrabold">
            pokeAFK Tools <Badge variant="outline" className="text-[10px] uppercase">beta</Badge>
          </a>
          <nav aria-label="Seções" className="-mx-1 flex max-w-full overflow-x-auto [scrollbar-width:none]">
            <ul className="flex gap-1 px-1">
              {NAV.map(item => {
                const current = item.page === route.page;
                return (
                  <li key={item.label}>
                    <a href={item.href} aria-current={current ? 'page' : undefined}
                      className={cn('inline-flex h-9 items-center rounded-md px-3 text-sm font-semibold whitespace-nowrap transition-colors',
                        current ? 'bg-primary text-primary-foreground' : 'text-muted-foreground hover:bg-accent hover:text-foreground')}>{item.label}</a>
                  </li>
                );
              })}
            </ul>
          </nav>
        </div>
      </header>
      <p className="border-b bg-muted/40 px-4 py-1.5 text-center text-xs text-muted-foreground">
        Visual novo em teste. A <a href="tierlist.html" className="font-medium text-primary hover:underline">página atual</a> continua no ar, com os mesmos dados e perfis.
      </p>
      <main>
        {route.page === 'tier' && <TierListPage mode={route.mode} />}
        {route.page === 'farms' && <FarmsPage />}
        {route.page === 'hunt' && <HuntPage query={route.query} />}
        {route.page === 'moves' && <MovesPage />}
        {route.page === 'liga' && <LeaguePage query={route.query} />}
      </main>
    </>
  );
}
