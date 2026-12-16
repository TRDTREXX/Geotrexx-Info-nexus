import type { MetadataRoute } from 'next';

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      {
        userAgent: '*',
        allow: '/',
        disallow: ['/studio/', '/api/'],
      },
      {
        userAgent: 'Googlebot-news',
        allow: '/',
      },
    ],
    sitemap: [
      'https://www.geotrexx.com/sitemap.xml',
      'https://www.geotrexx.com/news-sitemap.xml',
    ],
  };
}
