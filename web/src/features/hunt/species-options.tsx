import type { ComboOption } from '@/components/combobox';
import { iconUrl } from '@/lib/sprites';
import { huntSpecies } from './data';

/** Prebuilt species options for Combobox pickers across Hunt, Status, and League. */
export const SPECIES_OPTIONS: ComboOption[] = huntSpecies.map(species => ({
  value: species.name,
  label: species.name,
  search: String(species.baseId ?? species.id) + (species.mega ? ' mega' : ''),
  icon: <img src={iconUrl(species.id)} alt="" width={40} height={30} loading="lazy" className="pixel -my-1 shrink-0" />,
  hint: '#' + String(species.baseId ?? species.id).padStart(3, '0') + (species.mega ? ' · Mega' : ''),
}));

export const SPECIES_ID_OPTIONS: ComboOption[] = huntSpecies.map(species => ({
  value: String(species.id),
  label: species.name,
  search: String(species.baseId ?? species.id) + (species.mega ? ' mega' : ''),
  icon: <img src={iconUrl(species.id)} alt="" width={40} height={30} loading="lazy" className="pixel -my-1 shrink-0" />,
  hint: '#' + String(species.baseId ?? species.id).padStart(3, '0') + (species.mega ? ' · Mega' : ''),
}));
