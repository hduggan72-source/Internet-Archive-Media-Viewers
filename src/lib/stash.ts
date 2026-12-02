import type {
  ArchiveDoc,
  ArchiveItemDetail,
  StashExportBundle,
  StashItem,
  StashMap,
} from '../types/archive';

const STORAGE_KEY = 'spokenvault.stash';

let memoryFallback: StashMap = {};

export function loadStash(): StashMap {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? (parsed as StashMap) : {};
  } catch {
    return { ...memoryFallback };
  }
}

export function saveStash(next: StashMap): void {
  memoryFallback = { ...next };
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
  } catch {
    // Ignore storage quota or sandbox restrictions; in-memory fallback remains active.
  }
}

export function toggleStashEntry(
  current: StashMap,
  doc: ArchiveDoc,
  activeGenres: string[],
  detail?: ArchiveItemDetail | null
): StashMap {
  const next: StashMap = { ...current };
  if (next[doc.identifier]) {
    delete next[doc.identifier];
  } else {
    const tags = activeGenres.map((g) => g.toLowerCase());
    if (doc.year) {
      tags.push(`${Math.floor(doc.year / 10) * 10}s`);
    }
    const item: StashItem = {
      id: doc.identifier,
      title: doc.title || doc.identifier,
      creator: detail?.creator || doc.creator || '',
      year: doc.year,
      runtime: detail?.runtime || doc.runtime || '',
      tags,
      desc: detail?.description || '',
      license: detail?.licenseUrl || null,
    };
    next[doc.identifier] = item;
  }
  saveStash(next);
  return next;
}

export function enrichStashEntry(
  current: StashMap,
  id: string,
  detail: ArchiveItemDetail
): StashMap {
  const existing = current[id];
  if (!existing) return current;

  const updated: StashItem = {
    ...existing,
    creator: detail.creator || existing.creator,
    runtime: detail.runtime || existing.runtime,
    desc: detail.description || existing.desc,
    license: detail.licenseUrl || existing.license,
  };

  const next: StashMap = {
    ...current,
    [id]: updated,
  };
  saveStash(next);
  return next;
}

export function buildStashBundle(stash: StashMap): StashExportBundle {
  const items = Object.values(stash);
  return {
    format: 'spokenvault-v1',
    exportedAt: new Date().toISOString(),
    stash: {
      name: 'Spoken Vault',
      desc: 'Audiobooks, LibriVox recordings, and audio dramas found on Internet Archive',
    },
    cards: items.map((item) => {
      const bits: string[] = [];
      if (item.creator) bits.push(`By ${item.creator}.`);
      if (item.year) bits.push(`${item.year} recording/edition.`);
      if (item.runtime) bits.push(`Runtime: ${item.runtime}.`);
      if (item.desc) {
        bits.push(item.desc.length > 220 ? `${item.desc.slice(0, 220).trim()}…` : item.desc);
      }
      bits.push(
        item.license
          ? `License listed by uploader: ${item.license} (verify).`
          : 'Rights: no license listed — verify before reusing.'
      );
      return {
        title: item.title + (item.year ? ` (${item.year})` : ''),
        idea: bits.join(' '),
        tags: [...(item.tags || []), 'audiobook', 'internet-archive'],
        source: `https://archive.org/details/${item.id}`,
        origin: 'manual',
      };
    }),
  };
}

export function formatStashPlainText(stash: StashMap): string {
  return Object.values(stash)
    .map((item) => {
      const author = item.creator ? ` by ${item.creator}` : '';
      const year = item.year ? ` (${item.year})` : '';
      return `${item.title}${author}${year} — https://archive.org/details/${item.id}`;
    })
    .join('\n');
}
