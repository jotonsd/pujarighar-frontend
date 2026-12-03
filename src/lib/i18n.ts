import { getRequestConfig } from 'next-intl/server'
import { notFound } from 'next/navigation'

export const locales = ['bn', 'en'] as const
export type Locale = (typeof locales)[number]
export const defaultLocale: Locale = 'bn'

// Matches middleware.ts's `localePrefix: 'as-needed'` — the default locale
// (bn) is served unprefixed, any other locale (en) keeps its prefix. Every
// canonical/hreflang/sitemap URL must be built this way: a canonical that
// still points at the old always-prefixed `/bn/...` form now points at a
// URL that just 307-redirects elsewhere, which search engines treat as an
// invalid canonical (this is exactly what caused the PageSpeed SEO score to
// drop after the routing change — canonical URLs weren't updated to match).
export function localizedUrl(siteUrl: string, locale: string, path: string): string {
  const cleanPath = path.startsWith('/') ? path : `/${path}`;
  return locale === defaultLocale ? `${siteUrl}${cleanPath}` : `${siteUrl}/${locale}${cleanPath}`;
}

export default getRequestConfig(async ({ requestLocale }) => {
  const locale = (await requestLocale) as Locale
  if (!locales.includes(locale)) notFound()

  return {
    locale,
    messages: (await import(`../../messages/${locale}.json`)).default,
  }
})
