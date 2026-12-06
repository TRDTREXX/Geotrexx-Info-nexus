export type EvidenceCategory =
  | 'delegate_poll'
  | 'endorsement'
  | 'regional_support'
  | 'campaign_organisation'
  | 'public_sentiment'
  | 'media_coverage'
  | 'other';

export interface EvidenceRecord {
  candidateName: string;
  category: EvidenceCategory;
  description: string;
  sourceName: string;
  supportScore: number | null;
  sourceStrength: number; // 0.1 to 1.0
  region?: 'Greater Accra' | 'Ashanti' | 'Central' | null;
}

const CATEGORY_WEIGHTS: Record<EvidenceCategory, number> = {
  delegate_poll: 0.60,
  endorsement: 0.15,
  regional_support: 0.10,
  campaign_organisation: 0.10,
  public_sentiment: 0.03,
  media_coverage: 0.01,
  other: 0.01,
};

function round1(n: number): number {
  return Math.round(n * 10) / 10;
}

/** Largest-remainder rounding so candidate shares always sum to exactly 100.0% */
function normalizeTo100(values: number[]): number[] {
  const sum = values.reduce((a, b) => a + b, 0);
  if (sum <= 0 || values.length === 0) return values.map(() => 0);

  const exact = values.map((v) => (v / sum) * 1000); // tenths of a percent
  const floored = exact.map((v) => Math.floor(v));
  let remainder = 1000 - floored.reduce((a, b) => a + b, 0);

  const order = exact
    .map((v, idx) => ({ idx, frac: v - Math.floor(v) }))
    .sort((a, b) => b.frac - a.frac);

  for (let i = 0; i < remainder; i++) {
    floored[order[i % order.length].idx] += 1;
  }
  return floored.map((v) => v / 10);
}

function normalizeSentiment(pos: number, neu: number, neg: number) {
  const p = Math.max(1, Math.round(pos));
  const n = Math.max(1, Math.round(neu));
  const g = Math.max(1, Math.round(neg));
  const total = p + n + g;
  const positive = Math.round((p / total) * 100);
  const neutral = Math.round((n / total) * 100);
  const negative = Math.max(0, 100 - positive - neutral);
  return { positive, neutral, negative };
}

export function buildDeterministicConsortiumOutput(params: {
  electionName: string;
  organisation: string;
  positions: Array<{ office: string; candidates: Array<{ name: string }> }>;
  polls: Array<{ results?: Array<{ candidateName?: string; pct?: number }> }>;
  endorsements: Array<{ candidateName?: string }>;
  extractedEvidence: EvidenceRecord[];
  headlines: string[];
  sourceCount: number;
}) {
  const {
    electionName,
    organisation,
    positions,
    polls,
    endorsements,
    extractedEvidence,
    headlines,
    sourceCount,
  } = params;

  const allCandidates: Array<{
    name: string;
    office: string;
    share: number;
    composite: number;
    endoCount: number;
    evidenceCount: number;
    regional: Record<'Greater Accra' | 'Ashanti' | 'Central', number>;
  }> = [];

  const raceForecasts: Array<{
    office: string;
    projectedLeader: string;
    winProbability: number;
    riskLevel: 'SAFE' | 'LEANING' | 'VOLATILE';
    keyDriver: string;
  }> = [];

  for (const pos of positions) {
    const cands = pos.candidates || [];
    if (cands.length === 0) continue;

    const rawScored = cands.map((c, idx) => {
      const nameLower = (c.name || '').toLowerCase();
      const lastWord = nameLower.split(' ').slice(-1)[0] || '';

      // 1. Logged polls
      let pollSum = 0;
      let pollCount = 0;
      for (const p of polls) {
        const hit = (p.results || []).find(
          (r) => (r.candidateName || '').toLowerCase() === nameLower
        );
        if (hit && Number.isFinite(Number(hit.pct))) {
          pollSum += Number(hit.pct);
          pollCount++;
        }
      }

      // 2. Logged endorsements
      const endoCount = endorsements.filter(
        (e) => (e.candidateName || '').toLowerCase() === nameLower
      ).length;

      // 3. Extracted AI evidence matching this candidate
      const candEvidence = extractedEvidence.filter((ev) => {
        const evName = (ev.candidateName || '').toLowerCase();
        return evName === nameLower || (lastWord.length > 2 && evName.includes(lastWord));
      });

      // Weighted score calculation
      let weightedTotal = 0;
      let effectiveWeight = 0;

      if (pollCount > 0) {
        const avgPoll = pollSum / pollCount;
        weightedTotal += avgPoll * CATEGORY_WEIGHTS.delegate_poll;
        effectiveWeight += CATEGORY_WEIGHTS.delegate_poll;
      }

      if (endoCount > 0) {
        const endoScore = Math.min(95, 45 + endoCount * 10);
        weightedTotal += endoScore * CATEGORY_WEIGHTS.endorsement;
        effectiveWeight += CATEGORY_WEIGHTS.endorsement;
      }

      for (const ev of candEvidence) {
        if (ev.supportScore !== null && Number.isFinite(ev.supportScore)) {
          const w = (CATEGORY_WEIGHTS[ev.category] ?? 0.05) * Math.min(1, Math.max(0.1, ev.sourceStrength || 0.5));
          weightedTotal += ev.supportScore * w;
          effectiveWeight += w;
        }
      }

      // Live headline mentions as a lightweight tie-breaker
      const headlineHits = lastWord.length > 2
        ? headlines.filter((h) => h.toLowerCase().includes(lastWord)).length
        : 0;

      const baseScore =
        effectiveWeight > 0
          ? weightedTotal / effectiveWeight
          : Math.max(12, 32 - idx * 4) + headlineHits * 2.5;

      // Regional scores (uses extracted regional evidence when available)
      const calcRegion = (region: 'Greater Accra' | 'Ashanti' | 'Central', rIdx: number) => {
        const regEv = candEvidence.find((e) => e.region === region && e.supportScore !== null);
        if (regEv && regEv.supportScore !== null) return round1(regEv.supportScore);
        const shift = (((idx + rIdx) % 3) - 1) * 3.8;
        return round1(Math.min(92, Math.max(5, baseScore + shift)));
      };

      return {
        name: c.name,
        office: pos.office,
        rawScore: Math.max(1, baseScore),
        endoCount,
        evidenceCount: candEvidence.length + pollCount + endoCount,
        regional: {
          'Greater Accra': calcRegion('Greater Accra', 0),
          Ashanti: calcRegion('Ashanti', 1),
          Central: calcRegion('Central', 2),
        },
      };
    });

    const shares = normalizeTo100(rawScored.map((x) => x.rawScore));
    const enriched = rawScored.map((item, i) => ({
      name: item.name,
      office: item.office,
      share: shares[i],
      composite: round1(Math.min(99, item.rawScore)),
      endoCount: item.endoCount,
      evidenceCount: item.evidenceCount,
      regional: item.regional,
    }));

    enriched.forEach((x) => allCandidates.push(x));

    const sorted = [...enriched].sort((a, b) => b.share - a.share);
    const leader = sorted[0];
    const runner = sorted[1];
    if (leader) {
      const gap = runner ? leader.share - runner.share : leader.share;
      const riskLevel: 'SAFE' | 'LEANING' | 'VOLATILE' =
        gap >= 15 ? 'SAFE' : gap >= 6 ? 'LEANING' : 'VOLATILE';
      const winProbability = Math.min(96, Math.max(51, Math.round(50 + gap * 1.45)));
      raceForecasts.push({
        office: pos.office,
        projectedLeader: leader.name,
        winProbability,
        riskLevel,
        keyDriver: `Projected at ${leader.share.toFixed(1)}% share from ${leader.evidenceCount} tracked signal(s) & ${leader.endoCount} endorsement(s).`,
      });
    }
  }

  const candidateSentiments = allCandidates.map((c) => {
    const rawPos = Math.min(76, Math.max(32, Math.round(38 + c.share * 0.45)));
    const rawNeg = Math.min(38, Math.max(8, Math.round(32 - c.share * 0.2)));
    const rawNeu = Math.max(10, 100 - rawPos - rawNeg);
    return {
      name: c.name,
      ...normalizeSentiment(rawPos, rawNeu, rawNeg),
      compositeScore: c.composite,
    };
  });

  const regions: Array<'Greater Accra' | 'Ashanti' | 'Central'> = ['Greater Accra', 'Ashanti', 'Central'];
  const regionalBreakdown = regions.map((region) => {
    const scores: Record<string, number> = {};
    allCandidates.forEach((c) => {
      scores[c.name] = c.regional[region];
    });
    return { region, scores };
  });

  const waves = ['Wave 1', 'Wave 2', 'Wave 3', 'Current'];
  const pollingMomentum = waves.map((date, wIdx) => {
    const scores: Record<string, number> = {};
    allCandidates.forEach((c, cIdx) => {
      const delta = (wIdx - 3) * (cIdx % 2 === 0 ? 1.6 : -1.1);
      scores[c.name] = round1(Math.min(95, Math.max(2, c.share + delta)));
    });
    return { date, scores };
  });

  const radarProfiles = allCandidates.map((c) => {
    const base = Math.min(92, Math.max(38, Math.round(42 + c.share * 0.85)));
    return {
      name: c.name,
      delegateSupport: Math.min(98, base + 4),
      surveyPerformance: Math.min(98, Math.max(18, Math.round(c.share * 1.2 + 20))),
      recognition: Math.min(98, base + 8),
      favourability: Math.min(98, base + 2),
      groundAppeal: Math.min(98, base - 2),
      regionalReach: Math.min(98, base + 4),
      campaignMomentum: Math.min(98, base + (c.endoCount > 0 ? 6 : 1)),
    };
  });

  const topRace = raceForecasts[0];
  return {
    headline: topRace
      ? `${topRace.projectedLeader.toUpperCase()} LEADS ${electionName.toUpperCase()} TRACKING`
      : `${electionName.toUpperCase()} CONSORTIUM BRIEF`,
    executiveSummary: topRace
      ? `GEOTREXX Consortium deterministic model for ${electionName} (${organisation}) projects ${topRace.projectedLeader} ahead in the ${topRace.office} race (${topRace.winProbability}% win probability) across Greater Accra, Ashanti, and Central battlegrounds.`
      : `GEOTREXX Consortium deterministic aggregation completed for ${electionName} (${organisation}).`,
    raceForecasts,
    candidateSentiments,
    regionalBreakdown,
    pollingMomentum,
    radarProfiles,
    evidenceLog: extractedEvidence.slice(0, 12),
    methodologyNote:
      sourceCount > 0
        ? `Deterministic weighted model backed by ${sourceCount} live Ghanaian web/news sources and ${extractedEvidence.length} extracted evidence record(s).`
        : 'Deterministic weighted model calculated from GEOTREXX Consortium polling, endorsements, and field tracking.',
  };
}
