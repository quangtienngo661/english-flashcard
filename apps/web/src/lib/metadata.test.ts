import { afterEach, describe, expect, it, vi } from 'vitest';
import en from '../../messages/en.json';
import vi_ from '../../messages/vi.json';

// The OG image alt and legal/sources copy come from the message files (`messages/{vi,en}.json`).
vi.mock('next-intl/server', () => ({
  getTranslations: async ({ locale, namespace }: { locale: 'vi' | 'en'; namespace: 'Metadata' | 'Legal' | 'Sources' }) => (key: string) =>
    (({ vi: vi_, en })[locale][namespace] as Record<string, string>)[key],
}));

// Page and layout modules import UI trees (`react-markdown`, `AppProviders`) unused by `metadata` / `generateMetadata`.
vi.mock('@/app-shell/AppIntl', () => ({ AppIntl: () => null }));
vi.mock('@/app-shell/AppProviders', () => ({ AppProviders: () => null }));
vi.mock('@/site/legal/LegalDraft', () => ({ LegalDraft: () => null }));
vi.mock('@/site/legal/LegalLayout', () => ({ LegalLayout: () => null }));
vi.mock('@/site/sources/SourcesPage', () => ({ SourcesPage: () => null }));

// Design §11, M8.8: each public page declares its own canonical, hreflang and OG url, because a page's `alternates` and `openGraph` replace
// the root layout's whole objects. `site.indexable` is read when `lib/site` loads, so each case reloads the modules.
async function load(indexable: boolean) {
  vi.resetModules();
  vi.stubEnv('NEXT_PUBLIC_INDEXABLE', indexable ? 'true' : '');
  return import('./metadata');
}

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

const PRIVACY = { path: '/privacy', title: 'Chính sách bảo mật', description: 'Dữ liệu Wordmet thu thập.' };

/**
 * M1 of the M8b review: a page's `openGraph` and `twitter` replace the layout's, and the image file sits in `[locale]`, so each page names
 * it again. The URL Next builds for it (next-metadata-image-loader, generateImageMetadata id `default`), without the content hash query.
 */
const ogImage = (locale: 'vi' | 'en') => [
  { url: `/${locale}/opengraph-image/default`, width: 1200, height: 630, alt: { vi: vi_, en }[locale].Metadata.ogAlt, type: 'image/png' },
];

describe('pageMetadata', () => {
  it('gives the page its canonical, hreflang vi and en, its OG url and Twitter text', async () => {
    const { pageMetadata } = await load(true);
    expect(await pageMetadata('vi', { ...PRIVACY, index: true })).toEqual({
      title: 'Chính sách bảo mật',
      description: 'Dữ liệu Wordmet thu thập.',
      alternates: { canonical: '/vi/privacy', languages: { vi: '/vi/privacy', en: '/en/privacy' } },
      openGraph: {
        type: 'website',
        siteName: 'Wordmet',
        url: '/vi/privacy',
        title: 'Chính sách bảo mật',
        description: 'Dữ liệu Wordmet thu thập.',
        locale: 'vi_VN',
        images: ogImage('vi'),
      },
      twitter: { card: 'summary_large_image', title: 'Chính sách bảo mật', description: 'Dữ liệu Wordmet thu thập.', images: ogImage('vi') },
      robots: { index: true, follow: true },
    });
  });

  it('the English page points its canonical and OG url at /en and keeps both hreflang entries', async () => {
    const { pageMetadata } = await load(true);
    const meta = await pageMetadata('en', { ...PRIVACY, index: true });
    expect(meta.alternates).toEqual({ canonical: '/en/privacy', languages: { vi: '/vi/privacy', en: '/en/privacy' } });
    expect(meta.openGraph).toMatchObject({ url: '/en/privacy', locale: 'en_US', images: ogImage('en') });
    expect(meta.twitter).toMatchObject({ images: ogImage('en') });
  });

  it.each([
    [true, false],
    [false, true],
    [false, false],
  ])('indexable site %s, page index %s: noindex', async (indexable, index) => {
    const { pageMetadata } = await load(indexable);
    expect((await pageMetadata('vi', { ...PRIVACY, index })).robots).toEqual({ index: false, follow: false });
  });
});

describe('authMetadata (sign-in pages: title and description, no canonical to the home page)', () => {
  it('sets the title, description, OG and Twitter text, and drops the home canonical and hreflang', async () => {
    const { authMetadata } = await load(true);
    expect(await authMetadata('vi', { title: 'Đăng nhập', description: 'd' })).toEqual({
      title: 'Đăng nhập',
      description: 'd',
      alternates: {},
      openGraph: { type: 'website', siteName: 'Wordmet', title: 'Đăng nhập', description: 'd', locale: 'vi_VN', images: ogImage('vi') },
      twitter: { card: 'summary_large_image', title: 'Đăng nhập', description: 'd', images: ogImage('vi') },
    });
  });
});

describe('learner app layout metadata (SEO A4)', () => {
  it('sets noindex and drops the inherited root layout canonical and hreflang', async () => {
    const { metadata } = await import('../app/[locale]/app/layout.app');
    expect(metadata).toEqual({
      alternates: {},
      robots: { index: false, follow: false },
    });
  });
});

describe('terms and sources page metadata (SEO A5)', () => {
  const legal = {
    version: '3',
    effective_date: '2026-11-20',
    privacy: { vi: '# Chính sách', en: null },
    terms: { vi: '# Điều khoản', en: null },
  };

  async function loadPage<T>(indexable: boolean, importer: () => Promise<T>): Promise<T> {
    vi.resetModules();
    vi.stubEnv('NEXT_PUBLIC_INDEXABLE', indexable ? 'true' : '');
    return importer();
  }

  it.each(['vi', 'en'] as const)('/%s/terms is indexable when NEXT_PUBLIC_INDEXABLE is true', async (locale) => {
    vi.stubGlobal('fetch', vi.fn(async () => Response.json(legal)));
    const { generateMetadata } = await loadPage(true, () => import('../app/[locale]/(site)/(pages)/terms/page'));
    const meta = await generateMetadata({ params: Promise.resolve({ locale }) });
    expect(meta.robots).toEqual({ index: true, follow: true });
    expect(meta.alternates).toEqual({
      canonical: `/${locale}/terms`,
      languages: { vi: '/vi/terms', en: '/en/terms' },
    });
  });

  it('/vi/terms stays noindex when NEXT_PUBLIC_INDEXABLE is off', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => Response.json(legal)));
    const { generateMetadata } = await loadPage(false, () => import('../app/[locale]/(site)/(pages)/terms/page'));
    const meta = await generateMetadata({ params: Promise.resolve({ locale: 'vi' }) });
    expect(meta.robots).toEqual({ index: false, follow: false });
  });

  it('/vi/sources stays noindex even when NEXT_PUBLIC_INDEXABLE is true', async () => {
    const { generateMetadata } = await loadPage(true, () => import('../app/[locale]/(site)/(pages)/sources/page'));
    const meta = await generateMetadata({ params: Promise.resolve({ locale: 'vi' }) });
    expect(meta.robots).toEqual({ index: false, follow: false });
  });
});
