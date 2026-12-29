import { Book, Bookmark, CachedTranslation, ParagraphTranslationResult, ReaderSettings, SavedWord } from '../types';

const KEYS = {
  settings: 'lectora_settings_v1',
  bookmarks: 'lectora_bookmarks_v1',
  vocabulary: 'lectora_vocabulary_v1',
  packs: 'lectora_installed_packs_v1',
  sampleProgress: 'lectora_sample_progress_v1',
  wordCache: 'lectora_word_cache_v1',
  paragraphCache: 'lectora_paragraph_cache_v1',
};

export const DEFAULT_SETTINGS: ReaderSettings = {
  theme: 'light',
  fontFamily: 'lora',
  fontSize: 18,
  lineHeight: 1.72,
  marginSize: 'normal',
  textAlign: 'left',
  translationMode: 'hybrid',
  targetLang: 'ru',
  ttsRate: 0.95,
  ttsVoiceURI: '',
  highlightSavedWords: true,
};

function safeRead<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function safeWrite(key: string, value: unknown): void {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Ignore quota errors gracefully
  }
}

export function loadSettings(): ReaderSettings {
  return { ...DEFAULT_SETTINGS, ...safeRead<Partial<ReaderSettings>>(KEYS.settings, {}) };
}

export function saveSettings(settings: ReaderSettings): void {
  safeWrite(KEYS.settings, settings);
}

export function loadBookmarks(): Bookmark[] {
  return safeRead<Bookmark[]>(KEYS.bookmarks, []);
}

export function saveBookmarks(bookmarks: Bookmark[]): void {
  safeWrite(KEYS.bookmarks, bookmarks);
}

export function loadVocabulary(fallback: SavedWord[]): SavedWord[] {
  const raw = localStorage.getItem(KEYS.vocabulary);
  if (!raw) return fallback;
  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as SavedWord[]) : fallback;
  } catch {
    return fallback;
  }
}

export function saveVocabulary(words: SavedWord[]): void {
  safeWrite(KEYS.vocabulary, words);
}

export function loadInstalledPacks(): string[] {
  const raw = localStorage.getItem(KEYS.packs);
  if (!raw) return ['en-ru'];
  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as string[]) : ['en-ru'];
  } catch {
    return ['en-ru'];
  }
}

export function saveInstalledPacks(packs: string[]): void {
  safeWrite(KEYS.packs, packs);
}

export interface BookProgressPatch {
  currentChapterIndex: number;
  currentParagraphIndex: number;
  progress: number;
  lastReadAt: number;
}

export function loadSampleProgress(): Record<string, BookProgressPatch> {
  return safeRead<Record<string, BookProgressPatch>>(KEYS.sampleProgress, {});
}

export function saveSampleProgress(map: Record<string, BookProgressPatch>): void {
  safeWrite(KEYS.sampleProgress, map);
}

export function loadWordCache(): Record<string, CachedTranslation> {
  return safeRead<Record<string, CachedTranslation>>(KEYS.wordCache, {});
}

export function saveWordCache(cache: Record<string, CachedTranslation>): void {
  // Cap at 400 most recent cached entries to stay tidy
  const entries = Object.values(cache);
  if (entries.length > 400) {
    entries.sort((a, b) => b.updatedAt - a.updatedAt);
    const trimmed: Record<string, CachedTranslation> = {};
    for (const item of entries.slice(0, 400)) {
      trimmed[item.key] = item;
    }
    safeWrite(KEYS.wordCache, trimmed);
    return;
  }
  safeWrite(KEYS.wordCache, cache);
}

export function loadParagraphCache(): Record<string, ParagraphTranslationResult> {
  return safeRead<Record<string, ParagraphTranslationResult>>(KEYS.paragraphCache, {});
}

export function saveParagraphCache(cache: Record<string, ParagraphTranslationResult>): void {
  const keys = Object.keys(cache);
  if (keys.length > 150) {
    const sorted = keys.sort((a, b) => (cache[b]?.updatedAt || 0) - (cache[a]?.updatedAt || 0));
    const trimmed: Record<string, ParagraphTranslationResult> = {};
    for (const k of sorted.slice(0, 150)) {
      trimmed[k] = cache[k];
    }
    safeWrite(KEYS.paragraphCache, trimmed);
    return;
  }
  safeWrite(KEYS.paragraphCache, cache);
}

export function clearTranslationCaches(): void {
  try {
    localStorage.removeItem(KEYS.wordCache);
    localStorage.removeItem(KEYS.paragraphCache);
  } catch {
    // ignore
  }
}

export function getCacheStats(): { wordCount: number; paragraphCount: number; sizeKb: number } {
  const wRaw = localStorage.getItem(KEYS.wordCache) || '';
  const pRaw = localStorage.getItem(KEYS.paragraphCache) || '';
  let wordCount = 0;
  let paragraphCount = 0;
  try {
    wordCount = wRaw ? Object.keys(JSON.parse(wRaw)).length : 0;
    paragraphCount = pRaw ? Object.keys(JSON.parse(pRaw)).length : 0;
  } catch {
    // ignore
  }
  const bytes = new Blob([wRaw, pRaw]).size;
  return { wordCount, paragraphCount, sizeKb: Math.max(0, Math.round((bytes / 1024) * 10) / 10) };
}

// IndexedDB storage for imported books (supports large EPUB/FB2/PDF texts)
const DB_NAME = 'lectora_library_db';
const DB_VERSION = 1;
const STORE_BOOKS = 'books';

function openBooksDB(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('IndexedDB unavailable'));
      return;
    }
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_BOOKS)) {
        db.createObjectStore(STORE_BOOKS, { keyPath: 'id' });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error || new Error('Failed to open IndexedDB'));
  });
}

export async function loadImportedBooks(): Promise<Book[]> {
  try {
    const db = await openBooksDB();
    return await new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_BOOKS, 'readonly');
      const store = tx.objectStore(STORE_BOOKS);
      const req = store.getAll();
      req.onsuccess = () => resolve((req.result as Book[]) || []);
      req.onerror = () => reject(req.error);
    });
  } catch {
    return [];
  }
}

export async function putImportedBook(book: Book): Promise<void> {
  const db = await openBooksDB();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE_BOOKS, 'readwrite');
    const store = tx.objectStore(STORE_BOOKS);
    const req = store.put(book);
    req.onsuccess = () => resolve();
    req.onerror = () => reject(req.error);
  });
}

export async function deleteImportedBook(bookId: string): Promise<void> {
  const db = await openBooksDB();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE_BOOKS, 'readwrite');
    const store = tx.objectStore(STORE_BOOKS);
    const req = store.delete(bookId);
    req.onsuccess = () => resolve();
    req.onerror = () => reject(req.error);
  });
}
