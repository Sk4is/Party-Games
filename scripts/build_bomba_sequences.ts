/**
 * Builds and validates the curated Spanish syllable / letter-combination bank
 * for EL JUEGO DE LA BOMBA (/src/data/sequencesData.json).
 *
 * Every kept combination must:
 * 1. Be a natural, recognizable Spanish 2- or 3-letter sequence (no W, K, or
 *    unpronounceable consonant/vowel clusters like BTI, IRN, OSL, ERZ, NNI, XUA).
 * 2. Match abundant REAL words in `an-array-of-spanish-words` (the exact 636k
 *    dictionary used by `server/wordValidator.ts`).
 * 3. Match abundant COMMON everyday Spanish words harvested from string literals
 *    across FAM2PLAY's curated Spanish datasets (never relying on one obscure term).
 */

import fs from 'node:fs';
import path from 'node:path';
import spanishWordsRaw from 'an-array-of-spanish-words';

interface ValidatedSequence {
  sequence: string;
  difficulty: 'EASY' | 'NORMAL' | 'HARD';
  wordCount: number;
  commonWordCount: number;
  examples: string[];
}

const dictWords: string[] = (spanishWordsRaw as any).default || spanishWordsRaw;
const dictSet = new Set<string>(dictWords);

const norm = (s: string) =>
  s
    .toLowerCase()
    .trim()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');

// Build a clean everyday Spanish corpus from string literals inside src/data/
// (skipping code identifiers and sequencesData.json).
const STOP_ENGLISH = new Set([
  'set', 'has', 'was', 'are', 'the', 'and', 'for', 'not', 'but', 'all', 'can',
  'her', 'one', 'our', 'out', 'day', 'get', 'him', 'his', 'how', 'man', 'new',
  'now', 'old', 'see', 'two', 'way', 'who', 'boy', 'did', 'its', 'let', 'put',
  'say', 'she', 'too', 'use', 'active', 'record', 'lobby', 'final', 'false',
  'true', 'null', 'none', 'mode', 'type', 'data', 'list', 'name', 'time', 'game',
  'item', 'line', 'size', 'plan', 'part', 'real', 'base', 'side', 'open', 'auto',
  'meta', 'host', 'menu', 'icon', 'play', 'stop', 'next', 'back', 'home', 'test',
  'easy', 'hard', 'normal', 'mixed', 'local', 'online', 'total', 'error', 'valid',
  'score', 'round', 'phase', 'board', 'color', 'label', 'value', 'index', 'count',
  'short', 'large', 'small', 'modal', 'panel', 'alert', 'radio', 'range', 'reset',
  'media', 'audio', 'video', 'image', 'actor', 'cable', 'canal', 'metal', 'hotel',
]);

// Keep known valid Spanish words that overlap with English spellings (like actor, color, hotel, canal, metal, cable, final, local, normal, radio, video, audio, media, base, real, mode->no)
const SPANISH_KEEP = new Set([
  'actor', 'cable', 'canal', 'metal', 'hotel', 'color', 'final', 'local',
  'normal', 'radio', 'video', 'audio', 'media', 'base', 'real', 'total', 'error',
  'plan', 'idea', 'agua', 'casa', 'mesa', 'pato', 'gato', 'perro', 'sol', 'sal',
  'mar', 'pan', 'luz', 'voz', 'pez', 'rey', 'ley', 'oso', 'ola', 'ojo', 'oro',
  'par', 'pie', 'rio', 'sur', 'tio', 'tia', 'uno', 'una', 'uva', 'fin', 'mal',
  'mas', 'mes', 'mil', 'paz', 'red', 'sed', 'tan', 'ten', 'tos', 'ver', 'via',
  'van', 'vez', 'voz', 'zar', 'dos', 'gas', 'hoy', 'ida', 'ira', 'las', 'los',
  'mio', 'mia', 'muy', 'nos', 'por', 'que', 'san', 'ser', 'sin', 'son', 'sus',
  'tal', 'tus', 'con', 'del', 'dia', 'esa', 'ese', 'eso', 'fue', 'hay', 'les',
]);

const commonWords = new Set<string>();
const wordFrequency = new Map<string, number>();

function harvestStringLiterals(dir: string) {
  for (const ent of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, ent.name);
    if (ent.isDirectory()) {
      harvestStringLiterals(full);
    } else if (/\.(ts|json)$/.test(ent.name) && !ent.name.includes('sequencesData')) {
      const content = fs.readFileSync(full, 'utf8');
      // Match single-quoted or double-quoted strings only (ignores TS code tokens)
      const strRe = /'([^'\\\n]{3,200})'|"([^"\\\n]{3,200})"/g;
      let m: RegExpExecArray | null;
      while ((m = strRe.exec(content)) !== null) {
        const s = m[1] || m[2] || '';
        // Skip likely code/url/hex/id tokens
        if (/[:/\\_#@=\d]/.test(s)) continue;
        const words = s.match(/[a-záéíóúüñA-ZÁÉÍÓÚÜÑ]{3,16}/g) || [];
        for (const raw of words) {
          const w = norm(raw);
          if (w.length < 3 || !/^[a-zñ]+$/.test(w)) continue;
          if (STOP_ENGLISH.has(w) && !SPANISH_KEEP.has(w)) continue;
          if (!dictSet.has(w)) continue;
          commonWords.add(w);
          wordFrequency.set(w, (wordFrequency.get(w) || 0) + 1);
        }
      }
    }
  }
}

harvestStringLiterals('src/data');

// Build curated candidate pool of natural Spanish 2- and 3-letter combinations
const candidateSet = new Set<string>();
const add = (...list: string[]) => {
  for (const s of list) {
    const up = s.trim().toUpperCase();
    if (up.length >= 2 && up.length <= 3) candidateSet.add(up);
  }
};

// 1. Classic Spanish CV syllables (high playability)
const consonants = ['B', 'C', 'D', 'F', 'G', 'H', 'J', 'L', 'M', 'N', 'Ñ', 'P', 'R', 'S', 'T', 'V', 'Y', 'Z'];
const vowels = ['A', 'E', 'I', 'O', 'U'];
for (const c of consonants) {
  for (const v of vowels) {
    add(c + v);
  }
}

// 2. Common Spanish VC syllables & everyday consonant digraphs / clusters
for (const v of vowels) {
  for (const c of ['B', 'C', 'D', 'F', 'G', 'L', 'M', 'N', 'P', 'R', 'S', 'T', 'Z']) {
    add(v + c);
  }
}
add(
  'CH', 'LL', 'RR', 'QU', 'GU', 'BR', 'BL', 'CL', 'CR', 'DR', 'FL', 'FR',
  'GL', 'GR', 'PL', 'PR', 'TR', 'NT', 'ND', 'MP', 'MB', 'NC', 'NG', 'NS',
  'ST', 'SP', 'SC', 'EX', 'AX', 'OX',
  'AI', 'AU', 'EI', 'EU', 'IA', 'IE', 'IO', 'IU', 'OA', 'OE', 'OI', 'UA', 'UE', 'UI', 'UO'
);

// 3. Common 3-letter Spanish blends (CCV)
const blends = ['BL', 'BR', 'CL', 'CR', 'DR', 'FL', 'FR', 'GL', 'GR', 'PL', 'PR', 'TR', 'CH', 'LL', 'RR'];
for (const b of blends) {
  for (const v of vowels) {
    add(b + v);
  }
}
add('GUA', 'GUE', 'GUI', 'GUO', 'QUE', 'QUI', 'QUA');

// 4. High-frequency Spanish CVC & VCV & VCC chunks and endings
const commonOnsets = ['B', 'C', 'D', 'F', 'G', 'J', 'L', 'M', 'N', 'P', 'R', 'S', 'T', 'V'];
const commonCodas = ['N', 'R', 'S', 'L', 'D', 'T', 'Z', 'M'];
for (const o of commonOnsets) {
  for (const v of vowels) {
    for (const cd of commonCodas) {
      add(o + v + cd);
    }
  }
}

// Common suffixes & internal chunks
add(
  'ADO', 'ADA', 'IDO', 'IDA', 'UDO', 'UDA', 'EDO', 'EDA',
  'AND', 'END', 'IND', 'OND', 'UND', 'ANT', 'ENT', 'INT', 'ONT', 'UNT',
  'ART', 'ERT', 'ORT', 'URT', 'ARM', 'ERM', 'ORM', 'ARN', 'ERN', 'ORN',
  'ARS', 'ERS', 'ORS', 'AST', 'EST', 'IST', 'OST', 'UST',
  'AMP', 'EMP', 'IMP', 'OMP', 'AMB', 'EMB', 'OMB',
  'ANC', 'ENC', 'INC', 'ONC', 'UNC', 'ANG', 'ENG', 'ING', 'ONG',
  'ANS', 'ENS', 'INS', 'ONS', 'ASC', 'ESC', 'ISC', 'OSC', 'ASP', 'ESP', 'ISP', 'OSP',
  'CIO', 'CIA', 'SIO', 'SIA', 'TIO', 'TIA', 'DIO', 'DIA', 'LIO', 'LIA',
  'MIO', 'MIA', 'NIO', 'NIA', 'PIO', 'PIA', 'RIO', 'RIA', 'VIO', 'VIA',
  'ION', 'IAN', 'IEN', 'IER', 'IES', 'UAL', 'UEL', 'UER', 'UES', 'UEN',
  'CUE', 'CUA', 'PUE', 'PUA', 'MUE', 'BUE', 'FUE', 'GUE', 'LUE', 'NUE', 'RUE', 'SUE', 'TUE', 'VUE', 'JUE',
  'DIE', 'CIE', 'FIE', 'LIE', 'MIE', 'NIE', 'PIE', 'RIE', 'SIE', 'TIE', 'VIE', 'BIE',
  'NDO', 'NDA', 'NTE', 'NTA', 'NTO', 'RTO', 'RTA', 'RTE', 'STO', 'STA', 'STE',
  'STR', 'NTR', 'MBR', 'MPL', 'MPR', 'LTA', 'LTO', 'LTE', 'RDO', 'RDA', 'RDE',
  'NZA', 'NZO', 'IZA', 'IZO', 'EZA', 'OZO', 'ZON', 'ZOR',
  'ALA', 'ALE', 'ALI', 'ALO', 'AMA', 'AME', 'AMI', 'AMO', 'ANA', 'ANE', 'ANI', 'ANO',
  'APA', 'APE', 'API', 'APO', 'ARA', 'ARE', 'ARI', 'ARO', 'ASA', 'ASE', 'ASI', 'ASO',
  'ATA', 'ATE', 'ATI', 'ATO', 'ACA', 'ACE', 'ACI', 'ACO', 'AGA', 'AGE', 'AGO',
  'ELA', 'ELE', 'ELI', 'ELO', 'ENA', 'ENE', 'ENI', 'ENO', 'ERA', 'ERE', 'ERI', 'ERO',
  'ESA', 'ESE', 'ESI', 'ESO', 'ETA', 'ETE', 'ETI', 'ETO', 'ICA', 'ICE', 'ICO',
  'ILA', 'ILE', 'ILO', 'INA', 'INE', 'INO', 'IRA', 'IRE', 'IRO', 'ISA', 'ISE', 'ISO',
  'ITA', 'ITE', 'ITO', 'OLA', 'OLE', 'OLO', 'OMA', 'OME', 'OMO', 'ONA', 'ONE', 'ONO',
  'ORA', 'ORE', 'ORO', 'OSA', 'OSE', 'OSO', 'OTA', 'OTE', 'OTO', 'OCA', 'OCO',
  'ULA', 'ULE', 'ULO', 'UMA', 'UME', 'UMO', 'UNA', 'UNE', 'UNO', 'URA', 'URE', 'URO',
  'USA', 'USE', 'USO', 'UTA', 'UTE', 'UTO', 'UCA', 'UCO',
  'ABA', 'ABE', 'ABO', 'IBA', 'IBO', 'OBA', 'OBO', 'EBA', 'EBO',
  'ACT', 'ECT', 'ICT', 'OCT', 'ADE', 'IDE', 'ODE', 'UDE',
  'AGE', 'IGE', 'OGE', 'AJE', 'EJE', 'OJE', 'UJE',
  'EXP', 'EXT', 'EXC', 'EXO'
);

// Explicit blocklist for sequences that feel awkward or misleading in Bomb play
const BLOCKLIST = new Set([
  'Q', 'W', 'K', 'ICT', 'UX', 'OX', 'AX', 'EXA', 'ÑU', 'ÑI', 'ÑE', 'ÑO',
  'GG', 'BB', 'DD', 'FF', 'MM', 'NN', 'PP', 'SS', 'TT', 'ZZ',
  'CUN', 'PUT', 'FOT', 'JOD', 'MEJ', // avoid awkward fragments
  'Y', 'YE', 'YO', 'YI', 'YU', 'YA', // keep only if very rich — let threshold decide
]);
// Allow YA, YE, YO, ÑO, ÑA if they pass common-word thresholds cleanly
['YA', 'YE', 'YO', 'ÑA', 'ÑO'].forEach((s) => BLOCKLIST.delete(s));

// Reject awkward orthography: 3 identical chars, W/K, Q not followed by U, foreign clusters
function isOrthographicallyClean(seq: string): boolean {
  if (seq.length < 2 || seq.length > 3) return false;
  if (/[WK]/.test(seq)) return false;
  if (/Q(?!U)/.test(seq)) return false;
  if (/([A-ZÑ])\1\1/.test(seq)) return false;
  if (BLOCKLIST.has(seq)) return false;
  // Ban rare X combinations (only allow EX if super common)
  if (seq.includes('X') && seq !== 'EX') return false;
  return true;
}

const commonList = Array.from(commonWords).sort((a, b) => {
  const fb = wordFrequency.get(b) || 0;
  const fa = wordFrequency.get(a) || 0;
  if (fb !== fa) return fb - fa;
  return a.length - b.length;
});

// Pre-index dictionary counts for speed (scan once via 2- & 3-grams!)
console.log(`Indexando ${dictWords.length} palabras del diccionario real...`);
const dictCount = new Map<string, number>();
for (const raw of dictWords) {
  const w = raw.toUpperCase();
  const seen = new Set<string>();
  for (let i = 0; i <= w.length - 2; i++) {
    const g2 = w.slice(i, i + 2);
    if (candidateSet.has(g2) && !seen.has(g2)) {
      seen.add(g2);
      dictCount.set(g2, (dictCount.get(g2) || 0) + 1);
    }
    if (i <= w.length - 3) {
      const g3 = w.slice(i, i + 3);
      if (candidateSet.has(g3) && !seen.has(g3)) {
        seen.add(g3);
        dictCount.set(g3, (dictCount.get(g3) || 0) + 1);
      }
    }
  }
}

console.log(`Indexando ${commonList.length} palabras comunes cotidianas...`);
const commonCount = new Map<string, number>();
const commonExamples = new Map<string, string[]>();
for (const raw of commonList) {
  const w = raw.toUpperCase();
  const seen = new Set<string>();
  for (let i = 0; i <= w.length - 2; i++) {
    const g2 = w.slice(i, i + 2);
    if (candidateSet.has(g2) && !seen.has(g2)) {
      seen.add(g2);
      commonCount.set(g2, (commonCount.get(g2) || 0) + 1);
      if (raw.length >= 4) {
        const arr = commonExamples.get(g2) || [];
        if (arr.length < 5) {
          arr.push(raw);
          commonExamples.set(g2, arr);
        }
      }
    }
    if (i <= w.length - 3) {
      const g3 = w.slice(i, i + 3);
      if (candidateSet.has(g3) && !seen.has(g3)) {
        seen.add(g3);
        commonCount.set(g3, (commonCount.get(g3) || 0) + 1);
        if (raw.length >= 4) {
          const arr = commonExamples.get(g3) || [];
          if (arr.length < 5) {
            arr.push(raw);
            commonExamples.set(g3, arr);
          }
        }
      }
    }
  }
}

// Strict thresholds ensuring EVERY kept combination is genuinely usable by an average Spanish speaker!
const MIN_DICT_WORDS = 400;
const MIN_COMMON_WORDS = 25;

const validated: ValidatedSequence[] = [];
for (const seq of Array.from(candidateSet).sort()) {
  if (!isOrthographicallyClean(seq)) continue;
  const dc = dictCount.get(seq) || 0;
  const cc = commonCount.get(seq) || 0;
  const ex = commonExamples.get(seq) || [];
  if (dc < MIN_DICT_WORDS || cc < MIN_COMMON_WORDS || ex.length < 5) continue;

  // Balance difficulty strictly by COMMON everyday word richness (not obscure dict count)
  let difficulty: 'EASY' | 'NORMAL' | 'HARD';
  if (cc >= 160 && dc >= 4000) {
    difficulty = 'EASY';
  } else if (cc >= 55 && dc >= 1200) {
    difficulty = 'NORMAL';
  } else {
    difficulty = 'HARD';
  }

  validated.push({
    sequence: seq,
    difficulty,
    wordCount: dc,
    commonWordCount: cc,
    examples: ex,
  });
}

// Sort by difficulty then commonWordCount descending for neat inspection
const diffRank = { EASY: 0, NORMAL: 1, HARD: 2 };
validated.sort((a, b) => {
  if (diffRank[a.difficulty] !== diffRank[b.difficulty]) {
    return diffRank[a.difficulty] - diffRank[b.difficulty];
  }
  return b.commonWordCount - a.commonWordCount;
});

const easy = validated.filter((s) => s.difficulty === 'EASY');
const normal = validated.filter((s) => s.difficulty === 'NORMAL');
const hard = validated.filter((s) => s.difficulty === 'HARD');

console.log(`\nTotal validated combinations: ${validated.length}`);
console.log(`  EASY:   ${easy.length}`);
console.log(`  NORMAL: ${normal.length}`);
console.log(`  HARD:   ${hard.length}`);
console.log('\nSample EASY:', easy.slice(0, 15).map((s) => `${s.sequence}(${s.commonWordCount})`).join(', '));
console.log('Sample NORMAL:', normal.slice(0, 15).map((s) => `${s.sequence}(${s.commonWordCount})`).join(', '));
console.log('Sample HARD:', hard.slice(0, 15).map((s) => `${s.sequence}(${s.commonWordCount})`).join(', '));
console.log('Lowest commonWordCount:', validated.slice(-15).map((s) => `${s.sequence}(c:${s.commonWordCount},d:${s.wordCount})`).join(', '));

// Verify illustrative examples requested by user are all present
for (const req of ['MA', 'PA', 'CA', 'TO', 'RE', 'LA', 'SA', 'PE', 'CO', 'RA', 'TA', 'ME']) {
  if (!validated.some((v) => v.sequence === req)) {
    throw new Error(`Missing required example sequence: ${req}`);
  }
}

// Verify old terrible sequences are completely gone
for (const bad of ['ANN', 'ELS', 'AEL', 'NOZ', 'OU', 'IRS', 'XUA', 'IRN', 'BTI', 'OSL', 'DY', 'NNI', 'TS', 'EVU', 'IRV', 'ERZ', 'ONN', 'OIS', 'ORZ', 'ICT', 'SFR', 'ONL', 'UCC', 'ASH', 'TLE', 'EPC', 'OOP']) {
  if (validated.some((v) => v.sequence === bad)) {
    throw new Error(`Bad sequence leaked into validated bank: ${bad}`);
  }
}

fs.writeFileSync('src/data/sequencesData.json', JSON.stringify(validated, null, 2) + '\n', 'utf8');
console.log('\nWrote src/data/sequencesData.json successfully!');
