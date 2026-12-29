import { useEffect, useState } from 'react';
import {
  Volume2,
  Square,
  BookmarkPlus,
  BookmarkCheck,
  ExternalLink,
  X,
  Globe,
  HardDrive,
  Loader2,
  RefreshCw,
} from 'lucide-react';
import { TranslationMode, WordLookupResult } from '../types';
import { buildGoogleTranslateUrl } from '../lib/translator';
import { speakText, stopSpeaking } from '../lib/tts';

interface WordCardSheetProps {
  word: string;
  sentence: string;
  sourceLang: string;
  targetLang: string;
  bookTitle: string;
  result: WordLookupResult | null;
  loadingOnline: boolean;
  onlineError: string | null;
  isSaved: boolean;
  isPackInstalled: boolean;
  translationMode: TranslationMode;
  ttsRate: number;
  ttsVoiceURI: string;
  onClose: () => void;
  onRequestOnline: () => void;
  onSaveWord: (data: WordLookupResult) => void;
  onRemoveSaved: (word: string) => void;
  onOpenPacks: () => void;
}

export function WordCardSheet({
  word,
  sentence,
  sourceLang,
  targetLang,
  bookTitle,
  result,
  loadingOnline,
  onlineError,
  isSaved,
  isPackInstalled,
  ttsRate,
  ttsVoiceURI,
  onClose,
  onRequestOnline,
  onSaveWord,
  onRemoveSaved,
  onOpenPacks,
}: WordCardSheetProps) {
  const [speaking, setSpeaking] = useState(false);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      stopSpeaking();
    };
  }, [onClose]);

  const handleSpeak = () => {
    if (speaking) {
      stopSpeaking();
      setSpeaking(false);
      return;
    }
    const ok = speakText(word, {
      lang: sourceLang,
      rate: ttsRate,
      voiceURI: ttsVoiceURI,
      onStart: () => setSpeaking(true),
      onEnd: () => setSpeaking(false),
    });
    if (!ok) setSpeaking(false);
  };

  const googleTranslateUrl = buildGoogleTranslateUrl(word, sourceLang, targetLang);
  const sentenceTranslateUrl = buildGoogleTranslateUrl(sentence, sourceLang, targetLang);

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center sm:items-center sm:p-4 lg:items-end lg:justify-end lg:p-6 pointer-events-none">
      {/* Backdrop */}
      <button
        type="button"
        aria-label="Закрыть карточку слова"
        onClick={onClose}
        className="pointer-events-auto fixed inset-0 bg-[var(--bg-overlay)] lg:bg-transparent animate-fade-in"
      />

      {/* Sheet */}
      <div
        role="dialog"
        aria-modal="true"
        aria-label={`Перевод слова ${word}`}
        className="pointer-events-auto relative z-10 w-full max-w-lg rounded-t-3xl bg-[var(--bg-surface)] pb-safe animate-sheet-up sm:rounded-3xl lg:w-[420px]"
        style={{
          border: '1px solid var(--border-subtle)',
          boxShadow: 'var(--shadow-sheet)',
        }}
      >
        {/* Mobile grab handle */}
        <div className="flex justify-center pt-3 sm:hidden">
          <span className="h-1 w-10 rounded-full bg-[var(--border-strong)]" />
        </div>

        <div className="max-h-[82vh] overflow-y-auto px-5 pb-5 pt-4 sm:px-6 sm:pt-5">
          {/* Top word row */}
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
                <h2 className="font-reader-lora text-2xl font-bold leading-tight text-[var(--text-primary)] break-words">
                  {word}
                </h2>
                <button
                  type="button"
                  onClick={handleSpeak}
                  aria-label={speaking ? 'Остановить озвучку' : 'Озвучить слово'}
                  className={`inline-flex h-10 w-10 items-center justify-center rounded-full transition-colors shrink-0 ${
                    speaking
                      ? 'bg-[var(--accent)] text-[var(--accent-text)]'
                      : 'bg-[var(--bg-surface-alt)] text-[var(--text-primary)] hover:bg-[var(--accent-soft)] hover:text-[var(--accent)]'
                  }`}
                >
                  {speaking ? <Square className="h-4 w-4 fill-current" /> : <Volume2 className="h-4.5 w-4.5" />}
                </button>
              </div>

              {/* Unboxed clean linguistic metadata */}
              <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-[var(--text-secondary)]">
                {result?.transcription && (
                  <span className="font-mono-num">{result.transcription}</span>
                )}
                {result?.partOfSpeech && (
                  <>
                    {result?.transcription && <span aria-hidden="true">·</span>}
                    <span>{result.partOfSpeech}</span>
                  </>
                )}
                {result?.lemma && result.lemma.toLowerCase() !== word.toLowerCase() && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span>осн.: {result.lemma}</span>
                  </>
                )}
              </div>
            </div>

            <button
              type="button"
              onClick={onClose}
              aria-label="Закрыть"
              className="flex h-10 w-10 items-center justify-center rounded-full text-[var(--text-muted)] transition-colors hover:bg-[var(--bg-surface-alt)] hover:text-[var(--text-primary)] shrink-0"
            >
              <X className="h-5 w-5" />
            </button>
          </div>

          {/* Translation content */}
          <div className="mt-4 rounded-2xl bg-[var(--bg-surface-alt)] p-4">
            {result ? (
              <div>
                <div className="flex items-center justify-between gap-2 text-xs text-[var(--text-muted)]">
                  <span className="inline-flex items-center gap-1.5">
                    {result.source === 'online' ? (
                      <>
                        <Globe className="h-3.5 w-3.5 text-[var(--accent)]" />
                        <span>Контекстный онлайн-перевод (ИИ)</span>
                      </>
                    ) : result.source === 'cache' ? (
                      <>
                        <HardDrive className="h-3.5 w-3.5 text-[var(--success)]" />
                        <span>Локальный кэш переводов</span>
                      </>
                    ) : (
                      <>
                        <HardDrive className="h-3.5 w-3.5 text-[var(--success)]" />
                        <span>Офлайн-словарь ({sourceLang.toUpperCase()}↔{targetLang.toUpperCase()})</span>
                      </>
                    )}
                  </span>
                </div>

                <p className="mt-2 text-xl font-bold leading-snug text-[var(--text-primary)]">
                  {result.translation}
                </p>

                {result.contextualMeaning && (
                  <p className="mt-2 text-sm leading-relaxed text-[var(--text-secondary)]">
                    {result.contextualMeaning}
                  </p>
                )}

                {result.alternatives && result.alternatives.length > 0 && (
                  <p className="mt-2.5 text-xs text-[var(--text-muted)]">
                    Также:{' '}
                    <span className="text-[var(--text-secondary)]">
                      {result.alternatives.join(', ')}
                    </span>
                  </p>
                )}
              </div>
            ) : loadingOnline ? (
              <div className="flex items-center gap-3 py-3 text-sm text-[var(--text-secondary)]">
                <Loader2 className="h-4.5 w-4.5 animate-spin text-[var(--accent)]" />
                <span>Переводим с учётом контекста предложения…</span>
              </div>
            ) : (
              <div className="py-1">
                <p className="text-sm font-medium text-[var(--text-primary)]">
                  {isPackInstalled
                    ? 'Слова нет в базовом офлайн-пакете.'
                    : `Офлайн-пакет ${sourceLang.toUpperCase()}↔${targetLang.toUpperCase()} не скачан.`}
                </p>
                <p className="mt-1 text-xs text-[var(--text-secondary)]">
                  Запросите контекстный онлайн-перевод ИИ или откройте слово в Google Переводчике.
                </p>
                {!isPackInstalled && (
                  <button
                    type="button"
                    onClick={onOpenPacks}
                    className="mt-2.5 text-xs font-semibold text-[var(--accent)] hover:underline"
                  >
                    Скачать офлайн-пакет →
                  </button>
                )}
              </div>
            )}

            {onlineError && (
              <div className="mt-3 rounded-xl bg-[var(--danger-soft)] px-3 py-2 text-xs text-[var(--danger)]">
                {onlineError}
              </div>
            )}
          </div>

          {/* Context sentence */}
          {sentence && (
            <div className="mt-4">
              <div className="flex items-center justify-between text-xs text-[var(--text-muted)]">
                <span>Контекст · {bookTitle}</span>
                <a
                  href={sentenceTranslateUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="font-medium text-[var(--accent)] hover:underline"
                >
                  Перевести фразу
                </a>
              </div>
              <p className="mt-1.5 font-reader-lora text-sm italic leading-relaxed text-[var(--text-secondary)]">
                «{sentence}»
              </p>
              {result?.exampleTranslation && (
                <p className="mt-1.5 text-sm leading-relaxed text-[var(--text-primary)]">
                  {result.exampleTranslation}
                </p>
              )}
            </div>
          )}

          {/* Primary Actions */}
          <div className="mt-5 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
            <button
              type="button"
              disabled={!result && !isSaved}
              onClick={() => {
                if (isSaved) {
                  onRemoveSaved(word);
                } else if (result) {
                  onSaveWord(result);
                }
              }}
              className={`inline-flex min-h-[46px] items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-sm font-semibold transition-colors disabled:opacity-50 ${
                isSaved
                  ? 'bg-[var(--success-soft)] text-[var(--success)]'
                  : 'bg-[var(--accent)] text-[var(--accent-text)] hover:bg-[var(--accent-hover)]'
              }`}
            >
              {isSaved ? <BookmarkCheck className="h-4.5 w-4.5" /> : <BookmarkPlus className="h-4.5 w-4.5" />}
              <span className="whitespace-nowrap">
                {isSaved ? 'В словаре' : 'Сохранить в словарь'}
              </span>
            </button>

            <button
              type="button"
              disabled={loadingOnline}
              onClick={onRequestOnline}
              className="inline-flex min-h-[46px] items-center justify-center gap-2 rounded-xl bg-[var(--bg-surface-alt)] px-4 py-2.5 text-sm font-semibold text-[var(--text-primary)] transition-colors hover:bg-[var(--accent-soft)] hover:text-[var(--accent)] disabled:opacity-60"
            >
              {loadingOnline ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : result?.source === 'online' ? (
                <RefreshCw className="h-4 w-4" />
              ) : (
                <Globe className="h-4 w-4" />
              )}
              <span className="whitespace-nowrap">
                {result?.source === 'online' ? 'Обновить ИИ' : 'Контекст ИИ'}
              </span>
            </button>
          </div>

          {/* Google Translate Intent handoff */}
          <a
            href={googleTranslateUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="mt-2.5 inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl px-4 py-2 text-xs font-semibold text-[var(--text-secondary)] transition-colors hover:bg-[var(--bg-surface-alt)] hover:text-[var(--text-primary)]"
            style={{ border: '1px solid var(--border-subtle)' }}
          >
            <ExternalLink className="h-3.5 w-3.5" />
            <span>Передать в Google Переводчик</span>
          </a>
        </div>
      </div>
    </div>
  );
}
