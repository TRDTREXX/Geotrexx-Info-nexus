import { client } from '../../../sanity/lib/client';
import { urlFor } from '../../../sanity/lib/image';
import { PortableText } from '@portabletext/react';
import { Metadata } from 'next';
import Link from 'next/link';
import ShareBar from '../../../components/ShareBar';
import { ArticleAudioPlayer } from '@/components/ArticleAudioPlayer';
import { ArticlePromoCards } from '@/components/ArticlePromoCards';
import { ArticleComments } from '@/components/ArticleComments';

export const dynamic = 'force-dynamic';
export const revalidate = 0;

function toPlainText(blocks: any) {
  if (!blocks) return '';
  if (typeof blocks === 'string') return blocks;
  if (Array.isArray(blocks)) {
    return blocks
      .map((block) => {
        if (block._type !== 'block' || !block.children) return '';
        return block.children.map((child: any) => child.text).join('');
      })
      .join('\n\n');
  }
  return '';
}

function getImageLabel(value: any): string {
  return String(value?.name || value?.imageName || value?.caption || value?.title || '').trim();
}

function getImageCredit(value: any): string {
  return String(value?.attribution || value?.credit || value?.source || '').trim();
}

function formatImageSource(raw?: string): string {
  const clean = String(raw || '').trim();
  if (!clean) return '';
  if (/^(source|credit|photo|image|courtesy|file|via)\b/i.test(clean)) {
    return clean;
  }
  return `Source: ${clean}`;
}

function applyVanityFilename(rawUrl: string, label?: string, originalFilename?: string): string {
  try {
    if (!rawUrl || !rawUrl.includes('cdn.sanity.io/images/')) return rawUrl;
    const url = new URL(rawUrl);
    const extMatch = url.pathname.match(/\.([a-zA-Z0-9]+)$/);
    if (!extMatch) return rawUrl;
    const ext = extMatch[1].toLowerCase();

    const segments = url.pathname.split('/').filter(Boolean);
    if (segments.length >= 5) return rawUrl;

    const rawBase = String(
      label || (originalFilename ? originalFilename.replace(/\.[^.]+$/, '') : '')
    ).trim();
    if (!rawBase) return rawUrl;

    const slug = rawBase
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 80);

    if (!slug) return rawUrl;
    url.pathname = url.pathname + '/' + slug + '.' + ext;
    return url.toString();
  } catch {
    return rawUrl;
  }
}

function resolveInlineImageUrl(value: any, width = 1200): string | null {
  try {
    if (!value) return null;
    const label = getImageLabel(value);
    const origName = value?.asset?.originalFilename || value?.image?.asset?.originalFilename;

    if (value?.asset?._ref || value?.asset?._id || value?.image?.asset) {
      const target = value.image?.asset ? value.image : value;
      const built = urlFor(target).width(width).fit('max').auto('format').quality(85).url();
      return applyVanityFilename(built, label, origName);
    }
    if (typeof value?.asset?.url === 'string') {
      return applyVanityFilename(value.asset.url, label, origName);
    }
    if (typeof value.url === 'string') {
      return applyVanityFilename(value.url, label, origName);
    }
    const fallback = urlFor(value).width(width).fit('max').auto('format').quality(85).url();
    return applyVanityFilename(fallback, label, origName);
  } catch (err) {
    console.error('Inline image resolution error:', err);
    return null;
  }
}

const query = `*[_type in ["article", "post"] && slug.current == $slug][0]{
  title,
  summary,
  publishedAt,
  publishDate,
  date,
  _createdAt,
  _updatedAt,
  "categoryName": coalesce(category->title, category, section, "News"),
  "subsectionName": coalesce(subGhana, subPolitics, subSports, subStem, subEntertainment, subWorld, subOpinion, subBusiness, subsection->title, subCategory->title, subsection, subCategory),
  "authorName": author->name,
  "authorSlug": author->slug.current,
  "authorImage": author->image,
  "authorBio": author->bio,
  "authorRole": coalesce(author->role, author->title),
  mainImage{
    ...,
    asset->
  },
  body[]{
    ...,
    _type == "image" => {
      ...,
      asset->
    },
    _type in ["imageGallery", "gallery", "multiImage"] => {
      ...,
      images[]{
        ...,
        asset->
      }
    }
  }
}`;


const relatedQuery = `*[_type in ["article", "post"] && defined(slug.current) && slug.current != $slug && !(_id in path("drafts.**")) && lower(coalesce(category->title, category, section, "News")) == lower($category)] | order(coalesce(publishedAt, publishDate, date, _createdAt) desc) [0...3] {
  _id,
  title,
  "slug": slug.current,
  "categoryName": coalesce(category->title, category, section, "News"),
  publishedAt,
  publishDate,
  date,
  _createdAt,
  mainImage
}`;

const fallbackRelatedQuery = `*[_type in ["article", "post"] && defined(slug.current) && slug.current != $slug && !(_id in path("drafts.**"))] | order(coalesce(publishedAt, publishDate, date, _createdAt) desc) [0...3] {
  _id,
  title,
  "slug": slug.current,
  "categoryName": coalesce(category->title, category, section, "News"),
  publishedAt,
  publishDate,
  date,
  _createdAt,
  mainImage
}`;

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const resolvedParams = await params;
  const article = await client.fetch(query, { slug: resolvedParams.slug }, { cache: 'no-store' });

  if (!article) return {};

  const imageUrl = article.mainImage
    ? urlFor(article.mainImage).width(1200).height(630).fit('crop').format('jpg').quality(80).url()
    : 'https://www.geotrexx.com/geotrexx-logo.png';

  const cleanSummary = toPlainText(article.summary);

  return {
    title: `${article.title} | GEOTREXX`,
    description: cleanSummary,
    metadataBase: new URL('https://www.geotrexx.com'),
    alternates: {
      canonical: `https://www.geotrexx.com/news/${resolvedParams.slug}`,
    },
    robots: {
      index: true,
      follow: true,
      googleBot: {
        index: true,
        follow: true,
        'max-image-preview': 'large',
        'max-snippet': -1,
        'max-video-preview': -1,
      },
    },
    openGraph: {
      title: `${article.title} | GEOTREXX`,
      description: cleanSummary,
      url: `/news/${resolvedParams.slug}`,
      siteName: 'GEOTREXX',
      type: 'article',
      images: [
        {
          url: imageUrl,
          width: 1200,
          height: 630,
          alt: article.title,
        },
      ],
    },
    twitter: {
      card: 'summary_large_image',
      title: article.title,
      description: cleanSummary,
      images: [imageUrl],
    },
  };
}

function EditorialArticleImage({
  src,
  alt,
  label,
  credit,
  eager = false,
  compact = false,
}: {
  src: string;
  alt: string;
  label?: string;
  credit?: string;
  eager?: boolean;
  compact?: boolean;
}) {
  const formattedSource = formatImageSource(credit);

  return (
    <figure className="w-full m-0">
      <div className="w-full bg-gray-50 overflow-hidden flex justify-center">
        <img
          src={src}
          alt={alt}
          loading={eager ? 'eager' : 'lazy'}
          className={
            compact
              ? 'w-full h-56 sm:h-64 object-cover block'
              : 'w-full h-auto max-h-[580px] object-contain block'
          }
        />
      </div>
      {(label || formattedSource) && (
        <figcaption className="pt-2.5 pb-2 border-b border-gray-200 flex flex-col sm:flex-row sm:items-baseline sm:justify-between gap-x-4 gap-y-1">
          {label && (
            <span className="text-[13px] sm:text-sm font-sans font-normal text-[#374151] leading-snug">
              {label}
            </span>
          )}
          {formattedSource && (
            <span className="text-[11px] sm:text-xs font-sans font-normal text-[#6B7280] sm:text-right shrink-0">
              {formattedSource}
            </span>
          )}
        </figcaption>
      )}
    </figure>
  );
}

function InlineImageRenderer({ value }: { value: any }) {
  const imgUrl = resolveInlineImageUrl(value, 1200);
  if (!imgUrl) return null;

  const label = getImageLabel(value);
  const credit = getImageCredit(value);
  const altText = value?.alt || label || 'GEOTREXX report image';

  return (
    <div className="my-8 mx-auto max-w-3xl clear-both">
      <EditorialArticleImage src={imgUrl} alt={altText} label={label} credit={credit} />
    </div>
  );
}

function ImageGalleryRenderer({ value }: { value: any }) {
  const items = Array.isArray(value?.images) ? value.images : [];
  if (items.length === 0) return null;

  const layout = value?.layout || (items.length === 1 ? 'stacked' : 'grid-2');
  const gridClass =
    layout === 'stacked'
      ? 'flex flex-col gap-6'
      : layout === 'grid-3'
      ? 'grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-4'
      : 'grid grid-cols-1 sm:grid-cols-2 gap-4';

  const isCompactGrid = layout !== 'stacked' && items.length > 1;

  return (
    <section aria-label={value?.galleryTitle || 'Photo Gallery'} className="my-8 clear-both">
      {value?.galleryTitle && (
        <h3 className="text-xs font-sans font-bold uppercase tracking-wider text-[#C8102E] mb-3">
          {value.galleryTitle}
        </h3>
      )}
      <div className={gridClass}>
        {items.map((img: any, idx: number) => {
          const imgUrl = resolveInlineImageUrl(img, isCompactGrid ? 900 : 1200);
          if (!imgUrl) return null;
          const label = getImageLabel(img);
          const credit = getImageCredit(img);
          const altText = img?.alt || label || value?.galleryTitle || 'GEOTREXX report photo';
          return (
            <EditorialArticleImage
              key={img?._key || idx}
              src={imgUrl}
              alt={altText}
              label={label}
              credit={credit}
              compact={isCompactGrid}
            />
          );
        })}
      </div>
    </section>
  );
}

const ptComponents = {
  types: {
    image: InlineImageRenderer,
    customImage: InlineImageRenderer,
    blockImage: InlineImageRenderer,
    inlineImage: InlineImageRenderer,
    imageGallery: ImageGalleryRenderer,
    gallery: ImageGalleryRenderer,
    multiImage: ImageGalleryRenderer,
  },
  block: {
    normal: ({ children }: any) => (
      <p className="mb-6 text-lg md:text-xl font-serif text-geotrexx-black leading-[1.85] whitespace-pre-line">
        {children}
      </p>
    ),
    h1: ({ children }: any) => (
      <h2 className="mt-10 mb-4 text-2xl md:text-3xl font-sans font-black uppercase tracking-tight text-geotrexx-black">
        {children}
      </h2>
    ),
    h2: ({ children }: any) => (
      <h2 className="mt-10 mb-4 text-2xl md:text-3xl font-sans font-black tracking-tight text-geotrexx-black border-b border-gray-200 pb-2">
        {children}
      </h2>
    ),
    h3: ({ children }: any) => (
      <h3 className="mt-8 mb-3 text-xl md:text-2xl font-sans font-extrabold tracking-tight text-geotrexx-black">
        {children}
      </h3>
    ),
    h4: ({ children }: any) => (
      <h4 className="mt-6 mb-2 text-lg md:text-xl font-sans font-bold text-geotrexx-black">
        {children}
      </h4>
    ),
    blockquote: ({ children }: any) => (
      <blockquote className="my-8 pl-5 border-l-4 border-[#C8102E] italic text-lg md:text-xl font-serif text-gray-800 bg-gray-50 py-3 pr-4">
        {children}
      </blockquote>
    ),
  },
  list: {
    bullet: ({ children }: any) => (
      <ul className="mb-6 ml-6 list-disc space-y-2.5 text-lg md:text-xl font-serif text-geotrexx-black leading-[1.85]">
        {children}
      </ul>
    ),
    number: ({ children }: any) => (
      <ol className="mb-6 ml-6 list-decimal space-y-2.5 text-lg md:text-xl font-serif text-geotrexx-black leading-[1.85]">
        {children}
      </ol>
    ),
  },
  listItem: {
    bullet: ({ children }: any) => <li className="pl-1">{children}</li>,
    number: ({ children }: any) => <li className="pl-1">{children}</li>,
  },
  marks: {
    strong: ({ children }: any) => (
      <strong className="font-bold text-geotrexx-black">{children}</strong>
    ),
    em: ({ children }: any) => <em className="italic">{children}</em>,
    link: ({ value, children }: any) => {
      const href = value?.href || '#';
      const isExternal = href.startsWith('http');
      return (
        <a
          href={href}
          target={isExternal ? '_blank' : undefined}
          rel={isExternal ? 'noopener noreferrer' : undefined}
          className="text-[#C8102E] underline underline-offset-4 hover:text-black transition-colors font-semibold"
        >
          {children}
        </a>
      );
    },
  },
};

export default async function ArticlePage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const resolvedParams = await params;

  const article = await client.fetch(
    query,
    { slug: resolvedParams.slug },
    { cache: 'no-store' }
  );

  if (!article) {
    return (
      <div
        className="max-w-4xl mx-auto px-6 py-32 text-center min-h-screen"
        style={{ backgroundColor: '#ffffff' }}
      >
        <h1 className="text-3xl md:text-5xl font-black text-[#C8102E] uppercase tracking-tighter mb-4">
          Article Not Found
        </h1>
        <div
          className="inline-block p-4 border border-geotrexx-black mt-4"
          style={{ backgroundColor: '#ffffff' }}
        >
          <code className="text-xl md:text-2xl font-mono font-bold text-black">
            {resolvedParams.slug}
          </code>
        </div>
      </div>
    );
  }

  const cleanSummary = toPlainText(article.summary);
  const audioStoryText = [article.title, cleanSummary, toPlainText(article.body)].filter(Boolean).join('. ');

  const authorDisplayName = article.authorName || 'Orpheus Grant-Essilfie';
  const resolvedAuthorSlug =
    article.authorSlug ||
    authorDisplayName
      .toLowerCase()
      .trim()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '');
  const authorBioText =
    toPlainText(article.authorBio).trim() ||
    (authorDisplayName.toLowerCase().includes('orpheus')
      ? 'Founder and Editor-in-Chief of GEOTREXX, covering Ghanaian public policy, governance, institutional analysis, and international affairs.'
      : 'Contributor at GEOTREXX Info Nexus, delivering verified reporting and analysis across Ghana and beyond.');
  const authorRoleText =
    article.authorRole ||
    (authorDisplayName.toLowerCase().includes('orpheus')
      ? 'Founder & Editor-in-Chief'
      : 'GEOTREXX Editorial Desk');

  let relatedArticles: any[] = [];
  try {
    const sameCategory = await client.fetch(
      relatedQuery,
      { slug: resolvedParams.slug, category: article.categoryName || 'News' },
      { cache: 'no-store' }
    );
    relatedArticles = Array.isArray(sameCategory) ? sameCategory : [];
    if (relatedArticles.length < 3) {
      const fallback = await client.fetch(
        fallbackRelatedQuery,
        { slug: resolvedParams.slug },
        { cache: 'no-store' }
      );
      const seen = new Set(relatedArticles.map((r: any) => r._id));
      for (const item of Array.isArray(fallback) ? fallback : []) {
        if (!seen.has(item._id) && relatedArticles.length < 3) {
          relatedArticles.push(item);
          seen.add(item._id);
        }
      }
    }
  } catch (err) {
    console.error('Related stories fetch error:', err);
  }

  const authorAvatarUrl = article.authorImage
    ? urlFor(article.authorImage).width(160).height(160).fit('crop').auto('format').url()
    : undefined;

  const mainImageLabel = getImageLabel(article.mainImage);
  const mainImageCredit = getImageCredit(article.mainImage);
  const mainImageAlt = article.mainImage?.alt || mainImageLabel || article.title;
  const mainImageUrl = article.mainImage
    ? applyVanityFilename(
        urlFor(article.mainImage).width(1400).fit('max').auto('format').quality(90).url(),
        mainImageLabel || article.title,
        article.mainImage?.asset?.originalFilename
      )
    : null;

  const exactDate =
    article.publishedAt || article.publishDate || article.date || article._createdAt;
  const formattedDate = exactDate
    ? new Date(exactDate).toLocaleDateString('en-GB', {
        day: 'numeric',
        month: 'long',
        year: 'numeric',
        timeZone: 'Africa/Accra',
      })
    : '';

  const jsonLd = {
    '@context': 'https://schema.org',
    '@type': 'NewsArticle',
    mainEntityOfPage: {
      '@type': 'WebPage',
      '@id': `https://www.geotrexx.com/news/${resolvedParams.slug}`,
    },
    headline: article.title,
    description: cleanSummary,
    image: mainImageUrl ? [mainImageUrl] : [],
    datePublished: exactDate,
    dateModified: article._updatedAt || exactDate,
    author: {
      '@type': 'Person',
      name: article.authorName || 'Orpheus Grant-Essilfie',
      worksFor: {
        '@type': 'NewsMediaOrganization',
        name: 'GEOTREXX',
        publishingPrinciples: 'https://www.geotrexx.com/editorial-guidelines',
      },
    },
    publisher: {
      '@type': 'NewsMediaOrganization',
      name: 'GEOTREXX',
      url: 'https://www.geotrexx.com',
      logo: {
        '@type': 'ImageObject',
        url: 'https://www.geotrexx.com/geotrexx-logo.png',
      },
    },
    articleSection: article.categoryName || 'News',
  };

  return (
    <main className="min-h-screen bg-white pb-20 text-geotrexx-black">
      <article className="max-w-4xl mx-auto bg-white px-4 sm:px-6 lg:px-8 pt-8">
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
        />

        <div className="border-t-[3px] border-geotrexx-black pt-3 mb-4 flex flex-wrap items-center gap-2">
          <Link
            href={`/category/${String(article.categoryName || 'ghana').toLowerCase()}`}
            className="bg-[#C8102E] text-white text-[11px] font-mono font-bold uppercase tracking-widest px-2.5 py-1 no-underline"
          >
            {article.categoryName ? String(article.categoryName).toUpperCase() : 'NEWS'}
          </Link>
          {article.subsectionName && (
            <>
              <span className="text-base font-mono text-geotrexx-black">/</span>
              <span className="text-base font-mono font-bold uppercase tracking-widest text-geotrexx-black">
                {String(article.subsectionName).replace(/[-_]+/g, ' ')}
              </span>
            </>
          )}
        </div>

        <h1 className="text-3xl sm:text-4xl md:text-5xl font-black text-geotrexx-black leading-tight tracking-tight mb-5">
          {article.title}
        </h1>

        {cleanSummary && (
          <p className="text-lg md:text-xl text-gray-800 font-serif leading-relaxed mb-6 whitespace-pre-line">
            {cleanSummary}
          </p>
        )}

        <ShareBar
          title={article.title}
          slug={resolvedParams.slug}
          authorName={article.authorName || 'Orpheus Grant-Essilfie'}
          authorSlug={article.authorSlug}
          authorAvatar={authorAvatarUrl}
          publishedAt={formattedDate}
        />

        {mainImageUrl && (
          <div className="my-8 w-full">
            <EditorialArticleImage
              src={mainImageUrl}
              alt={mainImageAlt}
              label={mainImageLabel}
              credit={mainImageCredit}
              eager
            />
          </div>
        )}

        <ArticleAudioPlayer text={audioStoryText} />

        <div className="max-w-none text-geotrexx-black font-serif mt-6">
          {typeof article.body === 'string' ? (
            article.body
              .split(/\n\s*\n/)
              .filter(Boolean)
              .map((para: string, idx: number) => (
                <p
                  key={idx}
                  className="mb-6 text-lg md:text-xl font-serif text-geotrexx-black leading-[1.85] whitespace-pre-line"
                >
                  {para}
                </p>
              ))
          ) : (
            <PortableText value={article.body} components={ptComponents} />
          )}
        </div>

        {/* Author Bio Box */}
        <section
          aria-label="About the Author"
          className="mt-12 pt-6 border-t-[3px] border-geotrexx-black bg-neutral-50 border border-geotrexx-black p-5 sm:p-6"
        >
          <div className="flex flex-col sm:flex-row items-start gap-4">
            {authorAvatarUrl ? (
              <img
                src={authorAvatarUrl}
                alt={authorDisplayName}
                className="w-16 h-16 object-cover border border-geotrexx-black shrink-0"
              />
            ) : (
              <div className="w-16 h-16 bg-geotrexx-black text-white flex items-center justify-center font-mono font-black text-xl border border-geotrexx-black shrink-0">
                {authorDisplayName.charAt(0).toUpperCase()}
              </div>
            )}
            <div className="flex-1">
              <span className="block text-[10px] font-mono font-bold uppercase tracking-widest text-[#C8102E] mb-0.5">
                {authorRoleText}
              </span>
              <Link
                href={`/author/${resolvedAuthorSlug}`}
                className="text-lg font-black text-geotrexx-black hover:text-[#C8102E] no-underline transition-colors"
              >
                {authorDisplayName}
              </Link>
              <p className="mt-2 text-sm font-serif text-gray-700 leading-relaxed">
                {authorBioText}
              </p>
              <Link
                href={`/author/${resolvedAuthorSlug}`}
                className="inline-block mt-3 text-[11px] font-mono font-bold uppercase tracking-wider text-[#C8102E] hover:text-geotrexx-black no-underline"
              >
                More from {authorDisplayName} &rarr;
              </Link>
            </div>
          </div>
        </section>

        
        {/* Bottom Share Bar */}
        <ShareBar
          variant="bottom"
          title={article.title}
          slug={resolvedParams.slug}
        />

        {/* Follow on Google & News Tip Cards */}
        <ArticlePromoCards />

        {/* Comments Section */}
        <ArticleComments slug={resolvedParams.slug} />

        {/* Related Stories */}
        {relatedArticles.length > 0 && (
          <section aria-label="Related Stories" className="mt-14 pt-6 border-t-[4px] border-geotrexx-black">
            <div className="flex items-center justify-between mb-6">
              <h2 className="text-sm md:text-base font-black uppercase tracking-widest text-geotrexx-black">
                Related Stories
              </h2>
              <Link
                href={`/category/${String(article.categoryName || 'ghana').toLowerCase()}`}
                className="text-[11px] font-mono font-bold uppercase tracking-wider text-[#C8102E] hover:text-geotrexx-black no-underline"
              >
                More in {article.categoryName || 'News'} &rarr;
              </Link>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-6">
              {relatedArticles.map((rel: any) => {
                const relImg = rel.mainImage
                  ? urlFor(rel.mainImage).width(640).height(420).fit('crop').auto('format').url()
                  : null;
                const relRawDate = rel.publishedAt || rel.publishDate || rel.date || rel._createdAt;
                const relDate = relRawDate
                  ? new Date(relRawDate).toLocaleDateString('en-GB', {
                      day: 'numeric',
                      month: 'short',
                      year: 'numeric',
                      timeZone: 'Africa/Accra',
                    })
                  : '';
                return (
                  <Link
                    key={rel._id}
                    href={`/news/${rel.slug}`}
                    className="group flex flex-col border-b border-geotrexx-black pb-4 no-underline"
                  >
                    {relImg && (
                      <div className="w-full aspect-[3/2] mb-3 border border-geotrexx-black overflow-hidden bg-gray-50">
                        <img
                          src={relImg}
                          alt={rel.title}
                          loading="lazy"
                          className="w-full h-full object-cover"
                        />
                      </div>
                    )}
                    <span className="text-[10px] font-mono font-bold uppercase tracking-widest text-[#C8102E] mb-1">
                      {String(rel.categoryName || 'NEWS').toUpperCase()}
                    </span>
                    <h3 className="text-base font-bold leading-snug text-geotrexx-black group-hover:text-[#C8102E] transition-colors mb-2">
                      {rel.title}
                    </h3>
                    {relDate && (
                      <span className="mt-auto text-[10px] font-mono text-gray-600">
                        {relDate}
                      </span>
                    )}
                  </Link>
                );
              })}
            </div>
          </section>
        )}
      </article>
    </main>
  );
}