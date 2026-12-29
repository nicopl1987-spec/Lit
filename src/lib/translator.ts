import { ParagraphTranslationResult, WordLookupResult } from '../types';

export function buildGoogleTranslateUrl(text: string, sourceLang: string, targetLang: string): string {
  const sl = sourceLang && sourceLang !== 'auto' ? sourceLang : 'auto';
  const tl = targetLang || 'ru';
  const encoded = encodeURIComponent(text.trim());
  return `https://translate.google.com/?sl=${encodeURIComponent(sl)}&tl=${encodeURIComponent(tl)}&text=${encoded}&op=translate`;
}

export function extractSentenceForWord(paragraph: string, targetWord: string): string {
  const sentences = paragraph.match(/[^.!?…]+[.!?…]*["»”']?\s*/g) || [paragraph];
  const lowerTarget = targetWord.toLowerCase();
  const found = sentences.find((s) => s.toLowerCase().includes(lowerTarget));
  return (found || paragraph).trim().slice(0, 500);
}

export async function fetchOnlineWordTranslation(params: {
  word: string;
  sentence: string;
  sourceLang: string;
  targetLang: string;
}): Promise<WordLookupResult> {
  const res = await fetch('/api/translate', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      mode: 'word',
      word: params.word,
      sentence: params.sentence,
      sourceLang: params.sourceLang,
      targetLang: params.targetLang,
    }),
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.error || 'Не удалось выполнить онлайн-перевод слова.');
  }

  return {
    word: params.word,
    lemma: data.lemma || params.word.toLowerCase(),
    translation: data.translation || '',
    transcription: data.transcription || '',
    partOfSpeech: data.partOfSpeech || '',
    contextualMeaning: data.contextualMeaning || '',
    alternatives: Array.isArray(data.alternatives) ? data.alternatives : [],
    exampleTranslation: data.exampleTranslation || '',
    source: 'online',
    sourceLang: params.sourceLang,
    targetLang: params.targetLang,
  };
}

export async function fetchOnlineParagraphTranslation(params: {
  text: string;
  sourceLang: string;
  targetLang: string;
}): Promise<ParagraphTranslationResult> {
  const res = await fetch('/api/translate', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      mode: 'paragraph',
      text: params.text,
      sourceLang: params.sourceLang,
      targetLang: params.targetLang,
    }),
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.error || 'Не удалось выполнить перевод абзаца.');
  }

  return {
    translation: data.translation || '',
    notes: data.notes || '',
    source: 'online',
    updatedAt: Date.now(),
  };
}
