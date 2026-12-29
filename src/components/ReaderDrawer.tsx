import { useMemo, useState } from 'react';
import { X, List, Bookmark as BookmarkIcon, Search, Trash2, Plus } from 'lucide-react';
import { Book, Bookmark } from '../types';

export type ReaderDrawerTab = 'toc' | 'bookmarks' | 'search';

interface ReaderDrawerProps {
  book: Book;
  bookmarks: Bookmark[];
  currentChapterIndex: number;
  initialTab: ReaderDrawerTab;
  onSelectChapter: (chapterIndex: number, paragraphIndex?: number) => void;
  onAddBookmark: () => void;
  onDeleteBookmark: (id: string) => void;
  onClose: () => void;
}

interface SearchHit {
  chapterIndex: number;
  chapterTitle: string;
  paragraphIndex: number;
  snippet: string;
}

export function ReaderDrawer({
  book,
  bookmarks,
  currentChapterIndex,
  initialTab,
  onSelectChapter,
  onAddBookmark,
  onDeleteBookmark,
  onClose,
}: ReaderDrawerProps) {
  const [tab, setTab] = useState<ReaderDrawerTab>(initialTab);
  const [query, setQuery] = useState('');

  const bookBookmarks = useMemo(
    () =>
      bookmarks
        .filter((b) => b.bookId === book.id)
        .sort((a, b) => b.createdAt - a.createdAt),
    [bookmarks, book.id]
  );

  const searchHits = useMemo<SearchHit[]>(() => {
    const q = query.trim().toLowerCase();
    if (q.length < 2) return [];
    const hits: SearchHit[] = [];
    book.chapters.forEach((chapter, chIdx) => {
      chapter.paragraphs.forEach((para, pIdx) => {
        const idx = para.toLowerCase().indexOf(q);
        if (idx !== -1 && hits.length < 60) {
          const start = Math.max(0, idx - 42);
          const end = Math.min(para.length, idx + q.length + 68);
          const prefix = start > 0 ? '…' : '';
          const suffix = end < para.length ? '…' : '';
          hits.push({
            chapterIndex: chIdx,
            chapterTitle: chapter.title,
            paragraphIndex: pIdx,
            snippet: prefix + para.slice(start, end) + suffix,
          });
        }
      });
    });
    return hits;
  }, [book.chapters, query]);

  const highlightText = (text: string, q: string) => {
    const clean = q.trim();
    if (!clean) return text;
    const escaped = clean.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const parts = text.split(new RegExp(`(${escaped})`, 'ig'));
    return parts.map((part, idx) =>
      part.toLowerCase() === clean.toLowerCase() ? (
        <mark
          key={idx}
          className="rounded px-0.5 text-[var(--text-primary)]"
          style={{ backgroundColor: 'var(--highlight-bg)' }}
        >
          {part}
        </mark>
      ) : (
        <span key={idx}>{part}</span>
      )
    );
  };

  return (
    <div className="fixed inset-0 z-50 flex justify-end">
      <button
        type="button"
        aria-label="Закрыть панель навигации"
        onClick={onClose}
        className="fixed inset-0 bg-[var(--bg-overlay)] animate-fade-in"
      />

      <aside
        role="dialog"
        aria-modal="true"
        aria-label="Навигация по книге"
        className="relative z-10 flex h-full w-full max-w-md flex-col bg-[var(--bg-surface)] animate-drawer-right"
        style={{
          borderLeft: '1px solid var(--border-subtle)',
          boxShadow: 'var(--shadow-sheet)',
        }}
      >
        {/* Header */}
        <div
          className="flex items-center justify-between gap-2 px-4 py-3 sm:px-5"
          style={{ borderBottom: '1px solid var(--border-subtle)' }}
        >
          <div className="min-w-0">
            <h2 className="truncate text-sm font-bold text-[var(--text-primary)]">
              {book.title}
            </h2>
            <p className="truncate text-xs text-[var(--text-muted)]">{book.author}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Закрыть"
            className="flex h-10 w-10 items-center justify-center rounded-full text-[var(--text-muted)] hover:bg-[var(--bg-surface-alt)] hover:text-[var(--text-primary)] shrink-0"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Tabs */}
        <div className="grid grid-cols-3 gap-1 px-4 pt-3 sm:px-5">
          <button
            type="button"
            onClick={() => setTab('toc')}
            className={`inline-flex min-h-[40px] items-center justify-center gap-1.5 rounded-xl text-xs font-semibold transition-colors whitespace-nowrap ${
              tab === 'toc'
                ? 'bg-[var(--accent-soft)] text-[var(--accent)]'
                : 'text-[var(--text-secondary)] hover:bg-[var(--bg-surface-alt)]'
            }`}
          >
            <List className="h-3.5 w-3.5" />
            <span>Оглавление</span>
          </button>
          <button
            type="button"
            onClick={() => setTab('bookmarks')}
            className={`inline-flex min-h-[40px] items-center justify-center gap-1.5 rounded-xl text-xs font-semibold transition-colors whitespace-nowrap ${
              tab === 'bookmarks'
                ? 'bg-[var(--accent-soft)] text-[var(--accent)]'
                : 'text-[var(--text-secondary)] hover:bg-[var(--bg-surface-alt)]'
            }`}
          >
            <BookmarkIcon className="h-3.5 w-3.5" />
            <span>Закладки ({bookBookmarks.length})</span>
          </button>
          <button
            type="button"
            onClick={() => setTab('search')}
            className={`inline-flex min-h-[40px] items-center justify-center gap-1.5 rounded-xl text-xs font-semibold transition-colors whitespace-nowrap ${
              tab === 'search'
                ? 'bg-[var(--accent-soft)] text-[var(--accent)]'
                : 'text-[var(--text-secondary)] hover:bg-[var(--bg-surface-alt)]'
            }`}
          >
            <Search className="h-3.5 w-3.5" />
            <span>Поиск</span>
          </button>
        </div>

        {/* Content */}
        <div className="mt-2 flex-1 overflow-y-auto px-4 pb-8 pt-2 sm:px-5">
          {tab === 'toc' && (
            <ul className="divide-y divide-[var(--border-subtle)]">
              {book.chapters.map((chapter, idx) => {
                const active = idx === currentChapterIndex;
                return (
                  <li key={chapter.id}>
                    <button
                      type="button"
                      onClick={() => {
                        onSelectChapter(idx, 0);
                        onClose();
                      }}
                      className={`flex min-h-[52px] w-full items-center justify-between gap-3 py-3 text-left transition-colors ${
                        active
                          ? 'font-semibold text-[var(--accent)]'
                          : 'text-[var(--text-primary)] hover:text-[var(--accent)]'
                      }`}
                    >
                      <span className="line-clamp-2 text-sm">{chapter.title}</span>
                      <span className="font-mono-num shrink-0 text-xs text-[var(--text-muted)]">
                        {idx + 1}
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          )}

          {tab === 'bookmarks' && (
            <div>
              <button
                type="button"
                onClick={onAddBookmark}
                className="mb-4 inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl bg-[var(--accent)] px-4 text-sm font-semibold text-[var(--accent-text)] transition-colors hover:bg-[var(--accent-hover)]"
              >
                <Plus className="h-4 w-4" />
                <span>Добавить закладку на текущем месте</span>
              </button>

              {bookBookmarks.length === 0 ? (
                <div className="py-12 text-center text-sm text-[var(--text-muted)]">
                  Закладок в этой книге пока нет.
                </div>
              ) : (
                <ul className="space-y-3">
                  {bookBookmarks.map((bm) => (
                    <li
                      key={bm.id}
                      className="rounded-2xl bg-[var(--bg-surface-alt)] p-3.5"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <button
                          type="button"
                          onClick={() => {
                            onSelectChapter(bm.chapterIndex, bm.paragraphIndex);
                            onClose();
                          }}
                          className="min-w-0 flex-1 text-left"
                        >
                          <p className="text-xs font-semibold text-[var(--accent)] truncate">
                            {bm.chapterTitle}
                          </p>
                          <p className="mt-1 font-reader-lora text-sm leading-relaxed text-[var(--text-primary)] line-clamp-2">
                            «{bm.snippet}»
                          </p>
                        </button>
                        <button
                          type="button"
                          onClick={() => onDeleteBookmark(bm.id)}
                          aria-label="Удалить закладку"
                          className="flex h-9 w-9 items-center justify-center rounded-lg text-[var(--text-muted)] hover:bg-[var(--danger-soft)] hover:text-[var(--danger)] shrink-0"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          )}

          {tab === 'search' && (
            <div>
              <div className="relative">
                <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--text-muted)]" />
                <input
                  type="search"
                  autoFocus
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Найти слово или фразу в книге…"
                  className="min-h-[44px] w-full rounded-xl bg-[var(--bg-surface-alt)] pl-10 pr-4 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none focus:ring-2 focus:ring-[var(--accent)]"
                />
              </div>

              {query.trim().length < 2 ? (
                <p className="mt-8 text-center text-sm text-[var(--text-muted)]">
                  Введите минимум 2 символа для поиска по всем главам.
                </p>
              ) : searchHits.length === 0 ? (
                <p className="mt-8 text-center text-sm text-[var(--text-muted)]">
                  Совпадений не найдено.
                </p>
              ) : (
                <div className="mt-4">
                  <p className="mb-2 text-xs text-[var(--text-muted)]">
                    Найдено: <span className="font-mono-num">{searchHits.length}</span>
                  </p>
                  <ul className="space-y-2.5">
                    {searchHits.map((hit, idx) => (
                      <li key={`${hit.chapterIndex}-${hit.paragraphIndex}-${idx}`}>
                        <button
                          type="button"
                          onClick={() => {
                            onSelectChapter(hit.chapterIndex, hit.paragraphIndex);
                            onClose();
                          }}
                          className="w-full rounded-2xl bg-[var(--bg-surface-alt)] p-3.5 text-left transition-colors hover:bg-[var(--accent-soft)]"
                        >
                          <p className="text-xs font-semibold text-[var(--text-secondary)] truncate">
                            {hit.chapterTitle}
                          </p>
                          <p className="mt-1 font-reader-lora text-sm leading-relaxed text-[var(--text-primary)]">
                            {highlightText(hit.snippet, query)}
                          </p>
                        </button>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          )}
        </div>
      </aside>
    </div>
  );
}
