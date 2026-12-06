import { NextResponse } from 'next/server';
import {
  buildDeterministicConsortiumOutput,
  type EvidenceRecord,
} from '@/lib/consortium/evidenceEngine';

export const maxDuration = 30;

function withTimeout<T>(promise: Promise<T>, ms = 3500): Promise<T> {
  return Promise.race([
    promise,
    new Promise<never>((_, reject) => setTimeout(() => reject(new Error('Timeout')), ms)),
  ]);
}

async function fetchTavilyLiveWeb(query: string): Promise<{ snippets: string[]; count: number }> {
  const apiKey = process.env.TAVILY_API_KEY;
  if (!apiKey) return { snippets: [], count: 0 };
  try {
    const res = await withTimeout(
      fetch('https://api.tavily.com/search', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${apiKey}` },
        body: JSON.stringify({
          query: `${query} Ghana election poll survey results`,
          topic: 'news',
          search_depth: 'basic',
          max_results: 5,
        }),
      }),
      2500
    );
    if (!res.ok) return { snippets: [], count: 0 };
    const json = await res.json();
    const results = Array.isArray(json?.results) ? json.results : [];
    return {
      snippets: results.map((r: any) => `[${r.title || 'Web'}]: ${String(r.content || '').slice(0, 280)}`),
      count: results.length,
    };
  } catch {
    return { snippets: [], count: 0 };
  }
}

async function fetchLiveGhanaNews(query: string): Promise<string[]> {
  try {
    const url = `https://news.google.com/rss/search?q=${encodeURIComponent(
      query + ' Ghana'
    )}&hl=en-GH&gl=GH&ceid=GH:en`;
    const res = await withTimeout(fetch(url, { next: { revalidate: 300 } }), 2000);
    if (!res.ok) return [];
    const xml = await res.text();
    const matches = Array.from(xml.matchAll(/<title><!\[CDATA\[(.*?)\]\]><\/title>|<title>(.*?)<\/title>/g));
    return matches
      .map((m) => (m[1] || m[2] || '').trim())
      .filter((t) => t && !t.toLowerCase().includes('google news'))
      .slice(0, 8);
  } catch {
    return [];
  }
}

function parseEvidenceArray(text: string): EvidenceRecord[] {
  try {
    const cleaned = text.replace(/^```json\s*/i, '').replace(/```$/i, '').trim();
    const start = cleaned.indexOf('{');
    const end = cleaned.lastIndexOf('}');
    if (start === -1 || end === -1) return [];
    const parsed = JSON.parse(cleaned.slice(start, end + 1));
    return Array.isArray(parsed?.facts) ? parsed.facts : [];
  } catch {
    return [];
  }
}

async function extractEvidenceFromLiveSources(
  electionName: string,
  candidateNames: string[],
  snippets: string[],
  headlines: string[]
): Promise<EvidenceRecord[]> {
  if (snippets.length === 0 && headlines.length === 0) return [];

  const prompt = `You are GEOTREXX's political research evidence extractor.
Use ONLY the supplied headlines and articles. Do NOT invent polls or scores.
Election: ${electionName}
Candidates: ${JSON.stringify(candidateNames)}
Articles: ${JSON.stringify(snippets)}
Headlines: ${JSON.stringify(headlines)}

Return ONLY valid JSON:
{
  "facts": [
    {
      "candidateName": "Exact candidate name from list",
      "category": "delegate_poll | endorsement | regional_support | campaign_organisation | public_sentiment | media_coverage | other",
      "description": "Short factual finding",
      "sourceName": "Source title",
      "supportScore": null,
      "sourceStrength": 0.6,
      "region": null
    }
  ]
}
Only set supportScore (0-100) if the text explicitly states a numeric poll percentage or support score; otherwise null. Region must be "Greater Accra", "Ashanti", "Central", or null.`;

  // Provider 1: Gemini 3.5 Flash-Lite (Fastest free-tier extraction model)
  if (process.env.GEMINI_API_KEY) {
    try {
      const model = process.env.GEMINI_MODEL || 'gemini-3.5-flash-lite';
      const res = await withTimeout(
        fetch(
          `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${process.env.GEMINI_API_KEY}`,
          {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              contents: [{ parts: [{ text: prompt }] }],
              generationConfig: { responseMimeType: 'application/json' },
            }),
          }
        ),
        3500
      );
      if (res.ok) {
        const json = await res.json();
        const text = json?.candidates?.[0]?.content?.parts?.[0]?.text || '';
        const facts = parseEvidenceArray(text);
        if (facts.length > 0) return facts;
      }
    } catch {
      console.warn('Gemini extraction skipped.');
    }
  }

  // Provider 2: Groq fallback
  if (process.env.GROQ_API_KEY) {
    try {
      const res = await withTimeout(
        fetch('https://api.groq.com/openai/v1/chat/completions', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${process.env.GROQ_API_KEY}`,
          },
          body: JSON.stringify({
            model: 'openai/gpt-oss-120b',
            max_tokens: 1024,
            response_format: { type: 'json_object' },
            messages: [{ role: 'user', content: prompt }],
          }),
        }),
        3500
      );
      if (res.ok) {
        const json = await res.json();
        return parseEvidenceArray(json?.choices?.[0]?.message?.content || '');
      }
    } catch {
      console.warn('Groq extraction skipped.');
    }
  }

  return [];
}

export async function POST(req: Request) {
  let body: any = {};
  try {
    body = await req.json();
    const {
      electionName = 'Election',
      organisation = '',
      positions = [],
      polls = [],
      endorsements = [],
    } = body;

    const searchQuery = `${electionName} ${organisation}`.trim();
    const [tavily, headlines] = await Promise.all([
      fetchTavilyLiveWeb(searchQuery),
      fetchLiveGhanaNews(searchQuery),
    ]);

    const candidateNames = positions.flatMap((p: any) =>
      (p.candidates || []).map((c: any) => String(c.name || '')).filter(Boolean)
    );

    const extractedEvidence = await extractEvidenceFromLiveSources(
      electionName,
      candidateNames,
      tavily.snippets,
      headlines
    );

    const result = buildDeterministicConsortiumOutput({
      electionName,
      organisation,
      positions,
      polls,
      endorsements,
      extractedEvidence,
      headlines,
      sourceCount: tavily.count + headlines.length,
    });

    return NextResponse.json(result);
  } catch {
    return NextResponse.json(
      buildDeterministicConsortiumOutput({
        electionName: body?.electionName || 'Election',
        organisation: body?.organisation || '',
        positions: body?.positions || [],
        polls: body?.polls || [],
        endorsements: body?.endorsements || [],
        extractedEvidence: [],
        headlines: [],
        sourceCount: 0,
      })
    );
  }
}
