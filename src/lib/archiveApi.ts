import type {
  ArchiveDoc,
  ArchiveItemDetail,
  CatalogScope,
  GenreDefinition,
  SearchFilters,
  SortOption,
} from '../types/archive';

export const ARCHIVE_SEARCH_API = 'https://archive.org/advancedsearch.php';
export const PAGE_SIZE = 24;

export const SCOPES: { value: CatalogScope; label: string; shortLabel: string; description: string }[] = [
  {
    value: 'audiobooks',
    label: 'Audiobooks & Poetry',
    shortLabel: 'Audiobooks',
    description: 'LibriVox, Audio Books & Poetry, and audiobook-tagged recordings',
  },
  {
    value: 'librivox',
    label: 'LibriVox Public Domain',
    shortLabel: 'LibriVox',
    description: 'Volunteer-narrated public domain audiobooks from LibriVox',
  },
  {
    value: 'dramas',
    label: 'Radio & Audio Dramas',
    shortLabel: 'Audio Dramas',
    description: 'Old-time radio broadcasts, dramatizations, and full-cast readings',
  },
  {
    value: 'all',
    label: 'Any Audio',
    shortLabel: 'All Audio',
    description: 'All audio items across the Internet Archive',
  },
];

export const GENRES: GenreDefinition[] = [
  { name: 'Mystery & Detective', terms: ['mystery', 'detective', 'sherlock', '"crime fiction"'] },
  { name: 'Sci-Fi', terms: ['"science fiction"', '"sci-fi"', 'scifi', 'space'] },
  { name: 'Horror & Gothic', terms: ['horror', 'gothic', 'ghost', 'supernatural'] },
  { name: 'Fantasy & Myth', terms: ['fantasy', '"fairy tales"', 'mythology', 'folklore'] },
  { name: 'Classic Fiction', terms: ['classic', 'classics', 'novel', 'literature'] },
  { name: 'Philosophy', terms: ['philosophy', 'stoicism', 'ethics'] },
  { name: 'History & Biography', terms: ['history', 'historical', 'biography', 'memoir'] },
  { name: 'Adventure', terms: ['adventure', 'voyage', 'western', 'expedition'] },
  { name: 'Short Stories', terms: ['"short stories"', '"short story"', 'anthology'] },
  { name: 'Poetry', terms: ['poetry', 'poems', 'verse'] },
  { name: 'Essays & Science', terms: ['essays', 'nonfiction', '"non-fiction"', 'science'] },
  {
    name: 'Full Cast / Dramatic',
    terms: ['"dramatic reading"', '"full cast"', '"radio drama"', 'dramatization'],
  },
  { name: 'Children & Fables', terms: ['children', 'juvenile', 'fables'] },
  { name: 'Romance', terms: ['romance', '"love stories"'] },
];

export const ERA_OPTIONS: { value: string; label: string }[] = [
  { value: '', label: 'Any year' },
  { value: 'pre1900', label: 'Before 1900' },
  { value: '1900', label: '1900s' },
  { value: '1910', label: '1910s' },
  { value: '1920', label: '1920s' },
  { value: '1930', label: '1930s' },
  { value: '1940', label: '1940s' },
  { value: '1950', label: '1950s' },
  { value: '1960', label: '1960s' },
  { value: '1970', label: '1970s' },
  { value: '1980', label: '1980s' },
  { value: '1990', label: '1990s' },
  { value: '2000', label: '2000s' },
  { value: '2010', label: '2010s' },
  { value: '2020', label: '2020s' },
];

export const LANGUAGE_OPTIONS: { value: string; label: string; query: string }[] = [
  { value: '', label: 'Any language', query: '' },
  { value: 'en', label: 'English', query: '(English OR eng)' },
  { value: 'fr', label: 'French', query: '(French OR fre OR fra)' },
  { value: 'de', label: 'German', query: '(German OR ger OR deu)' },
  { value: 'es', label: 'Spanish', query: '(Spanish OR spa)' },
  { value: 'it', label: 'Italian', query: '(Italian OR ita)' },
  { value: 'ru', label: 'Russian', query: '(Russian OR rus)' },
  { value: 'ja', label: 'Japanese', query: '(Japanese OR jpn)' },
  { value: 'la', label: 'Latin', query: '(Latin OR lat)' },
];

export const SORT_OPTIONS: { value: SortOption; label: string }[] = [
  { value: 'downloads desc', label: 'Most listened' },
  { value: 'year asc', label: 'Oldest first' },
  { value: 'year desc', label: 'Newest first' },
  { value: 'addeddate desc', label: 'Recently added' },
  { value: 'titleSorter asc', label: 'Title A–Z' },
];

const ADULT_NOT =
  '(collection:(adult OR erotica) OR subject:(xxx OR porn OR adult OR erotica OR hardcore) OR title:(porn OR xxx))';

function cleanQueryText(input: string): string {
  return input.replace(/["():[\]{}^~\\/!]/g, ' ').replace(/\s+/g, ' ').trim();
}

function fieldMatch(expr: string, deep: boolean): string {
  return (
    `(title:(${expr}) OR creator:(${expr}) OR subject:(${expr})` +
    (deep ? ` OR description:(${expr})` : '') +
    ')'
  );
}

export function buildArchiveQuery(filters: SearchFilters): string {
  const parts: string[] = ['mediatype:audio'];

  if (filters.scope === 'audiobooks') {
    parts.push(
      '(collection:librivoxaudio OR collection:audio_bookspoetry OR subject:audiobook OR subject:audiobooks OR subject:"audio book" OR title:audiobook)'
    );
  } else if (filters.scope === 'librivox') {
    parts.push('collection:librivoxaudio');
  } else if (filters.scope === 'dramas') {
    parts.push(
      '(collection:oldtimeradio OR subject:"radio drama" OR subject:"dramatization" OR subject:"full cast" OR subject:"audio drama")'
    );
  }

  const text = cleanQueryText(filters.text);
  if (text) {
    parts.push(fieldMatch(text.split(' ').join(' AND '), filters.deep));
  }

  if (filters.genres.length > 0) {
    const selectedDefs = GENRES.filter((g) => filters.genres.includes(g.name));
    const terms = selectedDefs.flatMap((g) => g.terms);
    if (terms.length > 0) {
      parts.push(fieldMatch(terms.join(' OR '), filters.deep));
    }
  }

  if (filters.era === 'pre1900') {
    parts.push('year:[1 TO 1899]');
  } else if (filters.era) {
    const startYear = Number(filters.era);
    if (!Number.isNaN(startYear)) {
      parts.push(`year:[${startYear} TO ${startYear + 9}]`);
    }
  }

  if (filters.language) {
    const langOpt = LANGUAGE_OPTIONS.find((l) => l.value === filters.language);
    if (langOpt?.query) {
      parts.push(`language:${langOpt.query}`);
    }
  }

  if (filters.hideAdult) {
    parts.push(`NOT ${ADULT_NOT}`);
  }

  return parts.join(' AND ');
}

function toStringArray(value: unknown): string[] {
  if (Array.isArray(value)) {
    return value.map((v) => String(v).trim()).filter(Boolean);
  }
  if (typeof value === 'string' && value.trim()) {
    return [value.trim()];
  }
  if (typeof value === 'number') {
    return [String(value)];
  }
  return [];
}

export function formatRuntime(raw: unknown): string {
  const first = toStringArray(raw)[0];
  if (!first) return '';

  // Already HH:MM:SS or MM:SS
  if (first.includes(':')) {
    const segments = first.split(':').map((s) => Number.parseInt(s, 10));
    if (segments.every((n) => !Number.isNaN(n))) {
      if (segments.length === 3) {
        const [h, m] = segments;
        if (h > 0) return `${h}h ${m}m`;
        return `${m}m`;
      }
      if (segments.length === 2) {
        const [m, s] = segments;
        if (m >= 60) {
          const h = Math.floor(m / 60);
          const rem = m % 60;
          return `${h}h ${rem}m`;
        }
        return m > 0 ? `${m}m` : `${s}s`;
      }
    }
    return first;
  }

  // Raw seconds
  const seconds = Number.parseFloat(first);
  if (!Number.isNaN(seconds) && seconds > 0) {
    const totalMins = Math.round(seconds / 60);
    if (totalMins >= 60) {
      const h = Math.floor(totalMins / 60);
      const m = totalMins % 60;
      return `${h}h ${m}m`;
    }
    return totalMins > 0 ? `${totalMins}m` : `${Math.round(seconds)}s`;
  }

  return first;
}

export function stripHtmlToText(raw: unknown): string {
  const joined = toStringArray(raw).join('\n\n');
  if (!joined) return '';
  try {
    const parsed = new DOMParser().parseFromString(joined, 'text/html');
    return (parsed.body.textContent || '').replace(/\s+\n/g, '\n').replace(/\n{3,}/g, '\n\n').trim();
  } catch {
    return joined.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
  }
}

interface RawSearchDoc {
  identifier?: string;
  title?: string | string[];
  creator?: string | string[];
  year?: number | string;
  downloads?: number;
  runtime?: string | string[];
  language?: string | string[];
  collection?: string | string[];
}

function normalizeDoc(raw: RawSearchDoc): ArchiveDoc {
  const identifier = raw.identifier || '';
  const titleList = toStringArray(raw.title);
  const creatorList = toStringArray(raw.creator);
  const parsedYear = raw.year != null ? Number.parseInt(String(raw.year), 10) : NaN;

  return {
    identifier,
    title: titleList[0] || identifier,
    creator: creatorList.join(', '),
    year: !Number.isNaN(parsedYear) ? parsedYear : null,
    downloads: typeof raw.downloads === 'number' ? raw.downloads : 0,
    runtime: formatRuntime(raw.runtime),
    language: toStringArray(raw.language).join(', '),
    collections: toStringArray(raw.collection),
  };
}

export interface SearchResult {
  query: string;
  total: number;
  docs: ArchiveDoc[];
}

export async function searchAudiobooks(
  filters: SearchFilters,
  page: number,
  signal?: AbortSignal
): Promise<SearchResult> {
  const query = buildArchiveQuery(filters);
  const params = new URLSearchParams({
    q: query,
    rows: String(PAGE_SIZE),
    page: String(page),
    output: 'json',
  });

  ['identifier', 'title', 'creator', 'year', 'downloads', 'runtime', 'language', 'collection'].forEach(
    (field) => params.append('fl[]', field)
  );
  params.append('sort[]', filters.sort);

  const response = await fetch(`${ARCHIVE_SEARCH_API}?${params.toString()}`, { signal });
  if (!response.ok) {
    throw new Error(`Archive returned HTTP ${response.status}`);
  }

  const payload = await response.json();
  const total = Number(payload?.response?.numFound || 0);
  const rawDocs: RawSearchDoc[] = Array.isArray(payload?.response?.docs)
    ? payload.response.docs
    : [];

  return {
    query,
    total,
    docs: rawDocs.filter((d) => Boolean(d.identifier)).map(normalizeDoc),
  };
}

export async function fetchRandomPageNumber(
  filters: SearchFilters,
  signal?: AbortSignal
): Promise<number> {
  const query = buildArchiveQuery(filters);
  const params = new URLSearchParams({
    q: query,
    rows: '1',
    output: 'json',
  });
  params.append('fl[]', 'identifier');

  const response = await fetch(`${ARCHIVE_SEARCH_API}?${params.toString()}`, { signal });
  if (!response.ok) {
    throw new Error(`Archive returned HTTP ${response.status}`);
  }

  const payload = await response.json();
  const total = Number(payload?.response?.numFound || 0);
  const maxPages = Math.max(1, Math.min(Math.floor(total / PAGE_SIZE), 400));
  return 1 + Math.floor(Math.random() * maxPages);
}

export async function fetchItemMetadata(
  identifier: string,
  signal?: AbortSignal
): Promise<ArchiveItemDetail> {
  const response = await fetch(
    `https://archive.org/metadata/${encodeURIComponent(identifier)}/metadata`,
    { signal }
  );
  if (!response.ok) {
    throw new Error(`Metadata HTTP ${response.status}`);
  }

  const payload = await response.json();
  const md = payload?.result || {};

  return {
    identifier,
    creator: toStringArray(md.creator).join(', '),
    collections: toStringArray(md.collection),
    subjects: toStringArray(md.subject),
    language: toStringArray(md.language).join(', '),
    runtime: formatRuntime(md.runtime),
    date: toStringArray(md.date)[0] || toStringArray(md.year)[0] || '',
    licenseUrl: typeof md.licenseurl === 'string' && md.licenseurl.trim() ? md.licenseurl.trim() : null,
    description: stripHtmlToText(md.description),
    source: toStringArray(md.source)[0] || '',
  };
}

export function getThumbUrl(identifier: string): string {
  return `https://archive.org/services/img/${encodeURIComponent(identifier)}`;
}

export function getDetailsUrl(identifier: string): string {
  return `https://archive.org/details/${encodeURIComponent(identifier)}`;
}

export function getAudioEmbedUrl(identifier: string): string {
  return `https://archive.org/embed/${encodeURIComponent(identifier)}?playlist=1`;
}

export function classifyLicense(licenseUrl: string | null): {
  status: 'public-domain' | 'licensed' | 'unknown';
  headline: string;
  detail: string;
} {
  if (!licenseUrl) {
    return {
      status: 'unknown',
      headline: 'No license listed by uploader',
      detail:
        'Being hosted on the Internet Archive does not guarantee public-domain status. Verify rights on the archive page before reusing audio.',
    };
  }

  const lower = licenseUrl.toLowerCase();
  if (lower.includes('publicdomain') || lower.includes('zero/1.0')) {
    return {
      status: 'public-domain',
      headline: 'Public Domain listed by uploader',
      detail: `${licenseUrl} — verify jurisdiction rules before commercial or broadcast reuse.`,
    };
  }

  return {
    status: 'licensed',
    headline: 'License listed by uploader',
    detail: `${licenseUrl} — confirm license terms apply to your intended use.`,
  };
}
