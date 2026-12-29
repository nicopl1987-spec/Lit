export type ThemeId = 'light' | 'sepia' | 'night' | 'oled';
export type FontId = 'lora' | 'source' | 'manrope' | 'mono';
export type BookFormat = 'EPUB' | 'FB2' | 'TXT' | 'MD' | 'HTML' | 'PDF';
export type TranslationMode = 'hybrid' | 'offline' | 'online';
export type AppTab = 'library' | 'reader' | 'vocabulary' | 'packs';
export type TextAlignMode = 'left' | 'justify';

export interface Chapter {
  id: string;
  title: string;
  paragraphs: string[];
}

export interface Book {
  id: string;
  title: string;
  author: string;
  format: BookFormat;
  language: string;
  coverUrl?: string;
  coverAccent: string;
  chapters: Chapter[];
  addedAt: number;
  lastReadAt: number;
  currentChapterIndex: number;
  currentParagraphIndex: number;
  progress: number; // 0..100
  isSample?: boolean;
  wordCount: number;
  fileSizeBytes?: number;
}

export interface Bookmark {
  id: string;
  bookId: string;
  bookTitle: string;
  chapterIndex: number;
  chapterTitle: string;
  paragraphIndex: number;
  snippet: string;
  note: string;
  createdAt: number;
}

export interface SavedWord {
  id: string;
  word: string;
  lemma: string;
  translation: string;
  transcription: string;
  partOfSpeech: string;
  contextualMeaning?: string;
  alternatives: string[];
  contextSentence: string;
  exampleTranslation?: string;
  bookId?: string;
  bookTitle?: string;
  sourceLang: string;
  targetLang: string;
  createdAt: number;
  // SM-2 state
  repetition: number;
  interval: number; // days
  easeFactor: number;
  nextReviewAt: number; // epoch ms
  lastReviewedAt?: number;
}

export interface WordLookupResult {
  word: string;
  lemma: string;
  translation: string;
  transcription: string;
  partOfSpeech: string;
  contextualMeaning?: string;
  alternatives: string[];
  exampleTranslation?: string;
  source: 'offline' | 'cache' | 'online';
  sourceLang: string;
  targetLang: string;
}

export interface ParagraphTranslationResult {
  translation: string;
  notes?: string;
  source: 'cache' | 'online';
  updatedAt: number;
}

export interface ReaderSettings {
  theme: ThemeId;
  fontFamily: FontId;
  fontSize: number; // 14..28
  lineHeight: number; // 1.4..2.1
  marginSize: 'compact' | 'normal' | 'wide';
  textAlign: TextAlignMode;
  translationMode: TranslationMode;
  targetLang: string;
  ttsRate: number; // 0.7..1.3
  ttsVoiceURI: string;
  highlightSavedWords: boolean;
}

export interface OfflinePackMeta {
  id: string;
  sourceLang: string;
  targetLang: string;
  title: string;
  description: string;
  wordCount: number;
  sizeLabel: string;
  sizeBytes: number;
}

export interface OfflineDictEntry {
  translation: string;
  transcription: string;
  partOfSpeech: string;
  alternatives?: string[];
  lemma?: string;
}

export interface CachedTranslation {
  key: string;
  word: string;
  result: WordLookupResult;
  updatedAt: number;
}
