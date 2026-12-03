import { NextResponse } from 'next/server';

const BLOCKED_IMAGE_PATTERNS = ['.svg', 'flag', 'coat_of_arms', 'emblem', 'map', 'logo', 'seal', 'icon'];

function normalizeTokens(text: string): string[] {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .split(/\s+/)
    .filter((t) => t.length >= 2);
}

function titleMatchesCandidate(pageTitle: string, candidateName: string): boolean {
  const titleTokens = normalizeTokens(pageTitle);
  const nameTokens = normalizeTokens(candidateName);
  if (nameTokens.length === 0) return false;

  const matched = nameTokens.filter((t) => titleTokens.includes(t));
  // Require at least 2 matching name parts (or exact match for single-word names)
  if (nameTokens.length === 1) return matched.length === 1;
  return matched.length >= 2;
}

async function fetchImageAsDataUrl(imageUrl: string): Promise<string | null> {
  const lower = imageUrl.toLowerCase();
  if (BLOCKED_IMAGE_PATTERNS.some((p) => lower.includes(p))) return null;

  try {
    const res = await fetch(imageUrl, {
      headers: { 'User-Agent': 'GeotrexxConsortium/1.0 (https://www.geotrexx.com)' },
    });
    if (!res.ok) return null;
    const contentType = res.headers.get('content-type') || 'image/jpeg';
    if (!contentType.startsWith('image/') || contentType.includes('svg')) return null;
    const buffer = Buffer.from(await res.arrayBuffer());
    return `data:${contentType};base64,${buffer.toString('base64')}`;
  } catch {
    return null;
  }
}

export async function GET(req: Request) {
  const { searchParams } = new URL(req.url);
  const name = (searchParams.get('name') || '').trim();
  const org = (searchParams.get('org') || '').trim();

  if (!name) {
    return NextResponse.json({ error: 'Missing candidate name' }, { status: 400 });
  }

  const queries = [
    org ? `"${name}" ${org}` : '',
    org ? `${name} ${org} Ghana` : '',
    `"${name}" Ghana`,
  ].filter(Boolean);

  try {
    for (const q of queries) {
      const searchUrl = `https://en.wikipedia.org/w/api.php?action=query&list=search&srsearch=${encodeURIComponent(
        q
      )}&utf8=&format=json&srlimit=5`;

      const searchRes = await fetch(searchUrl, {
        headers: { 'User-Agent': 'GeotrexxConsortium/1.0 (https://www.geotrexx.com)' },
      });
      if (!searchRes.ok) continue;

      const searchJson = await searchRes.json();
      const hits: Array<{ title: string }> = searchJson?.query?.search || [];

      for (const hit of hits) {
        if (!titleMatchesCandidate(hit.title, name)) continue;

        const summaryUrl = `https://en.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(
          hit.title
        )}`;
        const sumRes = await fetch(summaryUrl, {
          headers: { 'User-Agent': 'GeotrexxConsortium/1.0 (https://www.geotrexx.com)' },
        });
        if (!sumRes.ok) continue;

        const sumJson = await sumRes.json();
        const thumb = sumJson?.thumbnail?.source || sumJson?.originalimage?.source;
        if (!thumb) continue;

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
