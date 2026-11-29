import type { MetadataRoute } from 'next';
import { LANDING_LOCALES } from '@/lib/landing-locale';
import { fetchLegal } from '@/lib/legal';
import { site } from '@/lib/site';

const absolute = (path: string) => new URL(path, site.url).toString();

/**
 * Design §11: only indexable pages. The home page lists the locales with a landing (`LANDING_LOCALES`: vi and en). Privacy Policy and
 * Terms of Use join in both locales once the site is indexable, dated by the published text's effective date when the API answers at
 * build; the Sources page stays out while it is `noindex`.
 */
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const languages = Object.fromEntries(LANDING_LOCALES.map((l) => [l, absolute(`/${l}`)]));
  const pages: MetadataRoute.Sitemap = LANDING_LOCALES.map((locale) => ({
    url: absolute(`/${locale}`),
    changeFrequency: 'monthly',
    priority: 1,
    alternates: { languages },
  }));
  if (!site.indexable) return pages;

  // 'force-cache': read once at build, so the sitemap stays static; no answer only drops the date.
  const effectiveDate = (await fetchLegal('force-cache'))?.effective_date;
  for (const path of ['/privacy', '/terms'] as const) {
    const alternates = { languages: Object.fromEntries(LANDING_LOCALES.map((l) => [l, absolute(`/${l}${path}`)])) };
    for (const locale of LANDING_LOCALES) {
      pages.push({
        url: absolute(`/${locale}${path}`),
        ...(effectiveDate ? { lastModified: effectiveDate } : {}),
        changeFrequency: 'yearly',
        priority: 0.3,
        alternates,
      });
    }
  }
  return pages;
}
