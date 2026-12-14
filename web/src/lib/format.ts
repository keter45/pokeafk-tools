export const integer = new Intl.NumberFormat('pt-BR');
export const decimal = new Intl.NumberFormat('pt-BR', { maximumFractionDigits: 1 });

export const hoursText = (hours: number | null | undefined) => (hours ? '~' + integer.format(Math.round(hours)) + ' h' : 'Sem estimativa');
export const plural = (count: number, one: string, many: string) => integer.format(count) + ' ' + (count === 1 ? one : many);

/** Search key: no accents, lower case. */
export const searchKey = (text: string) => text.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase();

/** Fraction (0..1) formatted as percentage; null/undefined becomes "—". */
export const percent = (value: number | null | undefined, digits = 0) => (
  value == null ? '—' : (digits ? decimal.format(value * 100) : integer.format(Math.round(value * 100))) + '%'
);

/** Relative timestamp in pt-BR ("agora", "há 5 min", "há 2 h", "há 3 d"). */
export function timeAgo(at: number | null | undefined) {
  if (!at) return '';
  const minutes = Math.round((Date.now() - at) / 60000);
  if (minutes < 1) return 'agora';
  if (minutes < 60) return `há ${minutes} min`;
  if (minutes < 1440) return `há ${Math.round(minutes / 60)} h`;
  return `há ${Math.round(minutes / 1440)} d`;
}

/** Splits "Species · Place" hunt labels into the place part (falls back to full name). */
export function placeOf(huntName: string) {
  const parts = huntName.split(' · ');
  return parts.length > 1 ? parts.slice(1).join(' · ') : huntName;
}

export const clamp = (min: number, max: number, value: number) => Math.max(min, Math.min(max, value));
export const clampInt = (value: number, min: number, max: number) => (Number.isFinite(value) ? clamp(min, max, Math.round(value)) : min);

/** Parses a comma-separated list of 6 bounded integers (IVs or exact stats). */
export function parseIntList(raw: string | null, min: number, max: number): number[] | null {
  if (!raw) return null;
  const parts = raw.split(',').map(part => part.trim());
  if (parts.length !== 6 || parts.some(part => !/^\d+$/.test(part))) return null;
  const values = parts.map(Number);
  return values.every(value => value >= min && value <= max) ? values : null;
}
