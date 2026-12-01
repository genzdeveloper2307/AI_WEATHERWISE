// utils/citySpelling.js
//
// Helpers for recognising misspelled / incomplete city names.
//
// Nothing in this file produces a city name that is shown to the user. It only
// (a) builds extra *search terms* to send to the geocoding providers and
// (b) scores how close a provider-verified name is to what the user typed.
// Every suggestion still comes from OpenWeather / Open-Meteo, so city names are
// never invented.

// "Zürich" / "zurich" / " ZURICH " all compare equal; runs of spaces collapse.
const normalise = (text) =>
  String(text || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim();

// Letters and digits only: "New York", "new-york" and "newyork" all match.
const compact = (text) => normalise(text).replace(/[^\p{L}\p{N}]/gu, '');

// Words and hyphens treated alike: "Port-au-Prince" === "port au prince".
const spaced = (text) => normalise(text).replace(/[^\p{L}\p{N}]+/gu, ' ').trim();

// Consonant skeleton: "Banglore" and "Bengaluru" -> "bnglr",
// "Hydrabad" and "Hyderabad" -> "hdrbd", "Mumbay" and "Mumbai" -> "mb".
// Catches vowel mix-ups, which are the most common Indian-city typos.
const skeleton = (text) =>
  compact(text)
    .replace(/ph/g, 'f')
    .replace(/ck/g, 'k')
    .replace(/[aeiouy]/g, '')
    .replace(/(.)\1+/g, '$1');

// Optimal string alignment distance (Levenshtein + adjacent swaps, so
// "Chenani" -> "Chennai" counts as one slip).
const editDistance = (a, b) => {
  if (a === b) return 0;
  if (!a.length) return b.length;
  if (!b.length) return a.length;

  const rows = Array.from({ length: a.length + 1 }, (_, i) => {
    const row = new Array(b.length + 1).fill(0);
    row[0] = i;
    return row;
  });
  for (let j = 0; j <= b.length; j += 1) rows[0][j] = j;

  for (let i = 1; i <= a.length; i += 1) {
    for (let j = 1; j <= b.length; j += 1) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      rows[i][j] = Math.min(
        rows[i - 1][j] + 1,
        rows[i][j - 1] + 1,
        rows[i - 1][j - 1] + cost
      );
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) {
        rows[i][j] = Math.min(rows[i][j], rows[i - 2][j - 2] + 1);
      }
    }
  }

  return rows[a.length][b.length];
};

const SIMILAR_MIN = 0.7; // below this a provider result is not offered as a correction

/**
 * 0..1 closeness between what was typed and a real city name.
 * Handles typos, vowel slips, missing spaces and incomplete + misspelled input.
 */
const similarityScore = (typed, name) => {
  const a = compact(typed);
  const b = compact(name);
  if (!a || !b) return 0;
  if (a === b) return spaced(typed) === spaced(name) ? 1 : 0.99;

  let best = 1 - editDistance(a, b) / Math.max(a.length, b.length);

  // Incomplete input: "chenn" is the start of "chennai".
  if (b.startsWith(a)) best = Math.max(best, 0.95);

  // Incomplete AND misspelled: "chena" vs the first five letters of "chennai".
  if (a.length >= 4 && b.length > a.length) {
    const head = b.slice(0, a.length);
    best = Math.max(best, (1 - editDistance(a, head) / a.length) * 0.92);
  }

  // Same consonants in the same order, same first letter.
  const sa = skeleton(a);
  const sb = skeleton(b);
  if (sa.length >= 3 && a[0] === b[0]) {
    if (sa === sb) best = Math.max(best, 0.84);
    else if (sa.length >= 4 && sb.startsWith(sa)) best = Math.max(best, 0.74);
  }

  return best;
};

// How a verified name relates to the typed text: 'exact', 'prefix' or null.
const matchKind = (typed, name) => {
  if (spaced(typed) && spaced(typed) === spaced(name)) return 'exact';

  const a = compact(typed);
  const b = compact(name);
  if (a && b !== a && b.startsWith(a)) return 'prefix';

  return null;
};

// Common misspellings and old / alternative names -> the name to search for.
// These are only used as search terms; results always come from the geocoders.
// Keys are compact() form (lowercase letters, no spaces).
const SPELLING_HINTS = {
  // Chennai
  chenai: ['Chennai'], chenni: ['Chennai'], chennei: ['Chennai'], chenna: ['Chennai'],
  madras: ['Chennai'],
  // Bengaluru
  banglore: ['Bengaluru'], bangalor: ['Bengaluru'], bangalore: ['Bengaluru'],
  bengalore: ['Bengaluru'], bangaluru: ['Bengaluru'], bengaluru: ['Bengaluru'],
  bengalooru: ['Bengaluru'],
  // Hyderabad
  hydrabad: ['Hyderabad'], hyderbad: ['Hyderabad'], hydarabad: ['Hyderabad'],
  haiderabad: ['Hyderabad'], hyderabadh: ['Hyderabad'],
  // Mumbai
  mumbay: ['Mumbai'], mumbei: ['Mumbai'], mombai: ['Mumbai'], bombay: ['Mumbai'],
  // Kolkata
  kolkatta: ['Kolkata'], kolkota: ['Kolkata'], culcutta: ['Kolkata'], calcutta: ['Kolkata'],
  // Other renamed / commonly misspelt Indian cities
  poona: ['Pune'], puna: ['Pune'],
  trivandrum: ['Thiruvananthapuram'],
  cochin: ['Kochi'],
  mysore: ['Mysuru'],
  vizag: ['Visakhapatnam'], vishakapatnam: ['Visakhapatnam'], vishakhapatnam: ['Visakhapatnam'],
  baroda: ['Vadodara'],
  benares: ['Varanasi'], banaras: ['Varanasi'],
  gurgaon: ['Gurugram'],
  pondicherry: ['Puducherry'],
  trichy: ['Tiruchirappalli'],
  tirupathi: ['Tirupati'],
  ahmedabad: ['Ahmadabad'],
  // A few well-known international ones
  saigon: ['Ho Chi Minh City'],
  peking: ['Beijing'],
  rangoon: ['Yangon'],
  bejing: ['Beijing'],
  sanfransisco: ['San Francisco'],
  washingtondc: ['Washington']
};

// Prefixes that are often typed without the following space ("Newyork").
const COMPOUND_PREFIXES = [
  'new', 'san', 'santa', 'los', 'las', 'saint', 'st', 'port', 'fort', 'mount',
  'el', 'la', 'le', 'al', 'hong', 'kuala', 'abu', 'buenos', 'rio', 'sao', 'tel',
  'cape', 'ho', 'addis', 'dar', 'kansas', 'salt', 'sri', 'puerto', 'costa'
];

/**
 * Names worth searching for besides what the user typed (known misspellings,
 * renamed cities). Skips hints that are just the typed text with spaces added.
 */
const hintTargets = (query) => {
  const key = compact(query);
  const found = new Set();

  for (const [hint, targets] of Object.entries(SPELLING_HINTS)) {
    // Exact, or an unfinished version of a hint ("banglo" -> "banglore").
    if (hint === key || (key.length >= 5 && hint.startsWith(key))) {
      targets.forEach((target) => found.add(target));
    }
  }

  return [...found].filter((target) => compact(target) !== key).slice(0, 2);
};

/**
 * Extra search terms for a query the providers did not match well:
 * a re-spaced version ("newyork" -> "new york") and a shortened start
 * ("chenai" -> "chen"), which still reaches the right city when the typo is late.
 */
const fallbackQueries = (query) => {
  const text = normalise(query);
  const flat = compact(query);
  const variants = [];

  if (!text.includes(' ')) {
    for (const prefix of COMPOUND_PREFIXES) {
      if (flat.startsWith(prefix) && flat.length - prefix.length >= 3) {
        variants.push({ query: `${prefix} ${flat.slice(prefix.length)}`, prefixOnly: false });
        break;
      }
    }
  }

  if (flat.length >= 5) {
    const keep = Math.max(3, Math.ceil(flat.length * 0.6));
    variants.push({ query: flat.slice(0, keep), prefixOnly: true });
  }

  return variants;
};

module.exports = {
  normalise,
  compact,
  spaced,
  skeleton,
  editDistance,
  similarityScore,
  matchKind,
  hintTargets,
  fallbackQueries,
  SIMILAR_MIN
};
