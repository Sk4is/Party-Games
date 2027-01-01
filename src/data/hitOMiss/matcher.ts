import { HomSongMetadata } from '../../types/hitOMiss';

const LEADING_ARTICLES = /^(the|a|an|el|la|los|las|un|una|unos|unas)\s+/i;

/**
 * Normalizes a song title or artist string for fair, deterministic comparison.
 * - Case-insensitive
 * - Accent/diacritic insensitive (NFD)
 * - Strips punctuation, apostrophes, quotes, brackets, hyphens -> spaces
 * - Collapses whitespace
 */
export function normalizeMusicText(raw: string): string {
  if (!raw || typeof raw !== 'string') return '';
  return raw
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/&/g, ' and ')
    .replace(/\bft\.?\b|\bfeat\.?\b|\bfeaturing\b|\bwith\b/g, ' feat ')
    .replace(/\bpt\.?\b/g, ' part ')
    .replace(/\bno\.?\b/g, ' number ')
    .replace(/\bvol\.?\b/g, ' volume ')
    .replace(/\bdr\.?\b/g, ' doctor ')
    .replace(/\bmr\.?\b/g, ' mister ')
    .replace(/\bms\.?\b/g, ' miss ')
    .replace(/['’`´“”".,!?;:()[\]{}/\\|_+=~*@#$%^<>-]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function stripLeadingArticle(normalized: string): string {
  return normalized.replace(LEADING_ARTICLES, '').trim();
}

export function stripParentheticalSuffix(raw: string): string {
  return raw.replace(/\s*\([^)]*\)\s*/g, ' ').replace(/\s*\[[^\]]*\]\s*/g, ' ').trim();
}

/**
 * Damerau-Levenshtein distance (handles insertions, deletions, substitutions,
 * and adjacent character transpositions).
 */
export function damerauLevenshtein(a: string, b: string): number {
  const m = a.length;
  const n = b.length;
  if (m === 0) return n;
  if (n === 0) return m;

  const dp: number[][] = Array.from({ length: m + 1 }, () => new Array<number>(n + 1).fill(0));
  for (let i = 0; i <= m; i += 1) dp[i][0] = i;
  for (let j = 0; j <= n; j += 1) dp[0][j] = j;

  for (let i = 1; i <= m; i += 1) {
    for (let j = 1; j <= n; j += 1) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      dp[i][j] = Math.min(
        dp[i - 1][j] + 1,
        dp[i][j - 1] + 1,
        dp[i - 1][j - 1] + cost
      );
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) {
        dp[i][j] = Math.min(dp[i][j], dp[i - 2][j - 2] + 1);
      }
    }
  }
  return dp[m][n];
}

/**
 * Conservative typo tolerance designed to avoid false positives on short titles
 * and unrelated songs.
 */
function maxAllowedTypoDistance(targetLen: number): number {
  if (targetLen <= 3) return 0; // Exact only for 1-3 char titles/names like "U2", "Sia", "BTS", "APT"
  if (targetLen <= 6) return 1; // 1 edit for 4-6 chars ("Lust" != "Last" handled below via strict guard)
  if (targetLen <= 12) return 1; // 1 edit for medium strings (single typo/transposition)
  if (targetLen <= 20) return 2; // Up to 2 edits for longer strings
  return 3; // Up to 3 edits for very long strings
}

/**
 * Checks whether a single short word guess could be an unrelated real word
 * (prevents false positives like "last" -> "lust" or "love" -> "live").
 */
function isSafeTypoMatch(guess: string, target: string): boolean {
  if (guess === target) return true;
  if (!guess || !target) return false;

  // Reject huge length differences immediately
  const lenDiff = Math.abs(guess.length - target.length);
  const maxAllowed = maxAllowedTypoDistance(target.length);
  if (maxAllowed === 0 || lenDiff > maxAllowed) return false;

  // For short single words (<= 5 chars), only allow transposition or extra/missing 1 char
  // (avoid substituting a completely different vowel/consonant like "lust" vs "last" or "one" vs "two")
  const dist = damerauLevenshtein(guess, target);
  if (dist > maxAllowed) return false;

  if (target.length <= 5 && !target.includes(' ')) {
    if (guess.length === target.length) {
      // Check if it's purely an adjacent transposition
      let diffs = 0;
      for (let i = 0; i < target.length; i += 1) {
        if (guess[i] !== target[i]) diffs += 1;
      }
      if (diffs === 1) return false; // e.g. "last" vs "lust" or "halo" vs "hero" -> reject
    }
    return dist <= 1;
  }

  // Relative similarity floor (at least 80% similar)
  const maxLen = Math.max(guess.length, target.length);
  return 1 - dist / maxLen >= 0.8;
}

export interface HomCandidateMatchResult {
  matched: boolean;
  matchedByTypo: boolean;
  matchedCandidate: string | null;
}

function matchAgainstCandidates(rawGuess: string, candidates: string[]): HomCandidateMatchResult {
  const normalizedGuess = normalizeMusicText(rawGuess);
  if (!normalizedGuess) {
    return { matched: false, matchedByTypo: false, matchedCandidate: null };
  }
  const guessNoArticle = stripLeadingArticle(normalizedGuess);
  const guessCompact = normalizedGuess.replace(/\s+/g, '');
  const guessNoArtCompact = guessNoArticle.replace(/\s+/g, '');

  const normalizedCandidates = Array.from(
    new Set(
      candidates
        .flatMap((c) => {
          const stripped = stripParentheticalSuffix(c);
          const full = normalizeMusicText(c);
          const short = normalizeMusicText(stripped);
          return [full, stripLeadingArticle(full), short, stripLeadingArticle(short)];
        })
        .filter(Boolean)
    )
  );

  // Pass 1: exact normalized match (with/without leading article or spaces)
  for (const cand of normalizedCandidates) {
    if (normalizedGuess === cand || (guessNoArticle && guessNoArticle === cand)) {
      return { matched: true, matchedByTypo: false, matchedCandidate: cand };
    }
    const candCompact = cand.replace(/\s+/g, '');
    if (
      candCompact.length >= 4 &&
      (guessCompact === candCompact || (guessNoArtCompact && guessNoArtCompact === candCompact))
    ) {
      return { matched: true, matchedByTypo: false, matchedCandidate: cand };
    }
  }

  // Pass 2: conservative typo tolerance
  for (const cand of normalizedCandidates) {
    if (
      isSafeTypoMatch(normalizedGuess, cand) ||
      (guessNoArticle && guessNoArticle !== normalizedGuess && isSafeTypoMatch(guessNoArticle, cand))
    ) {
      return { matched: true, matchedByTypo: true, matchedCandidate: cand };
    }
  }

  return { matched: false, matchedByTypo: false, matchedCandidate: null };
}

/**
 * Validates a player's title guess independently against the official title,
 * parenthetical-stripped form, and curated aliases.
 */
export function matchSongTitle(rawGuess: string, song: HomSongMetadata): HomCandidateMatchResult {
  if (!rawGuess || !rawGuess.trim()) {
    return { matched: false, matchedByTypo: false, matchedCandidate: null };
  }
  const candidates = [song.title, ...song.titleAliases];
  return matchAgainstCandidates(rawGuess, candidates);
}

/**
 * Validates a player's artist guess independently against the main artist,
 * curated aliases, and clearly defined featured-artist acceptance:
 * - Main artist alone -> ACCEPTED
 * - Official artist alias -> ACCEPTED
 * - "Main artist feat. Featured" -> ACCEPTED
 * - Exact featured artist alone -> ACCEPTED (when featuredCredits are listed)
 */
export function matchSongArtist(rawGuess: string, song: HomSongMetadata): HomCandidateMatchResult {
  if (!rawGuess || !rawGuess.trim()) {
    return { matched: false, matchedByTypo: false, matchedCandidate: null };
  }

  const candidates: string[] = [
    song.artist,
    ...song.artistAliases,
    ...song.featuredArtists,
  ];

  // Add combined "main feat featured" forms
  for (const feat of song.featuredArtists) {
    candidates.push(`${song.artist} ${feat}`);
    candidates.push(`${song.artist} feat ${feat}`);
  }
  if (song.featuredArtists.length > 0) {
    candidates.push(`${song.artist} ${song.featuredArtists.join(' ')}`);
  }

  // Also strip "feat ..." suffix from user input so "DJ Snake feat Bipolar Sunshine" or "DJ Snake ft. someone" checks cleanly
  const direct = matchAgainstCandidates(rawGuess, candidates);
  if (direct.matched) return direct;

  // Handle "artist & featured" / "artist feat. featured" where the player enters the main artist plus a valid feature
  const splitParts = normalizeMusicText(rawGuess)
    .split(/\s+(?:feat|and|y|x)\s+/)
    .map((p) => p.trim())
    .filter((p) => p.length >= 2);

  if (splitParts.length >= 2) {
    const validArtistSet = [song.artist, ...song.artistAliases, ...song.featuredArtists];
    const allRecognized = splitParts.every((part) => matchAgainstCandidates(part, validArtistSet).matched);
    if (allRecognized) {
      return { matched: true, matchedByTypo: false, matchedCandidate: song.artist };
    }
  }

  return { matched: false, matchedByTypo: false, matchedCandidate: null };
}
