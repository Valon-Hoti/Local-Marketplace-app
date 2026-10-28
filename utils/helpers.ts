import { Platform } from 'react-native';
import { Listing } from '../types/marketplace';
import { MONTHS_SQ, DAYS_SQ } from '../constants/theme';

export const getListingImages = (listing: Listing): string[] => {
  if (listing.images && Array.isArray(listing.images) && listing.images.length > 0) return listing.images;
  if (listing.image_url) return [listing.image_url];
  return [];
};

export const getSafeImageUri = (uri: string | null | undefined): string => {
  if (!uri || typeof uri !== 'string') return 'https://images.unsplash.com/photo-1550989460-0adf9ea622e2?auto=format&fit=crop&q=80&w=400';
  const trimmed = uri.trim();
  if (trimmed.startsWith('blob:') || trimmed.startsWith('blob//')) {
    return 'https://images.unsplash.com/photo-1550989460-0adf9ea622e2?auto=format&fit=crop&q=80&w=400';
  }
  if (Platform.OS === 'web' && trimmed.startsWith('file://')) {
    return 'https://images.unsplash.com/photo-1550989460-0adf9ea622e2?auto=format&fit=crop&q=80&w=400';
  }
  if (Platform.OS !== 'web' && !trimmed.startsWith('http://') && !trimmed.startsWith('https://') && !trimmed.startsWith('file://') && !trimmed.startsWith('content://') && !trimmed.startsWith('data:')) {
    return 'https://images.unsplash.com/photo-1550989460-0adf9ea622e2?auto=format&fit=crop&q=80&w=400';
  }
  return trimmed;
};

export const formatDate = (dateString?: string, t?: any): string => {
  if (!dateString) return '';
  const date = new Date(dateString);
  const now = new Date();
  const d1 = new Date(date.getFullYear(), date.getMonth(), date.getDate());
  const d2 = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const diffTime = d2.getTime() - d1.getTime();
  const diffDays = diffTime / (1000 * 60 * 60 * 24);
  if (diffDays === 0) return t?.today || 'Sot';
  if (diffDays === 1) return t?.yesterday || 'Dje';
  const months = t?.months || MONTHS_SQ;
  return `${date.getDate()} ${months[date.getMonth()]}`;
};

export const formatChatTime = (dateString?: string, t?: any): string => {
  if (!dateString) return '';
  const date = new Date(dateString);
  const now = new Date();
  const diffDays = Math.floor((now.getTime() - date.getTime()) / (1000 * 60 * 60 * 24));
  if (diffDays === 0) return date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  if (diffDays === 1) return t?.yesterday || 'Dje';
  const days = t?.days || DAYS_SQ;
  if (diffDays < 7) return days[date.getDay()];
  return `${date.getDate()}.${date.getMonth() + 1}.${date.getFullYear().toString().slice(-2)}`;
};

export const formatPhoneNumber = (value?: string | null): string => {
  if (!value) return '';
  const trimmed = value.trim();
  const hasPlus = trimmed.startsWith('+');
  const digits = value.replace(/\D/g, '').slice(0, 15);

  if (digits.length === 0) {
    return hasPlus ? '+' : '';
  }

  // Dial with 00383 -> format as +383
  if (digits.startsWith('00383')) {
    const rest = digits.slice(5);
    let formatted = '+383';
    if (rest.length > 0) formatted += ' ' + rest.slice(0, 2);
    if (rest.length > 2) formatted += ' ' + rest.slice(2, 5);
    if (rest.length > 5) formatted += ' ' + rest.slice(5, 8);
    if (rest.length > 8) formatted += ' ' + rest.slice(8);
    return formatted;
  }

  // Case 1: International format (+... or starting with 383)
  if (hasPlus || digits.startsWith('383')) {
    if (digits.startsWith('383')) {
      const rest = digits.slice(3);
      let formatted = '+383';
      if (rest.length > 0) formatted += ' ' + rest.slice(0, 2);
      if (rest.length > 2) formatted += ' ' + rest.slice(2, 5);
      if (rest.length > 5) formatted += ' ' + rest.slice(5, 8);
      if (rest.length > 8) formatted += ' ' + rest.slice(8);
      return formatted;
    } else if (digits.startsWith('355')) {
      // Albania (+355)
      const rest = digits.slice(3);
      let formatted = '+355';
      if (rest.length > 0) formatted += ' ' + rest.slice(0, 2);
      if (rest.length > 2) formatted += ' ' + rest.slice(2, 5);
      if (rest.length > 5) formatted += ' ' + rest.slice(5, 8);
      if (rest.length > 8) formatted += ' ' + rest.slice(8);
      return formatted;
    } else {
      // General international number (+XX or +XXX)
      if (digits.length <= 3) {
        return '+' + digits;
      }
      const cc = digits.slice(0, 3);
      const rest = digits.slice(3);
      let formatted = '+' + cc;
      if (rest.length > 0) formatted += ' ' + rest.slice(0, 2);
      if (rest.length > 2) formatted += ' ' + rest.slice(2, 5);
      if (rest.length > 5) formatted += ' ' + rest.slice(5, 8);
      if (rest.length > 8) formatted += ' ' + rest.slice(8);
      return formatted;
    }
  }

  // Case 2: Local format starting with '0' (e.g. 049 111 111 or 044 123 456)
  if (digits.startsWith('0')) {
    let formatted = digits.slice(0, 3);
    if (digits.length > 3) {
      formatted += ' ' + digits.slice(3, 6);
    }
    if (digits.length > 6) {
      formatted += ' ' + digits.slice(6, 9);
    }
    if (digits.length > 9) {
      formatted += ' ' + digits.slice(9);
    }
    return formatted;
  }

  // Case 3: Local format without leading '0' (e.g. 49 111 111)
  let formatted = digits.slice(0, 2);
  if (digits.length > 2) {
    formatted += ' ' + digits.slice(2, 5);
  }
  if (digits.length > 5) {
    formatted += ' ' + digits.slice(5, 8);
  }
  if (digits.length > 8) {
    formatted += ' ' + digits.slice(8);
  }
  return formatted;
};

export const formatListingPrice = (price: number | string | undefined | null, category?: string, t?: any): string => {
  const numPrice = Number(price);
  if (category === 'services') {
    if (!price || isNaN(numPrice) || numPrice === 0) {
      return '';
    }
    return `${numPrice} €`;
  }
  if (category === 'free') {
    if (!price || isNaN(numPrice) || numPrice === 0) {
      return t?.free || 'Falas';
    }
    return `${numPrice} €`;
  }
  if ((price === undefined || price === null || price === '') && isNaN(numPrice)) {
    return '';
  }
  if (numPrice === 0) {
    return '0 €';
  }
  return `${numPrice} €`;
};

// ==================== FUZZY SEARCH UTILITIES ====================

/**
 * Normalize Albanian diacritics and special characters for fuzzy comparison.
 * Maps: ë→e, ç→c, Ë→E, Ç→C, etc.
 * Also strips doubled consonants (e.g. "orrë" → "ore")
 */
export const normalizeAlbanian = (text: string): string => {
  if (!text) return '';
  return text
    .toLowerCase()
    .replace(/ë/g, 'e')
    .replace(/ç/g, 'c')
    .replace(/[àáâãäå]/g, 'a')
    .replace(/[èéêě]/g, 'e')
    .replace(/[ìíîï]/g, 'i')
    .replace(/[òóôõö]/g, 'o')
    .replace(/[ùúûü]/g, 'u')
    .replace(/[ýÿ]/g, 'y')
    .replace(/ñ/g, 'n')
    .replace(/ß/g, 'ss')
    .replace(/[''`]/g, '')
    .trim();
};

/**
 * Generate search variants for an Albanian query to handle common typos/diacritics.
 * E.g., "ore" → ["ore", "orë", "or"], "telefon" → ["telefon", "telefon"]
 * Returns unique variants to try against the database.
 */
export const generateSearchVariants = (query: string): string[] => {
  if (!query || query.trim().length === 0) return [];
  const q = query.trim().toLowerCase();
  const variants = new Set<string>();
  variants.add(q);

  // Variant 1: Replace 'e' with 'ë' in all positions
  const withDiacritics = q.replace(/e/g, 'ë');
  if (withDiacritics !== q) variants.add(withDiacritics);

  // Variant 2: Replace 'c' with 'ç'
  const withC = q.replace(/c/g, 'ç');
  if (withC !== q) variants.add(withC);

  // Variant 3: Both ë and ç
  const withBoth = q.replace(/e/g, 'ë').replace(/c/g, 'ç');
  if (withBoth !== q) variants.add(withBoth);

  // Variant 4: Remove doubled consonants (orrë → orë, llaptopp → laptop)
  const deDoubled = q.replace(/(.)\1+/g, '$1');
  if (deDoubled !== q) {
    variants.add(deDoubled);
    // Also try deDoubled with ë
    const deDoubledE = deDoubled.replace(/e/g, 'ë');
    if (deDoubledE !== deDoubled) variants.add(deDoubledE);
  }

  // Variant 5: Strip diacritics entirely (orë → ore) for reverse matching
  const stripped = normalizeAlbanian(q);
  if (stripped !== q) variants.add(stripped);

  // Variant 6: Only last 'e' → 'ë' (very common in Albanian: tavoline → tavolinë)
  const lastEIndex = q.lastIndexOf('e');
  if (lastEIndex >= 0) {
    const lastE = q.substring(0, lastEIndex) + 'ë' + q.substring(lastEIndex + 1);
    if (lastE !== q) variants.add(lastE);
  }

  return Array.from(variants);
};

/**
 * Levenshtein distance between two strings (edit distance).
 * Used for fuzzy matching of search terms.
 */
const levenshteinDistance = (a: string, b: string): number => {
  const aLen = a.length;
  const bLen = b.length;
  if (aLen === 0) return bLen;
  if (bLen === 0) return aLen;

  // Use single-row optimization for memory efficiency
  let prev = Array.from({ length: bLen + 1 }, (_, i) => i);
  let curr = new Array(bLen + 1);

  for (let i = 1; i <= aLen; i++) {
    curr[0] = i;
    for (let j = 1; j <= bLen; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      curr[j] = Math.min(
        prev[j] + 1,       // deletion
        curr[j - 1] + 1,   // insertion
        prev[j - 1] + cost  // substitution
      );
    }
    [prev, curr] = [curr, prev];
  }
  return prev[bLen];
};

/**
 * Fuzzy match a query against a candidate string.
 * Returns a score from 0 (no match) to 1 (perfect match).
 * Takes into account: normalized comparison, substring match, and edit distance.
 */
export const fuzzyMatch = (query: string, candidate: string): number => {
  if (!query || !candidate) return 0;

  const q = query.toLowerCase().trim();
  const c = candidate.toLowerCase().trim();
  if (!q || !c) return 0;

  // Exact match
  if (c === q) return 1;

  // Exact substring match
  if (c.includes(q)) return 0.95;
  if (q.includes(c)) return 0.85;

  // Normalized match (diacritics-insensitive)
  const nq = normalizeAlbanian(q);
  const nc = normalizeAlbanian(c);

  if (nc === nq) return 0.93;
  if (nc.includes(nq)) return 0.88;
  if (nq.includes(nc)) return 0.8;

  // Check starts-with on normalized
  if (nc.startsWith(nq)) return 0.9;

  // Word-level matching: check if any word in candidate matches
  const cWords = nc.split(/[\s,.\-_/]+/).filter(w => w.length >= 2);
  for (const word of cWords) {
    if (word === nq) return 0.87;
    if (word.startsWith(nq)) return 0.82;
  }

  // Levenshtein distance for short queries (typo tolerance)
  if (nq.length >= 3) {
    // Compare against normalized candidate words
    for (const word of cWords) {
      const dist = levenshteinDistance(nq, word);
      const maxLen = Math.max(nq.length, word.length);
      const similarity = 1 - dist / maxLen;
      // Allow up to 2 edits for words >= 4 chars, 1 edit for 3 chars
      const threshold = nq.length >= 4 ? 0.6 : 0.65;
      if (similarity >= threshold) return similarity * 0.75;
    }

    // Also compare full normalized strings
    const fullDist = levenshteinDistance(nq, nc);
    const fullMaxLen = Math.max(nq.length, nc.length);
    const fullSimilarity = 1 - fullDist / fullMaxLen;
    if (fullSimilarity >= 0.65) return fullSimilarity * 0.7;
  }

  return 0;
};
