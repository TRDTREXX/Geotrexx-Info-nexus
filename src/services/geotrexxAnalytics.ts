import {
  CandidateProfileRecord,
  ElectionRecord,
  EndorsementRecord,
  FieldReportRecord,
  IndexWeights,
  PollRecord,
} from '../types/consortium';

export interface IndexDimensionBreakdown {
  key: keyof IndexWeights;
  label: string;
  configuredWeight: number;
  effectiveWeight: number;
  rawScore: number | null; // null = missing data (NEVER silently treated as 0)
  sourceDetail: string;
}

export interface CandidateIndexResult {
  candidate: CandidateProfileRecord;
  indexScore: number | null; // null when insufficient data
  dataCompletenessPct: number;
  confidenceTier: 'HIGH' | 'MODERATE' | 'LOW' | 'INSUFFICIENT';
  dimensions: IndexDimensionBreakdown[];
  verifiedPollAvg: number | null;
  verifiedGroundAvg: number | null;
  verifiedDelegateAvg: number | null;
  regionsCovered: number;
  confirmedEndorsements: number;
  reportedEndorsements: number;
}

export interface ForecastScenarioCandidate {
  candidateId: string;
  fullName: string;
  baselineSharePct: number;
  projectedSharePct: number;
  lowerBoundPct: number;
  upperBoundPct: number;
  officialResultPct: number | null;
  varianceFromOfficial: number | null;
}

export interface PositionForecastResult {
  sufficient: boolean;
  reasonIfInsufficient: string;
  modelName: string;
  dataCutoff: string;
  verifiedPollCount: number;
  verifiedFieldCount: number;
  totalRespondents: number;
  uncertaintyMarginPct: number;
  undecidedPoolPct: number;
  candidates: ForecastScenarioCandidate[];
}

export interface RegionalAppealRow {
  region: string;
  respondentTotal: number;
  reportCount: number;
  scoresByCandidate: Record<string, number>;
}

/**
 * Computes the proprietary GEOTREXX IndexTM for each candidate in a set.
 * Enforces Section 9 Research Integrity:
 * - Missing dimensions remain `null` and are NEVER silently treated as 0.
 * - Available dimensions are transparently re-normalized over active weight sum.
 * - Reports data completeness % and confidence band.
 */
export function computeGeotrexxIndex(
  election: ElectionRecord,
  candidates: CandidateProfileRecord[],
  polls: PollRecord[],
  fieldReports: FieldReportRecord[],
  endorsements: EndorsementRecord[],
  overrideWeights?: IndexWeights
): CandidateIndexResult[] {
  const weights = overrideWeights || election.indexWeights;
  const verifiedPolls = polls.filter((p) => p.verified);
  const verifiedField = fieldReports.filter((f) => f.verificationStatus === 'verified');

  const allRegions = new Set(verifiedField.map((f) => f.region.trim().toLowerCase()).filter(Boolean));
  const totalObservedRegions = Math.max(allRegions.size, 1);

  return candidates.map((cand) => {
    // 1. Verified poll average for this candidate
    const candPollScores: number[] = [];
    verifiedPolls.forEach((poll) => {
      const match = poll.results.find((r) => r.candidateId === cand.id);
      if (match && Number.isFinite(match.pct)) {
        candPollScores.push(match.pct);
      }
    });
    const verifiedPollAvg =
      candPollScores.length > 0
        ? candPollScores.reduce((a, b) => a + b, 0) / candPollScores.length
        : null;

    // 2. Verified field reports for this candidate
    const candField = verifiedField.filter((f) => f.candidateId === cand.id);
    const verifiedGroundAvg =
      candField.length > 0
        ? candField.reduce((a, b) => a + b.groundAppealScore, 0) / candField.length
        : null;

    const delegateEntries = candField.filter((f) => f.delegateAlignmentPct >= 0);
    const verifiedDelegateAvg =
      delegateEntries.length > 0
        ? delegateEntries.reduce((a, b) => a + b.delegateAlignmentPct, 0) / delegateEntries.length
        : null;

    const candRegions = new Set(candField.map((f) => f.region.trim().toLowerCase()).filter(Boolean));
    const regionalReachScore =
      verifiedField.length > 0 ? Math.min(100, (candRegions.size / totalObservedRegions) * 100) : null;

    // 3. Endorsements breakdown (tracked transparently, NOT given arbitrary voting power)
    const candEndorsements = endorsements.filter((e) => e.candidateId === cand.id);
    const confirmedEndorsements = candEndorsements.filter((e) => e.status === 'confirmed').length;
    const reportedEndorsements = candEndorsements.filter((e) => e.status === 'reported').length;

    const rawDimensions: Array<{
      key: keyof IndexWeights;
      label: string;
      score: number | null;
      detail: string;
    }> = [
      {
        key: 'delegateSupport',
        label: 'Verified Delegate Alignment',
        score: verifiedDelegateAvg,
        detail:
          delegateEntries.length > 0
            ? `${delegateEntries.length} verified field delegate record(s)`
            : 'No verified delegate records',
      },
      {
        key: 'surveyPerformance',
        label: 'Verified Poll / Survey Share',
        score: verifiedPollAvg,
        detail:
          candPollScores.length > 0
            ? `Avg across ${candPollScores.length} verified poll(s)`
            : 'No verified poll records',
      },
      {
        key: 'recognition',
        label: 'Candidate Recognition',
        score: cand.recognitionScore >= 0 ? cand.recognitionScore : null,
        detail: cand.recognitionScore >= 0 ? 'Recorded research indicator' : 'Unmeasured',
      },
      {
        key: 'favourability',
        label: 'Candidate Favourability',
        score: cand.favourabilityScore >= 0 ? cand.favourabilityScore : null,
        detail: cand.favourabilityScore >= 0 ? 'Recorded research indicator' : 'Unmeasured',
      },
      {
        key: 'groundAppeal',
        label: 'Ground-Level Appeal',
        score: verifiedGroundAvg,
        detail:
          candField.length > 0
            ? `${candField.length} verified enumerator report(s)`
            : 'No verified field reports',
      },
      {
        key: 'regionalReach',
        label: 'Regional / Branch Reach',
        score: regionalReachScore,
        detail:
          candRegions.size > 0
            ? `${candRegions.size} of ${totalObservedRegions} tracked region(s)`
            : 'No regional field coverage',
      },
      {
        key: 'campaignMomentum',
        label: 'Campaign Momentum',
        score: cand.campaignMomentum >= 0 ? cand.campaignMomentum : null,
        detail: cand.campaignMomentum >= 0 ? 'Recorded research indicator' : 'Unmeasured',
      },
    ];

    const totalConfiguredWeight = rawDimensions.reduce(
      (sum, d) => sum + Math.max(0, weights[d.key] || 0),
      0
    );

    const activeWeightSum = rawDimensions.reduce(
      (sum, d) => (d.score !== null ? sum + Math.max(0, weights[d.key] || 0) : sum),
      0
    );

    const dataCompletenessPct =
      totalConfiguredWeight > 0 ? Math.round((activeWeightSum / totalConfiguredWeight) * 100) : 0;

    const dimensions: IndexDimensionBreakdown[] = rawDimensions.map((d) => {
      const configuredWeight = Math.max(0, weights[d.key] || 0);
      const effectiveWeight =
        d.score !== null && activeWeightSum > 0
          ? Math.round((configuredWeight / activeWeightSum) * 1000) / 10
          : 0;
      return {
        key: d.key,
        label: d.label,
        configuredWeight,
        effectiveWeight,
        rawScore: d.score !== null ? Math.round(d.score * 10) / 10 : null,
        sourceDetail: d.detail,
      };
    });

    let indexScore: number | null = null;
    if (activeWeightSum > 0 && dataCompletenessPct >= 25) {
      const weightedSum = dimensions.reduce(
        (sum, d) =>
          d.rawScore !== null && d.effectiveWeight > 0
            ? sum + d.rawScore * (d.effectiveWeight / 100)
            : sum,
        0
      );
      indexScore = Math.round(weightedSum * 10) / 10;
    }

    let confidenceTier: 'HIGH' | 'MODERATE' | 'LOW' | 'INSUFFICIENT' = 'INSUFFICIENT';
    if (dataCompletenessPct >= 75) confidenceTier = 'HIGH';
    else if (dataCompletenessPct >= 50) confidenceTier = 'MODERATE';
    else if (dataCompletenessPct >= 25) confidenceTier = 'LOW';

    return {
      candidate: cand,
      indexScore,
      dataCompletenessPct,
      confidenceTier,
      dimensions,
      verifiedPollAvg: verifiedPollAvg !== null ? Math.round(verifiedPollAvg * 10) / 10 : null,
      verifiedGroundAvg: verifiedGroundAvg !== null ? Math.round(verifiedGroundAvg * 10) / 10 : null,
      verifiedDelegateAvg:
        verifiedDelegateAvg !== null ? Math.round(verifiedDelegateAvg * 10) / 10 : null,
      regionsCovered: candRegions.size,
      confirmedEndorsements,
      reportedEndorsements,
    };
  });
}

/**
 * Generates a transparent, sufficiency-gated projection for a single contested position.
 * Section 10 & 18: Refuses to manufacture forecasts when evidence is insufficient.
 */
export function computePositionForecast(
  positionCandidates: CandidateProfileRecord[],
  positionPolls: PollRecord[],
  positionFieldReports: FieldReportRecord[],
  undecidedAllocationMode: 'proportional' | 'challenger_heavy' | 'leader_heavy' = 'proportional',
  turnoutShiftPct = 0
): PositionForecastResult {
  const verifiedPolls = positionPolls.filter((p) => p.verified && p.results.length > 0);
  const verifiedField = positionFieldReports.filter((f) => f.verificationStatus === 'verified');
  const totalPollRespondents = verifiedPolls.reduce((sum, p) => sum + p.sampleSize, 0);
  const totalFieldRespondents = verifiedField.reduce((sum, f) => sum + f.respondentCount, 0);
  const totalRespondents = totalPollRespondents + totalFieldRespondents;

  if (positionCandidates.length < 2) {
    return {
      sufficient: false,
      reasonIfInsufficient:
        'At least 2 registered candidates for this position are required before generating a competitive forecast.',
      modelName: 'GEOTREXX Weighted Evidence Projection Model',
      dataCutoff: new Date().toISOString().slice(0, 10),
      verifiedPollCount: verifiedPolls.length,
      verifiedFieldCount: verifiedField.length,
      totalRespondents,
      uncertaintyMarginPct: 0,
      undecidedPoolPct: 0,
      candidates: [],
    };
  }

  if (verifiedPolls.length === 0 && verifiedField.length < 2) {
    return {
      sufficient: false,
      reasonIfInsufficient:
        'Insufficient verified evidence. Add and verify at least 1 structured poll or 2 ground-level enumerator reports for this position to unlock projections.',
      modelName: 'GEOTREXX Weighted Evidence Projection Model',
      dataCutoff: new Date().toISOString().slice(0, 10),
      verifiedPollCount: verifiedPolls.length,
      verifiedFieldCount: verifiedField.length,
      totalRespondents,
      uncertaintyMarginPct: 0,
      undecidedPoolPct: 0,
      candidates: [],
    };
  }

  // Compute baseline share per candidate from verified polls (70% weight if both exist) + verified field delegate/ground scores (30%)
  const rawBaselines = positionCandidates.map((cand) => {
    const pollMatches = verifiedPolls
      .map((p) => p.results.find((r) => r.candidateId === cand.id)?.pct)
      .filter((v): v is number => typeof v === 'number');
    const pollAvg =
      pollMatches.length > 0
        ? pollMatches.reduce((a, b) => a + b, 0) / pollMatches.length
        : null;

    const fieldMatches = verifiedField.filter((f) => f.candidateId === cand.id);
    const fieldAvg =
      fieldMatches.length > 0
        ? fieldMatches.reduce(
            (a, f) => a + (f.delegateAlignmentPct >= 0 ? f.delegateAlignmentPct : f.groundAppealScore),
            0
          ) / fieldMatches.length
        : null;

    let score = 0;
    if (pollAvg !== null && fieldAvg !== null) {
      score = pollAvg * 0.7 + fieldAvg * 0.3;
    } else if (pollAvg !== null) {
      score = pollAvg;
    } else if (fieldAvg !== null) {
      score = fieldAvg;
    }

    return { cand, score };
  });

  const sumScores = rawBaselines.reduce((a, b) => a + b.score, 0);
  if (sumScores <= 0) {
    return {
      sufficient: false,
      reasonIfInsufficient:
        'Verified records exist, but no candidate-level preference shares were recorded for these candidates yet.',
      modelName: 'GEOTREXX Weighted Evidence Projection Model',
      dataCutoff: new Date().toISOString().slice(0, 10),
      verifiedPollCount: verifiedPolls.length,
      verifiedFieldCount: verifiedField.length,
      totalRespondents,
      uncertaintyMarginPct: 0,
      undecidedPoolPct: 0,
      candidates: [],
    };
  }

  const avgUndecided =
    verifiedPolls.length > 0
      ? verifiedPolls.reduce((sum, p) => sum + p.undecidedPct, 0) / verifiedPolls.length
      : Math.max(0, 100 - Math.min(100, sumScores));

  const decidedPool = Math.max(10, 100 - avgUndecided);
  const normalizedBaselines = rawBaselines.map((b) => ({
    cand: b.cand,
    baselinePct: (b.score / sumScores) * decidedPool,
  }));

  const sortedByLead = [...normalizedBaselines].sort((a, b) => b.baselinePct - a.baselinePct);
  const leaderId = sortedByLead[0]?.cand.id;

  // Allocate undecided voters according to selected scenario + minor turnout sensitivity
  const projectedRaw = normalizedBaselines.map((item) => {
    let undecidedShare = 0;
    if (undecidedAllocationMode === 'proportional') {
      undecidedShare = (item.baselinePct / decidedPool) * avgUndecided;
    } else if (undecidedAllocationMode === 'leader_heavy') {
      undecidedShare =
        item.cand.id === leaderId
          ? avgUndecided * 0.65
          : (avgUndecided * 0.35) / Math.max(1, normalizedBaselines.length - 1);
    } else {
      undecidedShare =
        item.cand.id === leaderId
          ? avgUndecided * 0.25
          : (avgUndecided * 0.75) / Math.max(1, normalizedBaselines.length - 1);
    }

    // Apply modest turnout shift (+turnout helps front-runner slightly, -turnout tightens field)
    const turnoutAdj =
      item.cand.id === leaderId
        ? turnoutShiftPct * 0.2
        : (-turnoutShiftPct * 0.2) / Math.max(1, normalizedBaselines.length - 1);

    const projected = Math.max(0, item.baselinePct + undecidedShare + turnoutAdj);
    return { ...item, projected };
  });

  const projectedTotal = projectedRaw.reduce((sum, x) => sum + x.projected, 0) || 100;

  // Calculate conservative uncertainty band based on probability polls or sample size
  const probPollsWithMoe = verifiedPolls.filter((p) => p.isProbabilitySample && p.marginOfError > 0);
  const uncertaintyMarginPct =
    probPollsWithMoe.length > 0
      ? Math.round(
          (probPollsWithMoe.reduce((s, p) => s + p.marginOfError, 0) / probPollsWithMoe.length) * 10
        ) / 10
      : totalRespondents >= 1000
        ? 3.5
        : totalRespondents >= 300
          ? 5.5
          : 7.5;

  const candidates: ForecastScenarioCandidate[] = projectedRaw
    .map((item) => {
      const projectedSharePct = Math.round(((item.projected / projectedTotal) * 100) * 10) / 10;
      const baselineSharePct = Math.round(item.baselinePct * 10) / 10;
      const official = item.cand.officialResultPct >= 0 ? item.cand.officialResultPct : null;
      return {
        candidateId: item.cand.id,
        fullName: item.cand.fullName,
        baselineSharePct,
        projectedSharePct,
        lowerBoundPct: Math.max(0, Math.round((projectedSharePct - uncertaintyMarginPct) * 10) / 10),
        upperBoundPct: Math.min(100, Math.round((projectedSharePct + uncertaintyMarginPct) * 10) / 10),
        officialResultPct: official,
        varianceFromOfficial:
          official !== null ? Math.round((projectedSharePct - official) * 10) / 10 : null,
      };
    })
    .sort((a, b) => b.projectedSharePct - a.projectedSharePct);

  const latestDate =
    verifiedPolls
      .map((p) => p.fieldworkEnd)
      .concat(verifiedField.map((f) => f.collectionDate))
      .filter(Boolean)
      .sort()
      .pop() || new Date().toISOString().slice(0, 10);

  return {
    sufficient: true,
    reasonIfInsufficient: '',
    modelName:
      verifiedPolls.length > 0 && verifiedField.length > 0
        ? 'GEOTREXX Blended Poll (70%) + Verified Field (30%) Scenario Model'
        : verifiedPolls.length > 0
          ? 'GEOTREXX Verified Poll Aggregation Model'
          : 'GEOTREXX Verified Ground Delegate Model',
    dataCutoff: latestDate,
    verifiedPollCount: verifiedPolls.length,
    verifiedFieldCount: verifiedField.length,
    totalRespondents,
    uncertaintyMarginPct,
    undecidedPoolPct: Math.round(avgUndecided * 10) / 10,
    candidates,
  };
}

export function buildRegionalAppealMatrix(
  fieldReports: FieldReportRecord[]
): RegionalAppealRow[] {
  const verified = fieldReports.filter((f) => f.verificationStatus === 'verified');
  const byRegion = new Map<
    string,
    { respondents: number; count: number; candBuckets: Record<string, number[]> }
  >();

  verified.forEach((r) => {
    const key = r.region.trim() || 'Unspecified';
    const existing = byRegion.get(key) || { respondents: 0, count: 0, candBuckets: {} };
    existing.respondents += r.respondentCount;
    existing.count += 1;
    if (!existing.candBuckets[r.candidateName]) {
      existing.candBuckets[r.candidateName] = [];
    }
    existing.candBuckets[r.candidateName].push(r.groundAppealScore);
    byRegion.set(key, existing);
  });

  return Array.from(byRegion.entries())
    .map(([region, data]) => {
      const scoresByCandidate: Record<string, number> = {};
      Object.entries(data.candBuckets).forEach(([candName, vals]) => {
        scoresByCandidate[candName] =
          Math.round((vals.reduce((a, b) => a + b, 0) / vals.length) * 10) / 10;
      });
      return {
        region,
        respondentTotal: data.respondents,
        reportCount: data.count,
        scoresByCandidate,
      };
    })
    .sort((a, b) => b.respondentTotal - a.respondentTotal);
}
