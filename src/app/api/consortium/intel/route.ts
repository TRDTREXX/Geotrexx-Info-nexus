import { NextResponse } from 'next/server';
import { GoogleGenAI } from '@google/genai';

const FALLBACK_MODELS = [
  process.env.GEMINI_MODEL || 'gemini-2.5-flash',
  'gemini-2.5-flash-lite',
  'gemini-2.5-pro',
];

export async function POST(req: Request) {
  try {
    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) {
      return NextResponse.json(
        { error: 'Missing GEMINI_API_KEY in Vercel environment variables.' },
        { status: 500 }
      );
    }

    const body = await req.json();
    const { electionName, organisation, positions, polls, endorsements, sentimentSignals } = body;

    const ai = new GoogleGenAI({ apiKey });

    const prompt = `
You are the GEOTREXX Consortium Chief Electoral Analyst.
NEVER mention AI, Gemini, language models, or automated generation anywhere in your response. Write strictly as the GEOTREXX Consortium Decision Desk.

Analyze this election dataset for "${electionName}" (${organisation}):

POSITIONS & CANDIDATES:
${JSON.stringify(positions, null, 2)}

POLLS:
${JSON.stringify(polls, null, 2)}

ENDORSEMENTS:
${JSON.stringify(endorsements, null, 2)}

FIELD & PUBLIC SIGNALS:
${JSON.stringify(sentimentSignals || [], null, 2)}

Tasks:
1. Aggregate the polls, endorsements, and field signals to produce final race forecasts.
2. For EVERY candidate listed, compute an estimated public sentiment split (positive, neutral, negative summing to 100) and an aggregated compositeScore (0-100) combining all available data sources.

Return a strict JSON object with:
{
  "headline": "Sharp newsroom headline",
  "executiveSummary": "3-sentence analytical brief from GEOTREXX Consortium",
  "raceForecasts": [
    {
      "office": "Position Name",
      "projectedLeader": "Candidate Name",
      "winProbability": 0-100,
      "riskLevel": "SAFE | LEANING | VOLATILE",
      "keyDriver": "One-sentence explanation combining polls, endorsements, and public sentiment"
    }
  ],
  "candidateSentiments": [
    {
      "name": "Exact Candidate Full Name",
      "positive": 55,
      "neutral": 25,
      "negative": 20,
      "compositeScore": 72.5
    }
  ],
  "methodologyNote": "Aggregated from GEOTREXX Consortium polling, endorsements, and field tracking"
}
`;

    let lastError: unknown = null;
    for (const model of [...new Set(FALLBACK_MODELS)]) {
      try {
        const response = await ai.models.generateContent({
          model,
          contents: prompt,
          config: { responseMimeType: 'application/json' },
        });
        const text = response.text || '{}';
        return NextResponse.json(JSON.parse(text));
      } catch (err) {
        lastError = err;
        console.warn(`Model ${model} failed, trying next fallback...`, err);
      }
    }

    throw lastError || new Error('Decision desk engine is temporarily busy. Try again in a moment.');
  } catch (err) {
    console.error('Consortium Intel API error:', err);
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Consortium analysis failed.' },
      { status: 503 }
    );
  }
}
