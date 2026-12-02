'use client';

import React, { useState } from 'react';
import {
  CandidateProfileRecord,
  CollectionMethod,
  ElectionPositionRecord,
  ElectionRecord,
  EndorsementRecord,
  EndorsementStatus,
  EndorserType,
  FieldReportRecord,
  FieldResearchMethod,
  PROBABILITY_SAMPLING_METHODS,
  PollRecord,
  ReliabilityTier,
  ResearchSourceRecord,
  SamplingMethod,
  SentimentLabel,
  SourcePlatform,
  SourceType,
  SourceVerificationStatus,
  VerificationStatus,
} from '../../types/consortium';
import {
  removeSubDoc,
  saveEndorsementRecord,
  saveFieldReport,
  savePollRecord,
  saveResearchSource,
} from '../../services/electionEngineDb';

interface Props {
  mode: 'polls' | 'ground' | 'sources';
  activeElection: ElectionRecord | null;
  positions: ElectionPositionRecord[];
  candidates: CandidateProfileRecord[];
  polls: PollRecord[];
  fieldReports: FieldReportRecord[];
  endorsements: EndorsementRecord[];
  sources: ResearchSourceRecord[];
  isLocked: boolean;
  onNotice: (type: 'success' | 'error', msg: string) => void;
  onFatalError: (err: Error) => void;
}

const EXTERNAL_CONNECTOR_SPECS = [
  {
    platform: 'X (Twitter) API v2',
    envVars: 'X_BEARER_TOKEN',
    tier: 'Basic / Pro Paid API Access Required',
    purpose: 'Authorised candidate mention streams & engagement snapshots',
  },
  {
    platform: 'Meta Graph / CrowdTangle Replacement',
    envVars: 'META_APP_ID, META_APP_SECRET',
    tier: 'Meta Content Library / Verified App Review',
    purpose: 'Public Facebook & Instagram page mentions where permitted',
  },
  {
    platform: 'YouTube Data API v3',
    envVars: 'YOUTUBE_DATA_API_KEY',
    tier: 'Google Cloud Quota (Free / Paid)',
    purpose: 'Public broadcast interviews, press conferences & view trends',
  },
  {
    platform: 'TikTok Research API',
    envVars: 'TIKTOK_CLIENT_KEY, TIKTOK_CLIENT_SECRET',
    tier: 'Approved Institutional Research Access',
    purpose: 'Public campaign topic trends & engagement auditing',
  },
  {
    platform: 'Approved Public News & Web Discovery',
    envVars: 'NEWS_API_KEY / GOOGLE_CSE_KEY',
    tier: 'API Key Required for Automated Scheduled Jobs',
    purpose: 'Scheduled news citation discovery with mandatory source attribution',
  },
];

export const ResearchDataModules: React.FC<Props> = ({
  mode,
  activeElection,
  positions,
  candidates,
  polls,
  fieldReports,
  endorsements,
  sources,
  isLocked,
  onNotice,
  onFatalError,
}) => {
  const [busy, setBusy] = useState(false);

  // Poll form state
  const [pollPosId, setPollPosId] = useState('');
  const [pollTitle, setPollTitle] = useState('');
  const [pollOrg, setPollOrg] = useState('GEOTREXX Consortium');
  const [pollCommissioned, setPollCommissioned] = useState('');
  const [pollTarget, setPollTarget] = useState('Verified Eligible Electorate');
  const [pollSampleSize, setPollSampleSize] = useState(1200);
  const [pollSampling, setPollSampling] = useState<SamplingMethod>('stratified_probability');
  const [pollCollection, setPollCollection] = useState<CollectionMethod>('face_to_face_capi');
  const [pollGeo, setPollGeo] = useState('National | All 16 Regions');
  const [pollStart, setPollStart] = useState(new Date().toISOString().slice(0, 10));
  const [pollEnd, setPollEnd] = useState(new Date().toISOString().slice(0, 10));
  const [pollResponseRate, setPollResponseRate] = useState('72');
  const [pollWeighting, setPollWeighting] = useState('Region, Gender & Delegate Bloc Weighting');
  const [pollConf, setPollConf] = useState(95);
  const [pollMoe, setPollMoe] = useState(2.8);
  const [pollUndecided, setPollUndecided] = useState(6.0);
  const [pollRefused, setPollRefused] = useState(2.0);
  const [pollLimitations, setPollLimitations] = useState('');
  const [pollVerified, setPollVerified] = useState(true);
  const [pollShares, setPollShares] = useState<Record<string, string>>({});

  // Field report form state
  const [fldCandId, setFldCandId] = useState('');
  const [fldRegion, setFldRegion] = useState('Greater Accra');
  const [fldConstituency, setFldConstituency] = useState('');
  const [fldEnumId, setFldEnumId] = useState('GT-ENUM-01');
  const [fldDate, setFldDate] = useState(new Date().toISOString().slice(0, 10));
  const [fldMethod, setFldMethod] = useState<FieldResearchMethod>('delegate_interview');
  const [fldRespondents, setFldRespondents] = useState(45);
  const [fldGroundScore, setFldGroundScore] = useState(65);
  const [fldDelegatePct, setFldDelegatePct] = useState('');
  const [fldNotes, setFldNotes] = useState('');
  const [fldStatus, setFldStatus] = useState<VerificationStatus>('verified');

  // Endorsement form state
  const [endCandId, setEndCandId] = useState('');
  const [endName, setEndName] = useState('');
  const [endType, setEndType] = useState<EndorserType>('regional_executive');
  const [endRegion, setEndRegion] = useState('');
  const [endDate, setEndDate] = useState(new Date().toISOString().slice(0, 10));
  const [endPublisher, setEndPublisher] = useState('');
  const [endUrl, setEndUrl] = useState('');
  const [endStatus, setEndStatus] = useState<EndorsementStatus>('confirmed');
  const [endNotes, setEndNotes] = useState('');

  // Source verification form state
  const [srcCandId, setSrcCandId] = useState('');
  const [srcTitle, setSrcTitle] = useState('');
  const [srcUrl, setSrcUrl] = useState('');
  const [srcPublisher, setSrcPublisher] = useState('');
  const [srcType, setSrcType] = useState<SourceType>('news_publication');
  const [srcTier, setSrcTier] = useState<ReliabilityTier>('reputable_secondary');
  const [srcPlatform, setSrcPlatform] = useState<SourcePlatform>('web');
  const [srcSentiment, setSrcSentiment] = useState<SentimentLabel>('neutral');
  const [srcDate, setSrcDate] = useState(new Date().toISOString().slice(0, 10));
  const [srcExcerpt, setSrcExcerpt] = useState('');
  const [srcVerify, setSrcVerify] = useState<SourceVerificationStatus>('verified');

  if (!activeElection) {
    return (
      <div className="border-2 border-geotrexx-black p-8 text-center bg-white">
        <p className="text-xs font-mono font-bold uppercase text-geotrexx-crimson">
          Select or create an election in Tab 1 to record polls, ground research, endorsements, or sources.
        </p>
      </div>
    );
  }

  const activePollPosId = pollPosId || positions[0]?.id || '';
  const pollPosCandidates = candidates.filter((c) => c.positionId === activePollPosId);
  const isProbSampling = PROBABILITY_SAMPLING_METHODS.includes(pollSampling);

  const handleSavePoll = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!pollTitle.trim()) return;
    try {
      setBusy(true);
      const results = pollPosCandidates
        .map((c) => ({
          candidateId: c.id,
          candidateName: c.fullName,
          pct: parseFloat(pollShares[c.id] || '0') || 0,
        }))
        .filter((r) => r.pct > 0);

      await savePollRecord(activeElection.id, activeElection.ownerId, {
        positionId: activePollPosId,
        title: pollTitle,
        researchOrg: pollOrg,
        commissionedBy: pollCommissioned,
        targetPopulation: pollTarget,
        sampleSize: pollSampleSize,
        samplingMethod: pollSampling,
        isProbabilitySample: isProbSampling,
        geographicCoverage: pollGeo,
        collectionMethod: pollCollection,
        fieldworkStart: pollStart,
        fieldworkEnd: pollEnd,
        responseRate: pollResponseRate.trim() ? parseFloat(pollResponseRate) : -1,
        weightingMethod: pollWeighting,
        confidenceLevel: isProbSampling ? pollConf : 0,
        marginOfError: isProbSampling ? pollMoe : -1,
        undecidedPct: pollUndecided,
        refusedPct: pollRefused,
        limitations: pollLimitations,
        results,
        verified: pollVerified,
      });

      setPollTitle('');
      setPollLimitations('');
      setPollShares({});
      onNotice('success', 'POLL SAVED WITH FULL METHODOLOGY DISCLOSURE.');
    } catch (err) {
      if (err instanceof Error && err.message.startsWith('{')) onFatalError(err);
      else onNotice('error', err instanceof Error ? err.message : 'Failed to save poll.');
    } finally {
      setBusy(false);
    }
  };

  const handleTogglePollVerified = async (poll: PollRecord) => {
    try {
      setBusy(true);
      await savePollRecord(
        activeElection.id,
        activeElection.ownerId,
        {
          positionId: poll.positionId,
          title: poll.title,
          researchOrg: poll.researchOrg,
          commissionedBy: poll.commissionedBy,
          targetPopulation: poll.targetPopulation,
          sampleSize: poll.sampleSize,
          samplingMethod: poll.samplingMethod,
          isProbabilitySample: poll.isProbabilitySample,
          geographicCoverage: poll.geographicCoverage,
          collectionMethod: poll.collectionMethod,
          fieldworkStart: poll.fieldworkStart,
          fieldworkEnd: poll.fieldworkEnd,
          responseRate: poll.responseRate,
          weightingMethod: poll.weightingMethod,
          confidenceLevel: poll.confidenceLevel,
          marginOfError: poll.marginOfError,
          undecidedPct: poll.undecidedPct,
          refusedPct: poll.refusedPct,
          limitations: poll.limitations,
          results: poll.results,
          verified: !poll.verified,
        },
        poll.id
      );
      onNotice('success', `POLL MARKED ${!poll.verified ? 'VERIFIED' : 'PENDING REVIEW'}.`);
    } catch (err) {
      if (err instanceof Error && err.message.startsWith('{')) onFatalError(err);
      else onNotice('error', err instanceof Error ? err.message : 'Update failed.');
    } finally {
      setBusy(false);
    }
  };

  const handleSaveFieldReport = async (e: React.FormEvent) => {
    e.preventDefault();
    const targetCand = candidates.find((c) => c.id === (fldCandId || candidates[0]?.id));
    if (!targetCand) {
      onNotice('error', 'REGISTER AT LEAST ONE CANDIDATE BEFORE LOGGING FIELD RESEARCH.');
      return;
    }
    try {
      setBusy(true);
      await saveFieldReport(activeElection.id, activeElection.ownerId, {
        candidateId: targetCand.id,
        candidateName: targetCand.fullName,
        region: fldRegion,
        constituencyOrBranch: fldConstituency,
        enumeratorId: fldEnumId,
        collectionDate: fldDate,
        researchMethod: fldMethod,
        respondentCount: fldRespondents,
        groundAppealScore: fldGroundScore,
        delegateAlignmentPct: fldDelegatePct.trim() ? parseFloat(fldDelegatePct) : -1,
        notes: fldNotes,
        verificationStatus: fldStatus,
      });
      setFldConstituency('');
      setFldNotes('');
      onNotice('success', `GROUND REPORT LOGGED FOR ${targetCand.fullName.toUpperCase()}.`);
    } catch (err) {
      if (err instanceof Error && err.message.startsWith('{')) onFatalError(err);
      else onNotice('error', err instanceof Error ? err.message : 'Failed to save field report.');
    } finally {
      setBusy(false);
    }
  };

  const handleSaveEndorsement = async (e: React.FormEvent) => {
    e.preventDefault();
    const targetCand = candidates.find((c) => c.id === (endCandId || candidates[0]?.id));
    if (!targetCand || !endName.trim()) {
      onNotice('error', 'CANDIDATE AND ENDORSER NAME ARE REQUIRED.');
      return;
    }
    try {
      setBusy(true);
      await saveEndorsementRecord(activeElection.id, activeElection.ownerId, {
        candidateId: targetCand.id,
        candidateName: targetCand.fullName,
        endorserName: endName,
        endorserType: endType,
        region: endRegion,
        endorsementDate: endDate,
        sourceUrl: endUrl,
        publisher: endPublisher,
        status: endStatus,
        evidenceNotes: endNotes,
      });
      setEndName('');
      setEndUrl('');
      setEndNotes('');
      onNotice('success', 'ENDORSEMENT RECORDED IN TRACKER.');
    } catch (err) {
      if (err instanceof Error && err.message.startsWith('{')) onFatalError(err);
      else onNotice('error', err instanceof Error ? err.message : 'Failed to save endorsement.');
    } finally {
      setBusy(false);
    }
  };

  const handleSaveSource = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!srcTitle.trim() || !srcUrl.trim() || !srcPublisher.trim()) {
      onNotice('error', 'TITLE, ORIGINAL URL, AND PUBLISHER ARE REQUIRED.');
      return;
    }
    const matchedCand = candidates.find((c) => c.id === srcCandId);
    try {
      setBusy(true);
      await saveResearchSource(activeElection.id, activeElection.ownerId, {
        candidateId: matchedCand?.id || '',
        candidateName: matchedCand?.fullName || 'General Election',
        title: srcTitle,
        url: srcUrl,
        publisher: srcPublisher,
        sourceType: srcType,
        reliabilityTier: srcTier,
        platform: srcPlatform,
        sentiment: srcSentiment,
        publishedDate: srcDate,
        excerpt: srcExcerpt,
        verificationStatus: srcVerify,
      });
      setSrcTitle('');
      setSrcUrl('');
      setSrcExcerpt('');
      onNotice('success', 'SOURCE RECORD SAVED TO VERIFICATION LEDGER.');
    } catch (err) {
      if (err instanceof Error && err.message.startsWith('{')) onFatalError(err);
      else onNotice('error', err instanceof Error ? err.message : 'Failed to save source.');
    } finally {
      setBusy(false);
    }
  };

  // ===========================================================================
  // TAB 3: POLLING & SURVEYS
  // ===========================================================================
  if (mode === 'polls') {
    return (
      <div className="space-y-8">
        <div className="border-2 border-geotrexx-black p-5 bg-white">
          <span className="text-[10px] font-mono font-bold uppercase tracking-widest text-geotrexx-crimson block">
            GEOTREXX Transparent Polling & Survey Framework
          </span>
          <h3 className="text-lg font-black uppercase font-sans mb-4">
            Log Structured Poll / Survey Wave
          </h3>

          <form onSubmit={handleSavePoll} className="space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
              <div>
                <label className="block text-[10px] font-mono font-bold uppercase mb-1">
                  Position Surveyed
                </label>
                <select
                  value={activePollPosId}
                  onChange={(e) => setPollPosId(e.target.value)}
                  className="w-full border border-geotrexx-black px-2.5 py-1.5 text-xs font-mono bg-white"
                >
                  {positions.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.title}
                    </option>
                  ))}
                </select>
              </div>
              <div className="md:col-span-2">
                <label className="block text-[10px] font-mono font-bold uppercase mb-1">
                  Poll / Wave Title *
                </label>
                <input
                  value={pollTitle}
                  onChange={(e) => setPollTitle(e.target.value)}
                  required
                  placeholder="e.g. Wave 2 National Stratified Delegate Survey"
                  className="w-full border border-geotrexx-black px-2.5 py-1.5 text-xs font-bold"
                />
              </div>
              <div>
                <label className="block text-[10px] font-mono font-bold uppercase mb-1">
                  Research Organisation *
                </label>
                <input
                  value={pollOrg}
                  onChange={(e) => setPollOrg(e.target.value)}
                  required
                  className="w-full border border-geotrexx-black px-2.5 py-1.5 text-xs font-mono"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
              <div>
                <label className="block text-[10px] font-mono font-bold uppercase mb-1">
                  Commissioned By (Blank = Independent)
                </label>
                <input
                  value={pollCommissioned}
                  onChange={(e) => setPollCommissioned(e.target.value)}
                  placeholder="Independent / Self-Funded"
                  className="w-full border border-geotrexx-black px-2.5 py-1.5 text-xs font-mono"
                />
              </div>
              <div>
                <label className="block text-[10px] font-mono font-bold uppercase mb-1">
                  Sampling Methodology *
                </label>
                <select
                  value={pollSampling}
                  onChange={(e) => setPollSampling(e.target.value as SamplingMethod)}
                  className="w-full border border-geotrexx-black px-2.5 py-1.5 text-xs font-mono bg-white"
                >
                  <option value="stratified_probability">Stratified Probability Sample</option>
                  <option value="random_probability">Simple Random Probability</option>
                  <option value="cluster_probability">Multi-Stage Cluster Probability</option>
                  <option value="delegate_census">Verified Delegate Census</option>
                  <option value="non_probability_quota">Non-Probability Quota (No MOE)</option>
                  <option value="online_convenience">Online Convenience Poll (No MOE)</option>
                </select>
              </div>
              <div>
                <label className="block text-[10px] font-mono font-bold uppercase mb-1">
                  Collection Mode
                </label>
                <select
                  value={pollCollection}
                  onChange={(e) => setPollCollection(e.target.value as CollectionMethod)}
                  className="w-full border border-geotrexx-black px-2.5 py-1.5 text-xs font-mono bg-white"
                >
                  <option value="face_to_face_capi">Face-to-Face (CAPI Tablet)</option>
                  <option value="telephone_cati">Telephone (CATI)</option>
                  <option value="delegate_ballot_panel">Verified Delegate Panel</option>
                  <option value="mixed_mode">Mixed Mode</option>
                  <option value="online_panel">Online Panel</option>
                </select>
              </div>
              <div>
                <label className="block text-[10px] font-mono font-bold uppercase mb-1">
                  Sample Size (n)
                </label>
                <input
                  type="number"
                  min={0}
                  value={pollSampleSize}
                  onChange={(e) => setPollSampleSize(parseInt(e.target.value, 10) || 0)}
                  className="w-full border border-geotrexx-black px-2.5 py-1.5 text-xs font-mono font-bold"
                />
              </div>
            </div>

            {!isProbSampling && (
              <div className="border-2 border-geotrexx-crimson p-3 bg-white text-xs font-mono font-bold text-geotrexx-crimson uppercase">
                RESEARCH INTEGRITY GUARD: Non-probability / online convenience design detected. Margin of Error is automatically suppressed and cannot be published for this survey.
              </div>
            )}

            <div className="grid grid-cols-2 md:grid-cols-6 gap-3">
              <div>
                <label className="block text-[9px] font-mono uppercase">Fieldwork Start</label>
                <input
                  type="date"
                  value={pollStart}
                  onChange={(e) => setPollStart(e.target.value)}
                  className="w-full border border-geotrexx-black px-2 py-1 text-xs font-mono"
                />
              </div>
              <div>
                <label className="block text-[9px] font-mono uppercase">Fieldwork End</label>
                <input
                  type="date"
                  value={pollEnd}
                  onChange={(e) => setPollEnd(e.target.value)}
                  className="w-full border border-geotrexx-black px-2 py-1 text-xs font-mono"
                />
              </div>
              <div>
                <label className="block text-[9px] font-mono uppercase">Confidence %</label>
                <input
                  type="number"
                  step="0.1"
                  disabled={!isProbSampling}
                  value={isProbSampling ? pollConf : 0}
                  onChange={(e) => setPollConf(parseFloat(e.target.value) || 0)}
                  className="w-full border border-geotrexx-black px-2 py-1 text-xs font-mono disabled:opacity-40"
                />
              </div>
              <div>
                <label className="block text-[9px] font-mono uppercase">Margin of Error +/-%</label>
                <input
                  type="number"
                  step="0.1"
                  disabled={!isProbSampling}
                  value={isProbSampling ? pollMoe : 0}
                  onChange={(e) => setPollMoe(parseFloat(e.target.value) || 0)}
                  className="w-full border border-geotrexx-black px-2 py-1 text-xs font-mono disabled:opacity-40"
                />
              </div>
              <div>
                <label className="block text-[9px] font-mono uppercase">Undecided %</label>
                <input
                  type="number"
                  step="0.1"
                  value={pollUndecided}
                  onChange={(e) => setPollUndecided(parseFloat(e.target.value) || 0)}
                  className="w-full border border-geotrexx-black px-2 py-1 text-xs font-mono"
                />
              </div>
              <div>
                <label className="block text-[9px] font-mono uppercase">Refused %</label>
                <input
                  type="number"
                  step="0.1"
                  value={pollRefused}
                  onChange={(e) => setPollRefused(parseFloat(e.target.value) || 0)}
                  className="w-full border border-geotrexx-black px-2 py-1 text-xs font-mono"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              <input
                value={pollTarget}
                onChange={(e) => setPollTarget(e.target.value)}
                placeholder="Target Population"
                className="border border-geotrexx-black px-2.5 py-1.5 text-xs font-mono"
              />
              <input
                value={pollGeo}
                onChange={(e) => setPollGeo(e.target.value)}
                placeholder="Geographic Coverage"
                className="border border-geotrexx-black px-2.5 py-1.5 text-xs font-mono"
              />
              <input
                value={pollWeighting}
                onChange={(e) => setPollWeighting(e.target.value)}
                placeholder="Weighting Methodology"
                className="border border-geotrexx-black px-2.5 py-1.5 text-xs font-mono"
              />
            </div>

            {/* Candidate Preference Share Inputs */}
            <div className="border border-geotrexx-black p-3">
              <span className="block text-[10px] font-mono font-bold uppercase text-geotrexx-crimson mb-2">
                Candidate Preference Shares (%) - Position Candidates ({pollPosCandidates.length})
              </span>
              {pollPosCandidates.length === 0 ? (
                <p className="text-xs font-mono text-gray-600">
                  Add candidates to this position in Tab 2 to record candidate preference shares.
                </p>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-2">
                  {pollPosCandidates.map((c) => (
                    <div key={c.id} className="flex items-center justify-between border border-gray-300 p-2 gap-2">
                      <span className="text-xs font-bold truncate">{c.fullName}</span>
                      <input
                        type="number"
                        step="0.1"
                        min={0}
                        max={100}
                        value={pollShares[c.id] || ''}
                        onChange={(e) =>
                          setPollShares((prev) => ({ ...prev, [c.id]: e.target.value }))
                        }
                        placeholder="%"
                        className="w-20 border border-geotrexx-black px-2 py-1 text-xs font-mono font-bold"
                      />
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="grid grid-cols-1 md:grid-cols-12 gap-3 items-center">
              <input
                value={pollLimitations}
                onChange={(e) => setPollLimitations(e.target.value)}
                placeholder="Methodological Limitations & Caveats..."
                className="md:col-span-6 border border-geotrexx-black px-2.5 py-1.5 text-xs font-mono"
              />
              <input
                value={pollResponseRate}
                onChange={(e) => setPollResponseRate(e.target.value)}
                placeholder="Response Rate %"
                className="md:col-span-2 border border-geotrexx-black px-2.5 py-1.5 text-xs font-mono"
              />
              <label className="md:col-span-2 flex items-center gap-1.5 text-[11px] font-mono font-bold uppercase cursor-pointer">
                <input
                  type="checkbox"
                  checked={pollVerified}
                  onChange={(e) => setPollVerified(e.target.checked)}
                />
                Admin Verified
              </label>
              <button
                type="submit"
                disabled={busy || isLocked}
                className="md:col-span-2 px-4 py-2 bg-geotrexx-crimson text-white text-xs font-mono font-bold uppercase hover:bg-geotrexx-black cursor-pointer disabled:opacity-40"
              >
                Save Poll
              </button>
            </div>
          </form>
        </div>

        {/* Saved Polls Register */}
        <div className="space-y-4">
          {polls.map((poll) => (
            <div key={poll.id} className="border-2 border-geotrexx-black p-4 bg-white">
              <div className="flex flex-col sm:flex-row justify-between items-start gap-2 border-b border-geotrexx-black pb-3 mb-3">
                <div>
                  <div className="flex flex-wrap gap-2 mb-1">
                    <span
                      className={`text-[10px] font-mono font-bold uppercase px-2 py-0.5 ${
                        poll.verified
                          ? 'bg-geotrexx-black text-white'
                          : 'border border-geotrexx-crimson text-geotrexx-crimson'
                      }`}
                    >
                      {poll.verified ? 'VERIFIED POLL' : 'PENDING REVIEW'}
                    </span>
                    <span className="text-[10px] font-mono font-bold uppercase px-2 py-0.5 bg-geotrexx-crimson text-white">
                      {poll.isProbabilitySample
                        ? `PROBABILITY | +/-${poll.marginOfError}% (${poll.confidenceLevel}% CI)`
                        : 'NON-PROBABILITY | NO MOE APPLICABLE'}
                    </span>
                    <span className="text-[10px] font-mono uppercase px-2 py-0.5 border border-geotrexx-black">
                      n = {poll.sampleSize.toLocaleString()}
                    </span>
                  </div>
                  <h4 className="text-base font-black uppercase">{poll.title}</h4>
                  <p className="text-[11px] font-mono text-gray-700">
                    Org: {poll.researchOrg} |{' '}
                    {poll.commissionedBy
                      ? `Commissioned by ${poll.commissionedBy}`
                      : 'Independent Research'}{' '}
                    | Fieldwork: {poll.fieldworkStart} to {poll.fieldworkEnd}
                  </p>
                </div>

                {!isLocked && (
                  <div className="flex gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => handleTogglePollVerified(poll)}
                      className="px-2.5 py-1 border border-geotrexx-black text-[10px] font-mono font-bold uppercase hover:bg-geotrexx-black hover:text-white cursor-pointer"
                    >
                      {poll.verified ? 'Unverify' : 'Approve'}
                    </button>
                    <button
                      type="button"
                      onClick={() => removeSubDoc(activeElection.id, 'polls', poll.id)}
                      className="text-[10px] font-mono font-bold uppercase text-geotrexx-crimson hover:underline cursor-pointer"
                    >
                      Delete
                    </button>
                  </div>
                )}
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-2">
                  {[...poll.results].sort((a, b) => b.pct - a.pct).map((r, i) => (
                    <div key={i} className="text-xs">
                      <div className="flex justify-between font-mono font-bold mb-0.5">
                        <span>{r.candidateName}</span>
                        <span>{r.pct.toFixed(1)}%</span>
                      </div>
                      <div className="w-full h-3 border border-geotrexx-black bg-white">
                        <div
                          className={`h-full ${i === 0 ? 'bg-geotrexx-crimson' : 'bg-geotrexx-black'}`}
                          style={{ width: `${Math.min(100, r.pct)}%` }}
                        />
                      </div>
                    </div>
                  ))}
                  <p className="text-[10px] font-mono text-gray-700 pt-1">
                    Undecided: {poll.undecidedPct}% | Refused: {poll.refusedPct}%
                    {poll.responseRate >= 0 ? ` | Response Rate: ${poll.responseRate}%` : ''}
                  </p>
                </div>
                <div className="text-[11px] font-mono space-y-1 border-l border-gray-300 pl-3">
                  <p>
                    <strong>Target:</strong> {poll.targetPopulation}
                  </p>
                  <p>
                    <strong>Coverage:</strong> {poll.geographicCoverage}
                  </p>
                  <p>
                    <strong>Mode:</strong> {poll.collectionMethod.replace(/_/g, ' ')} |{' '}
                    {poll.samplingMethod.replace(/_/g, ' ')}
                  </p>
                  {poll.weightingMethod && (
                    <p>
                      <strong>Weighting:</strong> {poll.weightingMethod}
                    </p>
                  )}
                  {poll.limitations && (
                    <p className="text-geotrexx-crimson">
                      <strong>Limitations:</strong> {poll.limitations}
                    </p>
                  )}
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>
    );
  }

  // ===========================================================================
  // TAB 4: GROUND APPEAL, DELEGATE INTELLIGENCE & ENDORSEMENTS
  // ===========================================================================
  if (mode === 'ground') {
    return (
      <div className="space-y-8">
        {/* Ground-Level Enumerator Report Form */}
        <div className="border-2 border-geotrexx-black p-5 bg-white">
          <span className="text-[10px] font-mono font-bold uppercase tracking-widest text-geotrexx-crimson block">
            Ground Appeal & Delegate Intelligence (Beyond Social Media)
          </span>
          <h3 className="text-lg font-black uppercase font-sans mb-4">
            Submit Structured Field Enumerator Report
          </h3>

          <form onSubmit={handleSaveFieldReport} className="space-y-3">
            <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
              <div>
                <label className="block text-[10px] font-mono font-bold uppercase mb-1">
                  Candidate *
                </label>
                <select
                  value={fldCandId || candidates[0]?.id || ''}
                  onChange={(e) => setFldCandId(e.target.value)}
                  className="w-full border border-geotrexx-black px-2.5 py-1.5 text-xs font-mono bg-white"
                >
                  {candidates.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.fullName}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-[10px] font-mono font-bold uppercase mb-1">
                  Region / Zone *
                </label>
                <input
                  value={fldRegion}
                  onChange={(e) => setFldRegion(e.target.value)}
                  required
                  placeholder="e.g. Ashanti, Greater Accra, Northern"
                  className="w-full border border-geotrexx-black px-2.5 py-1.5 text-xs font-mono"
                />
              </div>
              <div>
                <label className="block text-[10px] font-mono font-bold uppercase mb-1">
                  Constituency / Church Branch / Hall
                </label>
                <input
                  value={fldConstituency}
                  onChange={(e) => setFldConstituency(e.target.value)}
                  placeholder="Local unit name"
                  className="w-full border border-geotrexx-black px-2.5 py-1.5 text-xs font-mono"
                />
              </div>
              <div>
                <label className="block text-[10px] font-mono font-bold uppercase mb-1">
                  Enumerator ID *
                </label>
                <input
                  value={fldEnumId}
                  onChange={(e) => setFldEnumId(e.target.value)}
                  required
                  className="w-full border border-geotrexx-black px-2.5 py-1.5 text-xs font-mono"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 md:grid-cols-6 gap-3">
              <div>
                <label className="block text-[9px] font-mono uppercase">Research Method</label>
                <select
                  value={fldMethod}
                  onChange={(e) => setFldMethod(e.target.value as FieldResearchMethod)}
                  className="w-full border border-geotrexx-black px-2 py-1 text-xs font-mono bg-white"
                >
                  <option value="delegate_interview">Delegate Interview</option>
                  <option value="constituency_canvass">Constituency Canvass</option>
                  <option value="branch_coordinator_audit">Branch Coordinator Audit</option>
                  <option value="church_council_briefing">Church Council Briefing</option>
                  <option value="campus_field_check">Campus Field Check</option>
                  <option value="focus_group">Focus Group</option>
                </select>
              </div>
              <div>
                <label className="block text-[9px] font-mono uppercase">Date</label>
                <input
                  type="date"
                  value={fldDate}
                  onChange={(e) => setFldDate(e.target.value)}
                  className="w-full border border-geotrexx-black px-2 py-1 text-xs font-mono"
                />
              </div>
              <div>
                <label className="block text-[9px] font-mono uppercase">Respondents (n)</label>
                <input
                  type="number"
                  min={0}
                  value={fldRespondents}
                  onChange={(e) => setFldRespondents(parseInt(e.target.value, 10) || 0)}
                  className="w-full border border-geotrexx-black px-2 py-1 text-xs font-mono"
                />
              </div>
              <div>
                <label className="block text-[9px] font-mono uppercase">Ground Appeal (0-100)</label>
                <input
                  type="number"
                  min={0}
                  max={100}
                  value={fldGroundScore}
                  onChange={(e) => setFldGroundScore(parseFloat(e.target.value) || 0)}
                  className="w-full border border-geotrexx-black px-2 py-1 text-xs font-mono font-bold"
                />
              </div>
              <div>
                <label className="block text-[9px] font-mono uppercase">Delegate Align %</label>
                <input
                  type="number"
                  min={0}
                  max={100}
                  value={fldDelegatePct}
                  onChange={(e) => setFldDelegatePct(e.target.value)}
                  placeholder="Optional"
                  className="w-full border border-geotrexx-black px-2 py-1 text-xs font-mono"
                />
              </div>
              <div>
                <label className="block text-[9px] font-mono uppercase">Verification</label>
                <select
                  value={fldStatus}
                  onChange={(e) => setFldStatus(e.target.value as VerificationStatus)}
                  className="w-full border border-geotrexx-black px-2 py-1 text-xs font-mono bg-white"
                >
                  <option value="verified">Verified</option>
                  <option value="pending">Pending Review</option>
                  <option value="flagged">Flagged</option>
                </select>
              </div>
            </div>

            <div className="flex flex-col md:flex-row gap-3">
              <input
                value={fldNotes}
                onChange={(e) => setFldNotes(e.target.value)}
                placeholder="Supporting evidence, grassroots mobilisation notes, voter/delegate concerns..."
                className="flex-1 border border-geotrexx-black px-2.5 py-1.5 text-xs"
              />
              <button
                type="submit"
                disabled={busy || isLocked}
                className="px-5 py-1.5 bg-geotrexx-crimson text-white text-xs font-mono font-bold uppercase hover:bg-geotrexx-black cursor-pointer disabled:opacity-40"
              >
                + Log Field Report
              </button>
            </div>
          </form>

          {fieldReports.length > 0 && (
            <div className="mt-5 overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b-2 border-geotrexx-black font-mono text-[10px] uppercase">
                    <th className="py-2 pr-2">Candidate</th>
                    <th className="py-2 pr-2">Region / Unit</th>
                    <th className="py-2 pr-2">Method / Enumerator</th>
                    <th className="py-2 pr-2">n</th>
                    <th className="py-2 pr-2">Ground / Delegate</th>
                    <th className="py-2 pr-2">Status</th>
                    <th className="py-2"></th>
                  </tr>
                </thead>
                <tbody>
                  {fieldReports.map((f) => (
                    <tr key={f.id} className="border-b border-gray-200 font-mono">
                      <td className="py-2 pr-2 font-sans font-bold">{f.candidateName}</td>
                      <td className="py-2 pr-2">
                        {f.region}
                        {f.constituencyOrBranch ? ` (${f.constituencyOrBranch})` : ''}
                      </td>
                      <td className="py-2 pr-2">
                        {f.researchMethod.replace(/_/g, ' ')} | {f.enumeratorId}
                      </td>
                      <td className="py-2 pr-2">{f.respondentCount}</td>
                      <td className="py-2 pr-2 font-bold">
                        {f.groundAppealScore}/100
                        {f.delegateAlignmentPct >= 0 ? ` | ${f.delegateAlignmentPct}% del.` : ''}
                      </td>
                      <td className="py-2 pr-2 uppercase">
                        <span
                          className={`px-1.5 py-0.5 text-[10px] font-bold ${
                            f.verificationStatus === 'verified'
                              ? 'bg-geotrexx-black text-white'
                              : f.verificationStatus === 'flagged'
                                ? 'bg-geotrexx-crimson text-white'
                                : 'border border-geotrexx-black'
                          }`}
                        >
                          {f.verificationStatus}
                        </span>
                      </td>
                      <td className="py-2 text-right">
                        {!isLocked && (
                          <button
                            type="button"
                            onClick={() => removeSubDoc(activeElection.id, 'fieldReports', f.id)}
                            className="text-[10px] text-geotrexx-crimson hover:underline cursor-pointer"
                          >
                            Del
                          </button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {/* Endorsement & Influence Tracker */}
        <div className="border-2 border-geotrexx-black p-5 bg-white">
          <span className="text-[10px] font-mono font-bold uppercase tracking-widest text-geotrexx-crimson block">
            Endorsement & Influence Tracking (Zero Arbitrary Voting-Power Weights)
          </span>
          <h3 className="text-lg font-black uppercase font-sans mb-4">
            Endorsement Verification Register
          </h3>

          <form onSubmit={handleSaveEndorsement} className="space-y-3">
            <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
              <select
                value={endCandId || candidates[0]?.id || ''}
                onChange={(e) => setEndCandId(e.target.value)}
                className="border border-geotrexx-black px-2.5 py-1.5 text-xs font-mono bg-white"
              >
                {candidates.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.fullName}
                  </option>
                ))}
              </select>
              <input
                value={endName}
                onChange={(e) => setEndName(e.target.value)}
                placeholder="Endorser Name / Body *"
                className="border border-geotrexx-black px-2.5 py-1.5 text-xs font-bold"
              />
              <select
                value={endType}
                onChange={(e) => setEndType(e.target.value as EndorserType)}
                className="border border-geotrexx-black px-2.5 py-1.5 text-xs font-mono bg-white"
              >
                <option value="mp_caucus">Parliamentary / MP Caucus</option>
                <option value="regional_executive">Regional Executive</option>
                <option value="church_council">Church / Denominational Council</option>
                <option value="student_body">Student / Hall Body</option>
                <option value="association">Professional Association</option>
                <option value="traditional_authority">Traditional Authority</option>
                <option value="organisation">Organisation</option>
                <option value="individual">Individual Leader</option>
              </select>
              <select
                value={endStatus}
                onChange={(e) => setEndStatus(e.target.value as EndorsementStatus)}
                className="border border-geotrexx-black px-2.5 py-1.5 text-xs font-mono font-bold uppercase bg-white"
              >
                <option value="confirmed">Confirmed Endorsement</option>
                <option value="reported">Reported Endorsement</option>
                <option value="unverified">Unverified Claim</option>
                <option value="denied">Denied</option>
                <option value="withdrawn">Withdrawn</option>
              </select>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
              <input
                value={endRegion}
                onChange={(e) => setEndRegion(e.target.value)}
                placeholder="Region / Area"
                className="border border-geotrexx-black px-2.5 py-1.5 text-xs font-mono"
              />
              <input
                value={endPublisher}
                onChange={(e) => setEndPublisher(e.target.value)}
                placeholder="Source Publisher"
                className="border border-geotrexx-black px-2.5 py-1.5 text-xs font-mono"
              />
              <input
                value={endUrl}
                onChange={(e) => setEndUrl(e.target.value)}
                placeholder="Source URL"
                className="border border-geotrexx-black px-2.5 py-1.5 text-xs font-mono"
              />
              <button
                type="submit"
                disabled={busy || isLocked}
                className="px-4 py-1.5 bg-geotrexx-black text-white text-xs font-mono font-bold uppercase hover:bg-geotrexx-crimson cursor-pointer disabled:opacity-40"
              >
                + Track Endorsement
              </button>
            </div>
          </form>

          {endorsements.length > 0 && (
            <div className="mt-4 space-y-2">
              {endorsements.map((e) => (
                <div
                  key={e.id}
                  className="border border-geotrexx-black p-3 flex flex-col sm:flex-row justify-between items-start sm:items-center gap-2 text-xs"
                >
                  <div>
                    <span
                      className={`inline-block text-[10px] font-mono font-bold uppercase px-2 py-0.5 mr-2 ${
                        e.status === 'confirmed'
                          ? 'bg-geotrexx-black text-white'
                          : e.status === 'denied' || e.status === 'withdrawn'
                            ? 'bg-geotrexx-crimson text-white'
                            : 'border border-geotrexx-black'
                      }`}
                    >
                      {e.status}
                    </span>
                    <strong>{e.endorserName}</strong> ({e.endorserType.replace(/_/g, ' ')}) →{' '}
                    <strong className="text-geotrexx-crimson">{e.candidateName}</strong>
                    {e.publisher && (
                      <span className="font-mono text-[10px] text-gray-600 ml-2">
                        via {e.publisher}
                      </span>
                    )}
                  </div>
                  {!isLocked && (
                    <button
                      type="button"
                      onClick={() => removeSubDoc(activeElection.id, 'endorsements', e.id)}
                      className="text-[10px] font-mono uppercase text-geotrexx-crimson hover:underline cursor-pointer"
                    >
                      Remove
                    </button>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    );
  }

  // ===========================================================================
  // TAB 5: SOURCE VERIFICATION & SOCIAL MEDIA CONNECTOR READINESS
  // ===========================================================================
  return (
    <div className="space-y-8">
      <div className="border-2 border-geotrexx-black p-5 bg-white">
        <span className="text-[10px] font-mono font-bold uppercase tracking-widest text-geotrexx-crimson block">
          Central Evidence & Source Verification Ledger
        </span>
        <h3 className="text-lg font-black uppercase font-sans mb-4">
          Log Primary Source, News Citation, or Verified Social Record
        </h3>

        <form onSubmit={handleSaveSource} className="space-y-3">
          <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
            <select
              value={srcCandId}
              onChange={(e) => setSrcCandId(e.target.value)}
              className="border border-geotrexx-black px-2.5 py-1.5 text-xs font-mono bg-white"
            >
              <option value="">General Election Record</option>
              {candidates.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.fullName}
                </option>
              ))}
            </select>
            <input
              value={srcTitle}
              onChange={(e) => setSrcTitle(e.target.value)}
              required
              placeholder="Headline / Document Title *"
              className="md:col-span-2 border border-geotrexx-black px-2.5 py-1.5 text-xs font-bold"
            />
            <input
              value={srcPublisher}
              onChange={(e) => setSrcPublisher(e.target.value)}
              required
              placeholder="Publisher / Account *"
              className="border border-geotrexx-black px-2.5 py-1.5 text-xs font-mono"
            />
          </div>

          <div className="grid grid-cols-1 md:grid-cols-5 gap-3">
            <input
              value={srcUrl}
              onChange={(e) => setSrcUrl(e.target.value)}
              required
              placeholder="Original Source URL *"
              className="md:col-span-2 border border-geotrexx-black px-2.5 py-1.5 text-xs font-mono"
            />
            <select
              value={srcTier}
              onChange={(e) => setSrcTier(e.target.value as ReliabilityTier)}
              className="border border-geotrexx-black px-2.5 py-1.5 text-xs font-mono bg-white"
            >
              <option value="primary">Primary Source</option>
              <option value="reputable_secondary">Reputable Secondary</option>
              <option value="social_claim">Social Media Claim</option>
              <option value="unverified">Unverified</option>
            </select>
            <select
              value={srcPlatform}
              onChange={(e) => setSrcPlatform(e.target.value as SourcePlatform)}
              className="border border-geotrexx-black px-2.5 py-1.5 text-xs font-mono bg-white"
            >
              <option value="web">Web / Publication</option>
              <option value="x">X (Twitter)</option>
              <option value="facebook">Facebook</option>
              <option value="youtube">YouTube</option>
              <option value="instagram">Instagram</option>
              <option value="tiktok">TikTok</option>
              <option value="print_pdf">Official Print / PDF</option>
            </select>
            <select
              value={srcSentiment}
              onChange={(e) => setSrcSentiment(e.target.value as SentimentLabel)}
              className="border border-geotrexx-black px-2.5 py-1.5 text-xs font-mono bg-white"
            >
              <option value="neutral">Sentiment: Neutral</option>
              <option value="positive">Sentiment: Positive</option>
              <option value="negative">Sentiment: Negative</option>
              <option value="mixed">Sentiment: Mixed</option>
              <option value="unclear">Sentiment: Unclear</option>
            </select>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-12 gap-3 items-center">
            <input
              value={srcExcerpt}
              onChange={(e) => setSrcExcerpt(e.target.value)}
              placeholder="Key verified excerpt or factual evidence (never replaced by AI summary)..."
              className="md:col-span-6 border border-geotrexx-black px-2.5 py-1.5 text-xs"
            />
            <select
              value={srcType}
              onChange={(e) => setSrcType(e.target.value as SourceType)}
              className="md:col-span-2 border border-geotrexx-black px-2 py-1.5 text-xs font-mono bg-white"
            >
              <option value="news_publication">News</option>
              <option value="official_election_site">Official Election</option>
              <option value="institutional_website">Institutional</option>
              <option value="party_website">Party Website</option>
              <option value="public_survey_report">Survey Report</option>
              <option value="social_post">Social Post</option>
              <option value="official_results">Official Results</option>
            </select>
            <select
              value={srcVerify}
              onChange={(e) => setSrcVerify(e.target.value as SourceVerificationStatus)}
              className="md:col-span-2 border border-geotrexx-black px-2 py-1.5 text-xs font-mono bg-white"
            >
              <option value="verified">Verified</option>
              <option value="pending">Pending</option>
              <option value="rejected">Rejected</option>
            </select>
            <button
              type="submit"
              disabled={busy || isLocked}
              className="md:col-span-2 px-4 py-1.5 bg-geotrexx-crimson text-white text-xs font-mono font-bold uppercase hover:bg-geotrexx-black cursor-pointer disabled:opacity-40"
            >
              + Add Source
            </button>
          </div>
        </form>

        {sources.length > 0 && (
          <div className="mt-5 space-y-2">
            {sources.map((s) => (
              <div key={s.id} className="border border-geotrexx-black p-3 text-xs">
                <div className="flex flex-wrap justify-between items-start gap-2">
                  <div>
                    <span className="text-[10px] font-mono font-bold uppercase bg-geotrexx-black text-white px-1.5 py-0.5 mr-2">
                      {s.reliabilityTier.replace(/_/g, ' ')}
                    </span>
                    <span className="text-[10px] font-mono uppercase border border-geotrexx-black px-1.5 py-0.5 mr-2">
                      {s.platform} | {s.sentiment}
                    </span>
                    <span className="text-[10px] font-mono font-bold uppercase text-geotrexx-crimson">
                      {s.verificationStatus}
                    </span>
                    <h4 className="font-bold text-sm mt-1">{s.title}</h4>
                    <p className="text-[11px] font-mono text-gray-700">
                      {s.publisher} | {s.candidateName} | {s.publishedDate} |{' '}
                      <a
                        href={s.url}
                        target="_blank"
                        rel="noreferrer"
                        className="underline text-geotrexx-crimson"
                      >
                        Original Link
                      </a>
                    </p>
                    {s.excerpt && <p className="text-xs mt-1">{s.excerpt}</p>}
                  </div>
                  {!isLocked && (
                    <button
                      type="button"
                      onClick={() => removeSubDoc(activeElection.id, 'sources', s.id)}
                      className="text-[10px] font-mono uppercase text-geotrexx-crimson hover:underline cursor-pointer"
                    >
                      Del
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Honest External API Connector Specification (Section 5, 11 & 19) */}
      <div className="border-2 border-geotrexx-black p-5 bg-white">
        <span className="text-[10px] font-mono font-bold uppercase tracking-widest text-geotrexx-crimson block">
          Automated Social Listening & Discovery Connectors (Honest Integration Architecture)
        </span>
        <h3 className="text-base font-black uppercase font-sans mb-2">
          Required Credentials for Scheduled External Collection Jobs
        </h3>
        <p className="text-xs font-mono text-gray-700 mb-4">
          GEOTREXX Consortium does not fabricate social listening metrics or bypass platform restrictions. Configure the official server-side credentials below to activate scheduled ingestion into this Firestore ledger.
        </p>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs font-mono">
            <thead>
              <tr className="border-b-2 border-geotrexx-black text-[10px] uppercase">
                <th className="py-2 pr-3">Platform Connector</th>
                <th className="py-2 pr-3">Required Env Var(s)</th>
                <th className="py-2 pr-3">Access Tier</th>
                <th className="py-2">Status</th>
              </tr>
            </thead>
            <tbody>
              {EXTERNAL_CONNECTOR_SPECS.map((c) => (
                <tr key={c.platform} className="border-b border-gray-200">
                  <td className="py-2 pr-3 font-bold">{c.platform}</td>
                  <td className="py-2 pr-3 text-geotrexx-crimson">{c.envVars}</td>
                  <td className="py-2 pr-3">{c.tier}</td>
                  <td className="py-2 uppercase">Awaiting Credentials</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
