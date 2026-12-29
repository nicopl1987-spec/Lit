// Browser SpeechSynthesis helper mirroring Android TextToSpeech ergonomics

export function isTtsSupported(): boolean {
  return typeof window !== 'undefined' && 'speechSynthesis' in window;
}

export function getAvailableVoices(langPrefix?: string): SpeechSynthesisVoice[] {
  if (!isTtsSupported()) return [];
  const voices = window.speechSynthesis.getVoices() || [];
  if (!langPrefix) return voices;
  const target = langPrefix.toLowerCase().slice(0, 2);
  const matching = voices.filter((v) => v.lang.toLowerCase().startsWith(target));
  return matching.length > 0 ? matching : voices;
}

const LANG_LOCALE_MAP: Record<string, string> = {
  en: 'en-US',
  ru: 'ru-RU',
  de: 'de-DE',
  fr: 'fr-FR',
  es: 'es-ES',
  it: 'it-IT',
};

export function stopSpeaking(): void {
  if (!isTtsSupported()) return;
  try {
    window.speechSynthesis.cancel();
  } catch {
    // ignore
  }
}

export function speakText(
  text: string,
  options: {
    lang?: string;
    rate?: number;
    voiceURI?: string;
    onStart?: () => void;
    onEnd?: () => void;
  } = {}
): boolean {
  if (!isTtsSupported() || !text.trim()) return false;
  try {
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(text.trim());
    const langCode = (options.lang || 'en').slice(0, 2).toLowerCase();
    utterance.lang = LANG_LOCALE_MAP[langCode] || options.lang || 'en-US';
    utterance.rate = Math.min(1.5, Math.max(0.6, options.rate ?? 0.95));

    const voices = window.speechSynthesis.getVoices();
    if (options.voiceURI) {
      const selected = voices.find((v) => v.voiceURI === options.voiceURI);
      if (selected) utterance.voice = selected;
    } else {
      const best = voices.find((v) => v.lang.toLowerCase().startsWith(langCode));
      if (best) utterance.voice = best;
    }

    if (options.onStart) utterance.onstart = options.onStart;
    if (options.onEnd) {
      utterance.onend = options.onEnd;
      utterance.onerror = options.onEnd;
    }

    window.speechSynthesis.speak(utterance);
    return true;
  } catch {
    options.onEnd?.();
    return false;
  }
}
