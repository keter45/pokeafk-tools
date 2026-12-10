// Screenshot reader of the Sugestão de hunt (OCR in the browser; Tesseract.js loaded only when used).
// Reader of the game screenshots (moved from the old generated page, 2026-12-08).
/* eslint-disable */
// @ts-nocheck
import { NATURES, statsOf } from '../../../../modelo/hunt-sim.mjs';
import { HUNT, huntSpecies, huntMoveByUpper } from './data';
const number = new Intl.NumberFormat('pt-BR', { maximumFractionDigits: 1 });

let tesseractLoad = null;
function loadTesseract() {
  if (window.Tesseract) return Promise.resolve(window.Tesseract);
  if (!tesseractLoad) {
    tesseractLoad = new Promise((resolve, reject) => {
      const script = document.createElement('script');
      script.src = 'https://cdn.jsdelivr.net/npm/tesseract.js@5.1.1/dist/tesseract.min.js';
      script.onload = () => resolve(window.Tesseract);
      script.onerror = () => { tesseractLoad = null; reject(new Error('não deu para carregar o leitor de texto')); };
      document.head.append(script);
    });
  }
  return tesseractLoad;
}
// Three versions of the print, bigger: grays, strong black and white (red and blue text turn black),
// and inverted (white text on dark badges, like the level). Each is read and the texts are combined.
// The colored canvas stays too (shots.color): the IV cells are read again one by one from it.
async function prepareShots(blob) {
  const image = await createImageBitmap(blob);
  const scale = Math.max(1, Math.min(4, 1400 / image.width));
  const width = Math.round(image.width * scale), height = Math.round(image.height * scale);
  const base = document.createElement('canvas'); base.width = width; base.height = height;
  const context = base.getContext('2d', { willReadFrequently: true });
  context.imageSmoothingEnabled = false;
  context.drawImage(image, 0, 0, width, height);
  const pixels = context.getImageData(0, 0, width, height);
  const variant = map => {
    const canvas = document.createElement('canvas'); canvas.width = width; canvas.height = height;
    const out = new ImageData(width, height);
    for (let i = 0; i < pixels.data.length; i += 4) {
      const light = 0.299 * pixels.data[i] + 0.587 * pixels.data[i + 1] + 0.114 * pixels.data[i + 2];
      const value = map(light);
      out.data[i] = out.data[i + 1] = out.data[i + 2] = value; out.data[i + 3] = 255;
    }
    canvas.getContext('2d').putImageData(out, 0, 0);
    return canvas;
  };
  const shots = [variant(light => light), variant(light => (light < 150 ? 0 : 255)), variant(light => (light > 170 ? 0 : 255))];
  shots.color = base;
  return shots;
}
// IV numbers of a line, fixing the pixel font's usual misreads: "1%" → 15, "2T" → 27, "2324" → 23 24.
function ivNumbers(line) {
  const fixed = line.toUpperCase().replace(/(\d)%/g, '$15').replace(/(\d)T|T(\d)/g, (match, a, b) => (a ? a + '7' : '7' + b)).replace(/(\d)[O](\d)?/g, (match, a, b) => a + '0' + (b || ''));
  const out = [];
  for (const token of fixed.match(/\d+/g) || []) {
    if (token.length === 4 && Number(token.slice(0, 2)) <= 31 && Number(token.slice(2)) <= 31) out.push(Number(token.slice(0, 2)), Number(token.slice(2)));
    else if (token.length <= 2 && Number(token) <= 31) out.push(Number(token));
  }
  return out;
}
// Edit distance, to accept a letter or two read wrong (TYRAHITAR → Tyranitar).
function editDistance(a, b) {
  const row = Array.from({ length: b.length + 1 }, (_, index) => index);
  for (let i = 1; i <= a.length; i++) {
    let previous = row[0]; row[0] = i;
    for (let j = 1; j <= b.length; j++) {
      const current = row[j];
      row[j] = Math.min(row[j] + 1, row[j - 1] + 1, previous + (a[i - 1] === b[j - 1] ? 0 : 1));
      previous = current;
    }
  }
  return row[b.length];
}
// The nature closest to the words read ("IR GISH" → Impish): every run of 1 to 3 words glued together,
// at most "most" letters wrong and a third of the name, and only when one nature is the closest.
function closeNature(words, most) {
  let best = -1, bestScore = Infinity, tie = false;
  for (let from = 0; from < words.length; from++) for (let to = from + 1; to <= Math.min(words.length, from + 3); to++) {
    const word = words.slice(from, to).join('');
    if (word.length < 4 || word.length > 8) continue;
    NATURES.forEach((name, index) => {
      const distance = editDistance(word, name.toUpperCase());
      if (distance > most || distance > name.length / 3) return;
      const score = distance / name.length;
      if (score < bestScore - 1e-9) { best = index; bestScore = score; tie = false; }
      else if (Math.abs(score - bestScore) < 1e-9 && index !== best) tie = true;
    });
  }
  return tie ? -1 : best;
}
// What prints of the PC card or of the sheet tell: species, level, nature, IVs, moves.
function parseHuntText(texts) {
  const upper = texts.join('\n').toUpperCase().replace(/[|]/g, 'I');
  const found = {};
  const flat = ' ' + upper.replace(/[^A-Z0-9.\/ ]+/g, ' ').replace(/\s+/g, ' ') + ' ';
  const names = [...huntSpecies].sort((a, b) => b.name.length - a.name.length).map(species => [species, species.name.toUpperCase().replace(/[^A-Z0-9 ]+/g, ' ').trim()]);
  const exact = names.find(([, name]) => name.length >= 4 && flat.includes(' ' + name + ' '));
  if (exact) found.species = exact[0];
  else {
    let best = null;
    for (const token of new Set(flat.split(' ').filter(word => /^[A-Z]{4,}$/.test(word)))) {
      for (const [species, name] of names) {
        if (name.includes(' ') || Math.abs(name.length - token.length) > 2) continue;
        const distance = editDistance(token, name);
        if (distance <= Math.max(1, Math.floor(name.length / 4)) && (!best || distance < best.distance)) best = { species, distance };
      }
    }
    if (best) found.species = best.species;
  }
  // "Nv. 134" is often read as "He. 134": any one or two letters with a dot before a 1–3 digit number.
  // "Nv" needs its dot: on the sheet "IV 28" is read as "NV 28".
  const named = upper.match(/(?:N[VY]\s*\.|N[IÍ]VEL|LV)\s*(\d{1,4})/);
  const level = named || upper.match(/\b[A-Z]{1,2}[.,:]\s*(\d{1,3})\b(?!\s*%)/);
  if (level && Number(level[1]) >= 1 && Number(level[1]) <= 1000) { found.level = Number(level[1]); found.levelLoose = !named; }
  // "Poder 2.953" on the PC card is the sum of the six stats.
  const power = upper.match(/P[OA]D[EA]R\s*(\d{1,2}[.,]?\d{3})\b/);
  if (power) found.power = Number(power[1].replace(/[.,]/g, ''));
  // "76%": share of the IV potential (sum of the six IVs ÷ 186).
  const percent = upper.match(/\b(\d{1,3})\s*%/);
  if (percent && Number(percent[1]) <= 100) found.ivPercent = Number(percent[1]);
  let nature = NATURES.findIndex(name => new RegExp('\\b' + name.toUpperCase() + '\\b').test(upper));
  if (nature < 0) {
    // On the PC card the nature closes the "Poder" line ("Poder 2 BHD Ir gish"): up to 2 letters wrong there,
    // and 1 anywhere else.
    for (const line of upper.split('\n')) {
      const tail = line.match(/P[OA]D[EA]R[\s\d.,]*(.*)$/);
      if (!tail) continue;
      nature = closeNature(tail[1].split(/\s+/).map(word => word.replace(/[^A-Z]/g, '')).filter(Boolean), 2);
      if (nature >= 0) break;
    }
    if (nature < 0) for (const word of new Set(flat.split(' ').filter(word => /^[A-Z]{5,7}$/.test(word)))) {
      nature = closeNature([word], 1);
      if (nature >= 0) break;
    }
    if (nature >= 0) found.natureGuess = true;
  }
  if (nature >= 0) found.nature = nature;
  // Sheet: "IV 29/31" six times (boosted Pokémon can show up to 46/31); PC card: a line with six IV numbers.
  const sheetIvs = [...upper.matchAll(/IV\s*(\d{1,2})\s*\/\s*31/g)].map(match => Math.min(31, Number(match[1])));
  if (sheetIvs.length === 6 && sheetIvs.every(value => value >= 0 && value <= 31)) found.ivs = sheetIvs;
  else {
    let bestLine = [];
    for (const text of texts) {
      for (const line of text.split('\n')) {
        const numbers = ivNumbers(line);
        if (numbers.length === 6) { found.lineIvs = found.lineIvs || []; found.lineIvs.push(numbers); break; }
        if (numbers.length > bestLine.length && numbers.length <= 6) bestLine = numbers;
      }
    }
    if (!found.lineIvs && bestLine.length >= 4) found.partialIvs = bestLine;
  }
  const moves = [];
  for (const [name, moveKey] of huntMoveByUpper) if (name.length >= 4 && flat.includes(' ' + name.replace(/[^A-Z0-9 ]+/g, ' ').trim() + ' ')) moves.push(moveKey);
  if (moves.length) found.moves = moves.slice(0, 4);
  return found;
}

// ---------- Reading by position (2026-12-04: the prints of a shiny Dragonite came out wrong) ----------
// Tesseract also gives each word's box. Positions say what a number is: the sheet's six big stats sit in a
// 2×3 grid, and the PC card's six IVs in one row. The same spot read in several versions of the print is
// one number, the value most read there.
const mostRead = votes => {
  const count = new Map();
  for (const value of votes) count.set(value, (count.get(value) || 0) + 1);
  return [...count].sort((a, b) => b[1] - a[1])[0][0];
};
// Groups boxes into rows (centers within half a height), each row left to right, rows top to bottom.
function rowsOf(boxes) {
  const rows = [];
  for (const box of [...boxes].sort((a, b) => a.cy - b.cy)) {
    const row = rows.find(other => Math.abs(other.cy - box.cy) < box.h / 2);
    if (row) row.items.push(box); else rows.push({ cy: box.cy, items: [box] });
  }
  return rows.map(row => row.items.sort((a, b) => a.cx - b.cx));
}
// Same spot in several readings → one box with every value read there.
function mergeSpots(boxes) {
  const spots = [];
  for (const box of boxes) {
    const spot = spots.find(other => !other.pair === !box.pair && Math.abs(other.cx - box.cx) < Math.max(box.h, other.h) * 0.8 && Math.abs(other.cy - box.cy) < Math.max(box.h, other.h) / 2);
    if (spot) spot.votes.push(box.value); else spots.push({ ...box, votes: [box.value] });
  }
  for (const spot of spots) spot.value = mostRead(spot.votes);
  return spots;
}
const boxOf = (word, value) => ({ value, x0: word.x0, x1: word.x1, y0: word.y0, y1: word.y1, h: word.y1 - word.y0, cx: (word.x0 + word.x1) / 2, cy: (word.y0 + word.y1) / 2 });
// The sheet's "Atributos e potencial": HP, Ataque, Defesa on top, At. esp., Def. esp., Velocidade below,
// each a big number with "IV n /31" to its right.
function sheetStats(pages) {
  const numbers = [];
  for (const page of pages) for (const word of page.words) {
    const text = word.text.replace(/[.,:;]+$/, '');
    // Sheet stats use pt-BR thousands dots ("1.024") from 1000 up.
    if (/^(?:\d{2,4}|\d{1,2}[.,]\d{3})$/.test(text)) numbers.push(boxOf(word, Number(text.replace(/[.,]/g, ''))));
  }
  const heights = numbers.filter(box => box.value >= 100).map(box => box.h).sort((a, b) => a - b);
  if (heights.length < 6) return null;
  const tall = heights[Math.floor(heights.length * 0.75)];
  const rows = rowsOf(mergeSpots(numbers.filter(box => box.h >= tall * 0.7)));
  let grid = null;
  for (let a = 0; a < rows.length && !grid; a++) for (let b = a + 1; b < rows.length && !grid; b++) {
    const pairs = [];
    for (const top of rows[a]) {
      const low = rows[b].find(box => Math.abs(box.x0 - top.x0) < top.h * 0.8 || Math.abs(box.x1 - top.x1) < top.h * 0.8);
      if (low) pairs.push([top, low]);
    }
    if (pairs.length >= 3) grid = pairs.slice(-3);
  }
  if (!grid) return null;
  const cells = [...grid.map(pair => pair[0]), ...grid.map(pair => pair[1])];
  // The IV of each cell: the first small number to the right of the stat, before the next column.
  const step = grid[1][0].x0 - grid[0][0].x0;
  const small = [];
  for (const page of pages) for (const word of page.words) {
    const text = word.text.replace(/[^0-9]/g, '');
    if (/^\d{1,2}$/.test(text) && Number(text) <= 46 && word.y1 - word.y0 < tall * 0.8) small.push({ ...boxOf(word, Math.min(31, Number(text))), page });
  }
  const ivs = cells.map(cell => {
    const votes = [];
    for (const page of pages) {
      const near = small.filter(box => box.page === page && box.x0 > cell.x1 && box.x0 < cell.x0 + step * 0.95 && box.cy > cell.y0 && box.cy < cell.y1 + cell.h * 0.5)
        .sort((a, b) => a.x0 - b.x0)[0];
      if (near) votes.push(near.value);
    }
    return votes.length ? mostRead(votes) : null;
  });
  return { stats: cells.map(cell => cell.value), ivs: ivs.every(value => value !== null) ? ivs : null };
}
// A digits-only reader for single cells (one line of text, only 0–9).
let digitWorker = null;
function digitReader(Tesseract) {
  if (!digitWorker) {
    digitWorker = (async () => {
      const worker = await Tesseract.createWorker('eng');
      await worker.setParameters({ tessedit_char_whitelist: '0123456789', tessedit_pageseg_mode: '7' });
      return worker;
    })();
  }
  return digitWorker;
}
// One cell of the colored print, cleaned: the colored outline PokeAFK Tools draws around the IVs that
// count (and other bright colors) turns into background, the text turns black on white, twice the size.
// With keepColor (the orange number of "Poder"), colors stay and the text is what differs from the background.
function cellCanvas(color, box, keepColor = false) {
  const x0 = Math.round(box.x0), y0 = Math.round(box.y0), width = Math.round(box.x1 - box.x0), height = Math.round(box.y1 - box.y0);
  if (x0 < 0 || y0 < 0 || x0 + width > color.width || y0 + height > color.height || width < 6 || height < 6) return null;
  const data = color.getContext('2d', { willReadFrequently: true }).getImageData(x0, y0, width, height).data;
  const lights = [];
  const kept = [];
  for (let i = 0; i < data.length; i += 4) {
    const r = data[i], g = data[i + 1], b = data[i + 2];
    const light = 0.299 * r + 0.587 * g + 0.114 * b;
    const bright = !keepColor && Math.max(r, g, b) - Math.min(r, g, b) > 80 && light > 70;
    kept.push(bright ? -1 : light);
    if (!bright) lights.push(light);
  }
  if (!lights.length) return null;
  const background = [...lights].sort((a, b) => a - b)[Math.floor(lights.length / 2)];
  const darkPage = background < 110;
  const pad = 12, zoom = 2;
  const canvas = document.createElement('canvas'); canvas.width = width * zoom + pad * 2; canvas.height = height * zoom + pad * 2;
  const context = canvas.getContext('2d');
  context.fillStyle = '#fff'; context.fillRect(0, 0, canvas.width, canvas.height);
  const small = document.createElement('canvas'); small.width = width; small.height = height;
  const out = new ImageData(width, height);
  kept.forEach((light, index) => {
    const ink = light >= 0 && (keepColor ? Math.abs(light - background) > 60 : darkPage ? light > 140 : light < 120);
    out.data[index * 4] = out.data[index * 4 + 1] = out.data[index * 4 + 2] = ink ? 0 : 255; out.data[index * 4 + 3] = 255;
  });
  small.getContext('2d').putImageData(out, 0, 0);
  context.imageSmoothingEnabled = false;
  context.drawImage(small, pad, pad, width * zoom, height * zoom);
  return canvas;
}
// One cell read with the digits-only reader: an IV (up to 2 digits, 0–31) or, with "digits", a longer number.
async function readCell(Tesseract, color, box, digits = 2) {
  const canvas = cellCanvas(color, box, digits > 2);
  if (!canvas) return null;
  const worker = await digitReader(Tesseract);
  const { data } = await worker.recognize(canvas);
  const text = (data.text || '').replace(/\D/g, '');
  if (!text || text.length > digits) return null;
  return digits === 2 && Number(text) > 31 ? null : { value: Number(text), confidence: data.confidence || 0 };
}
// The number after "Poder" on the PC card, read again with the digits-only reader when the full reading
// missed it ("Poder 2 BHD").
async function powerFromCrop(Tesseract, pages, color) {
  for (const page of pages) {
    const word = page.words.find(one => /^P[OA]D[EA]R$/i.test(one.text.replace(/[^A-Za-z]/g, '')));
    if (!word) continue;
    const h = word.y1 - word.y0;
    // A few widths (a cut number loses digits). The thousands dot may come out as a digit: "25869" is
    // tried as 2.869 too. The Poder check keeps the one that fits.
    const guesses = [];
    for (const width of [5.5, 6.5, 7.5]) {
      const read = await readCell(Tesseract, color, { x0: word.x1 + h * 0.2, x1: word.x1 + h * width, y0: word.y0 - h * 0.3, y1: word.y1 + h * 0.3 }, 5);
      if (!read || read.value < 100) continue;
      const text = String(read.value);
      guesses.push(read.value);
      if (text.length >= 5) guesses.push(Number(text.slice(0, -4) + text.slice(-3)));
    }
    if (guesses.length) return [...new Set(guesses)];
  }
  return [];
}
// The PC card's IV row: numbers up to 31 by position ("2719" read as one word splits in two); cells no
// reading got are read again one by one, and every cell gets one more vote from the digits-only reader.
// Returns six lists of candidate values (most read first), or null when there is no IV row.
async function cardIvSlots(Tesseract, pages, color) {
  const tokens = [];
  for (const page of pages) for (const word of page.words) {
    const numbers = ivNumbers(word.text);
    const digits = word.text.replace(/\D/g, '');
    if (!numbers.length || digits.length > 4 || /[.,]\d{3}/.test(word.text)) continue;
    // Two cells read as one word ("2719") stay one box until the distance between cells is known.
    if (numbers.length === 1) tokens.push(boxOf(word, numbers[0]));
    else if (numbers.length === 2) tokens.push({ ...boxOf(word, numbers[0] * 100 + numbers[1]), pair: true });
  }
  const spots = mergeSpots(tokens);
  const rows = rowsOf(spots).filter(row => row.reduce((count, box) => count + (box.pair ? 2 : 1), 0) >= 3)
    .sort((a, b) => b.reduce((count, box) => count + (box.pair ? 2 : 1), 0) - a.reduce((count, box) => count + (box.pair ? 2 : 1), 0));
  if (!rows.length) return null;
  const singles = rows[0].filter(box => !box.pair), pairs = rows[0].filter(box => box.pair);
  const median = list => [...list].sort((a, b) => a - b)[Math.floor(list.length / 2)];
  // Distance between cells: a pair spans two cells (its width = one step + one number's width); two
  // single numbers are one or more steps apart.
  const fromPair = pairs.length && singles.length ? median(pairs.map(box => box.x1 - box.x0)) - median(singles.map(box => box.x1 - box.x0)) : 0;
  const gaps = singles.slice(1).map((box, index) => box.cx - singles[index].cx).filter(gap => gap > 0);
  let step = gaps.length ? Math.min(...gaps) : fromPair;
  if (fromPair > 0 && gaps.length && Math.abs(step / fromPair - 2) < 0.3) step /= 2;
  if (!(step > 0)) return null;
  const row = [];
  for (const box of rows[0]) {
    if (!box.pair) { row.push(box); continue; }
    row.push({ ...box, cx: box.cx - step / 2, votes: box.votes.map(value => Math.floor(value / 100)) },
      { ...box, cx: box.cx + step / 2, votes: box.votes.map(value => value % 100) });
  }
  row.sort((a, b) => a.cx - b.cx);
  // Column of each known number, counted from the first one read.
  const known = new Map();
  for (const box of row) {
    const column = Math.round((box.cx - row[0].cx) / step);
    if (!known.has(column)) known.set(column, box.votes); else known.get(column).push(...box.votes);
  }
  const last = Math.max(...known.keys());
  if (last > 5) return null;
  const h = [...row].map(box => box.h).sort((a, b) => a - b)[Math.floor(row.length / 2)];
  const cy = row.reduce((sum, box) => sum + box.cy, 0) / row.length;
  const cell = column => ({ x0: row[0].cx + (column - 0.45) * step, x1: row[0].cx + (column + 0.45) * step, y0: cy - h * 0.85, y1: cy + h * 0.85 });
  // The six cells start somewhere from 5 − last columns before the first number read to the first one.
  const reads = new Map();
  for (let column = last - 5; column <= 5; column++) reads.set(column, await readCell(Tesseract, color, cell(column)));
  let best = null;
  for (let start = last - 5; start <= 0; start++) {
    let score = 0, ok = true;
    for (let column = start; column < start + 6; column++) {
      if (known.has(column)) continue;
      const read = reads.get(column);
      if (!read) { ok = false; break; }
      score += read.confidence;
    }
    if (ok && (!best || score > best.score)) best = { start, score };
  }
  const start = best ? best.start : Math.max(last - 5, Math.min(0, -Math.floor((5 - last) / 2)));
  return Array.from({ length: 6 }, (_, index) => {
    const column = start + index;
    const votes = [...(known.get(column) || [])];
    const read = reads.get(column);
    const count = new Map();
    for (const value of votes) count.set(value, (count.get(value) || 0) + 1);
    if (read) count.set(read.value, (count.get(read.value) || 0) + 0.5);
    return [...count].sort((a, b) => b[1] - a[1] || (read && b[0] === read.value) - (read && a[0] === read.value)).map(([value]) => value);
  });
}
// "Poder" is the sum of the stats: with species, level and nature known, it tells whether the Pokémon is
// shiny and, among the values read for each IV (any value for up to two IVs not read), which ones match.
function solveWithPower(found) {
  const slots = found.ivSlots || (found.ivs ? found.ivs.map(value => [value]) : null);
  if (!slots) return;
  const first = slots.map(list => (list.length ? list[0] : null));
  if (first.every(value => value !== null)) found.ivs = first;
  // The power read in full, or the guesses of the digits-only reader ("25869" may be "2.869").
  const powers = found.power ? [found.power] : found.powerGuesses || [];
  if (!powers.length || !found.species || !found.level || found.nature === undefined) return;
  const open = slots.filter(list => !list.length).length;
  if (open > 2) return;
  const lists = slots.map(list => (list.length ? list : Array.from({ length: 32 }, (_, value) => value)));
  if (lists.reduce((total, list) => total * list.length, 1) > 50000) return;
  const total = (ivs, shiny) => Object.values(statsOf(HUNT, found.species, found.level, ivs, found.nature, shiny)).reduce((a, b) => a + b, 0);
  const options = [];
  const walk = (index, ivs, rank) => {
    if (index === 6) {
      for (const shiny of [false, true]) {
        const sum = total(ivs, shiny);
        if (powers.includes(sum)) options.push({ ivs: [...ivs], shiny, rank, power: sum });
      }
      return;
    }
    lists[index].forEach((value, at) => { ivs.push(value); walk(index + 1, ivs, rank + at); ivs.pop(); });
  };
  walk(0, [], 0);
  // A nature read with letters wrong may be another one: the Poder decides when only one fits.
  if (!options.length && found.natureGuess) {
    const guessed = found.nature;
    const fits = NATURES.map((_, nature) => nature).filter(nature => {
      found.nature = nature;
      const before = options.length;
      walk(0, [], 0);
      return options.length > before;
    });
    if (fits.length === 1) { found.nature = fits[0]; options.length = 0; walk(0, [], 0); }
    else { found.nature = guessed; options.length = 0; }
  }
  if (!options.length) { if (found.power) found.powerMismatch = true; return; }
  found.power = options[0].power;
  const shinies = new Set(options.map(option => option.shiny));
  if (shinies.size === 1) { found.shiny = [...shinies][0]; found.byPower = true; }
  let kept = options;
  // The IV percent on the card keeps only the sums that round to it.
  if (found.ivPercent !== undefined) {
    const close = kept.filter(option => Math.round(option.ivs.reduce((a, b) => a + b, 0) / 186 * 100) === found.ivPercent);
    if (close.length) kept = close;
  }
  // Most-read values first.
  kept.sort((a, b) => a.rank - b.rank);
  const distinct = [...new Map(kept.map(option => [option.ivs.join('/'), option])).values()];
  found.ivs = distinct[0].ivs;
  if (distinct.length > 1 && distinct[1].rank === distinct[0].rank) found.ivChoices = distinct.slice(0, 4).map(option => option.ivs);
  delete found.partialIvs;
}
async function recognizeHuntImage(blob, say) {
    say('Lendo o print… (na primeira vez baixa o leitor de texto, ~5 MB)');
    const Tesseract = await loadTesseract();
    const shots = await prepareShots(blob);
    const pages = [];
    for (const canvas of shots) {
      const data = (await Tesseract.recognize(canvas, 'eng')).data;
      pages.push({ text: data.text || '', words: (data.words || []).map(word => ({ text: word.text, x0: word.bbox.x0, y0: word.bbox.y0, x1: word.bbox.x1, y1: word.bbox.y1 })) });
    }
    const found = parseHuntText(pages.map(page => page.text));
    const sheet = sheetStats(pages);
    if (sheet) {
      found.stats = sheet.stats;
      // On the sheet "IV 28" looks like "Nv. 28": only a level written as "Nv." counts there.
      if (found.levelLoose) delete found.level;
      if (!found.ivs && sheet.ivs) found.ivs = sheet.ivs;
    } else if (!found.ivs) {
      say('Lendo os IVs um a um…');
      const slots = await cardIvSlots(Tesseract, pages, shots.color);
      if (slots) {
        // The lines with six numbers vote too.
        for (const line of found.lineIvs || []) line.forEach((value, index) => { if (!slots[index].includes(value)) slots[index].push(value); });
        found.ivSlots = slots;
      } else if (found.lineIvs) found.ivs = found.lineIvs[0];
      if (!found.power) found.powerGuesses = await powerFromCrop(Tesseract, pages, shots.color);
    }
    if (!found.stats) solveWithPower(found);
    return found;
}
export { recognizeHuntImage };
