import React, { useMemo, useRef, useState } from 'react';
import { toPng } from 'html-to-image';
import { Candidate, Poll } from '../storage/electionStore';
import { cleanText } from '../utils/cleanText';

interface ExportableGraphCardProps {
  title: string;
  subtitle?: string;
  orgLogoUrl?: string;
  poll: Poll;
  candidates: Candidate[];
}

export function ExportableGraphCard({
  title,
  subtitle,
  orgLogoUrl,
  poll,
  candidates,
}: ExportableGraphCardProps) {
  const [isDark, setIsDark] = useState(false);
  const [exporting, setExporting] = useState(false);
  const cardRef = useRef<HTMLDivElement>(null);

  const rows = useMemo(() => {
    const nameLookup = new Map(candidates.map((c) => [c.id, cleanText(c.name)]));
    return (poll.results || [])
      .map((r) => ({
        id: r.candidateId,
        name: cleanText(r.candidateName) || nameLookup.get(r.candidateId) || 'Unknown Candidate',
        percentage: Number(r.percentage || 0),
      }))
      .filter((r) => r.percentage > 0)
      .sort((a, b) => b.percentage - a.percentage);
  }, [poll, candidates]);

  const theme = isDark
    ? {
        bg: '#0A0A0A',
        text: '#FFFFFF',
        muted: '#A3A3A3',
        border: '#262626',
        track: '#1F1F1F',
        leaderBar: '#DC143C',
        otherBar: '#E5E5E5',
      }
    : {
        bg: '#FFFFFF',
        text: '#0A0A0A',
        muted: '#525252',
        border: '#D4D4D4',
        track: '#F5F5F5',
        leaderBar: '#DC143C',
        otherBar: '#171717',
      };

  const handleExportPng = async () => {
    if (!cardRef.current) return;
    setExporting(true);
    try {
      const dataUrl = await toPng(cardRef.current, {
        pixelRatio: 2,
        backgroundColor: theme.bg,
        cacheBust: true,
      });
      const link = document.createElement('a');
      const slug = cleanText(title)
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-');
      link.download = `${slug}-${isDark ? 'black' : 'white'}.png`;
      link.href = dataUrl;
      link.click();
    } finally {
      setExporting(false);
    }
  };

  return (
    <div className="space-y-2 chart-card">
      <div className="flex items-center justify-between gap-2 no-print">
        <div className="inline-flex border border-black text-xs font-bold uppercase">
          <button
            type="button"
            onClick={() => setIsDark(false)}
            className={`px-3 py-1 ${!isDark ? 'bg-black text-white' : 'bg-white text-black'}`}
          >
            White Theme
          </button>
          <button
            type="button"
            onClick={() => setIsDark(true)}
            className={`px-3 py-1 ${isDark ? 'bg-black text-white' : 'bg-white text-black'}`}
          >
            Black Theme
          </button>
        </div>

        <button
          type="button"
          onClick={handleExportPng}
          disabled={exporting}
          className="px-3 py-1 bg-[#DC143C] text-white text-xs font-bold uppercase tracking-wider"
        >
          {exporting ? 'Exporting...' : 'Export PNG'}
        </button>
      </div>

      <div
        ref={cardRef}
        style={{ backgroundColor: theme.bg, color: theme.text, borderColor: theme.border }}
        className="p-6 border"
      >
        <div
          className="flex items-center justify-between gap-4 border-b pb-3 mb-4"
          style={{ borderColor: theme.border }}
        >
          <div>
            <h3 className="text-lg font-black uppercase tracking-tight">
              {cleanText(title)}
            </h3>
            {subtitle && (
              <p className="text-xs mt-0.5" style={{ color: theme.muted }}>
                {cleanText(subtitle)}
              </p>
            )}
          </div>

          {orgLogoUrl && (
            <img
              src={orgLogoUrl}
              alt="Organisation Logo"
              crossOrigin="anonymous"
              className="h-12 w-12 object-contain shrink-0"
            />
          )}
        </div>

        <div className="space-y-3">
          {rows.map((row, index) => (
            <div key={row.id || row.name} className="space-y-1">
              <div className="flex items-center justify-between text-sm font-bold">
                <span>{row.name}</span>
                <span>{row.percentage.toFixed(1)}%</span>
              </div>
              <div
                className="w-full h-3 overflow-hidden"
                style={{ backgroundColor: theme.track }}
              >
                <div
                  className="h-full"
                  style={{
                    width: `${Math.min(100, Math.max(0, row.percentage))}%`,
                    backgroundColor: index === 0 ? theme.leaderBar : theme.otherBar,
                  }}
                />
              </div>
            </div>
          ))}
        </div>

        <div
          className="mt-5 pt-3 border-t flex flex-wrap items-center justify-between gap-2 text-[11px] uppercase tracking-wider"
          style={{ borderColor: theme.border, color: theme.muted }}
        >
          <span>
            Undecided: {poll.undecided}% | Refused: {poll.refused}% | Sample: {poll.sampleSize} (+/-
            {poll.marginOfError}%)
          </span>
          <span>GEOTREXX CONSORTIUM | ACCRA</span>
        </div>
      </div>
    </div>
  );
}
