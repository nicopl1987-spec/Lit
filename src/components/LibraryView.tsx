import React, { useRef, useState } from 'react';
import { BookOpen, FileUp, Loader2, Trash2, BookMarked } from 'lucide-react';
import { Book, BookFormat } from '../types';
import { BookCover } from './BookCover';

interface LibraryViewProps {
  books: Book[];
  activeBookId: string;
  dueWordsCount: number;
  savedWordsCount: number;
  importing: boolean;
  importError: string | null;
  onClearImportError: () => void;
  onOpenBook: (book: Book) => void;
  onImportFiles: (files: FileList) => void;
  onDeleteBook: (bookId: string) => void;
  onOpenTrainer: () => void;
}

const FORMAT_FILTERS: Array<'ALL' | BookFormat> = ['ALL', 'EPUB', 'FB2', 'TXT', 'MD', 'HTML', 'PDF'];

export function LibraryView({
  books,
  activeBookId,
  dueWordsCount,
  savedWordsCount,
  importing,
  importError,
  onClearImportError,
  onOpenBook,
  onImportFiles,
  onDeleteBook,
  onOpenTrainer,
}: LibraryViewProps) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [formatFilter, setFormatFilter] = useState<'ALL' | BookFormat>('ALL');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const sortedBooks = [...books].sort((a, b) => (b.lastReadAt || b.addedAt) - (a.lastReadAt || a.addedAt));
  const lastReadBook = sortedBooks.find((b) => b.id === activeBookId) || sortedBooks[0];
  const filteredBooks = formatFilter === 'ALL'
    ? sortedBooks
    : sortedBooks.filter((b) => b.format === formatFilter);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files.length > 0) {
      onImportFiles(e.target.files);
      e.target.value = '';
    }
  };

  return (
    <div className="mx-auto w-full max-w-6xl px-4 pb-24 pt-6 sm:px-6 lg:pb-12">
      <input
        ref={fileInputRef}
        type="file"
        multiple
        accept=".epub,.fb2,.txt,.md,.html,.htm,.pdf"
        onChange={handleFileChange}
        className="hidden"
      />

      {/* Header row */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-balance text-2xl font-bold tracking-tight text-[var(--text-primary)] sm:text-3xl">
            Библиотека
          </h1>
          <p className="mt-1 text-sm text-[var(--text-secondary)]">
            {books.length} {books.length === 1 ? 'книга' : books.length < 5 ? 'книги' : 'книг'}
            <span className="mx-2 text-[var(--text-muted)]" aria-hidden="true">·</span>
            EPUB, FB2, TXT, MD, HTML, PDF
          </p>
        </div>

        <button
          type="button"
          onClick={() => fileInputRef.current?.click()}
          disabled={importing}
          className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl bg-[var(--accent)] px-5 py-2.5 text-sm font-semibold text-[var(--accent-text)] transition-colors hover:bg-[var(--accent-hover)] disabled:opacity-60 whitespace-nowrap shrink-0"
        >
          {importing ? <Loader2 className="h-4 w-4 animate-spin" /> : <FileUp className="h-4 w-4" />}
          <span>{importing ? 'Импорт книги…' : 'Импортировать книгу'}</span>
        </button>
      </div>

      {importError && (
        <div className="mt-4 flex items-center justify-between gap-4 rounded-xl bg-[var(--danger-soft)] px-4 py-3 text-sm text-[var(--danger)]">
          <span>{importError}</span>
          <button
            type="button"
            onClick={onClearImportError}
            className="text-xs font-semibold underline whitespace-nowrap shrink-0"
          >
            Скрыть
          </button>
        </div>
      )}

      {/* Continue Reading Anchor + Vocabulary Review */}
      {lastReadBook && (
        <section className="mt-6 grid grid-cols-1 gap-4 lg:grid-cols-3">
          <button
            type="button"
            onClick={() => onOpenBook(lastReadBook)}
            className="group flex items-stretch gap-5 rounded-2xl bg-[var(--bg-surface)] p-4 text-left transition-transform active:scale-[0.99] sm:p-5 lg:col-span-2"
            style={{
              border: '1px solid var(--border-subtle)',
              boxShadow: 'var(--shadow-card)',
            }}
          >
            <BookCover book={lastReadBook} className="h-32 w-22 shrink-0 sm:h-36 sm:w-24" compact />
            <div className="flex min-w-0 flex-1 flex-col justify-between py-0.5">
              <div>
                <p className="text-xs font-medium text-[var(--text-muted)]">
                  Продолжить чтение
                  <span className="mx-1.5" aria-hidden="true">·</span>
                  {lastReadBook.format}
                </p>
                <h2 className="mt-1 font-reader-lora text-lg font-semibold leading-snug text-[var(--text-primary)] line-clamp-2 sm:text-xl">
                  {lastReadBook.title}
                </h2>
                <p className="mt-0.5 text-sm text-[var(--text-secondary)] truncate">
                  {lastReadBook.author}
                </p>
              </div>

              <div className="mt-4">
                <div className="flex items-center justify-between text-xs text-[var(--text-secondary)]">
                  <span className="truncate">
                    {lastReadBook.chapters[lastReadBook.currentChapterIndex]?.title || 'Глава 1'}
                  </span>
                  <span className="font-mono-num ml-3 shrink-0 font-medium text-[var(--text-primary)]">
                    {lastReadBook.progress}%
                  </span>
                </div>
                <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-[var(--bg-surface-alt)]">
                  <div
                    className="h-full rounded-full bg-[var(--accent)] transition-all duration-300"
                    style={{ width: `${Math.max(lastReadBook.progress, 2)}%` }}
                  />
                </div>
              </div>
            </div>
          </button>

          <div
            className="flex flex-col justify-between rounded-2xl bg-[var(--bg-surface)] p-5"
            style={{
              border: '1px solid var(--border-subtle)',
              boxShadow: 'var(--shadow-card)',
            }}
          >
            <div>
              <p className="text-xs font-medium text-[var(--text-muted)]">Словарь SM-2</p>
              <div className="mt-2 flex items-baseline gap-2">
                <span className="font-mono-num text-3xl font-bold text-[var(--text-primary)]">
                  {dueWordsCount}
                </span>
                <span className="text-sm text-[var(--text-secondary)]">
                  {dueWordsCount === 1 ? 'слово к повтору' : dueWordsCount < 5 && dueWordsCount > 0 ? 'слова к повтору' : 'слов к повтору'}
                </span>
              </div>
              <p className="mt-1.5 text-xs text-[var(--text-muted)]">
                Всего в словаре: <span className="font-mono-num">{savedWordsCount}</span>
              </p>
            </div>

            <button
              type="button"
              onClick={onOpenTrainer}
              className="mt-5 inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl bg-[var(--bg-surface-alt)] px-4 py-2.5 text-sm font-semibold text-[var(--text-primary)] transition-colors hover:bg-[var(--accent-soft)] hover:text-[var(--accent)]"
            >
              <BookMarked className="h-4 w-4" />
              <span>Открыть тренажёр</span>
            </button>
          </div>
        </section>
      )}

      {/* Format Filter Tabs */}
      <div className="mt-8 flex items-center gap-1.5 overflow-x-auto pb-1">
        {FORMAT_FILTERS.map((fmt) => {
          const active = formatFilter === fmt;
          return (
            <button
              key={fmt}
              type="button"
              onClick={() => setFormatFilter(fmt)}
              className={`min-h-[38px] rounded-lg px-3.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                active
                  ? 'bg-[var(--text-primary)] text-[var(--bg-canvas)]'
                  : 'bg-[var(--bg-surface-alt)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
              }`}
            >
              {fmt === 'ALL' ? 'Все форматы' : fmt}
            </button>
          );
        })}
      </div>

      {/* Book Grid */}
      {filteredBooks.length === 0 ? (
        <div
          className="mt-6 flex flex-col items-center justify-center rounded-2xl bg-[var(--bg-surface)] px-6 py-14 text-center"
          style={{ border: '1px solid var(--border-subtle)' }}
        >
          <BookOpen className="h-10 w-10 text-[var(--text-muted)]" />
          <p className="mt-3 text-base font-semibold text-[var(--text-primary)]">
            В этом формате пока нет книг
          </p>
          <p className="mt-1 max-w-sm text-sm text-[var(--text-secondary)]">
            Импортируйте файл с устройства или выберите другой фильтр форматов.
          </p>
        </div>
      ) : (
        <div className="mt-5 grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4 sm:gap-6">
          {filteredBooks.map((book) => {
            const isDeleting = confirmDeleteId === book.id;
            return (
              <article key={book.id} className="group flex flex-col">
                <button
                  type="button"
                  onClick={() => onOpenBook(book)}
                  className="relative aspect-[3/4] w-full text-left transition-transform duration-150 group-hover:-translate-y-0.5 active:scale-[0.98]"
                >
                  <BookCover book={book} className="h-full w-full" />
                </button>

                <div className="mt-3 flex flex-1 flex-col">
                  <button
                    type="button"
                    onClick={() => onOpenBook(book)}
                    className="text-left"
                  >
                    <h3 className="font-reader-lora text-sm font-semibold leading-snug text-[var(--text-primary)] line-clamp-2 sm:text-[15px]">
                      {book.title}
                    </h3>
                    <p className="mt-0.5 text-xs text-[var(--text-secondary)] truncate">
                      {book.author}
                    </p>
                  </button>

                  <div className="mt-auto pt-2.5">
                    <div className="flex items-center justify-between text-[12px] text-[var(--text-muted)]">
                      <span>
                        {book.format}
                        <span className="mx-1.5" aria-hidden="true">·</span>
                        <span className="font-mono-num">{book.progress}%</span>
                      </span>
                      {!book.isSample && (
                        isDeleting ? (
                          <div className="flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() => {
                                onDeleteBook(book.id);
                                setConfirmDeleteId(null);
                              }}
                              className="font-semibold text-[var(--danger)] hover:underline"
                            >
                              Удалить
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteId(null)}
                              className="text-[var(--text-muted)] hover:text-[var(--text-primary)]"
                            >
                              Нет
                            </button>
                          </div>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(book.id)}
                            aria-label={`Удалить книгу ${book.title}`}
                            className="rounded-md p-1 text-[var(--text-muted)] transition-colors hover:bg-[var(--danger-soft)] hover:text-[var(--danger)]"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        )
                      )}
                    </div>
                    <div className="mt-1.5 h-1 w-full overflow-hidden rounded-full bg-[var(--bg-surface-alt)]">
                      <div
                        className="h-full rounded-full bg-[var(--accent)]"
                        style={{ width: `${book.progress}%` }}
                      />
                    </div>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
