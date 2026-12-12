import { NextRequest, NextResponse } from 'next/server';
import { client } from '@/sanity/lib/client';

const SUGGESTIONS_QUERY = `*[_type in ["article", "post"] && defined(slug.current) && !(_id in path("drafts.**")) && (title match $pattern || summary match $pattern || category->title match $pattern)] | order(coalesce(publishedAt, publishDate, date, _createdAt) desc) [0...6] {
  _id,
  title,
  "slug": slug.current,
  "category": coalesce(category->title, category, section, "News")
}`;

export async function GET(req: NextRequest) {
  const q = (req.nextUrl.searchParams.get('q') || '').trim();
  if (q.length < 2) {
    return NextResponse.json({ suggestions: [] });
  }

  try {
    const suggestions = await client.fetch(
      SUGGESTIONS_QUERY,
      { pattern: `*${q}*` },
      { next: { revalidate: 30 } }
    );
    return NextResponse.json({ suggestions: suggestions || [] });
  } catch (err) {
    console.error('Search suggestions error:', err);
    return NextResponse.json({ suggestions: [] }, { status: 200 });
  }
}
