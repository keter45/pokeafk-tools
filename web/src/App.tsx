import { Badge } from '@/components/ui/badge';
import { FarmsPage } from '@/features/farms/FarmsPage';
import { cn } from '@/lib/utils';

// Beta page (React + shadcn/ui; pedido do usuário, 2026-12-08). Only the tabs already ported live here;
// the others open the current page (tierlist.html) until they move over.
const NAV = [
  { label: 'Tier list', href: 'tierlist.html' },
  { label: 'Farms de shiny', current: true },
  { label: 'Sugestão de hunt', href: 'tierlist.html#hunt' },
  { label: 'Guia da Liga', href: 'tierlist.html#liga' },
  { label: 'Golpes', href: 'tierlist.html' },
];

export function App() {
  return (
    <>
      <header className="z-30 border-b bg-card/95 backdrop-blur md:sticky md:top-0">
        <div className="mx-auto flex max-w-[1400px] flex-wrap items-center gap-x-4 gap-y-2 px-4 py-2.5">
          <a href="tierlist.html" className="mr-auto flex items-center gap-2 text-lg font-extrabold">
            pokeAFK Tools <Badge variant="outline" className="text-[10px] uppercase">beta</Badge>
          </a>
          <nav aria-label="Seções" className="-mx-1 flex max-w-full overflow-x-auto [scrollbar-width:none]">
            <ul className="flex gap-1 px-1">
              {NAV.map(item => (
                <li key={item.label}>
                  <a
                    href={item.href} aria-current={item.current ? 'page' : undefined}
                    className={cn('inline-flex h-9 items-center rounded-md px-3 text-sm font-semibold whitespace-nowrap transition-colors',
                      item.current ? 'bg-primary text-primary-foreground' : 'text-muted-foreground hover:bg-accent hover:text-foreground')}
                  >{item.label}</a>
                </li>
              ))}
            </ul>
          </nav>
        </div>
        <p className="border-t bg-muted/40 px-4 py-1.5 text-center text-xs text-muted-foreground">
          Visual novo em teste: só as Farms de shiny estão aqui. As outras seções abrem a página atual.
        </p>
      </header>
      <main><FarmsPage /></main>
    </>
  );
}
