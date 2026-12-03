import { NextResponse } from 'next/server';

async function fetchImageAsDataUrl(imageUrl: string): Promise<string | null> {
  try {
    const res = await fetch(imageUrl, {
      headers: { 'User-Agent': 'GeotrexxConsortium/1.0 (https://www.geotrexx.com)' },
    });
    if (!res.ok) return null;
    const contentType = res.headers.get('content-type') || 'image/jpeg';
    const buffer = Buffer.from(await res.arrayBuffer());
    return `data:${contentType};base64,${buffer.toString('base64')}`;
  } catch {
    return null;
  }
}

export async function GET(req: Request) {
  const { searchParams } = new URL(req.url);
  const name = (searchParams.get('name') || '').trim();
  if (!name) {
    return NextResponse.json({ error: 'Missing candidate name' }, { status: 400 });
  }

  try {
    // 1. Search Wikipedia for the candidate's page
    const searchUrl = `https://en.wikipedia.org/w/api.php?action=query&list=search&srsearch=${encodeURIComponent(
      name + ' Ghana'
    )}&utf8=&format=json&srlimit=3`;
    const searchRes = await fetch(searchUrl, {
      headers: { 'User-Agent': 'GeotrexxConsortium/1.0 (https://www.geotrexx.com)' },
    });
    const searchJson = await searchRes.json();
    const hits: Array<{ title: string }> = searchJson?.query?.search || [];

    for (const hit of hits) {
      const summaryUrl = `https://en.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(
        hit.title
      )}`;
      const sumRes = await fetch(summaryUrl, {
        headers: { 'User-Agent': 'GeotrexxConsortium/1.0 (https://www.geotrexx.com)' },
      });
      if (!sumRes.ok) continue;
      const sumJson = await sumRes.json();
      const thumb = sumJson?.thumbnail?.source || sumJson?.originalimage?.source;
      if (thumb) {
        const dataUrl = await fetchImageAsDataUrl(thumb);
        if (dataUrl) {
          return NextResponse.json({ dataUrl, source: hit.title });
        }
      }
    }

    return NextResponse.json({ dataUrl: '' });
  } catch (err) {
    console.error('Portrait locator error:', err);
    return NextResponse.json({ dataUrl: '' });
  }
}
