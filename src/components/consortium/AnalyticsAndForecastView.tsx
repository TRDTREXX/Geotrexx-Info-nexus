'use client';

import React, { useState, useMemo, useEffect, useRef } from 'react';
import { User } from 'firebase/auth';
import { toPng } from 'html-to-image';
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
  PieChart,
  Pie,
  Cell,
  AreaChart,
  Area,
  ComposedChart,
  Line,
  LabelList,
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
import { ImageResourceLocator } from '../ImageResourceLocator';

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

interface GeminiIntelResult {
  headline?: string;
  executiveSummary?: string;
  raceForecasts?: Array<{
    office: string;
    projectedLeader: string;
    winProbability: number;
    riskLevel: string;
    keyDriver: string;
  }>;
  candidateSentiments?: Array<{
    name: string;
    positive: number;
    neutral: number;
    negative: number;
    compositeScore?: number;
  }>;
  regionalBreakdown?: Array<{
    region: string;
    scores: Record<string, number>;
  }>;
  pollingMomentum?: Array<{
    date: string;
    scores: Record<string, number>;
  }>;
  radarProfiles?: Array<{
    name: string;
    delegateSupport: number;
    surveyPerformance: number;
    recognition: number;
    favourability: number;
    groundAppeal: number;
    regionalReach: number;
    campaignMomentum: number;
  }>;
  methodologyNote?: string;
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

const PALETTES = {
  civic: {
    label: 'Broadcast Civic',
    primary: '#1E56A0',
    series: ['#1E56A0', '#388E3C', '#B84A1A', '#D97706', '#7C3AED'],
    sentiment: { positive: '#1E56A0', neutral: '#388E3C', negative: '#B84A1A' },
  },
  crimson: {
    label: 'GEOTREXX Crimson',
    primary: '#C8102E',
    series: ['#C8102E', '#1E56A0', '#388E3C', '#D97706', '#6B7280'],
    sentiment: { positive: '#16A34A', neutral: '#6B7280', negative: '#C8102E' },
  },
};

function findScoreByName(map: Record<string, number> | undefined, fullName: string): number | null {
  if (!map) return null;
  const target = fullName.trim().toLowerCase();
  const keys = Object.keys(map);
  const exact = keys.find((k) => k.trim().toLowerCase() === target);
  if (exact) return Number(map[exact]) || 0;
  const parts = target.split(/s+/).filter((p) => p.length > 2);
  const partial = keys.find((k) => {
    const kl = k.toLowerCase();
    return parts.some((p) => kl.includes(p)) || kl.includes(target) || target.includes(kl);
  });
  return partial ? Number(map[partial]) || 0 : null;
}

const getInitials = (name: string) =>
  name
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase())
    .join('') || '?';

const WrappedAxisTick = ({ x, y, payload, fill }: any) => {
  const text = String(payload?.value || '');
  const words = text.split(' ');
  const lines: string[] = [];
  let current = '';
  for (const w of words) {
    if ((current + ' ' + w).trim().length > 14 && current) {
      lines.push(current.trim());
      current = w;
    } else {
      current = (current + ' ' + w).trim();
    }
  }
  if (current) lines.push(current.trim());

  return (
    <g transform={`translate(${x},${y + 10})`}>
      {lines.slice(0, 3).map((line, idx) => (
        <text
          key={idx}
          x={0}
          y={idx * 13}
          textAnchor="middle"
          fill={fill}
          fontSize={10}
          fontWeight={700}
        >
          {line}
        </text>
      ))}
    </g>
  );
};

interface ChartCardFrameProps {
  chartId: string;
  kicker: string;
  title: string;
  subtitle?: string;
  darkTheme: boolean;
  electionLabel: string;
  orgLogoUrl?: string;
  cardCandidates?: CandidateProfileRecord[];
  onExport: (ref: React.RefObject<HTMLDivElement | null>, filename: string) => void;
  exportingId: string | null;
  children: React.ReactNode;
  headerRight?: React.ReactNode;
}

const ChartCardFrame: React.FC<ChartCardFrameProps> = ({
  chartId,
  kicker,
  title,
  subtitle,
  darkTheme,
  electionLabel,
  orgLogoUrl,
  cardCandidates = [],
  onExport,
  exportingId,
  children,
  headerRight,
}) => {
  const cardRef = useRef<HTMLDivElement>(null);

  return (
    <div className="flex flex-col">
      <div className="flex items-center justify-between bg-geotrexx-black text-white px-3 py-1.5 text-[10px] font-mono uppercase tracking-wider">
        <span className="truncate pr-2">{kicker} | LIVE DB</span>
        <div className="flex items-center gap-2 shrink-0">
          {headerRight}
          <button
            type="button"
            disabled={exportingId === chartId}
            onClick={() => onExport(cardRef, chartId)}
            className="px-2.5 py-0.5 bg-[#C8102E] hover:bg-white hover:text-black text-white font-bold transition-colors cursor-pointer disabled:opacity-50"
          >
            {exportingId === chartId ? 'Exporting...' : 'Export HD PNG'}
          </button>
        </div>
      </div>

      <div className="overflow-x-auto">
      <div
        ref={cardRef}
        style={{ minWidth: cardCandidates.length > 3 ? `${Math.max(760, cardCandidates.length * 195)}px` : undefined }}
        className={`relative overflow-hidden border-2 border-t-0 p-5 sm:p-6 ${
          darkTheme
            ? 'bg-[#08080A] text-white border-[#1F2937]'
            : 'bg-white text-geotrexx-black border-geotrexx-black'
        }`}
      >
        <div className="absolute top-0 left-0 right-0 h-1 bg-[#C8102E]" />

        <div
          aria-hidden="true"
          className="pointer-events-none select-none absolute inset-0 flex items-center justify-center z-0"
        >
          <img
            src="/geotrexx-logo.png"
            alt=""
            className="w-48 h-48 object-contain rounded-full opacity-[0.06] grayscale"
          />
        </div>

        <div
          className={`relative z-10 flex items-start justify-between gap-3 pb-3 mb-4 border-b ${
            darkTheme ? 'border-white/15' : 'border-geotrexx-black/20'
          }`}
        >
          <div className="flex items-center gap-3 min-w-0">
            <div
              className={`w-10 h-10 rounded-full border-2 p-0.5 shrink-0 flex items-center justify-center ${
                darkTheme ? 'border-white bg-black' : 'border-geotrexx-black bg-white'
              }`}
            >
              <div className="w-full h-full rounded-full border-2 border-[#C8102E] overflow-hidden bg-white">
                <img
                  src="/geotrexx-logo.png"
                  alt="GEOTREXX Seal"
                  className="w-full h-full object-cover rounded-full"
                />
              </div>
            </div>

            {orgLogoUrl && (
              <div className="w-10 h-10 border border-neutral-500 bg-white p-0.5 shrink-0 flex items-center justify-center">
                <img
                  src={orgLogoUrl}
                  alt="Organisation Logo"
                  crossOrigin="anonymous"
                  className="w-full h-full object-contain"
                />
              </div>
            )}

            <div className="min-w-0">
              <span className="text-[10px] font-mono font-bold uppercase tracking-widest text-[#C8102E] block truncate">
                {kicker}
              </span>
              <h4
                className={`text-sm sm:text-base font-black uppercase tracking-tight leading-tight ${
                  darkTheme ? 'text-white' : 'text-geotrexx-black'
                }`}
              >
                {title}
              </h4>
              {subtitle && (
                <p
                  className={`text-[10px] font-mono mt-0.5 ${
                    darkTheme ? 'text-gray-400' : 'text-gray-600'
                  }`}
                >
                  {subtitle}
                </p>
              )}
            </div>
          </div>

          <div className="text-right shrink-0 hidden sm:block">
            <span className="inline-block px-2 py-0.5 bg-[#C8102E] text-white text-[9px] font-mono font-bold uppercase tracking-widest">
              CONSORTIUM
            </span>
          </div>
        </div>

        {/* Candidate Portraits Strip (Shows real faces clearly on every exported PNG) */}
        {cardCandidates.length > 0 && (
          <div className="relative z-10 flex flex-nowrap items-center justify-between gap-5 mb-4 pb-3.5 px-1 border-b border-dashed border-gray-500/30">
            {cardCandidates.map((cand) => (
              <div key={cand.id} className="flex items-center gap-2">
                <div
                  className={`w-9 h-9 rounded-full border-2 overflow-hidden shrink-0 flex items-center justify-center bg-white ${
                    cand.isLead
                      ? 'border-[#C8102E]'
                      : darkTheme
                        ? 'border-white/70'
                        : 'border-geotrexx-black'
                  }`}
                >
                  {cand.photoUrl ? (
                    <img
                      src={cand.photoUrl}
                      alt={cand.fullName}
                      crossOrigin="anonymous"
                      className="w-full h-full object-cover object-top"
                    />
                  ) : (
                    <span className="text-[10px] font-mono font-black text-geotrexx-black">
                      {getInitials(cand.fullName)}
                    </span>
                  )}
                </div>
                <span
                  className={`text-[10px] font-mono font-bold uppercase leading-tight whitespace-nowrap ${
                    darkTheme ? 'text-gray-200' : 'text-geotrexx-black'
                  }`}
                >
                  {cand.fullName}
                </span>
              </div>
            ))}
          </div>
        )}

        <div className="relative z-10">{children}</div>

        <div
          className={`relative z-10 mt-4 pt-2.5 border-t flex items-center justify-between text-[9px] font-mono uppercase tracking-widest ${
            darkTheme
              ? 'border-white/15 text-gray-400'
              : 'border-geotrexx-black/20 text-gray-600'
          }`}
        >
          <span className="truncate pr-2">{electionLabel}</span>
          <span className="flex items-center gap-1.5 font-bold shrink-0">
            <img
              src="/geotrexx-logo.png"
              alt=""
              className="w-3.5 h-3.5 rounded-full object-cover border border-[#C8102E]"
            />
            <span className="text-[#C8102E]">WWW.GEOTREXX.COM</span>
          </span>
        </div>
      </div>
      </div>
    </div>
  );
};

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

  const [darkTheme, setDarkTheme] = useState<boolean>(true);
  const [paletteKey, setPaletteKey] = useState<'civic' | 'crimson'>('civic');
  const [orgLogoUrl, setOrgLogoUrl] = useState<string>('');
  const [donutMode, setDonutMode] = useState<'sentiment' | 'share'>('sentiment');
  const [barMetric, setBarMetric] = useState<'voteShare' | 'geotrexxIndex' | 'compare'>('voteShare');
  const [exportingId, setExportingId] = useState<string | null>(null);

  // Gemini AI Intelligence State
  const [aiLoading, setAiLoading] = useState<boolean>(false);
  const [aiIntel, setAiIntel] = useState<GeminiIntelResult | null>(null);
  const [aiError, setAiError] = useState<string>('');
  const [showManualEditor, setShowManualEditor] = useState<boolean>(false);
  const [manualMetrics, setManualMetrics] = useState<{
    regional: Record<string, { accra: number; ashanti: number; central: number }>;
    momentum: Record<string, { w1: number; w2: number; w3: number; current: number }>;
    radar: Record<string, Record<string, number>>;
    sentiment: Record<string, { positive: number; neutral: number; negative: number }>;
  }>({ regional: {}, momentum: {}, radar: {}, sentiment: {} });
  const [rawSentiment, setRawSentiment] = useState<
    Array<{ name: string; positive: number; neutral: number; negative: number }>
  >(() => {
    if (typeof window !== 'undefined') {
      try {
        return JSON.parse(localStorage.getItem('geotrexx_raw_sentiment') || '[]');
      } catch {
        return [];
      }
    }
    return [];
  });

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const w = window as unknown as Record<string, unknown>;
    w.setGeotrexxSentiment = (
      data: Array<{ name: string; positive: number; neutral: number; negative: number }>
    ) => {
      if (!Array.isArray(data)) return 'Pass an array of { name, positive, neutral, negative }';
      localStorage.setItem('geotrexx_raw_sentiment', JSON.stringify(data));
      setRawSentiment(data);
      return `Loaded raw sentiment for ${data.length} candidate(s).`;
    };
    w.clearGeotrexxSentiment = () => {
      localStorage.removeItem('geotrexx_raw_sentiment');
      setRawSentiment([]);
      return 'Cleared raw sentiment override.';
    };
    return () => {
      delete w.setGeotrexxSentiment;
      delete w.clearGeotrexxSentiment;
    };
  }, []);
  const [autoPhotos, setAutoPhotos] = useState<Record<string, string>>({});
  const [locatingPhotos, setLocatingPhotos] = useState<boolean>(false);

  useEffect(() => {
    if (activeElection) {
      setSimWeights(activeElection.indexWeights);
      setAiIntel(null);
      setAiError('');
    }
  }, [activeElection?.id]);

  const palette = PALETTES[paletteKey];
  const axisTickColor = darkTheme ? '#E5E7EB' : '#0A0A0A';
  const yTickColor = darkTheme ? '#9CA3AF' : '#374151';
  const gridStroke = darkTheme ? 'rgba(255,255,255,0.10)' : '#E5E7EB';
  const tooltipStyle = darkTheme
    ? { backgroundColor: '#111827', border: '1px solid #374151', color: '#FFFFFF', fontSize: 11, fontFamily: 'monospace' }
    : { backgroundColor: '#FFFFFF', border: '1px solid #0A0A0A', color: '#0A0A0A', fontSize: 11, fontFamily: 'monospace' };

  const effectivePosId = selectedPosId || positions[0]?.id || '';
  const activePosition = positions.find((p) => p.id === effectivePosId) || null;

  const filteredCandidates = useMemo(() => {
    const base = effectivePosId ? candidates.filter((c) => c.positionId === effectivePosId) : candidates;
    let sharedByName: Record<string, string> = {};
    if (typeof window !== 'undefined') {
      try {
        sharedByName = JSON.parse(localStorage.getItem('geotrexx_candidate_photos_by_name') || '{}');
      } catch {
        sharedByName = {};
      }
    }
    return base.map((c) => ({
      ...c,
      photoUrl:
        c.photoUrl ||
        autoPhotos[c.id] ||
        sharedByName[c.fullName.trim().toLowerCase()] ||
        '',
    }));
  }, [candidates, effectivePosId, autoPhotos]);

  useEffect(() => {
    if (typeof window === 'undefined' || !effectivePosId) return;
    try {
      const savedIntel = localStorage.getItem(`geotrexx_synced_intel_${effectivePosId}`);
      if (savedIntel) setAiIntel(JSON.parse(savedIntel));
      else setAiIntel(null);
    } catch {
      setAiIntel(null);
    }
    try {
      const saved = localStorage.getItem(`geotrexx_manual_metrics_${effectivePosId}`);
      if (saved) setManualMetrics(JSON.parse(saved));
      else setManualMetrics({ regional: {}, momentum: {}, radar: {}, sentiment: {} });
    } catch {
      setManualMetrics({ regional: {}, momentum: {}, radar: {}, sentiment: {} });
    }
  }, [effectivePosId]);

  const updateManualMetric = (
    section: 'regional' | 'momentum' | 'radar' | 'sentiment',
    candName: string,
    field: string,
    value: number | undefined
  ) => {
    setManualMetrics((prev) => {
      const prevCand = { ...(prev[section]?.[candName] || {}) } as Record<string, number>;
      if (value === undefined || !Number.isFinite(value)) {
        delete prevCand[field];
      } else {
        prevCand[field] = value;
      }
      const nextSection = { ...prev[section] } as Record<string, any>;
      if (Object.keys(prevCand).length === 0) {
        delete nextSection[candName];
      } else {
        nextSection[candName] = prevCand;
      }
      const next = { ...prev, [section]: nextSection };
      if (typeof window !== 'undefined' && effectivePosId) {
        localStorage.setItem(`geotrexx_manual_metrics_${effectivePosId}`, JSON.stringify(next));
      }
      return next;
    });
  };

  const openManualEditorFromChart = () => {
    setShowManualEditor(true);
    setTimeout(() => {
      document.getElementById('manual-metrics-editor')?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }, 100);
  };

  const clearManualMetrics = () => {
    const empty = { regional: {}, momentum: {}, radar: {}, sentiment: {} };
    setManualMetrics(empty);
    if (typeof window !== 'undefined' && effectivePosId) {
      localStorage.removeItem(`geotrexx_manual_metrics_${effectivePosId}`);
    }
    onNotice('success', 'CLEARED MANUAL METRIC OVERRIDES FOR THIS POSITION.');
  };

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
    return computePositionForecast(filteredCandidates, posPolls, posField, undecidedMode, turnoutShift);
  }, [filteredCandidates, polls, fieldReports, effectivePosId, undecidedMode, turnoutShift]);

  const regionalMatrix = useMemo(() => buildRegionalAppealMatrix(fieldReports), [fieldReports]);

  const barChartData = useMemo(() => {
    const hasSyncedMomentum = Object.keys(manualMetrics.momentum || {}).length > 0;
    if (hasSyncedMomentum && filteredCandidates.length > 0) {
      const rawTotals = filteredCandidates.map((c) => ({
        c,
        val: Number(manualMetrics.momentum[c.fullName]?.current ?? 0),
      }));
      const sum = rawTotals.reduce((s, x) => s + x.val, 0);
      if (sum > 0) {
        return rawTotals.map(({ c, val }) => {
          const pct = Number(((val / sum) * 100).toFixed(1));
          const sen = manualMetrics.sentiment[c.fullName];
          return {
            name: c.fullName,
            fullName: c.fullName,
            voteShare: pct,
            geotrexxIndex: Number(val.toFixed(1)),
            verifiedPoll: pct,
            groundAppeal: sen?.positive ?? c.sentimentPositive ?? 0,
          };
        });
      }
    }
    return indexResults.map((r) => {
      const forecastMatch = forecast.candidates.find((fc) => fc.candidateId === r.candidate.id);
      const primaryPct = r.verifiedPollAvg ?? forecastMatch?.projectedSharePct ?? r.indexScore ?? 0;
      return {
        name: r.candidate.fullName,
        fullName: r.candidate.fullName,
        voteShare: Number(primaryPct.toFixed(1)),
        geotrexxIndex: Number((r.indexScore ?? 0).toFixed(1)),
        verifiedPoll: Number((r.verifiedPollAvg ?? 0).toFixed(1)),
        groundAppeal: Number((r.verifiedGroundAvg ?? 0).toFixed(1)),
      };
    });
  }, [indexResults, forecast]);

  const { regionalChartData, regionalKeys } = useMemo(() => {
    const activeNames = filteredCandidates.map((c) => c.fullName);
    const hasManual = Object.keys(manualMetrics.regional || {}).length > 0;
    const regionKeyMap: Record<string, 'accra' | 'ashanti' | 'central'> = {
      'Greater Accra': 'accra',
      Ashanti: 'ashanti',
      Central: 'central',
    };

    const getManualVal = (name: string, regionName: string): number | null => {
      const k = regionKeyMap[regionName];
      if (!k) return null;
      const v = (manualMetrics.regional?.[name] as any)?.[k];
      return typeof v === 'number' && Number.isFinite(v) ? v : null;
    };

    // 1. Consortium Engine base + cell-by-cell manual overrides
    if (aiIntel?.regionalBreakdown && aiIntel.regionalBreakdown.length > 0 && activeNames.length > 0) {
      const rows = aiIntel.regionalBreakdown.map((item) => {
        const entry: Record<string, string | number> = { region: item.region };
        activeNames.forEach((name) => {
          const manualVal = getManualVal(name, item.region);
          const engineVal = findScoreByName(item.scores, name);
          const finalVal = manualVal !== null ? manualVal : (engineVal ?? 0);
          entry[name] = Number(finalVal.toFixed(1));
        });
        return entry;
      });
      return { regionalChartData: rows, regionalKeys: activeNames.slice(0, 6) };
    }

    // 2. Live Field Reports base + cell-by-cell manual overrides
    if (regionalMatrix.length > 0) {
      const candTotals: Record<string, number> = {};
      regionalMatrix.forEach((row) => {
        Object.entries(row.scoresByCandidate).forEach(([cName, val]) => {
          candTotals[cName] = (candTotals[cName] || 0) + val;
        });
      });
      const topKeys = Object.entries(candTotals)
        .sort((a, b) => b[1] - a[1])
        .slice(0, 4)
        .map(([k]) => k);
      const keys = activeNames.length > 0 && hasManual ? activeNames.slice(0, 6) : topKeys;
      const rows = regionalMatrix.map((row) => {
        const entry: Record<string, string | number> = { region: row.region };
        keys.forEach((k) => {
          const manualVal = getManualVal(k, row.region);
          const dbVal = row.scoresByCandidate[k] ?? 0;
          entry[k] = Number((manualVal !== null ? manualVal : dbVal).toFixed(1));
        });
        return entry;
      });
      return { regionalChartData: rows, regionalKeys: keys };
    }

    // 3. Pure Manual Regional Override (when neither Engine nor Field Reports exist yet)
    if (hasManual && activeNames.length > 0) {
      const rows = (['Greater Accra', 'Ashanti', 'Central'] as const).map((region) => {
        const entry: Record<string, string | number> = { region };
        activeNames.forEach((name) => {
          const manualVal = getManualVal(name, region);
          entry[name] = Number((manualVal ?? 0).toFixed(1));
        });
        return entry;
      });
      return { regionalChartData: rows, regionalKeys: activeNames.slice(0, 6) };
    }

    return { regionalChartData: [], regionalKeys: [] };
  }, [regionalMatrix, aiIntel, filteredCandidates, manualMetrics.regional]);

  const { donutData, donutCenterLabel, donutCenterValue } = useMemo(() => {
    if (donutMode === 'share') {
      const leader = barChartData[0];
      return {
        donutData: barChartData.map((item, idx) => ({
          name: item.fullName,
          value: item.voteShare || 0,
          color: palette.series[idx % palette.series.length],
        })),
        donutCenterLabel: leader ? leader.fullName.split(' ').slice(-1)[0] : 'SHARE',
        donutCenterValue: leader ? `${leader.voteShare.toFixed(1)}%` : '0%',
      };
    }

    if (rawSentiment.length > 0) {
      const pos = Math.round(rawSentiment.reduce((s, c) => s + (c.positive || 0), 0) / rawSentiment.length);
      const neu = Math.round(rawSentiment.reduce((s, c) => s + (c.neutral || 0), 0) / rawSentiment.length);
      const neg = Math.round(rawSentiment.reduce((s, c) => s + (c.negative || 0), 0) / rawSentiment.length);
      return {
        donutData: [
          { name: 'Negative', value: neg, color: palette.sentiment.negative },
          { name: 'Neutral', value: neu, color: palette.sentiment.neutral },
          { name: 'Positive', value: pos, color: palette.sentiment.positive },
        ],
        donutCenterLabel: 'POSITIVE',
        donutCenterValue: `${pos}%`,
      };
    }

    const withSentiment = filteredCandidates.filter(
      (c) => c.sentimentPositive > 0 || c.sentimentNegative > 0 || c.sentimentNeutral > 0
    );

    if (withSentiment.length > 0) {
      const pos = Math.round(withSentiment.reduce((s, c) => s + c.sentimentPositive, 0) / withSentiment.length);
      const neu = Math.round(withSentiment.reduce((s, c) => s + c.sentimentNeutral, 0) / withSentiment.length);
      const neg = Math.round(withSentiment.reduce((s, c) => s + c.sentimentNegative, 0) / withSentiment.length);
      return {
        donutData: [
          { name: 'Negative', value: neg, color: palette.sentiment.negative },
          { name: 'Neutral', value: neu, color: palette.sentiment.neutral },
          { name: 'Positive', value: pos, color: palette.sentiment.positive },
        ],
        donutCenterLabel: 'POSITIVE',
        donutCenterValue: `${pos}%`,
      };
    }

    if (aiIntel?.candidateSentiments && aiIntel.candidateSentiments.length > 0) {
      const list = aiIntel.candidateSentiments;
      const pos = Math.round(list.reduce((s, c) => s + (c.positive || 0), 0) / list.length);
      const neu = Math.round(list.reduce((s, c) => s + (c.neutral || 0), 0) / list.length);
      const neg = Math.round(list.reduce((s, c) => s + (c.negative || 0), 0) / list.length);
      return {
        donutData: [
          { name: 'Negative', value: neg, color: palette.sentiment.negative },
          { name: 'Neutral', value: neu, color: palette.sentiment.neutral },
          { name: 'Positive', value: pos, color: palette.sentiment.positive },
        ],
        donutCenterLabel: 'POSITIVE',
        donutCenterValue: `${pos}%`,
      };
    }

    return { donutData: [], donutCenterLabel: '', donutCenterValue: '' };
  }, [donutMode, barChartData, filteredCandidates, palette, aiIntel, rawSentiment]);

  const { trendData, trendKeys } = useMemo(() => {
    const activeNames = filteredCandidates.map((c) => c.fullName);
    const hasManual = Object.keys(manualMetrics.momentum || {}).length > 0;

    if (hasManual && activeNames.length > 0) {
      const waves: Array<{ label: string; key: 'w1' | 'w2' | 'w3' | 'current' }> = [
        { label: 'Wave 1', key: 'w1' },
        { label: 'Wave 2', key: 'w2' },
        { label: 'Wave 3', key: 'w3' },
        { label: 'Current', key: 'current' },
      ];
      const rows = waves.map(({ label, key }) => {
        const row: Record<string, string | number> = { date: label };
        activeNames.forEach((name) => {
          row[name] = Number((manualMetrics.momentum[name]?.[key] ?? 0).toFixed(1));
        });
        return row;
      });
      return { trendData: rows, trendKeys: activeNames.slice(0, 6) };
    }

    if (aiIntel?.pollingMomentum && aiIntel.pollingMomentum.length > 0 && activeNames.length > 0) {
      const rows = aiIntel.pollingMomentum.map((wave) => {
        const row: Record<string, string | number> = { date: wave.date };
        activeNames.forEach((name) => {
          const val = findScoreByName(wave.scores, name);
          row[name] = val !== null ? Number(val.toFixed(1)) : 0;
        });
        return row;
      });
      return { trendData: rows, trendKeys: activeNames.slice(0, 6) };
    }

    const relevantPolls = polls
      .filter((p) => (!p.positionId || p.positionId === effectivePosId) && p.results.length > 0)
      .sort((a, b) => (a.fieldworkEnd || a.fieldworkStart).localeCompare(b.fieldworkEnd || b.fieldworkStart));

    if (relevantPolls.length >= 2) {
      const nameSet = new Set<string>();
      relevantPolls.forEach((p) => p.results.forEach((r) => nameSet.add(r.candidateName)));
      const keys = Array.from(nameSet).slice(0, 4);
      const rows = relevantPolls.map((p, idx) => {
        const row: Record<string, string | number> = {
          date: p.fieldworkEnd || p.fieldworkStart || `Poll #${idx + 1}`,
        };
        keys.forEach((k) => {
          const hit = p.results.find((r) => r.candidateName === k);
          row[k] = hit ? Number(hit.pct.toFixed(1)) : 0;
        });
        return row;
      });
      return { trendData: rows, trendKeys: keys };
    }

    return { trendData: [], trendKeys: [] };
  }, [polls, effectivePosId, aiIntel, filteredCandidates, manualMetrics.momentum]);

  const { radarData, radarKeys } = useMemo(() => {
    const activeNames = filteredCandidates.map((c) => c.fullName);
    const hasManual = Object.keys(manualMetrics.radar || {}).length > 0;

    if (hasManual && activeNames.length > 0) {
      const topNames = activeNames.slice(0, 4);
      const rows = WEIGHT_LABELS.map((dim) => {
        const row: Record<string, string | number> = { dimension: dim.label };
        topNames.forEach((name) => {
          row[name] = Number(manualMetrics.radar[name]?.[dim.key] ?? 0);
        });
        return row;
      });
      return { radarData: rows, radarKeys: topNames };
    }

    if (aiIntel?.radarProfiles && aiIntel.radarProfiles.length > 0 && activeNames.length > 0) {
      const matched = activeNames
        .map((name) => {
          const target = name.toLowerCase();
          return {
            name,
            prof: aiIntel.radarProfiles!.find(
              (p) => p.name.toLowerCase() === target || target.includes(p.name.toLowerCase()) || p.name.toLowerCase().includes(target)
            ),
          };
        })
        .filter((x) => x.prof);

      if (matched.length > 0) {
        const top = matched.slice(0, 4);
        const rows = WEIGHT_LABELS.map((dim) => {
          const row: Record<string, string | number> = { dimension: dim.label };
          top.forEach(({ name, prof }) => {
            row[name] = Number((prof as any)[dim.key] ?? 0);
          });
          return row;
        });
        return { radarData: rows, radarKeys: top.map((x) => x.name) };
      }
    }

    if (indexResults.length === 0) return { radarData: [], radarKeys: [] };
    const top = indexResults.slice(0, 3);
    const rows = WEIGHT_LABELS.map((dim) => {
      const row: Record<string, string | number> = { dimension: dim.label };
      top.forEach((res) => {
        const found = res.dimensions.find((d) => d.key === dim.key);
        row[res.candidate.fullName] = found?.rawScore ?? 0;
      });
      return row;
    });
    return { radarData: rows, radarKeys: top.map((r) => r.candidate.fullName) };
  }, [indexResults, aiIntel, filteredCandidates, manualMetrics.radar]);

  const stackedSentimentData = useMemo(() => {
    const normalizeRow = (name: string, pRaw: number, nRaw: number, gRaw: number) => {
      const p = Math.max(0, Math.round(Number(pRaw) || 0));
      const n = Math.max(0, Math.round(Number(nRaw) || 0));
      const g = Math.max(0, Math.round(Number(gRaw) || 0));
      const sum = p + n + g;
      if (sum === 0) return { name, positive: 0, neutral: 0, negative: 0 };
      const positive = Math.round((p / sum) * 100);
      const neutral = Math.round((n / sum) * 100);
      const negative = Math.max(0, 100 - positive - neutral);
      return { name, positive, neutral, negative };
    };

    const hasManual = Object.keys(manualMetrics.sentiment || {}).length > 0;
    if (hasManual && filteredCandidates.length > 0) {
      return filteredCandidates.map((c) => {
        const m = manualMetrics.sentiment[c.fullName] || { positive: 50, neutral: 30, negative: 20 };
        return normalizeRow(c.fullName, m.positive, m.neutral, m.negative);
      });
    }

    if (rawSentiment.length > 0) {
      return rawSentiment.map((r) => normalizeRow(r.name, r.positive, r.neutral, r.negative));
    }

    if (aiIntel?.candidateSentiments && aiIntel.candidateSentiments.length > 0) {
      const activeNames = filteredCandidates.map((c) => c.fullName);
      if (activeNames.length > 0) {
        return activeNames.map((name) => {
          const hit = aiIntel.candidateSentiments!.find(
            (s) => s.name.toLowerCase() === name.toLowerCase() || name.toLowerCase().includes(s.name.toLowerCase())
          );
          return hit
            ? normalizeRow(name, hit.positive, hit.neutral, hit.negative)
            : normalizeRow(name, 50, 30, 20);
        });
      }
      return aiIntel.candidateSentiments.map((s) => normalizeRow(s.name, s.positive, s.neutral, s.negative));
    }

    return filteredCandidates
      .filter((c) => c.socialMentions > 0 || c.sentimentPositive > 0 || c.sentimentNegative > 0)
      .map((c) => normalizeRow(c.fullName, c.sentimentPositive, c.sentimentNeutral, c.sentimentNegative));
  }, [filteredCandidates, aiIntel, rawSentiment, manualMetrics.sentiment]);

  const handleClearCachedPortraits = () => {
    setAutoPhotos({});
    if (typeof window !== 'undefined') {
      localStorage.removeItem('geotrexx_candidate_photos');
      localStorage.removeItem('geotrexx_candidate_photos_by_name');
    }
    onNotice('success', 'CLEARED CACHED PORTRAITS. CLICK ANY CANDIDATE CIRCLE TO UPLOAD.');
  };

  const handleAutoLocatePortraits = async () => {
    const missing = filteredCandidates.filter((c) => !c.photoUrl);
    if (missing.length === 0) {
      onNotice('success', 'ALL CANDIDATES ALREADY HAVE PORTRAITS LOADED.');
      return;
    }
    setLocatingPhotos(true);
    let foundCount = 0;
    const nextMap: Record<string, string> = { ...autoPhotos };
    for (const cand of missing) {
      try {
        const res = await fetch(`/api/consortium/locate-portrait?name=${encodeURIComponent(cand.fullName)}&org=${encodeURIComponent(activeElection?.organisation || "")}`);
        const data = await res.json();
        if (data?.dataUrl) {
          nextMap[cand.id] = data.dataUrl;
          foundCount++;
        }
      } catch {
        // skip if unavailable
      }
    }
    setAutoPhotos(nextMap);
    setLocatingPhotos(false);
    onNotice(
      foundCount > 0 ? 'success' : 'error',
      foundCount > 0
        ? `LOADED ${foundCount} CANDIDATE PORTRAIT(S) AUTOMATICALLY.`
        : 'NO EXACT MATCH FOUND. CLICK ANY CANDIDATE CIRCLE BELOW TO UPLOAD FROM YOUR PC.'
    );
  };

  const handleRunGeminiIntel = async () => {
    if (!activeElection) {
      onNotice('error', 'SELECT AN ELECTION FIRST BEFORE RUNNING CONSORTIUM ENGINE.');
      return;
    }
    try {
      setAiLoading(true);
      setAiError('');
      const res = await fetch('/api/consortium/intel', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          electionName: activeElection.name,
          organisation: activeElection.organisation,
          positions: positions.map((p) => ({
            office: p.title,
            candidates: candidates
              .filter((c) => c.positionId === p.id)
              .map((c) => ({
                name: c.fullName,
                sentimentPositive: c.sentimentPositive,
                sentimentNeutral: c.sentimentNeutral,
                sentimentNegative: c.sentimentNegative,
                socialMentions: c.socialMentions,
              })),
          })),
          polls,
          endorsements,
          sentimentSignals: fieldReports.slice(0, 20),
        }),
      });
      const rawText = await res.text();
      let data: any = null;
      try {
        data = JSON.parse(rawText);
      } catch {
        throw new Error('Consortium engine timed out. Please click Run Consortium Engine again.');
      }
      if (!res.ok) {
        throw new Error(data?.error || 'Consortium analysis engine temporarily unavailable.');
      }
      setAiIntel(data);
      if (typeof window !== 'undefined' && effectivePosId) {
        localStorage.setItem(`geotrexx_synced_intel_${effectivePosId}`, JSON.stringify(data));
      }

      // Sync API metrics into the Manual Editor state so every block reflects the live API immediately
      const syncedRegional: Record<string, { accra: number; ashanti: number; central: number }> = {};
      const syncedMomentum: Record<string, { w1: number; w2: number; w3: number; current: number }> = {};
      const syncedRadar: Record<string, Record<string, number>> = {};
      const syncedSentiment: Record<string, { positive: number; neutral: number; negative: number }> = {};

      filteredCandidates.forEach((c) => {
        const name = c.fullName;
        // Regional
        if (Array.isArray(data?.regionalBreakdown)) {
          const getReg = (rName: string) => {
            const row = data.regionalBreakdown.find((r: any) =>
              String(r.region || '').toLowerCase().includes(rName)
            );
            return findScoreByName(row?.scores, name) ?? 0;
          };
          syncedRegional[name] = {
            accra: Number(getReg('accra').toFixed(1)),
            ashanti: Number(getReg('ashanti').toFixed(1)),
            central: Number(getReg('central').toFixed(1)),
          };
        }
        // Momentum
        if (Array.isArray(data?.pollingMomentum) && data.pollingMomentum.length >= 4) {
          syncedMomentum[name] = {
            w1: Number((findScoreByName(data.pollingMomentum[0]?.scores, name) ?? 0).toFixed(1)),
            w2: Number((findScoreByName(data.pollingMomentum[1]?.scores, name) ?? 0).toFixed(1)),
            w3: Number((findScoreByName(data.pollingMomentum[2]?.scores, name) ?? 0).toFixed(1)),
            current: Number((findScoreByName(data.pollingMomentum[3]?.scores, name) ?? 0).toFixed(1)),
          };
        }
        // Radar
        if (Array.isArray(data?.radarProfiles)) {
          const prof = data.radarProfiles.find(
            (p: any) =>
              String(p.name || '').toLowerCase() === name.toLowerCase() ||
              name.toLowerCase().includes(String(p.name || '').toLowerCase())
          );
          if (prof) {
            syncedRadar[name] = {
              delegateSupport: Number(prof.delegateSupport) || 0,
              surveyPerformance: Number(prof.surveyPerformance) || 0,
              recognition: Number(prof.recognition) || 0,
              favourability: Number(prof.favourability) || 0,
              groundAppeal: Number(prof.groundAppeal) || 0,
              regionalReach: Number(prof.regionalReach) || 0,
              campaignMomentum: Number(prof.campaignMomentum) || 0,
            };
          }
        }
        // Sentiment
        if (Array.isArray(data?.candidateSentiments)) {
          const sen = data.candidateSentiments.find(
            (s: any) =>
              String(s.name || '').toLowerCase() === name.toLowerCase() ||
              name.toLowerCase().includes(String(s.name || '').toLowerCase())
          );
          if (sen) {
            syncedSentiment[name] = {
              positive: Math.round(Number(sen.positive) || 0),
              neutral: Math.round(Number(sen.neutral) || 0),
              negative: Math.round(Number(sen.negative) || 0),
            };
          }
        }
      });

      const mergedManual = {
        regional: syncedRegional,
        momentum: syncedMomentum,
        radar: syncedRadar,
        sentiment: syncedSentiment,
      };
      setManualMetrics(mergedManual);
      if (typeof window !== 'undefined' && effectivePosId) {
        localStorage.setItem(`geotrexx_manual_metrics_${effectivePosId}`, JSON.stringify(mergedManual));
      }

      onNotice('success', 'CONSORTIUM ENGINE SYNCHRONIZED ACROSS ALL CHARTS & METRICS.');
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Consortium engine busy. Try again shortly.';
      setAiError(msg);
      onNotice('error', msg);
    } finally {
      setAiLoading(false);
    }
  };

  const handleExportChartPng = async (ref: React.RefObject<HTMLDivElement | null>, chartId: string) => {
    if (!ref.current) return;
    try {
      setExportingId(chartId);
      const dataUrl = await toPng(ref.current, {
        cacheBust: true,
        pixelRatio: 2,
        backgroundColor: darkTheme ? '#08080A' : '#FFFFFF',
      });
      const link = document.createElement('a');
      const code = (activeElection?.code || 'geotrexx').toLowerCase().replace(/[^a-z0-9-]+/g, '-');
      link.download = `${code}-${chartId}-${darkTheme ? 'dark' : 'white'}.png`;
      link.href = dataUrl;
      link.click();
      onNotice('success', `EXPORTED HD GRAPHIC: ${code}-${chartId}.png`);
    } catch (err) {
      console.error('Chart PNG export error:', err);
      onNotice('error', 'Could not export chart PNG. Try again.');
    } finally {
      setExportingId(null);
    }
  };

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
      onNotice('success', `SAVED GEOTREXX INDEX MODEL WEIGHTS (${nextVersion}).`);
    } catch (err) {
      if (err instanceof Error && err.message.startsWith('{')) onFatalError(err);
      else onNotice('error', err instanceof Error ? err.message : 'Failed to save weights.');
    } finally {
      setSavingWeights(false);
    }
  };

  const electionLabel = activeElection
    ? `${activeElection.code} | ${activeElection.name}${activePosition ? ` | ${activePosition.title}` : ''}`
    : 'GEOTREXX CONSORTIUM VISUAL DESK';

  const weightTotal = activeWeights
    ? (Object.values(activeWeights) as number[]).reduce((a, b) => a + b, 0)
    : 0;

  return (
    <div className="space-y-8">
      {/* Broadcast Visual Controls + Party/Organisation Logo Customizer */}
      <div className="border-2 border-geotrexx-black p-4 bg-white space-y-4">
        <div className="flex flex-col xl:flex-row justify-between items-start xl:items-center gap-4">
          <div>
            <span className="text-[10px] font-mono font-bold uppercase tracking-widest text-[#C8102E] block">
              GEOTREXX Broadcast Visual Engine & Index {activeElection ? `(${activeElection.indexVersion})` : ''}
            </span>
            <h3 className="text-lg font-black uppercase font-sans">
              Custom Branded Charts, Portraits & Decision Desk
            </h3>
          </div>

          <div className="flex flex-wrap items-center gap-2 text-xs font-mono">
            {positions.length > 0 && (
              <select
                value={effectivePosId}
                onChange={(e) => setSelectedPosId(e.target.value)}
                className="border-2 border-geotrexx-black px-3 py-1.5 font-bold uppercase bg-white"
              >
                {positions.map((p) => (
                  <option key={p.id} value={p.id}>
                    Position: {p.title}
                  </option>
                ))}
              </select>
            )}

            <button
              type="button"
              onClick={() => setDarkTheme((prev) => !prev)}
              className={`px-3 py-1.5 border-2 border-geotrexx-black font-bold uppercase cursor-pointer transition-colors ${
                darkTheme ? 'bg-[#08080A] text-white' : 'bg-white text-geotrexx-black'
              }`}
            >
              Theme: {darkTheme ? 'Dark Broadcast' : 'Print White'}
            </button>

            <button
              type="button"
              onClick={() => setPaletteKey((prev) => (prev === 'civic' ? 'crimson' : 'civic'))}
              className="px-3 py-1.5 border-2 border-geotrexx-black bg-white text-geotrexx-black hover:bg-[#C8102E] hover:text-white font-bold uppercase cursor-pointer transition-colors"
            >
              Colors: {palette.label}
            </button>

            <button
              type="button"
              disabled={locatingPhotos || filteredCandidates.length === 0}
              onClick={handleAutoLocatePortraits}
              className="px-3 py-1.5 border-2 border-geotrexx-black bg-white text-geotrexx-black hover:bg-geotrexx-black hover:text-white font-bold uppercase cursor-pointer transition-colors disabled:opacity-50"
            >
              {locatingPhotos ? 'Finding Photos...' : 'Auto-Load Portraits'}
            </button>

            <button
              type="button"
              onClick={handleClearCachedPortraits}
              className="px-2.5 py-1.5 border-2 border-geotrexx-black bg-white text-geotrexx-black hover:bg-[#C8102E] hover:text-white hover:border-[#C8102E] font-bold uppercase cursor-pointer transition-colors"
              title="Remove wrong or cached candidate photos"
            >
              Clear Photos
            </button>

            <button
              type="button"
              disabled={aiLoading || !activeElection}
              onClick={handleRunGeminiIntel}
              className="px-4 py-1.5 bg-[#C8102E] text-white border-2 border-[#C8102E] hover:bg-geotrexx-black hover:border-geotrexx-black font-bold uppercase cursor-pointer transition-colors disabled:opacity-50"
            >
              {aiLoading ? 'Aggregating Data...' : 'Run Consortium Engine'}
            </button>

            <button
              type="button"
              onClick={() => setShowManualEditor((v) => !v)}
              className="px-3 py-1.5 border-2 border-geotrexx-black bg-white text-geotrexx-black hover:bg-geotrexx-black hover:text-white font-bold uppercase cursor-pointer transition-colors"
            >
              {showManualEditor ? 'Close Manual Editor' : 'Manual Metrics Editor'}
            </button>
          </div>
        </div>

        <ImageResourceLocator
          label="Party / Organisation Logo (Stamps onto EVERY exported chart PNG)"
          value={orgLogoUrl}
          onChange={setOrgLogoUrl}
          placeholder="Upload party/organisation logo from PC or paste image URL..."
        />

        {showManualEditor && filteredCandidates.length > 0 && (
          <div id="manual-metrics-editor" className="border-t-2 border-geotrexx-black pt-4 space-y-4">
            <div className="flex items-center justify-between">
              <span className="text-xs font-mono font-black uppercase text-[#C8102E]">
                Manual Metrics Override ({activePosition?.title || 'Active Position'}) ? Overrides All Charts Live
              </span>
              <button
                type="button"
                onClick={clearManualMetrics}
                className="px-2.5 py-1 border border-geotrexx-black text-[10px] font-mono font-bold uppercase hover:bg-[#C8102E] hover:text-white cursor-pointer"
              >
                Reset Manual Overrides
              </button>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-[11px] font-mono">
                <thead>
                  <tr className="border-b-2 border-geotrexx-black bg-gray-100 text-[10px] uppercase">
                    <th className="p-2">Candidate</th>
                    <th className="p-2">Accra %</th>
                    <th className="p-2">Ashanti %</th>
                    <th className="p-2">Central %</th>
                    <th className="p-2">W1 %</th>
                    <th className="p-2">W2 %</th>
                    <th className="p-2">W3 %</th>
                    <th className="p-2">Current %</th>
                    <th className="p-2">Pos %</th>
                    <th className="p-2">Neu %</th>
                    <th className="p-2">Neg %</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredCandidates.map((c) => {
                    const reg = (manualMetrics.regional[c.fullName] || {}) as Partial<{ accra: number; ashanti: number; central: number }>;
                    const mom = manualMetrics.momentum[c.fullName] || { w1: 0, w2: 0, w3: 0, current: 0 };
                    const sen = manualMetrics.sentiment[c.fullName] || { positive: 0, neutral: 0, negative: 0 };
                    return (
                      <tr key={c.id} className="border-b border-gray-200">
                        <td className="p-2 font-bold whitespace-nowrap">{c.fullName}</td>
                        {(['accra', 'ashanti', 'central'] as const).map((k) => (
                          <td key={k} className="p-1">
                            <input
                              type="number"
                              value={reg[k] ?? ''}
                              placeholder="Auto"
                              onChange={(e) => updateManualMetric('regional', c.fullName, k, e.target.value === '' ? undefined : parseFloat(e.target.value))}
                              className="w-14 border border-geotrexx-black px-1 py-0.5 text-xs"
                            />
                          </td>
                        ))}
                        {(['w1', 'w2', 'w3', 'current'] as const).map((k) => (
                          <td key={k} className="p-1">
                            <input
                              type="number"
                              value={mom[k] ?? ''}
                              onChange={(e) => updateManualMetric('momentum', c.fullName, k, parseFloat(e.target.value))}
                              className="w-14 border border-geotrexx-black px-1 py-0.5 text-xs"
                            />
                          </td>
                        ))}
                        {(['positive', 'neutral', 'negative'] as const).map((k) => (
                          <td key={k} className="p-1">
                            <input
                              type="number"
                              value={sen[k] ?? ''}
                              onChange={(e) => updateManualMetric('sentiment', c.fullName, k, parseFloat(e.target.value))}
                              className="w-14 border border-geotrexx-black px-1 py-0.5 text-xs"
                            />
                          </td>
                        ))}
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-[11px] font-mono">
                <thead>
                  <tr className="border-b-2 border-geotrexx-black bg-gray-100 text-[10px] uppercase">
                    <th className="p-2">7-Dim Radar Candidate</th>
                    {WEIGHT_LABELS.map((w) => (
                      <th key={w.key} className="p-2">{w.label}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {filteredCandidates.map((c) => {
                    const rad = manualMetrics.radar[c.fullName] || {};
                    return (
                      <tr key={c.id} className="border-b border-gray-200">
                        <td className="p-2 font-bold whitespace-nowrap">{c.fullName}</td>
                        {WEIGHT_LABELS.map((w) => (
                          <td key={w.key} className="p-1">
                            <input
                              type="number"
                              min={0}
                              max={100}
                              value={rad[w.key] ?? ''}
                              onChange={(e) => updateManualMetric('radar', c.fullName, w.key, parseFloat(e.target.value))}
                              className="w-14 border border-geotrexx-black px-1 py-0.5 text-xs"
                            />
                          </td>
                        ))}
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>

      {/* GEMINI AI ELECTORAL INTELLIGENCE OUTPUT CARD */}
      {(aiIntel || aiError) && (
        <ChartCardFrame
          chartId="consortium-decision-brief"
          kicker="GEOTREXX Consortium Decision Desk"
          title={aiIntel?.headline || 'GEOTREXX Electoral Projection Brief'}
          subtitle="Synthesized from live polls, endorsements, sentiment & field reports"
          darkTheme={darkTheme}
          electionLabel={electionLabel}
          orgLogoUrl={orgLogoUrl}
          cardCandidates={filteredCandidates}
          onExport={handleExportChartPng}
          exportingId={exportingId}
        >
          {aiError ? (
            <div className="p-4 border border-[#C8102E] text-xs font-mono text-[#C8102E]">
              {aiError}
            </div>
          ) : (
            <div className="space-y-4">
              {aiIntel?.executiveSummary && (
                <p className={`text-sm leading-relaxed ${darkTheme ? 'text-gray-200' : 'text-geotrexx-black'}`}>
                  {aiIntel.executiveSummary}
                </p>
              )}

              {aiIntel?.raceForecasts && aiIntel.raceForecasts.length > 0 && (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  {aiIntel.raceForecasts.map((rf, idx) => (
                    <div
                      key={idx}
                      className={`p-3 border ${
                        darkTheme ? 'border-white/20 bg-white/5' : 'border-geotrexx-black bg-gray-50'
                      }`}
                    >
                      <div className="flex justify-between items-center mb-1">
                        <span className="text-xs font-mono font-bold uppercase text-[#C8102E]">
                          {rf.office}
                        </span>
                        <span className="text-[10px] font-mono font-bold px-2 py-0.5 bg-[#C8102E] text-white uppercase">
                          {rf.riskLevel} | {rf.winProbability}%
                        </span>
                      </div>
                      <p className="text-sm font-black uppercase">{rf.projectedLeader}</p>
                      <p className={`text-xs mt-1 ${darkTheme ? 'text-gray-300' : 'text-gray-700'}`}>
                        {rf.keyDriver}
                      </p>
                    </div>
                  ))}
                </div>
              )}

              {aiIntel?.methodologyNote && (
                <p className="text-[10px] font-mono uppercase opacity-70">
                  MODEL NOTE: {aiIntel.methodologyNote}
                </p>
              )}
            </div>
          )}
        </ChartCardFrame>
      )}

      {/* Row 1: Candidate Vote Share Vertical Bars + Sentiment/Share Donut */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7">
          <ChartCardFrame
            chartId="candidate-vote-share-bar"
            kicker="Candidate Standing"
            title={
              barMetric === 'voteShare'
                ? 'Projected Vote Share by Candidate (%)'
                : barMetric === 'geotrexxIndex'
                  ? 'GEOTREXX Index Composite Score (0-100)'
                  : 'Index vs Verified Poll & Ground Appeal'
            }
            subtitle="Live candidate standings from active election"
            darkTheme={darkTheme}
            electionLabel={electionLabel}
            orgLogoUrl={orgLogoUrl}
            cardCandidates={filteredCandidates}
            onExport={handleExportChartPng}
            exportingId={exportingId}
            headerRight={
              <select
                value={barMetric}
                onChange={(e) => setBarMetric(e.target.value as 'voteShare' | 'geotrexxIndex' | 'compare')}
                className="bg-black text-white border border-white/30 px-1.5 py-0.5 text-[9px] font-mono uppercase"
              >
                <option value="voteShare">Vote Share %</option>
                <option value="geotrexxIndex">Index Score</option>
                <option value="compare">3-Metric Compare</option>
              </select>
            }
          >
            {barChartData.length === 0 ? (
              <p className="text-xs font-mono opacity-60 py-16 text-center">
                No candidates registered for this position yet. Add candidates in Tab 2.
              </p>
            ) : (
              <div className="h-96 w-full min-w-0">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={barChartData} margin={{ top: 24, right: 16, left: -6, bottom: 34 }} barCategoryGap="22%">
                    <CartesianGrid vertical={false} strokeDasharray="3 4" stroke={gridStroke} />
                    <XAxis dataKey="name" interval={0} axisLine={false} tickLine={false} tick={(props: any) => <WrappedAxisTick {...props} fill={axisTickColor} />} />
                    <YAxis axisLine={false} tickLine={false} tick={{ fontSize: 11, fill: yTickColor }} tickFormatter={(v) => (barMetric === 'voteShare' ? `${v}%` : `${v}`)} />
                    <Tooltip cursor={{ fill: darkTheme ? 'rgba(255,255,255,0.05)' : 'rgba(0,0,0,0.04)' }} contentStyle={tooltipStyle} />
                    {barMetric === 'compare' && <Legend iconType="circle" wrapperStyle={{ fontSize: 11, paddingTop: 10, color: axisTickColor }} />}
                    {barMetric === 'voteShare' && (
                      <Bar isAnimationActive={false} cursor="pointer" onClick={openManualEditorFromChart} dataKey="voteShare" name="Vote Share %" fill={palette.primary} radius={[8, 8, 2, 2]} maxBarSize={84}>
                        <LabelList dataKey="voteShare" position="top" formatter={(v: any) => `${v}%`} style={{ fill: axisTickColor, fontSize: 11, fontWeight: 800, fontFamily: 'monospace' }} />
                      </Bar>
                    )}
                    {barMetric === 'geotrexxIndex' && <Bar isAnimationActive={false} cursor="pointer" onClick={openManualEditorFromChart} dataKey="geotrexxIndex" name="GEOTREXX Index" fill={palette.primary} radius={[8, 8, 2, 2]} maxBarSize={96} />}
                    {barMetric === 'compare' && (
                      <>
                        <Bar isAnimationActive={false} cursor="pointer" onClick={openManualEditorFromChart} dataKey="geotrexxIndex" name="GEOTREXX Index" fill={palette.series[0]} radius={[6, 6, 0, 0]} />
                        <Bar isAnimationActive={false} cursor="pointer" onClick={openManualEditorFromChart} dataKey="verifiedPoll" name="Verified Poll %" fill={palette.series[1]} radius={[6, 6, 0, 0]} />
                        <Bar isAnimationActive={false} cursor="pointer" onClick={openManualEditorFromChart} dataKey="groundAppeal" name="Ground Appeal" fill={palette.series[2]} radius={[6, 6, 0, 0]} />
                      </>
                    )}
                  </BarChart>
                </ResponsiveContainer>
              </div>
            )}
          </ChartCardFrame>
        </div>

        <div className="lg:col-span-5">
          <ChartCardFrame
            chartId={`consortium-${donutMode}-donut`}
            kicker={donutMode === 'sentiment' ? 'Public Sentiment Mix' : 'Vote Share Distribution'}
            title={donutMode === 'sentiment' ? 'Electoral Sentiment Breakdown' : 'Candidate Share Proportion'}
            subtitle={donutMode === 'sentiment' ? 'Aggregated from candidate sentiment scores' : 'Relative share among tracked contenders'}
            darkTheme={darkTheme}
            electionLabel={electionLabel}
            orgLogoUrl={orgLogoUrl}
            cardCandidates={filteredCandidates}
            onExport={handleExportChartPng}
            exportingId={exportingId}
            headerRight={
              <button
                type="button"
                onClick={() => setDonutMode((m) => (m === 'sentiment' ? 'share' : 'sentiment'))}
                className="bg-black text-white border border-white/30 px-2 py-0.5 text-[9px] font-mono uppercase cursor-pointer"
              >
                {donutMode === 'sentiment' ? 'Switch: Share' : 'Switch: Sentiment'}
              </button>
            }
          >
            {donutData.length === 0 ? (
              <p className="text-xs font-mono opacity-60 py-16 text-center">
                No sentiment scores logged yet. Add candidate sentiment in Tab 2 or switch to Share.
              </p>
            ) : (
              <div className="relative h-72 w-full min-w-0">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie isAnimationActive={false} cursor="pointer" onClick={openManualEditorFromChart} data={donutData}
                      dataKey="value"
                      nameKey="name"
                      cx="50%"
                      cy="46%"
                      innerRadius="54%"
                      outerRadius="82%"
                      paddingAngle={1.5}
                      stroke={darkTheme ? '#1F2937' : '#FFFFFF'}
                      strokeWidth={2.5}
                      startAngle={90}
                      endAngle={-270}
                    >
                      {donutData.map((entry, idx) => (
                        <Cell key={`cell-${idx}`} fill={entry.color} />
                      ))}
                    </Pie>
                    <Tooltip contentStyle={tooltipStyle} />
                    <Legend iconType="circle" verticalAlign="bottom" wrapperStyle={{ fontSize: 12, paddingTop: 6, color: axisTickColor }} />
                  </PieChart>
                </ResponsiveContainer>

                <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center pb-7">
                  <span className="text-[9px] font-mono uppercase tracking-widest text-[#C8102E] font-bold">
                    {donutCenterLabel}
                  </span>
                  <span className={`text-2xl font-mono font-black ${darkTheme ? 'text-white' : 'text-geotrexx-black'}`}>
                    {donutCenterValue}
                  </span>
                </div>
              </div>
            )}
          </ChartCardFrame>
        </div>
      </div>

      {/* Row 2: Regional Grouped Bars + Polling Momentum Area */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <ChartCardFrame
          chartId="regional-head-to-head"
          kicker="Regional Battlegrounds"
          title="Regional Head-to-Head Comparison"
          subtitle="Live field reports grouped by region"
          darkTheme={darkTheme}
          electionLabel={electionLabel}
          orgLogoUrl={orgLogoUrl}
          cardCandidates={filteredCandidates}
          onExport={handleExportChartPng}
          exportingId={exportingId}
        >
          {regionalChartData.length === 0 ? (
            <p className="text-xs font-mono opacity-60 py-16 text-center">
              Log field reports in Tab 4 to populate regional battleground bars with real candidates.
            </p>
          ) : (
            <div className="h-72 w-full min-w-0">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={regionalChartData} margin={{ top: 12, right: 12, left: -12, bottom: 6 }} barGap={4} barCategoryGap="18%">
                  <CartesianGrid vertical={false} strokeDasharray="3 4" stroke={gridStroke} />
                  <XAxis dataKey="region" axisLine={false} tickLine={false} tick={{ fontSize: 11, fill: axisTickColor, fontWeight: 600 }} dy={6} />
                  <YAxis axisLine={false} tickLine={false} tick={{ fontSize: 11, fill: yTickColor }} />
                  <Tooltip cursor={{ fill: darkTheme ? 'rgba(255,255,255,0.05)' : 'rgba(0,0,0,0.04)' }} contentStyle={tooltipStyle} />
                  <Legend iconType="circle" wrapperStyle={{ fontSize: 12, paddingTop: 10, color: axisTickColor }} />
                  {regionalKeys.map((key, idx) => (
                    <Bar isAnimationActive={false} cursor="pointer" onClick={openManualEditorFromChart} key={key} dataKey={key} name={key} fill={palette.series[idx % palette.series.length]} radius={[7, 7, 2, 2]} />
                  ))}
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </ChartCardFrame>

        <ChartCardFrame
          chartId="polling-momentum-trend"
          kicker="Longitudinal Tracking"
          title="Polling Momentum & Trajectory Over Time"
          subtitle="Tracks shifts across sequential verified polling waves"
          darkTheme={darkTheme}
          electionLabel={electionLabel}
          orgLogoUrl={orgLogoUrl}
          cardCandidates={filteredCandidates}
          onExport={handleExportChartPng}
          exportingId={exportingId}
        >
          {trendData.length === 0 ? (
            <p className="text-xs font-mono opacity-60 py-16 text-center">
              Add at least 2 dated polls in Tab 3 to chart historical momentum for your real candidates.
            </p>
          ) : (
            <div className="h-72 w-full min-w-0">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={trendData} margin={{ top: 12, right: 16, left: -10, bottom: 6 }}>
                  <defs>
                    {trendKeys.map((key, idx) => (
                      <linearGradient key={key} id={`grad-${idx}`} x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor={palette.series[idx % palette.series.length]} stopOpacity={0.35} />
                        <stop offset="95%" stopColor={palette.series[idx % palette.series.length]} stopOpacity={0.02} />
                      </linearGradient>
                    ))}
                  </defs>
                  <CartesianGrid vertical={false} strokeDasharray="3 4" stroke={gridStroke} />
                  <XAxis dataKey="date" axisLine={false} tickLine={false} tick={{ fontSize: 11, fill: axisTickColor }} dy={6} />
                  <YAxis axisLine={false} tickLine={false} tick={{ fontSize: 11, fill: yTickColor }} tickFormatter={(v) => `${v}%`} />
                  <Tooltip contentStyle={tooltipStyle} />
                  <Legend iconType="circle" wrapperStyle={{ fontSize: 11, paddingTop: 10, color: axisTickColor }} />
                  {trendKeys.map((key, idx) => (
                    <Area
                      key={key}
                      type="monotone"
                      dataKey={key}
                      name={key}
                      stroke={palette.series[idx % palette.series.length]}
                      strokeWidth={2.5}
                      fill={`url(#grad-${idx})`}
                      activeDot={{ r: 5 }}
                    />
                  ))}
                </AreaChart>
              </ResponsiveContainer>
            </div>
          )}
        </ChartCardFrame>
      </div>

      {/* Row 3: 7-Dimension Radar + Stacked Candidate Sentiment */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <ChartCardFrame
          chartId="candidate-radar-profile"
          kicker="Multi-Variable Profile"
          title="7-Dimension GEOTREXX Index Radar"
          subtitle="Delegate, Poll, Recognition, Favourability, Ground, Reach & Momentum"
          darkTheme={darkTheme}
          electionLabel={electionLabel}
          orgLogoUrl={orgLogoUrl}
          cardCandidates={filteredCandidates}
          onExport={handleExportChartPng}
          exportingId={exportingId}
        >
          {radarData.length === 0 ? (
            <p className="text-xs font-mono opacity-60 py-16 text-center">No candidate metrics available yet.</p>
          ) : (
            <div className="h-72 w-full min-w-0">
              <ResponsiveContainer width="100%" height="100%">
                <RadarChart data={radarData} cx="50%" cy="48%" outerRadius="72%">
                  <PolarGrid stroke={darkTheme ? 'rgba(255,255,255,0.16)' : '#D1D5DB'} />
                  <PolarAngleAxis dataKey="dimension" tick={{ fontSize: 10, fill: axisTickColor }} />
                  <PolarRadiusAxis domain={[0, 100]} tick={{ fontSize: 9, fill: yTickColor }} axisLine={false} />
                  <Tooltip contentStyle={tooltipStyle} />
                  {radarKeys.map((key, idx) => (
                    <Radar isAnimationActive={false} cursor="pointer" onClick={openManualEditorFromChart} key={key}
                      name={key}
                      dataKey={key}
                      stroke={palette.series[idx % palette.series.length]}
                      strokeWidth={2}
                      fill={palette.series[idx % palette.series.length]}
                      fillOpacity={0.22}
                    />
                  ))}
                  <Legend iconType="circle" wrapperStyle={{ fontSize: 11, color: axisTickColor }} />
                </RadarChart>
              </ResponsiveContainer>
            </div>
          )}
        </ChartCardFrame>

        <ChartCardFrame
          chartId="candidate-sentiment-stacked"
          kicker="Media & Social Tone"
          title="Candidate Sentiment Comparison (Stacked %)"
          subtitle="Positive vs Neutral vs Negative share across contenders"
          darkTheme={darkTheme}
          electionLabel={electionLabel}
          orgLogoUrl={orgLogoUrl}
          cardCandidates={filteredCandidates}
          onExport={handleExportChartPng}
          exportingId={exportingId}
        >
          {stackedSentimentData.length === 0 ? (
            <p className="text-xs font-mono opacity-60 py-16 text-center">
              No social sentiment records yet. Add sentiment % for candidates in Tab 2.
            </p>
          ) : (
            <div className="h-72 w-full min-w-0">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={stackedSentimentData} margin={{ top: 12, right: 12, left: -12, bottom: 32 }} barCategoryGap="24%">
                  <CartesianGrid vertical={false} strokeDasharray="3 4" stroke={gridStroke} />
                  <XAxis dataKey="name" interval={0} axisLine={false} tickLine={false} tick={(props: any) => <WrappedAxisTick {...props} fill={axisTickColor} />} />
                  <YAxis domain={[0, 100]} axisLine={false} tickLine={false} tick={{ fontSize: 11, fill: yTickColor }} tickFormatter={(v) => `${v}%`} />
                  <Tooltip contentStyle={tooltipStyle} />
                  <Legend iconType="circle" wrapperStyle={{ fontSize: 11, paddingTop: 10, color: axisTickColor }} />
                  <Bar isAnimationActive={false} cursor="pointer" onClick={openManualEditorFromChart} dataKey="positive" stackId="s" name="Positive %" fill={palette.sentiment.positive} />
                  <Bar isAnimationActive={false} cursor="pointer" onClick={openManualEditorFromChart} dataKey="neutral" stackId="s" name="Neutral %" fill={palette.sentiment.neutral} />
                  <Bar isAnimationActive={false} cursor="pointer" onClick={openManualEditorFromChart} dataKey="negative" stackId="s" name="Negative %" fill={palette.sentiment.negative} radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </ChartCardFrame>
      </div>

      {/* GEOTREXX Index Weight Simulator & Leaderboard */}
      {activeElection && activeWeights && (
        <div className="border-2 border-geotrexx-black p-5 bg-white">
          <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center border-b border-geotrexx-black pb-3 mb-4 gap-2">
            <div>
              <span className="text-[10px] font-mono font-bold uppercase text-[#C8102E]">
                Configurable Index Weighting | Missing Data Excluded & Transparently Re-Normalized
              </span>
              <p className="text-xs font-mono">
                Active Weight Sum: <strong>{weightTotal}</strong> (Independent analytical model, not an official election result.)
              </p>
            </div>
            <button
              type="button"
              disabled={savingWeights || isLocked || !user}
              onClick={handleSaveWeights}
              className="px-4 py-1.5 bg-geotrexx-black text-white text-xs font-mono font-bold uppercase hover:bg-[#C8102E] cursor-pointer disabled:opacity-40"
            >
              {savingWeights ? 'Saving...' : 'Save Weights to Election'}
            </button>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-3 mb-6">
            {WEIGHT_LABELS.map((dim) => (
              <div key={dim.key} className="border border-geotrexx-black p-2">
                <label className="block text-[9px] font-mono font-bold uppercase mb-1">{dim.label}</label>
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

          {indexResults.length === 0 ? (
            <p className="text-xs font-mono text-gray-600">
              No candidates registered for this position yet. Add candidates in Tab 2 to compute live GEOTREXX Index scores.
            </p>
          ) : (
            <div className="space-y-4">
              {indexResults.map((res) => (
                <div key={res.candidate.id} className="border-2 border-geotrexx-black p-4 bg-white">
                  <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-2 border-b border-gray-300 pb-2 mb-3">
                    <div>
                      <h4 className="text-base font-black uppercase">{res.candidate.fullName}</h4>
                      <p className="text-[10px] font-mono uppercase">
                        Data Completeness: <strong>{res.dataCompletenessPct}%</strong> | Confidence:{' '}
                        <strong className={res.confidenceTier === 'INSUFFICIENT' ? 'text-[#C8102E]' : 'text-geotrexx-black'}>
                          {res.confidenceTier}
                        </strong>{' '}
                        | Confirmed Endorsements: {res.confirmedEndorsements} (Reported: {res.reportedEndorsements})
                      </p>
                    </div>
                    <div className="text-right">
                      <span className="text-[10px] font-mono uppercase block text-[#C8102E] font-bold">GEOTREXX INDEX</span>
                      <span className="text-2xl font-mono font-black">
                        {res.indexScore !== null ? `${res.indexScore.toFixed(1)} / 100` : 'INSUFFICIENT'}
                      </span>
                    </div>
                  </div>

                  <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-2 text-[10px] font-mono">
                    {res.dimensions.map((d) => (
                      <div key={d.key} className="border border-gray-300 p-2">
                        <span className="block font-bold uppercase truncate">{d.label}</span>
                        <span className="block text-sm font-black mt-0.5">{d.rawScore !== null ? `${d.rawScore}` : 'N/A'}</span>
                        <span className="block text-[9px] text-gray-600">Cfg {d.configuredWeight} -&gt; Eff {d.effectiveWeight}%</span>
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Sufficiency-Gated Election Forecast + Composed Projection Chart */}
      <div className="border-2 border-geotrexx-black border-l-[10px] border-l-geotrexx-black p-5 bg-white">
        <div className="flex flex-col md:flex-row justify-between items-start md:items-center border-b border-geotrexx-black pb-3 mb-4 gap-3">
          <div>
            <span className="text-[10px] font-mono font-bold uppercase tracking-widest text-[#C8102E] block">
              Election Forecasting & Scenario Modelling (Sufficiency-Gated)
            </span>
            <h3 className="text-lg font-black uppercase font-sans">{forecast.modelName}</h3>
            <p className="text-[11px] font-mono">
              Data Cut-Off: {forecast.dataCutoff} | Verified Polls: {forecast.verifiedPollCount} | Verified Field Reports: {forecast.verifiedFieldCount} | Total n = {forecast.totalRespondents.toLocaleString()}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3 text-xs font-mono">
            <select
              value={undecidedMode}
              onChange={(e) => setUndecidedMode(e.target.value as 'proportional' | 'challenger_heavy' | 'leader_heavy')}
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
          <div className="border-2 border-[#C8102E] p-4 bg-white">
            <span className="text-xs font-mono font-black uppercase text-[#C8102E] block mb-1">
              INSUFFICIENT VERIFIED EVIDENCE - FORECAST WITHHELD
            </span>
            <p className="text-xs font-mono text-geotrexx-black">{forecast.reasonIfInsufficient}</p>
          </div>
        ) : (
          <div className="space-y-6">
            <ChartCardFrame
              chartId="forecast-projection-bands"
              kicker="Scenario Projection"
              title="Projected Share vs Baseline & Upper Confidence Bound"
              subtitle={`Undecided: ${undecidedMode.replace(/_/g, ' ')} | Margin: +/-${forecast.uncertaintyMarginPct}%`}
              darkTheme={darkTheme}
              electionLabel={electionLabel}
              orgLogoUrl={orgLogoUrl}
              cardCandidates={filteredCandidates}
              onExport={handleExportChartPng}
              exportingId={exportingId}
            >
              <div className="h-64 w-full min-w-0">
                <ResponsiveContainer width="100%" height="100%">
                  <ComposedChart
                    data={forecast.candidates.map((c) => ({
                      name: c.fullName,
                      baseline: Number(c.baselineSharePct.toFixed(1)),
                      projected: Number(c.projectedSharePct.toFixed(1)),
                      upper: Number(c.upperBoundPct.toFixed(1)),
                    }))}
                    margin={{ top: 10, right: 16, left: -10, bottom: 6 }}
                  >
                    <CartesianGrid vertical={false} strokeDasharray="3 4" stroke={gridStroke} />
                    <XAxis dataKey="name" axisLine={false} tickLine={false} tick={{ fontSize: 11, fill: axisTickColor }} />
                    <YAxis axisLine={false} tickLine={false} tick={{ fontSize: 11, fill: yTickColor }} tickFormatter={(v) => `${v}%`} />
                    <Tooltip contentStyle={tooltipStyle} />
                    <Legend iconType="circle" wrapperStyle={{ fontSize: 11, color: axisTickColor }} />
                    <Bar isAnimationActive={false} cursor="pointer" onClick={openManualEditorFromChart} dataKey="baseline" name="Baseline %" fill={palette.series[1]} radius={[6, 6, 0, 0]} />
                    <Bar isAnimationActive={false} cursor="pointer" onClick={openManualEditorFromChart} dataKey="projected" name="Projected %" fill={palette.series[0]} radius={[6, 6, 0, 0]} />
                    <Line isAnimationActive={false} cursor="pointer" onClick={openManualEditorFromChart} type="monotone" dataKey="upper" name="Upper Bound %" stroke="#C8102E" strokeWidth={2.5} dot={{ r: 4 }} />
                  </ComposedChart>
                </ResponsiveContainer>
              </div>
            </ChartCardFrame>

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
                      <td className={`py-2 pr-3 font-black ${idx === 0 ? 'text-[#C8102E]' : 'text-geotrexx-black'}`}>
                        {c.projectedSharePct.toFixed(1)}%
                      </td>
                      <td className="py-2 pr-3">
                        {c.lowerBoundPct.toFixed(1)}% - {c.upperBoundPct.toFixed(1)}%
                      </td>
                      <td className="py-2 pr-3">
                        {c.officialResultPct !== null ? `${c.officialResultPct.toFixed(1)}%` : 'Pending'}
                      </td>
                      <td className="py-2">
                        {c.varianceFromOfficial !== null
                          ? `${c.varianceFromOfficial > 0 ? '+' : ''}${c.varianceFromOfficial.toFixed(1)} pts`
                          : '-'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>

      {/* Regional Enumerator Coverage Table */}
      <div className="border-2 border-geotrexx-black p-5 bg-white">
        <span className="text-[10px] font-mono font-bold uppercase text-[#C8102E] block">
          Verified Enumerator Coverage Table
        </span>
        <h4 className="text-sm font-black uppercase mb-3">Regional & Constituency Ground Matrix</h4>
        {regionalMatrix.length === 0 ? (
          <p className="text-xs font-mono text-gray-600">
            Log verified field reports in Tab 4 to populate the full regional coverage breakdown.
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
                        .join(' | ')}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};
