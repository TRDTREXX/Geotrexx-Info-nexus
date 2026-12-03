import { NextResponse } from 'next/server';
import { GoogleGenAI } from '@google/genai';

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
    const model = process.env.GEMINI_MODEL || 'gemini-3.8-flash';

    const prompt = `
You are the GEOTREXX Consortium Chief Electoral Analyst.
Analyze this live election dataset for "${electionName}" (${organisation}).

POSITIONS & CANDIDATES:
${JSON.stringify(positions, null, 2)}

POLLS:
${JSON.stringify(polls, null, 2)}

ENDORSEMENTS:
${JSON.stringify(endorsements, null, 2)}

SENTIMENT & WEB TRAFFIC SIGNALS:
${JSON.stringify(sentimentSignals || [], null, 2)}

Return a strict JSON object with:
{
  "headline": "Sharp newsroom headline",
  "executiveSummary": "3-sentence analytical brief",
  "raceForecasts": [
    {
      "office": "Position Name",
      "projectedLeader": "Candidate Name",
      "winProbability": 0-100,
      "riskLevel": "SAFE | LEANING | VOLATILE",
      "keyDriver": "One-sentence explanation combining polls, endorsements, and sentiment"
    }
  ],
  "methodologyNote": "Short technical note"
}
`;

    const response = await ai.models.generateContent({
      model,
      contents: prompt,
      config: { responseMimeType: 'application/json' },
    });

    const text = response.text || '{}';
    return NextResponse.json(JSON.parse(text));
  } catch (err) {
    console.error('Consortium Intel API error:', err);
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Intelligence generation failed.' },
      { status: 500 }
    );
  }
}
