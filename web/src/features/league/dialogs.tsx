import { useEffect, useMemo, useRef, useState, type FormEvent, type ReactNode } from 'react';
import { Combobox, type ComboOption } from '@/components/combobox';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { iconUrl } from '@/lib/sprites';
import { cn } from '@/lib/utils';
import { HUNT, huntSpecies } from '../hunt/data';
import { recognizeHuntImage } from '../hunt/ocr.js';
import { HUNT_IVS, NATURE_NAMES } from '../hunt/state';
import { BALLS, LEAGUE, monName, money, safeNumber, titleCase, type Stage } from './data';
import { MonCard } from './parts';
import {
  applyImport, closeDialog, currentRegion, defaultProfile, done, hasWater, highest, importTarget, leagueMovesOf, manualFields, openDialog,
  profileNow, readImport, same, store, ui, type Dialog as DialogState, type Imported, type Mon, type Zone,
} from './store';

// Dialogs of the Guia da Liga (shadcn/ui Dialog). Forms follow Baymard: label above each field, a short hint
// under it only where the value is not obvious, one primary button, errors in words next to the buttons.

const EXPORT_HELP = 'No jogo, com o PokeAFK Tools instalado, abra o PC e toque em Abrir Guia da Liga (também fica no menu do Tampermonkey). '
  + 'As fichas, os Ginásios e as Mecânicas que você abrir também são lidos, sem mudar nada na tela. A partir da versão 2.10, o que o script leu '
  + 'chega sozinho a esta página neste navegador. Em outro aparelho, use Copiar para Liga e cole os dados aqui.';
export { EXPORT_HELP };

function Frame({ title, description, children, onSubmit, submitLabel = 'Salvar', extras, error, wide }: {
  title: string; description?: ReactNode; children: ReactNode; onSubmit?: (fields: FormData) => string | void; submitLabel?: string;
  extras?: ReactNode; error?: string; wide?: boolean;
}) {
  const [message, setMessage] = useState('');
  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setMessage(onSubmit?.(new FormData(event.currentTarget)) || '');
  };
  return (
    <DialogContent className={cn('grid max-h-[calc(100dvh-2rem)] grid-rows-[auto_minmax(0,1fr)] gap-0 p-0', wide ? 'sm:max-w-2xl' : 'sm:max-w-lg')}>
      <DialogHeader className="border-b px-5 py-4 text-left">
        <DialogTitle>{title}</DialogTitle>
        {description && <DialogDescription>{description}</DialogDescription>}
      </DialogHeader>
      <form onSubmit={submit} className="grid min-h-0 grid-rows-[minmax(0,1fr)_auto]">
        <div className="grid content-start gap-4 overflow-y-auto px-5 py-4">{children}</div>
        <DialogFooter className="flex-wrap items-center gap-2 border-t px-5 py-3 sm:justify-between">
          <div className="flex flex-wrap gap-2">{extras}</div>
          {(message || error) && <p role="alert" className="w-full text-sm font-medium text-destructive sm:order-first">{message || error}</p>}
          {onSubmit && (
            <div className="flex gap-2 sm:ml-auto">
              <Button type="button" variant="outline" onClick={closeDialog}>Cancelar</Button>
              <Button type="submit">{submitLabel}</Button>
            </div>
          )}
        </DialogFooter>
      </form>
    </DialogContent>
  );
}

const Hint = ({ children }: { children: ReactNode }) => <small className="text-xs text-muted-foreground">{children}</small>;
function NumField({ name, label, value, min, max, hint }: { name: string; label: string; value?: number | null; min: number; max: number; hint?: string }) {
  return (
    <label className="grid content-start gap-1">
      <span className="text-xs font-medium text-muted-foreground">{label}</span>
      <Input name={name} type="number" inputMode="numeric" min={min} max={max} step={1} defaultValue={value ?? ''} className="h-9 tabular-nums" />
      {hint && <Hint>{hint}</Hint>}
    </label>
  );
}
function CheckField({ name, label, checked, onChange }: { name: string; label: ReactNode; checked?: boolean; onChange?: (checked: boolean) => void }) {
  return (
    <label className="flex items-center gap-2 text-sm font-medium">
      <Checkbox name={name} {...(onChange ? { checked: !!checked, onCheckedChange: value => onChange(value === true) } : { defaultChecked: !!checked })} />
      {label}
    </label>
  );
}
function SelectField({ name, label, value, items, onChange }: { name?: string; label: string; value: string; items: [string, string][]; onChange?: (value: string) => void }) {
  return (
    <div className="grid content-start gap-1">
      <span className="text-xs font-medium text-muted-foreground">{label}</span>
      <Select name={name} {...(onChange ? { value, onValueChange: onChange } : { defaultValue: value })}>
        <SelectTrigger className="h-9 w-full" aria-label={label}><SelectValue /></SelectTrigger>
        <SelectContent className="max-h-72">{items.map(([key, text]) => <SelectItem key={key} value={key}>{text}</SelectItem>)}</SelectContent>
      </Select>
    </div>
  );
}
function Group({ title, children, className }: { title: string; children: ReactNode; className?: string }) {
  return (
    <fieldset className="grid gap-3 rounded-lg border p-3">
      <legend className="px-1 text-sm font-semibold">{title}</legend>
      <div className={cn('grid gap-3 sm:grid-cols-2', className)}>{children}</div>
    </fieldset>
  );
}
const Grid = ({ children }: { children: ReactNode }) => <div className="grid gap-3 sm:grid-cols-2">{children}</div>;

/** A destructive button asks for a second click instead of acting at once (NN/g: confirm only what cannot be undone). */
function ArmedButton({ label, confirm, onConfirm }: { label: string; confirm: string; onConfirm: () => void }) {
  const [armed, setArmed] = useState(false);
  useEffect(() => { if (!armed) return; const timer = setTimeout(() => setArmed(false), 4000); return () => clearTimeout(timer); }, [armed]);
  return <Button type="button" variant={armed ? 'destructive' : 'outline'} onClick={() => (armed ? onConfirm() : setArmed(true))}>{armed ? confirm : label}</Button>;
}

// ---- Profiles ----
function NewProfile() {
  return (
    <Frame title="Novo treinador" submitLabel="Criar perfil" onSubmit={fields => {
      const name = String(fields.get('name') ?? '').trim();
      if (!name) return 'Informe um nome.';
      const id = 'perfil-' + Date.now();
      store.profiles[id] = defaultProfile(name);
      store.current = id;
      done();
    }}>
      <label className="grid gap-1"><span className="text-xs font-medium text-muted-foreground">Nome</span><Input name="name" maxLength={48} required autoFocus /></label>
    </Frame>
  );
}

function Settings() {
  const profile = profileNow();
  const water = hasWater(profile);
  const surf = profile.manual?.surf ? profile.surf : profile.surf || water;
  return (
    <Frame title="Ajustes do guia" wide extras={(
      <ArmedButton label="Excluir perfil" confirm={'Confirmar exclusão de ' + profile.name} onConfirm={() => {
        delete store.profiles[store.current];
        store.current = Object.keys(store.profiles)[0] ?? 'local';
        if (!store.profiles[store.current]) store.profiles[store.current] = defaultProfile();
        done();
      }} />
    )} onSubmit={fields => {
      profile.name = String(fields.get('name') ?? '').trim() || profile.name;
      const numbers: [keyof typeof profile, number | null, number, number][] = [['trainer', 5, 1, 99999], ['trainerXp', null, 0, 1e15], ['goal', 80, 1, 100],
        ['bonus', 0, 0, 10000], ['budget', 0, 0, 1e12], ['candies', 0, 0, 999], ['starter', -1, -1, 386]];
      const record = profile as unknown as Record<string, unknown>;
      for (const [name, fallback, min, max] of numbers) {
        const value = safeNumber(fields.get(name), min, max) ?? fallback;
        if (record[name] !== value) { record[name] = value; profile.manual[name] = true; }
      }
      if (surf !== fields.has('surf')) { profile.surf = fields.has('surf'); profile.manual.surf = true; }
      for (const name of ['keepStarter', 'diver', 'vip'] as const) if (profile[name] !== fields.has(name)) { profile[name] = fields.has(name); profile.manual[name] = true; }
      profile.machines = { hm: fields.has('hm'), mini: fields.has('mini'), tm: fields.has('tm') };
      const rod = String(fields.get('rod') ?? 'none');
      profile.rod = rod === 'none' ? '' : rod;
      const balls = Object.fromEntries(BALLS.flatMap(([id]) => {
        const count = safeNumber(fields.get(id), 0, 1e7);
        return count === null ? [] : [[id, count]];
      }));
      if (JSON.stringify(balls) !== JSON.stringify(profile.balls)) { profile.balls = balls; profile.manual.balls = true; }
      done();
    }}>
      <Grid>
        <label className="grid content-start gap-1"><span className="text-xs font-medium text-muted-foreground">Nome do treinador</span>
          <Input name="name" maxLength={48} defaultValue={profile.name} /></label>
        <NumField name="trainer" label="Nível do treinador" value={profile.trainer} min={1} max={99999} />
        <NumField name="trainerXp" label="XP total do treinador" value={profile.trainerXp} min={0} max={1e15} hint="Opcional. Deixa o tempo de treino mais preciso." />
        <NumField name="goal" label="Meta de vitória (%)" value={profile.goal} min={1} max={100} hint="Chance mínima para o guia dizer que uma luta está pronta." />
        <NumField name="bonus" label="Bônus de XP (%)" value={profile.bonus} min={0} max={10000} hint="Soma dos bônus ativos, como o do voto." />
        <NumField name="budget" label="Orçamento (₽)" value={profile.budget} min={0} max={1e12} hint="Limite para comprar TMs, HMs e Pokémon." />
        <NumField name="candies" label="Doces Dourados na Bolsa" value={profile.candies} min={0} max={999} />
        <SelectField name="starter" label="Inicial" value={String(profile.starter > 0 ? profile.starter : -1)}
          items={[['-1', 'Não informado'], ...LEAGUE.starters.map(dex => [String(dex), monName(dex)] as [string, string])]} />
        <CheckField name="keepStarter" label="Manter o inicial no time-alvo" checked={profile.keepStarter} />
      </Grid>
      <Group title="Captura">
        <CheckField name="vip" label="Tenho VIP" checked={profile.vip} />
        <span className="hidden sm:block" />
        {BALLS.map(([id, label]) => <NumField key={id} name={id} label={label} value={profile.balls?.[id]} min={0} max={1e7} />)}
      </Group>
      <Group title="Acesso de caça">
        <CheckField name="surf" label="Posso usar Surf" checked={surf} />
        <CheckField name="diver" label="Roupa de Mergulhador" checked={profile.diver} />
        <SelectField name="rod" label="Vara de pesca" value={profile.rod || 'none'}
          items={[['none', 'Nenhuma'], ['old', 'Vara velha'], ['good', 'Vara boa'], ['super', 'Super vara']]} />
        <Hint>{water ? 'Seu time tem um Pokémon de Água, então o Surf vem marcado.' : 'Marque quando tiver um Pokémon de Água no time.'}</Hint>
      </Group>
      <Group title="Golpes a ensinar">
        <CheckField name="hm" label="HMs compatíveis" checked={profile.machines.hm} />
        <CheckField name="mini" label="Mini TMs" checked={profile.machines.mini} />
        <CheckField name="tm" label="TMs raras" checked={profile.machines.tm} />
      </Group>
    </Frame>
  );
}

function Progress() {
  const profile = profileNow();
  const region = currentRegion();
  const current = profile.progress[region.id] ?? {};
  const [rematch, setRematch] = useState(!!current.rematch);
  const [blue, setBlue] = useState(profile.blue || 'all');
  // The Blue picker lists only the teams that match the rematch box, so a choice is never dropped on save.
  const kind = rematch ? '_REMATCH_' : '_FIRST_';
  const blueTeams = LEAGUE.blue.filter(id => id.includes(kind));
  const blueValue = blueTeams.includes(blue) ? blue : 'all';
  return (
    <Frame title={'Progresso · ' + region.name} onSubmit={fields => {
      const updated = {
        badges: region.gyms.filter(gym => fields.has('badge-' + gym.badge)).map(gym => gym.badge),
        won: fields.has('won'), pass: fields.has('pass'), attempt: safeNumber(fields.get('attempt'), 0, 4) ?? 0,
        rematch, manual: { badges: true, won: true, pass: true, attempt: true },
      };
      if (updated.won) updated.badges = region.gyms.map(gym => gym.badge);
      profile.progress[region.id] = updated;
      if (region.id === 'kanto') profile.blue = blueValue === 'all' ? '' : blueValue;
      ui.stage = null;
      done();
    }}>
      <Group title="Insígnias">
        {region.gyms.map(gym => <CheckField key={gym.badge} name={'badge-' + gym.badge} checked={current.badges?.includes(gym.badge)}
          label={<span>{titleCase(gym.badgeName)} <span className="font-normal text-muted-foreground">· {titleCase(gym.name)}</span></span>} />)}
      </Group>
      <Grid>
        {region.id !== 'kanto' && <CheckField name="pass" label={'Tenho o Passe de ' + region.name} checked={current.pass} />}
        <CheckField name="won" label="Já venci o Campeão" checked={current.won} />
        <NumField name="attempt" label="Elite vencida nesta tentativa" value={current.attempt ?? 0} min={0} max={4} hint="Quantos da Elite dos Quatro você já venceu sem perder." />
      </Grid>
      {region.id === 'kanto' && (
        <Group title="Liga de Kanto">
          <CheckField name="rematch" label="Usar times da revanche" checked={rematch} onChange={setRematch} />
          <SelectField label="Time do Blue" value={blueValue} onChange={setBlue}
            items={[['all', 'Considerar as três variantes'], ...blueTeams.map(id => [id, 'Ás: ' + monName(LEAGUE.teams[id].at(-1)!.dex)] as [string, string])]} />
        </Group>
      )}
    </Frame>
  );
}

// ---- Pokémon ----
const speciesOptions: ComboOption[] = huntSpecies.map(species => ({ value: String(species.id), label: species.name, search: String(species.id),
  icon: <img src={iconUrl(species.id)} alt="" width={24} height={24} className="pixel -my-1 size-6" loading="lazy" /> }));
const NO_MOVE = '__none';
const moveOptions: ComboOption[] = [{ value: NO_MOVE, label: 'Sem golpe' }, ...Object.entries(LEAGUE.moves)
  .sort((a, b) => a[1].name.localeCompare(b[1].name, 'pt-BR')).map(([key, move]) => ({ value: key, label: move.name }))];
const readNumbers = (values: string[], min: number, max: number) => {
  const numbers = values.map(value => safeNumber(value, min, max));
  if (numbers.every(value => value === null)) return null;
  return numbers.every(value => value !== null) ? numbers as number[] : false;
};
const asText = (list: number[] | null | undefined) => Array.from({ length: 6 }, (_, i) => (list?.[i] == null ? '' : String(list[i])));

function EditMon({ zone, index }: { zone: Zone; index: number }) {
  const profile = profileNow();
  const array = profile[zone];
  const existing = array[index] as Mon | undefined;
  const mon = existing ?? { dex: 0, level: Math.min(profile.trainer, 100), kind: 'catch' as const };
  const [dex, setDex] = useState(mon.dex || 0);
  const [levelText, setLevelText] = useState(String(mon.level ?? ''));
  const [nature, setNature] = useState(mon.nature == null ? 'none' : String(mon.nature));
  const [shiny, setShiny] = useState(!!mon.shiny);
  const [ivs, setIvs] = useState(asText(mon.ivs));
  const [stats, setStats] = useState(asText(mon.stats));
  const [moves, setMoves] = useState<string[]>(Array.from({ length: 4 }, (_, i) => mon.moves?.[i] ?? ''));
  const [moveNote, setMoveNote] = useState('');
  const [ocr, setOcr] = useState('Envie um print da ficha ou do cartão do PC; o guia lê espécie, nível, natureza, IVs e golpes.');
  const [error, setError] = useState('');
  const [advanced, setAdvanced] = useState(!!(mon.ivs || mon.stats));
  const movesTouched = useRef(!!existing?.manual?.moves);
  const level = safeNumber(levelText, 1, 1000);

  // Changing the species or the level fills in the best moves it knows, until the player edits a move.
  useEffect(() => {
    if (movesTouched.current || !dex || !level || (existing && dex === existing.dex && level === existing.level)) return;
    const best = leagueMovesOf({ dex, level });
    setMoves(Array.from({ length: 4 }, (_, i) => best[i] ?? ''));
    setMoveNote('Golpes preenchidos com os melhores que ' + monName(dex) + ' aprende até o Nv. ' + level + '. Troque se os dele forem outros.');
  }, [dex, level, existing]);

  const readPrint = async (file: File) => {
    try {
      const found = await recognizeHuntImage(file, setOcr) as { species?: { id: number }; level?: number; nature?: number; shiny?: boolean; ivs?: number[]; stats?: number[]; moves?: string[] };
      if (found.species) setDex(found.species.id);
      if (found.level) setLevelText(String(found.level));
      if (found.nature !== undefined) setNature(String(found.nature));
      if (found.shiny !== undefined) setShiny(found.shiny);
      if (found.ivs) { setIvs(asText(found.ivs)); setAdvanced(true); }
      if (found.stats) { setStats(asText(found.stats)); setAdvanced(true); }
      if (found.moves?.length) { movesTouched.current = true; setMoves(Array.from({ length: 4 }, (_, i) => found.moves![i] ?? '')); setMoveNote(''); }
      setOcr(found.species || found.level || found.stats || found.ivs ? 'Confira os dados lidos e salve.' : 'A leitura falhou. Tente um recorte da ficha ou do cartão.');
    } catch (failure) { setOcr('Erro ao ler o print: ' + (failure as Error).message); }
  };

  const move = (action: 'remove' | 'lead' | 'party' | 'box') => {
    if (action === 'party' && (profile.party.length === 6 || profile.party.some(entry => entry.dex === mon.dex))) {
      setError('Libere uma vaga no time e confira se a espécie já está nele.');
      return;
    }
    if (action === 'lead') array.unshift(array.splice(index, 1)[0]);
    else if (action === 'box' || action === 'party') profile[action].push(array.splice(index, 1)[0]);
    else array.splice(index, 1);
    profile.manual.party = true;
    done();
  };

  return (
    <Frame title={existing ? monName(mon.dex) : 'Adicionar Pokémon'} wide error={error} extras={existing && (
      <>
        <ArmedButton label="Remover" confirm="Confirmar remoção" onConfirm={() => move('remove')} />
        {zone === 'party' && index > 0 && <Button type="button" variant="outline" onClick={() => move('lead')}>Tornar líder</Button>}
        {zone !== 'party' && <Button type="button" variant="outline" onClick={() => move('party')}>Levar ao time</Button>}
        {zone === 'party' && <Button type="button" variant="outline" onClick={() => move('box')}>Guardar no PC</Button>}
      </>
    )} onSubmit={fields => {
      if (!dex || !level) return 'Informe uma espécie e um nível válidos.';
      if (zone === 'party' && array.some((entry, i) => i !== index && entry.dex === dex)) return 'Essa espécie já está na equipe.';
      const ivList = readNumbers(ivs, 0, 31);
      const statList = readNumbers(stats, 1, 1e6);
      if (ivList === false || statList === false) return 'Preencha os seis valores de cada grupo ou deixe o grupo em branco.';
      const moveList = [...new Set(moves.filter(Boolean))];
      const changed = !!existing && (existing.dex !== dex || existing.level !== level);
      const xp = safeNumber(fields.get('xp'), 0, 1e15);
      const entry: Mon = { ...mon, dex, level, nature: nature === 'none' ? null : Number(nature), ivs: ivList,
        stats: changed && JSON.stringify(statList) === JSON.stringify(existing.stats) ? null : statList, moves: moveList,
        xp: changed && xp === existing.xp ? null : xp, shiny, candy: fields.has('candy'), share: fields.has('share'), pin: fields.has('pin') };
      if (zone === 'wanted') Object.assign(entry, { kind: fields.get('kind') === 'buy' ? 'buy' : 'catch', price: safeNumber(fields.get('price'), 0, 1e12) });
      entry.manual = { ...existing?.manual };
      for (const field of ['dex', 'level', 'nature', 'ivs', 'stats', 'moves', 'xp', 'shiny', 'candy', 'share', 'pin'] as const) {
        if (!same(existing?.[field], entry[field])) entry.manual[field] = true;
      }
      // Moves filled by the guide for the new level are not a hand edit.
      if (!movesTouched.current && !existing?.manual?.moves) delete entry.manual.moves;
      if (existing) array[index] = entry;
      else array.push(entry);
      // A Pokémon never passes the trainer's level in the game.
      if (zone !== 'wanted' && level > profile.trainer) profile.trainer = level;
      done();
    }}>
      <div className="grid gap-1 rounded-lg border border-dashed p-3">
        <label className="grid gap-1 text-sm font-medium">Preencher com um print
          <Input type="file" accept="image/*" className="h-9" onChange={event => { const file = event.target.files?.[0]; if (file) readPrint(file); }} />
        </label>
        <Hint><span role="status">{ocr}</span></Hint>
      </div>
      <Grid>
        <div className="grid content-start gap-1">
          <span className="text-xs font-medium text-muted-foreground">Pokémon</span>
          <Combobox value={dex ? String(dex) : ''} options={speciesOptions} onChange={value => setDex(Number(value))} label="Pokémon"
            placeholder="Escolha a espécie" searchPlaceholder="Nome ou número" empty="Nenhuma espécie." />
        </div>
        <label className="grid content-start gap-1">
          <span className="text-xs font-medium text-muted-foreground">Nível</span>
          <Input type="number" inputMode="numeric" min={1} max={1000} value={levelText} onChange={event => setLevelText(event.target.value)} className="h-9 tabular-nums" />
          {zone !== 'wanted' && level && level > profile.trainer
            ? <Hint>Ao salvar, o treinador sobe do Nv. {profile.trainer} para o Nv. {level}, porque o Pokémon não passa do nível do treinador.</Hint> : null}
        </label>
        <SelectField label="Natureza" value={nature} onChange={setNature} items={[['none', 'Não informada'], ...NATURE_NAMES.map((name, i) => [String(i), name] as [string, string])]} />
        <NumField name="xp" label="XP total do Pokémon" value={mon.xp} min={0} max={1e15} />
        <CheckField name="shiny" label="Shiny" checked={shiny} onChange={setShiny} />
        <CheckField name="candy" label="Já usou Doce Dourado" checked={mon.candy} />
        <CheckField name="share" label="Usa Exp. Share" checked={mon.share} />
        <CheckField name="pin" label="Fixar no time-alvo" checked={mon.pin} />
        {zone === 'wanted' && (
          <>
            <SelectField name="kind" label="Como obter" value={mon.kind ?? 'catch'} items={[['catch', 'Capturar'], ['buy', 'Comprar']]} />
            <NumField name="price" label="Preço da oferta (₽)" value={mon.price} min={0} max={1e12} />
          </>
        )}
      </Grid>
      <Group title="Golpes conhecidos">
        {moves.map((moveKey, i) => (
          <Combobox key={i} value={moveKey} options={moveOptions} label={'Golpe ' + (i + 1)} placeholder={'Golpe ' + (i + 1)} searchPlaceholder="Buscar golpe" empty="Nenhum golpe."
            onChange={value => { movesTouched.current = true; setMoveNote(''); setMoves(list => list.map((old, j) => (j === i ? (value === NO_MOVE ? '' : value) : old))); }} />
        ))}
        {moveNote && <p role="status" className="text-xs text-muted-foreground sm:col-span-2">{moveNote}</p>}
      </Group>
      <details open={advanced} onToggle={event => setAdvanced(event.currentTarget.open)} className="rounded-lg border p-3">
        <summary className="cursor-pointer text-sm font-semibold">IVs e atributos da ficha</summary>
        {([['IVs', ivs, setIvs, 31], ['Atributos exatos', stats, setStats, 1e6]] as const).map(([title, values, set, max]) => (
          <div key={title} className="mt-3 grid gap-1">
            <span className="text-xs font-medium text-muted-foreground">{title}</span>
            <div className="grid grid-cols-3 gap-2 sm:grid-cols-6">
              {HUNT_IVS.map(([stat, label], i) => (
                <label key={stat} className="grid gap-0.5 text-xs">{label}
                  <Input type="number" inputMode="numeric" min={0} max={max} value={values[i]} className="h-8 px-2 tabular-nums"
                    onChange={event => set(list => list.map((old, j) => (j === i ? event.target.value : old)))} />
                </label>
              ))}
            </div>
          </div>
        ))}
      </details>
    </Frame>
  );
}

function Collection({ zone }: { zone: 'box' | 'wanted' }) {
  const profile = profileNow();
  const list = profile[zone];
  return (
    <Frame title={zone === 'box' ? 'Pokémon no PC' : 'Planos de captura e compra'} wide extras={(
      <>
        {zone === 'wanted' && <Button type="button" variant="outline" onClick={() => { closeDialog(); document.getElementById('league-captures')?.scrollIntoView({ block: 'start' }); }}>Ver capturas recomendadas</Button>}
        <Button type="button" onClick={() => openDialog({ kind: 'edit', zone, index: list.length })}>Adicionar Pokémon</Button>
      </>
    )}>
      {list.length ? (
        <div className="grid grid-cols-[repeat(auto-fill,minmax(8.5rem,1fr))] gap-2">
          {list.map((mon, index) => (
            <MonCard key={index} dex={mon.dex} shiny={mon.shiny} onClick={() => openDialog({ kind: 'edit', zone, index })}
              status={zone === 'wanted' ? (mon.kind === 'buy' ? 'Comprar' + (mon.price ? ' · ' + money(mon.price) : '') : HUNT.hunts.find(hunt => hunt.id === mon.huntId)?.name ?? 'Capturar') : 'Nv. ' + mon.level} />
          ))}
        </div>
      ) : <p className="rounded-lg border border-dashed p-6 text-center text-sm text-muted-foreground">
        {zone === 'box' ? 'Adicione Pokémon ou importe as páginas do seu PC.' : 'Guarde aqui as espécies que quer obter.'}</p>}
    </Frame>
  );
}

// ---- Import ----
function Import() {
  return (
    <Frame title="Importar do jogo" submitLabel="Continuar" description="Para incluir o PC inteiro, passe pelas páginas da caixa antes de exportar." onSubmit={fields => {
      try { openDialog({ kind: 'preview', data: readImport(String(fields.get('data') ?? '')) }); }
      catch (failure) { return (failure as Error).message; }
    }}>
      <p className="text-sm text-muted-foreground">{EXPORT_HELP}</p>
      <label className="grid gap-1"><span className="text-xs font-medium text-muted-foreground">Cole os dados ou o link copiado do PokeAFK Tools</span>
        <textarea name="data" rows={6} required className="rounded-md border bg-transparent px-3 py-2 font-mono text-xs shadow-xs focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none" />
      </label>
    </Frame>
  );
}

const progressCount = (data: Imported) => Object.values(data.progress).filter(entry => entry.won || entry.pass || entry.attempt || entry.badges?.length).length;
function Preview({ data }: { data: Imported }) {
  const [target, setTarget] = useState(() => importTarget(data));
  const [override, setOverride] = useState(false);
  const edits = target !== '+' && store.profiles[target] ? manualFields(store.profiles[target]) : '';
  const facts = [data.trainer ? 'Treinador Nv. ' + data.trainer : '', data.budget !== undefined ? 'Saldo ' + money(data.budget) : '',
    data.party ? data.party.length + ' no time' : '',
    data.box?.length ? data.box.length + (data.boxSize && data.boxSize > data.box.length ? ' de ' + data.boxSize : '') + ' no PC' : '',
    data.sheets?.length ? data.sheets.length + (data.sheets.length === 1 ? ' ficha' : ' fichas') : '',
    data.offer ? '1 oferta' : data.offers?.length ? data.offers.length + ' ofertas' : '',
    progressCount(data) ? 'Progresso de ' + progressCount(data) + (progressCount(data) === 1 ? ' região' : ' regiões') : ''].filter(Boolean);
  return (
    <Frame title="Conferir importação" submitLabel="Aplicar importação" onSubmit={() => applyImport(target, data, override)}>
      <div className="grid gap-1">
        <b>{data.account || 'Exportação do jogo'}</b>
        <ul className="flex flex-wrap gap-1.5">
          {(facts.length ? facts : ['Nenhum dado de equipe ou de progresso nesta exportação.']).map(fact =>
            <li key={fact} className="rounded-md bg-muted px-2 py-0.5 text-xs font-medium tabular-nums">{fact}</li>)}
        </ul>
      </div>
      <SelectField label="Aplicar ao perfil" value={target} onChange={setTarget}
        items={[...Object.entries(store.profiles).map(([id, profile]) => [id, profile.name] as [string, string]), ['+', '+ Criar perfil']]} />
      {edits && (
        <div className="grid gap-2 rounded-lg bg-muted/60 p-3 text-sm">
          <p className="text-muted-foreground">Este perfil tem edições feitas à mão ({edits}). Por padrão, elas ficam como estão.</p>
          <CheckField name="override" label="Usar os dados do jogo também no que foi editado à mão" checked={override} onChange={setOverride} />
        </div>
      )}
      {data.at && <Hint>O perfil fica vinculado à conta {data.account}: os dados novos do jogo entram sozinhos enquanto o guia estiver aberto neste navegador.</Hint>}
    </Frame>
  );
}

// ---- Win ----
// Recording a win also asks for the new levels, since the plan only knows what the player tells it.
/* eslint-disable-next-line @typescript-eslint/no-explicit-any */
function Win({ stage, planned }: { stage: Stage; planned: any }) {
  const profile = profileNow();
  const region = currentRegion();
  const levels = profile.party.map(mon => {
    const trained = planned?.party?.find((entry: Mon) => entry.dex === mon.dex);
    return Math.max(mon.level, trained?.level ?? 0, planned?.pokemon?.dex === mon.dex && planned.to ? planned.to : 0) || mon.level;
  });
  const trainer = Math.max(profile.trainer, planned?.trainer ?? 0, ...levels);
  return (
    <Frame title={'Vitória sobre ' + titleCase(stage.name)} submitLabel="Registrar vitória"
      description={'Confira os níveis de agora para o guia planejar a próxima luta. ' + (planned ? 'Os valores vêm do plano que o guia sugeriu.' : 'Os valores são os que estavam salvos.')}
      extras={<Button type="button" variant="outline" onClick={() => openDialog({ kind: 'import' })}>Importar do jogo</Button>}
      onSubmit={values => {
        const row = profile.progress[region.id] ?? { badges: [], manual: {} };
        row.manual ??= {};
        if (stage.kind === 'gym') { row.badges = [...new Set([...(row.badges ?? []), stage.badge!])]; row.manual.badges = true; }
        else if (stage.kind === 'champion') {
          row.won = true;
          row.manual.won = true;
          if (LEAGUE.prizes[region.id]?.includes(LEAGUE.candy.item)) profile.candies++;
        } else { row.attempt = stage.index - 7; row.manual.attempt = true; }
        profile.progress[region.id] = row;
        profile.party = profile.party.map((mon, index) => {
          const level = safeNumber(values.get('level-' + index), 1, 1000) ?? mon.level;
          if (level === mon.level) return mon;
          // Levels typed here follow the game, so a later import may still replace them.
          const moves = mon.manual?.moves ? mon.moves : leagueMovesOf({ ...mon, level });
          return { ...mon, level, moves, xp: null, stats: mon.manual?.stats ? mon.stats : null };
        });
        profile.trainer = Math.max(safeNumber(values.get('trainer'), 1, 99999) ?? profile.trainer, highest(profile));
        ui.stage = null;
        done({ progress: stage.kind === 'champion' });
      }}>
      <Grid>
        <NumField name="trainer" label="Nível do treinador" value={trainer} min={1} max={99999} />
        {profile.party.map((mon, index) => <NumField key={index} name={'level-' + index} label={monName(mon.dex)} value={levels[index]} min={1} max={1000} />)}
      </Grid>
      <Hint>Se estiver com o jogo aberto, importar traz tudo de uma vez.</Hint>
    </Frame>
  );
}

/** The open dialog of the guide (store.ui.dialog). planned = the plan's best action, for the win dialog. */
/* eslint-disable-next-line @typescript-eslint/no-explicit-any */
export function LeagueDialogs({ dialog, planned }: { dialog: DialogState | null; planned: any }) {
  // A new key remounts the form, so fields start from the profile each time a dialog opens.
  const key = useMemo(() => Math.random(), [dialog]);
  return (
    <Dialog open={!!dialog} onOpenChange={open => { if (!open) closeDialog(); }}>
      {dialog?.kind === 'new-profile' && <NewProfile key={key} />}
      {dialog?.kind === 'settings' && <Settings key={key} />}
      {dialog?.kind === 'progress' && <Progress key={key} />}
      {dialog?.kind === 'edit' && <EditMon key={key} zone={dialog.zone} index={dialog.index} />}
      {dialog?.kind === 'collection' && <Collection key={key} zone={dialog.zone} />}
      {dialog?.kind === 'import' && <Import key={key} />}
      {dialog?.kind === 'preview' && <Preview key={key} data={dialog.data} />}
      {dialog?.kind === 'win' && <Win key={key} stage={dialog.stage} planned={planned} />}
      {dialog?.kind === 'message' && (
        <Frame key={key} title={dialog.title}><p className="text-sm">{dialog.text}</p></Frame>
      )}
    </Dialog>
  );
}
