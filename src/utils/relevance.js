// Client-side relevance ranking shared by the exercise and food search wrappers.
// Both APIs return matches in their own order (insertion / API-internal), so a
// query like "press" or "apple" surfaces results arbitrarily. This re-orders a
// result list by how closely each item's name matches the query — exact match
// first, then prefix, then whole-word, then loose substring — without any extra
// network calls. Pure function: no DOM, no I/O.

const SCORE = {
  EXACT: 5,
  PREFIX: 4,
  WORD: 3,
  SUBSTRING: 2,
  ALL_TOKENS: 1, // every query word appears, but not contiguously
  NONE: 0,
};

// How well does `text` match `query`? Both are lowercased before calling.
function matchScore(text, query) {
  if (text === query) return SCORE.EXACT;
  if (text.startsWith(query)) return SCORE.PREFIX;
  // Whole-word match anywhere, e.g. "leg" in "single leg press"
  if (new RegExp(`\\b${escapeRegExp(query)}\\b`).test(text)) return SCORE.WORD;
  if (text.includes(query)) return SCORE.SUBSTRING;
  // Multi-word fallback: USDA descriptions reorder terms ("Chicken, …,
  // breast, …"), so "chicken breast" never appears contiguously. Keep the
  // result if every query word is present somewhere.
  const tokens = query.split(/\s+/).filter(Boolean);
  if (tokens.length > 1 && tokens.every((t) => text.includes(t))) {
    return SCORE.ALL_TOKENS;
  }
  return SCORE.NONE;
}

function escapeRegExp(str) {
  return str.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

/**
 * Return a new array sorted by relevance to `query` (best first). Items that
 * don't match at all are dropped. Stable for equal scores, tie-broken by the
 * shorter name (a shorter name containing the query is usually the closer hit).
 *
 * @param {Array} items  - the result list to rank
 * @param {string} query - the user's raw search text
 * @param {(item: any) => string} keyFn - reads the string to match (defaults to .name)
 */
export function sortByRelevance(items, query, keyFn = (item) => item.name) {
  const q = query.trim().toLowerCase();
  if (q.length === 0) return [...items];

  return items
    .map((item) => {
      const text = String(keyFn(item) ?? "").toLowerCase();
      return { item, score: matchScore(text, q), length: text.length };
    })
    .filter((entry) => entry.score > SCORE.NONE)
    .sort((a, b) => b.score - a.score || a.length - b.length)
    .map((entry) => entry.item);
}
