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

const PALETTES = {
  civic: {
    label: 'Broadcast Civic',
    primary: '#1E56A0',
    secondary: '#388E3C',
    tertiary: '#B84A1A',
    quaternary: '#D97706',
    neutral: '#64748B',
    series: ['#1E56A0', '#388E3C', '#B84A1A', '#D97706', '#7C3AED'],
    sentiment: { positive: '#1E56A0', neutral: '#388E3C', negative: '#B84A1A' },
  },
  crimson: {
    label: 'GEOTREXX Crimson',
    primary: '#C8102E',
    secondary: '#E5E7EB',
    tertiary: '#6B7280',
    quaternary: '#F59E0B',
    neutral: '#9CA3AF',
    series: ['#C8102E', '#1E56A0', '#388E3C', '#D97706', '#6B7280'],
    sentiment: { positive: '#16A34A', neutral: '#6B7280', negative: '#C8102E' },
  },
};

const SAMPLE_VOTE_SHARE = [
  { name: 'Candidate A', fullName: 'Candidate A', voteShare: 42.4, geotrexxIndex: 74.2, verifiedPoll: 42.4, groundAppeal: 68.5 },
  { name: 'Candidate B', fullName: 'Candidate B', voteShare: 34.1, geotrexxIndex: 63.8, verifiedPoll: 34.1, groundAppeal: 61.0 },
  { name: 'Candidate C', fullName: 'Candidate C', voteShare: 23.5, geotrexxIndex: 49.5, verifiedPoll: 23.5, groundAppeal: 44.2 },
];

const SAMPLE_REGIONAL = [
  { region: 'Greater Accra', 'Candidate A': 48, 'Candidate B': 39 },
  { region: 'Ashanti', 'Candidate A': 36, 'Candidate B': 53 },
  { region: 'Central', 'Candidate A': 44, 'Candidate B': 41 },
  { region: 'Eastern', 'Candidate A': 51, 'Candidate B': 35 },
];

const SAMPLE_TREND = [
  { date: 'Wave 1 (Aug)', 'Candidate A': 38.0, 'Candidate B': 35.5, 'Candidate C': 19.2 },
  { date: 'Wave 2 (Sep)', 'Candidate A': 40.2, 'Candidate B': 34.8, 'Candidate C': 20.5 },
  { date: 'Wave 3 (Oct)', 'Candidate A': 41.5, 'Candidate B': 34.4, 'Candidate C': 22.1 },
  { date: 'Wave 4 (Nov)', 'Candidate A': 42.4, 'Candidate B': 34.1, 'Candidate C': 23.5 },
];

const SAMPLE_SENTIMENT = [
  { name: 'Negative', value: 18, key: 'negative' },
  { name: 'Neutral', value: 28, key: 'neutral' },
  { name: 'Positive', value: 54, key: 'positive' },
];

const SAMPLE_STACKED_SENTIMENT = [
  { name: 'Candidate A', positive: 58, neutral: 26, negative: 16 },
  { name: 'Candidate B', positive: 49, neutral: 30, negative: 21 },
  { name: 'Candidate C', positive: 41, neutral: 34, negative: 25 },
];

const SAMPLE_RADAR = [
  { dimension: 'Delegate Support', 'Candidate A': 76, 'Candidate B': 64, 'Candidate C': 48 },
  { dimension: 'Verified Poll Share', 'Candidate A': 68, 'Candidate B': 55, 'Candidate C': 42 },
  { dimension: 'Recognition', 'Candidate A': 88, 'Candidate B': 81, 'Candidate C': 65 },
  { dimension: 'Favourability', 'Candidate A': 72, 'Candidate B': 67, 'Candidate C': 54 },
  { dimension: 'Ground Appeal', 'Candidate A': 69, 'Candidate B': 62, 'Candidate C': 46 },
  { dimension: 'Regional Reach', 'Candidate A': 82, 'Candidate B': 74, 'Candidate C': 52 },
  { dimension: 'Campaign Momentum', 'Candidate A': 79, 'Candidate B': 60, 'Candidate C': 58 },
];

interface ChartCardFrameProps {
  chartId: string;
  kicker: string;
  title: string;
  subtitle?: string;
  darkTheme: boolean;
  electionLabel: string;
  isDemo: boolean;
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
  isDemo,
  onExport,
  exportingId,
  children,
  headerRight,
}) => {
  const cardRef = useRef<HTMLDivElement>(null);

  return (
    <div className="flex flex-col">
      {/* External Export Bar (Excluded from PNG capture) */}
      <div className="flex items-center justify-between bg-geotrexx-black text-white px-3 py-1.5 text-[10px] font-mono uppercase tracking-wider">
        <span className="truncate pr-2">
          {kicker} {isDemo ? '• PREVIEW DATA' : '• LIVE DB'}
        </span>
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

      {/* Exportable Graphic Container with Layered GEOTREXX Logo Seal & Watermark */}
      <div
        ref={cardRef}
        className={`relative overflow-hidden border-2 border-t-0 p-5 sm:p-6 ${
          darkTheme
            ? 'bg-[#08080A] text-white border-[#1F2937]'
            : 'bg-white text-geotrexx-black border-geotrexx-black'
        }`}
      >
        {/* Top Crimson Editorial Accent Bar */}
        <div className="absolute top-0 left-0 right-0 h-1 bg-[#C8102E]" />

        {/* Subtle Layered Center Watermark */}
        <div
          aria-hidden="true"
          className="pointer-events-none select-none absolute inset-0 flex items-center justify-center z-0"
        >
          <img
            src="/geotrexx-logo.png"
            alt=""
            className={`w-48 h-48 object-contain rounded-full ${
              darkTheme ? 'opacity-[0.06] grayscale' : 'opacity-[0.05] grayscale'
            }`}
          />
        </div>

        {/* Branded Header with Concentric Layered Logo Seal */}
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

        {/* Main Chart Stage */}
        <div className="relative z-10">{children}</div>

        {/* Layered Branded Footer */}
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

  // Broadcast Visual Controls
  const [darkTheme, setDarkTheme] = useState<boolean>(true);
  const [paletteKey, setPaletteKey] = useState<'civic' | 'crimson'>('civic');
  const [useDemoWhenEmpty, setUseDemoWhenEmpty] = useState<boolean>(true);
  const [donutMode, setDonutMode] = useState<'sentiment' | 'share'>('sentiment');
  const [barMetric, setBarMetric] = useState<'voteShare' | 'geotrexxIndex' | 'compare'>('voteShare');
  const [exportingId, setExportingId] = useState<string | null>(null);

  useEffect(() => {
    if (activeElection) {
      setSimWeights(activeElection.indexWeights);
    }
  }, [activeElection?.id]);

  const palette = PALETTES[paletteKey];
  const axisTickColor = darkTheme ? '#E5E7EB' : '#0A0A0A';
  const yTickColor = darkTheme ? '#9CA3AF' : '#374151';
  const gridStroke = darkTheme ? 'rgba(255,255,255,0.10)' : '#E5E7EB';
  const tooltipStyle = darkTheme
    ? {
        backgroundColor: '#111827',
        border: '1px solid #374151',
        color: '#FFFFFF',
        fontSize: 11,
        fontFamily: 'monospace',
      }
    : {
        backgroundColor: '#FFFFFF',
        border: '1px solid #0A0A0A',
        color: '#0A0A0A',
        fontSize: 11,
        fontFamily: 'monospace',
      };

  const effectivePosId = selectedPosId || positions[0]?.id || '';
  const activePosition = positions.find((p) => p.id === effectivePosId) || null;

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

  // 1. Vote Share / Index Vertical Bar Data (Cue 3)
  const liveBarData = useMemo(() => {
    return indexResults.map((r) => {
      const forecastMatch = forecast.candidates.find((fc) => fc.candidateId === r.candidate.id);
      const primaryPct =
        r.verifiedPollAvg ??
        forecastMatch?.projectedSharePct ??
        r.indexScore ??
        0;
      return {
        name: r.candidate.fullName.split(' ').slice(-1)[0] || r.candidate.fullName,
        fullName: r.candidate.fullName,
        voteShare: Number(primaryPct.toFixed(1)),
        geotrexxIndex: Number((r.indexScore ?? 0).toFixed(1)),
        verifiedPoll: Number((r.verifiedPollAvg ?? 0).toFixed(1)),
        groundAppeal: Number((r.verifiedGroundAvg ?? 0).toFixed(1)),
      };
    });
  }, [indexResults, forecast]);

  const barChartIsDemo = liveBarData.length === 0 && useDemoWhenEmpty;
  const barChartData = barChartIsDemo ? SAMPLE_VOTE_SHARE : liveBarData;

  // 2. Regional Head-to-Head Grouped Bar Data (Cue 1)
  const { regionalChartData, regionalKeys, regionalIsDemo } = useMemo(() => {
    if (regionalMatrix.length > 0) {
      const candTotals: Record<string, number> = {};
      regionalMatrix.forEach((row) => {
        Object.entries(row.scoresByCandidate).forEach(([cName, val]) => {
          candTotals[cName] = (candTotals[cName] || 0) + val;
        });
      });
      const topKeys = Object.entries(candTotals)
        .sort((a, b) => b[1] - a[1])
        .slice(0, 3)
        .map(([k]) => k);

      const rows = regionalMatrix.map((row) => {
        const entry: Record<string, string | number> = { region: row.region };
        topKeys.forEach((k) => {
          entry[k] = Number((row.scoresByCandidate[k] ?? 0).toFixed(1));
        });
        return entry;
      });
      return { regionalChartData: rows, regionalKeys: topKeys, regionalIsDemo: false };
    }

    if (useDemoWhenEmpty) {
      return {
        regionalChartData: SAMPLE_REGIONAL,
        regionalKeys: ['Candidate A', 'Candidate B'],
        regionalIsDemo: true,
      };
    }

    return { regionalChartData: [], regionalKeys: [], regionalIsDemo: false };
  }, [regionalMatrix, useDemoWhenEmpty]);

  // 3. Sentiment & Share Donut Data (Cue 2)
  const { donutData, donutIsDemo, donutCenterLabel, donutCenterValue } = useMemo(() => {
    if (donutMode === 'share') {
      const source = barChartData;
      const total = source.reduce((acc, item) => acc + (item.voteShare || 0), 0);
      const leader = source[0];
      return {
        donutData: source.map((item, idx) => ({
          name: item.fullName || item.name,
          value: item.voteShare || 0,
          color: palette.series[idx % palette.series.length],
        })),
        donutIsDemo: barChartIsDemo,
        donutCenterLabel: leader ? leader.name : 'SHARE',
        donutCenterValue: leader ? `${leader.voteShare.toFixed(1)}%` : `${total.toFixed(0)}%`,
      };
    }

    // Aggregate Sentiment across filtered candidates
    const withSentiment = filteredCandidates.filter(
      (c) => c.sentimentPositive > 0 || c.sentimentNegative > 0 || c.sentimentNeutral > 0
    );

    if (withSentiment.length > 0) {
      const pos = Math.round(
        withSentiment.reduce((s, c) => s + c.sentimentPositive, 0) / withSentiment.length
      );
      const neu = Math.round(
        withSentiment.reduce((s, c) => s + c.sentimentNeutral, 0) / withSentiment.length
      );
      const neg = Math.round(
        withSentiment.reduce((s, c) => s + c.sentimentNegative, 0) / withSentiment.length
      );
      return {
        donutData: [
          { name: 'Negative', value: neg, color: palette.sentiment.negative },
          { name: 'Neutral', value: neu, color: palette.sentiment.neutral },
          { name: 'Positive', value: pos, color: palette.sentiment.positive },
        ],
        donutIsDemo: false,
        donutCenterLabel: 'POSITIVE',
        donutCenterValue: `${pos}%`,
      };
    }

    if (useDemoWhenEmpty) {
      return {
        donutData: SAMPLE_SENTIMENT.map((s) => ({
          name: s.name,
          value: s.value,
          color: palette.sentiment[s.key as 'positive' | 'neutral' | 'negative'],
        })),
        donutIsDemo: true,
        donutCenterLabel: 'POSITIVE',
        donutCenterValue: '54%',
      };
    }

    return { donutData: [], donutIsDemo: false, donutCenterLabel: '', donutCenterValue: '' };
  }, [donutMode, barChartData, barChartIsDemo, filteredCandidates, palette, useDemoWhenEmpty]);

  // 4. Polling Momentum Trend Data (Chronological across polls)
  const { trendData, trendKeys, trendIsDemo } = useMemo(() => {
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
      return { trendData: rows, trendKeys: keys, trendIsDemo: false };
    }

    if (useDemoWhenEmpty) {
      return {
        trendData: SAMPLE_TREND,
        trendKeys: ['Candidate A', 'Candidate B', 'Candidate C'],
        trendIsDemo: true,
      };
    }

    return { trendData: [], trendKeys: [], trendIsDemo: false };
  }, [polls, effectivePosId, useDemoWhenEmpty]);

  // 5. Radar Data
  const { radarData, radarKeys, radarIsDemo } = useMemo(() => {
    if (indexResults.length > 0) {
      const top = indexResults.slice(0, 3);
      const rows = WEIGHT_LABELS.map((dim) => {
        const row: Record<string, string | number> = { dimension: dim.label };
        top.forEach((res) => {
          const found = res.dimensions.find((d) => d.key === dim.key);
          row[res.candidate.fullName] = found?.rawScore ?? 0;
        });
        return row;
      });
      return {
        radarData: rows,
        radarKeys: top.map((r) => r.candidate.fullName),
        radarIsDemo: false,
      };
    }

    if (useDemoWhenEmpty) {
      return {
        radarData: SAMPLE_RADAR,
        radarKeys: ['Candidate A', 'Candidate B', 'Candidate C'],
        radarIsDemo: true,
      };
    }

    return { radarData: [], radarKeys: [], radarIsDemo: false };
  }, [indexResults, useDemoWhenEmpty]);

  // 6. Stacked Sentiment Per Candidate
  const { stackedSentimentData, stackedIsDemo } = useMemo(() => {
    const live = filteredCandidates
      .filter((c) => c.socialMentions > 0 || c.sentimentPositive > 0 || c.sentimentNegative > 0)
      .map((c) => ({
        name: c.fullName.split(' ').slice(-1)[0] || c.fullName,
        mentions: c.socialMentions,
        positive: c.sentimentPositive,
        negative: c.sentimentNegative,
        neutral: c.sentimentNeutral,
      }));

    if (live.length > 0) return { stackedSentimentData: live, stackedIsDemo: false };
    if (useDemoWhenEmpty) return { stackedSentimentData: SAMPLE_STACKED_SENTIMENT, stackedIsDemo: true };
    return { stackedSentimentData: [], stackedIsDemo: false };
  }, [filteredCandidates, useDemoWhenEmpty]);

  const handleExportChartPng = async (
    ref: React.RefObject<HTMLDivElement | null>,
    chartId: string
  ) => {
    if (!ref.current) return;
    try {
      setExportingId(chartId);
      const dataUrl = await toPng(ref.current, {
        cacheBust: true,
        pixelRatio: 3,
        backgroundColor: darkTheme ? '#08080A' : '#FFFFFF',
      });
      const link = document.createElement('a');
      const code = (activeElection?.code || 'geotrexx').toLowerCase().replace(/[^a-z0-9-]+/g, '-');
      link.download = `${code}-${chartId}.png`;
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
      onNotice('success', `SAVED GEOTREXX INDEX™ MODEL WEIGHTS (${nextVersion}).`);
    } catch (err) {
      if (err instanceof Error && err.message.startsWith('{')) onFatalError(err);
      else onNotice('error', err instanceof Error ? err.message : 'Failed to save weights.');
    } finally {
      setSavingWeights(false);
    }
  };

  const electionLabel = activeElection
    ? `${activeElection.code} • ${activeElection.name}${activePosition ? ` • ${activePosition.title}` : ''}`
    : 'GEOTREXX CONSORTIUM VISUAL DESK';

  const weightTotal = activeWeights
    ? (Object.values(activeWeights) as number[]).reduce((a, b) => a + b, 0)
    : 0;

  return (
    <div className="space-y-8">
      {/* Top Broadcast Visual Control Bar */}
      <div className="border-2 border-geotrexx-black p-4 bg-white flex flex-col xl:flex-row justify-between items-start xl:items-center gap-4">
        <div>
          <span className="text-[10px] font-mono font-bold uppercase tracking-widest text-[#C8102E] block">
            GEOTREXX Broadcast Visual Engine & Index™ {activeElection ? `(${activeElection.indexVersion})` : ''}
          </span>
          <h3 className="text-lg font-black uppercase font-sans">
            Exportable Charts, Regional Comparisons, Sentiment Donuts & Forecasts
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

          <label className="flex items-center gap-1.5 border-2 border-geotrexx-black px-2.5 py-1.5 bg-gray-50 cursor-pointer font-bold uppercase">
            <input
              type="checkbox"
              checked={useDemoWhenEmpty}
              onChange={(e) => setUseDemoWhenEmpty(e.target.checked)}
            />
            Sample Fallback
          </label>
        </div>
      </div>

      {/* =====================================================================
          ROW 1: CUE 3 (Vote Share Vertical Bars) + CUE 2 (Sentiment/Share Donut)
      ===================================================================== */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Chart 1: Candidate Vote Share / Comparison Bar Chart (Cue 3) */}
        <div className="lg:col-span-7">
          <ChartCardFrame
            chartId="candidate-vote-share-bar"
            kicker="Candidate Standing"
            title={
              barMetric === 'voteShare'
                ? 'Projected Vote Share by Candidate (%)'
                : barMetric === 'geotrexxIndex'
                ? 'GEOTREXX Index™ Composite Score (0–100)'
                : 'Index™ vs Verified Poll & Ground Appeal'
            }
            subtitle="Rounded broadcast bars • Hover for exact percentages"
            darkTheme={darkTheme}
            electionLabel={electionLabel}
            isDemo={barChartIsDemo}
            onExport={handleExportChartPng}
            exportingId={exportingId}
            headerRight={
              <select
                value={barMetric}
                onChange={(e) => setBarMetric(e.target.value as any)}
                className="bg-black text-white border border-white/30 px-1.5 py-0.5 text-[9px] font-mono uppercase"
              >
                <option value="voteShare">Vote Share %</option>
                <option value="geotrexxIndex">Index™ Score</option>
                <option value="compare">3-Metric Compare</option>
              </select>
            }
          >
            {barChartData.length === 0 ? (
              <p className="text-xs font-mono opacity-60 py-16 text-center">
                No candidate metrics yet. Enable &quot;Sample Fallback&quot; or log candidates in Tab 2.
              </p>
            ) : (
              <div className="h-72 w-full min-w-0">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart
                    data={barChartData}
                    margin={{ top: 12, right: 16, left: -6, bottom: 8 }}
                    barCategoryGap="24%"
                  >
                    <CartesianGrid vertical={false} strokeDasharray="3 4" stroke={gridStroke} />
                    <XAxis
                      dataKey="name"
                      axisLine={false}
                      tickLine={false}
                      tick={{ fontSize: 12, fill: axisTickColor, fontWeight: 600 }}
                      dy={8}
                    />
                    <YAxis
                      axisLine={false}
                      tickLine={false}
                      tick={{ fontSize: 11, fill: yTickColor }}
                      tickFormatter={(v) => (barMetric === 'voteShare' ? `${v}%` : `${v}`)}
                    />
                    <Tooltip
                      cursor={{ fill: darkTheme ? 'rgba(255,255,255,0.05)' : 'rgba(0,0,0,0.04)' }}
                      contentStyle={tooltipStyle}
                      formatter={(val: any, name: any) => [
                        barMetric === 'voteShare' ? `${val}%` : val,
                        name,
                      ]}
                    />
                    {barMetric === 'compare' && (
                      <Legend
                        iconType="circle"
                        wrapperStyle={{ fontSize: 11, paddingTop: 10, color: axisTickColor }}
                      />
                    )}
                    {barMetric === 'voteShare' && (
                      <Bar
                        dataKey="voteShare"
                        name="Vote Share"
                        fill={palette.primary}
                        radius={[8, 8, 2, 2]}
                        maxBarSize={96}
                      />
                    )}
                    {barMetric === 'geotrexxIndex' && (
                      <Bar
                        dataKey="geotrexxIndex"
                        name="GEOTREXX Index™"
                        fill={palette.primary}
                        radius={[8, 8, 2, 2]}
                        maxBarSize={96}
                      />
                    )}
                    {barMetric === 'compare' && (
                      <>
                        <Bar dataKey="geotrexxIndex" name="GEOTREXX Index™" fill={palette.series[0]} radius={[6, 6, 0, 0]} />
                        <Bar dataKey="verifiedPoll" name="Verified Poll %" fill={palette.series[1]} radius={[6, 6, 0, 0]} />
                        <Bar dataKey="groundAppeal" name="Ground Appeal" fill={palette.series[2]} radius={[6, 6, 0, 0]} />
                      </>
                    )}
                  </BarChart>
                </ResponsiveContainer>
              </div>
            )}
          </ChartCardFrame>
        </div>

        {/* Chart 2: Sentiment / Share Donut Chart (Cue 2) */}
        <div className="lg:col-span-5">
          <ChartCardFrame
            chartId={`consortium-${donutMode}-donut`}
            kicker={donutMode === 'sentiment' ? 'Public Sentiment Mix' : 'Vote Share Distribution'}
            title={
              donutMode === 'sentiment'
                ? 'Electoral Sentiment Breakdown'
                : 'Candidate Share Proportion'
            }
            subtitle={
              donutMode === 'sentiment'
                ? 'Distinct from certified voting intention'
                : 'Relative share among tracked contenders'
            }
            darkTheme={darkTheme}
            electionLabel={electionLabel}
            isDemo={donutIsDemo}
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
                No sentiment records available yet.
              </p>
            ) : (
              <div className="relative h-72 w-full min-w-0">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={donutData}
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
                    <Tooltip
                      contentStyle={tooltipStyle}
                      formatter={(val: any, name: any) => [`${val}%`, name]}
                    />
                    <Legend
                      iconType="circle"
                      verticalAlign="bottom"
                      wrapperStyle={{ fontSize: 12, paddingTop: 6, color: axisTickColor }}
                    />
                  </PieChart>
                </ResponsiveContainer>

                {/* Crisp Center KPI Readout */}
                <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center pb-7">
                  <span className="text-[9px] font-mono uppercase tracking-widest text-[#C8102E] font-bold">
                    {donutCenterLabel}
                  </span>
                  <span
                    className={`text-2xl font-mono font-black ${
                      darkTheme ? 'text-white' : 'text-geotrexx-black'
                    }`}
                  >
                    {donutCenterValue}
                  </span>
                </div>
              </div>
            )}
          </ChartCardFrame>
        </div>
      </div>

      {/* =====================================================================
          ROW 2: CUE 1 (Regional Head-to-Head Grouped Bars) + Polling Trend Area
      ===================================================================== */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Chart 3: Regional Head-to-Head Grouped Bar Chart (Cue 1) */}
        <ChartCardFrame
          chartId="regional-head-to-head"
          kicker="Regional Battlegrounds"
          title="Regional Head-to-Head Comparison"
          subtitle="Greater Accra, Ashanti, Central, Eastern & logged field regions"
          darkTheme={darkTheme}
          electionLabel={electionLabel}
          isDemo={regionalIsDemo}
          onExport={handleExportChartPng}
          exportingId={exportingId}
        >
          {regionalChartData.length === 0 ? (
            <p className="text-xs font-mono opacity-60 py-16 text-center">
              Log field reports in Tab 4 to populate regional battleground bars.
            </p>
          ) : (
            <div className="h-72 w-full min-w-0">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={regionalChartData}
                  margin={{ top: 12, right: 12, left: -12, bottom: 6 }}
                  barGap={4}
                  barCategoryGap="18%"
                >
                  <CartesianGrid vertical={false} strokeDasharray="3 4" stroke={gridStroke} />
                  <XAxis
                    dataKey="region"
                    axisLine={false}
                    tickLine={false}
                    tick={{ fontSize: 11, fill: axisTickColor, fontWeight: 600 }}
                    dy={6}
                  />
                  <YAxis
                    axisLine={false}
                    tickLine={false}
                    tick={{ fontSize: 11, fill: yTickColor }}
                  />
                  <Tooltip
                    cursor={{ fill: darkTheme ? 'rgba(255,255,255,0.05)' : 'rgba(0,0,0,0.04)' }}
                    contentStyle={tooltipStyle}
                    formatter={(val: any, name: any) => [`${val}%`, name]}
                  />
                  <Legend
                    iconType="circle"
                    wrapperStyle={{ fontSize: 12, paddingTop: 10, color: axisTickColor }}
                  />
                  {regionalKeys.map((key, idx) => (
                    <Bar
                      key={key}
                      dataKey={key}
                      name={key}
                      fill={palette.series[idx % palette.series.length]}
                      radius={[7, 7, 2, 2]}
                    />
                  ))}
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </ChartCardFrame>

        {/* Chart 4: Polling Momentum & Trend Line / Area Chart (NEW) */}
        <ChartCardFrame
          chartId="polling-momentum-trend"
          kicker="Longitudinal Tracking"
          title="Polling Momentum & Trajectory Over Time"
          subtitle="Tracks shifts across sequential verified polling waves"
          darkTheme={darkTheme}
          electionLabel={electionLabel}
          isDemo={trendIsDemo}
          onExport={handleExportChartPng}
          exportingId={exportingId}
        >
          {trendData.length === 0 ? (
            <p className="text-xs font-mono opacity-60 py-16 text-center">
              Add at least 2 dated polls in Tab 3 to chart historical momentum.
            </p>
          ) : (
            <div className="h-72 w-full min-w-0">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={trendData} margin={{ top: 12, right: 16, left: -10, bottom: 6 }}>
                  <defs>
                    {trendKeys.map((key, idx) => (
                      <linearGradient key={key} id={`grad-${idx}`} x1="0" y1="0" x2="0" y2="1">
                        <stop
                          offset="5%"
                          stopColor={palette.series[idx % palette.series.length]}
                          stopOpacity={0.35}
                        />
                        <stop
                          offset="95%"
                          stopColor={palette.series[idx % palette.series.length]}
                          stopOpacity={0.02}
                        />
                      </linearGradient>
                    ))}
                  </defs>
                  <CartesianGrid vertical={false} strokeDasharray="3 4" stroke={gridStroke} />
                  <XAxis
                    dataKey="date"
                    axisLine={false}
                    tickLine={false}
                    tick={{ fontSize: 11, fill: axisTickColor }}
                    dy={6}
                  />
                  <YAxis
                    axisLine={false}
                    tickLine={false}
                    tick={{ fontSize: 11, fill: yTickColor }}
                    tickFormatter={(v) => `${v}%`}
                  />
                  <Tooltip
                    contentStyle={tooltipStyle}
                    formatter={(val: any, name: any) => [`${val}%`, name]}
                  />
                  <Legend
                    iconType="circle"
                    wrapperStyle={{ font