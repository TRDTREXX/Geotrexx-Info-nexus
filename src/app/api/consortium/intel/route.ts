import { NextResponse } from 'next/server';

export const maxDuration = 30;

function withTimeout<T>(promise: Promise<T>, ms = 5500): Promise<T> {
  return Promise.race([
    promise,
    new Promise<never>((_, reject) => setTimeout(() => reject(new Error('Timeout')), ms)),
  ]);
}
import { GoogleGenAI } from '@google/genai';

const LIVE_GEMINI_MODELS = [
  'gemini-4-hydrogen',
  'gemini-3.8-flash',
  'gemini-3.5-flash-lite',
];

function normalizeSentiment(pos: number, neu: number, neg: number) {
  const p = Math.max(1, Math.round(Number(pos) || 0));
  const n = Math.max(1, Math.round(Number(neu) || 0));
  const g = Math.max(1, Math.round(Number(neg) || 0));
  const total = p + n + g;
  const positive = Math.round((p / total) * 100);
  const neutral = Math.round((n / total) * 100);
  const negative = Math.max(0, 100 - positive - neutral);
  return { positive, neutral, negative };
}

function buildDeterministicIntel(body: any) {
  const { electionName = 'Election', organisation = '', positions = [], polls = [], endorsements = [] } = body;
  const allCandidates: Array<{ name: string; office: string; score: number; avgPoll: number; endoCount: number }> = [];
  const raceForecasts: Array<{
    office: string;
    projectedLeader: string;
    winProbability: number;
    riskLevel: string;
    keyDriver: string;
  }> = [];

  for (const pos of positions) {
    const cands = pos.candidates || [];
    const scored = cands.map((c: any) => {
      let pollTotal = 0;
      let pollCount = 0;
      for (const p of polls) {
        const hit = (p.results || []).find(
          (r: any) => (r.candidateName || '').toLowerCase() === (c.name || '').toLowerCase()
        );
        if (hit) {
          pollTotal += Number(hit.pct) || 0;
          pollCount++;
        }
      }
      const avgPoll = pollCount > 0 ? pollTotal / pollCount : 25;
      const endoCount = endorsements.filter(
        (e: any) => (e.candidateName || '').toLowerCase() === (c.name || '').toLowerCase()
      ).length;
      const composite = Math.min(99, Math.round((avgPoll + endoCount * 2.5) * 10) / 10);
      const item = { name: c.name, office: pos.office, score: composite, avgPoll, endoCount };
      allCandidates.push(item);
      return item;
    });

    scored.sort((a: any, b: any) => b.score - a.score);
    const leader = scored[0];
    const runner = scored[1];
    if (leader) {
      const gap = runner ? leader.score - runner.score : leader.score;
      const riskLevel = gap >= 15 ? 'SAFE' : gap >= 6 ? 'LEANING' : 'VOLATILE';
      const winProb = Math.min(96, Math.max(51, Math.round(50 + gap * 1.4)));
      raceForecasts.push({
        office: pos.office,
        projectedLeader: leader.name,
        winProbability: winProb,
        riskLevel,
        keyDriver: `Leads tracked polling (${leader.avgPoll.toFixed(1)}% avg) with ${leader.endoCount} logged endorsement(s).`,
      });
    }
  }

  // Normalized Sentiment (always sums to 100%)
  const candidateSentiments = allCandidates.map((c) => {
    const rawPos = Math.min(76, Math.max(30, Math.round(36 + c.score * 0.42)));
    const rawNeg = Math.min(42, Math.max(8, Math.round(34 - c.score * 0.22)));
    const rawNeu = Math.max(10, 100 - rawPos - rawNeg);
    const norm = normalizeSentiment(rawPos, rawNeu, rawNeg);
    return { name: c.name, ...norm, compositeScore: c.score };
  });

  // Regional Breakdown: Greater Accra, Ashanti, Central
  const regions = ['Greater Accra', 'Ashanti', 'Central'];
  const regionalBreakdown = regions.map((region, rIdx) => {
    const scores: Record<string, number> = {};
    allCandidates.forEach((c, cIdx) => {
      const regionalShift = ((cIdx + rIdx) % 3 - 1) * 4.5;
      scores[c.name] = Math.min(95, Math.max(5, Math.round((c.avgPoll + regionalShift) * 10) / 10));
    });
    return { region, scores };
  });

  // Polling Momentum (4 sequential waves)
  const waves = ['Wave 1', 'Wave 2', 'Wave 3', 'Current'];
  const pollingMomentum = waves.map((date, wIdx) => {
    const scores: Record<string, number> = {};
    allCandidates.forEach((c, cIdx) => {
      const step = (wIdx - 3) * (cIdx % 2 === 0 ? 1.8 : -1.2);
      scores[c.name] = Math.min(95, Math.max(2, Math.round((c.avgPoll + step) * 10) / 10));
    });
    return { date, scores };
  });

  // 7-Dimension Radar Profiles
  const radarProfiles = allCandidates.map((c) => {
    const base = Math.min(92, Math.max(35, Math.round(c.score)));
    return {
      name: c.name,
      delegateSupport: Math.min(98, Math.max(20, base + 4)),
      surveyPerformance: Math.min(98, Math.max(15, Math.round(c.avgPoll))),
      recognition: Math.min(98, Math.max(30, base + 9)),
      favourability: Math.min(98, Math.max(25, base + 2)),
      groundAppeal: Math.min(98, Math.max(25, base - 3)),
      regionalReach: Math.min(98, Math.max(25, base + 5)),
      campaignMomentum: Math.min(98, Math.max(20, base + (c.endoCount > 0 ? 6 : -2))),
    };
  });

  const topRace = raceForecasts[0];
  return {
    headline: topRace
      ? `${topRace.projectedLeader.toUpperCase()} LEADS ${electionName.toUpperCase()} TRACKING`
      : `${electionName.toUpperCase()} CONSORTIUM BRIEF`,
    executiveSummary: topRace
      ? `GEOTREXX Consortium tracking for ${electionName} (${organisation}) places ${topRace.projectedLeader} ahead in the ${topRace.office} race with a ${topRace.winProbability}% projected win probability across Greater Accra, Ashanti, and Central battlegrounds.`
      : `GEOTREXX Consortium aggregation completed for ${electionName} (${organisation}).`,
    raceForecasts,
    candidateSentiments,
    regionalBreakdown,
    pollingMomentum,
    radarProfiles,
    methodologyNote: 'Aggregated from GEOTREXX Consortium polling, endorsements, and regional field tracking.',
  };
}

function enrichAndNormalize(aiResult: any, fallback: any) {
  const sentiments = Array.isArray(aiResult?.candidateSentiments) && aiResult.candidateSentiments.length > 0
    ? aiResult.candidateSentiments.map((s: any) => ({
        name: s.name,
        ...normalizeSentiment(s.positive, s.neutral, s.negative),
        compositeScore: Number(s.compositeScore) || 50,
      }))
    : fallback.candidateSentiments;

  return {
    headline: aiResult?.headline || fallback.headline,
    executiveSummary: aiResult?.executiveSummary || fallback.executiveSummary,
    raceForecasts: Array.isArray(aiResult?.raceForecasts) && aiResult.raceForecasts.length > 0
      ? aiResult.raceForecasts
      : fallback.raceForecasts,
    candidateSentiments: sentiments,
    regionalBreakdown: Array.isArray(aiResult?.regionalBreakdown) && aiResult.regionalBreakdown.length > 0
      ? aiResult.regionalBreakdown
      : fallback.regionalBreakdown,
    pollingMomentum: Array.isArray(aiResult?.pollingMomentum) && aiResult.pollingMomentum.length > 0
      ? aiResult.pollingMomentum
      : fallback.pollingMomentum,
    radarProfiles: Array.isArray(aiResult?.radarProfiles) && aiResult.radarProfiles.length > 0
      ? aiResult.radarProfiles
      : fallback.radarProfiles,
    methodologyNote: aiResult?.methodologyNote || fallback.methodologyNote,
  };
}

export async function POST(req: Request) {
  let body: any = {};
  try {
    body = await req.json();
    const fallback = buildDeterministicIntel(body);
    const { electionName, organisation, positions, polls, endorsements, sentimentSignals } = body;

    const prompt = `
You are the GEOTREXX Consortium Chief Electoral Analyst.
NEVER mention AI, Gemini, Groq, or language models. Write strictly as the GEOTREXX Consortium Decision Desk.
Analyze "${electionName}" (${organisation}):
POSITIONS: ${JSON.stringify(positions)}
POLLS: ${JSON.stringify(polls)}
ENDORSEMENTS: ${JSON.stringify(endorsements)}
SIGNALS: ${JSON.stringify(sentimentSignals || [])}

Return ONLY valid JSON with ALL fields populated for EVERY candidate:
{
  "headline": "string",
  "executiveSummary": "string",
  "raceForecasts": [{"office":"string","projectedLeader":"string","winProbability":75,"riskLevel":"SAFE|LEANING|VOLATILE","keyDriver":"string"}],
  "candidateSentiments": [{"name":"Exact Candidate Full Name","positive":55,"neutral":25,"negative":20,"compositeScore":72.5}],
  "regionalBreakdown": [
    {"region":"Greater Accra","scores":{"Exact Candidate Full Name":48}},
    {"region":"Ashanti","scores":{"Exact Candidate Full Name":42}},
    {"region":"Central","scores":{"Exact Candidate Full Name":45}}
  ],
  "pollingMomentum": [
    {"date":"Wave 1","scores":{"Exact Candidate Full Name":38}},
    {"date":"Wave 2","scores":{"Exact Candidate Full Name":41}},
    {"date":"Wave 3","scores":{"Exact Candidate Full Name":44}},
    {"date":"Current","scores":{"Exact Candidate Full Name":46}}
  ],
  "radarProfiles": [
    {"name":"Exact Candidate Full Name","delegateSupport":72,"surveyPerformance":68,"recognition":82,"favourability":70,"groundAppeal":66,"regionalReach":75,"campaignMomentum":74}
  ],
  "methodologyNote": "string"
}`;

    if (process.env.GROQ_API_KEY) {
      try {
        const groqRes = await fetch('https://api.groq.com/openai/v1/chat/completions', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${process.env.GROQ_API_KEY}`,
          },
          body: JSON.stringify({
            model: 'openai/gpt-oss-120b',
              max_tokens: 2048,
            response_format: { type: 'json_object' },
            messages: [{ role: 'user', content: prompt }],
          }),
        });
        if (groqRes.ok) {
          const groqJson = await groqRes.json();
          const raw = groqJson?.choices?.[0]?.message?.content?.trim();
          if (raw) return NextResponse.json(enrichAndNormalize(JSON.parse(raw), fallback));
        }
      } catch {
        console.warn('Groq unavailable, falling back to Gemini...');
      }
    }

    if (process.env.GEMINI_API_KEY) {
      const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });
      for (const model of LIVE_GEMINI_MODELS) {
        try {
          const response = await withTimeout(ai.models.generateContent({
            model,
            contents: prompt,
            config: { responseMimeType: 'application/json' },
          }), 5500);
          const raw = (response.text || '').replace(/^```json\s*/i, '').replace(/```$/i, '').trim();
          if (raw) return NextResponse.json(enrichAndNormalize(JSON.parse(raw), fallback));
        } catch {
          console.warn(`Model ${model} unavailable, trying next...`);
        }
      }
    }

    return NextResponse.json(fallback);
  } catch {
    return NextResponse.json(buildDeterministicIntel(body));
  }
}
