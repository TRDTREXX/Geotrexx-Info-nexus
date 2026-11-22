import type { MetadataRoute } from 'next';

export default function robots(): MetadataRoute.Robots {
  return {
    rules: {
      userAgent: '*',
      allow: '/',
      disallow: ['/studio', '/studio/', '/api/'],
    },
    sitemap: 'https://www.geotrexx.com/sitemap.xml',
  };
}