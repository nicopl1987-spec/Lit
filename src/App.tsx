import { useEffect, useMemo, useState } from 'react';
import { BookOpen, Library, BookMarked, Download } from 'lucide-react';
import {
  AppTab,
  Book,
  Bookmark,
  CachedTranslation,
  ParagraphTranslationResult,
  ReaderSettings,
  SavedWord,
  WordLookupResult,
} from './types';
import { SAMPLE_BOOKS, INITIAL_SAVED_WORDS } from './lib/sampleBooks';
import {
  clearTranslationCaches,
  deleteImportedBook,
  loadBookmarks,
  loadImportedBooks,
  loadInstalledPacks,
  loadParagraphCache,
  loadSampleProgress,
  loadSettings,
  loadVocabulary,
  loadWordCache,
  putImportedBook,
  saveBookmarks,
  saveInstalledPacks,
  saveParagraphCache,
  saveSampleProgress,
  saveSettings,
  saveVocabulary,
  saveWordCache,
} from './lib/storage';
import { importBookFile } from './lib/bookParser';
import { lookupOfflineWord, normalizeWord } from './lib/offlineDict';
import {
  extractSentenceForWord,
  fetchOnlineParagraphTranslation,
  fetchOnlineWordTranslation,
} from './lib/translator';
import { SM2Quality, calculateSM2 } from './lib/sm2';
import { LibraryView } from './components/LibraryView';
import { ReaderView } from './components/ReaderView';
import { WordCardSheet } from './components/WordCardSheet';
import { VocabularyView } from './components/VocabularyView';
import { PacksSettingsView } from './components/PacksSettingsView';

interface ActiveWordModal {
  word: string;
  sentence: string;
  result: WordLookupResult | null;
  loadingOnline: boolean;
  onlineError: string | null;
}

export default function App() {
  const [settings, setSettings] = useState<ReaderSettings>(() => loadSettings());
  const [sampleProgressMap, setSampleProgressMap] = useState(() => loadSampleProgress());
  const [importedBooks, setImportedBooks] = useState<Book[]>([]);
  const [bookmarks, setBookmarks] = useState<Bookmark[]>(() => loadBookmarks());
  const [vocabulary, setVocabulary] = useState<SavedWord[]>(() =>
    loadVocabulary(INITIAL_SAVED_WORDS)
  );
  const [installedPacks, setInstalledPacks] = useState<string[]>(() => loadInstalledPacks());
  const [wordCache, setWordCache] = useState<Record<string, CachedTranslation>>(() =>
    loadWordCache()
  );
  const [paragraphCache, setParagraphCache] = useState<Record<string, ParagraphTranslationResult>>(
    () => loadParagraphCache()
  );
  const [cacheVersion, setCacheVersion] = useState(0);

  const [tab, setTab] = useState<AppTab>('library');
  const [activeBookId, setActiveBookId] = useState<string>(SAMPLE_BOOKS[0].id);
  const [openTrainerDirectly, setOpenTrainerDirectly] = useState(false);

  const [importing, setImporting] = useState(false);
  const [importError, setImportError] = useState<string | null>(null);

  const [wordModal, setWordModal] = useState<ActiveWordModal | null>(null);
  const [translatingParagraphKey, setTranslatingParagraphKey] = useState<string | null>(null);
  const [paragraphError, setParagraphError] = useState<{ key: string; message: string } | null>(
    null
  );
  const [toast, setToast] = useState<string | null>(null);

  const showToast = (msg: string) => {
    setToast(msg);
    window.setTimeout(() => {
      setToast((curr) => (curr === msg ? null : curr));
    }, 2400);
  };

  // Sync theme to document root for CSS variables & Tailwind dark variant
  useEffect(() => {
    const root = document.documentElement;
    root.setAttribute('data-theme', settings.theme);
    if (settings.theme === 'night' || settings.theme === 'oled') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    saveSettings(settings);
  }, [settings]);

  // Hydrate imported books from IndexedDB
  useEffect(() => {
    loadImportedBooks().then((list) => {
      if (list.length > 0) setImportedBooks(list);
    });
  }, []);

  // Persist lightweight state updates
  useEffect(() => {
    saveBookmarks(bookmarks);
  }, [bookmarks]);

  useEffect(() => {
    saveVocabulary(vocabulary);
  }, [vocabulary]);

  useEffect(() => {
    saveInstalledPacks(installedPacks);
  }, [installedPacks]);

  // Combined books list with sample progress overlaid
  const allBooks = useMemo<Book[]>(() => {
    const samples = SAMPLE_BOOKS.map((book) => {
      const patch = sampleProgressMap[book.id];
      return patch ? { ...book, ...patch } : book;
    });
    return [...importedBooks, ...samples];
  }, [importedBooks, sampleProgressMap]);

  const activeBook = useMemo(
    () => allBooks.find((b) => b.id === activeBookId) || allBooks[0],
    [allBooks, activeBookId]
  );

  const savedWordSet = useMemo(() => {
    const s = new Set<string>();
    vocabulary.forEach((w) => {
      s.add(normalizeWord(w.word));
      if (w.lemma) s.add(normalizeWord(w.lemma));
    });
    return s;
  }, [vocabulary]);

  const dueWordsCount = useMemo(() => {
    const now = Date.now();
    return vocabulary.filter((w) => w.nextReviewAt <= now).length;
  }, [vocabulary]);

  const handleUpdateSettings = (patch: Partial<ReaderSettings>) => {
    setSettings((prev) => ({ ...prev, ...patch }));
  };

  const handleOpenBook = (book: Book) => {
    setActiveBookId(book.id);
    setTab('reader');
    const now = Date.now();
    if (book.isSample) {
      const next = {
        ...sampleProgressMap,
        [book.id]: {
          currentChapterIndex: book.currentChapterIndex,
          currentParagraphIndex: book.currentParagraphIndex,
          progress: Math.max(book.progress, 2),
          lastReadAt: now,
        },
      };
      setSampleProgressMap(next);
      saveSampleProgress(next);
    } else {
      const updated: Book = { ...book, lastReadAt: now };
      setImportedBooks((prev) => prev.map((b) => (b.id === book.id ? updated : b)));
      putImportedBook(updated).catch(() => {});
    }
  };

  const handleProgressChange = (chapterIndex: number, paragraphIndex: number, progress: number) => {
    const book = activeBook;
    if (!book) return;
    const patch = {
      currentChapterIndex: chapterIndex,
      currentParagraphIndex: paragraphIndex,
      progress,
      lastReadAt: Date.now(),
    };
    if (book.isSample) {
      const next = { ...sampleProgressMap, [book.id]: patch };
      setSampleProgressMap(next);
      saveSampleProgress(next);
    } else {
      const updated: Book = { ...book, ...patch };
      setImportedBooks((prev) => prev.map((b) => (b.id === book.id ? updated : b)));
      putImportedBook(updated).catch(() => {});
    }
  };

  const handleImportFiles = async (files: FileList) => {
    setImporting(true);
    setImportError(null);
    let lastAdded: Book | null = null;
    try {
      for (const file of Array.from(files)) {
        const parsed = await importBookFile(file);
        await putImportedBook(parsed);
        setImportedBooks((prev) => [parsed, ...prev]);
        lastAdded = parsed;
      }
      if (lastAdded) {
        showToast(`Импортирована книга: ${lastAdded.title}`);
        setActiveBookId(lastAdded.id);
      }
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Не удалось импортировать файл.';
      setImportError(message);
    } finally {
      setImporting(false);
    }
  };

  const handleDeleteBook = async (bookId: string) => {
    await deleteImportedBook(bookId).catch(() => {});
    setImportedBooks((prev) => prev.filter((b) => b.id !== bookId));
    setBookmarks((prev) => prev.filter((bm) => bm.bookId !== bookId));
    if (activeBookId === bookId) {
      setActiveBookId(SAMPLE_BOOKS[0].id);
    }
    showToast('Книга удалена из библиотеки');
  };

  const handleAddBookmark = (chapterIndex: number, paragraphIndex: number) => {
    if (!activeBook) return;
    const chapter = activeBook.chapters[chapterIndex];
    if (!chapter) return;
    const snippet = (chapter.paragraphs[paragraphIndex] || chapter.paragraphs[0] || '').slice(0, 140);
    const bm: Bookmark = {
      id: `bm-${Date.now()}`,
      bookId: activeBook.id,
      bookTitle: activeBook.title,
      chapterIndex,
      chapterTitle: chapter.title,
      paragraphIndex,
      snippet,
      note: '',
      createdAt: Date.now(),
    };
    setBookmarks((prev) => [bm, ...prev]);
    showToast('Закладка добавлена');
  };

  const handleDeleteBookmark = (id: string) => {
    setBookmarks((prev) => prev.filter((b) => b.id !== id));
    showToast('Закладка удалена');
  };

  const requestOnlineLookup = async (word: string, sentence: string, sourceLang: string) => {
    setWordModal((prev) =>
      prev && prev.word === word ? { ...prev, loadingOnline: true, onlineError: null } : prev
    );
    try {
      const online = await fetchOnlineWordTranslation({
        word,
        sentence,
        sourceLang,
        targetLang: settings.targetLang,
      });
      const cacheKey = `${sourceLang}-${settings.targetLang}:${normalizeWord(word)}`;
      const nextCache = {
        ...wordCache,
        [cacheKey]: { key: cacheKey, word, result: online, updatedAt: Date.now() },
      };
      setWordCache(nextCache);
      saveWordCache(nextCache);
      setCacheVersion((v) => v + 1);

      setWordModal((prev) =>
        prev && prev.word === word
          ? { ...prev, result: online, loadingOnline: false, onlineError: null }
          : prev
      );
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Ошибка онлайн-перевода.';
      setWordModal((prev) =>
        prev && prev.word === word ? { ...prev, loadingOnline: false, onlineError: msg } : prev
      );
    }
  };

  const handleWordTap = (rawWord: string, paragraphText: string) => {
    if (!activeBook) return;
    const clean = normalizeWord(rawWord) || rawWord.trim();
    if (!clean) return;

    const sourceLang = activeBook.language || 'en';
    const targetLang = settings.targetLang;
    const packId = `${sourceLang}-${targetLang}`;
    const cacheKey = `${packId}:${clean}`;
    const sentence = extractSentenceForWord(paragraphText, rawWord);

    // 1. Prefer cached online contextual translation when in hybrid/online
    const cached = wordCache[cacheKey];
    const offlineHit = lookupOfflineWord(rawWord, packId, installedPacks);

    let initialResult: WordLookupResult | null = null;
    if (cached && settings.translationMode !== 'offline') {
      initialResult = { ...cached.result, source: 'cache' };
    } else if (offlineHit) {
      initialResult = {
        word: rawWord,
        lemma: offlineHit.lemma || clean,
        translation: offlineHit.translation,
        transcription: offlineHit.transcription,
        partOfSpeech: offlineHit.partOfSpeech,
        alternatives: offlineHit.alternatives || [],
        source: 'offline',
        sourceLang,
        targetLang,
      };
    } else if (cached) {
      initialResult = { ...cached.result, source: 'cache' };
    }

    const shouldAutoOnline =
      settings.translationMode === 'online' ||
      (settings.translationMode === 'hybrid' && !initialResult);

    setWordModal({
      word: rawWord,
      sentence,
      result: initialResult,
      loadingOnline: shouldAutoOnline,
      onlineError: null,
    });

    if (shouldAutoOnline) {
      requestOnlineLookup(rawWord, sentence, sourceLang);
    }
  };

  const handleTranslateParagraph = async (key: string, text: string) => {
    if (!activeBook) return;
    const cached = paragraphCache[key];
    if (cached) return;

    setTranslatingParagraphKey(key);
    setParagraphError(null);
    try {
      const res = await fetchOnlineParagraphTranslation({
        text,
        sourceLang: activeBook.language || 'en',
        targetLang: settings.targetLang,
      });
      const next = { ...paragraphCache, [key]: res };
      setParagraphCache(next);
      saveParagraphCache(next);
      setCacheVersion((v) => v + 1);
    } catch (err: unknown) {
      setParagraphError({
        key,
        message: err instanceof Error ? err.message : 'Не удалось перевести абзац.',
      });
    } finally {
      setTranslatingParagraphKey(null);
    }
  };

  const handleSaveWord = (data: WordLookupResult) => {
    const clean = normalizeWord(data.word);
    if (!clean) return;
    if (vocabulary.some((w) => normalizeWord(w.word) === clean)) {
      showToast('Слово уже в словаре');
      return;
    }
    const newWord: SavedWord = {
      id: `word-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      word: data.word,
      lemma: data.lemma || clean,
      translation: data.translation,
      transcription: data.transcription,
      partOfSpeech: data.partOfSpeech,
      contextualMeaning: data.contextualMeaning,
      alternatives: data.alternatives || [],
      contextSentence: wordModal?.sentence || '',
      exampleTranslation: data.exampleTranslation,
      bookId: activeBook?.id,
      bookTitle: activeBook?.title,
      sourceLang: data.sourceLang,
      targetLang: data.targetLang,
      createdAt: Date.now(),
      repetition: 0,
      interval: 0,
      easeFactor: 2.5,
      nextReviewAt: Date.now(),
    };
    setVocabulary((prev) => [newWord, ...prev]);
    showToast(`Добавлено в словарь: ${data.word}`);
  };

  const handleRemoveSavedByWord = (rawWord: string) => {
    const clean = normalizeWord(rawWord);
    setVocabulary((prev) => prev.filter((w) => normalizeWord(w.word) !== clean));
    showToast('Удалено из словаря');
  };

  const handleDeleteWordById = (wordId: string) => {
    setVocabulary((prev) => prev.filter((w) => w.id !== wordId));
    showToast('Слово удалено');
  };

  const handleReviewWord = (wordId: string, quality: SM2Quality) => {
    setVocabulary((prev) =>
      prev.map((w) => (w.id === wordId ? { ...w, ...calculateSM2(w, quality) } : w))
    );
  };

  const handleTogglePack = async (packId: string, install: boolean) => {
    await new Promise((r) => setTimeout(r, 380));
    setInstalledPacks((prev) =>
      install ? Array.from(new Set([...prev, packId])) : prev.filter((id) => id !== packId)
    );
    showToast(install ? 'Офлайн-пакет скачан' : 'Офлайн-пакет удалён');
  };

  const handleClearCache = () => {
    clearTranslationCaches();
    setWordCache({});
    setParagraphCache({});
    setCacheVersion((v) => v + 1);
    showToast('Кэш переводов очищен');
  };

  const currentPackId = `${activeBook?.language || 'en'}-${settings.targetLang}`;
  const isWordSaved = wordModal ? savedWordSet.has(normalizeWord(wordModal.word)) : false;

  const navItems: Array<{ id: AppTab; label: string; icon: typeof Library }> = [
    { id: 'library', label: 'Библиотека', icon: Library },
    { id: 'reader', label: 'Чтение', icon: BookOpen },
    { id: 'vocabulary', label: 'Словарь', icon: BookMarked },
    { id: 'packs', label: 'Пакеты', icon: Download },
  ];

  return (
    <div className="min-h-screen bg-[var(--bg-canvas)] text-[var(--text-primary)]">
      {/* Desktop Top Navigation Bar (hidden inside distraction-free Reader mode) */}
      {tab !== 'reader' && (
        <header
          className="sticky top-0 z-30 backdrop-blur-md"
          style={{
            backgroundColor: 'var(--bg-glass)',
            borderBottom: '1px solid var(--border-subtle)',
          }}
        >
          <div className="mx-auto flex h-14 max-w-6xl items-center justify-between gap-8 px-4 sm:px-6">
            <button
              type="button"
              onClick={() => setTab('library')}
              className="font-reader-lora text-xl font-bold tracking-tight text-[var(--text-primary)] whitespace-nowrap shrink-0"
            >
              Lectora
            </button>

            <nav className="hidden items-center gap-6 md:flex">
              {navItems.map((item) => {
                const active = tab === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      setOpenTrainerDirectly(false);
                      setTab(item.id);
                    }}
                    className={`relative py-1 text-sm font-medium transition-colors whitespace-nowrap shrink-0 ${
                      active
                        ? 'text-[var(--text-primary)] font-semibold'
                        : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                    }`}
                  >
                    {item.label}
                    {active && (
                      <span className="absolute bottom-[-17px] left-0 right-0 h-0.5 bg-[var(--accent)]" />
                    )}
                  </button>
                );
              })}
            </nav>

            <button
              type="button"
              onClick={() => setTab('reader')}
              className="inline-flex min-h-[38px] items-center rounded-xl bg-[var(--accent)] px-4 text-xs font-semibold text-[var(--accent-text)] transition-colors hover:bg-[var(--accent-hover)] whitespace-nowrap shrink-0"
            >
              Открыть книгу
            </button>
          </div>
        </header>
      )}

      {/* Main Content */}
      {tab === 'library' && (
        <LibraryView
          books={allBooks}
          activeBookId={activeBookId}
          dueWordsCount={dueWordsCount}
          savedWordsCount={vocabulary.length}
          importing={importing}
          importError={importError}
          onClearImportError={() => setImportError(null)}
          onOpenBook={handleOpenBook}
          onImportFiles={handleImportFiles}
          onDeleteBook={handleDeleteBook}
          onOpenTrainer={() => {
            setOpenTrainerDirectly(true);
            setTab('vocabulary');
          }}
        />
      )}

      {tab === 'reader' && activeBook && (
        <ReaderView
          book={activeBook}
          bookmarks={bookmarks}
          settings={settings}
          savedWordSet={savedWordSet}
          activeWord={wordModal?.word || null}
          paragraphTranslations={paragraphCache}
          translatingParagraphKey={translatingParagraphKey}
          paragraphError={paragraphError}
          onBack={() => setTab('library')}
          onUpdateSettings={handleUpdateSettings}
          onProgressChange={handleProgressChange}
          onWordTap={handleWordTap}
          onTranslateParagraph={handleTranslateParagraph}
          onAddBookmark={handleAddBookmark}
          onDeleteBookmark={handleDeleteBookmark}
        />
      )}

      {tab === 'vocabulary' && (
        <VocabularyView
          words={vocabulary}
          ttsRate={settings.ttsRate}
          ttsVoiceURI={settings.ttsVoiceURI}
          startInTrainer={openTrainerDirectly}
          onTrainerExit={() => setOpenTrainerDirectly(false)}
          onReviewWord={handleReviewWord}
          onDeleteWord={handleDeleteWordById}
        />
      )}

      {tab === 'packs' && (
        <PacksSettingsView
          installedPacks={installedPacks}
          settings={settings}
          cacheVersion={cacheVersion}
          onTogglePack={handleTogglePack}
          onClearCache={handleClearCache}
          onUpdateSettings={handleUpdateSettings}
        />
      )}

      {/* Mobile Bottom Tab Navigation (hidden inside distraction-free Reader mode) */}
      {tab !== 'reader' && (
        <nav
          aria-label="Основная навигация"
          className="fixed bottom-0 left-0 right-0 z-40 grid h-16 grid-cols-4 items-center backdrop-blur-md pb-safe md:hidden"
          style={{
            backgroundColor: 'var(--bg-glass)',
            borderTop: '1px solid var(--border-subtle)',
          }}
        >
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = tab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  setOpenTrainerDirectly(false);
                  setTab(item.id);
                }}
                className={`flex h-full flex-col items-center justify-center gap-0.5 transition-colors ${
                  active ? 'text-[var(--accent)]' : 'text-[var(--text-muted)]'
                }`}
              >
                <Icon className="h-5 w-5" />
                <span className="text-[10px] font-semibold tracking-tight">{item.label}</span>
              </button>
            );
          })}
        </nav>
      )}

      {/* Instant Tap Word Card Sheet */}
      {wordModal && activeBook && (
        <WordCardSheet
          word={wordModal.word}
          sentence={wordModal.sentence}
          sourceLang={activeBook.language || 'en'}
          targetLang={settings.targetLang}
          bookTitle={activeBook.title}
          result={wordModal.result}
          loadingOnline={wordModal.loadingOnline}
          onlineError={wordModal.onlineError}
          isSaved={isWordSaved}
          isPackInstalled={installedPacks.includes(currentPackId)}
          translationMode={settings.translationMode}
          ttsRate={settings.ttsRate}
          ttsVoiceURI={settings.ttsVoiceURI}
          onClose={() => setWordModal(null)}
          onRequestOnline={() =>
            requestOnlineLookup(wordModal.word, wordModal.sentence, activeBook.language || 'en')
          }
          onSaveWord={handleSaveWord}
          onRemoveSaved={handleRemoveSavedByWord}
          onOpenPacks={() => {
            setWordModal(null);
            setTab('packs');
          }}
        />
      )}

      {/* Quiet Toast Feedback */}
      {toast && (
        <div
          role="status"
          className="fixed bottom-20 left-1/2 z-[60] -translate-x-1/2 rounded-xl bg-[var(--text-primary)] px-4 py-2.5 text-xs font-semibold text-[var(--bg-canvas)] shadow-lg animate-fade-in md:bottom-6"
        >
          {toast}
        </div>
      )}
    </div>
  );
}
