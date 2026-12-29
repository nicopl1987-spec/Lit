import { X, AlignLeft, AlignJustify } from 'lucide-react';
import { FontId, ReaderSettings, ThemeId, TranslationMode } from '../types';

interface ReaderSettingsSheetProps {
  settings: ReaderSettings;
  onUpdate: (patch: Partial<ReaderSettings>) => void;
  onClose: () => void;
}

const THEMES: Array<{ id: ThemeId; label: string; bg: string; text: string; ring: string }> = [
  { id: 'light', label: 'Светлая', bg: '#faf9f6', text: '#1a1918', ring: '#d6d3cb' },
  { id: 'sepia', label: 'Сепия', bg: '#f4ecd8', text: '#33271a', ring: '#c9b896' },
  { id: 'night', label: 'Ночь', bg: '#161b22', text: '#e4e8ee', ring: '#303b4a' },
  { id: 'oled', label: 'OLED', bg: '#000000', text: '#eaeaea', ring: '#38383d' },
];

const FONTS: Array<{ id: FontId; label: string; className: string }> = [
  { id: 'lora', label: 'Lora', className: 'font-reader-lora' },
  { id: 'source', label: 'Source Serif', className: 'font-reader-source' },
  { id: 'manrope', label: 'Manrope', className: 'font-reader-manrope' },
  { id: 'mono', label: 'Mono', className: 'font-reader-mono' },
];

const TRANSLATION_MODES: Array<{ id: TranslationMode; label: string }> = [
  { id: 'hybrid', label: 'Офлайн + ИИ' },
  { id: 'offline', label: 'Только офлайн' },
  { id: 'online', label: 'Онлайн ИИ' },
];

export function ReaderSettingsSheet({ settings, onUpdate, onClose }: ReaderSettingsSheetProps) {
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center sm:items-center sm:p-4">
      <button
        type="button"
        aria-label="Закрыть настройки текста"
        onClick={onClose}
        className="fixed inset-0 bg-[var(--bg-overlay)] animate-fade-in"
      />

      <div
        role="dialog"
        aria-modal="true"
        aria-label="Настройки чтения"
        className="relative z-10 w-full max-w-md rounded-t-3xl bg-[var(--bg-surface)] pb-safe animate-sheet-up sm:rounded-3xl"
        style={{
          border: '1px solid var(--border-subtle)',
          boxShadow: 'var(--shadow-sheet)',
        }}
      >
        <div className="flex justify-center pt-3 sm:hidden">
          <span className="h-1 w-10 rounded-full bg-[var(--border-strong)]" />
        </div>

        <div className="max-h-[82vh] overflow-y-auto px-5 pb-6 pt-4 sm:px-6">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-bold text-[var(--text-primary)]">Оформление чтения</h2>
            <button
              type="button"
              onClick={onClose}
              aria-label="Закрыть"
              className="flex h-10 w-10 items-center justify-center rounded-full text-[var(--text-muted)] hover:bg-[var(--bg-surface-alt)] hover:text-[var(--text-primary)]"
            >
              <X className="h-5 w-5" />
            </button>
          </div>

          {/* Theme Selector */}
          <div className="mt-4">
            <p className="text-xs font-medium text-[var(--text-muted)]">Тема экрана</p>
            <div className="mt-2 grid grid-cols-4 gap-2">
              {THEMES.map((t) => {
                const active = settings.theme === t.id;
                return (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => onUpdate({ theme: t.id })}
                    className={`flex min-h-[58px] flex-col items-center justify-center gap-1 rounded-xl border text-xs font-semibold transition-all ${
                      active ? 'ring-2 ring-[var(--accent)] ring-offset-1 ring-offset-[var(--bg-surface)]' : ''
                    }`}
                    style={{
                      backgroundColor: t.bg,
                      color: t.text,
                      borderColor: t.ring,
                    }}
                  >
                    <span className="text-sm font-bold leading-none">Аа</span>
                    <span className="text-[11px]">{t.label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Font Family */}
          <div className="mt-5">
            <p className="text-xs font-medium text-[var(--text-muted)]">Шрифт</p>
            <div className="mt-2 grid grid-cols-2 gap-2">
              {FONTS.map((f) => {
                const active = settings.fontFamily === f.id;
                return (
                  <button
                    key={f.id}
                    type="button"
                    onClick={() => onUpdate({ fontFamily: f.id })}
                    className={`min-h-[44px] rounded-xl px-3 text-sm transition-colors ${f.className} ${
                      active
                        ? 'bg-[var(--accent)] font-semibold text-[var(--accent-text)]'
                        : 'bg-[var(--bg-surface-alt)] text-[var(--text-primary)] hover:bg-[var(--accent-soft)]'
                    }`}
                  >
                    {f.label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Font Size Slider */}
          <div className="mt-5">
            <div className="flex items-center justify-between text-xs">
              <span className="font-medium text-[var(--text-muted)]">Размер шрифта</span>
              <span className="font-mono-num font-semibold text-[var(--text-primary)]">
                {settings.fontSize} px
              </span>
            </div>
            <div className="mt-2.5 flex items-center gap-3">
              <span className="text-xs text-[var(--text-muted)]">A</span>
              <input
                type="range"
                min={14}
                max={28}
                step={1}
                value={settings.fontSize}
                onChange={(e) => onUpdate({ fontSize: Number(e.target.value) })}
                className="lectora-slider w-full"
                aria-label="Размер шрифта"
              />
              <span className="text-lg font-medium text-[var(--text-primary)]">A</span>
            </div>
          </div>

          {/* Line Height Slider */}
          <div className="mt-5">
            <div className="flex items-center justify-between text-xs">
              <span className="font-medium text-[var(--text-muted)]">Межстрочный интервал</span>
              <span className="font-mono-num font-semibold text-[var(--text-primary)]">
                {settings.lineHeight.toFixed(2)}
              </span>
            </div>
            <input
              type="range"
              min={1.4}
              max={2.1}
              step={0.05}
              value={settings.lineHeight}
              onChange={(e) => onUpdate({ lineHeight: Number(e.target.value) })}
              className="lectora-slider mt-2.5 w-full"
              aria-label="Межстрочный интервал"
            />
          </div>

          {/* Margins & Alignment */}
          <div className="mt-5 grid grid-cols-2 gap-3">
            <div>
              <p className="text-xs font-medium text-[var(--text-muted)]">Поля</p>
              <div className="mt-2 flex rounded-xl bg-[var(--bg-surface-alt)] p-1">
                {(['compact', 'normal', 'wide'] as const).map((m) => (
                  <button
                    key={m}
                    type="button"
                    onClick={() => onUpdate({ marginSize: m })}
                    className={`flex-1 rounded-lg py-1.5 text-[11px] font-semibold transition-colors ${
                      settings.marginSize === m
                        ? 'bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-sm'
                        : 'text-[var(--text-secondary)]'
                    }`}
                  >
                    {m === 'compact' ? 'Узкие' : m === 'normal' ? 'Средн.' : 'Шир.'}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <p className="text-xs font-medium text-[var(--text-muted)]">Выравнивание</p>
              <div className="mt-2 flex rounded-xl bg-[var(--bg-surface-alt)] p-1">
                <button
                  type="button"
                  onClick={() => onUpdate({ textAlign: 'left' })}
                  className={`flex flex-1 items-center justify-center gap-1 rounded-lg py-1.5 text-[11px] font-semibold transition-colors ${
                    settings.textAlign === 'left'
                      ? 'bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-sm'
                      : 'text-[var(--text-secondary)]'
                  }`}
                >
                  <AlignLeft className="h-3.5 w-3.5" />
                  <span>Лево</span>
                </button>
                <button
                  type="button"
                  onClick={() => onUpdate({ textAlign: 'justify' })}
                  className={`flex flex-1 items-center justify-center gap-1 rounded-lg py-1.5 text-[11px] font-semibold transition-colors ${
                    settings.textAlign === 'justify'
                      ? 'bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-sm'
                      : 'text-[var(--text-secondary)]'
                  }`}
                >
                  <AlignJustify className="h-3.5 w-3.5" />
                  <span>Шир.</span>
                </button>
              </div>
            </div>
          </div>

          {/* Translation mode */}
          <div className="mt-5">
            <p className="text-xs font-medium text-[var(--text-muted)]">Режим перевода по нажатию</p>
            <div className="mt-2 flex rounded-xl bg-[var(--bg-surface-alt)] p-1">
              {TRANSLATION_MODES.map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => onUpdate({ translationMode: m.id })}
                  className={`flex-1 rounded-lg px-2 py-2 text-[11px] font-semibold transition-colors whitespace-nowrap ${
                    settings.translationMode === m.id
                      ? 'bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-sm'
                      : 'text-[var(--text-secondary)]'
                  }`}
                >
                  {m.label}
                </button>
              ))}
            </div>
          </div>

          {/* Saved words underline toggle */}
          <label className="mt-5 flex min-h-[44px] cursor-pointer items-center justify-between gap-3">
            <span className="text-sm text-[var(--text-primary)]">Подчёркивать сохранённые слова</span>
            <input
              type="checkbox"
              checked={settings.highlightSavedWords}
              onChange={(e) => onUpdate({ highlightSavedWords: e.target.checked })}
              className="h-5 w-5 rounded accent-[var(--accent)]"
            />
          </label>
        </div>
      </div>
    </div>
  );
}
