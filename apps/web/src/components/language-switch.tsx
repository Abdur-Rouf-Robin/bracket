'use client';

import { useLocale, type Locale } from '@/lib/locale';

export function LanguageSwitch() {
  const { locale, setLocale } = useLocale();
  return (
    <div className="ml-auto flex shrink-0 overflow-hidden rounded-md border border-[var(--color-line)] text-xs font-semibold">
      {([
        ['en', 'EN'],
        ['bn', 'বাংলা'],
      ] as const).map(([code, label]) => (
        <button
          key={code}
          type="button"
          aria-pressed={locale === code}
          onClick={() => setLocale(code as Locale)}
          className={`inline-flex min-h-10 min-w-10 items-center justify-center px-2.5 py-1.5 sm:min-h-0 sm:min-w-0 sm:px-2 sm:py-1 ${
            locale === code ? 'bg-[var(--color-accent)] text-[var(--color-accent-fg)]' : 'text-[var(--color-muted)]'
          }`}
        >
          {label}
        </button>
      ))}
    </div>
  );
}
