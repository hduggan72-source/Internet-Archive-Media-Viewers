import { useEffect, useState } from 'react';
import { Copy, Download, ExternalLink, Headphones, Trash2, X } from 'lucide-react';
import type { ArchiveDoc, StashItem, StashMap } from '../types/archive';
import { getDetailsUrl, getThumbUrl } from '../lib/archiveApi';
import { buildStashBundle, formatStashPlainText } from '../lib/stash';

interface StashModalProps {
  open: boolean;
  stash: StashMap;
  onClose: () => void;
  onRemove: (id: string) => void;
  onListen: (doc: ArchiveDoc) => void;
}

export function StashModal({ open, stash, onClose, onRemove, onListen }: StashModalProps) {
  const [copyStashFeedback, setCopyStashFeedback] = useState<string>('Copy for The Stash');
  const [copyListFeedback, setCopyListFeedback] = useState<string>('Copy list');

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  const items: StashItem[] = Object.values(stash);

  const handleCopyForTheStash = async () => {
    if (items.length === 0) {
      setCopyStashFeedback('Nothing saved yet');
      window.setTimeout(() => setCopyStashFeedback('Copy for The Stash'), 1600);
      return;
    }
    try {
      await navigator.clipboard.writeText(JSON.stringify(buildStashBundle(stash), null, 2));
      setCopyStashFeedback(`Copied ${items.length}`);
    } catch {
      setCopyStashFeedback('Copy blocked — use Download');
    }
    window.setTimeout(() => setCopyStashFeedback('Copy for The Stash'), 2000);
  };

  const handleCopyPlainList = async () => {
    if (items.length === 0) {
      setCopyListFeedback('Nothing saved yet');
      window.setTimeout(() => setCopyListFeedback('Copy list'), 1600);
      return;
    }
    try {
      await navigator.clipboard.writeText(formatStashPlainText(stash));
      setCopyListFeedback('Copied');
    } catch {
      setCopyListFeedback('Copy blocked');
    }
    window.setTimeout(() => setCopyListFeedback('Copy list'), 1600);
  };

  const handleDownloadJson = () => {
    const bundle = buildStashBundle(stash);
    const blob = new Blob([JSON.stringify(bundle, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'spoken-vault-stash.json';
    link.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  const openSavedAudiobook = (item: StashItem) => {
    onClose();
    onListen({
      identifier: item.id,
      title: item.title,
      creator: item.creator,
      year: item.year,
      downloads: 0,
      runtime: item.runtime,
      language: '',
      collections: [],
    });
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6 bg-[#1C1917]/75"
      role="dialog"
      aria-modal="true"
      aria-labelledby="stash-modal-title"
      onClick={onClose}
    >
      <div
        className="w-full max-w-3xl max-h-[86vh] bg-[#FBF9F5] border border-[#D8D3C8] rounded-xl overflow-hidden flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-4 bg-white border-b border-[#E2DFD7]">
          <div className="flex items-baseline gap-2.5">
            <h2 id="stash-modal-title" className="font-serif text-xl font-medium text-[#1C1917]">
              My Listening Stash
            </h2>
            <span className="text-xs font-mono text-[#78716C] tabular-nums">
              {items.length} {items.length === 1 ? 'book' : 'books'}
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleCopyForTheStash}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-lg bg-[#1B4332] text-[#F7F6F2] hover:bg-[#143628] transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-[#1B4332]"
            >
              <Copy className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{copyStashFeedback}</span>
            </button>
            <button
              type="button"
              onClick={handleCopyPlainList}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-lg border border-[#D6D1C7] bg-white text-[#1C1917] hover:border-[#1B4332] transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-[#1B4332]"
            >
              <span>{copyListFeedback}</span>
            </button>
            <button
              type="button"
              onClick={handleDownloadJson}
              disabled={items.length === 0}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-lg border border-[#D6D1C7] bg-white text-[#1C1917] hover:border-[#1B4332] disabled:opacity-45 disabled:cursor-default transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-[#1B4332]"
            >
              <Download className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Download JSON</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close stash"
              className="inline-flex items-center justify-center w-9 h-9 rounded-lg border border-[#D6D1C7] bg-white text-[#44403C] hover:border-[#1C1917] hover:text-[#1C1917] transition-colors shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-[#1B4332]"
            >
              <X className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto px-5 py-4">
          {items.length === 0 ? (
            <div className="py-14 text-center">
              <p className="font-serif text-lg text-[#292524]">Your stash is empty</p>
              <p className="mt-1.5 text-sm text-[#78716C] max-w-md mx-auto">
                Click the bookmark icon on any audiobook card or open a title and select Add to
                stash to build a listening queue or export list.
              </p>
            </div>
          ) : (
            <ul className="divide-y divide-[#E2DFD7]">
              {items.map((item) => (
                <li key={item.id} className="py-3.5 flex items-center justify-between gap-4">
                  <div className="flex items-center gap-3.5 min-w-0">
                    <img
                      src={getThumbUrl(item.id)}
                      alt=""
                      referrerPolicy="no-referrer"
                      onError={(e) => {
                        (e.currentTarget as HTMLImageElement).style.display = 'none';
                      }}
                      className="w-11 h-11 rounded object-cover bg-[#E8E4DC] border border-[#DFDBD2] shrink-0"
                    />
                    <div className="min-w-0">
                      <a
                        href={getDetailsUrl(item.id)}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="font-serif font-medium text-[15px] text-[#1C1917] hover:text-[#1B4332] hover:underline line-clamp-1"
                      >
                        {item.title}
                      </a>
                      <div className="mt-0.5 flex flex-wrap items-center gap-x-1.5 text-xs text-[#78716C] tabular-nums">
                        {item.creator && <span className="truncate max-w-[240px]">{item.creator}</span>}
                        {item.creator && (item.year || item.runtime) && (
                          <span aria-hidden="true">·</span>
                        )}
                        {item.year && <span>{item.year}</span>}
                        {item.year && item.runtime && <span aria-hidden="true">·</span>}
                        {item.runtime && <span>{item.runtime}</span>}
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => openSavedAudiobook(item)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md border border-[#D6D1C7] bg-white text-[#1C1917] hover:border-[#1B4332] hover:text-[#1B4332] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      <Headphones className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Listen</span>
                    </button>
                    <a
                      href={getDetailsUrl(item.id)}
                      target="_blank"
                      rel="noopener noreferrer"
                      aria-label={`Open ${item.title} on archive.org`}
                      className="inline-flex items-center justify-center w-8 h-8 rounded-md border border-[#D6D1C7] bg-white text-[#57534E] hover:border-[#1B4332] hover:text-[#1B4332] transition-colors shrink-0"
                    >
                      <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
                    </a>
                    <button
                      type="button"
                      onClick={() => onRemove(item.id)}
                      aria-label={`Remove ${item.title} from stash`}
                      className="inline-flex items-center justify-center w-8 h-8 rounded-md border border-[#D6D1C7] bg-white text-[#78716C] hover:border-[#991B1B] hover:text-[#991B1B] transition-colors shrink-0 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </div>
  );
}
