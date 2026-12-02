import { User } from 'firebase/auth';
import {
  collection,
  doc,
  onSnapshot,
  query,
  where,
  setDoc,
  updateDoc,
  deleteDoc,
  writeBatch,
  serverTimestamp,
  Timestamp,
  Unsubscribe,
} from 'firebase/firestore';
import { db, OperationType, handleFirestoreError } from '../firebase';
import { isBootstrappedAdminUser } from './consortiumDb';
import {
  CandidateProfileRecord,
  ElectionCategory,
  ElectionPositionRecord,
  ElectionRecord,
  ElectionStatus,
  EndorsementRecord,
  FieldReportRecord,
  IndexWeights,
  PROBABILITY_SAMPLING_METHODS,
  PollRecord,
  ResearchSourceRecord,
  getCategoryPreset,
} from '../types/consortium';

function clampStr(val: string | undefined, max: number, fallback = ''): string {
  const s = (val ?? '').trim();
  return s ? s.slice(0, max) : fallback;
}

function clampNum(val: number | undefined, min: number, max: number, fallback = 0): number {
  const n = Number(val);
  if (!Number.isFinite(n)) return fallback;
  return Math.min(max, Math.max(min, n));
}

function safeId(prefix: string): string {
  const rand = Math.random().toString(36).slice(2, 10);
  return `${prefix}_${Date.now()}_${rand}`.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 64);
}

function sanitizeWeights(w: IndexWeights): IndexWeights {
  return {
    delegateSupport: clampNum(w.delegateSupport, 0, 100, 0),
    surveyPerformance: clampNum(w.surveyPerformance, 0, 100, 0),
    recognition: clampNum(w.recognition, 0, 100, 0),
    favourability: clampNum(w.favourability, 0, 100, 0),
    groundAppeal: clampNum(w.groundAppeal, 0, 100, 0),
    regionalReach: clampNum(w.regionalReach, 0, 100, 0),
    campaignMomentum: clampNum(w.campaignMomentum, 0, 100, 0),
  };
}

// =============================================================================
// ELECTIONS
// =============================================================================
export function subscribeElections(
  user: User,
  onData: (elections: ElectionRecord[]) => void,
  onError?: (err: Error) => void
): Unsubscribe {
  const path = 'elections';
  const colRef = collection(db, path);
  const q = isBootstrappedAdminUser(user)
    ? query(colRef)
    : query(colRef, where('ownerId', '==', user.uid));

  return onSnapshot(
    q,
    (snap) => {
      const list: ElectionRecord[] = snap.docs.map((d) => {
        const x = d.data();
        return {
          id: d.id,
          code: String(x.code ?? ''),
          name: String(x.name ?? ''),
          organisation: String(x.organisation ?? ''),
          country: String(x.country ?? 'Ghana'),
          regionScope: String(x.regionScope ?? ''),
          category: (x.category as ElectionCategory) || 'party_executive',
          electoralStructure: x.electoralStructure || 'delegate_college',
          voterPopulation: Number(x.voterPopulation ?? 0),
          nominationPeriod: String(x.nominationPeriod ?? ''),
          campaignPeriod: String(x.campaignPeriod ?? ''),
          votingDate: String(x.votingDate ?? ''),
          dataCollectionPeriod: String(x.dataCollectionPeriod ?? ''),
          researchFramework: String(x.researchFramework ?? ''),
          methodology: String(x.methodology ?? ''),
          indexWeights: x.indexWeights || getCategoryPreset('party_executive').defaultWeights,
          indexVersion: String(x.indexVersion ?? 'v1.0'),
          status: (x.status as ElectionStatus) || 'draft',
          ownerId: String(x.ownerId ?? ''),
          ownerName: String(x.ownerName ?? ''),
          createdAt: (x.createdAt as Timestamp) ?? null,
          updatedAt: (x.updatedAt as Timestamp) ?? null,
        };
      });
      list.sort((a, b) => (b.updatedAt?.toMillis?.() ?? 0) - (a.updatedAt?.toMillis?.() ?? 0));
      onData(list);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch (wrapped) {
        if (onError && wrapped instanceof Error) onError(wrapped);
        else throw wrapped;
      }
    }
  );
}

export async function createElection(
  user: User,
  input: Omit<ElectionRecord, 'id' | 'ownerId' | 'ownerName' | 'createdAt' | 'updatedAt'>
): Promise<string> {
  const id = safeId('elec');
  const path = `elections/${id}`;
  const payload = {
    code: clampStr(input.code, 64, `GE-${new Date().getFullYear()}`),
    name: clampStr(input.name, 200, 'Untitled Election'),
    organisation: clampStr(input.organisation, 160, 'Independent Body'),
    country: clampStr(input.country, 80, 'Ghana'),
    regionScope: clampStr(input.regionScope, 200, ''),
    category: input.category,
    electoralStructure: input.electoralStructure,
    voterPopulation: clampNum(input.voterPopulation, 0, 100000000, 0),
    nominationPeriod: clampStr(input.nominationPeriod, 100, ''),
    campaignPeriod: clampStr(input.campaignPeriod, 100, ''),
    votingDate: clampStr(input.votingDate, 64, ''),
    dataCollectionPeriod: clampStr(input.dataCollectionPeriod, 100, ''),
    researchFramework: clampStr(input.researchFramework, 160, ''),
    methodology: clampStr(input.methodology, 400, ''),
    indexWeights: sanitizeWeights(input.indexWeights),
    indexVersion: clampStr(input.indexVersion, 32, 'v1.0'),
    status: input.status || 'active',
    ownerId: user.uid,
    ownerName: clampStr(user.displayName || user.email || 'Editorial Desk', 120, 'Editorial Desk'),
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  try {
    await setDoc(doc(db, 'elections', id), payload);
    return id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateElection(
  electionId: string,
  user: User,
  input: Omit<ElectionRecord, 'id' | 'ownerId' | 'ownerName' | 'createdAt' | 'updatedAt'>
): Promise<void> {
  const path = `elections/${electionId}`;
  const payload = {
    code: clampStr(input.code, 64, 'GE-2026'),
    name: clampStr(input.name, 200, 'Untitled Election'),
    organisation: clampStr(input.organisation, 160, 'Independent Body'),
    country: clampStr(input.country, 80, 'Ghana'),
    regionScope: clampStr(input.regionScope, 200, ''),
    category: input.category,
    electoralStructure: input.electoralStructure,
    voterPopulation: clampNum(input.voterPopulation, 0, 100000000, 0),
    nominationPeriod: clampStr(input.nominationPeriod, 100, ''),
    campaignPeriod: clampStr(input.campaignPeriod, 100, ''),
    votingDate: clampStr(input.votingDate, 64, ''),
    dataCollectionPeriod: clampStr(input.dataCollectionPeriod, 100, ''),
    researchFramework: clampStr(input.researchFramework, 160, ''),
    methodology: clampStr(input.methodology, 400, ''),
    indexWeights: sanitizeWeights(input.indexWeights),
    indexVersion: clampStr(input.indexVersion, 32, 'v1.0'),
    status: input.status,
    ownerName: clampStr(user.displayName || user.email || 'Editorial Desk', 120, 'Editorial Desk'),
    updatedAt: serverTimestamp(),
  };

  try {
    await updateDoc(doc(db, 'elections', electionId), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteElectionCascade(
  electionId: string,
  childIds: {
    positions: string[];
    candidates: string[];
    polls: string[];
    fieldReports: string[];
    endorsements: string[];
    sources: string[];
  }
): Promise<void> {
  const path = `elections/${electionId}`;
  const batch = writeBatch(db);

  childIds.positions.forEach((id) => batch.delete(doc(db, 'elections', electionId, 'positions', id)));
  childIds.candidates.forEach((id) => batch.delete(doc(db, 'elections', electionId, 'candidates', id)));
  childIds.polls.forEach((id) => batch.delete(doc(db, 'elections', electionId, 'polls', id)));
  childIds.fieldReports.forEach((id) =>
    batch.delete(doc(db, 'elections', electionId, 'fieldReports', id))
  );
  childIds.endorsements.forEach((id) =>
    batch.delete(doc(db, 'elections', electionId, 'endorsements', id))
  );
  childIds.sources.forEach((id) => batch.delete(doc(db, 'elections', electionId, 'sources', id)));
  batch.delete(doc(db, 'elections', electionId));

  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

// =============================================================================
// SUBCOLLECTION SUBSCRIBERS
// =============================================================================
function makeSubQuery(electionId: string, subName: string, ownerId: string, user: User) {
  const colRef = collection(db, 'elections', electionId, subName);
  return isBootstrappedAdminUser(user)
    ? query(colRef)
    : query(colRef, where('ownerId', '==', ownerId));
}

export function subscribeElectionPositions(
  electionId: string,
  ownerId: string,
  user: User,
  onData: (rows: ElectionPositionRecord[]) => void,
  onError?: (err: Error) => void
): Unsubscribe {
  const path = `elections/${electionId}/positions`;
  return onSnapshot(
    makeSubQuery(electionId, 'positions', ownerId, user),
    (snap) => {
      const rows: ElectionPositionRecord[] = snap.docs.map((d) => {
        const x = d.data();
        return {
          id: d.id,
          electionId,
          ownerId: String(x.ownerId ?? ''),
          title: String(x.title ?? ''),
          seats: Number(x.seats ?? 1),
          sortOrder: Number(x.sortOrder ?? 0),
          volatile: Boolean(x.volatile),
          callStatus: String(x.callStatus ?? ''),
          intelSignal: String(x.intelSignal ?? ''),
          createdAt: (x.createdAt as Timestamp) ?? null,
          updatedAt: (x.updatedAt as Timestamp) ?? null,
        };
      });
      rows.sort((a, b) => a.sortOrder - b.sortOrder);
      onData(rows);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch (w) {
        if (onError && w instanceof Error) onError(w);
        else throw w;
      }
    }
  );
}

export function subscribeElectionCandidates(
  electionId: string,
  ownerId: string,
  user: User,
  onData: (rows: CandidateProfileRecord[]) => void,
  onError?: (err: Error) => void
): Unsubscribe {
  const path = `elections/${electionId}/candidates`;
  return onSnapshot(
    makeSubQuery(electionId, 'candidates', ownerId, user),
    (snap) => {
      const rows: CandidateProfileRecord[] = snap.docs.map((d) => {
        const x = d.data();
        return {
          id: d.id,
          electionId,
          ownerId: String(x.ownerId ?? ''),
          positionId: String(x.positionId ?? ''),
          fullName: String(x.fullName ?? ''),
          affiliation: String(x.affiliation ?? ''),
          constituencyRegion: String(x.constituencyRegion ?? ''),
          currentPosition: String(x.currentPosition ?? ''),
          biography: String(x.biography ?? ''),
          education: String(x.education ?? ''),
          experience: String(x.experience ?? ''),
          campaignPromises: String(x.campaignPromises ?? ''),
          photoUrl: String(x.photoUrl ?? ''),
          photoAttribution: String(x.photoAttribution ?? ''),
          photoLicense: x.photoLicense || 'unverified',
          photoVerified: Boolean(x.photoVerified),
          recognitionScore: typeof x.recognitionScore === 'number' ? x.recognitionScore : -1,
          favourabilityScore: typeof x.favourabilityScore === 'number' ? x.favourabilityScore : -1,
          acceptabilityScore: typeof x.acceptabilityScore === 'number' ? x.acceptabilityScore : -1,
          campaignMomentum: typeof x.campaignMomentum === 'number' ? x.campaignMomentum : -1,
          socialMentions: Number(x.socialMentions ?? 0),
          sentimentPositive: Number(x.sentimentPositive ?? 0),
          sentimentNegative: Number(x.sentimentNegative ?? 0),
          sentimentNeutral: Number(x.sentimentNeutral ?? 0),
          officialResultPct: typeof x.officialResultPct === 'number' ? x.officialResultPct : -1,
          isLead: Boolean(x.isLead),
          createdAt: (x.createdAt as Timestamp) ?? null,
          updatedAt: (x.updatedAt as Timestamp) ?? null,
        };
      });
      rows.sort((a, b) => a.fullName.localeCompare(b.fullName));
      onData(rows);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch (w) {
        if (onError && w instanceof Error) onError(w);
        else throw w;
      }
    }
  );
}

export function subscribeElectionPolls(
  electionId: string,
  ownerId: string,
  user: User,
  onData: (rows: PollRecord[]) => void,
  onError?: (err: Error) => void
): Unsubscribe {
  const path = `elections/${electionId}/polls`;
  return onSnapshot(
    makeSubQuery(electionId, 'polls', ownerId, user),
    (snap) => {
      const rows: PollRecord[] = snap.docs.map((d) => {
        const x = d.data();
        return {
          id: d.id,
          electionId,
          ownerId: String(x.ownerId ?? ''),
          positionId: String(x.positionId ?? ''),
          title: String(x.title ?? ''),
          researchOrg: String(x.researchOrg ?? ''),
          commissionedBy: String(x.commissionedBy ?? ''),
          targetPopulation: String(x.targetPopulation ?? ''),
          sampleSize: Number(x.sampleSize ?? 0),
          samplingMethod: x.samplingMethod || 'stratified_probability',
          isProbabilitySample: Boolean(x.isProbabilitySample),
          geographicCoverage: String(x.geographicCoverage ?? ''),
          collectionMethod: x.collectionMethod || 'face_to_face_capi',
          fieldworkStart: String(x.fieldworkStart ?? ''),
          fieldworkEnd: String(x.fieldworkEnd ?? ''),
          responseRate: typeof x.responseRate === 'number' ? x.responseRate : -1,
          weightingMethod: String(x.weightingMethod ?? ''),
          confidenceLevel: Number(x.confidenceLevel ?? 95),
          marginOfError: typeof x.marginOfError === 'number' ? x.marginOfError : -1,
          undecidedPct: Number(x.undecidedPct ?? 0),
          refusedPct: Number(x.refusedPct ?? 0),
          limitations: String(x.limitations ?? ''),
          results: Array.isArray(x.results) ? x.results : [],
          verified: Boolean(x.verified),
          createdAt: (x.createdAt as Timestamp) ?? null,
          updatedAt: (x.updatedAt as Timestamp) ?? null,
        };
      });
      rows.sort((a, b) => (b.fieldworkEnd || '').localeCompare(a.fieldworkEnd || ''));
      onData(rows);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch (w) {
        if (onError && w instanceof Error) onError(w);
        else throw w;
      }
    }
  );
}

export function subscribeElectionFieldReports(
  electionId: string,
  ownerId: string,
  user: User,
  onData: (rows: FieldReportRecord[]) => void,
  onError?: (err: Error) => void
): Unsubscribe {
  const path = `elections/${electionId}/fieldReports`;
  return onSnapshot(
    makeSubQuery(electionId, 'fieldReports', ownerId, user),
    (snap) => {
      const rows: FieldReportRecord[] = snap.docs.map((d) => {
        const x = d.data();
        return {
          id: d.id,
          electionId,
          ownerId: String(x.ownerId ?? ''),
          candidateId: String(x.candidateId ?? ''),
          candidateName: String(x.candidateName ?? ''),
          region: String(x.region ?? ''),
          constituencyOrBranch: String(x.constituencyOrBranch ?? ''),
          enumeratorId: String(x.enumeratorId ?? ''),
          collectionDate: String(x.collectionDate ?? ''),
          researchMethod: x.researchMethod || 'delegate_interview',
          respondentCount: Number(x.respondentCount ?? 0),
          groundAppealScore: Number(x.groundAppealScore ?? 0),
          delegateAlignmentPct:
            typeof x.delegateAlignmentPct === 'number' ? x.delegateAlignmentPct : -1,
          notes: String(x.notes ?? ''),
          verificationStatus: x.verificationStatus || 'pending',
          createdAt: (x.createdAt as Timestamp) ?? null,
          updatedAt: (x.updatedAt as Timestamp) ?? null,
        };
      });
      rows.sort((a, b) => (b.collectionDate || '').localeCompare(a.collectionDate || ''));
      onData(rows);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch (w) {
        if (onError && w instanceof Error) onError(w);
        else throw w;
      }
    }
  );
}

export function subscribeElectionEndorsements(
  electionId: string,
  ownerId: string,
  user: User,
  onData: (rows: EndorsementRecord[]) => void,
  onError?: (err: Error) => void
): Unsubscribe {
  const path = `elections/${electionId}/endorsements`;
  return onSnapshot(
    makeSubQuery(electionId, 'endorsements', ownerId, user),
    (snap) => {
      const rows: EndorsementRecord[] = snap.docs.map((d) => {
        const x = d.data();
        return {
          id: d.id,
          electionId,
          ownerId: String(x.ownerId ?? ''),
          candidateId: String(x.candidateId ?? ''),
          candidateName: String(x.candidateName ?? ''),
          endorserName: String(x.endorserName ?? ''),
          endorserType: x.endorserType || 'individual',
          region: String(x.region ?? ''),
          endorsementDate: String(x.endorsementDate ?? ''),
          sourceUrl: String(x.sourceUrl ?? ''),
          publisher: String(x.publisher ?? ''),
          status: x.status || 'reported',
          evidenceNotes: String(x.evidenceNotes ?? ''),
          createdAt: (x.createdAt as Timestamp) ?? null,
          updatedAt: (x.updatedAt as Timestamp) ?? null,
        };
      });
      rows.sort((a, b) => (b.endorsementDate || '').localeCompare(a.endorsementDate || ''));
      onData(rows);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch (w) {
        if (onError && w instanceof Error) onError(w);
        else throw w;
      }
    }
  );
}

export function subscribeElectionSources(
  electionId: string,
  ownerId: string,
  user: User,
  onData: (rows: ResearchSourceRecord[]) => void,
  onError?: (err: Error) => void
): Unsubscribe {
  const path = `elections/${electionId}/sources`;
  return onSnapshot(
    makeSubQuery(electionId, 'sources', ownerId, user),
    (snap) => {
      const rows: ResearchSourceRecord[] = snap.docs.map((d) => {
        const x = d.data();
        return {
          id: d.id,
          electionId,
          ownerId: String(x.ownerId ?? ''),
          candidateId: String(x.candidateId ?? ''),
          candidateName: String(x.candidateName ?? ''),
          title: String(x.title ?? ''),
          url: String(x.url ?? ''),
          publisher: String(x.publisher ?? ''),
          sourceType: x.sourceType || 'news_publication',
          reliabilityTier: x.reliabilityTier || 'reputable_secondary',
          platform: x.platform || 'web',
          sentiment: x.sentiment || 'neutral',
          publishedDate: String(x.publishedDate ?? ''),
          excerpt: String(x.excerpt ?? ''),
          verificationStatus: x.verificationStatus || 'pending',
          createdAt: (x.createdAt as Timestamp) ?? null,
          updatedAt: (x.updatedAt as Timestamp) ?? null,
        };
      });
      rows.sort((a, b) => (b.publishedDate || '').localeCompare(a.publishedDate || ''));
      onData(rows);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch (w) {
        if (onError && w instanceof Error) onError(w);
        else throw w;
      }
    }
  );
}

// =============================================================================
// SUBCOLLECTION WRITES (POSITIONS, CANDIDATES, POLLS, FIELD, ENDORSEMENTS, SOURCES)
// =============================================================================
export async function savePosition(
  electionId: string,
  ownerId: string,
  input: Omit<ElectionPositionRecord, 'id' | 'electionId' | 'ownerId' | 'createdAt' | 'updatedAt'>,
  existingId?: string
): Promise<string> {
  const id = existingId || safeId('pos');
  const path = `elections/${electionId}/positions/${id}`;
  const fields = {
    title: clampStr(input.title, 160, 'Contested Position'),
    seats: clampNum(input.seats, 1, 100, 1),
    sortOrder: clampNum(input.sortOrder, 0, 200, 0),
    volatile: Boolean(input.volatile),
    callStatus: clampStr(input.callStatus, 120, 'MONITORING'),
    intelSignal: clampStr(input.intelSignal, 240, ''),
  };
  try {
    if (existingId) {
      await updateDoc(doc(db, 'elections', electionId, 'positions', id), {
        ...fields,
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(doc(db, 'elections', electionId, 'positions', id), {
        electionId,
        ownerId,
        ...fields,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
    return id;
  } catch (error) {
    handleFirestoreError(error, existingId ? OperationType.UPDATE : OperationType.CREATE, path);
  }
}

export async function removeSubDoc(
  electionId: string,
  subName: 'positions' | 'candidates' | 'polls' | 'fieldReports' | 'endorsements' | 'sources',
  docId: string
): Promise<void> {
  const path = `elections/${electionId}/${subName}/${docId}`;
  try {
    await deleteDoc(doc(db, 'elections', electionId, subName, docId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function saveCandidateProfile(
  electionId: string,
  ownerId: string,
  input: Omit<CandidateProfileRecord, 'id' | 'electionId' | 'ownerId' | 'createdAt' | 'updatedAt'>,
  existingId?: string
): Promise<string> {
  const id = existingId || safeId('cand');
  const path = `elections/${electionId}/candidates/${id}`;
  const fields = {
    positionId: clampStr(input.positionId, 128, 'pos_default'),
    fullName: clampStr(input.fullName, 120, 'Unnamed Candidate'),
    affiliation: clampStr(input.affiliation, 160, ''),
    constituencyRegion: clampStr(input.constituencyRegion, 160, ''),
    currentPosition: clampStr(input.currentPosition, 160, ''),
    biography: clampStr(input.biography, 1500, ''),
    education: clampStr(input.education, 400, ''),
    experience: clampStr(input.experience, 600, ''),
    campaignPromises: clampStr(input.campaignPromises, 800, ''),
    photoUrl: (input.photoUrl || '').slice(0, 45000),
    photoAttribution: clampStr(input.photoAttribution, 240, ''),
    photoLicense: input.photoLicense || 'unverified',
    photoVerified: Boolean(input.photoVerified),
    recognitionScore: clampNum(input.recognitionScore, -1, 100, -1),
    favourabilityScore: clampNum(input.favourabilityScore, -1, 100, -1),
    acceptabilityScore: clampNum(input.acceptabilityScore, -1, 100, -1),
    campaignMomentum: clampNum(input.campaignMomentum, -1, 100, -1),
    socialMentions: clampNum(input.socialMentions, 0, 10000000, 0),
    sentimentPositive: clampNum(input.sentimentPositive, 0, 100, 0),
    sentimentNegative: clampNum(input.sentimentNegative, 0, 100, 0),
    sentimentNeutral: clampNum(input.sentimentNeutral, 0, 100, 0),
    officialResultPct: clampNum(input.officialResultPct, -1, 100, -1),
    isLead: Boolean(input.isLead),
  };

  try {
    if (existingId) {
      await updateDoc(doc(db, 'elections', electionId, 'candidates', id), {
        ...fields,
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(doc(db, 'elections', electionId, 'candidates', id), {
        electionId,
        ownerId,
        ...fields,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
    return id;
  } catch (error) {
    handleFirestoreError(error, existingId ? OperationType.UPDATE : OperationType.CREATE, path);
  }
}

export async function savePollRecord(
  electionId: string,
  ownerId: string,
  input: Omit<PollRecord, 'id' | 'electionId' | 'ownerId' | 'createdAt' | 'updatedAt'>,
  existingId?: string
): Promise<string> {
  const id = existingId || safeId('poll');
  const path = `elections/${electionId}/polls/${id}`;
  const isProb = PROBABILITY_SAMPLING_METHODS.includes(input.samplingMethod);
  const fields = {
    positionId: clampStr(input.positionId, 128, ''),
    title: clampStr(input.title, 200, 'Structured Election Poll'),
    researchOrg: clampStr(input.researchOrg, 140, 'GEOTREXX Consortium'),
    commissionedBy: clampStr(input.commissionedBy, 140, ''),
    targetPopulation: clampStr(input.targetPopulation, 160, 'Eligible Electorate'),
    sampleSize: clampNum(input.sampleSize, 0, 5000000, 0),
    samplingMethod: input.samplingMethod,
    isProbabilitySample: isProb,
    geographicCoverage: clampStr(input.geographicCoverage, 200, ''),
    collectionMethod: input.collectionMethod,
    fieldworkStart: clampStr(input.fieldworkStart, 32, ''),
    fieldworkEnd: clampStr(input.fieldworkEnd, 32, ''),
    responseRate: clampNum(input.responseRate, -1, 100, -1),
    weightingMethod: clampStr(input.weightingMethod, 200, ''),
    confidenceLevel: isProb ? clampNum(input.confidenceLevel, 0, 99.9, 95) : 0,
    // Strictly block MOE for non-probability / online convenience samples (Section 4)
    marginOfError: isProb ? clampNum(input.marginOfError, 0, 50, 2.5) : -1,
    undecidedPct: clampNum(input.undecidedPct, 0, 100, 0),
    refusedPct: clampNum(input.refusedPct, 0, 100, 0),
    limitations: clampStr(input.limitations, 400, ''),
    results: (input.results || []).slice(0, 20).map((r) => ({
      candidateId: clampStr(r.candidateId, 128, 'cand'),
      candidateName: clampStr(r.candidateName, 120, 'Candidate'),
      pct: clampNum(r.pct, 0, 100, 0),
    })),
    verified: Boolean(input.verified),
  };

  try {
    if (existingId) {
      await updateDoc(doc(db, 'elections', electionId, 'polls', id), {
        ...fields,
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(doc(db, 'elections', electionId, 'polls', id), {
        electionId,
        ownerId,
        ...fields,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
    return id;
  } catch (error) {
    handleFirestoreError(error, existingId ? OperationType.UPDATE : OperationType.CREATE, path);
  }
}

export async function saveFieldReport(
  electionId: string,
  ownerId: string,
  input: Omit<FieldReportRecord, 'id' | 'electionId' | 'ownerId' | 'createdAt' | 'updatedAt'>,
  existingId?: string
): Promise<string> {
  const id = existingId || safeId('fld');
  const path = `elections/${electionId}/fieldReports/${id}`;
  const fields = {
    candidateId: clampStr(input.candidateId, 128, 'cand'),
    candidateName: clampStr(input.candidateName, 120, 'Candidate'),
    region: clampStr(input.region, 100, 'Greater Accra'),
    constituencyOrBranch: clampStr(input.constituencyOrBranch, 140, ''),
    enumeratorId: clampStr(input.enumeratorId, 64, 'ENUM-01'),
    collectionDate: clampStr(input.collectionDate, 32, new Date().toISOString().slice(0, 10)),
    researchMethod: input.researchMethod,
    respondentCount: clampNum(input.respondentCount, 0, 100000, 0),
    groundAppealScore: clampNum(input.groundAppealScore, 0, 100, 0),
    delegateAlignmentPct: clampNum(input.delegateAlignmentPct, -1, 100, -1),
    notes: clampStr(input.notes, 1000, ''),
    verificationStatus: input.verificationStatus || 'pending',
  };

  try {
    if (existingId) {
      await updateDoc(doc(db, 'elections', electionId, 'fieldReports', id), {
        ...fields,
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(doc(db, 'elections', electionId, 'fieldReports', id), {
        electionId,
        ownerId,
        ...fields,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
    return id;
  } catch (error) {
    handleFirestoreError(error, existingId ? OperationType.UPDATE : OperationType.CREATE, path);
  }
}

export async function saveEndorsementRecord(
  electionId: string,
  ownerId: string,
  input: Omit<EndorsementRecord, 'id' | 'electionId' | 'ownerId' | 'createdAt' | 'updatedAt'>,
  existingId?: string
): Promise<string> {
  const id = existingId || safeId('end');
  const path = `elections/${electionId}/endorsements/${id}`;
  const fields = {
    candidateId: clampStr(input.candidateId, 128, 'cand'),
    candidateName: clampStr(input.candidateName, 120, 'Candidate'),
    endorserName: clampStr(input.endorserName, 160, 'Unnamed Endorser'),
    endorserType: input.endorserType,
    region: clampStr(input.region, 100, ''),
    endorsementDate: clampStr(input.endorsementDate, 32, new Date().toISOString().slice(0, 10)),
    sourceUrl: clampStr(input.sourceUrl, 500, ''),
    publisher: clampStr(input.publisher, 140, ''),
    status: input.status || 'reported',
    evidenceNotes: clampStr(input.evidenceNotes, 500, ''),
  };

  try {
    if (existingId) {
      await updateDoc(doc(db, 'elections', electionId, 'endorsements', id), {
        ...fields,
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(doc(db, 'elections', electionId, 'endorsements', id), {
        electionId,
        ownerId,
        ...fields,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
    return id;
  } catch (error) {
    handleFirestoreError(error, existingId ? OperationType.UPDATE : OperationType.CREATE, path);
  }
}

export async function saveResearchSource(
  electionId: string,
  ownerId: string,
  input: Omit<ResearchSourceRecord, 'id' | 'electionId' | 'ownerId' | 'createdAt' | 'updatedAt'>,
  existingId?: string
): Promise<string> {
  const id = existingId || safeId('src');
  const path = `elections/${electionId}/sources/${id}`;
  const fields = {
    candidateId: clampStr(input.candidateId, 128, ''),
    candidateName: clampStr(input.candidateName, 120, ''),
    title: clampStr(input.title, 200, 'Research Source'),
    url: clampStr(input.url, 500, 'https://'),
    publisher: clampStr(input.publisher, 140, 'Verified Publisher'),
    sourceType: input.sourceType,
    reliabilityTier: input.reliabilityTier,
    platform: input.platform,
    sentiment: input.sentiment,
    publishedDate: clampStr(input.publishedDate, 32, new Date().toISOString().slice(0, 10)),
    excerpt: clampStr(input.excerpt, 600, ''),
    verificationStatus: input.verificationStatus || 'pending',
  };

  try {
    if (existingId) {
      await updateDoc(doc(db, 'elections', electionId, 'sources', id), {
        ...fields,
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(doc(db, 'elections', electionId, 'sources', id), {
        electionId,
        ownerId,
        ...fields,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
    return id;
  } catch (error) {
    handleFirestoreError(error, existingId ? OperationType.UPDATE : OperationType.CREATE, path);
  }
}

/**
 * Atomically creates a configurable starter election template in Firestore
 * (Political Delegate Conference, Christian Denominational Leadership, or University SRC)
 * so administrators can immediately test multi-election isolation and analytics.
 */
export async function createStarterElectionWorkspace(
  user: User,
  template: 'party_conference' | 'church_synod' | 'university_src'
): Promise<string> {
  const elecId = safeId('elec');
  const ownerId = user.uid;
  const ownerName = clampStr(user.displayName || user.email || 'Editorial Desk', 120, 'Editorial Desk');
  const batch = writeBatch(db);
  const now = serverTimestamp();

  if (template === 'church_synod') {
    const preset = getCategoryPreset('denominational_leadership');
    batch.set(doc(db, 'elections', elecId), {
      code: 'GC-CHURCH-2026-01',
      name: 'NATIONAL DENOMINATIONAL GENERAL COUNCIL LEADERSHIP ELECTION',
      organisation: 'Christian Denominational Council (Ghana)',
      country: 'Ghana',
      regionScope: 'All 16 Regions | Area & District Councils',
      category: 'denominational_leadership',
      electoralStructure: 'denominational_council',
      voterPopulation: 1450,
      nominationPeriod: 'Sep 2026 - Oct 2026',
      campaignPeriod: 'Nov 2026',
      votingDate: '2026-12-10',
      dataCollectionPeriod: 'Oct 2026 - Nov 2026',
      researchFramework: preset.defaultFramework,
      methodology:
        'Constitutional Electoral College Delegate Survey, Area Council Representation & Verified Leadership Endorsement Audit (Privacy-Minimised)',
      indexWeights: preset.defaultWeights,
      indexVersion: 'v1.0',
      status: 'active',
      ownerId,
      ownerName,
      createdAt: now,
      updatedAt: now,
    });
    const posId = safeId('pos');
    batch.set(doc(db, 'elections', elecId, 'positions', posId), {
      electionId: elecId,
      ownerId,
      title: 'GENERAL SUPERINTENDENT / CHAIRMAN',
      seats: 1,
      sortOrder: 0,
      volatile: false,
      callStatus: 'RESEARCH IN PROGRESS',
      intelSignal: 'REGIONAL PRESBYTERY & AREA HEAD DELEGATE TRACKING',
      createdAt: now,
      updatedAt: now,
    });
  } else if (template === 'university_src') {
    const preset = getCategoryPreset('university_src');
    batch.set(doc(db, 'elections', elecId), {
      code: 'GC-SRC-2026-01',
      name: 'UNIVERSITY STUDENTS REPRESENTATIVE COUNCIL (SRC) GENERAL ELECTION',
      organisation: 'University SRC Electoral Commission',
      country: 'Ghana',
      regionScope: 'Main Campus | Halls of Residence & Faculties',
      category: 'university_src',
      electoralStructure: 'student_body',
      voterPopulation: 42000,
      nominationPeriod: 'Oct 2026',
      campaignPeriod: 'Nov 2026',
      votingDate: '2026-11-28',
      dataCollectionPeriod: 'Nov 2026',
      researchFramework: preset.defaultFramework,
      methodology:
        'Stratified Hall-of-Residence & Faculty Student Survey combined with Campus Enumerator Field Checks',
      indexWeights: preset.defaultWeights,
      indexVersion: 'v1.0',
      status: 'active',
      ownerId,
      ownerName,
      createdAt: now,
      updatedAt: now,
    });
    const posId = safeId('pos');
    batch.set(doc(db, 'elections', elecId, 'positions', posId), {
      electionId: elecId,
      ownerId,
      title: 'SRC PRESIDENT',
      seats: 1,
      sortOrder: 0,
      volatile: true,
      callStatus: 'MONITORING HALL COALITIONS',
      intelSignal: 'HALL TURNOUT & NON-RESIDENT STUDENT BLOCS',
      createdAt: now,
      updatedAt: now,
    });
  } else {
    const preset = getCategoryPreset('party_executive');
    batch.set(doc(db, 'elections', elecId), {
      code: 'GC-INDEX-2026-04',
      name: 'NATIONAL ANNUAL DELEGATES CONFERENCE',
      organisation: 'Political Party National Delegates Conference',
      country: 'Ghana',
      regionScope: 'Baba Yara Sports Stadium | Kumasi & 16 Regions',
      category: 'party_executive',
      electoralStructure: 'delegate_college',
      voterPopulation: 6500,
      nominationPeriod: 'Aug 2026 - Sep 2026',
      campaignPeriod: 'Oct 2026 - Nov 2026',
      votingDate: '2026-11-30',
      dataCollectionPeriod: 'Oct 2026 - Nov 2026',
      researchFramework: preset.defaultFramework,
      methodology:
        'Multi-Variable Delegate Alignment, Parliamentary Caucus & Stratified Field Polling Index',
      indexWeights: preset.defaultWeights,
      indexVersion: 'v1.0',
      status: 'active',
      ownerId,
      ownerName,
      createdAt: now,
      updatedAt: now,
    });
    const pos1 = safeId('pos');
    const pos2 = safeId('pos');
    batch.set(doc(db, 'elections', elecId, 'positions', pos1), {
      electionId: elecId,
      ownerId,
      title: 'GENERAL SECRETARY',
      seats: 1,
      sortOrder: 0,
      volatile: false,
      callStatus: 'PROJECTED SUPERMAJORITY',
      intelSignal: 'PARLIAMENTARY CAUCUS & REGIONAL DELEGATE ALIGNMENT',
      createdAt: now,
      updatedAt: now,
    });
    batch.set(doc(db, 'elections', elecId, 'positions', pos2), {
      electionId: elecId,
      ownerId,
      title: 'NATIONAL CHAIRMAN',
      seats: 1,
      sortOrder: 1,
      volatile: false,
      callStatus: 'DECISIVE LEAD',
      intelSignal: 'GRASSROOTS & REGIONAL BLOC CONSOLIDATION',
      createdAt: now,
      updatedAt: now,
    });
  }

  try {
    await batch.commit();
    return elecId;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `elections/${elecId}`);
  }
}
