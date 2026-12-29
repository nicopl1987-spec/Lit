import { useMemo, useState } from 'react';
import {
  Search,
  Download,
  Volume2,
  Trash2,
  Layers,
  RotateCcw,
  ArrowLeft,
  CheckCircle2,
} from 'lucide-react';
import { SavedWord } from '../types';
import {
  SM2Quality,
  buildAnkiCsv,
  calculateSM2,
  downloadCsvFile,
  formatIntervalLabel,
  getWordStage,
  getWordStageLabel,
} from '../lib/sm2';
import { speakText } from '../lib/tts';

interface VocabularyViewProps {
  words: SavedWord[];
  ttsRate: number;
  ttsVoiceURI: string;
  startInTrainer?: boolean;
  onTrainerExit?: () => void;
  onReviewWord: (wordId: string, quality: SM2Quality) => void;
  onDeleteWord: (wordId: string) => void;
}

type StageFilter = 'all' | 'new' | 'learning' | 'mastered';

const SM2_BUTTONS: Array<{ quality: SM2Quality; label: string; colorVar: string; softVar: string }> = [
  { quality: 1, label: 'Снова', colorVar: 'var(--danger)', softVar: 'var(--danger-soft)' },
  { quality: 3, label: 'Трудно', colorVar: 'var(--warning)', softVar: 'var(--warning-soft)' },
  { quality: 4, label: 'Хорошо', colorVar: 'var(--accent)', softVar: 'var(--accent-soft)' },
  { quality: 5, label: 'Легко', colorVar: 'var(--success)', softVar: 'var(--success-soft)' },
];

export function VocabularyView({
  words,
  ttsRate,
  ttsVoiceURI,
  startInTrainer = false,
  onTrainerExit,
  onReviewWord,
  onDeleteWord,
}: VocabularyViewProps) {
  const [query, setQuery] = useState('');
  const [stageFilter, setStageFilter] = useState<StageFilter>('all');
  const [bookFilter, setBookFilter] = useState<string>('all');
  const [trainerMode, setTrainerMode] = useState<boolean>(startInTrainer);
  const [trainerQueueIds, setTrainerQueueIds] = useState<string[]>([]);
  const [cardFlipped, setCardFlipped] = useState(false);
  const [reviewedCount, setReviewedCount] = useState(0);
  const [exportedNotice, setExportedNotice] = useState(false);

  const dueWords = useMemo(() => {
    const now = Date.now();
    return words.filter((w) => w.nextReviewAt <= now).sort((a, b) => a.nextReviewAt - b.nextReviewAt);
  }, [words]);

  const booksInVocab = useMemo(() => {
    const set = new Set<string>();
    words.forEach((w) => {
      if (w.bookTitle) set.add(w.bookTitle);
    });
    return Array.from(set);
  }, [words]);

  const filteredWords = useMemo(() => {
    const q = query.trim().toLowerCase();
    return words
      .filter((w) => {
        if (stageFilter !== 'all' && getWordStage(w) !== stageFilter) return false;
        if (bookFilter !== 'all' && w.bookTitle !== bookFilter) return false;
        if (q) {
          return (
            w.word.toLowerCase().includes(q) ||
            w.translation.toLowerCase().includes(q) ||
            w.contextSentence.toLowerCase().includes(q)
          );
        }
        return true;
      })
      .sort((a, b) => b.createdAt - a.createdAt);
  }, [words, query, stageFilter, bookFilter]);

  const startTrainer = (practiceAll = false) => {
    const pool = practiceAll || dueWords.length === 0 ? words : dueWords;
    setTrainerQueueIds(pool.map((w) => w.id));
    setCardFlipped(false);
    setReviewedCount(0);
    setTrainerMode(true);
  };

  const exitTrainer = () => {
    setTrainerMode(false);
    setCardFlipped(false);
    onTrainerExit?.();
  };

  const handleExportAnki = () => {
    const target = filteredWords.length > 0 ? filteredWords : words;
    if (target.length === 0) return;
    const csv = buildAnkiCsv(target);
    const stamp = new Date().toISOString().slice(0, 10);
    downloadCsvFile(`lectora-anki-${stamp}.csv`, csv);
    setExportedNotice(true);
    window.setTimeout(() => setExportedNotice(false), 2600);
  };

  const activeQueue = trainerQueueIds
    .map((id) => words.find((w) => w.id === id))
    .filter((w): w is SavedWord => Boolean(w));

  // If opened directly in trainer mode and queue isn't initialized yet
  const effectiveQueue =
    trainerMode && trainerQueueIds.length === 0 && reviewedCount === 0
      ? dueWords.length > 0
        ? dueWords
        : words
      : activeQueue;

  const currentCard = effectiveQueue[0];

  if (trainerMode) {
    const maskWordInSentence = (sentence: string, word: string) => {
      if (!sentence || !word) return sentence;
      const escaped = word.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      return sentence.replace(new RegExp(escaped, 'ig'), '_____');
    };

    const handleRate = (quality: SM2Quality) => {
      if (!currentCard) return;
      onReviewWord(currentCard.id, quality);
      setReviewedCount((c) => c + 1);
      setCardFlipped(false);

      const baseQueue = trainerQueueIds.length > 0 ? trainerQueueIds : effectiveQueue.map((w) => w.id);
      const rest = baseQueue.slice(1);
      if (quality === 1) {
        // Re-queue failed card at end of session
        setTrainerQueueIds([...rest, currentCard.id]);
      } else {
        setTrainerQueueIds(rest);
      }
    };

    return (
      <div className="mx-auto flex min-h-[calc(100vh-4rem)] w-full max-w-2xl flex-col px-4 pb-24 pt-6 sm:px-6 lg:pb-12">
        <div className="flex items-center justify-between gap-3">
          <button
            type="button"
            onClick={exitTrainer}
            className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl px-2 text-sm font-semibold text-[var(--text-secondary)] hover:bg-[var(--bg-surface-alt)] hover:text-[var(--text-primary)]"
          >
            <ArrowLeft className="h-4.5 w-4.5" />
            <span>К словарю</span>
          </button>

          <p className="font-mono-num text-xs text-[var(--text-muted)]">
            Осталось: {effectiveQueue.length}
            <span className="mx-1.5" aria-hidden="true">·</span>
            Повторено: {reviewedCount}
          </p>
        </div>

        {!currentCard ? (
          <div
            className="mt-10 flex flex-col items-center justify-center rounded-3xl bg-[var(--bg-surface)] px-6 py-14 text-center"
            style={{ border: '1px solid var(--border-subtle)', boxShadow: 'var(--shadow-card)' }}
          >
            <CheckCircle2 className="h-12 w-12 text-[var(--success)]" />
            <h2 className="mt-4 text-xl font-bold text-[var(--text-primary)]">
              Сессия завершена
            </h2>
            <p className="mt-1.5 max-w-sm text-sm text-[var(--text-secondary)]">
              {reviewedCount > 0
                ? `Вы повторили ${reviewedCount} ${reviewedCount === 1 ? 'карточку' : reviewedCount < 5 ? 'карточки' : 'карточек'}. Интервалы SM-2 сохранены.`
                : 'В словаре пока нет слов для повторения.'}
            </p>
            <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
              {words.length > 0 && (
                <button
                  type="button"
                  onClick={() => startTrainer(true)}
                  className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-[var(--bg-surface-alt)] px-5 text-sm font-semibold text-[var(--text-primary)] hover:bg-[var(--accent-soft)]"
                >
                  <RotateCcw className="h-4 w-4" />
                  <span>Повторить все слова</span>
                </button>
              )}
              <button
                type="button"
                onClick={exitTrainer}
                className="inline-flex min-h-[44px] items-center justify-center rounded-xl bg-[var(--accent)] px-5 text-sm font-semibold text-[var(--accent-text)] hover:bg-[var(--accent-hover)]"
              >
                Готово
              </button>
            </div>
          </div>
        ) : (
          <div className="mt-6 flex flex-1 flex-col">
            {/* Flip Card */}
            <div
              className="perspective-1000 w-full cursor-pointer"
              onClick={() => setCardFlipped((f) => !f)}
              role="button"
              tabIndex={0}
              onKeyDown={(e) => {
                if (e.key === ' ' || e.key === 'Enter') {
                  e.preventDefault();
                  setCardFlipped((f) => !f);
                }
              }}
              aria-label="Перевернуть карточку"
            >
              <div
                className={`transform-style-3d relative min-h-[320px] w-full transition-transform duration-300 ${
                  cardFlipped ? 'rotate-y-180' : ''
                }`}
              >
                {/* Front Face */}
                <div
                  className="backface-hidden flex min-h-[320px] flex-col items-center justify-between rounded-3xl bg-[var(--bg-surface)] p-6 text-center sm:p-8"
                  style={{ border: '1px solid var(--border-subtle)', boxShadow: 'var(--shadow-card)' }}
                >
                  <p className="text-xs text-[var(--text-muted)]">
                    {currentCard.partOfSpeech || 'слово'}
                    {currentCard.bookTitle && (
                      <>
                        <span className="mx-1.5" aria-hidden="true">·</span>
                        {currentCard.bookTitle}
                      </>
                    )}
                  </p>

                  <div className="my-6">
                    <h2 className="font-reader-lora text-4xl font-bold text-[var(--text-primary)] break-words">
                      {currentCard.word}
                    </h2>
                    {currentCard.transcription && (
                      <p className="font-mono-num mt-2 text-sm text-[var(--text-secondary)]">
                        {currentCard.transcription}
                      </p>
                    )}

                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        speakText(currentCard.word, {
                          lang: currentCard.sourceLang,
                          rate: ttsRate,
                          voiceURI: ttsVoiceURI,
                        });
                      }}
                      className="mt-4 inline-flex min-h-[42px] items-center gap-2 rounded-full bg-[var(--bg-surface-alt)] px-4 text-xs font-semibold text-[var(--text-primary)] hover:bg-[var(--accent-soft)] hover:text-[var(--accent)]"
                    >
                      <Volume2 className="h-4 w-4" />
                      <span>Озвучить</span>
                    </button>

                    {currentCard.contextSentence && (
                      <p className="mt-5 max-w-md font-reader-lora text-sm italic leading-relaxed text-[var(--text-muted)]">
                        «{maskWordInSentence(currentCard.contextSentence, currentCard.word)}»
                      </p>
                    )}
                  </div>

                  <p className="text-xs font-medium text-[var(--text-muted)]">
                    Нажмите на карточку, чтобы увидеть перевод
                  </p>
                </div>

                {/* Back Face */}
                <div
                  className="backface-hidden rotate-y-180 absolute inset-0 flex min-h-[320px] flex-col items-center justify-between rounded-3xl bg-[var(--bg-surface)] p-6 text-center sm:p-8"
                  style={{ border: '1px solid var(--border-subtle)', boxShadow: 'var(--shadow-card)' }}
                >
                  <p className="text-xs text-[var(--text-muted)]">
                    {currentCard.word}
                    {currentCard.transcription && (
                      <>
                        <span className="mx-1.5" aria-hidden="true">·</span>
                        <span className="font-mono-num">{currentCard.transcription}</span>
                      </>
                    )}
                  </p>

                  <div className="my-4">
                    <h2 className="text-3xl font-bold text-[var(--text-primary)]">
                      {currentCard.translation}
                    </h2>
                    {currentCard.contextualMeaning && (
                      <p className="mx-auto mt-2.5 max-w-md text-sm leading-relaxed text-[var(--text-secondary)]">
                        {currentCard.contextualMeaning}
                      </p>
                    )}
                    {currentCard.alternatives.length > 0 && (
                      <p className="mt-2 text-xs text-[var(--text-muted)]">
                        Также: {currentCard.alternatives.join(', ')}
                      </p>
                    )}
                    {currentCard.contextSentence && (
                      <p className="mx-auto mt-4 max-w-md font-reader-lora text-sm italic leading-relaxed text-[var(--text-secondary)]">
                        «{currentCard.contextSentence}»
                      </p>
                    )}
                  </div>

                  <p className="text-xs text-[var(--text-muted)]">
                    Оцените, насколько легко вы вспомнили слово
                  </p>
                </div>
              </div>
            </div>

            {/* Action / Rating controls */}
            <div className="mt-6">
              {!cardFlipped ? (
                <button
                  type="button"
                  onClick={() => setCardFlipped(true)}
                  className="min-h-[50px] w-full rounded-2xl bg-[var(--accent)] px-6 text-sm font-semibold text-[var(--accent-text)] transition-colors hover:bg-[var(--accent-hover)]"
                >
                  Показать ответ
                </button>
              ) : (
                <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
                  {SM2_BUTTONS.map((btn) => {
                    const preview = calculateSM2(currentCard, btn.quality);
                    return (
                      <button
                        key={btn.quality}
                        type="button"
                        onClick={() => handleRate(btn.quality)}
                        className="flex min-h-[60px] flex-col items-center justify-center rounded-2xl px-3 py-2 transition-transform active:scale-[0.97]"
                        style={{
                          backgroundColor: btn.softVar,
                          color: btn.colorVar,
                        }}
                      >
                        <span className="text-sm font-bold">{btn.label}</span>
                        <span className="font-mono-num mt-0.5 text-[11px] opacity-85">
                          {formatIntervalLabel(preview.interval)}
                        </span>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="mx-auto w-full max-w-5xl px-4 pb-24 pt-6 sm:px-6 lg:pb-12">
      {/* Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-[var(--text-primary)] sm:text-3xl">
            Словарь
          </h1>
          <p className="mt-1 text-sm text-[var(--text-secondary)]">
            <span className="font-mono-num">{words.length}</span> слов
            <span className="mx-2 text-[var(--text-muted)]" aria-hidden="true">·</span>
            <span className="font-mono-num">{dueWords.length}</span> к повторению по SM-2
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            disabled={words.length === 0}
            onClick={handleExportAnki}
            className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl bg-[var(--bg-surface-alt)] px-4 text-sm font-semibold text-[var(--text-primary)] transition-colors hover:bg-[var(--accent-soft)] hover:text-[var(--accent)] disabled:opacity-50 whitespace-nowrap"
          >
            <Download className="h-4 w-4" />
            <span>{exportedNotice ? 'CSV скачан' : 'Экспорт Anki CSV'}</span>
          </button>

          <button
            type="button"
            disabled={words.length === 0}
            onClick={() => startTrainer(false)}
            className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl bg-[var(--accent)] px-5 text-sm font-semibold text-[var(--accent-text)] transition-colors hover:bg-[var(--accent-hover)] disabled:opacity-50 whitespace-nowrap"
          >
            <Layers className="h-4 w-4" />
            <span>Учить карточки ({dueWords.length || words.length})</span>
          </button>
        </div>
      </div>

      {/* Search & Filters */}
      <div className="mt-6 flex flex-col gap-3 sm:flex-row sm:items-center">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--text-muted)]" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Поиск по слову, переводу или контексту…"
            className="min-h-[44px] w-full rounded-xl bg-[var(--bg-surface)] pl-10 pr-4 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none focus:ring-2 focus:ring-[var(--accent)]"
            style={{ border: '1px solid var(--border-subtle)' }}
          />
        </div>

        {booksInVocab.length > 0 && (
          <select
            value={bookFilter}
            onChange={(e) => setBookFilter(e.target.value)}
            aria-label="Фильтр по книге"
            className="min-h-[44px] rounded-xl bg-[var(--bg-surface)] px-3.5 text-sm text-[var(--text-primary)] focus:outline-none focus:ring-2 focus:ring-[var(--accent)] sm:max-w-[240px]"
            style={{ border: '1px solid var(--border-subtle)' }}
          >
            <option value="all">Все книги</option>
            {booksInVocab.map((title) => (
              <option key={title} value={title}>
                {title}
              </option>
            ))}
          </select>
        )}
      </div>

      {/* Stage Filter Buttons */}
      <div className="mt-3 flex items-center gap-1.5 overflow-x-auto pb-1">
        {(
          [
            { id: 'all', label: 'Все' },
            { id: 'new', label: 'Новые' },
            { id: 'learning', label: 'В изучении' },
            { id: 'mastered', label: 'Выученные' },
          ] as Array<{ id: StageFilter; label: string }>
        ).map((tab) => {
          const active = stageFilter === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setStageFilter(tab.id)}
              className={`min-h-[38px] rounded-lg px-3.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                active
                  ? 'bg-[var(--text-primary)] text-[var(--bg-canvas)]'
                  : 'bg-[var(--bg-surface-alt)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
              }`}
            >
              {tab.label}
            </button>
          );
        })}
      </div>

      {/* Word List */}
      {filteredWords.length === 0 ? (
        <div
          className="mt-6 rounded-2xl bg-[var(--bg-surface)] px-6 py-14 text-center"
          style={{ border: '1px solid var(--border-subtle)' }}
        >
          <p className="text-base font-semibold text-[var(--text-primary)]">
            {words.length === 0 ? 'Словарь пока пуст' : 'Ничего не найдено'}
          </p>
          <p className="mt-1 text-sm text-[var(--text-secondary)]">
            {words.length === 0
              ? 'Откройте книгу, нажмите на любое слово и добавьте его кнопкой «Сохранить в словарь».'
              : 'Попробуйте изменить поисковый запрос или фильтр.'}
          </p>
        </div>
      ) : (
        <div
          className="mt-5 overflow-hidden rounded-2xl bg-[var(--bg-surface)]"
          style={{ border: '1px solid var(--border-subtle)', boxShadow: 'var(--shadow-card)' }}
        >
          <ul className="divide-y divide-[var(--border-subtle)]">
            {filteredWords.map((w) => {
              const stage = getWordStage(w);
              const isDue = w.nextReviewAt <= Date.now();
              return (
                <li key={w.id} className="flex items-start justify-between gap-4 px-4 py-4 sm:px-5">
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-baseline gap-x-2.5 gap-y-0.5">
                      <span className="font-reader-lora text-lg font-semibold text-[var(--text-primary)]">
                        {w.word}
                      </span>
                      {w.transcription && (
                        <span className="font-mono-num text-xs text-[var(--text-muted)]">
                          {w.transcription}
                        </span>
                      )}
                      <span className="text-sm font-medium text-[var(--accent)]">
                        {w.translation}
                      </span>
                    </div>

                    {w.contextSentence && (
                      <p className="mt-1 font-reader-lora text-sm italic text-[var(--text-secondary)] line-clamp-2">
                        «{w.contextSentence}»
                      </p>
                    )}

                    <p className="mt-1.5 text-xs text-[var(--text-muted)]">
                      <span>{getWordStageLabel(stage)}</span>
                      {w.partOfSpeech && (
                        <>
                          <span className="mx-1.5" aria-hidden="true">·</span>
                          <span>{w.partOfSpeech}</span>
                        </>
                      )}
                      {w.bookTitle && (
                        <>
                          <span className="mx-1.5" aria-hidden="true">·</span>
                          <span>{w.bookTitle}</span>
                        </>
                      )}
                      <span className="mx-1.5" aria-hidden="true">·</span>
                      <span className={isDue ? 'font-medium text-[var(--accent)]' : ''}>
                        {isDue ? 'пора повторить' : `через ${formatIntervalLabel(w.interval)}`}
                      </span>
                    </p>
                  </div>

                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() =>
                        speakText(w.word, {
                          lang: w.sourceLang,
                          rate: ttsRate,
                          voiceURI: ttsVoiceURI,
                        })
                      }
                      aria-label={`Озвучить ${w.word}`}
                      className="flex h-10 w-10 items-center justify-center rounded-full text-[var(--text-secondary)] transition-colors hover:bg-[var(--bg-surface-alt)] hover:text-[var(--accent)]"
                    >
                      <Volume2 className="h-4.5 w-4.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => onDeleteWord(w.id)}
                      aria-label={`Удалить ${w.word}`}
                      className="flex h-10 w-10 items-center justify-center rounded-full text-[var(--text-muted)] transition-colors hover:bg-[var(--danger-soft)] hover:text-[var(--danger)]"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </li>
              );
            })}
          </ul>
        </div>
      )}
    </div>
  );
}
