import Link from 'next/link';
import Image from 'next/image';

interface ArticleHeroProps {
  article: {
    _id?: string;
    title: string;
    slug: { current: string } | string;
    excerpt?: string;
    publishedAt?: string;
    mainImage?: {
      asset?: { url?: string };
      url?: string;
      alt?: string;
    } | string;
    category?: {
      title?: string;
      slug?: { current: string } | string;
    } | string;
    author?: {
      name?: string;
      slug?: { current: string } | string;
    } | string;
  };
}

export default function ArticleHero({ article }: ArticleHeroProps) {
  if (!article) return null;

  const formattedDate = article.publishedAt
    ? new Date(article.publishedAt).toLocaleDateString('en-GB', {
        day: 'numeric',
        month: 'long',
        year: 'numeric',
      })
    : '';

  const slugStr =
    typeof article.slug === 'string' ? article.slug : article.slug?.current || '';

  const imageUrl =
    typeof article.mainImage === 'string'
      ? article.mainImage
      : article.mainImage?.asset?.url || article.mainImage?.url || '';

  const imageAlt =
    typeof article.mainImage === 'object' && article.mainImage?.alt
      ? article.mainImage.alt
      : article.title;

  const categoryTitle =
    typeof article.category === 'string'
      ? article.category
      : article.category?.title || 'News';

  const authorName =
    typeof article.author === 'string'
      ? article.author
      : article.author?.name || 'GEOTREXX Desk';

  return (
    <article className="border-b-4 border-geotrexx-black pb-8 mb-10">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
        {imageUrl && (
          <div className="lg:col-span-7 relative aspect-video w-full overflow-hidden border-2 border-geotrexx-black bg-gray-100">
            <Link href={`/article/${slugStr}`} className="block w-full h-full">
              <Image
                src={imageUrl}
                alt={imageAlt}
                fill
                priority
                unoptimized
                className="object-cover hover:scale-105 transition-transform duration-300"
              />
            </Link>
          </div>
        )}

        <div className={imageUrl ? 'lg:col-span-5 space-y-4' : 'lg:col-span-12 space-y-4'}>
          <span className="inline-block bg-geotrexx-crimson text-white text-[10px] font-mono font-bold uppercase tracking-widest px-2.5 py-1">
            {categoryTitle}
          </span>

          <h1 className="text-2xl md:text-4xl font-black uppercase tracking-tight leading-tight font-sans">
            <Link
              href={`/article/${slugStr}`}
              className="text-geotrexx-black hover:text-geotrexx-crimson no-underline transition-colors"
            >
              {article.title}
            </Link>
          </h1>

          {article.excerpt && (
            <p className="font-serif text-gray-700 text-base leading-relaxed">
              {article.excerpt}
            </p>
          )}

          <div className="flex items-center gap-3 text-[11px] font-mono uppercase text-gray-500 pt-2 border-t border-gray-200">
            <span className="font-bold text-geotrexx-black">By {authorName}</span>
            {formattedDate && (
              <>
                <span>•</span>
                <time dateTime={article.publishedAt}>{formattedDate}</time>
              </>
            )}
          </div>
        </div>
      </div>
    </article>
  );
}