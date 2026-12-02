export type CatalogScope = 'audiobooks' | 'librivox' | 'dramas' | 'all';

export type SortOption =
  | 'downloads desc'
  | 'year asc'
  | 'year desc'
  | 'addeddate desc'
  | 'titleSorter asc';

export interface GenreDefinition {
  name: string;
  terms: string[];
}

export interface SearchFilters {
  text: string;
  scope: CatalogScope;
  genres: string[];
  era: string;
  language: string;
  sort: SortOption;
  deep: boolean;
  hideAdult: boolean;
}

export interface ArchiveDoc {
  identifier: string;
  title: string;
  creator: string;
  year: number | null;
  downloads: number;
  runtime: string;
  language: string;
  collections: string[];
}

export interface ArchiveItemDetail {
  identifier: string;
  creator: string;
  collections: string[];
  subjects: string[];
  language: string;
  runtime: string;
  date: string;
  licenseUrl: string | null;
  description: string;
  source: string;
}

export interface StashItem {
  id: string;
  title: string;
  creator: string;
  year: number | null;
  runtime: string;
  tags: string[];
  desc: string;
  license: string | null;
}

export type StashMap = Record<string, StashItem>;

export interface StashExportCard {
  title: string;
  idea: string;
  tags: string[];
  source: string;
  origin: 'manual';
}

export interface StashExportBundle {
  format: 'spokenvault-v1';
  exportedAt: string;
  stash: {
    name: string;
    desc: string;
  };
  cards: StashExportCard[];
}
