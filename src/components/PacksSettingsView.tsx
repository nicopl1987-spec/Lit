import { useEffect, useState } from 'react';
import { Download, Trash2, Check, Loader2, Volume2 } from 'lucide-react';
import { ReaderSettings, ThemeId, TranslationMode } from '../types';
import { AVAILABLE_OFFLINE_PACKS } from '../lib/offlineDict';
import { getCacheStats } from '../lib/storage';
import { getAvailableVoices, speakText } from '../lib/tts';

interface PacksSettingsViewProps {
  installedPacks: string[];
  settings: ReaderSettings;
  cacheVersion: number;
  onTogglePack: (packId: string, install: boolean) => Promise<void>;
  onClearCache: () => void;
  onUpdateSettings: (patch: Partial<ReaderSettings>) => void;
}

const THEMES: Array<{ id: ThemeId; label: string; bg: string; text: string; ring: string }> = [
  { id: 'light', label: 'Светлая', bg: '#faf9f6', text: '#1a1918', ring: '#d6d3cb' },
  { id: 'sepia', label: 'Сепия', bg: '#f4ecd8', text: '#33271a', ring: '#c9b896' },
  { id: 'night', label: 'Ночь', bg: '#161b22', text: '#e4e8ee', ring: '#303b4a' },
  { id: 'oled', label: 'OLED', bg: '#000000', text: '#eaeaea', ring: '#38383d' },
];

export function PacksSettingsView({
  installedPacks,
  settings,
  cacheVersion,
  onTogglePack,
  onClearCache,
  onUpdateSettings,
}: PacksSettingsViewProps) {
  const [busyPackId, setBusyPackId] = useState<string | null>(null);
  const [cacheStats, setCacheStats] = useState(() => getCacheStats());
  const [voices, setVoices] = useState<SpeechSynthesisVoice[]>([]);

  useEffect(() => {
    setCacheStats(getCacheStats());
  }, [cacheVersion]);

  useEffect(() => {
    const loadVoices = () => setVoices(getAvailableVoices('en'));
    loadVoices();
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.addEventListener('voiceschanged', loadVoices);
      return () => window.speechSynthesis.removeEventListener('voiceschanged', loadVoices);
    }
  }, []);

  const handlePackAction = async (packId: string, install: boolean) => {
    setBusyPackId(packId);
    await onTogglePack(packId, install);
    setBusyPackId(null);
  };

  const totalInstalledBytes = AVAILABLE_OFFLINE_PACKS
    .filter((p) => installedPacks.includes(p.id))
    .reduce((acc, p) => acc + p.sizeBytes, 0);

  return (
    <div className="mx-auto w-full max-w-4xl px-4 pb-24 pt-6 sm:px-6 lg:pb-12">
      <h1 className="text-2xl font-bold tracking-tight text-[var(--text-primary)] sm:text-3xl">
        Офлайн-пакеты и настройки
      </h1>
      <p className="mt-1 text-sm text-[var(--text-secondary)]">
        Управляйте локальными словарями, кэшем переводов, озвучкой и темой чтения.
      </p>

      {/* Offline Language Packs */}
      <section className="mt-8">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 className="text-base font-bold text-[var(--text-primary)]">
            Офлайн-пакеты языков
          </h2>
          <p className="text-xs text-[var(--text-muted)]">
            Установлено: <span className="font-mono-num">{installedPacks.length}</span>
            <span className="mx-1.5" aria-hidden="true">·</span>
            <span className="font-mono-num">{(totalInstalledBytes / (1024 * 1024)).toFixed(1)} МБ</span>
          </p>
        </div>

        <div
          className="mt-3 overflow-hidden rounded-2xl bg-[var(--bg-surface)]"
          style={{ border: '1px solid var(--border-subtle)', boxShadow: 'var(--shadow-card)' }}
        >
          <ul className="divide-y divide-[var(--border-subtle)]">
            {AVAILABLE_OFFLINE_PACKS.map((pack) => {
              const installed = installedPacks.includes(pack.id);
              const busy = busyPackId === pack.id;
              return (
                <li
                  key={pack.id}
                  className="flex items-center justify-between gap-4 px-4 py-4 sm:px-5"
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="text-sm font-semibold text-[var(--text-primary)]">
                        {pack.title}
                      </p>
                      {installed && (
                        <span className="inline-flex items-center gap-1 text-xs font-medium text-[var(--success)]">
                          <Check className="h-3.5 w-3.5" />
                          <span>Скачан</span>
                        </span>
                      )}
                    </div>
                    <p className="mt-0.5 text-xs text-[var(--text-secondary)]">
                      {pack.description}
                    </p>
                    <p className="mt-1 text-xs text-[var(--text-muted)]">
                      <span className="font-mono-num">{pack.wordCount}</span> записей
                      <span className="mx-1.5" aria-hidden="true">·</span>
                      {pack.sizeLabel}
                    </p>
                  </div>

                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => handlePackAction(pack.id, !installed)}
                    className={`inline-flex min-h-[42px] items-center justify-center gap-1.5 rounded-xl px-3.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 disabled:opacity-60 ${
                      installed
                        ? 'bg-[var(--bg-surface-alt)] text-[var(--text-secondary)] hover:bg-[var(--danger-soft)] hover:text-[var(--danger)]'
                        : 'bg-[var(--accent)] text-[var(--accent-text)] hover:bg-[var(--accent-hover)]'
                    }`}
                  >
                    {busy ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : installed ? (
                      <Trash2 className="h-3.5 w-3.5" />
                    ) : (
                      <Download className="h-3.5 w-3.5" />
                    )}
                    <span>{busy ? 'Обработка…' : installed ? 'Удалить' : 'Скачать'}</span>
                  </button>
                </li>
              );
            })}
          </ul>
        </div>
      </section>

      {/* Local Translation Cache */}
      <section className="mt-8">
        <h2 className="text-base font-bold text-[var(--text-primary)]">Локальный кэш переводов</h2>
        <div
          className="mt-3 flex flex-col gap-4 rounded-2xl bg-[var(--bg-surface)] p-4 sm:flex-row sm:items-center sm:justify-between sm:p-5"
          style={{ border: '1px solid var(--border-subtle)', boxShadow: 'var(--shadow-card)' }}
        >
          <div>
            <p className="text-sm font-medium text-[var(--text-primary)]">
              Сохранено онлайн-переводов для быстрого офлайн-доступа
            </p>
            <p className="mt-1 text-xs text-[var(--text-muted)]">
              Слов: <span className="font-mono-num">{cacheStats.wordCount}</span>
              <span className="mx-1.5" aria-hidden="true">·</span>
              Абзацев: <span className="font-mono-num">{cacheStats.paragraphCount}</span>
              <span className="mx-1.5" aria-hidden="true">·</span>
              <span className="font-mono-num">{cacheStats.sizeKb} КБ</span>
            </p>
          </div>
          <button
            type="button"
            disabled={cacheStats.wordCount === 0 && cacheStats.paragraphCount === 0}
            onClick={() => {
              onClearCache();
              setCacheStats(getCacheStats());
            }}
            className="inline-flex min-h-[42px] items-center justify-center gap-1.5 rounded-xl bg-[var(--bg-surface-alt)] px-4 text-xs font-semibold text-[var(--text-primary)] hover:bg-[var(--danger-soft)] hover:text-[var(--danger)] disabled:opacity-45 whitespace-nowrap shrink-0"
          >
            <Trash2 className="h-3.5 w-3.5" />
            <span>Очистить кэш</span>
          </button>
        </div>
      </section>

      {/* Reader Theme & Translation Preferences */}
      <section className="mt-8 grid grid-cols-1 gap-6 md:grid-cols-2">
        <div
          className="rounded-2xl bg-[var(--bg-surface)] p-5"
          style={{ border: '1px solid var(--border-subtle)', boxShadow: 'var(--shadow-card)' }}
        >
          <h2 className="text-base font-bold text-[var(--text-primary)]">Тема и перевод</h2>

          <div className="mt-4">
            <p className="text-xs font-medium text-[var(--text-muted)]">Оформление интерфейса</p>
            <div className="mt-2 grid grid-cols-2 gap-2">
              {THEMES.map((t) => {
                const active = settings.theme === t.id;
                return (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => onUpdateSettings({ theme: t.id })}
                    className={`flex min-h-[44px] items-center justify-center rounded-xl border text-xs font-semibold transition-all ${
                      active ? 'ring-2 ring-[var(--accent)] ring-offset-1 ring-offset-[var(--bg-surface)]' : ''
                    }`}
                    style={{
                      backgroundColor: t.bg,
                      color: t.text,
                      borderColor: t.ring,
                    }}
                  >
                    {t.label}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="mt-5">
            <label htmlFor="pref-target-lang" className="text-xs font-medium text-[var(--text-muted)]">
              Язык перевода
            </label>
            <select
              id="pref-target-lang"
              value={settings.targetLang}
              onChange={(e) => onUpdateSettings({ targetLang: e.target.value })}
              className="mt-2 min-h-[44px] w-full rounded-xl bg-[var(--bg-surface-alt)] px-3.5 text-sm text-[var(--text-primary)] focus:outline-none focus:ring-2 focus:ring-[var(--accent)]"
            >
              <option value="ru">Русский</option>
              <option value="en">English</option>
              <option value="de">Deutsch</option>
              <option value="fr">Français</option>
              <option value="es">Español</option>
            </select>
          </div>

          <div className="mt-5">
            <p className="text-xs font-medium text-[var(--text-muted)]">Режим перевода по умолчанию</p>
            <div className="mt-2 flex rounded-xl bg-[var(--bg-surface-alt)] p-1">
              {(
                [
                  { id: 'hybrid', label: 'Офлайн + ИИ' },
                  { id: 'offline', label: 'Только офлайн' },
                  { id: 'online', label: 'Онлайн ИИ' },
                ] as Array<{ id: TranslationMode; label: string }>
              ).map((mode) => (
                <button
                  key={mode.id}
                  type="button"
                  onClick={() => onUpdateSettings({ translationMode: mode.id })}
                  className={`flex-1 rounded-lg px-2 py-2 text-[11px] font-semibold transition-colors whitespace-nowrap ${
                    settings.translationMode === mode.id
                      ? 'bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-sm'
                      : 'text-[var(--text-secondary)]'
                  }`}
                >
                  {mode.label}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* TTS Settings */}
        <div
          className="rounded-2xl bg-[var(--bg-surface)] p-5"
          style={{ border: '1px solid var(--border-subtle)', boxShadow: 'var(--shadow-card)' }}
        >
          <h2 className="text-base font-bold text-[var(--text-primary)]">Озвучка речи (TTS)</h2>

          <div className="mt-4">
            <div className="flex items-center justify-between text-xs">
              <span className="font-medium text-[var(--text-muted)]">Скорость произношения</span>
              <span className="font-mono-num font-semibold text-[var(--text-primary)]">
                {settings.ttsRate.toFixed(2)}×
              </span>
            </div>
            <input
              type="range"
              min={0.7}
              max={1.3}
              step={0.05}
              value={settings.ttsRate}
              onChange={(e) => onUpdateSettings({ ttsRate: Number(e.target.value) })}
              className="lectora-slider mt-2.5 w-full"
              aria-label="Скорость озвучки"
            />
          </div>

          <div className="mt-5">
            <label htmlFor="pref-tts-voice" className="text-xs font-medium text-[var(--text-muted)]">
              Голос системы
            </label>
            <select
              id="pref-tts-voice"
              value={settings.ttsVoiceURI}
              onChange={(e) => onUpdateSettings({ ttsVoiceURI: e.target.value })}
              className="mt-2 min-h-[44px] w-full rounded-xl bg-[var(--bg-surface-alt)] px-3.5 text-sm text-[var(--text-primary)] focus:outline-none focus:ring-2 focus:ring-[var(--accent)]"
            >
              <option value="">Автоматически (по языку книги)</option>
              {voices.slice(0, 20).map((v) => (
                <option key={v.voiceURI} value={v.voiceURI}>
                  {v.name} ({v.lang})
                </option>
              ))}
            </select>
          </div>

          <button
            type="button"
            onClick={() =>
              speakText('To Sherlock Holmes she is always the woman.', {
                lang: 'en',
                rate: settings.ttsRate,
                voiceURI: settings.ttsVoiceURI,
              })
            }
            className="mt-5 inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl bg-[var(--bg-surface-alt)] px-4 text-sm font-semibold text-[var(--text-primary)] hover:bg-[var(--accent-soft)] hover:text-[var(--accent)]"
          >
            <Volume2 className="h-4 w-4" />
            <span>Проверить произношение</span>
          </button>
        </div>
      </section>
    </div>
  );
}
