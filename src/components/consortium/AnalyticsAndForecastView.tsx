'use client';

import React, { useState, useMemo, useEffect } from 'react';
import { User } from 'firebase/auth';
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  CartesianGrid,
  Legend,
  RadarChart,
  PolarGrid,
  PolarAngleAxis,
  PolarRadiusAxis,
  Radar,
} from 'recharts';
import {
  CandidateProfileRecord,
  ElectionPositionRecord,
  ElectionRecord,
  EndorsementRecord,
  FieldReportRecord,
  IndexWeights,
  PollRecord,
} from '../../types/consortium';
import {
  buildRegionalAppealMatrix,
  computeGeotrexxIndex,
  computePositionForecast,
} from '../../services/geotrexxAnalytics';
import { updateElection } from '../../services/electionEngineDb';

interface Props {
  user: User | null;
  activeElection: ElectionRecord | null;
  positions: ElectionPositionRecord[];
  candidates: CandidateProfileRecord[];
  polls: PollRecord[];
  fieldReports: FieldReportRecord[];
  endorsements: EndorsementRecord[];
  isLocked: boolean;
  onNotice: (type: 'success' | 'error', msg: string) => void;
  onFatalError: (err: Error) => void;
}

const WEIGHT_LABELS: Array<{ key: keyof IndexWeights; label: string }> = [
  { key: 'delegateSupport', label: 'Delegate Support' },
  { key: 'surveyPerformance', label: 'Verified Poll Share' },
  { key: 'recognition', label: 'Recognition' },
  { key: 'favourability', label: 'Favourability' },
  { key: 'groundAppeal', label: 'Ground Appeal' },
  { key: 'regionalReach', label: 'Regional Reach' },
  { key: 'campaignMomentum', label: 'Campaign Momentum' },
];

export const AnalyticsAndForecastView: React.FC<Props> = ({
  user,
  activeElection,
  positions,
  candidates,
  polls,
  fieldReports,
  endorsements,
  isLocked,
  onNotice,
  onFatalError,
}) => {
  const [selectedPosId, setSelectedPosId] = useState<string>('');
  const [simWeights, setSimWeights] = useState<IndexWeights | null>(null);
  const [undecidedMode, setUndecidedMode] = useState<
    'proportional' | 'challenger_heavy' | 'leader_heavy'
  >('proportional');
  const [turnoutShift, setTurnoutShift] = useState<number>(0);
  const [savingWeights, setSavingWeights] = useState(false);

  useEffect(() => {
    if (activeElection) {
      setSimWeights(activeElection.indexWeights);
    }
  }, [activeElection?.id]);

  const effectivePosId = selectedPosId || positions[0]?.id || '';
  const filteredCandidates = useMemo(
    () =>
      effectivePosId
        ? candidates.filter((c) => c.positionId === effectivePosId)
        : candidates,
    [candidates, effectivePosId]
  );

  const activeWeights = simWeights || activeElection?.indexWeights;

  const indexResults = useMemo(() => {
    if (!activeElection || !activeWeights) return [];
    return computeGeotrexxIndex(
      activeElection,
      filteredCandidates,
      polls,
      fieldReports,
      endorsements,
      activeWeights
    ).sort((a, b) => (b.indexScore ?? -1) - (a.indexScore ?? -1));
  }, [activeElection, filteredCandidates, polls, fieldReports, endorsements, activeWeights]);

  const forecast = useMemo(() => {
    const posPolls = polls.filter((p) => !p.positionId || p.positionId === effectivePosId);
    const posCandIds = new Set(filteredCandidates.map((c) => c.id));
    const posField = fieldReports.filter((f) => posCandIds.has(f.candidateId));
    return computePositionForecast(
      filteredCandidates,
      posPolls,
      posField,
      undecidedMode,
      turnoutShift
    );
  }, [filteredCandidates, polls, fieldReports, effectivePosId, undecidedMode, turnoutShift]);

  const regionalMatrix = useMemo(() => buildRegionalAppealMatrix(fieldReports), [fieldReports]);

  if (!activeElection || !activeWeights) {
    return (
      <div className="border-2 border-geotrexx-black p-8 text-center bg-white">
        <p className="text-xs font-mono font-bold uppercase text-geotrexx-crimson">
          Select or create an election in Tab 1 to run GEOTREXX Index™ analytics and forecasting.
        </p>
      </div>
    );
  }

  const barChartData = indexResults.map((r) => ({
    name: r.candidate.fullName.split(' ').slice(-1)[0] || r.candidate.fullName,
    fullName: r.candidate.fullName,
    geotrexxIndex: r.indexScore ?? 0,
    verifiedPoll: r.verifiedPollAvg ?? 0,
    groundAppeal: r.verifiedGroundAvg ?? 0,
  }));

  const radarData = WEIGHT_LABELS.map((dim) => {
    const row: Record<string, string | number> = { dimension: dim.label };
    indexResults.slice(0, 3).forEach((res) => {
      const found = res.dimensions.find((d) => d.key === dim.key);
      row[res.candidate.fullName] = found?.rawScore ?? 0;
    });
    return row;
  });

  const socialChartData = filteredCandidates
    .filter((c) => c.socialMentions > 0 || c.sentimentPositive > 0 || c.sentimentNegative > 0)
    .map((c) => ({
      name: c.fullName.split(' ').slice(-1)[0] || c.fullName,
      mentions: c.socialMentions,
      positive: c.sentimentPositive,
      negative: c.sentimentNegative,
      neutral: c.sentimentNeutral,
    }));

  const handleSaveWeights = async () => {
    if (!user || !activeElection || !simWeights) return;
    try {
      setSavingWeights(true);
      const nextVersionNum = parseFloat(activeElection.indexVersion.replace(/^v/i, '')) || 1.0;
      const nextVersion = `v${(nextVersionNum + 0.1).toFixed(1)}`;
      await updateElection(activeElection.id, user, {
        ...activeElection,
        indexWeights: simWeights,
        indexVersion: nextVersion,
      });
      onNotice('success', `SAVED GEOTREXX INDEX™ MODEL WEIGHTS (${nextVersion}).`);
    } catch (err) {
      if (err instanceof Error && err.message.startsWith('{')) onFatalError(err);
      else onNotice('error', err instanceof Error ? err.message : 'Failed to save weights.');
    } finally {
      setSavingWeights(false);
    }
  };

  const weightTotal = (Object.values(activeWeights) as number[]).reduce((a, b) => a + b, 0);

  return (
    <div className="space-y-8">
      {/* Position Filter */}
      <div className="border-2 border-geotrexx-black p-4 bg-white flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3">
        <div>
          <span className="text-[10px] font-mono font-bold uppercase tracking-widest text-geotrexx-crimson block">
            GEOTREXX Index™ ({activeElection.indexVersion}) & Live Database Analytics
          </span>
          <h3 className="text-lg font-black uppercase font-sans">
            Independent Analytical Model — Driven Strictly by Verified Firestore Records
          </h3>
        </div>
        <select
          value={effectivePosId}
          onChange={(e) => setSelectedPosId(e.target.value)}
          className="border-2 border-geotrexx-black px-3 py-1.5 text-xs font-mono font-bold uppercase bg-white"
        >
          {positions.map((p) => (
            <option key={p.id} value={p.id}>
              Position: {p.title}
            </option>
          ))}
        </select>
      </div>

      {/* GEOTREXX Index™ Configurable Weight Simulator */}
      <div className="border-2 border-geotrexx-black p-5 bg-white">
        <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center border-b border-geotrexx-black pb-3 mb-4 gap-2">
          <div>
            <span className="text-[10px] font-mono font-bold uppercase text-geotrexx-crimson">
              Configurable Index Weighting • Missing Data Excluded & Transparently Re-Normalized
            </span>
            <p className="text-xs font-mono">
              Active Weight Sum: <strong>{weightTotal}</strong> (Disclaimer: Independent analytical model, not an official election result.)
            </p>
          </div>
          <button
            type="button"
            disabled={savingWeights || isLocked || !user}
            onClick={handleSaveWeights}
            className="px-4 py-1.5 bg-geotrexx-black text-white text-xs font-mono font-bold uppercase hover:bg-geotrexx-crimson cursor-pointer disabled:opacity-40"
          >
            {savingWeights ? 'Saving...' : 'Save Weights to Election'}
          </button>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-3 mb-6">
          {WEIGHT_LABELS.map((dim) => (
            <div key={dim.key} className="border border-geotrexx-black p-2">
              <label className="block text-[9px] font-mono font-bold uppercase mb-1">
                {dim.label}
              </label>
              <input
                type="number"
                min={0}
                max={100}
                value={activeWeights[dim.key]}
                onChange={(e) =>
                  setSimWeights({
                    ...activeWeights,
                    [dim.key]: Math.max(0, Math.min(100, parseInt(e.target.value, 10) || 0)),
                  })
                }
                className="w-full border border-geotrexx-black px-2 py-1 text-xs font-mono font-bold"
              />
            </div>
          ))}
        </div>

        {/* Index Leaderboard Table */}
        {indexResults.length === 0 ? (
          <p className="text-xs font-mono text-gray-600">
            No candidates registered for this position yet.
          </p>
        ) : (
          <div className="space-y-4">
            {indexResults.map((res) => (
              <div key={res.candidate.id} className="border-2 border-geotrexx-black p-4 bg-white">
                <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-2 border-b border-gray-300 pb-2 mb-3">
                  <div>
                    <h4 className="text-base font-black uppercase">{res.candidate.fullName}</h4>
                    <p className="text-[10px] font-mono uppercase">
                      Data Completeness: <strong>{res.dataCompletenessPct}%</strong> • Confidence:{' '}
                      <strong
                        className={
                          res.confidenceTier === 'INSUFFICIENT'
                            ? 'text-geotrexx-crimson'
                            : 'text-geotrexx-black'
                        }
                      >
                        {res.confidenceTier}
                      </strong>{' '}
                      • Confirmed Endorsements: {res.confirmedEndorsements} (Reported:{' '}
                      {res.reportedEndorsements})
                    </p>
                  </div>
                  <div className="text-right">
                    <span className="text-[10px] font-mono uppercase block text-geotrexx-crimson font-bold">
                      GEOTREXX INDEX™
                    </span>
                    <span className="text-2xl font-mono font-black">
                      {res.indexScore !== null ? `${res.indexScore.toFixed(1)} / 100` : 'INSUFFICIENT'}
                    </span>
                  </div>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-2 text-[10px] font-mono">
                  {res.dimensions.map((d) => (
                    <div key={d.key} className="border border-gray-300 p-2">
                      <span className="block font-bold uppercase truncate">{d.label}</span>
                      <span className="block text-sm font-black mt-0.5">
                        {d.rawScore !== null ? `${d.rawScore}` : 'N/A'}
                      </span>
                      <span className="block text-[9px] text-gray-600">
                        Cfg {d.configuredWeight} → Eff {d.effectiveWeight}%
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Real Data-Driven Recharts Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="border-2 border-geotrexx-black p-5 bg-white">
          <span className="text-[10px] font-mono font-bold uppercase text-geotrexx-crimson block">
            Candidate Comparative Performance
          </span>
          <h4 className="text-sm font-black uppercase mb-4">
            GEOTREXX Index™ vs Verified Poll & Ground Appeal
          </h4>
          {barChartData.length === 0 ? (
            <p className="text-xs font-mono text-gray-600 py-12 text-center">
              Register candidates and verified records to generate comparative charts.
            </p>
          ) : (
            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={barChartData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e5e7eb" />
                  <XAxis dataKey="name" tick={{ fontSize: 11, fill: '#0a0a0a' }} />
                  <YAxis domain={[0, 100]} tick={{ fontSize: 11, fill: '#0a0a0a' }} />
                  <Tooltip />
                  <Legend wrapperStyle={{ fontSize: 11 }} />
                  <Bar dataKey="geotrexxIndex" name="GEOTREXX Index" fill="#C8102E" />
                  <Bar dataKey="verifiedPoll" name="Verified Poll %" fill="#0A0A0A" />
                  <Bar dataKey="groundAppeal" name="Ground Appeal" fill="#6B7280" />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>

        <div className="border-2 border-geotrexx-black p-5 bg-white">
          <span className="text-[10px] font-mono font-bold uppercase text-geotrexx-crimson block">
            Multi-Variable Candidate Radar
          </span>
          <h4 className="text-sm font-black uppercase mb-4">
            Top Contenders Across Measured Dimensions
          </h4>
          {indexResults.length === 0 ? (
            <p className="text-xs font-mono text-gray-600 py-12 text-center">
              No candidate metrics available yet.
            </p>
          ) : (
            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <RadarChart data={radarData}>
                  <PolarGrid stroke="#d1d5db" />
                  <PolarAngleAxis dataKey="dimension" tick={{ fontSize: 10, fill: '#0a0a0a' }} />
                  <PolarRadiusAxis domain={[0, 100]} tick={{ fontSize: 9 }} />
                  {indexResults.slice(0, 3).map((res, idx) => (
                    <Radar
                      key={res.candidate.id}
                      name={res.candidate.fullName}
                      dataKey={res.candidate.fullName}
                      stroke={idx === 0 ? '#C8102E' : idx === 1 ? '#0A0A0A' : '#6B7280'}
                      fill={idx === 0 ? '#C8102E' : idx === 1 ? '#0A0A0A' : '#6B7280'}
                      fillOpacity={0.2}
                    />
                  ))}
                  <Legend wrapperStyle={{ fontSize: 11 }} />
                </RadarChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>
      </div>

      {/* Regional Ground Matrix & Social Visibility Disclaimer Chart */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="border-2 border-geotrexx-black p-5 bg-white">
          <span className="text-[10px] font-mono font-bold uppercase text-geotrexx-crimson block">
            Regional & Constituency Ground Matrix
          </span>
          <h4 className="text-sm font-black uppercase mb-3">
            Verified Enumerator Coverage by Region
          </h4>
          {regionalMatrix.length === 0 ? (
            <p className="text-xs font-mono text-gray-600">
              Log verified field reports in Tab 4 to populate regional distribution analysis.
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs font-mono">
                <thead>
                  <tr className="border-b-2 border-geotrexx-black text-[10px] uppercase">
                    <th className="py-1.5 pr-2">Region</th>
                    <th className="py-1.5 pr-2">Reports / n</th>
                    <th className="py-1.5">Measured Ground Appeal</th>
                  </tr>
                </thead>
                <tbody>
                  {regionalMatrix.map((row) => (
                    <tr key={row.region} className="border-b border-gray-200">
                      <td className="py-1.5 pr-2 font-bold">{row.region}</td>
                      <td className="py-1.5 pr-2">
                        {row.reportCount} ({row.respondentTotal})
                      </td>
                      <td className="py-1.5">
                        {Object.entries(row.scoresByCandidate)
                          .map(([name, sc]) => `${name}: ${sc}`)
                          .join(' • ')}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        <div className="border-2 border-geotrexx-black p-5 bg-white">
          <span className="text-[10px] font-mono font-bold uppercase text-geotrexx-crimson block">
            Social Visibility vs Sentiment (Distinct from Voting Intention)
          </span>
          <h4 className="text-sm font-black uppercase mb-3">
            Recorded Candidate Social Sentiment Breakdown
          </h4>
          {socialChartData.length === 0 ? (
            <p className="text-xs font-mono text-gray-600">
              No social sentiment records recorded for this position yet.
            </p>
          ) : (
            <div className="h-52 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={socialChartData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e5e7eb" />
                  <XAxis dataKey="name" tick={{ fontSize: 11 }} />
                  <YAxis domain={[0, 100]} tick={{ fontSize: 11 }} />
                  <Tooltip />
                  <Legend wrapperStyle={{ fontSize: 10 }} />
                  <Bar dataKey="positive" stackId="s" name="Positive %" fill="#0A0A0A" />
                  <Bar dataKey="neutral" stackId="s" name="Neutral %" fill="#9CA3AF" />
                  <Bar dataKey="negative" stackId="s" name="Negative %" fill="#C8102E" />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>
      </div>

      {/* Sufficiency-Gated Election Forecast & Scenario Modeler */}
      <div className="border-2 border-geotrexx-black border-l-[10px] border-l-geotrexx-black p-5 bg-white">
        <div className="flex flex-col md:flex-row justify-between items-start md:items-center border-b border-geotrexx-black pb-3 mb-4 gap-3">
          <div>
            <span className="text-[10px] font-mono font-bold uppercase tracking-widest text-geotrexx-crimson block">
              Election Forecasting & Scenario Modelling (Sufficiency-Gated)
            </span>
            <h3 className="text-lg font-black uppercase font-sans">{forecast.modelName}</h3>
            <p className="text-[11px] font-mono">
              Data Cut-Off: {forecast.dataCutoff} • Verified Polls: {forecast.verifiedPollCount} •
              Verified Field Reports: {forecast.verifiedFieldCount} • Total n ={' '}
              {forecast.totalRespondents.toLocaleString()}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3 text-xs font-mono">
            <select
              value={undecidedMode}
              onChange={(e) =>
                setUndecidedMode(
                  e.target.value as 'proportional' | 'challenger_heavy' | 'leader_heavy'
                )
              }
              className="border border-geotrexx-black px-2.5 py-1 bg-white font-bold uppercase"
            >
              <option value="proportional">Undecided: Proportional Split</option>
              <option value="challenger_heavy">Undecided: Late Challenger Break</option>
              <option value="leader_heavy">Undecided: Front-Runner Consolidation</option>
            </select>

            <label className="flex items-center gap-1.5">
              Turnout Shift: <strong>{turnoutShift > 0 ? `+${turnoutShift}` : turnoutShift}%</strong>
              <input
                type="range"
                min={-10}
                max={10}
                value={turnoutShift}
                onChange={(e) => setTurnoutShift(parseInt(e.target.value, 10))}
                className="w-24 accent-[#C8102E]"
              />
            </label>
          </div>
        </div>

        {!forecast.sufficient ? (
          <div className="border-2 border-geotrexx-crimson p-4 bg-white">
            <span className="text-xs font-mono font-black uppercase text-geotrexx-crimson block mb-1">
              INSUFFICIENT VERIFIED EVIDENCE — FORECAST WITHHELD
            </span>
            <p className="text-xs font-mono text-geotrexx-black">{forecast.reasonIfInsufficient}</p>
          </div>
        ) : (
          <div className="space-y-4">
            <p className="text-[11px] font-mono">
              Assumptions: Undecided pool ({forecast.undecidedPoolPct}%) allocated via{' '}
              <strong>{undecidedMode.replace(/_/g, ' ')}</strong> with conservative uncertainty band
              of <strong>±{forecast.uncertaintyMarginPct}%</strong>. Forecasts remain strictly
              separate from official certified election results.
            </p>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs font-mono">
                <thead>
                  <tr className="border-b-2 border-geotrexx-black text-[10px] uppercase">
                    <th className="py-2 pr-3">Candidate</th>
                    <th className="py-2 pr-3">Baseline %</th>
                    <th className="py-2 pr-3">Projected Share</th>
                    <th className="py-2 pr-3">Uncertainty Range</th>
                    <th className="py-2 pr-3">Official Result</th>
                    <th className="py-2">Forecast Variance</th>
                  </tr>
                </thead>
                <tbody>
                  {forecast.candidates.map((c, idx) => (
                    <tr key={c.candidateId} className="border-b border-gray-200">
                      <td className="py-2 pr-3 font-sans font-bold">{c.fullName}</td>
                      <td className="py-2 pr-3">{c.baselineSharePct.toFixed(1)}%</td>
                      <td
                        className={`py-2 pr-3 font-black ${
                          idx === 0 ? 'text-geotrexx-crimson' : 'text-geotrexx-black'
                        }`}
                      >
                        {c.projectedSharePct.toFixed(1)}%
                      </td>
                      <td className="py-2 pr-3">
                        {c.lowerBoundPct.toFixed(1)}% – {c.upperBoundPct.toFixed(1)}%
                      </td>
                      <td className="py-2 pr-3">
                        {c.officialResultPct !== null ? `${c.officialResultPct.toFixed(1)}%` : 'Pending'}
                      </td>
                      <td className="py-2">
                        {c.varianceFromOfficial !== null
                          ? `${c.varianceFromOfficial > 0 ? '+' : ''}${c.varianceFromOfficial.toFixed(1)} pts`
                          : '—'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
