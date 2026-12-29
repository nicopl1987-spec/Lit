import { useState } from 'react';
import { BookOpen } from 'lucide-react';
import { Book } from '../types';

interface BookCoverProps {
  book: Book;
  className?: string;
  compact?: boolean;
}

export function BookCover({ book, className = '', compact = false }: BookCoverProps) {
  const [imgFailed, setImgFailed] = useState(false);

  if (book.coverUrl && !imgFailed) {
    return (
      <div
        className={`relative overflow-hidden rounded-xl bg-[var(--bg-surface-alt)] ${className}`}
        style={{ boxShadow: 'var(--cover-shadow)' }}
      >
        <img
          src={book.coverUrl}
          alt={`Обложка книги ${book.title}`}
          referrerPolicy="no-referrer"
          onError={() => setImgFailed(true)}
          className="h-full w-full object-cover"
        />
        <div
          className="pointer-events-none absolute inset-0"
          style={{
            boxShadow: 'inset 3px 0 10px rgba(0,0,0,0.18), inset 0 0 0 1px rgba(255,255,255,0.08)',
          }}
        />
      </div>
    );
  }

  return (
    <div
      className={`relative flex flex-col justify-between overflow-hidden rounded-xl p-4 text-white ${className}`}
      style={{
        background: `linear-gradient(155deg, ${book.coverAccent} 0%, #161a20 100%)`,
        boxShadow: 'var(--cover-shadow)',
      }}
    >
      <div className="flex items-center justify-between opacity-75">
        <span className="font-mono-num text-[11px] tracking-wider">{book.format}</span>
        {!compact && <BookOpen className="h-4 w-4" />}
      </div>
      <div className="space-y-1.5">
        <p className={`font-reader-lora font-semibold leading-snug line-clamp-3 ${compact ? 'text-xs' : 'text-sm sm:text-base'}`}>
          {book.title}
        </p>
        {!compact && (
          <p className="text-xs text-white/75 line-clamp-1">
            {book.author}
          </p>
        )}
      </div>
    </div>
  );
}
