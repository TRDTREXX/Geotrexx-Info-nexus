import { NextResponse } from 'next/server';
import { client } from '../../sanity/lib/client';

export const dynamic = 'force-dynamic';

const SITE_URL = 'https://www.geotrexx.com';
const PUBLICATION_NAME = 'GEOTREXX';
const FORTY_EIGHT_HOURS_MS = 48 * 60 * 60 * 1000;

const recentArticlesQuery = `*[_type in ["article", "post"] && defined(slug.current) && !(_id in path("drafts.**"))] | order(coalesce(publishedAt, publishDate, date, _createdAt) desc) [0...100] {
  title,
  "slug": slug.current,
  publishedAt,
  publishDate,
  date,
  _createdAt
}`;

function escapeXml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

export async function GET() {
  try {
    const articles = await client.fetch(recentArticlesQuery, {}, { cache: 'no-store' });
    const now = Date.now();

    const freshArticles = (Array.isArray(articles) ? articles : [])
      .map((item: any) => {
        const rawDate = item.publishedAt || item.publishDate || item.date || item._createdAt;
        const parsed = rawDate ? new Date(rawDate) : null;
        const timestamp = parsed && !Number.isNaN(parsed.getTime()) ? parsed.getTime() : 0;
        return {
          title: String(item.title || '').trim(),
          slug: String(item.slug || '').trim(),
          timestamp,
          isoDate: timestamp ? new Date(timestamp).toISOString() : '',
        };
      })
      .filter(
        (item) =>
          item.title &&
          item.slug &&
          item.timestamp > 0 &&
          now - item.timestamp <= FORTY_EIGHT_HOURS_MS &&
          item.timestamp <= now + 5 * 60 * 1000
      )
      .slice(0, 1000);

    const urlEntries = freshArticles
      .map(
        (article) =>
          '  <url>\n' +
          '    <loc>' + escapeXml(SITE_URL + '/news/' + article.slug) + '</loc>\n' +
          '    <news:news>\n' +
          '      <news:publication>\n' +
          '        <news:name>' + escapeXml(PUBLICATION_NAME) + '</news:name>\n' +
          '        <news:language>en</news:language>\n' +
          '      </news:publication>\n' +
          '      <news:publication_date>' + escapeXml(article.isoDate) + '</news:publication_date>\n' +
          '      <news:title>' + escapeXml(article.title) + '</news:title>\n' +
          '    </news:news>\n' +
          '  </url>'
      )
      .join('\n');

    const xml =
      '<?xml version="1.0" encoding="UTF-8"?>\n' +
      '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"\n' +
      '        xmlns:news="http://www.google.com/schemas/sitemap-news/0.9">\n' +
      (urlEntries ? urlEntries + '\n' : '') +
      '</urlset>';

    return new NextResponse(xml, {
      status: 200,
      headers: {
        'Content-Type': 'application/xml; charset=utf-8',
        'Cache-Control': 'public, s-maxage=300, stale-while-revalidate=600',
      },
    });
  } catch (err) {
    console.error('News sitemap error:', err);
    const emptyXml =
      '<?xml version="1.0" encoding="UTF-8"?>\n' +
      '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"\n' +
      '        xmlns:news="http://www.google.com/schemas/sitemap-news/0.9">\n' +
      '</urlset>';
    return new NextResponse(emptyXml, {
      status: 200,
      headers: { 'Content-Type': 'application/xml; charset=utf-8' },
    });
  }
}
