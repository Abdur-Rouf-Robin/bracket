'use client';

import { useLocale, type Locale } from '@/lib/locale';

export function LanguageSwitch() {
  const { locale, setLocale } = useLocale();
  return (
    <div className="ml-auto flex overflow-hidden rounded-md border border-[var(--color-line)] text-xs font-semibold">
      {([
        ['en', 'EN'],
        ['bn', 'বাংলা'],
      ] as const).map(([code, label]) => (
        <button
          key={code}
          type="button"
          aria-pressed={locale === code}
          onClick={() => setLocale(code as Locale)}
          className={`px-2 py-1 ${
            locale === code ? 'bg-[var(--color-accent)] text-[var(--color-accent-fg)]' : 'text-[var(--color-muted)]'
          }`}
        >
          {label}
        </button>
      ))}
    </div>
  );
}
