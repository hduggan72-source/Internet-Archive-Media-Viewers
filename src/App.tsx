import { type FormEvent, useCallback, useEffect, useRef, useState } from 'react';
import {
  Bookmark,
  ChevronDown,
  Copy,
  Loader2,
  RotateCcw,
  Search,
  Shuffle,
  X,
} from 'lucide-react';
import type {
  ArchiveDoc,
  ArchiveItemDetail,
  CatalogScope,
  SearchFilters,
  SortOption,
  StashMap,
} from './types/archive';
import {
  ERA_OPTIONS,
  GENRES,
  LANGUAGE_OPTIONS,
  PAGE_SIZE,
  SCOPES,
  SORT_OPTIONS,
  buildArchiveQuery,
  fetchRandomPageNumber,
  searchAudiobooks,
} from './lib/archiveApi';
import { enrichStashEntry, loadStash, saveStash, toggleStashEntry } from './lib/stash';
import { AudiobookCard } from './components/AudiobookCard';
import { AudiobookModal } from './components/AudiobookModal';
import { StashModal } from './components/StashModal';

const INITIAL_FILTERS: SearchFilters = {
  text: '',
  scope: 'audiobooks',
  genres: ['Mystery & Detective'],
  era: '',
  language: '',
  sort: 'downloads desc',
  deep: false,
  hideAdult: true,
};

export default function App() {
  const [filters, setFilters] = useState<SearchFilters>(INITIAL_FILTERS);
  const [searchInput, setSearchInput] = useState<string>(INITIAL_FILTERS.text);

  const [docs, setDocs] = useState<ArchiveDoc[]>([]);
  const [total, setTotal] = useState<number>(0);
  const [page, setPage] = useState<number>(1);
  const [hasMore, setHasMore] = useState<boolean>(false);
  const [randomPageNotice, setRandomPageNotice] = useState<number | null>(null);
  const [activeQuery, setActiveQuery] = useState<string>(() => buildArchiveQuery(INITIAL_FILTERS));

  const [loading, setLoading] = useState<boolean>(true);
  const [loadingMore, setLoadingMore] = useState<boolean>(false);
  const [surprising, setSurprising] = useState<boolean>(false);
  const [errorMsg, setErrorMsg] = useState<string>('');
  const [queryCopied, setQueryCopied] = useState<boolean>(false);

  const [stash, setStash] = useState<StashMap>(() => loadStash());
  const [selectedDoc, setSelectedDoc] = useState<ArchiveDoc | null>(null);
  const [stashOpen, setStashOpen] = useState<boolean>(false);

  const abortRef = useRef<AbortController | null>(null);

  const executeSearch = useCallback(
    async (nextFilters: SearchFilters, targetPage: number, append: boolean, fromRandom = false) => {
      if (abortRef.current) {
        abortRef.current.abort();
      }
      const controller = new AbortController();
      abortRef.current = controller;

      setErrorMsg('');
      if (append) {
        setLoadingMore(true);
      } else {
        setLoading(true);
        setHasMore(false);
        if (!fromRandom) setRandomPageNotice(null);
      }

      const builtQuery = buildArchiveQuery(nextFilters);
      setActiveQuery(builtQuery);

      try {
        const result = await searchAudiobooks(nextFilters, targetPage, controller.signal);
        if (controller.signal.aborted) return;

        setTotal(result.total);
        setPage(targetPage);
        setDocs((prev) => {
          const nextDocs = !append
            ? result.docs
            : [
                ...prev,
                ...result.docs.filter(
                  (item) => !prev.some((existing) => existing.identifier === item.identifier)
                ),
              ];
          setHasMore(
            result.docs.length >= PAGE_SIZE &&
              targetPage * PAGE_SIZE < result.total &&
              nextDocs.length < result.total
          );
          return nextDocs;
        });
      } catch (err) {
        if ((err as Error).name === 'AbortError') return;
        setErrorMsg(
          `Search failed: ${(err as Error).message}. Internet Archive may be busy — please try again.`
        );
      } finally {
        if (!controller.signal.aborted) {
          setLoading(false);
          setLoadingMore(false);
        }
      }
    },
    []
  );

  // Initial load
  useEffect(() => {
    executeSearch(INITIAL_FILTERS, 1, false);
    return () => {
      if (abortRef.current) abortRef.current.abort();
    };
  }, [executeSearch]);

  const applyFilters = useCallback(
    (updater: (prev: SearchFilters) => SearchFilters) => {
      setFilters((prev) => {
        const next = updater(prev);
        executeSearch(next, 1, false);
        return next;
      });
    },
    [executeSearch]
  );

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    applyFilters((prev) => ({ ...prev, text: searchInput }));
  };

  const handleClearSearchText = () => {
    setSearchInput('');
    if (filters.text) {
      applyFilters((prev) => ({ ...prev, text: '' }));
    }
  };

  const handleScopeChange = (scope: CatalogScope) => {
    if (scope === filters.scope) return;
    applyFilters((prev) => ({ ...prev, scope }));
  };

  const handleToggleGenre = (genreName: string) => {
    applyFilters((prev) => {
      const exists = prev.genres.includes(genreName);
      const genres = exists
        ? prev.genres.filter((g) => g !== genreName)
        : [...prev.genres, genreName];
      return { ...prev, genres };
    });
  };

  const handleClearGenres = () => {
    applyFilters((prev) => ({ ...prev, genres: [] }));
  };

  const handleResetAll = () => {
    const reset: SearchFilters = {
      ...INITIAL_FILTERS,
      text: '',
      genres: [],
      era: '',
      language: '',
      scope: 'audiobooks',
      sort: 'downloads desc',
      deep: false,
      hideAdult: true,
    };
    setSearchInput('');
    setFilters(reset);
    executeSearch(reset, 1, false);
  };

  const handleSurpriseMe = async () => {
    if (surprising) return;
    const syncedFilters: SearchFilters = { ...filters, text: searchInput };
    setFilters(syncedFilters);
    setSurprising(true);
    setErrorMsg('');

    try {
      const randomPage = await fetchRandomPageNumber(syncedFilters);
      setRandomPageNotice(randomPage);
      await executeSearch(syncedFilters, randomPage, false, true);
    } catch (err) {
      setErrorMsg(`Surprise jump failed: ${(err as Error).message}`);
    } finally {
      setSurprising(false);
    }
  };

  const handleLoadMore = () => {
    if (loading || loadingMore) return;
    executeSearch(filters, page + 1, true);
  };

  const handleToggleStash = useCallback(
    (doc: ArchiveDoc, detail: ArchiveItemDetail | null = null) => {
      setStash((prev) => toggleStashEntry(prev, doc, filters.genres, detail));
    },
    [filters.genres]
  );

  const handleEnrichStash = useCallback((id: string, detail: ArchiveItemDetail) => {
    setStash((prev) => enrichStashEntry(prev, id, detail));
  }, []);

  const handleRemoveStashItem = useCallback((id: string) => {
    setStash((prev) => {
      if (!prev[id]) return prev;
      const next = { ...prev };
      delete next[id];
      saveStash(next);
      return next;
    });
  }, []);

  const handleCopyQuery = async () => {
    try {
      await navigator.clipboard.writeText(activeQuery);
      setQueryCopied(true);
      window.setTimeout(() => setQueryCopied(false), 1600);
    } catch {
      setQueryCopied(false);
    }
  };

  const stashCount = Object.keys(stash).length;
  const canLoadMore = !loading && hasMore;
  const activeScopeMeta = SCOPES.find((s) => s.value === filters.scope) || SCOPES[0];

  return (
    <div className="min-h-screen flex flex-col bg-[#F7F6F2] text-[#1C1917]">
      {/* Top Bar: Strict 3-zone contract */}
      <header className="sticky top-0 z-30 bg-[#F7F6F2]/95 backdrop-blur-sm border-b border-[#E2DFD7]">
        <div className="max-w-[1280px] mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-8">
          <a
            href="#top"
            onClick={(e) => {
              e.preventDefault();
              setSearchInput('');
              setFilters(INITIAL_FILTERS);
              executeSearch(INITIAL_FILTERS, 1, false);
            }}
            className="font-serif text-xl sm:text-2xl font-semibold tracking-tight text-[#1C1917] whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-[#1B4332] rounded"
          >
            The Spoken Vault
          </a>

          <nav
            aria-label="Catalog scopes"
            className="hidden md:flex items-center gap-7 text-sm font-medium"
          >
            {SCOPES.map((scope) => {
              const active = filters.scope === scope.value;
              return (
                <button
                  key={scope.value}
                  type="button"
                  onClick={() => handleScopeChange(scope.value)}
                  className={`py-1 transition-colors whitespace-nowrap shrink-0 cursor-pointer border-b-2 focus-visible:outline-2 focus-visible:outline-[#1B4332] ${
                    active
                      ? 'text-[#1B4332] border-[#1B4332]'
                      : 'text-[#57534E] border-transparent hover:text-[#1C1917]'
                  }`}
                >
                  {scope.shortLabel}
                </button>
              );
            })}
          </nav>

          <div className="flex items-center shrink-0">
            <button
              type="button"
              onClick={() => setStashOpen(true)}
              className="inline-flex items-center gap-2 px-4 py-2 text-sm font-semibold rounded-lg bg-[#1B4332] text-[#F7F6F2] hover:bg-[#143628] transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1B4332]"
            >
              <Bookmark className="w-4 h-4" aria-hidden="true" />
              <span className="tabular-nums">My stash ({stashCount})</span>
            </button>
          </div>
        </div>
      </header>

      <main id="top" className="flex-1 max-w-[1280px] w-full mx-auto px-4 sm:px-6 pt-7 pb-16">
        {/* Editorial Masthead */}
        <section className="mb-6">
          <h1
            className="font-serif text-3xl sm:text-4xl font-medium tracking-tight text-[#1C1917] max-w-3xl"
            style={{ textWrap: 'balance' }}
          >
            Internet Archive Audiobook Catalog
          </h1>
          <p className="mt-1.5 text-[15px] text-[#57534E] max-w-2xl leading-relaxed">
            Discover and stream public-domain audiobooks, LibriVox readings, poetry, and vintage
            radio dramas directly from the Internet Archive.
          </p>
        </section>

        {/* Search & Filter Panel */}
        <section
          aria-label="Search and filter audiobooks"
          className="bg-white border border-[#E2DFD7] rounded-xl p-4 sm:p-5"
        >
          <form onSubmit={handleSubmit} className="flex flex-wrap items-center gap-2.5">
            <div className="relative flex-1 min-w-[240px]">
              <Search
                className="w-4 h-4 text-[#78716C] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                aria-hidden="true"
              />
              <input
                id="search-input"
                type="search"
                value={searchInput}
                onChange={(e) => setSearchInput(e.target.value)}
                placeholder='Search titles, authors, or topics — e.g. "sherlock holmes", "austen", "lovecraft"'
                autoComplete="off"
                aria-label="Search audiobooks by title, author, or topic"
                className="w-full h-11 pl-10 pr-9 bg-[#FBF9F5] border border-[#D8D3C8] rounded-lg text-[15px] text-[#1C1917] placeholder:text-[#8C857B] focus-visible:outline-2 focus-visible:outline-[#1B4332] focus-visible:border-[#1B4332]"
              />
              {searchInput && (
                <button
                  type="button"
                  onClick={handleClearSearchText}
                  aria-label="Clear search text"
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 w-6 h-6 rounded flex items-center justify-center text-[#78716C] hover:text-[#1C1917] cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" aria-hidden="true" />
                </button>
              )}
            </div>

            <select
              aria-label="Era or decade"
              value={filters.era}
              onChange={(e) => applyFilters((prev) => ({ ...prev, era: e.target.value }))}
              className="h-11 px-3 bg-[#FBF9F5] border border-[#D8D3C8] rounded-lg text-sm text-[#1C1917] focus-visible:outline-2 focus-visible:outline-[#1B4332] cursor-pointer"
            >
              {ERA_OPTIONS.map((opt) => (
                <option key={opt.value || 'any'} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>

            <select
              aria-label="Language"
              value={filters.language}
              onChange={(e) => applyFilters((prev) => ({ ...prev, language: e.target.value }))}
              className="h-11 px-3 bg-[#FBF9F5] border border-[#D8D3C8] rounded-lg text-sm text-[#1C1917] focus-visible:outline-2 focus-visible:outline-[#1B4332] cursor-pointer"
            >
              {LANGUAGE_OPTIONS.map((opt) => (
                <option key={opt.value || 'any'} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>

            <select
              aria-label="Sort order"
              value={filters.sort}
              onChange={(e) =>
                applyFilters((prev) => ({ ...prev, sort: e.target.value as SortOption }))
              }
              className="h-11 px-3 bg-[#FBF9F5] border border-[#D8D3C8] rounded-lg text-sm text-[#1C1917] focus-visible:outline-2 focus-visible:outline-[#1B4332] cursor-pointer"
            >
              {SORT_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>

            <button
              type="submit"
              disabled={loading && !loadingMore}
              className="h-11 px-5 rounded-lg bg-[#1B4332] text-[#F7F6F2] text-sm font-semibold hover:bg-[#143628] disabled:opacity-60 transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1B4332]"
            >
              Search
            </button>

            <button
              type="button"
              onClick={handleSurpriseMe}
              disabled={surprising || loading}
              title="Jump to a random page of matching audiobooks"
              className="h-11 px-4 rounded-lg border border-[#D6D1C7] bg-white text-[#1C1917] text-sm font-medium hover:border-[#1B4332] hover:text-[#1B4332] disabled:opacity-50 transition-colors inline-flex items-center gap-2 whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-[#1B4332]"
            >
              <Shuffle className="w-4 h-4" aria-hidden="true" />
              <span>{surprising ? 'Jumping…' : 'Surprise me'}</span>
            </button>
          </form>

          {/* Genre Filter Controls */}
          <div className="mt-4 pt-4 border-t border-[#ECE9E2]">
            <div className="flex items-center justify-between gap-2 mb-2.5">
              <span className="text-xs font-medium text-[#78716C]">Subjects & Genres</span>
              {filters.genres.length > 0 && (
                <button
                  type="button"
                  onClick={handleClearGenres}
                  className="text-xs font-medium text-[#1B4332] hover:underline whitespace-nowrap cursor-pointer"
                >
                  Clear genres ({filters.genres.length})
                </button>
              )}
            </div>
            <div role="group" aria-label="Audiobook genres" className="flex flex-wrap gap-2">
              {GENRES.map((genre) => {
                const pressed = filters.genres.includes(genre.name);
                return (
                  <button
                    key={genre.name}
                    type="button"
                    aria-pressed={pressed}
                    onClick={() => handleToggleGenre(genre.name)}
                    className={`px-3 py-1.5 text-[13px] font-medium rounded-md border transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-[#1B4332] ${
                      pressed
                        ? 'bg-[#1B4332] text-[#F7F6F2] border-[#1B4332]'
                        : 'bg-[#F7F6F2] text-[#292524] border-[#E2DFD7] hover:border-[#1B4332]/60'
                    }`}
                  >
                    {genre.name}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Scope Radios & Refinement Checkboxes */}
          <div className="mt-4 pt-4 border-t border-[#ECE9E2] flex flex-wrap items-center justify-between gap-x-6 gap-y-3 text-[13px] text-[#57534E]">
            <div className="flex flex-wrap items-center gap-x-4 gap-y-2" role="radiogroup" aria-label="Collection scope">
              {SCOPES.map((scope) => (
                <label
                  key={scope.value}
                  className="inline-flex items-center gap-1.5 cursor-pointer hover:text-[#1C1917]"
                >
                  <input
                    type="radio"
                    name="catalog-scope"
                    value={scope.value}
                    checked={filters.scope === scope.value}
                    onChange={() => handleScopeChange(scope.value)}
                    className="accent-[#1B4332] cursor-pointer"
                  />
                  <span>{scope.label}</span>
                </label>
              ))}
            </div>

            <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
              <label className="inline-flex items-center gap-1.5 cursor-pointer hover:text-[#1C1917]">
                <input
                  type="checkbox"
                  checked={filters.deep}
                  onChange={(e) => applyFilters((prev) => ({ ...prev, deep: e.target.checked }))}
                  className="accent-[#1B4332] cursor-pointer"
                />
                <span>Also match descriptions (noisier)</span>
              </label>
              <label className="inline-flex items-center gap-1.5 cursor-pointer hover:text-[#1C1917]">
                <input
                  type="checkbox"
                  checked={filters.hideAdult}
                  onChange={(e) =>
                    applyFilters((prev) => ({ ...prev, hideAdult: e.target.checked }))
                  }
                  className="accent-[#1B4332] cursor-pointer"
                />
                <span>Hide adult-tagged</span>
              </label>
            </div>
          </div>
        </section>

        {/* Results Meta Strip & Raw Archive Query Inspector */}
        <div className="mt-6 mb-4 space-y-2">
          <div className="flex flex-wrap items-baseline justify-between gap-2 text-sm">
            <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[#44403C] tabular-nums">
              {loading && !loadingMore ? (
                <span className="inline-flex items-center gap-2 text-[#57534E]">
                  <Loader2 className="w-4 h-4 animate-spin text-[#1B4332]" aria-hidden="true" />
                  <span>Searching Internet Archive…</span>
                </span>
              ) : (
                <>
                  <span className="font-medium text-[#1C1917]">
                    {total.toLocaleString()} {total === 1 ? 'match' : 'matches'}
                  </span>
                  {docs.length > 0 && (
                    <>
                      <span aria-hidden="true" className="text-[#C7C1B5]">
                        ·
                      </span>
                      <span className="text-[#57534E]">
                        showing {docs.length.toLocaleString()}
                      </span>
                    </>
                  )}
                  <span aria-hidden="true" className="text-[#C7C1B5]">
                    ·
                  </span>
                  <span className="text-[#78716C]">{activeScopeMeta.label}</span>
                  {randomPageNotice !== null && (
                    <>
                      <span aria-hidden="true" className="text-[#C7C1B5]">
                        ·
                      </span>
                      <span className="text-[#1B4332] font-medium">
                        Random page {randomPageNotice}
                      </span>
                    </>
                  )}
                </>
              )}
            </div>

            {errorMsg && (
              <div className="flex items-center gap-3 text-xs text-[#991B1B]">
                <span>{errorMsg}</span>
                <button
                  type="button"
                  onClick={() => executeSearch(filters, page, false)}
                  className="underline font-medium hover:text-[#7F1D1D] cursor-pointer whitespace-nowrap"
                >
                  Retry
                </button>
              </div>
            )}
          </div>

          <details className="group text-xs text-[#78716C]">
            <summary className="inline-flex items-center gap-1 cursor-pointer hover:text-[#1C1917] select-none list-none">
              <ChevronDown
                className="w-3.5 h-3.5 transition-transform group-open:rotate-180"
                aria-hidden="true"
              />
              <span>Show the raw Archive query</span>
            </summary>
            <div className="mt-2 flex items-start justify-between gap-3 bg-white border border-[#E2DFD7] rounded-lg p-3">
              <code className="font-mono text-[12px] text-[#292524] break-all whitespace-pre-wrap leading-relaxed">
                {activeQuery}
              </code>
              <button
                type="button"
                onClick={handleCopyQuery}
                className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-medium rounded border border-[#D8D3C8] bg-[#FBF9F5] text-[#44403C] hover:border-[#1B4332] hover:text-[#1B4332] whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Copy className="w-3 h-3" aria-hidden="true" />
                <span>{queryCopied ? 'Copied' : 'Copy'}</span>
              </button>
            </div>
          </details>
        </div>

        {/* Catalog Grid */}
        {loading && !loadingMore ? (
          <section
            aria-label="Loading audiobooks"
            className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-4 sm:gap-5"
          >
            {Array.from({ length: 10 }).map((_, idx) => (
              <div
                key={`skeleton-${idx}`}
                className="bg-white border border-[#E2DFD7] rounded-lg overflow-hidden animate-pulse"
              >
                <div className="aspect-square bg-[#EAE6DD]" />
                <div className="p-3.5 space-y-2">
                  <div className="h-4 bg-[#EAE6DD] rounded w-5/6" />
                  <div className="h-3 bg-[#EFECE4] rounded w-2/3" />
                  <div className="h-3 bg-[#F3F0EA] rounded w-1/2 mt-3" />
                </div>
              </div>
            ))}
          </section>
        ) : docs.length === 0 ? (
          <section className="py-16 px-4 text-center bg-white border border-[#E2DFD7] rounded-xl">
            <h2 className="font-serif text-xl text-[#1C1917]">No matching audiobooks found</h2>
            <p className="mt-1.5 text-sm text-[#57534E] max-w-md mx-auto">
              Try fewer genre filters, switch to Any year or Any language, or enable description
              matching for broader results.
            </p>
            <button
              type="button"
              onClick={handleResetAll}
              className="mt-5 inline-flex items-center gap-2 px-4 py-2 text-sm font-medium rounded-lg border border-[#D6D1C7] bg-white text-[#1C1917] hover:border-[#1B4332] hover:text-[#1B4332] transition-colors cursor-pointer"
            >
              <RotateCcw className="w-4 h-4" aria-hidden="true" />
              <span>Reset filters</span>
            </button>
          </section>
        ) : (
          <section
            aria-label="Audiobook search results"
            aria-live="polite"
            className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-4 sm:gap-5"
          >
            {docs.map((doc) => (
              <AudiobookCard
                key={doc.identifier}
                doc={doc}
                isStashed={Boolean(stash[doc.identifier])}
                onOpen={(item) => setSelectedDoc(item)}
                onToggleStash={(item) => handleToggleStash(item, null)}
              />
            ))}
          </section>
        )}

        {/* Load More Pagination */}
        {canLoadMore && (
          <div className="mt-8 flex justify-center">
            <button
              type="button"
              onClick={handleLoadMore}
              disabled={loadingMore}
              className="inline-flex items-center gap-2 px-6 py-2.5 text-sm font-medium rounded-lg border border-[#D6D1C7] bg-white text-[#1C1917] hover:border-[#1B4332] hover:text-[#1B4332] disabled:opacity-60 transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-[#1B4332]"
            >
              {loadingMore && <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />}
              <span>{loadingMore ? 'Loading more…' : 'Load more audiobooks'}</span>
            </button>
          </div>
        )}
      </main>

      {/* Archival Footer */}
      <footer className="border-t border-[#E2DFD7] bg-[#F2EFE8]">
        <div className="max-w-[1280px] mx-auto px-4 sm:px-6 py-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4 text-xs text-[#6B655D] leading-relaxed">
          <p className="max-w-3xl">
            All recordings and cover artwork are hosted by the{' '}
            <a
              href="https://archive.org/details/audio_bookspoetry"
              target="_blank"
              rel="noopener noreferrer"
              className="text-[#1B4332] hover:underline font-medium"
            >
              Internet Archive
            </a>
            . Being listed does not guarantee public-domain status — check each item’s license
            before reusing clips. Many audiobook uploads lack year metadata, so decade filters may
            hide them.
          </p>
          <span className="whitespace-nowrap shrink-0 font-mono text-[11px] text-[#8C857B]">
            archive.org/advancedsearch
          </span>
        </div>
      </footer>

      {/* Audiobook Player & Accession Detail Modal */}
      <AudiobookModal
        doc={selectedDoc}
        isStashed={selectedDoc ? Boolean(stash[selectedDoc.identifier]) : false}
        onClose={() => setSelectedDoc(null)}
        onToggleStash={handleToggleStash}
        onEnrichStash={handleEnrichStash}
      />

      {/* Stash / Saved Listening List Modal */}
      <StashModal
        open={stashOpen}
        stash={stash}
        onClose={() => setStashOpen(false)}
        onRemove={handleRemoveStashItem}
        onListen={(doc) => setSelectedDoc(doc)}
      />
    </div>
  );
}
