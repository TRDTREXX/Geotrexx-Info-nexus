export async function GET() {
  const robotsTxt = `User-Agent: *
Allow: /
Disallow: /studio
Disallow: /studio/
Disallow: /consortium
Disallow: /consortium/
Disallow: /api/

Sitemap: https://www.geotrexx.com/sitemap.xml
Sitemap: https://www.geotrexx.com/news-sitemap.xml
`;

  return new Response(robotsTxt, {
    headers: {
      'Content-Type': 'text/plain; charset=utf-8',
    },
  });
}