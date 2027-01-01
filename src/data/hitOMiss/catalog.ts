import {
  HOM_DECADES,
  HOM_EXCERPT_MAX_SECONDS,
  HomArtworkRef,
  HomAudioCatalogStatus,
  HomCompactSongTuple,
  HomDecadeId,
  HomSongMetadata,
} from '../../types/hitOMiss';
import { SONGS_1980S } from './songs1980s';
import { SONGS_1990S } from './songs1990s';
import { SONGS_2000S } from './songs2000s';
import { SONGS_2010S } from './songs2010s';
import { SONGS_2020S } from './songs2020s';

const DECADE_PALETTES: Record<HomDecadeId, Array<[string, string]>> = {
  '1980s': [
    ['#4c1d95', '#db2777'],
    ['#1e1b4b', '#0891b2'],
    ['#312e81', '#e11d48'],
    ['#581c87', '#0284c7'],
  ],
  '1990s': [
    ['#0f172a', '#7c3aed'],
    ['#164e63', '#4338ca'],
    ['#3b0764', '#06b6d4'],
    ['#1e293b', '#ec4899'],
  ],
  '2000s': [
    ['#1e1b4b', '#0ea5e9'],
    ['#4a044e', '#8b5cf6'],
    ['#0c4a6e', '#a855f7'],
    ['#312e81', '#14b8a6'],
  ],
  '2010s': [
    ['#2e1065', '#22d3ee'],
    ['#172554', '#c026d3'],
    ['#3b0764', '#38bdf8'],
    ['#1e1b4b', '#f43f5e'],
  ],
  '2020s': [
    ['#0f172a', '#22d3ee'],
    ['#3b0764', '#a855f7'],
    ['#1e1b4b', '#ec4899'],
    ['#083344', '#8b5cf6'],
  ],
};

function slugifyIdPart(input: string): string {
  return input
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 32);
}

function hashSeed(input: string): number {
  let h = 2166136261;
  for (let i = 0; i < input.length; i += 1) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return Math.abs(h);
}

function buildArtworkFallback(decade: HomDecadeId, title: string, artist: string): HomArtworkRef {
  const paletteList = DECADE_PALETTES[decade];
  const idx = hashSeed(`${artist}::${title}`) % paletteList.length;
  const [accentFrom, accentTo] = paletteList[idx];
  const cleanTitle = title.replace(/[^a-zA-Z0-9áéíóúÁÉÍÓÚñÑ]/g, '');
  const motif = (cleanTitle.slice(0, 2) || 'HM').toUpperCase();
  return {
    url: null,
    source: 'generated_cover',
    accentFrom,
    accentTo,
    motif,
  };
}

function expandDecade(decade: HomDecadeId, tuples: HomCompactSongTuple[]): HomSongMetadata[] {
  const seenIds = new Set<string>();
  return tuples.map((tuple, index) => {
    const [
      title,
      artist,
      year,
      genre,
      country,
      excerptStartRaw,
      featuredArtists = [],
      titleAliases = [],
      artistAliases = [],
      albumRef,
    ] = tuple;

    const baseId = `hom-${decade}-${slugifyIdPart(artist)}-${slugifyIdPart(title)}`;
    let id = baseId;
    if (seenIds.has(id)) {
      id = `${baseId}-${index + 1}`;
    }
    seenIds.add(id);

    const safeStart = Math.max(8, Math.min(180, Math.round(excerptStartRaw)));
    const safeEnd = safeStart + HOM_EXCERPT_MAX_SECONDS;

    return {
      id,
      title,
      artist,
      featuredArtists,
      year,
      decade,
      genre,
      country,
      titleAliases,
      artistAliases,
      artwork: buildArtworkFallback(decade, title, artist),
      playbackSource: null,
      playbackAvailability: 'REQUIRES_AUTHORIZED_SOURCE',
      excerptStartSec: safeStart,
      excerptEndSec: safeEnd,
      albumRef,
    };
  });
}

/**
 * Complete metadata-only catalog (600 distinct real songs across 1980–2026).
 * Strictly separated from verified playable audio catalog.
 * No fabricated audio URLs are included.
 */
export const HOM_METADATA_CATALOG: HomSongMetadata[] = [
  ...expandDecade('1980s', SONGS_1980S),
  ...expandDecade('1990s', SONGS_1990S),
  ...expandDecade('2000s', SONGS_2000S),
  ...expandDecade('2010s', SONGS_2010S),
  ...expandDecade('2020s', SONGS_2020S),
];

export const HOM_METADATA_BY_ID: ReadonlyMap<string, HomSongMetadata> = new Map(
  HOM_METADATA_CATALOG.map((song) => [song.id, song])
);

export function countSongsByDecade(songs: HomSongMetadata[]): Record<HomDecadeId, number> {
  const counts: Record<HomDecadeId, number> = {
    '1980s': 0,
    '1990s': 0,
    '2000s': 0,
    '2010s': 0,
    '2020s': 0,
  };
  for (const song of songs) {
    counts[song.decade] += 1;
  }
  return counts;
}

export function buildDefaultCatalogStatus(): HomAudioCatalogStatus {
  const byDecadeMetadata = countSongsByDecade(HOM_METADATA_CATALOG);
  const total = HOM_METADATA_CATALOG.length;
  return {
    totalMetadataSongs: total,
    playableSongsCount: 0,
    commercialMetadataSongsCount: total,
    commercialPlayableCount: 0,
    freePlayableCatalogCount: 0,
    unavailableSongsCount: total,
    byDecadeMetadata,
    byDecadePlayable: {
      '1980s': 0,
      '1990s': 0,
      '2000s': 0,
      '2010s': 0,
      '2020s': 0,
    },
    providerName: 'Sin proveedor de audio autorizado',
    providerMode: 'unconfigured',
    hasAuthorizedAudio: false,
    licensingNote:
      `El catálogo comercial de metadatos incluye ${total} canciones reales (1980–2026), actualmente sin audio autorizado configurado. Para reproducir audio legalmente, configura un manifiesto licenciado, un directorio local autorizado o JAMENDO_CLIENT_ID en el servidor.`,
  };
}

export function getDecadeLabel(decade: HomDecadeId): string {
  return HOM_DECADES.find((d) => d.id === decade)?.label ?? decade;
}

export function buildDemoClue(song: HomSongMetadata): {
  artistInitials: string;
  titleWordLengths: number[];
} {
  const artistWords = song.artist
    .split(/\s+/)
    .map((w) => w.replace(/[^a-zA-Z0-9áéíóúÁÉÍÓÚñÑ]/g, ''))
    .filter(Boolean);
  const artistInitials = artistWords
    .slice(0, 4)
    .map((w) => `${w[0].toUpperCase()}.`)
    .join(' ');
  const titleWordLengths = song.title
    .split(/\s+/)
    .map((w) => w.replace(/[^a-zA-Z0-9áéíóúÁÉÍÓÚñÑ]/g, '').length)
    .filter((len) => len > 0);
  return {
    artistInitials: artistInitials || '?',
    titleWordLengths,
  };
}
