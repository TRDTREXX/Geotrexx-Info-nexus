'use client';

import React, { useState, useRef, useEffect } from 'react';
import { onAuthStateChanged, User } from 'firebase/auth';
import { toPng } from 'html-to-image';
import jsPDF from 'jspdf';
import { auth, signInWithGoogle, signOutUser } from '../firebase';
import {
  BLUEPRINT_LIMITS,
  Candidate,
  ConsortiumReportRecord,
  Portfolio,
  ReportStatus,
  compressPortraitFile,
  deleteConsortiumReport,
  isBootstrappedAdminUser,
  saveConsortiumReport,
  subscribeReportPortfolios,
  subscribeUserReports,
} from '../services/consortiumDb';
import {
  subscribeElectionCandidates,
  subscribeElectionEndorsements,
  subscribeElectionFieldReports,
  subscribeElectionPolls,
  subscribeElectionPositions,
  subscribeElectionSources,
  subscribeElections,
} from '../services/electionEngineDb';
import {
  CandidateProfileRecord,
  ElectionPositionRecord,
  ElectionRecord,
  EndorsementRecord,
  FieldReportRecord,
  PollRecord,
  ResearchSourceRecord,
} from '../types/consortium';
import { computeGeotrexxIndex } from '../services/geotrexxAnalytics';
import { ElectionSetupAndCandidates } from './consortium/ElectionSetupAndCandidates';
import { ResearchDataModules } from './consortium/ResearchDataModules';
import { AnalyticsAndForecastView } from './consortium/AnalyticsAndForecastView';
import { ImageResourceLocator } from './ImageResourceLocator';

interface ConsortiumStudioProps {
  onBackToHome: () => void;
}

type StudioTab =
  | 'elections'
  | 'candidates'
  | 'polls'
  | 'ground'
  | 'sources'
  | 'analytics'
  | 'card';

const DEFAULT_REPORT_ID = 'GC-INDEX-2026';
const DEFAULT_DATE_STAMP = 'DECEMBER 2026';
const DEFAULT_ELECTION_TITLE = '';
const DEFAULT_VENUE = '';
const DEFAULT_CONFIDENCE = '95% CONFIDENCE INTERVAL (+/-2.5%)';
const DEFAULT_METHODOLOGY = 'DELEGATE POLLING & FIELD TRACKING';

const GeotrexxSealGraphic: React.FC<{ size?: 'sm' | 'lg' }> = ({ size = 'sm' }) => (
  <img
    src="/geotrexx-logo.png"
    alt="GEOTREXX Consortium Seal"
    className={`w-full h-full object-cover rounded-full ${size === 'lg' ? 'scale-105' : ''}`}
  />
);

const STUDIO_TABS: Array<{ id: StudioTab; label: string }> = [
  { id: 'elections', label: '1. Election Setup' },
  { id: 'candidates', label: '2. Offices & Candidates' },
  { id: 'polls', label: '3. Polls & Numbers' },
  { id: 'ground', label: '4. Endorsements' },
  { id: 'sources', label: '5. News & Sources' },
  { id: 'analytics', label: '6. Charts & Forecast' },
  { id: 'card', label: '7. Final Card & Export' },
];

export const ConsortiumStudio: React.FC<ConsortiumStudioProps> = ({ onBackToHome }) => {
  const cardRef = useRef<HTMLDivElement>(null);
  const headerRef = useRef<HTMLDivElement>(null);
  const positionRefs = useRef<Array<HTMLDivElement | null>>([]);
  const [activeTab, setActiveTab] = useState<StudioTab>('elections');
  const [exporting, setExporting] = useState(false);

  // White / Black theme switch + Party/Organisation Logo
  const [cardTheme, setCardTheme] = useState<'white' | 'black'>('white');
  const [orgLogoUrl, setOrgLogoUrl] = useState<string>('');

  // Firebase Auth state
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [authBusy, setAuthBusy] = useState(false);
  const [dbNotice, setDbNotice] = useState<{ type: 'success' | 'error'; message: string } | null>(
    null
  );
  const [fatalDbError, setFatalDbError] = useState<Error | null>(null);

  // Multi-Election Engine Firestore state
  const [elections, setElections] = useState<ElectionRecord[]>([]);
  const [activeElectionId, setActiveElectionId] = useState<string>('');
  const [positions, setPositions] = useState<ElectionPositionRecord[]>([]);
  const [candidates, setCandidates] = useState<CandidateProfileRecord[]>([]);
  const [polls, setPolls] = useState<PollRecord[]>([]);
  const [fieldReports, setFieldReports] = useState<FieldReportRecord[]>([]);
  const [endorsements, setEndorsements] = useState<EndorsementRecord[]>([]);
  const [sources, setSources] = useState<ResearchSourceRecord[]>([]);

  // Saved Projection Card Archive State
  const [savedReports, setSavedReports] = useState<ConsortiumReportRecord[]>([]);
  const [activeReportDocId, setActiveReportDocId] = useState<string>('');
  const [loadedPortfolioIds, setLoadedPortfolioIds] = useState<string[]>([]);
  const [dbSaving, setDbSaving] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);

  // Clean Card Editor State (No hardcoded NPP demo data)
  const [reportId, setReportId] = useState(DEFAULT_REPORT_ID);
  const [dateStamp, setDateStamp] = useState(DEFAULT_DATE_STAMP);
  const [electionTitle, setElectionTitle] = useState(DEFAULT_ELECTION_TITLE);
  const [venue, setVenue] = useState(DEFAULT_VENUE);
  const [confidence, setConfidence] = useState(DEFAULT_CONFIDENCE);
  const [methodology, setMethodology] = useState(DEFAULT_METHODOLOGY);
  const [reportStatus, setReportStatus] = useState<ReportStatus>('draft');
  const [portfolios, setPortfolios] = useState<Portfolio[]>([]);

  if (fatalDbError) {
    throw fatalDbError;
  }

  const activeElection = elections.find((e) => e.id === activeElectionId) || null;
  const isElectionLocked =
    Boolean(activeElection && activeElection.status === 'archived') &&
    !isBootstrappedAdminUser(user);

  const activeSavedReport = savedReports.find((r) => r.id === activeReportDocId) || null;
  const isReportLocked =
    Boolean(activeSavedReport && activeSavedReport.status === 'archived') &&
    !isBootstrappedAdminUser(user);

  // 1. Track Firebase Auth
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (firebaseUser) => {
      setUser(firebaseUser);
      setAuthReady(true);
      if (!firebaseUser) {
        setElections([]);
        setActiveElectionId('');
        setPositions([]);
        setCandidates([]);
        setPolls([]);
        setFieldReports([]);
        setEndorsements([]);
        setSources([]);
        setSavedReports([]);
        setActiveReportDocId('');
        setLoadedPortfolioIds([]);
      }
    });
    return () => unsub();
  }, []);

  // 2. Subscribe to top-level Elections & ConsortiumReports when authenticated
  useEffect(() => {
    if (!authReady || !user) return;
    const unsubElec = subscribeElections(
      user,
      (list) => {
        setElections(list);
        setActiveElectionId((prev) =>
          prev && list.some((e) => e.id === prev) ? prev : list[0]?.id || ''
        );
      },
      (err) => setFatalDbError(err)
    );
    const unsubReports = subscribeUserReports(
      user,
      (list) => setSavedReports(list),
      (err) => setFatalDbError(err)
    );
    return () => {
      unsubElec();
      unsubReports();
    };
  }, [authReady, user]);

  // 3. Subscribe to isolated subcollections for the active election
  useEffect(() => {
    if (!authReady || !user || !activeElectionId) {
      setPositions([]);
      setCandidates([]);
      setPolls([]);
      setFieldReports([]);
      setEndorsements([]);
      setSources([]);
      return;
    }
    const target = elections.find((e) => e.id === activeElectionId);
    if (!target) return;

    const u1 = subscribeElectionPositions(activeElectionId, target.ownerId, user, setPositions, (e) =>
      setFatalDbError(e)
    );
    const u2 = subscribeElectionCandidates(
      activeElectionId,
      target.ownerId,
      user,
      setCandidates,
      (e) => setFatalDbError(e)
    );
    const u3 = subscribeElectionPolls(activeElectionId, target.ownerId, user, setPolls, (e) =>
      setFatalDbError(e)
    );
    const u4 = subscribeElectionFieldReports(
      activeElectionId,
      target.ownerId,
      user,
      setFieldReports,
      (e) => setFatalDbError(e)
    );
    const u5 = subscribeElectionEndorsements(
      activeElectionId,
      target.ownerId,
      user,
      setEndorsements,
      (e) => setFatalDbError(e)
    );
    const u6 = subscribeElectionSources(activeElectionId, target.ownerId, user, setSources, (e) =>
      setFatalDbError(e)
    );
    return () => {
      u1();
      u2();
      u3();
      u4();
      u5();
      u6();
    };
  }, [authReady, user, activeElectionId]);

  // 4. Subscribe to portfolios of selected standalone AP ConsortiumReport
  useEffect(() => {
    if (!authReady || !user || !activeReportDocId) return;
    const selected = savedReports.find((r) => r.id === activeReportDocId);
    if (!selected) return;

    const unsub = subscribeReportPortfolios(
      activeReportDocId,
      selected.ownerId,
      user,
      (fetchedPortfolios) => {
        setPortfolios(fetchedPortfolios);
        setLoadedPortfolioIds(
          fetchedPortfolios.map((p) => p.id).filter((id): id is string => Boolean(id))
        );
      },
      (err) => setFatalDbError(err)
    );
    return () => unsub();
  }, [authReady, user, activeReportDocId]);

  const handleNotice = (type: 'success' | 'error', message: string) => {
    setDbNotice({ type, message });
  };

  const handleGoogleSignIn = async () => {
    try {
      setAuthBusy(true);
      setDbNotice(null);
      await signInWithGoogle();
    } catch (err) {
      setDbNotice({ type: 'error', message: err instanceof Error ? err.message : 'Sign-in failed.' });
    } finally {
      setAuthBusy(false);
    }
  };

  const handleSignOut = async () => {
    try {
      setAuthBusy(true);
      setDbNotice(null);
      await signOutUser();
    } catch (err) {
      setDbNotice({ type: 'error', message: err instanceof Error ? err.message : 'Sign-out failed.' });
    } finally {
      setAuthBusy(false);
    }
  };

  // Sync active Firestore Election + verified polls/Index + rights-verified portraits into AP Card
  const handleSyncActiveElectionToCard = () => {
    if (!activeElection) {
      handleNotice('error', 'SELECT AN ELECTION FIRST TO SYNC INTO THE FINAL CARD.');
      return;
    }

    const indexMap = new Map(
      computeGeotrexxIndex(
        activeElection,
        candidates,
        polls,
        fieldReports,
        endorsements
      ).map((r) => [r.candidate.id, r])
    );

    const verifiedProbPolls = polls.filter((p) => p.verified && p.isProbabilitySample && p.marginOfError > 0);
    const avgMoe =
      verifiedProbPolls.length > 0
        ? (
            verifiedProbPolls.reduce((s, p) => s + p.marginOfError, 0) / verifiedProbPolls.length
          ).toFixed(1)
        : null;

    const syncedPortfolios: Portfolio[] = positions.map((pos) => {
      const posCands = candidates.filter((c) => c.positionId === pos.id);
      const mappedCands: Candidate[] = posCands
        .map((c) => {
          const idxRes = indexMap.get(c.id);
          const displayPct =
            idxRes?.verifiedPollAvg ??
            idxRes?.verifiedDelegateAvg ??
            idxRes?.indexScore ??
            0;
          return {
            name: c.fullName,
            pct: Math.round(displayPct * 10) / 10,
            lead: c.isLead,
            photoUrl: c.photoUrl || getSharedPhoto(c.fullName) || '',
          };
        })
        .sort((a, b) => b.pct - a.pct);

      return {
        office: pos.title,
        status: pos.callStatus || 'RESEARCH TRACKING',
        volatile: pos.volatile,
        metric: pos.intelSignal || activeElection.researchFramework,
        candidates:
          mappedCands.length > 0
            ? mappedCands
            : [{ name: 'No Candidates Registered', pct: 0, lead: false, photoUrl: '' }],
      };
    });

    setActiveReportDocId('');
    setLoadedPortfolioIds([]);
    setReportId(activeElection.code);
    setDateStamp(
      (activeElection.votingDate || new Date().toISOString().slice(0, 7)).toUpperCase()
    );
    setElectionTitle(activeElection.name.toUpperCase());
    setVenue(
      `${activeElection.organisation.toUpperCase()}${
        activeElection.regionScope ? ` | ${activeElection.regionScope.toUpperCase()}` : ''
      }`
    );
    setConfidence(
      avgMoe
        ? `95% CONFIDENCE INTERVAL (+/-${avgMoe}%)`
        : `GEOTREXX INDEX ${activeElection.indexVersion.toUpperCase()} | COMPOSITE`
    );
    setMethodology(activeElection.methodology.toUpperCase() || activeElection.researchFramework.toUpperCase());
    setPortfolios(syncedPortfolios);
    setActiveTab('card');
    handleNotice(
      'success',
      `SYNCED "${activeElection.code}" INTO FINAL CARD. CLICK "SAVE CARD" TO STORE IT.`
    );
  };

  const handleSelectSavedReport = (docId: string) => {
    setDbNotice(null);
    setConfirmDelete(false);
    if (!docId) {
      setActiveReportDocId('');
      setLoadedPortfolioIds([]);
      setReportId(DEFAULT_REPORT_ID);
      setDateStamp(DEFAULT_DATE_STAMP);
      setElectionTitle(DEFAULT_ELECTION_TITLE);
      setVenue(DEFAULT_VENUE);
      setConfidence(DEFAULT_CONFIDENCE);
      setMethodology(DEFAULT_METHODOLOGY);
      setReportStatus('draft');
      setPortfolios([]);
      return;
    }

    const found = savedReports.find((r) => r.id === docId);
    if (!found) return;
    setActiveReportDocId(found.id);
    setReportId(found.reportId);
    setDateStamp(found.dateStamp);
    setElectionTitle(found.electionTitle);
    setVenue(found.venue);
    setConfidence(found.confidence);
    setMethodology(found.methodology);
    setReportStatus(found.status);
  };

  const handleSaveToDatabase = async () => {
    if (!user) {
      handleNotice('error', 'SIGN IN WITH GOOGLE TO SAVE TO DATABASE.');
      return;
    }
    if (isReportLocked) {
      handleNotice('error', 'THIS REPORT IS ARCHIVED AND LOCKED.');
      return;
    }
    try {
      setDbSaving(true);
      setDbNotice(null);
      setConfirmDelete(false);
      const { reportDocId, portfolioIds } = await saveConsortiumReport(
        user,
        activeSavedReport,
        loadedPortfolioIds,
        {
          reportId,
          dateStamp,
          electionTitle,
          venue,
          confidence,
          methodology,
          status: reportStatus,
        },
        portfolios
      );
      setActiveReportDocId(reportDocId);
      setLoadedPortfolioIds(portfolioIds);
      handleNotice(
        'success',
        activeSavedReport
          ? `UPDATED CARD IN DATABASE: ${reportId.trim()}`
          : `SAVED CARD TO DATABASE: ${reportId.trim()}`
      );
    } catch (err) {
      if (err instanceof Error && err.message.startsWith('{')) setFatalDbError(err);
      else handleNotice('error', err instanceof Error ? err.message : 'Save failed.');
    } finally {
      setDbSaving(false);
    }
  };

  const handleDeleteFromDatabase = async () => {
    if (!activeReportDocId || !user) return;
    if (!confirmDelete) {
      setConfirmDelete(true);
      return;
    }
    try {
      setDbSaving(true);
      await deleteConsortiumReport(activeReportDocId, loadedPortfolioIds);
      handleSelectSavedReport('');
      handleNotice('success', 'PROJECTION CARD DELETED FROM DATABASE.');
    } catch (err) {
      if (err instanceof Error && err.message.startsWith('{')) setFatalDbError(err);
      else handleNotice('error', err instanceof Error ? err.message : 'Delete failed.');
    } finally {
      setDbSaving(false);
      setConfirmDelete(false);
    }
  };

  const updateCandidate = (
    pIdx: number,
    cIdx: number,
    field: keyof Candidate,
    value: string | number | boolean
  ) => {
    const next = [...portfolios];
    next[pIdx] = {
      ...next[pIdx],
      candidates: next[pIdx].candidates.map((cand, i) =>
        i === cIdx ? { ...cand, [field]: value } : cand
      ),
    };
    if (field === 'photoUrl' && typeof value === 'string' && value) {
      const targetName = next[pIdx]?.candidates[cIdx]?.name;
      if (targetName) saveSharedPhoto(targetName, value);
    }
    setPortfolios(next);
  };

  const handlePortraitUpload = async (
    pIdx: number,
    cIdx: number,
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const compressedDataUrl = await compressPortraitFile(file);
      updateCandidate(pIdx, cIdx, 'photoUrl', compressedDataUrl);
    } catch (err) {
      handleNotice('error', err instanceof Error ? err.message : 'Portrait processing failed.');
    }
  };

  const addCandidate = (pIdx: number) => {
    if (portfolios[pIdx].candidates.length >= BLUEPRINT_LIMITS.maxCandidates) {
      handleNotice('error', `MAX ${BLUEPRINT_LIMITS.maxCandidates} CANDIDATES PER RACE.`);
      return;
    }
    const next = [...portfolios];
    next[pIdx] = {
      ...next[pIdx],
      candidates: [
        ...next[pIdx].candidates,
        { name: '', pct: 0, lead: false, photoUrl: '' },
      ],
    };
    setPortfolios(next);
  };

  const removeCandidate = (pIdx: number, cIdx: number) => {
    const next = [...portfolios];
    next[pIdx] = {
      ...next[pIdx],
      candidates: next[pIdx].candidates.filter((_, i) => i !== cIdx),
    };
    setPortfolios(next);
  };

  const addPortfolio = () => {
    setPortfolios([
      ...portfolios,
      {
        office: 'NEW OFFICE / RACE',
        status: 'PROJECTED LEAD',
        volatile: false,
        metric: 'FIELD SAMPLE VERIFIED',
        candidates: [
          { name: '', pct: 50.0, lead: true, photoUrl: '' },
          { name: '', pct: 50.0, lead: false, photoUrl: '' },
        ],
      },
    ]);
  };

  const removePortfolio = (pIdx: number) => {
    setPortfolios(portfolios.filter((_, i) => i !== pIdx));
  };

  const getSharedPhoto = (name: string): string => {
    if (typeof window === 'undefined' || !name) return '';
    try {
      const map = JSON.parse(localStorage.getItem('geotrexx_candidate_photos_by_name') || '{}');
      return map[name.trim().toLowerCase()] || '';
    } catch {
      return '';
    }
  };

  const saveSharedPhoto = (name: string, url: string) => {
    if (typeof window === 'undefined' || !name || !url) return;
    try {
      const key = 'geotrexx_candidate_photos_by_name';
      const map = JSON.parse(localStorage.getItem(key) || '{}');
      map[name.trim().toLowerCase()] = url;
      localStorage.setItem(key, JSON.stringify(map));
    } catch {
      // ignore storage quota errors
    }
  };

  useEffect(() => {
    portfolios.forEach((p) =>
      p.candidates.forEach((c) => {
        if (c.name && c.photoUrl) saveSharedPhoto(c.name, c.photoUrl);
      })
    );
  }, [portfolios]);

  useEffect(() => {
    candidates.forEach((c) => {
      if (c.fullName && c.photoUrl) saveSharedPhoto(c.fullName, c.photoUrl);
    });
  }, [candidates]);

  const getInitials = (name: string) =>
    name
      .split(' ')
      .filter(Boolean)
      .slice(0, 2)
      .map((part) => part[0]?.toUpperCase())
      .join('') || '?';

  const isDark = cardTheme === 'black';
  const exportBg = isDark ? '#0D0D0D' : '#FFFFFF';

  const handleDownloadPNG = async () => {
    if (!cardRef.current) return;
    try {
      setExporting(true);
      const dataUrl = await toPng(cardRef.current, {
        cacheBust: true,
        pixelRatio: 2,
        backgroundColor: exportBg,
      });
      const link = document.createElement('a');
      link.download = `${(reportId || 'geotrexx').toLowerCase()}-${cardTheme}-projection.png`;
      link.href = dataUrl;
      link.click();
    } catch (err) {
      console.error('Failed to export PNG:', err);
    } finally {
      setExporting(false);
    }
  };

  const exportFilter = (node: HTMLElement) => node?.dataset?.exportHide !== 'true';

  const getImgDims = (dataUrl: string): Promise<{ w: number; h: number }> =>
    new Promise((resolve, reject) => {
      const img = new Image();
      img.onload = () => resolve({ w: img.naturalWidth, h: img.naturalHeight });
      img.onerror = reject;
      img.src = dataUrl;
    });

  const handleDownloadPositionPNG = async (pIdx: number) => {
    const el = positionRefs.current[pIdx];
    if (!el) return;
    try {
      setExporting(true);
      const dataUrl = await toPng(el, {
        cacheBust: true,
        pixelRatio: 2,
        backgroundColor: exportBg,
        filter: exportFilter,
      });
      const slug = (portfolios[pIdx]?.office || `position-${pIdx + 1}`)
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-');
      const link = document.createElement('a');
      link.download = `${(reportId || 'geotrexx').toLowerCase()}-${slug}-${cardTheme}.png`;
      link.href = dataUrl;
      link.click();
    } catch (err) {
      console.error('Failed to export position PNG:', err);
    } finally {
      setExporting(false);
    }
  };

  const handleDownloadPositionPDF = async (pIdx: number) => {
    const posEl = positionRefs.current[pIdx];
    if (!posEl) return;
    try {
      setExporting(true);
      const pdf = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
      const pageW = 210;
      const pageH = 297;
      const margin = 10;
      const contentW = pageW - margin * 2;
      let cursorY = margin;

      if (isDark) {
        pdf.setFillColor(13, 13, 13);
        pdf.rect(0, 0, pageW, pageH, 'F');
      }

      if (headerRef.current) {
        const hdrUrl = await toPng(headerRef.current, {
          cacheBust: true,
          pixelRatio: 2,
          backgroundColor: exportBg,
          filter: exportFilter,
        });
        const hdrDims = await getImgDims(hdrUrl);
        const hdrH = (hdrDims.h * contentW) / hdrDims.w;
        pdf.addImage(hdrUrl, 'PNG', margin, cursorY, contentW, hdrH);
        cursorY += hdrH + 6;
      }

      const posUrl = await toPng(posEl, {
        cacheBust: true,
        pixelRatio: 2,
        backgroundColor: exportBg,
        filter: exportFilter,
      });
      const posDims = await getImgDims(posUrl);
      let drawW = contentW;
      let drawH = (posDims.h * drawW) / posDims.w;
      const maxH = pageH - cursorY - margin;
      if (drawH > maxH) {
        drawH = maxH;
        drawW = (posDims.w * drawH) / posDims.h;
      }
      pdf.addImage(posUrl, 'PNG', margin + (contentW - drawW) / 2, cursorY, drawW, drawH);

      const slug = (portfolios[pIdx]?.office || `position-${pIdx + 1}`)
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-');
      pdf.save(`${(reportId || 'geotrexx').toLowerCase()}-${slug}-${cardTheme}.pdf`);
    } catch (err) {
      console.error('Failed to export position PDF:', err);
    } finally {
      setExporting(false);
    }
  };

  const handleDownloadPDF = async () => {
    if (!cardRef.current) return;
    try {
      setExporting(true);
      const pdf = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
      const pageW = 210;
      const pageH = 297;
      const margin = 10;
      const contentW = pageW - margin * 2;
      let cursorY = margin;

      const paintBg = () => {
        if (isDark) {
          pdf.setFillColor(13, 13, 13);
          pdf.rect(0, 0, pageW, pageH, 'F');
        }
      };

      paintBg();

      if (headerRef.current) {
        const hdrUrl = await toPng(headerRef.current, {
          cacheBust: true,
          pixelRatio: 2,
          backgroundColor: exportBg,
          filter: exportFilter,
        });
        const hdrDims = await getImgDims(hdrUrl);
        const hdrH = (hdrDims.h * contentW) / hdrDims.w;
        pdf.addImage(hdrUrl, 'PNG', margin, cursorY, contentW, hdrH);
        cursorY += hdrH + 6;
      }

      for (let i = 0; i < portfolios.length; i++) {
        const posEl = positionRefs.current[i];
        if (!posEl) continue;
        const posUrl = await toPng(posEl, {
          cacheBust: true,
          pixelRatio: 2,
          backgroundColor: exportBg,
          filter: exportFilter,
        });
        const posDims = await getImgDims(posUrl);
        let drawW = contentW;
        let drawH = (posDims.h * drawW) / posDims.w;

        if (cursorY + drawH > pageH - margin) {
          pdf.addPage();
          paintBg();
          cursorY = margin;
        }

        const maxH = pageH - margin * 2;
        if (drawH > maxH) {
          drawH = maxH;
          drawW = (posDims.w * drawH) / posDims.h;
        }

        pdf.addImage(posUrl, 'PNG', margin + (contentW - drawW) / 2, cursorY, drawW, drawH);
        cursorY += drawH + 5;
      }

      pdf.save(`${(reportId || 'geotrexx').toLowerCase()}-${cardTheme}-full-briefing.pdf`);
    } catch (err) {
      console.error('Failed to export PDF:', err);
    } finally {
      setExporting(false);
    }
  };

  return (
    <div className="min-h-screen bg-white text-geotrexx-black">
      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 bg-white text-geotrexx-black">
        {/* MASTER MASTHEAD */}
        <div className="border-2 border-geotrexx-black p-5 mb-6 bg-white no-print">
          <div className="w-full h-2 bg-geotrexx-black mb-5" />
          <div className="flex flex-col lg:flex-row justify-between items-start lg:items-center gap-4 border-b-2 border-geotrexx-black pb-4 mb-4">
            <div className="flex items-center gap-3.5">
              <button
                type="button"
                onClick={onBackToHome}
                aria-label="Back to GEOTREXX Home"
                title="Back to GEOTREXX Home"
                className="group relative w-12 h-12 rounded-full border-2 border-geotrexx-black p-0.5 bg-white flex items-center justify-center shrink-0 transition-all duration-300 hover:border-geotrexx-crimson hover:scale-105 cursor-pointer"
              >
                <div className="w-full h-full rounded-full border-2 border-geotrexx-crimson overflow-hidden bg-white flex items-center justify-center">
                  <GeotrexxSealGraphic size="sm" />
                </div>
              </button>

              <div>
                <span className="text-[10px] font-mono font-bold uppercase tracking-widest text-geotrexx-crimson block">
                  Electoral Intelligence & Decision Desk
                </span>
                <h1 className="text-2xl sm:text-3xl font-black uppercase tracking-tight font-sans">
                  GEOTREXX CONSORTIUM STUDIO
                </h1>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {!authReady ? (
                <span className="text-xs font-mono uppercase">Connecting DB...</span>
              ) : !user ? (
                <button
                  type="button"
                  onClick={handleGoogleSignIn}
                  disabled={authBusy}
                  className="px-4 py-2 bg-geotrexx-crimson text-white text-xs font-mono font-bold uppercase tracking-widest hover:bg-geotrexx-black transition-colors cursor-pointer"
                >
                  {authBusy ? 'Signing In...' : 'Sign In with Google'}
                </button>
              ) : (
                <>
                  <select
                    value={activeElectionId}
                    onChange={(e) => setActiveElectionId(e.target.value)}
                    className="border-2 border-geotrexx-black px-3 py-1.5 text-xs font-mono font-bold bg-white max-w-[280px]"
                    aria-label="Select Active Election"
                  >
                    {elections.length === 0 ? (
                      <option value="">No Elections Registered Yet</option>
                    ) : (
                      elections.map((el) => (
                        <option key={el.id} value={el.id}>
                          {el.code} - {el.name}
                        </option>
                      ))
                    )}
                  </select>
                  {activeElection && (
                    <button
                      type="button"
                      onClick={handleSyncActiveElectionToCard}
                      className="px-3 py-1.5 bg-geotrexx-crimson text-white text-xs font-mono font-bold uppercase hover:bg-geotrexx-black transition-colors cursor-pointer"
                    >
                      Sync to Final Card
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={handleSignOut}
                    disabled={authBusy}
                    title={user.email || ''}
                    className="px-3 py-1.5 border-2 border-geotrexx-black bg-white text-geotrexx-black text-xs font-mono font-bold uppercase hover:bg-geotrexx-black hover:text-white transition-colors cursor-pointer"
                  >
                    Sign Out
                  </button>
                </>
              )}
            </div>
          </div>

          <div className="flex flex-wrap gap-2">
            {STUDIO_TABS.map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`px-3 py-2 text-[11px] font-mono font-bold uppercase tracking-wider border-2 border-geotrexx-black transition-colors cursor-pointer ${
                  activeTab === tab.id
                    ? 'bg-geotrexx-black text-white'
                    : 'bg-white text-geotrexx-black hover:bg-geotrexx-crimson hover:text-white hover:border-geotrexx-crimson'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          {dbNotice && (
            <div
              className={`mt-4 p-2.5 border-2 text-xs font-mono font-bold uppercase flex justify-between items-center ${
                dbNotice.type === 'success'
                  ? 'border-geotrexx-black text-geotrexx-black bg-white'
                  : 'border-geotrexx-crimson text-geotrexx-crimson bg-white'
              }`}
            >
              <span>{dbNotice.message}</span>
              <button
                type="button"
                onClick={() => setDbNotice(null)}
                className="ml-4 underline cursor-pointer"
              >
                Dismiss
              </button>
            </div>
          )}
        </div>

        {/* ACTIVE MODULE CONTENT */}
        {(activeTab === 'elections' || activeTab === 'candidates') && (
          <ElectionSetupAndCandidates
            mode={activeTab}
            user={user}
            elections={elections}
            activeElection={activeElection}
            onSelectElection={setActiveElectionId}
            positions={positions}
            candidates={candidates}
            polls={polls}
            fieldReports={fieldReports}
            endorsements={endorsements}
            sources={sources}
            isLocked={isElectionLocked}
            onNotice={handleNotice}
            onFatalError={setFatalDbError}
          />
        )}

        {(activeTab === 'polls' || activeTab === 'ground' || activeTab === 'sources') && (
          <ResearchDataModules
            mode={activeTab}
            activeElection={activeElection}
            positions={positions}
            candidates={candidates}
            polls={polls}
            fieldReports={fieldReports}
            endorsements={endorsements}
            sources={sources}
            isLocked={isElectionLocked}
            onNotice={handleNotice}
            onFatalError={setFatalDbError}
          />
        )}

        {activeTab === 'analytics' && (
          <AnalyticsAndForecastView
            user={user}
            activeElection={activeElection}
            positions={positions}
            candidates={candidates}
            polls={polls}
            fieldReports={fieldReports}
            endorsements={endorsements}
            isLocked={isElectionLocked}
            onNotice={handleNotice}
            onFatalError={setFatalDbError}
          />
        )}

        {/* TAB 7: FINAL PROJECTION CARD & EXPORT */}
        {activeTab === 'card' && (
          <div>
            <div className="border-2 border-geotrexx-black p-6 mb-10 bg-white no-print">
              <div className="flex flex-col md:flex-row justify-between items-start md:items-center border-b-2 border-geotrexx-black pb-4 mb-6 gap-4">
                <div>
                  <span className="text-[10px] font-mono font-bold uppercase tracking-widest text-geotrexx-crimson block">
                    Final Projection Card & Export
                  </span>
                  <h2 className="text-xl font-black uppercase font-sans">
                    Exportable Graphics (PNG / PDF)
                  </h2>
                </div>
                <div className="flex flex-wrap items-center gap-3">
                  {/* White / Black Theme Switcher */}
                  <div className="inline-flex border-2 border-geotrexx-black text-xs font-mono font-bold uppercase">
                    <button
                      type="button"
                      onClick={() => setCardTheme('white')}
                      className={`px-3 py-2 cursor-pointer ${
                        !isDark ? 'bg-geotrexx-black text-white' : 'bg-white text-geotrexx-black'
                      }`}
                    >
                      White Card
                    </button>
                    <button
                      type="button"
                      onClick={() => setCardTheme('black')}
                      className={`px-3 py-2 cursor-pointer ${
                        isDark ? 'bg-geotrexx-black text-white' : 'bg-white text-geotrexx-black'
                      }`}
                    >
                      Black Card
                    </button>
                  </div>

                  <button
                    type="button"
                    onClick={addPortfolio}
                    disabled={isReportLocked}
                    className="px-4 py-2 border-2 border-geotrexx-black bg-white text-geotrexx-black text-xs font-mono font-bold uppercase tracking-widest hover:bg-geotrexx-black hover:text-white transition-colors cursor-pointer disabled:opacity-40"
                  >
                    + Add Race
                  </button>
                  <button
                    type="button"
                    onClick={handleDownloadPNG}
                    disabled={exporting}
                    className="px-5 py-2 bg-geotrexx-black text-white text-xs font-mono font-bold uppercase tracking-widest hover:bg-geotrexx-crimson transition-colors cursor-pointer"
                  >
                    {exporting ? 'Exporting...' : 'Download PNG'}
                  </button>
                  <button
                    type="button"
                    onClick={handleDownloadPDF}
                    disabled={exporting}
                    className="px-5 py-2 bg-geotrexx-crimson text-white text-xs font-mono font-bold uppercase tracking-widest hover:bg-geotrexx-black transition-colors cursor-pointer"
                  >
                    {exporting ? 'Exporting...' : 'Download Full PDF'}
                  </button>
                </div>
              </div>

              {/* Saved Cards Archive Bar */}
              {user && (
                <div className="border-2 border-geotrexx-black p-4 mb-6 bg-white">
                  <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-end">
                    <div className="sm:col-span-5">
                      <label className="block text-[10px] font-mono font-bold uppercase mb-1">
                        Saved Projection Cards ({savedReports.length})
                      </label>
                      <select
                        value={activeReportDocId}
                        onChange={(e) => handleSelectSavedReport(e.target.value)}
                        className="w-full border border-geotrexx-black px-3 py-1.5 text-xs font-mono bg-white"
                      >
                        <option value="">+ New Blank Projection Card</option>
                        {savedReports.map((r) => (
                          <option key={r.id} value={r.id}>
                            [{r.status.toUpperCase()}] {r.reportId} - {r.electionTitle}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div className="sm:col-span-3">
                      <label className="block text-[10px] font-mono font-bold uppercase mb-1">
                        Status
                      </label>
                      <select
                        value={reportStatus}
                        disabled={isReportLocked}
                        onChange={(e) => setReportStatus(e.target.value as ReportStatus)}
                        className="w-full border border-geotrexx-black px-3 py-1.5 text-xs font-mono uppercase bg-white disabled:opacity-50"
                      >
                        <option value="draft">Draft</option>
                        <option value="published">Approved / Published</option>
                        <option value="archived">Archived (Locked)</option>
                      </select>
                    </div>
                    <div className="sm:col-span-4 flex flex-wrap gap-2">
                      <button
                        type="button"
                        onClick={handleSaveToDatabase}
                        disabled={dbSaving || isReportLocked}
                        className="flex-1 px-4 py-1.5 bg-geotrexx-crimson text-white text-xs font-mono font-bold uppercase tracking-widest hover:bg-geotrexx-black transition-colors cursor-pointer disabled:opacity-50"
                      >
                        {dbSaving
                          ? 'Saving...'
                          : activeReportDocId
                            ? 'Update Card'
                            : 'Save Card'}
                      </button>
                      {activeReportDocId && !isReportLocked && (
                        <button
                          type="button"
                          onClick={handleDeleteFromDatabase}
                          disabled={dbSaving}
                          className={`px-3 py-1.5 border border-geotrexx-black text-xs font-mono font-bold uppercase cursor-pointer ${
                            confirmDelete
                              ? 'bg-geotrexx-crimson text-white border-geotrexx-crimson'
                              : 'bg-white text-geotrexx-crimson hover:bg-geotrexx-black hover:text-white'
                          }`}
                        >
                          {confirmDelete ? 'Confirm' : 'Delete'}
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              )}

              {/* Organisation / Party Logo Resource Locator */}
              <div className="mb-6">
                <ImageResourceLocator
                  label="Party / Organisation Logo (Shows on Card Header)"
                  value={orgLogoUrl}
                  onChange={setOrgLogoUrl}
                  placeholder="Paste party/organisation logo link or upload from PC..."
                />
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-4">
                <div>
                  <label className="block text-[10px] font-mono font-bold uppercase mb-1">
                    Card ID
                  </label>
                  <input
                    value={reportId}
                    maxLength={BLUEPRINT_LIMITS.reportIdMax}
                    disabled={isReportLocked}
                    onChange={(e) => setReportId(e.target.value)}
                    className="w-full border border-geotrexx-black px-3 py-1.5 text-xs font-mono"
                  />
                </div>
                <div>
                  <label className="block text-[10px] font-mono font-bold uppercase mb-1">
                    Date
                  </label>
                  <input
                    value={dateStamp}
                    maxLength={BLUEPRINT_LIMITS.dateStampMax}
                    disabled={isReportLocked}
                    onChange={(e) => setDateStamp(e.target.value)}
                    className="w-full border border-geotrexx-black px-3 py-1.5 text-xs font-mono"
                  />
                </div>
                <div>
                  <label className="block text-[10px] font-mono font-bold uppercase mb-1">
                    Error Margin / Note
                  </label>
                  <input
                    value={confidence}
                    maxLength={BLUEPRINT_LIMITS.confidenceMax}
                    disabled={isReportLocked}
                    onChange={(e) => setConfidence(e.target.value)}
                    className="w-full border border-geotrexx-black px-3 py-1.5 text-xs font-mono"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-4">
                <div>
                  <label className="block text-[10px] font-mono font-bold uppercase mb-1">
                    Election Title
                  </label>
                  <input
                    value={electionTitle}
                    maxLength={BLUEPRINT_LIMITS.electionTitleMax}
                    disabled={isReportLocked}
                    onChange={(e) => setElectionTitle(e.target.value)}
                    placeholder="e.g. 2026 NDC NATIONAL EXECUTIVE ELECTIONS"
                    className="w-full border border-geotrexx-black px-3 py-1.5 text-xs font-bold"
                  />
                </div>
                <div>
                  <label className="block text-[10px] font-mono font-bold uppercase mb-1">
                    Organisation / Location
                  </label>
                  <input
                    value={venue}
                    maxLength={BLUEPRINT_LIMITS.venueMax}
                    disabled={isReportLocked}
                    onChange={(e) => setVenue(e.target.value)}
                    placeholder="e.g. ACCRA, GHANA"
                    className="w-full border border-geotrexx-black px-3 py-1.5 text-xs font-mono"
                  />
                </div>
              </div>

              <div className="mb-6">
                <label className="block text-[10px] font-mono font-bold uppercase mb-1">
                  How Data Was Collected (Footnote)
                </label>
                <input
                  value={methodology}
                  maxLength={BLUEPRINT_LIMITS.methodologyMax}
                  disabled={isReportLocked}
                  onChange={(e) => setMethodology(e.target.value)}
                  className="w-full border border-geotrexx-black px-3 py-1.5 text-xs font-mono"
                />
              </div>

              {/* Races & Candidates Editor */}
              {portfolios.length === 0 ? (
                <div className="border-2 border-dashed border-gray-400 p-6 text-center text-xs font-mono uppercase text-gray-600">
                  No races on this card yet. Click &quot;Sync to Final Card&quot; at the top right or click &quot;+ Add Race&quot;.
                </div>
              ) : (
                <div className="space-y-4">
                  {portfolios.map((p, pIdx) => (
                    <div key={p.id || pIdx} className="border-2 border-geotrexx-black p-4 bg-white">
                      <div className="flex justify-between items-center mb-3 pb-2 border-b border-gray-300">
                        <span className="text-xs font-mono font-bold uppercase text-geotrexx-crimson">
                          Race #{pIdx + 1}
                        </span>
                        <div className="flex items-center gap-4">
                          <label className="flex items-center gap-1.5 text-xs font-mono font-bold uppercase cursor-pointer">
                            <input
                              type="checkbox"
                              checked={p.volatile}
                              disabled={isReportLocked}
                              onChange={(e) => {
                                const next = [...portfolios];
                                next[pIdx] = { ...next[pIdx], volatile: e.target.checked };
                                setPortfolios(next);
                              }}
                            />
                            Too Close To Call
                          </label>
                          <button
                            type="button"
                            onClick={() => addCandidate(pIdx)}
                            disabled={isReportLocked}
                            className="text-[11px] font-mono font-bold uppercase px-2 py-0.5 border border-geotrexx-black hover:bg-geotrexx-black hover:text-white cursor-pointer"
                          >
                            + Candidate
                          </button>
                          <button
                            type="button"
                            onClick={() => removePortfolio(pIdx)}
                            disabled={isReportLocked}
                            className="text-[11px] font-mono font-bold uppercase text-geotrexx-crimson hover:underline cursor-pointer"
                          >
                            Remove Race
                          </button>
                        </div>
                      </div>

                      <div className="grid grid-cols-1 md:grid-cols-3 gap-3 mb-4">
                        <input
                          value={p.office}
                          disabled={isReportLocked}
                          onChange={(e) => {
                            const next = [...portfolios];
                            next[pIdx] = { ...next[pIdx], office: e.target.value };
                            setPortfolios(next);
                          }}
                          className="border border-geotrexx-black px-2.5 py-1.5 text-xs font-black uppercase"
                          placeholder="Office / Position"
                        />
                        <input
                          value={p.status}
                          disabled={isReportLocked}
                          onChange={(e) => {
                            const next = [...portfolios];
                            next[pIdx] = { ...next[pIdx], status: e.target.value };
                            setPortfolios(next);
                          }}
                          className="border border-geotrexx-black px-2.5 py-1.5 text-xs font-mono uppercase"
                          placeholder="Status Badge"
                        />
                        <input
                          value={p.metric}
                          disabled={isReportLocked}
                          onChange={(e) => {
                            const next = [...portfolios];
                            next[pIdx] = { ...next[pIdx], metric: e.target.value };
                            setPortfolios(next);
                          }}
                          className="border border-geotrexx-black px-2.5 py-1.5 text-xs font-mono uppercase"
                          placeholder="Key Signal"
                        />
                      </div>

                      <div className="space-y-3">
                        {p.candidates.map((c, cIdx) => (
                          <div
                            key={cIdx}
                            className="flex flex-wrap items-center gap-2 border border-gray-200 p-2 bg-white"
                          >
                            <input
                              value={c.name}
                              disabled={isReportLocked}
                              onChange={(e) => updateCandidate(pIdx, cIdx, 'name', e.target.value)}
                              className="flex-1 min-w-[160px] border border-geotrexx-black px-2.5 py-1 text-xs font-bold"
                              placeholder="Candidate Full Name"
                            />
                            <input
                              type="number"
                              step="0.1"
                              min={0}
                              max={100}
                              disabled={isReportLocked}
                              value={c.pct}
                              onChange={(e) =>
                                updateCandidate(pIdx, cIdx, 'pct', parseFloat(e.target.value) || 0)
                              }
                              className="w-20 border border-geotrexx-black px-2.5 py-1 text-xs font-mono font-bold"
                              placeholder="%"
                            />
                            <label className="px-2.5 py-1 border border-geotrexx-black bg-geotrexx-black text-white hover:bg-geotrexx-crimson text-[10px] font-mono font-bold uppercase tracking-wider cursor-pointer transition-colors">
                              {c.photoUrl ? 'Change Photo' : '+ Upload Photo'}
                              <input
                                type="file"
                                accept="image/*"
                                disabled={isReportLocked}
                                onChange={(e) => handlePortraitUpload(pIdx, cIdx, e)}
                                className="hidden"
                              />
                            </label>
                            <input
                              value={c.photoUrl?.startsWith('data:') ? '' : c.photoUrl || ''}
                              disabled={isReportLocked}
                              onChange={(e) => updateCandidate(pIdx, cIdx, 'photoUrl', e.target.value)}
                              className="w-36 border border-geotrexx-black px-2 py-1 text-[11px] font-mono"
                              placeholder="or paste image link"
                            />
                            {c.photoUrl && (
                              <button
                                type="button"
                                onClick={() => updateCandidate(pIdx, cIdx, 'photoUrl', '')}
                                className="text-[10px] font-mono uppercase text-geotrexx-crimson hover:underline cursor-pointer"
                              >
                                Clear Photo
                              </button>
                            )}
                            <label className="flex items-center gap-1 text-[11px] font-mono font-bold uppercase px-2 cursor-pointer">
                              <input
                                type="checkbox"
                                checked={c.lead}
                                disabled={isReportLocked}
                                onChange={(e) => updateCandidate(pIdx, cIdx, 'lead', e.target.checked)}
                              />
                              Crimson Lead
                            </label>
                            <button
                              type="button"
                              disabled={isReportLocked}
                              onClick={() => removeCandidate(pIdx, cIdx)}
                              className="text-xs font-mono font-bold text-gray-500 hover:text-geotrexx-crimson px-2 cursor-pointer"
                              title="Remove Candidate"
                            >
                              X
                            </button>
                          </div>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* EXPORTABLE PROJECTION CARD (Supports White & Black Theme + Party Logo) */}
            <div className="overflow-x-auto">
              <div
                ref={cardRef}
                className={`relative overflow-hidden w-full max-w-[920px] mx-auto border-[3px] p-8 md:p-12 projection-card ${
                  isDark
                    ? 'bg-[#0D0D0D] text-white border-white'
                    : 'bg-white text-geotrexx-black border-geotrexx-black'
                }`}
              >
                <div
                  aria-hidden="true"
                  className="pointer-events-none select-none absolute inset-0 flex items-center justify-center z-0"
                >
                  <img
                    src="/geotrexx-logo.png"
                    alt=""
                    className={`w-80 h-80 object-contain rounded-full grayscale ${
                      isDark ? 'opacity-[0.06]' : 'opacity-[0.05]'
                    }`}
                  />
                </div>
                <div ref={headerRef} className="relative z-10">
                <div
                  className={`w-full h-2.5 mb-6 ${
                    isDark ? 'bg-geotrexx-crimson' : 'bg-geotrexx-black'
                  }`}
                />

                <div
                  className={`relative z-10 flex flex-col sm:flex-row justify-between items-start sm:items-end border-b-2 pb-5 mb-6 gap-4 ${
                    isDark ? 'border-neutral-700' : 'border-geotrexx-black'
                  }`}
                >
                  <div className="flex items-center gap-4">
                    <div
                      className={`w-16 h-16 rounded-full border-2 p-0.5 bg-white flex items-center justify-center shrink-0 ${
                        isDark ? 'border-white' : 'border-geotrexx-black'
                      }`}
                    >
                      <div className="w-full h-full rounded-full border-2 border-geotrexx-crimson overflow-hidden bg-white flex items-center justify-center">
                        <GeotrexxSealGraphic size="lg" />
                      </div>
                    </div>

                    {orgLogoUrl && (
                      <div className="w-14 h-14 border border-neutral-400 bg-white p-1 flex items-center justify-center shrink-0">
                        <img
                          src={orgLogoUrl}
                          alt="Party Logo"
                          crossOrigin="anonymous"
                          className="w-full h-full object-contain"
                        />
                      </div>
                    )}

                    <div>
                      <span className="text-xs font-mono font-bold uppercase tracking-widest text-geotrexx-crimson block mb-1">
                        Electoral Intelligence & Decision Desk | {dateStamp}
                      </span>
                      <h2
                        className={`text-3xl md:text-5xl font-black tracking-tighter uppercase leading-none font-sans ${
                          isDark ? 'text-white' : 'text-geotrexx-black'
                        }`}
                      >
                        GEOTREXX CONSORTIUM
                      </h2>
                    </div>
                  </div>

                  <div className="text-left sm:text-right">
                    <span className="inline-block bg-geotrexx-crimson text-white text-xs font-mono font-bold uppercase tracking-widest px-3 py-1 mb-1">
                      {reportId}
                    </span>
                    <p
                      className={`text-[11px] font-mono uppercase tracking-widest font-bold ${
                        isDark ? 'text-neutral-300' : 'text-geotrexx-black'
                      }`}
                    >
                      {confidence}
                    </p>
                  </div>
                </div>

                <div className="relative z-10 mb-8">
                  <h3
                    className={`text-2xl md:text-3xl font-black uppercase leading-tight mb-1 font-sans ${
                      isDark ? 'text-white' : 'text-geotrexx-black'
                    }`}
                  >
                    {electionTitle || 'ELECTION PROJECTION'}
                  </h3>
                  {venue && (
                    <p
                      className={`text-xs font-mono font-bold uppercase tracking-widest ${
                        isDark ? 'text-neutral-300' : 'text-geotrexx-black'
                      }`}
                    >
                      {venue}
                    </p>
                  )}
                </div>

                </div>

                <div className="relative z-10 space-y-6">
                  {portfolios.map((portfolio, idx) => (
                    <div
                      key={portfolio.id || idx}
                      ref={(el) => { positionRefs.current[idx] = el; }}
                      className={`border-2 border-l-[10px] p-6 poll-card ${
                        isDark
                          ? 'bg-[#161616] border-neutral-700'
                          : 'bg-white border-geotrexx-black'
                      } ${
                        portfolio.volatile
                          ? isDark
                            ? 'border-l-white'
                            : 'border-l-geotrexx-black'
                          : 'border-l-geotrexx-crimson'
                      }`}
                    >
                      {/* Standalone Contest Masthead & Heading */}
                      <div className={`border-b-2 pb-4 mb-4 ${isDark ? 'border-neutral-700' : 'border-geotrexx-black'}`}>
                        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-3">
                          <div className="flex items-center gap-3">
                            <div
                              className={`w-12 h-12 rounded-full border-2 p-0.5 bg-white flex items-center justify-center shrink-0 ${
                                isDark ? 'border-white' : 'border-geotrexx-black'
                              }`}
                            >
                              <div className="w-full h-full rounded-full border-2 border-geotrexx-crimson overflow-hidden bg-white flex items-center justify-center">
                                <GeotrexxSealGraphic size="sm" />
                              </div>
                            </div>

                            {orgLogoUrl && (
                              <div className="w-11 h-11 border border-neutral-400 bg-white p-1 flex items-center justify-center shrink-0">
                                <img
                                  src={orgLogoUrl}
                                  alt="Party Logo"
                                  crossOrigin="anonymous"
                                  className="w-full h-full object-contain"
                                />
                              </div>
                            )}

                            <div>
                              <span className="text-[10px] font-mono font-bold uppercase tracking-widest text-geotrexx-crimson block">
                                Electoral Intelligence &amp; Decision Desk | {dateStamp}
                              </span>
                              <h2
                                className={`text-xl md:text-2xl font-black tracking-tighter uppercase leading-none font-sans ${
                                  isDark ? 'text-white' : 'text-geotrexx-black'
                                }`}
                              >
                                GEOTREXX CONSORTIUM
                              </h2>
                            </div>
                          </div>

                          <div className="text-left sm:text-right">
                            <span className="inline-block bg-geotrexx-crimson text-white text-[10px] font-mono font-bold uppercase tracking-widest px-2.5 py-0.5 mb-0.5">
                              {reportId}-{String(idx + 1).padStart(2, '0')}
                            </span>
                            <p
                              className={`text-[10px] font-mono uppercase tracking-widest font-bold ${
                                isDark ? 'text-neutral-300' : 'text-geotrexx-black'
                              }`}
                            >
                              {confidence}
                            </p>
                          </div>
                        </div>

                        <div>
                          <h3
                            className={`text-lg md:text-xl font-black uppercase leading-tight font-sans ${
                              isDark ? 'text-white' : 'text-geotrexx-black'
                            }`}
                          >
                            {electionTitle || 'ELECTION PROJECTION'}
                          </h3>
                          {venue && (
                            <p
                              className={`text-[11px] font-mono font-bold uppercase tracking-widest ${
                                isDark ? 'text-neutral-300' : 'text-geotrexx-black'
                              }`}
                            >
                              {venue}
                            </p>
                          )}
                        </div>
                      </div>

                      <div
                        className={`flex flex-col sm:flex-row sm:items-center justify-between border-b pb-3 mb-5 gap-2 ${
                          isDark ? 'border-neutral-700' : 'border-geotrexx-black'
                        }`}
                      >
                        <div>
                          <h4
                            className={`text-xl font-black uppercase tracking-wide font-sans ${
                              isDark ? 'text-white' : 'text-geotrexx-black'
                            }`}
                          >
                            {portfolio.office}
                          </h4>
                          <p
                            className={`text-[11px] font-mono font-bold uppercase tracking-wider mt-0.5 ${
                              isDark ? 'text-neutral-300' : 'text-geotrexx-black'
                            }`}
                          >
                            KEY SIGNAL: {portfolio.metric}
                          </p>
                        </div>
                        <div className="flex flex-wrap items-center gap-2 self-start sm:self-center">
                          <span
                            className={`text-[10px] font-mono font-bold uppercase tracking-widest px-3 py-1 ${
                              portfolio.volatile
                                ? isDark
                                  ? 'bg-white text-black'
                                  : 'bg-geotrexx-black text-white'
                                : 'bg-geotrexx-crimson text-white'
                            }`}
                          >
                            {portfolio.status}
                          </span>
                          <button
                            type="button"
                            data-export-hide="true"
                            disabled={exporting}
                            onClick={() => handleDownloadPositionPDF(idx)}
                            className="px-2 py-1 bg-geotrexx-crimson text-white text-[10px] font-mono font-bold uppercase cursor-pointer no-print"
                          >
                            PDF
                          </button>
                          <button
                            type="button"
                            data-export-hide="true"
                            disabled={exporting}
                            onClick={() => handleDownloadPositionPNG(idx)}
                            className="px-2 py-1 bg-geotrexx-black text-white text-[10px] font-mono font-bold uppercase cursor-pointer no-print"
                          >
                            PNG
                          </button>
                        </div>
                      </div>

                      <div className="space-y-5">
                        {portfolio.candidates.map((cand, cIdx) => (
                          <div key={cIdx} className="flex items-center gap-4">
                            <div
                              className={`w-14 h-14 rounded-full border-2 p-0.5 bg-white flex items-center justify-center shrink-0 ${
                                cand.lead
                                  ? 'border-geotrexx-crimson'
                                  : isDark
                                    ? 'border-white'
                                    : 'border-geotrexx-black'
                              }`}
                            >
                              <div className="w-full h-full rounded-full border border-geotrexx-black overflow-hidden bg-white flex items-center justify-center">
                                {(cand.photoUrl || getSharedPhoto(cand.name)) ? (
                                  <img
                                    src={cand.photoUrl || getSharedPhoto(cand.name)}
                                    alt={cand.name}
                                    crossOrigin="anonymous"
                                    className="w-full h-full object-cover object-top rounded-full"
                                  />
                                ) : (
                                  <span
                                    className={`text-xs font-mono font-black uppercase ${
                                      cand.lead ? 'text-geotrexx-crimson' : 'text-geotrexx-black'
                                    }`}
                                  >
                                    {getInitials(cand.name)}
                                  </span>
                                )}
                              </div>
                            </div>

                            <div className="flex-1">
                              <div className="flex justify-between items-baseline mb-1.5">
                                <span
                                  className={`text-base md:text-lg font-bold ${
                                    isDark ? 'text-white' : 'text-geotrexx-black'
                                  }`}
                                >
                                  {cand.name || 'Unnamed Candidate'}
                                </span>
                                <span
                                  className={`text-lg md:text-xl font-mono font-black ${
                                    cand.lead
                                      ? 'text-geotrexx-crimson'
                                      : isDark
                                        ? 'text-white'
                                        : 'text-geotrexx-black'
                                  }`}
                                >
                                  {cand.pct.toFixed(1)}%
                                </span>
                              </div>
                              <div
                                className={`w-full h-5 border p-0.5 ${
                                  isDark
                                    ? 'border-neutral-600 bg-[#0D0D0D]'
                                    : 'border-geotrexx-black bg-white'
                                }`}
                              >
                                <div
                                  className={`h-full ${
                                    cand.lead
                                      ? 'bg-geotrexx-crimson'
                                      : isDark
                                        ? 'bg-white'
                                        : 'bg-geotrexx-black'
                                  }`}
                                  style={{ width: `${Math.min(100, Math.max(0, cand.pct))}%` }}
                                />
                              </div>
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>

                <div
                  className={`relative z-10 mt-8 pt-4 border-t-2 flex flex-col sm:flex-row justify-between items-start sm:items-center gap-2 text-[10px] font-mono uppercase tracking-wider ${
                    isDark
                      ? 'border-neutral-700 text-neutral-300'
                      : 'border-geotrexx-black text-geotrexx-black'
                  }`}
                >
                  <span>METHODOLOGY: {methodology}</span>
                  <span className="font-bold text-geotrexx-crimson">
                    GEOTREXX CONSORTIUM | ACCRA
                  </span>
                </div>
              </div>
            </div>
          </div>
        )}
      </main>
    </div>
  );
};


