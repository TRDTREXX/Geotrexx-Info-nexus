'use client';

import React, { useState } from 'react';
import { User } from 'firebase/auth';
import {
  CandidateProfileRecord,
  ELECTION_CATEGORY_PRESETS,
  ElectionCategory,
  ElectionPositionRecord,
  ElectionRecord,
  ElectionStatus,
  ElectoralStructure,
  EndorsementRecord,
  FieldReportRecord,
  PhotoLicense,
  PollRecord,
  ResearchSourceRecord,
  getCategoryPreset,
} from '../../types/consortium';
import {
  createElection,
  createStarterElectionWorkspace,
  deleteElectionCascade,
  removeSubDoc,
  saveCandidateProfile,
  savePosition,
  updateElection,
} from '../../services/electionEngineDb';
import { compressPortraitFile } from '../../services/consortiumDb';

interface Props {
  mode: 'elections' | 'candidates';
  user: User | null;
  elections: ElectionRecord[];
  activeElection: ElectionRecord | null;
  onSelectElection: (id: string) => void;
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

const UPGRADE_COVERAGE_MATRIX = [
  { module: 'Multi-Election Isolation (14 Categories incl. Church & SRC)', original: 'Hardcoded NPP card only', upgraded: 'Live Firestore /elections registry + category frameworks' },
  { module: 'Candidate Intelligence & Portrait Copyright Verification', original: 'Name, % & unverified upload', upgraded: 'Full bio, education, promises, attribution, licence & verification gate' },
  { module: 'Polling & Survey Engine + Non-Probability MOE Guard', original: 'Not present', upgraded: 'Full methodology disclosure; auto-blocks MOE on convenience polls' },
  { module: 'Ground Appeal & Delegate Intelligence', original: 'Single static text line', upgraded: 'Enumerator field reports by region/branch + verification queue' },
  { module: 'Endorsement & Influence Tracking', original: 'Not present', upgraded: 'Confirmed / Reported / Unverified / Denied / Withdrawn ledger' },
  { module: 'GEOTREXX IndexTM & Sufficiency-Gated Forecasting', original: 'Manual percentages only', upgraded: 'Configurable weights, missing-data guard, scenario & official variance' },
  { module: 'Source Verification & Social API Connectors', original: 'Not present', upgraded: 'Tiered evidence ledger + honest connector credential specs' },
  { module: 'AP-Style Projection Card & PNG/PDF Export', original: 'Standalone local card', upgraded: '100% preserved + 1-click sync from any Firestore election' },
];

export const ElectionSetupAndCandidates: React.FC<Props> = ({
  mode,
  user,
  elections,
  activeElection,
  onSelectElection,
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
  const [confirmDeleteElec, setConfirmDeleteElec] = useState(false);

  // Create Election Form
  const [newCode, setNewCode] = useState(`GE-${new Date().getFullYear()}-01`);
  const [newName, setNewName] = useState('');
  const [newOrg, setNewOrg] = useState('');
  const [newCountry, setNewCountry] = useState('Ghana');
  const [newRegionScope, setNewRegionScope] = useState('');
  const [newCategory, setNewCategory] = useState<ElectionCategory>('party_executive');
  const [newStructure, setNewStructure] = useState<ElectoralStructure>('delegate_college');
  const [newPopulation, setNewPopulation] = useState<number>(5000);
  const [newVotingDate, setNewVotingDate] = useState('');
  const [newNominationPeriod, setNewNominationPeriod] = useState('');
  const [newCampaignPeriod, setNewCampaignPeriod] = useState('');
  const [newDataPeriod, setNewDataPeriod] = useState('');
  const [newFramework, setNewFramework] = useState(
    getCategoryPreset('party_executive').defaultFramework
  );
  const [newMethodology, setNewMethodology] = useState('');

  // Position Form
  const [posTitle, setPosTitle] = useState('');
  const [posSeats, setPosSeats] = useState(1);
  const [posCallStatus, setPosCallStatus] = useState('MONITORING');
  const [posIntelSignal, setPosIntelSignal] = useState('');
  const [posVolatile, setPosVolatile] = useState(false);

  // Candidate Intelligence Form
  const [editingCandId, setEditingCandId] = useState<string>('');
  const [candPosId, setCandPosId] = useState('');
  const [candName, setCandName] = useState('');
  const [candAffiliation, setCandAffiliation] = useState('');
  const [candRegion, setCandRegion] = useState('');
  const [candCurrentPos, setCandCurrentPos] = useState('');
  const [candBio, setCandBio] = useState('');
  const [candEdu, setCandEdu] = useState('');
  const [candExp, setCandExp] = useState('');
  const [candPromises, setCandPromises] = useState('');
  const [candPhotoUrl, setCandPhotoUrl] = useState('');
  const [candPhotoAttr, setCandPhotoAttr] = useState('');
  const [candPhotoLicense, setCandPhotoLicense] = useState<PhotoLicense>('original_upload');
  const [candPhotoVerified, setCandPhotoVerified] = useState(false);
  const [candRec, setCandRec] = useState('');
  const [candFav, setCandFav] = useState('');
  const [candAcc, setCandAcc] = useState('');
  const [candMom, setCandMom] = useState('');
  const [candMentions, setCandMentions] = useState('0');
  const [candSentPos, setCandSentPos] = useState('0');
  const [candSentNeg, setCandSentNeg] = useState('0');
  const [candSentNeu, setCandSentNeu] = useState('0');
  const [candOfficialPct, setCandOfficialPct] = useState('');
  const [candLead, setCandLead] = useState(false);

  const handleCategoryChange = (cat: ElectionCategory) => {
    setNewCategory(cat);
    const preset = getCategoryPreset(cat);
    setNewStructure(preset.defaultStructure);
    setNewFramework(preset.defaultFramework);
  };

  const handleCreateElection = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) {
      onNotice('error', 'SIGN IN WITH GOOGLE TO CREATE AN ELECTION.');
      return;
    }
    if (!newName.trim() || !newOrg.trim()) {
      onNotice('error', 'ELECTION NAME AND ORGANISATION ARE REQUIRED.');
      return;
    }
    try {
      setBusy(true);
      const preset = getCategoryPreset(newCategory);
      const id = await createElection(user, {
        code: newCode || `GE-${Date.now().toString().slice(-4)}`,
        name: newName,
        organisation: newOrg,
        country: newCountry || 'Ghana',
        regionScope: newRegionScope,
        category: newCategory,
        electoralStructure: newStructure,
        voterPopulation: newPopulation,
        nominationPeriod: newNominationPeriod,
        campaignPeriod: newCampaignPeriod,
        votingDate: newVotingDate,
        dataCollectionPeriod: newDataPeriod,
        researchFramework: newFramework || preset.defaultFramework,
        methodology: newMethodology || preset.defaultFramework,
        indexWeights: preset.defaultWeights,
        indexVersion: 'v1.0',
        status: 'active',
      });
      onSelectElection(id);
      setNewName('');
      setNewOrg('');
      setNewRegionScope('');
      setNewMethodology('');
      onNotice('success', `CREATED ELECTION: ${newCode}`);
    } catch (err) {
      if (err instanceof Error && err.message.startsWith('{')) onFatalError(err);
      else onNotice('error', err instanceof Error ? err.message : 'Failed to create election.');
    } finally {
      setBusy(false);
    }
  };

  const handleCreateStarter = async (
    template: 'party_conference' | 'church_synod' | 'university_src'
  ) => {
    if (!user) {
      onNotice('error', 'SIGN IN WITH GOOGLE TO INITIALIZE AN ELECTION TEMPLATE.');
      return;
    }
    try {
      setBusy(true);
      const id = await createStarterElectionWorkspace(user, template);
      onSelectElection(id);
      onNotice('success', 'INITIALIZED MULTI-ELECTION WORKSPACE IN FIRESTORE.');
    } catch (err) {
      if (err instanceof Error && err.message.startsWith('{')) onFatalError(err);
      else onNotice('error', err instanceof Error ? err.message : 'Failed to initialize template.');
    } finally {
      setBusy(false);
    }
  };

  const handleUpdateElectionStatus = async (status: ElectionStatus) => {
    if (!user || !activeElection) return;
    try {
      setBusy(true);
      await updateElection(activeElection.id, user, {
        code: activeElection.code,
        name: activeElection.name,
        organisation: activeElection.organisation,
        country: activeElection.country,
        regionScope: activeElection.regionScope,
        category: activeElection.category,
        electoralStructure: activeElection.electoralStructure,
        voterPopulation: activeElection.voterPopulation,
        nominationPeriod: activeElection.nominationPeriod,
        campaignPeriod: activeElection.campaignPeriod,
        votingDate: activeElection.votingDate,
        dataCollectionPeriod: activeElection.dataCollectionPeriod,
        researchFramework: activeElection.researchFramework,
        methodology: activeElection.methodology,
        indexWeights: activeElection.indexWeights,
        indexVersion: activeElection.indexVersion,
        status,
      });
      onNotice('success', `ELECTION STATUS SET TO ${status.toUpperCase()}.`);
    } catch (err) {
      if (err instanceof Error && err.message.startsWith('{')) onFatalError(err);
      else onNotice('error', err instanceof Error ? err.message : 'Status update failed.');
    } finally {
      setBusy(false);
    }
  };

  const handleDeleteActiveElection = async () => {
    if (!activeElection) return;
    if (!confirmDeleteElec) {
      setConfirmDeleteElec(true);
      return;
    }
    try {
      setBusy(true);
      await deleteElectionCascade(activeElection.id, {
        positions: positions.map((p) => p.id),
        candidates: candidates.map((c) => c.id),
        polls: polls.map((p) => p.id),
        fieldReports: fieldReports.map((f) => f.id),
        endorsements: endorsements.map((e) => e.id),
        sources: sources.map((s) => s.id),
      });
      onSelectElection('');
      setConfirmDeleteElec(false);
      onNotice('success', 'ELECTION AND ALL CHILD RESEARCH RECORDS DELETED.');
    } catch (err) {
      if (err instanceof Error && err.message.startsWith('{')) onFatalError(err);
      else onNotice('error', err instanceof Error ? err.message : 'Delete failed.');
    } finally {
      setBusy(false);
    }
  };

  const handleAddPosition = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !activeElection || !posTitle.trim()) return;
    try {
      setBusy(true);
      await savePosition(activeElection.id, activeElection.ownerId, {
        title: posTitle,
        seats: posSeats,
        sortOrder: positions.length,
        volatile: posVolatile,
        callStatus: posCallStatus,
        intelSignal: posIntelSignal,
      });
      setPosTitle('');
      setPosIntelSignal('');
      setPosVolatile(false);
      onNotice('success', `POSITION ADDED: ${posTitle.toUpperCase()}`);
    } catch (err) {
      if (err instanceof Error && err.message.startsWith('{')) onFatalError(err);
      else onNotice('error', err instanceof Error ? err.message : 'Failed to save position.');
    } finally {
      setBusy(false);
    }
  };

  const resetCandidateForm = () => {
    setEditingCandId('');
    setCandName('');
    setCandAffiliation('');
    setCandRegion('');
    setCandCurrentPos('');
    setCandBio('');
    setCandEdu('');
    setCandExp('');
    setCandPromises('');
    setCandPhotoUrl('');
    setCandPhotoAttr('');
    setCandPhotoLicense('original_upload');
    setCandPhotoVerified(false);
    setCandRec('');
    setCandFav('');
    setCandAcc('');
    setCandMom('');
    setCandMentions('0');
    setCandSentPos('0');
    setCandSentNeg('0');
    setCandSentNeu('0');
    setCandOfficialPct('');
    setCandLead(false);
  };

  const startEditCandidate = (c: CandidateProfileRecord) => {
    setEditingCandId(c.id);
    setCandPosId(c.positionId);
    setCandName(c.fullName);
    setCandAffiliation(c.affiliation);
    setCandRegion(c.constituencyRegion);
    setCandCurrentPos(c.currentPosition);
    setCandBio(c.biography);
    setCandEdu(c.education);
    setCandExp(c.experience);
    setCandPromises(c.campaignPromises);
    setCandPhotoUrl(c.photoUrl);
    setCandPhotoAttr(c.photoAttribution);
    setCandPhotoLicense(c.photoLicense);
    setCandPhotoVerified(c.photoVerified);
    setCandRec(c.recognitionScore >= 0 ? String(c.recognitionScore) : '');
    setCandFav(c.favourabilityScore >= 0 ? String(c.favourabilityScore) : '');
    setCandAcc(c.acceptabilityScore >= 0 ? String(c.acceptabilityScore) : '');
    setCandMom(c.campaignMomentum >= 0 ? String(c.campaignMomentum) : '');
    setCandMentions(String(c.socialMentions));
    setCandSentPos(String(c.sentimentPositive));
    setCandSentNeg(String(c.sentimentNegative));
    setCandSentNeu(String(c.sentimentNeutral));
    setCandOfficialPct(c.officialResultPct >= 0 ? String(c.officialResultPct) : '');
    setCandLead(c.isLead);
  };

  const handleCandidatePhotoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const dataUrl = await compressPortraitFile(file);
      setCandPhotoUrl(dataUrl);
      setCandPhotoLicense('original_upload');
      if (!candPhotoAttr) setCandPhotoAttr('GEOTREXX Editorial Upload');
    } catch (err) {
      onNotice('error', err instanceof Error ? err.message : 'Photo compression failed.');
    }
  };

  const parseOptionalMetric = (val: string): number => {
    const trimmed = val.trim();
    if (!trimmed) return -1;
    const n = parseFloat(trimmed);
    return Number.isFinite(n) ? n : -1;
  };

  const handleSaveCandidate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !activeElection) return;
    const targetPos = candPosId || positions[0]?.id;
    if (!targetPos) {
      onNotice('error', 'CREATE AT LEAST ONE CONTESTED POSITION BEFORE ADDING CANDIDATES.');
      return;
    }
    if (!candName.trim()) {
      onNotice('error', 'CANDIDATE FULL NAME IS REQUIRED.');
      return;
    }

    try {
      setBusy(true);
      await saveCandidateProfile(
        activeElection.id,
        activeElection.ownerId,
        {
          positionId: targetPos,
          fullName: candName,
          affiliation: candAffiliation,
          constituencyRegion: candRegion,
          currentPosition: candCurrentPos,
          biography: candBio,
          education: candEdu,
          experience: candExp,
          campaignPromises: candPromises,
          photoUrl: candPhotoUrl,
          photoAttribution: candPhotoAttr,
          photoLicense: candPhotoLicense,
          photoVerified: candPhotoVerified,
          recognitionScore: parseOptionalMetric(candRec),
          favourabilityScore: parseOptionalMetric(candFav),
          acceptabilityScore: parseOptionalMetric(candAcc),
          campaignMomentum: parseOptionalMetric(candMom),
          socialMentions: parseInt(candMentions, 10) || 0,
          sentimentPositive: parseFloat(candSentPos) || 0,
          sentimentNegative: parseFloat(candSentNeg) || 0,
          sentimentNeutral: parseFloat(candSentNeu) || 0,
          officialResultPct: parseOptionalMetric(candOfficialPct),
          isLead: candLead,
        },
        editingCandId || undefined
      );
      onNotice(
        'success',
        editingCandId
          ? `UPDATED CANDIDATE PROFILE: ${candName}`
          : `REGISTERED CANDIDATE: ${candName}`
      );
      resetCandidateForm();
    } catch (err) {
      if (err instanceof Error && err.message.startsWith('{')) onFatalError(err);
      else onNotice('error', err instanceof Error ? err.message : 'Failed to save candidate.');
    } finally {
      setBusy(false);
    }
  };

  if (mode === 'elections') {
    const verifiedPolls = polls.filter((p) => p.verified).length;
    const verifiedField = fieldReports.filter((f) => f.verificationStatus === 'verified').length;
    const verifiedSources = sources.filter((s) => s.verificationStatus === 'verified').length;

    return (
      <div className="space-y-8">
        {/* KPI Telemetry Strip */}
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
          {[
            { label: 'Active Elections', value: elections.length },
            { label: 'Positions', value: positions.length },
            { label: 'Candidates', value: candidates.length },
            { label: 'Verified Polls', value: `${verifiedPolls}/${polls.length}` },
            { label: 'Field Reports', value: `${verifiedField}/${fieldReports.length}` },
            { label: 'Verified Sources', value: `${verifiedSources}/${sources.length}` },
          ].map((stat) => (
            <div key={stat.label} className="border-2 border-geotrexx-black p-3 bg-white">
              <span className="block text-[10px] font-mono font-bold uppercase tracking-wider text-geotrexx-crimson">
                {stat.label}
              </span>
              <span className="text-2xl font-mono font-black text-geotrexx-black">
                {stat.value}
              </span>
            </div>
          ))}
        </div>

        {/* Active Election Configuration Panel */}
        {activeElection && (
          <div className="border-2 border-geotrexx-black border-l-[10px] border-l-geotrexx-crimson p-5 bg-white">
            <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 border-b border-geotrexx-black pb-4 mb-4">
              <div>
                <span className="text-[10px] font-mono font-bold uppercase tracking-widest text-geotrexx-crimson block">
                  {activeElection.code} | {getCategoryPreset(activeElection.category).sector} |{' '}
                  {getCategoryPreset(activeElection.category).label}
                </span>
                <h2 className="text-xl font-black uppercase text-geotrexx-black font-sans">
                  {activeElection.name}
                </h2>
                <p className="text-xs font-mono text-geotrexx-black mt-0.5">
                  {activeElection.organisation} | {activeElection.country}
                  {activeElection.regionScope ? ` | ${activeElection.regionScope}` : ''}
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <select
                  value={activeElection.status}
                  disabled={busy || isLocked}
                  onChange={(e) => handleUpdateElectionStatus(e.target.value as ElectionStatus)}
                  className="border border-geotrexx-black px-2.5 py-1.5 text-xs font-mono font-bold uppercase bg-white"
                >
                  <option value="draft">Draft</option>
                  <option value="active">Active</option>
                  <option value="review">Under Review</option>
                  <option value="published">Published</option>
                  <option value="archived">Archived (Locked)</option>
                </select>
                {!isLocked && (
                  <button
                    type="button"
                    disabled={busy}
                    onClick={handleDeleteActiveElection}
                    className={`px-3 py-1.5 border border-geotrexx-black text-xs font-mono font-bold uppercase cursor-pointer ${
                      confirmDeleteElec
                        ? 'bg-geotrexx-crimson text-white border-geotrexx-crimson'
                        : 'bg-white text-geotrexx-crimson hover:bg-geotrexx-black hover:text-white'
                    }`}
                  >
                    {confirmDeleteElec ? 'Confirm Cascade Delete' : 'Delete Election'}
                  </button>
                )}
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs font-mono">
              <div className="border border-gray-300 p-3">
                <span className="block text-[10px] font-bold uppercase text-geotrexx-crimson">
                  Electoral Structure & Population
                </span>
                <p className="font-bold uppercase mt-1">
                  {activeElection.electoralStructure.replace(/_/g, ' ')}
                </p>
                <p className="text-[11px]">
                  Population: {activeElection.voterPopulation.toLocaleString()} eligible voters/delegates
                </p>
              </div>
              <div className="border border-gray-300 p-3">
                <span className="block text-[10px] font-bold uppercase text-geotrexx-crimson">
                  Election Schedule
                </span>
                <p className="mt-1">Voting Date: {activeElection.votingDate || 'TBD'}</p>
                <p className="text-[11px]">
                  Field Collection: {activeElection.dataCollectionPeriod || 'Ongoing'}
                </p>
              </div>
              <div className="border border-gray-300 p-3">
                <span className="block text-[10px] font-bold uppercase text-geotrexx-crimson">
                  Research Framework ({activeElection.indexVersion})
                </span>
                <p className="mt-1 text-[11px]">{activeElection.researchFramework}</p>
              </div>
            </div>
          </div>
        )}

        {/* Quick Multi-Sector Starter Templates */}
        <div className="border-2 border-geotrexx-black p-5 bg-white">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 mb-4 pb-3 border-b border-geotrexx-black">
            <div>
              <span className="text-[10px] font-mono font-bold uppercase tracking-widest text-geotrexx-crimson block">
                Multi-Sector Quick Launch
              </span>
              <h3 className="text-base font-black uppercase font-sans">
                Initialize Isolated Election Workspace (Political, Christian Leadership, or SRC)
              </h3>
            </div>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                disabled={busy || !user}
                onClick={() => handleCreateStarter('party_conference')}
                className="px-3 py-1.5 border border-geotrexx-black bg-geotrexx-black text-white text-[11px] font-mono font-bold uppercase hover:bg-geotrexx-crimson transition-colors cursor-pointer disabled:opacity-40"
              >
                + Party Delegate Conference
              </button>
              <button
                type="button"
                disabled={busy || !user}
                onClick={() => handleCreateStarter('church_synod')}
                className="px-3 py-1.5 border border-geotrexx-black bg-white text-geotrexx-black text-[11px] font-mono font-bold uppercase hover:bg-geotrexx-black hover:text-white transition-colors cursor-pointer disabled:opacity-40"
              >
                + Christian / Church Leadership
              </button>
              <button
                type="button"
                disabled={busy || !user}
                onClick={() => handleCreateStarter('university_src')}
                className="px-3 py-1.5 border border-geotrexx-black bg-white text-geotrexx-black text-[11px] font-mono font-bold uppercase hover:bg-geotrexx-black hover:text-white transition-colors cursor-pointer disabled:opacity-40"
              >
                + University SRC Election
              </button>
            </div>
          </div>

          {/* Create Custom Election Form */}
          <form onSubmit={handleCreateElection} className="space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
              <div>
                <label className="block text-[10px] font-mono font-bold uppercase mb-1">
                  Election Code *
                </label>
                <input
                  value={newCode}
                  onChange={(e) => setNewCode(e.target.value)}
                  maxLength={64}
                  required
                  className="w-full border border-geotrexx-black px-2.5 py-1.5 text-xs font-mono"
                />
              </div>
              <div className="md:col-span-2">
                <label className="block text-[10px] font-mono font-bold uppercase mb-1">
                  Election Name *
                </label>
                <input
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                  maxLength={200}
                  required
                  placeholder="e.g. 2026 General Council Leadership Election"
                  className="w-full border border-geotrexx-black px-2.5 py-1.5 text-xs font-bold"
                />
              </div>
              <div>
                <label className="block text-[10px] font-mono font-bold uppercase mb-1">
                  Category (14 Sectors) *
                </label>
                <select
                  value={newCategory}
                  onChange={(e) => handleCategoryChange(e.target.value as ElectionCategory)}
                  className="w-full border border-geotrexx-black px-2.5 py-1.5 text-xs font-mono bg-white"
                >
                  {ELECTION_CATEGORY_PRESETS.map((p) => (
                    <option key={p.id} value={p.id}>
                      [{p.sector}] {p.label}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
              <div>
                <label className="block text-[10px] font-mono font-bold uppercase mb-1">
                  Organisation / Institution *
                </label>
                <input
                  value={newOrg}
                  onChange={(e) => setNewOrg(e.target.value)}
                  maxLength={160}
                  required
                  placeholder="Party, Church, University or Body"
                  className="w-full border border-geotrexx-black px-2.5 py-1.5 text-xs"
                />
              </div>
              <div>
                <label className="block text-[10px] font-mono font-bold uppercase mb-1">
                  Electoral Structure
                </label>
                <select
                  value={newStructure}
                  onChange={(e) => setNewStructure(e.target.value as ElectoralStructure)}
                  className="w-full border border-geotrexx-black px-2.5 py-1.5 text-xs font-mono bg-white"
                >
                  <option value="delegate_college">Delegate College</option>
                  <option value="general_electorate">General Electorate</option>
                  <option value="denominational_council">Denominational / Church Council</option>
                  <option value="student_body">Student Body</option>
                  <option value="association_members">Association Members</option>
                  <option value="board_hybrid">Corporate / Institutional Board</option>
                </select>
              </div>
              <div>
                <label className="block text-[10px] font-mono font-bold uppercase mb-1">
                  Voter / Delegate Population
                </label>
                <input
                  type="number"
                  min={0}
                  value={newPopulation}
                  onChange={(e) => setNewPopulation(parseInt(e.target.value, 10) || 0)}
                  className="w-full border border-geotrexx-black px-2.5 py-1.5 text-xs font-mono"
                />
              </div>
              <div>
                <label className="block text-[10px] font-mono font-bold uppercase mb-1">
                  Voting Date
                </label>
                <input
                  type="date"
                  value={newVotingDate}
                  onChange={(e) => setNewVotingDate(e.target.value)}
                  className="w-full border border-geotrexx-black px-2.5 py-1.5 text-xs font-mono"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
              <div>
                <label className="block text-[10px] font-mono font-bold uppercase mb-1">
                  Country
                </label>
                <input
                  value={newCountry}
                  onChange={(e) => setNewCountry(e.target.value)}
                  className="w-full border border-geotrexx-black px-2.5 py-1.5 text-xs font-mono"
                />
              </div>
              <div>
                <label className="block text-[10px] font-mono font-bold uppercase mb-1">
                  Region / Geographic Scope
                </label>
                <input
                  value={newRegionScope}
                  onChange={(e) => setNewRegionScope(e.target.value)}
                  placeholder="National / 16 Regions / Campus"
                  className="w-full border border-geotrexx-black px-2.5 py-1.5 text-xs font-mono"
                />
              </div>
              <div>
                <label className="block text-[10px] font-mono font-bold uppercase mb-1">
                  Nomination / Campaign Window
                </label>
                <input
                  value={newCampaignPeriod}
                  onChange={(e) => {
                    setNewCampaignPeriod(e.target.value);
                    setNewNominationPeriod(e.target.value);
                  }}
                  placeholder="Oct - Nov 2026"
                  className="w-full border border-geotrexx-black px-2.5 py-1.5 text-xs font-mono"
                />
              </div>
              <div>
                <label className="block text-[10px] font-mono font-bold uppercase mb-1">
                  Data Collection Period
                </label>
                <input
                  value={newDataPeriod}
                  onChange={(e) => setNewDataPeriod(e.target.value)}
                  placeholder="Nov 2026"
                  className="w-full border border-geotrexx-black px-2.5 py-1.5 text-xs font-mono"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              <div>
                <label className="block text-[10px] font-mono font-bold uppercase mb-1">
                  Configured Research Framework
                </label>
                <input
                  value={newFramework}
                  onChange={(e) => setNewFramework(e.target.value)}
                  className="w-full border border-geotrexx-black px-2.5 py-1.5 text-xs font-mono"
                />
              </div>
              <div>
                <label className="block text-[10px] font-mono font-bold uppercase mb-1">
                  Methodology Statement
                </label>
                <input
                  value={newMethodology}
                  onChange={(e) => setNewMethodology(e.target.value)}
                  placeholder="Describe sampling, delegate structure, or privacy safeguards..."
                  className="w-full border border-geotrexx-black px-2.5 py-1.5 text-xs font-mono"
                />
              </div>
            </div>

            <div className="flex justify-end">
              <button
                type="submit"
                disabled={busy || !user}
                className="px-6 py-2 bg-geotrexx-crimson text-white text-xs font-mono font-bold uppercase tracking-widest hover:bg-geotrexx-black transition-colors cursor-pointer disabled:opacity-40"
              >
                {busy ? 'Creating...' : '+ Register Election in Database'}
              </button>
            </div>
          </form>
        </div>

        {/* Original vs Master Brief Upgrade Alignment Matrix */}
        <div className="border-2 border-geotrexx-black p-5 bg-white">
          <span className="text-[10px] font-mono font-bold uppercase tracking-widest text-geotrexx-crimson block mb-1">
            Architecture Audit | Original Studio vs Master Upgrade Brief
          </span>
          <h3 className="text-base font-black uppercase font-sans mb-4">
            Upgraded Module Coverage Status
          </h3>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b-2 border-geotrexx-black font-mono uppercase text-[10px]">
                  <th className="py-2 pr-3">Master Brief Module</th>
                  <th className="py-2 pr-3">Original Consortium Studio</th>
                  <th className="py-2">Upgraded Engine Implementation</th>
                </tr>
              </thead>
              <tbody>
                {UPGRADE_COVERAGE_MATRIX.map((row) => (
                  <tr key={row.module} className="border-b border-gray-200">
                    <td className="py-2 pr-3 font-bold">{row.module}</td>
                    <td className="py-2 pr-3 font-mono text-gray-600">{row.original}</td>
                    <td className="py-2 font-mono text-geotrexx-black">{row.upgraded}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    );
  }

  // MODE === 'candidates': Positions & Candidate Intelligence
  if (!activeElection) {
    return (
      <div className="border-2 border-geotrexx-black p-8 text-center bg-white">
        <p className="text-xs font-mono font-bold uppercase text-geotrexx-crimson">
          Select or create an election in Tab 1 first to manage positions and candidate intelligence.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-8">
      {/* Contested Positions Manager */}
      <div className="border-2 border-geotrexx-black p-5 bg-white">
        <span className="text-[10px] font-mono font-bold uppercase tracking-widest text-geotrexx-crimson block">
          Contested Offices & Leadership Portfolios ({positions.length})
        </span>
        <h3 className="text-lg font-black uppercase font-sans mb-4">
          Positions for {activeElection.name}
        </h3>

        <form onSubmit={handleAddPosition} className="grid grid-cols-1 md:grid-cols-12 gap-3 mb-5">
          <input
            value={posTitle}
            onChange={(e) => setPosTitle(e.target.value)}
            disabled={isLocked}
            placeholder="Office Title (e.g. General Secretary, Presiding Bishop, SRC President)"
            className="md:col-span-4 border border-geotrexx-black px-2.5 py-1.5 text-xs font-bold uppercase"
          />
          <input
            value={posCallStatus}
            onChange={(e) => setPosCallStatus(e.target.value)}
            disabled={isLocked}
            placeholder="Call Badge"
            className="md:col-span-2 border border-geotrexx-black px-2.5 py-1.5 text-xs font-mono uppercase"
          />
          <input
            value={posIntelSignal}
            onChange={(e) => setPosIntelSignal(e.target.value)}
            disabled={isLocked}
            placeholder="Key Intelligence Signal"
            className="md:col-span-3 border border-geotrexx-black px-2.5 py-1.5 text-xs font-mono uppercase"
          />
          <label className="md:col-span-1 flex items-center gap-1 text-[10px] font-mono font-bold uppercase cursor-pointer">
            <input
              type="checkbox"
              checked={posVolatile}
              disabled={isLocked}
              onChange={(e) => setPosVolatile(e.target.checked)}
            />
            Volatile
          </label>
          <button
            type="submit"
            disabled={busy || isLocked}
            className="md:col-span-2 px-3 py-1.5 bg-geotrexx-black text-white text-xs font-mono font-bold uppercase hover:bg-geotrexx-crimson cursor-pointer disabled:opacity-40"
          >
            + Add Position
          </button>
        </form>

        {positions.length === 0 ? (
          <p className="text-xs font-mono text-gray-600">No positions added yet.</p>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {positions.map((pos) => {
              const posCandCount = candidates.filter((c) => c.positionId === pos.id).length;
              return (
                <div
                  key={pos.id}
                  className={`border-2 border-geotrexx-black border-l-[8px] p-3 flex justify-between items-start gap-2 ${
                    pos.volatile ? 'border-l-geotrexx-black' : 'border-l-geotrexx-crimson'
                  }`}
                >
                  <div>
                    <h4 className="text-sm font-black uppercase">{pos.title}</h4>
                    <p className="text-[10px] font-mono uppercase text-geotrexx-crimson font-bold">
                      {pos.callStatus} | {posCandCount} Candidate(s)
                    </p>
                    {pos.intelSignal && (
                      <p className="text-[10px] font-mono mt-0.5">{pos.intelSignal}</p>
                    )}
                  </div>
                  {!isLocked && (
                    <button
                      type="button"
                      onClick={() => removeSubDoc(activeElection.id, 'positions', pos.id)}
                      className="text-[10px] font-mono font-bold uppercase text-geotrexx-crimson hover:underline cursor-pointer"
                    >
                      Remove
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Candidate Intelligence Profile Editor */}
      <div className="border-2 border-geotrexx-black p-5 bg-white">
        <div className="flex justify-between items-center border-b border-geotrexx-black pb-3 mb-4">
          <div>
            <span className="text-[10px] font-mono font-bold uppercase tracking-widest text-geotrexx-crimson block">
              Candidate Intelligence & Copyright-Verified Portrait Manager
            </span>
            <h3 className="text-lg font-black uppercase font-sans">
              {editingCandId ? `Editing Profile: ${candName}` : 'Register Candidate Profile'}
            </h3>
          </div>
          {editingCandId && (
            <button
              type="button"
              onClick={resetCandidateForm}
              className="px-3 py-1 border border-geotrexx-black text-xs font-mono font-bold uppercase cursor-pointer"
            >
              Cancel Edit
            </button>
          )}
        </div>

        <form onSubmit={handleSaveCandidate} className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
            <div>
              <label className="block text-[10px] font-mono font-bold uppercase mb-1">
                Contested Position *
              </label>
              <select
                value={candPosId || positions[0]?.id || ''}
                onChange={(e) => setCandPosId(e.target.value)}
                disabled={isLocked}
                className="w-full border border-geotrexx-black px-2.5 py-1.5 text-xs font-mono bg-white"
              >
                {positions.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.title}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-[10px] font-mono font-bold uppercase mb-1">
                Full Name *
              </label>
              <input
                value={candName}
                onChange={(e) => setCandName(e.target.value)}
                disabled={isLocked}
                required
                placeholder="Candidate Full Name"
                className="w-full border border-geotrexx-black px-2.5 py-1.5 text-xs font-bold"
              />
            </div>
            <div>
              <label className="block text-[10px] font-mono font-bold uppercase mb-1">
                Affiliation / Party / Church / Hall
              </label>
              <input
                value={candAffiliation}
                onChange={(e) => setCandAffiliation(e.target.value)}
                disabled={isLocked}
                className="w-full border border-geotrexx-black px-2.5 py-1.5 text-xs"
              />
            </div>
            <div>
              <label className="block text-[10px] font-mono font-bold uppercase mb-1">
                Region / Constituency / Diocese
              </label>
              <input
                value={candRegion}
                onChange={(e) => setCandRegion(e.target.value)}
                disabled={isLocked}
                className="w-full border border-geotrexx-black px-2.5 py-1.5 text-xs"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            <input
              value={candCurrentPos}
              onChange={(e) => setCandCurrentPos(e.target.value)}
              disabled={isLocked}
              placeholder="Current Office / Role"
              className="border border-geotrexx-black px-2.5 py-1.5 text-xs"
            />
            <input
              value={candEdu}
              onChange={(e) => setCandEdu(e.target.value)}
              disabled={isLocked}
              placeholder="Verified Educational Background"
              className="border border-geotrexx-black px-2.5 py-1.5 text-xs"
            />
            <input
              value={candExp}
              onChange={(e) => setCandExp(e.target.value)}
              disabled={isLocked}
              placeholder="Previous Leadership / Institutional Experience"
              className="border border-geotrexx-black px-2.5 py-1.5 text-xs"
            />
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <textarea
              rows={2}
              value={candBio}
              onChange={(e) => setCandBio(e.target.value)}
              disabled={isLocked}
              placeholder="Verified Biography & Public Profile..."
              className="border border-geotrexx-black px-2.5 py-1.5 text-xs"
            />
            <textarea
              rows={2}
              value={candPromises}
              onChange={(e) => setCandPromises(e.target.value)}
              disabled={isLocked}
              placeholder="Key Campaign Commitments / Platform..."
              className="border border-geotrexx-black px-2.5 py-1.5 text-xs"
            />
          </div>

          {/* Portrait Attribution & Usage-Rights Verification Box */}
          <div className="border border-geotrexx-black p-3 bg-white">
            <span className="block text-[10px] font-mono font-bold uppercase text-geotrexx-crimson mb-2">
              Portrait Asset, Source Attribution & Usage-Rights Clearance
            </span>
            <div className="grid grid-cols-1 md:grid-cols-12 gap-2 items-center">
              <label className="md:col-span-2 px-2.5 py-1.5 bg-geotrexx-black text-white hover:bg-geotrexx-crimson text-[10px] font-mono font-bold uppercase text-center cursor-pointer">
                {candPhotoUrl ? 'Replace Upload' : '+ Upload Portrait'}
                <input
                  type="file"
                  accept="image/*"
                  disabled={isLocked}
                  onChange={handleCandidatePhotoUpload}
                  className="hidden"
                />
              </label>
              <input
                value={candPhotoUrl.startsWith('data:') ? '' : candPhotoUrl}
                onChange={(e) => setCandPhotoUrl(e.target.value)}
                disabled={isLocked}
                placeholder="or Verified Image URL"
                className="md:col-span-3 border border-geotrexx-black px-2 py-1 text-xs font-mono"
              />
              <input
                value={candPhotoAttr}
                onChange={(e) => setCandPhotoAttr(e.target.value)}
                disabled={isLocked}
                placeholder="Publisher / Photographer / Source URL"
                className="md:col-span-3 border border-geotrexx-black px-2 py-1 text-xs font-mono"
              />
              <select
                value={candPhotoLicense}
                onChange={(e) => setCandPhotoLicense(e.target.value as PhotoLicense)}
                disabled={isLocked}
                className="md:col-span-2 border border-geotrexx-black px-2 py-1 text-xs font-mono bg-white"
              >
                <option value="original_upload">Original Upload</option>
                <option value="editorial_licensed">Editorial Licensed</option>
                <option value="creative_commons">Creative Commons</option>
                <option value="public_domain">Public Domain</option>
                <option value="unverified">Unverified Rights</option>
              </select>
              <label className="md:col-span-2 flex items-center gap-1.5 text-[10px] font-mono font-bold uppercase cursor-pointer">
                <input
                  type="checkbox"
                  checked={candPhotoVerified}
                  disabled={isLocked}
                  onChange={(e) => setCandPhotoVerified(e.target.checked)}
                />
                Rights Verified
              </label>
            </div>
          </div>

          {/* Research Performance Indicators (Blank = Unmeasured / Excluded from Index) */}
          <div className="border border-geotrexx-black p-3 bg-white">
            <span className="block text-[10px] font-mono font-bold uppercase text-geotrexx-crimson mb-2">
              Measured Research Indicators (Leave Blank if Unmeasured - Never Treated as Zero)
            </span>
            <div className="grid grid-cols-2 md:grid-cols-6 gap-2">
              <div>
                <label className="block text-[9px] font-mono uppercase">Recognition %</label>
                <input
                  type="number"
                  step="0.1"
                  min={0}
                  max={100}
                  value={candRec}
                  onChange={(e) => setCandRec(e.target.value)}
                  placeholder="Unmeasured"
                  className="w-full border border-geotrexx-black px-2 py-1 text-xs font-mono"
                />
              </div>
              <div>
                <label className="block text-[9px] font-mono uppercase">Favourability %</label>
                <input
                  type="number"
                  step="0.1"
                  min={0}
                  max={100}
                  value={candFav}
                  onChange={(e) => setCandFav(e.target.value)}
                  placeholder="Unmeasured"
                  className="w-full border border-geotrexx-black px-2 py-1 text-xs font-mono"
                />
              </div>
              <div>
                <label className="block text-[9px] font-mono uppercase">Acceptability %</label>
                <input
                  type="number"
                  step="0.1"
                  min={0}
                  max={100}
                  value={candAcc}
                  onChange={(e) => setCandAcc(e.target.value)}
                  placeholder="Unmeasured"
                  className="w-full border border-geotrexx-black px-2 py-1 text-xs font-mono"
                />
              </div>
              <div>
                <label className="block text-[9px] font-mono uppercase">Momentum (0-100)</label>
                <input
                  type="number"
                  step="0.1"
                  min={0}
                  max={100}
                  value={candMom}
                  onChange={(e) => setCandMom(e.target.value)}
                  placeholder="Unmeasured"
                  className="w-full border border-geotrexx-black px-2 py-1 text-xs font-mono"
                />
              </div>
              <div>
                <label className="block text-[9px] font-mono uppercase">Social Mentions</label>
                <input
                  type="number"
                  min={0}
                  value={candMentions}
                  onChange={(e) => setCandMentions(e.target.value)}
                  className="w-full border border-geotrexx-black px-2 py-1 text-xs font-mono"
                />
              </div>
              <div>
                <label className="block text-[9px] font-mono uppercase">Official Result %</label>
                <input
                  type="number"
                  step="0.1"
                  min={0}
                  max={100}
                  value={candOfficialPct}
                  onChange={(e) => setCandOfficialPct(e.target.value)}
                  placeholder="Post-election"
                  className="w-full border border-geotrexx-black px-2 py-1 text-xs font-mono"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 md:grid-cols-4 gap-2 mt-2">
              <div>
                <label className="block text-[9px] font-mono uppercase">Sentiment Pos %</label>
                <input
                  type="number"
                  min={0}
                  max={100}
                  value={candSentPos}
                  onChange={(e) => setCandSentPos(e.target.value)}
                  className="w-full border border-geotrexx-black px-2 py-1 text-xs font-mono"
                />
              </div>
              <div>
                <label className="block text-[9px] font-mono uppercase">Sentiment Neg %</label>
                <input
                  type="number"
                  min={0}
                  max={100}
                  value={candSentNeg}
                  onChange={(e) => setCandSentNeg(e.target.value)}
                  className="w-full border border-geotrexx-black px-2 py-1 text-xs font-mono"
                />
              </div>
              <div>
                <label className="block text-[9px] font-mono uppercase">Sentiment Neutral %</label>
                <input
                  type="number"
                  min={0}
                  max={100}
                  value={candSentNeu}
                  onChange={(e) => setCandSentNeu(e.target.value)}
                  className="w-full border border-geotrexx-black px-2 py-1 text-xs font-mono"
                />
              </div>
              <label className="flex items-center gap-1.5 text-[11px] font-mono font-bold uppercase pt-4 cursor-pointer">
                <input
                  type="checkbox"
                  checked={candLead}
                  onChange={(e) => setCandLead(e.target.checked)}
                />
                Crimson Front-Runner Flag
              </label>
            </div>
          </div>

          <div className="flex justify-end">
            <button
              type="submit"
              disabled={busy || isLocked}
              className="px-6 py-2 bg-geotrexx-crimson text-white text-xs font-mono font-bold uppercase tracking-widest hover:bg-geotrexx-black transition-colors cursor-pointer disabled:opacity-40"
            >
              {busy ? 'Saving...' : editingCandId ? 'Update Candidate Profile' : '+ Save Candidate Profile'}
            </button>
          </div>
        </form>
      </div>

      {/* Candidate Directory Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {candidates.map((c) => {
          const posTitleStr =
            positions.find((p) => p.id === c.positionId)?.title || 'Unassigned Position';
          return (
            <div key={c.id} className="border-2 border-geotrexx-black p-4 bg-white">
              <div className="flex items-start gap-4">
                <div
                  className={`w-16 h-16 rounded-full border-2 p-0.5 shrink-0 ${
                    c.isLead ? 'border-geotrexx-crimson' : 'border-geotrexx-black'
                  }`}
                >
                  <div className="w-full h-full rounded-full border border-geotrexx-black overflow-hidden flex items-center justify-center bg-white">
                    {c.photoUrl ? (
                      <img
                        src={c.photoUrl}
                        alt={c.fullName}
                        crossOrigin="anonymous"
                        className="w-full h-full object-cover object-top"
                      />
                    ) : (
                      <span className="text-xs font-mono font-black">
                        {c.fullName
                          .split(' ')
                          .slice(0, 2)
                          .map((s) => s[0])
                          .join('')
                          .toUpperCase()}
                      </span>
                    )}
                  </div>
                </div>

                <div className="flex-1 min-w-0">
                  <div className="flex justify-between items-start gap-2">
                    <div>
                      <span className="text-[10px] font-mono font-bold uppercase text-geotrexx-crimson block">
                        {posTitleStr}
                      </span>
                      <h4 className="text-base font-black text-geotrexx-black">{c.fullName}</h4>
                      <p className="text-[11px] font-mono text-gray-700">
                        {c.affiliation || 'Independent'}
                        {c.constituencyRegion ? ` | ${c.constituencyRegion}` : ''}
                      </p>
                    </div>
                    <div className="flex gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => startEditCandidate(c)}
                        className="text-[10px] font-mono font-bold uppercase border border-geotrexx-black px-2 py-0.5 hover:bg-geotrexx-black hover:text-white cursor-pointer"
                      >
                        Edit
                      </button>
                      {!isLocked && (
                        <button
                          type="button"
                          onClick={() => removeSubDoc(activeElection.id, 'candidates', c.id)}
                          className="text-[10px] font-mono font-bold uppercase text-geotrexx-crimson hover:underline cursor-pointer"
                        >
                          Del
                        </button>
                      )}
                    </div>
                  </div>

                  {c.biography && <p className="text-xs mt-2 line-clamp-2">{c.biography}</p>}

                  <div className="flex flex-wrap gap-2 mt-3 text-[10px] font-mono uppercase">
                    <span
                      className={`px-1.5 py-0.5 font-bold ${
                        c.photoVerified
                          ? 'bg-geotrexx-black text-white'
                          : 'border border-geotrexx-crimson text-geotrexx-crimson'
                      }`}
                    >
                      {c.photoVerified ? `Photo Verified (${c.photoLicense})` : 'Photo Unverified'}
                    </span>
                    <span className="border border-geotrexx-black px-1.5 py-0.5">
                      Rec: {c.recognitionScore >= 0 ? `${c.recognitionScore}%` : 'N/A'}
                    </span>
                    <span className="border border-geotrexx-black px-1.5 py-0.5">
                      Fav: {c.favourabilityScore >= 0 ? `${c.favourabilityScore}%` : 'N/A'}
                    </span>
                    {c.officialResultPct >= 0 && (
                      <span className="bg-geotrexx-crimson text-white px-1.5 py-0.5 font-bold">
                        Official: {c.officialResultPct}%
                      </span>
                    )}
                  </div>
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
