import { useState } from 'react';
import { Bookmark, Headphones } from 'lucide-react';
import type { ArchiveDoc } from '../types/archive';
import { getThumbUrl } from '../lib/archiveApi';

interface AudiobookCardProps {
  doc: ArchiveDoc;
  isStashed: boolean;
  onOpen: (doc: ArchiveDoc) => void;
  onToggleStash: (doc: ArchiveDoc) => void;
}

export function AudiobookCard({ doc, isStashed, onOpen, onToggleStash }: AudiobookCardProps) {
  const [imgFailed, setImgFailed] = useState(false);

  const metaParts: string[] = [];
  metaParts.push(doc.year ? String(doc.year) : 'Year unknown');
  if (doc.runtime) metaParts.push(doc.runtime);
  metaParts.push(`${doc.downloads.toLocaleString()} listens`);

  return (
    <article className="group relative flex flex-col bg-white border border-[#E2DFD7] rounded-lg overflow-hidden transition-[transform,border-color] duration-150 ease-out hover:-translate-y-0.5 hover:border-[#1B4332]">
      <button
        type="button"
        onClick={() => onOpen(doc)}
        className="flex flex-col flex-1 text-left focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-[#1B4332] cursor-pointer"
      >
        <div className="relative aspect-square w-full bg-[#ECE8DF] overflow-hidden border-b border-[#E8E4DC]">
          {!imgFailed ? (
            <img
              src={getThumbUrl(doc.identifier)}
              alt={`Cover artwork for ${doc.title}`}
              loading="lazy"
              referrerPolicy="no-referrer"
              onError={() => setImgFailed(true)}
              className="w-full h-full object-cover transition-transform duration-200 ease-out group-hover:scale-[1.02]"
            />
          ) : (
            <div className="w-full h-full flex flex-col items-center justify-center p-5 text-center bg-gradient-to-b from-[#EDEAE2] to-[#E2DDD2] text-[#44403C]">
              <div className="w-10 h-10 rounded-full border border-[#C9C2B4] flex items-center justify-center mb-3 text-[#1B4332]">
                <Headphones className="w-4 h-4" aria-hidden="true" />
              </div>
              <p className="font-serif text-sm font-medium leading-snug line-clamp-3 text-[#292524]">
                {doc.title}
              </p>
              {doc.creator && (
                <p className="mt-1.5 text-[11px] text-[#78716C] line-clamp-1">{doc.creator}</p>
              )}
            </div>
          )}
        </div>

        <div className="flex flex-col flex-1 p-3.5">
          <h3 className="font-serif font-medium text-[15px] leading-snug text-[#1C1917] line-clamp-2 group-hover:text-[#1B4332] transition-colors">
            {doc.title}
          </h3>
          <p className="mt-1 text-[13px] text-[#57534E] truncate">
            {doc.creator || 'Narrator / author unlisted'}
          </p>
          <div className="mt-auto pt-3 flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-[12px] text-[#78716C] tabular-nums">
            {metaParts.map((part, idx) => (
              <span key={`${doc.identifier}-m-${idx}`} className="inline-flex items-center gap-1.5">
                {idx > 0 && (
                  <span aria-hidden="true" className="text-[#C7C1B5]">
                    ·
                  </span>
                )}
                <span>{part}</span>
              </span>
            ))}
          </div>
        </div>
      </button>

      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          onToggleStash(doc);
        }}
        aria-label={isStashed ? `Remove ${doc.title} from stash` : `Save ${doc.title} to stash`}
        aria-pressed={isStashed}
        title={isStashed ? 'In your stash' : 'Save to stash'}
        className={`absolute top-2.5 right-2.5 z-10 w-8 h-8 rounded-md flex items-center justify-center transition-colors duration-150 cursor-pointer focus-visible:outline-2 focus-visible:outline-[#1B4332] ${
          isStashed
            ? 'bg-[#1B4332] text-[#F7F6F2]'
            : 'bg-[#1C1917]/70 text-[#F7F6F2] opacity-90 hover:bg-[#1B4332]'
        }`}
      >
        <Bookmark className="w-4 h-4" fill={isStashed ? 'currentColor' : 'none'} aria-hidden="true" />
      </button>
    </article>
  );
}
