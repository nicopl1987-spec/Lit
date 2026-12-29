import { SavedWord } from '../types';

export type SM2Quality = 1 | 3 | 4 | 5;

export interface SM2Update {
  repetition: number;
  interval: number; // days
  easeFactor: number;
  nextReviewAt: number;
  lastReviewedAt: number;
}

const MINUTE = 60 * 1000;
const DAY = 24 * 60 * 60 * 1000;

export function calculateSM2(
  word: Pick<SavedWord, 'repetition' | 'interval' | 'easeFactor'>,
  quality: SM2Quality,
  now: number = Date.now()
): SM2Update {
  let { repetition, interval, easeFactor } = word;

  if (quality < 3) {
    repetition = 0;
    interval = 0; // re-review in 10 minutes
    easeFactor = Math.max(1.3, Number((easeFactor - 0.2).toFixed(2)));
    return {
      repetition,
      interval,
      easeFactor,
      nextReviewAt: now + 10 * MINUTE,
      lastReviewedAt: now,
    };
  }

  if (repetition === 0) {
    interval = quality === 5 ? 4 : quality === 4 ? 1 : 0.5;
  } else if (repetition === 1) {
    interval = quality === 5 ? 8 : quality === 4 ? 6 : 3;
  } else {
    const multiplier = quality === 5 ? easeFactor * 1.25 : quality === 3 ? Math.max(1.2, easeFactor * 0.8) : easeFactor;
    interval = Math.max(1, Math.round(interval * multiplier));
  }

  repetition += 1;

  // Classic SM-2 ease factor update
  const efDelta = 0.1 - (5 - quality) * (0.08 + (5 - quality) * 0.02);
  easeFactor = Math.max(1.3, Number((easeFactor + efDelta).toFixed(2)));

  return {
    repetition,
    interval,
    easeFactor,
    nextReviewAt: now + Math.round(interval * DAY),
    lastReviewedAt: now,
  };
}

export function formatIntervalLabel(intervalDays: number): string {
  if (intervalDays <= 0) return '10 мин';
  if (intervalDays < 1) return `${Math.round(intervalDays * 24)} ч`;
  if (intervalDays === 1) return '1 дн';
  if (intervalDays < 14) return `${Math.round(intervalDays)} дн`;
  if (intervalDays < 30) return `${Math.round(intervalDays / 7)} нед`;
  const months = Math.round(intervalDays / 30);
  if (months < 12) return `${months} мес`;
  const years = (intervalDays / 365).toFixed(1).replace('.0', '');
  return `${years} г`;
}

export function getWordStage(word: SavedWord): 'new' | 'learning' | 'mastered' {
  if (word.repetition === 0 && !word.lastReviewedAt) return 'new';
  if (word.interval >= 14 && word.repetition >= 3) return 'mastered';
  return 'learning';
}

export function getWordStageLabel(stage: 'new' | 'learning' | 'mastered'): string {
  if (stage === 'new') return 'Новое';
  if (stage === 'learning') return 'В изучении';
  return 'Выучено';
}

function escapeCsvCell(value: string): string {
  const cleaned = (value || '').replace(/\r?\n/g, ' ').replace(/"/g, '""');
  return `"${cleaned}"`;
}

export function buildAnkiCsv(words: SavedWord[]): string {
  // UTF-8 BOM + semicolon separator for smooth Anki Desktop & AnkiDroid import
  const BOM = '\uFEFF';
  const header = ['Word', 'Translation', 'Transcription', 'PartOfSpeech', 'Context', 'Book'].join(';');
  const rows = words.map((w) =>
    [
      escapeCsvCell(w.word),
      escapeCsvCell(w.translation),
      escapeCsvCell(w.transcription),
      escapeCsvCell(w.partOfSpeech),
      escapeCsvCell(w.contextSentence),
      escapeCsvCell(w.bookTitle || ''),
    ].join(';')
  );
  return BOM + [header, ...rows].join('\n');
}

export function downloadCsvFile(filename: string, content: string): void {
  const blob = new Blob([content], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.setAttribute('download', filename);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
