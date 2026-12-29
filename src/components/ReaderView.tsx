import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  Bookmark as BookmarkIcon,
  BookmarkCheck,
  ChevronLeft,
  ChevronRight,
  List,
  Search,
  Languages,
  Loader2,
  EyeOff,
  ExternalLink,
} from 'lucide-react';
import {
  Book,
  Bookmark,
  ParagraphTranslationResult,
  ReaderSettings,
  ThemeId,
} from '../types';
import { normalizeWord } from '../lib/offlineDict';
import { buildGoogleTranslateUrl } from '../lib/translator';
import { ReaderDrawer, ReaderDrawerTab } from './ReaderDrawer';
import { ReaderSettingsSheet } from './ReaderSettingsSheet';

interface ReaderViewProps {
  book: Book;
  bookmarks: Bookmark[];
  settings: ReaderSettings;
  savedWordSet: Set<string>;
  activeWord: string | null;
  paragraphTranslations: Record<string, ParagraphTranslationResult>;
  translatingParagraphKey: string | null;
  paragraphError: { key: string; message: string } | null;
  onBack: () => void;
  onUpdateSettings: (patch: Partial<ReaderSettings>) => void;
  onProgressChange: (chapterIndex: number, paragraphIndex: number, progress: number) => void;
  onWordTap: (word: string, paragraphText: string, paragraphIndex: number) => void;
  onTranslateParagraph: (key: string, text: string) => void;
  onAddBookmark: (chapterIndex: number, paragraphIndex: number) => void;
  onDeleteBookmark: (id: string) => void;
}

const FONT_CLASS: Record<ReaderSettings['fontFamily'], string> = {
  lora: 'font-reader-lora',
  source: 'font-reader-source',
  manrope: 'font-reader-manrope',
  mono: 'font-reader-mono',
};

const MAX_WIDTH_CLASS: Record<ReaderSettings['marginSize'], string> = {
  compact: 'max-w-[780px] px-4 sm:px-6',
  normal: 'max-w-[680px] px-5 sm:px-8',
  wide: 'max-w-[580px] px-7 sm:px-10',
};

const THEME_SWATCHES: Array<{ id: ThemeId; color: string; border: string; label: string }> = [
  { id: 'light', color: '#faf9f6', border: '#c7c3ba', label: 'Светлая' },
  { id: 'sepia', color: '#f4ecd8', border: '#bda984', label: 'Сепия' },
  { id: 'night', color: '#161b22', border: '#3e4c5e', label: 'Ночь' },
  { id: 'oled', color: '#000000', border: '#45454b', label: 'OLED' },
];

export function ReaderView({
  book,
  bookmarks,
  settings,
  savedWordSet,
  activeWord,
  paragraphTranslations,
  translatingParagraphKey,
  paragraphError,
  onBack,
  onUpdateSettings,
  onProgressChange,
  onWordTap,
  onTranslateParagraph,
  onAddBookmark,
  onDeleteBookmark,
}: ReaderViewProps) {
  const [chapterIndex, setChapterIndex] = useState(
    Math.min(book.currentChapterIndex || 0, Math.max(0, book.chapters.length - 1))
  );
  const [highlightedPara, setHighlightedPara] = useState<number | null>(null);
  const [hiddenTranslations, setHiddenTranslations] = useState<Record<string, boolean>>({});
  const [drawerTab, setDrawerTab] = useState<ReaderDrawerTab | null>(null);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [selectedPhrase, setSelectedPhrase] = useState<string>('');
  const contentRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setChapterIndex(Math.min(book.currentChapterIndex || 0, Math.max(0, book.chapters.length - 1)));
  }, [book.id]);

  const totalChapters = Math.max(1, book.chapters.length);
  const chapter = book.chapters[chapterIndex] || book.chapters[0];

  const chapterBookmark = useMemo(
    () =>
      bookmarks.find(
        (b) => b.bookId === book.id && b.chapterIndex === chapterIndex
      ),
    [bookmarks, book.id, chapterIndex]
  );

  // Track text selection for multi-word phrase lookup / Google Translate handoff
  useEffect(() => {
    const handleSelection = () => {
      const sel = window.getSelection()?.toString().trim() || '';
      if (sel.includes(' ') && sel.length >= 4 && sel.length <= 280) {
        setSelectedPhrase(sel);
      } else if (!sel) {
        setSelectedPhrase('');
      }
    };
    document.addEventListener('mouseup', handleSelection);
    document.addEventListener('touchend', handleSelection);
    return () => {
      document.removeEventListener('mouseup', handleSelection);
      document.removeEventListener('touchend', handleSelection);
    };
  }, []);

  const calcProgress = (chIdx: number, paraRatio = 0) => {
    if (totalChapters === 1) return Math.round(Math.max(10, Math.min(100, paraRatio * 100 || 100)));
    return Math.round(Math.min(100, ((chIdx + paraRatio) / totalChapters) * 100));
  };

  const goToChapter = (nextIdx: number, paragraphIndex = 0) => {
    const safeIdx = Math.max(0, Math.min(totalChapters - 1, nextIdx));
    setChapterIndex(safeIdx);
    onProgressChange(safeIdx, paragraphIndex, calcProgress(safeIdx, paragraphIndex / Math.max(1, book.chapters[safeIdx]?.paragraphs.length || 1)));

    if (paragraphIndex > 0) {
      setHighlightedPara(paragraphIndex);
      window.setTimeout(() => {
        const el = document.getElementById(`reader-p-${safeIdx}-${paragraphIndex}`);
        el?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }, 60);
      window.setTimeout(() => setHighlightedPara(null), 2600);
    } else {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  const handleToggleBookmark = () => {
    if (chapterBookmark) {
      onDeleteBookmark(chapterBookmark.id);
    } else {
      onAddBookmark(chapterIndex, 0);
    }
  };

  const renderInteractiveParagraph = (text: string, pIdx: number) => {
    const tokens = text.split(/([a-zA-Zа-яА-ЯёЁäöüßéèêëàâîïôùûçñáíóú'-]+)/g);
    return tokens.map((token, idx) => {
      const cleaned = normalizeWord(token);
      const isWord = cleaned.length > 0 && /[a-zA-Zа-яА-ЯёЁäöüßéèêëàâîïôùûçñáíóú]/.test(token);
      if (!isWord) return <span key={idx}>{token}</span>;

      const isActive = activeWord && normalizeWord(activeWord) === cleaned;
      const isSaved = settings.highlightSavedWords && savedWordSet.has(cleaned);

      return (
        <span
          key={idx}
          role="button"
          tabIndex={0}
          onClick={(e) => {
            const sel = window.getSelection()?.toString().trim() || '';
            if (sel.includes(' ')) return; // allow multi-word selection
            e.stopPropagation();
            onWordTap(token.replace(/^[^a-zA-Zа-яА-ЯёЁäöüßéèêëàâîïôùûçñáíóú]+|[^a-zA-Zа-яА-ЯёЁäöüßéèêëàâîïôùûçñáíóú]+$/g, ''), text, pIdx);
          }}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              onWordTap(cleaned, text, pIdx);
            }
          }}
          className={`reader-word ${isActive ? 'reader-word-active' : ''} ${
            isSaved ? 'reader-word-saved' : ''
          }`}
        >
          {token}
        </span>
      );
    });
  };

  const currentProgress = calcProgress(chapterIndex, 0.25);

  return (
    <div className="min-h-screen bg-[var(--bg-canvas)] text-[var(--text-primary)]">
      {/* Compact Sticky Top Reader Bar */}
      <header
        className="sticky top-0 z-30 flex h-14 items-center justify-between gap-2 px-2 backdrop-blur-md sm:px-4 pt-safe"
        style={{
          backgroundColor: 'var(--bg-glass)',
          borderBottom: '1px solid var(--border-subtle)',
        }}
      >
        <div className="flex min-w-0 items-center gap-1">
          <button
            type="button"
            onClick={onBack}
            aria-label="Вернуться в библиотеку"
            className="flex h-11 w-11 items-center justify-center rounded-full text-[var(--text-primary)] transition-colors hover:bg-[var(--bg-surface-alt)] shrink-0"
          >
            <ArrowLeft className="h-5 w-5" />
          </button>
          <div className="min-w-0 pr-2">
            <p className="truncate text-sm font-semibold text-[var(--text-primary)]">
              {book.title}
            </p>
            <p className="truncate text-[11px] text-[var(--text-muted)]">
              {chapter?.title}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-0.5 shrink-0">
          <button
            type="button"
            onClick={() => setDrawerTab('search')}
            aria-label="Поиск по книге"
            className="flex h-11 w-11 items-center justify-center rounded-full text-[var(--text-secondary)] transition-colors hover:bg-[var(--bg-surface-alt)] hover:text-[var(--text-primary)]"
          >
            <Search className="h-4.5 w-4.5" />
          </button>
          <button
            type="button"
            onClick={handleToggleBookmark}
            aria-label={chapterBookmark ? 'Удалить закладку' : 'Поставить закладку'}
            className={`flex h-11 w-11 items-center justify-center rounded-full transition-colors hover:bg-[var(--bg-surface-alt)] ${
              chapterBookmark ? 'text-[var(--accent)]' : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
            }`}
          >
            {chapterBookmark ? <BookmarkCheck className="h-4.5 w-4.5" /> : <BookmarkIcon className="h-4.5 w-4.5" />}
          </button>
          <button
            type="button"
            onClick={() => setDrawerTab('toc')}
            aria-label="Оглавление и закладки"
            className="flex h-11 w-11 items-center justify-center rounded-full text-[var(--text-secondary)] transition-colors hover:bg-[var(--bg-surface-alt)] hover:text-[var(--text-primary)]"
          >
            <List className="h-5 w-5" />
          </button>
          <button
            type="button"
            onClick={() => setSettingsOpen(true)}
            aria-label="Настройки шрифта и темы"
            className="flex h-11 min-w-[44px] items-center justify-center rounded-full px-2 text-sm font-bold text-[var(--text-primary)] transition-colors hover:bg-[var(--bg-surface-alt)]"
          >
            Аа
          </button>
        </div>
      </header>

      {/* Multi-word phrase action bar when user selects a phrase */}
      {selectedPhrase && (
        <div className="fixed left-1/2 top-16 z-40 flex -translate-x-1/2 items-center gap-1 rounded-2xl bg-[var(--bg-surface)] px-2 py-1.5 animate-fade-in" style={{ border: '1px solid var(--border-strong)', boxShadow: 'var(--shadow-card)' }}>
          <button
            type="button"
            onClick={() => {
              onWordTap(selectedPhrase, selectedPhrase, 0);
              setSelectedPhrase('');
            }}
            className="inline-flex min-h-[36px] items-center gap-1.5 rounded-xl bg-[var(--accent)] px-3 text-xs font-semibold text-[var(--accent-text)] whitespace-nowrap"
          >
            <Languages className="h-3.5 w-3.5" />
            <span>Перевести фразу</span>
          </button>
          <a
            href={buildGoogleTranslateUrl(selectedPhrase, book.language, settings.targetLang)}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex min-h-[36px] items-center gap-1.5 rounded-xl px-2.5 text-xs font-medium text-[var(--text-secondary)] hover:bg-[var(--bg-surface-alt)] whitespace-nowrap"
          >
            <ExternalLink className="h-3.5 w-3.5" />
            <span>Google</span>
          </a>
        </div>
      )}

      {/* Main Reading Column */}
      <main
        ref={contentRef}
        className={`mx-auto pb-32 pt-8 sm:pt-12 ${MAX_WIDTH_CLASS[settings.marginSize]}`}
      >
        <div className="mb-8">
          <p className="text-xs font-medium text-[var(--text-muted)]">
            {book.author}
            <span className="mx-1.5" aria-hidden="true">·</span>
            Глава {chapterIndex + 1} из {totalChapters}
          </p>
          <h1
            className={`mt-2 text-balance text-2xl font-bold leading-tight text-[var(--text-primary)] sm:text-3xl ${FONT_CLASS[settings.fontFamily]}`}
          >
            {chapter?.title}
          </h1>
          <p className="mt-2.5 text-xs text-[var(--text-muted)]">
            Нажмите на любое слово для перевода и озвучки
          </p>
        </div>

        <div className="space-y-6">
          {chapter?.paragraphs.map((para, pIdx) => {
            const pKey = `${book.id}:${chapter.id}:${pIdx}:${settings.targetLang}`;
            const pTranslation = paragraphTranslations[pKey];
            const isHidden = hiddenTranslations[pKey];
            const isTranslating = translatingParagraphKey === pKey;
            const err = paragraphError?.key === pKey ? paragraphError.message : null;
            const isHighlighted = highlightedPara === pIdx;

            return (
              <section
                key={pIdx}
                id={`reader-p-${chapterIndex}-${pIdx}`}
                className="group rounded-xl transition-colors"
                style={
                  isHighlighted
                    ? { backgroundColor: 'var(--highlight-bg)', padding: '8px 10px', margin: '0 -10px' }
                    : undefined
                }
              >
                <p
                  className={`${FONT_CLASS[settings.fontFamily]} text-[var(--text-primary)] ${
                    settings.textAlign === 'justify' ? 'text-justify hyphens-auto' : 'text-left'
                  }`}
                  style={{
                    fontSize: `${settings.fontSize}px`,
                    lineHeight: settings.lineHeight,
                  }}
                >
                  {renderInteractiveParagraph(para, pIdx)}
                </p>

                {/* Inline paragraph translate affordance */}
                <div className="mt-1.5 flex items-center gap-3">
                  {pTranslation && !isHidden ? (
                    <button
                      type="button"
                      onClick={() => setHiddenTranslations((prev) => ({ ...prev, [pKey]: true }))}
                      className="inline-flex items-center gap-1 text-[11px] font-medium text-[var(--text-muted)] hover:text-[var(--text-primary)]"
                    >
                      <EyeOff className="h-3 w-3" />
                      <span>Скрыть перевод абзаца</span>
                    </button>
                  ) : (
                    <button
                      type="button"
                      disabled={isTranslating}
                      onClick={() => {
                        if (pTranslation && isHidden) {
                          setHiddenTranslations((prev) => ({ ...prev, [pKey]: false }));
                        } else {
                          onTranslateParagraph(pKey, para);
                        }
                      }}
                      className="inline-flex items-center gap-1 text-[11px] font-medium text-[var(--text-muted)] opacity-80 transition-opacity hover:text-[var(--accent)] group-hover:opacity-100 disabled:opacity-60"
                    >
                      {isTranslating ? (
                        <>
                          <Loader2 className="h-3 w-3 animate-spin" />
                          <span>Переводим абзац…</span>
                        </>
                      ) : (
                        <>
                          <Languages className="h-3 w-3" />
                          <span>{pTranslation ? 'Показать перевод абзаца' : 'Перевести абзац'}</span>
                        </>
                      )}
                    </button>
                  )}
                </div>

                {err && (
                  <p className="mt-2 rounded-xl bg-[var(--danger-soft)] px-3 py-2 text-xs text-[var(--danger)]">
                    {err}
                  </p>
                )}

                {pTranslation && !isHidden && (
                  <div
                    className="mt-2.5 rounded-xl bg-[var(--bg-surface-alt)] px-4 py-3 animate-fade-in"
                    style={{ border: '1px solid var(--border-subtle)' }}
                  >
                    <p
                      className="text-[14px] leading-relaxed text-[var(--text-secondary)]"
                      style={{ fontSize: `${Math.max(13, settings.fontSize - 3)}px` }}
                    >
                      {pTranslation.translation}
                    </p>
                    {pTranslation.notes && (
                      <p className="mt-2 text-xs text-[var(--text-muted)]">
                        Примечание: {pTranslation.notes}
                      </p>
                    )}
                  </div>
                )}
              </section>
            );
          })}
        </div>

        {/* Chapter End Navigation */}
        <div
          className="mt-12 flex items-center justify-between gap-3 pt-6"
          style={{ borderTop: '1px solid var(--border-subtle)' }}
        >
          <button
            type="button"
            disabled={chapterIndex === 0}
            onClick={() => goToChapter(chapterIndex - 1)}
            className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl bg-[var(--bg-surface-alt)] px-4 text-sm font-semibold text-[var(--text-primary)] transition-colors hover:bg-[var(--accent-soft)] disabled:opacity-35"
          >
            <ChevronLeft className="h-4 w-4" />
            <span>Назад</span>
          </button>

          <span className="font-mono-num text-xs text-[var(--text-muted)]">
            {chapterIndex + 1} / {totalChapters}
          </span>

          <button
            type="button"
            disabled={chapterIndex >= totalChapters - 1}
            onClick={() => goToChapter(chapterIndex + 1)}
            className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl bg-[var(--accent)] px-4 text-sm font-semibold text-[var(--accent-text)] transition-colors hover:bg-[var(--accent-hover)] disabled:opacity-35"
          >
            <span>Далее</span>
            <ChevronRight className="h-4 w-4" />
          </button>
        </div>
      </main>

      {/* Bottom Sticky Reading Progress Bar */}
      <footer
        className="fixed bottom-0 left-0 right-0 z-30 px-3 py-2 backdrop-blur-md pb-safe"
        style={{
          backgroundColor: 'var(--bg-glass)',
          borderTop: '1px solid var(--border-subtle)',
        }}
      >
        <div className="mx-auto flex max-w-4xl items-center justify-between gap-3">
          <div className="flex min-w-0 flex-1 items-center gap-3">
            <button
              type="button"
              disabled={chapterIndex === 0}
              onClick={() => goToChapter(chapterIndex - 1)}
              aria-label="Предыдущая глава"
              className="flex h-9 w-9 items-center justify-center rounded-full text-[var(--text-secondary)] hover:bg-[var(--bg-surface-alt)] disabled:opacity-30 shrink-0"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>

            <div className="flex min-w-0 flex-1 items-center gap-2.5">
              <input
                type="range"
                min={0}
                max={Math.max(0, totalChapters - 1)}
                step={1}
                value={chapterIndex}
                onChange={(e) => goToChapter(Number(e.target.value))}
                aria-label="Переход по главам"
                className="lectora-slider w-full"
              />
              <span className="font-mono-num shrink-0 text-xs font-medium text-[var(--text-secondary)]">
                {currentProgress}%
              </span>
            </div>

            <button
              type="button"
              disabled={chapterIndex >= totalChapters - 1}
              onClick={() => goToChapter(chapterIndex + 1)}
              aria-label="Следующая глава"
              className="flex h-9 w-9 items-center justify-center rounded-full text-[var(--text-secondary)] hover:bg-[var(--bg-surface-alt)] disabled:opacity-30 shrink-0"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>

          {/* Quick Theme Swatches */}
          <div className="hidden items-center gap-1.5 sm:flex shrink-0">
            {THEME_SWATCHES.map((sw) => (
              <button
                key={sw.id}
                type="button"
                title={`Тема: ${sw.label}`}
                aria-label={`Тема ${sw.label}`}
                onClick={() => onUpdateSettings({ theme: sw.id })}
                className={`h-6 w-6 rounded-full border transition-transform ${
                  settings.theme === sw.id ? 'scale-110 ring-2 ring-[var(--accent)] ring-offset-1 ring-offset-[var(--bg-canvas)]' : ''
                }`}
                style={{ backgroundColor: sw.color, borderColor: sw.border }}
              />
            ))}
          </div>
        </div>
      </footer>

      {/* Navigation Drawer (TOC / Bookmarks / Search) */}
      {drawerTab && (
        <ReaderDrawer
          book={book}
          bookmarks={bookmarks}
          currentChapterIndex={chapterIndex}
          initialTab={drawerTab}
          onSelectChapter={goToChapter}
          onAddBookmark={() => onAddBookmark(chapterIndex, 0)}
          onDeleteBookmark={onDeleteBookmark}
          onClose={() => setDrawerTab(null)}
        />
      )}

      {/* Typography & Theme Settings Sheet */}
      {settingsOpen && (
        <ReaderSettingsSheet
          settings={settings}
          onUpdate={onUpdateSettings}
          onClose={() => setSettingsOpen(false)}
        />
      )}
    </div>
  );
}
