import { useEffect, useState } from 'react';
import {
  AlertTriangle,
  Bookmark,
  CheckCircle2,
  ExternalLink,
  Info,
  X,
} from 'lucide-react';
import type { ArchiveDoc, ArchiveItemDetail } from '../types/archive';
import {
  classifyLicense,
  fetchItemMetadata,
  getAudioEmbedUrl,
  getDetailsUrl,
} from '../lib/archiveApi';

interface AudiobookModalProps {
  doc: ArchiveDoc | null;
  isStashed: boolean;
  onClose: () => void;
  onToggleStash: (doc: ArchiveDoc, detail: ArchiveItemDetail | null) => void;
  onEnrichStash: (id: string, detail: ArchiveItemDetail) => void;
}

export function AudiobookModal({
  doc,
  isStashed,
  onClose,
  onToggleStash,
  onEnrichStash,
}: AudiobookModalProps) {
  const [detail, setDetail] = useState<ArchiveItemDetail | null>(null);
  const [loadingDetail, setLoadingDetail] = useState(false);
  const [detailError, setDetailError] = useState(false);

  useEffect(() => {
    if (!doc) {
      setDetail(null);
      setDetailError(false);
      return;
    }

    const controller = new AbortController();
    setLoadingDetail(true);
    setDetail(null);
    setDetailError(false);

    fetchItemMetadata(doc.identifier, controller.signal)
      .then((fetched) => {
        setDetail(fetched);
        onEnrichStash(doc.identifier, fetched);
      })
      .catch((err) => {
        if ((err as Error).name !== 'AbortError') {
          setDetailError(true);
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) {
          setLoadingDetail(false);
        }
      });

    return () => controller.abort();
  }, [doc, onEnrichStash]);

  useEffect(() => {
    if (!doc) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [doc, onClose]);

  if (!doc) return null;

  const creator = detail?.creator || doc.creator;
  const runtime = detail?.runtime || doc.runtime;
  const language = detail?.language || doc.language;
  const collections = (detail?.collections.length ? detail.collections : doc.collections).slice(
    0,
    5
  );
  const licenseInfo = classifyLicense(detail?.licenseUrl ?? null);

  const accessionRows: { label: string; value: string; mono?: boolean }[] = [];
  if (creator) accessionRows.push({ label: 'Author / Creator', value: creator });
  if (doc.year || detail?.date) {
    accessionRows.push({
      label: 'Year / Date',
      value: doc.year ? String(doc.year) : detail?.date || '',
      mono: true,
    });
  }
  if (runtime) accessionRows.push({ label: 'Runtime', value: runtime, mono: true });
  if (language) accessionRows.push({ label: 'Language', value: language });
  accessionRows.push({
    label: 'Listens',
    value: doc.downloads.toLocaleString(),
    mono: true,
  });
  if (collections.length > 0) {
    accessionRows.push({ label: 'Collections', value: collections.join(', ') });
  }
  accessionRows.push({ label: 'Archive ID', value: doc.identifier, mono: true });

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6 bg-[#1C1917]/75"
      role="dialog"
      aria-modal="true"
      aria-labelledby="audiobook-modal-title"
      onClick={onClose}
    >
      <div
        className="w-full max-w-4xl max-h-[92vh] bg-[#FBF9F5] border border-[#D8D3C8] rounded-xl overflow-hidden flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Modal Header */}
        <div className="flex items-start justify-between gap-4 px-5 py-4 bg-white border-b border-[#E2DFD7]">
          <div className="min-w-0">
            <h2
              id="audiobook-modal-title"
              className="font-serif text-xl sm:text-2xl font-medium text-[#1C1917] leading-snug"
            >
              {doc.title}
            </h2>
            {creator && <p className="mt-0.5 text-sm text-[#57534E] truncate">{creator}</p>}
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => onToggleStash(doc, detail)}
              className={`inline-flex items-center gap-1.5 px-3.5 py-2 text-sm font-medium rounded-lg border transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-[#1B4332] ${
                isStashed
                  ? 'bg-[#1B4332] text-[#F7F6F2] border-[#1B4332] hover:bg-[#143628]'
                  : 'bg-white text-[#1C1917] border-[#D6D1C7] hover:border-[#1B4332]'
              }`}
            >
              <Bookmark
                className="w-4 h-4"
                fill={isStashed ? 'currentColor' : 'none'}
                aria-hidden="true"
              />
              <span>{isStashed ? 'In stash' : 'Add to stash'}</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close audiobook details"
              className="inline-flex items-center justify-center w-10 h-10 rounded-lg border border-[#D6D1C7] bg-white text-[#44403C] hover:border-[#1C1917] hover:text-[#1C1917] transition-colors shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-[#1B4332]"
            >
              <X className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>
        </div>

        {/* Embedded Internet Archive Audio & Chapter Playlist Player */}
        <div className="w-full h-[290px] sm:h-[340px] bg-[#161513] border-b border-[#E2DFD7] shrink-0">
          <iframe
            src={getAudioEmbedUrl(doc.identifier)}
            title={`Internet Archive audio player for ${doc.title}`}
            className="w-full h-full border-0"
            allow="autoplay; fullscreen"
            allowFullScreen
          />
        </div>

        {/* Scrollable Accession Metadata & Rights Details */}
        <div className="flex-1 overflow-y-auto px-5 py-5 space-y-5">
          {/* Accession Metadata Definition List */}
          <dl className="grid grid-cols-1 sm:grid-cols-2 gap-x-8 gap-y-2.5 text-sm border-b border-[#E2DFD7] pb-5">
            {accessionRows.map((row) => (
              <div
                key={row.label}
                className="flex flex-col sm:flex-row sm:items-baseline gap-1 sm:gap-3"
              >
                <dt className="text-xs font-medium text-[#78716C] sm:w-32 shrink-0">
                  {row.label}
                </dt>
                <dd
                  className={`text-[#1C1917] break-words min-w-0 ${
                    row.mono ? 'font-mono text-[13px] tabular-nums' : ''
                  }`}
                >
                  {row.value}
                </dd>
              </div>
            ))}
          </dl>

          {/* Description */}
          {detail?.description && (
            <div className="max-w-prose">
              <h3 className="text-xs font-semibold text-[#57534E] mb-1.5">Catalog notes</h3>
              <p className="text-sm leading-relaxed text-[#292524] whitespace-pre-line">
                {detail.description.length > 900
                  ? `${detail.description.slice(0, 900).trim()}…`
                  : detail.description}
              </p>
            </div>
          )}

          {/* Rights & Licensing Notice (hairline all-around border, icon + text) */}
          {loadingDetail ? (
            <div className="flex items-start gap-2.5 px-4 py-3 rounded-lg border border-[#E2DFD7] bg-white text-sm text-[#57534E]">
              <Info className="w-4 h-4 mt-0.5 shrink-0 text-[#78716C]" aria-hidden="true" />
              <span>Checking license and rights metadata from Internet Archive…</span>
            </div>
          ) : detailError ? (
            <div className="flex items-start gap-2.5 px-4 py-3 rounded-lg border border-[#D4B483] bg-[#FDF8EE] text-sm text-[#6B4A12]">
              <AlertTriangle className="w-4 h-4 mt-0.5 shrink-0" aria-hidden="true" />
              <span>
                Could not load extended metadata. Check the Archive item page directly to verify
                rights before reusing audio.
              </span>
            </div>
          ) : (
            <div
              className={`flex items-start gap-2.5 px-4 py-3 rounded-lg border text-sm ${
                licenseInfo.status === 'public-domain' || licenseInfo.status === 'licensed'
                  ? 'border-[#B9D1C3] bg-[#F2F8F4] text-[#143628]'
                  : 'border-[#D9C398] bg-[#FDF9F0] text-[#614515]'
              }`}
            >
              {licenseInfo.status === 'unknown' ? (
                <AlertTriangle className="w-4 h-4 mt-0.5 shrink-0" aria-hidden="true" />
              ) : (
                <CheckCircle2 className="w-4 h-4 mt-0.5 shrink-0" aria-hidden="true" />
              )}
              <div className="min-w-0">
                <p className="font-semibold">{licenseInfo.headline}</p>
                <p className="mt-0.5 text-[13px] opacity-90 break-words">{licenseInfo.detail}</p>
              </div>
            </div>
          )}

          {/* Footer External Links */}
          <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
            <a
              href={getDetailsUrl(doc.identifier)}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 text-sm font-medium text-[#1B4332] hover:underline whitespace-nowrap"
            >
              <span>Open full item on archive.org</span>
              <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
            </a>
            {detail?.source && detail.source.startsWith('http') && (
              <a
                href={detail.source}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 text-sm text-[#57534E] hover:text-[#1C1917] hover:underline whitespace-nowrap"
              >
                <span>Source text</span>
                <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
              </a>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
