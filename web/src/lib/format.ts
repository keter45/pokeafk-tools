export const integer = new Intl.NumberFormat('pt-BR');
export const decimal = new Intl.NumberFormat('pt-BR', { maximumFractionDigits: 1 });

export const hoursText = (hours: number | null | undefined) => (hours ? '~' + integer.format(Math.round(hours)) + ' h' : 'Sem estimativa');
export const plural = (count: number, one: string, many: string) => integer.format(count) + ' ' + (count === 1 ? one : many);

/** Search key: no accents, lower case. */
export const searchKey = (text: string) => text.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase();
