import { User } from 'firebase/auth';
import {
  collection,
  doc,
  onSnapshot,
  query,
  where,
  writeBatch,
  serverTimestamp,
  Timestamp,
  Unsubscribe,
} from 'firebase/firestore';
import {
  db,
  BOOTSTRAPPED_ADMIN_EMAIL,
  OperationType,
  handleFirestoreError,
} from '../firebase';

// Verbatim synchronized with firebase-blueprint.json & firestore.rules
export const BLUEPRINT_LIMITS = {
  reportIdMax: 64,
  dateStampMax: 64,
  electionTitleMax: 200,
  venueMax: 200,
  confidenceMax: 120,
  methodologyMax: 300,
  ownerNameMax: 120,
  officeMax: 160,
  statusMax: 120,
  metricMax: 240,
  candidateNameMax: 120,
  photoUrlMax: 45000,
  maxCandidates: 15,
  maxSortOrder: 500,
  validIdPattern: /^[a-zA-Z0-9_-]+$/,
} as const;

export type ReportStatus = 'draft' | 'published' | 'archived';

export interface Candidate {
  name: string;
  pct: number;
  lead: boolean;
  photoUrl?: string;
}

export interface Portfolio {
  id?: string;
  office: string;
  status: string;
  volatile: boolean;
  metric: string;
  candidates: Candidate[];
  sortOrder?: number;
}

export interface ConsortiumReportRecord {
  id: string;
  reportId: string;
  dateStamp: string;
  electionTitle: string;
  venue: string;
  confidence: string;
  methodology: string;
  status: ReportStatus;
  ownerId: string;
  ownerName: string;
  createdAt?: Timestamp | null;
  updatedAt?: Timestamp | null;
}

export interface ReportFormPayload {
  reportId: string;
  dateStamp: string;
  electionTitle: string;
  venue: string;
  confidence: string;
  methodology: string;
  status: ReportStatus;
}

function clampString(value: string | undefined, max: number, fallback = ''): string {
  const cleaned = (value ?? '').trim();
  if (!cleaned) return fallback;
  return cleaned.slice(0, max);
}

function generateSafeDocId(prefix: string): string {
  const rand = Math.random().toString(36).slice(2, 10);
  const candidate = `${prefix}_${Date.now()}_${rand}`.replace(/[^a-zA-Z0-9_-]/g, '');
  return candidate.slice(0, 64);
}

function sanitizeCandidates(candidates: Candidate[]): Array<{
  name: string;
  pct: number;
  lead: boolean;
  photoUrl: string;
}> {
  return candidates.slice(0, BLUEPRINT_LIMITS.maxCandidates).map((c, idx) => {
    const rawPct = Number(c.pct);
    const clampedPct = Number.isFinite(rawPct) ? Math.min(100, Math.max(0, rawPct)) : 0;
    const rawPhoto = typeof c.photoUrl === 'string' ? c.photoUrl : '';
    const safePhoto = rawPhoto.length <= BLUEPRINT_LIMITS.photoUrlMax ? rawPhoto : '';
    return {
      name: clampString(c.name, BLUEPRINT_LIMITS.candidateNameMax, `Candidate ${idx + 1}`),
      pct: Math.round(clampedPct * 10) / 10,
      lead: Boolean(c.lead),
      photoUrl: safePhoto,
    };
  });
}

function sanitizeReportForm(form: ReportFormPayload) {
  const validStatuses: ReportStatus[] = ['draft', 'published', 'archived'];
  const status: ReportStatus = validStatuses.includes(form.status) ? form.status : 'draft';
  return {
    reportId: clampString(form.reportId, BLUEPRINT_LIMITS.reportIdMax, 'GC-INDEX-2026'),
    dateStamp: clampString(form.dateStamp, BLUEPRINT_LIMITS.dateStampMax, ''),
    electionTitle: clampString(form.electionTitle, BLUEPRINT_LIMITS.electionTitleMax, 'UNTITLED PROJECTION'),
    venue: clampString(form.venue, BLUEPRINT_LIMITS.venueMax, ''),
    confidence: clampString(form.confidence, BLUEPRINT_LIMITS.confidenceMax, ''),
    methodology: clampString(form.methodology, BLUEPRINT_LIMITS.methodologyMax, ''),
    status,
  };
}

export function isBootstrappedAdminUser(user: User | null): boolean {
  return Boolean(
    user &&
      user.emailVerified &&
      user.email?.toLowerCase() === BOOTSTRAPPED_ADMIN_EMAIL.toLowerCase()
  );
}

/**
 * Compress an uploaded portrait image to a sharp 200x200 JPEG data URL
 * guaranteed to remain well beneath the 45,000 char blueprint limit.
 */
export function compressPortraitFile(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Failed to read portrait file.'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('Invalid image file.'));
      img.onload = () => {
        const size = 200;
        const canvas = document.createElement('canvas');
        canvas.width = size;
        canvas.height = size;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          reject(new Error('Canvas context unavailable.'));
          return;
        }
        // Center-top square crop for clean circular portraits
        const minDim = Math.min(img.width, img.height);
        const sx = (img.width - minDim) / 2;
        const sy = Math.min((img.height - minDim) / 4, img.height - minDim);
        ctx.fillStyle = '#FFFFFF';
        ctx.fillRect(0, 0, size, size);
        ctx.drawImage(img, sx, Math.max(0, sy), minDim, minDim, 0, 0, size, size);

        let quality = 0.8;
        let dataUrl = canvas.toDataURL('image/jpeg', quality);
        while (dataUrl.length > BLUEPRINT_LIMITS.photoUrlMax && quality > 0.25) {
          quality -= 0.15;
          dataUrl = canvas.toDataURL('image/jpeg', quality);
        }
        if (dataUrl.length > BLUEPRINT_LIMITS.photoUrlMax) {
          reject(new Error('Portrait image exceeds 45KB compressed limit.'));
          return;
        }
        resolve(dataUrl);
      };
      if (typeof reader.result === 'string') {
        img.src = reader.result;
      } else {
        reject(new Error('Unexpected file reader output.'));
      }
    };
    reader.readAsDataURL(file);
  });
}

export function subscribeUserReports(
  user: User,
  onData: (reports: ConsortiumReportRecord[]) => void,
  onError?: (err: Error) => void
): Unsubscribe {
  const path = 'consortiumReports';
  const reportsCol = collection(db, path);
  const q = isBootstrappedAdminUser(user)
    ? query(reportsCol)
    : query(reportsCol, where('ownerId', '==', user.uid));

  return onSnapshot(
    q,
    (snapshot) => {
      const list: ConsortiumReportRecord[] = snapshot.docs.map((docSnap) => {
        const d = docSnap.data();
        return {
          id: docSnap.id,
          reportId: String(d.reportId ?? ''),
          dateStamp: String(d.dateStamp ?? ''),
          electionTitle: String(d.electionTitle ?? ''),
          venue: String(d.venue ?? ''),
          confidence: String(d.confidence ?? ''),
          methodology: String(d.methodology ?? ''),
          status: (d.status as ReportStatus) || 'draft',
          ownerId: String(d.ownerId ?? ''),
          ownerName: String(d.ownerName ?? ''),
          createdAt: (d.createdAt as Timestamp) ?? null,
          updatedAt: (d.updatedAt as Timestamp) ?? null,
        };
      });

      list.sort((a, b) => {
        const ta = a.updatedAt?.toMillis?.() ?? 0;
        const tb = b.updatedAt?.toMillis?.() ?? 0;
        return tb - ta;
      });
      onData(list);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch (wrapped) {
        if (onError && wrapped instanceof Error) {
          onError(wrapped);
        } else {
          throw wrapped;
        }
      }
    }
  );
}

export function subscribeReportPortfolios(
  reportDocId: string,
  ownerId: string,
  user: User,
  onData: (portfolios: Portfolio[]) => void,
  onError?: (err: Error) => void
): Unsubscribe {
  const path = `consortiumReports/${reportDocId}/portfolios`;
  const portfoliosCol = collection(db, 'consortiumReports', reportDocId, 'portfolios');
  const q = isBootstrappedAdminUser(user)
    ? query(portfoliosCol)
    : query(portfoliosCol, where('ownerId', '==', ownerId));

  return onSnapshot(
    q,
    (snapshot) => {
      const list: Portfolio[] = snapshot.docs.map((docSnap) => {
        const d = docSnap.data();
        const rawCandidates = Array.isArray(d.candidates) ? d.candidates : [];
        return {
          id: docSnap.id,
          office: String(d.office ?? ''),
          status: String(d.status ?? ''),
          volatile: Boolean(d.volatile),
          metric: String(d.metric ?? ''),
          sortOrder: typeof d.sortOrder === 'number' ? d.sortOrder : 0,
          candidates: rawCandidates.map((c: Record<string, unknown>) => ({
            name: String(c.name ?? ''),
            pct: typeof c.pct === 'number' ? c.pct : 0,
            lead: Boolean(c.lead),
            photoUrl: typeof c.photoUrl === 'string' ? c.photoUrl : '',
          })),
        };
      });
      list.sort((a, b) => (a.sortOrder ?? 0) - (b.sortOrder ?? 0));
      onData(list);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch (wrapped) {
        if (onError && wrapped instanceof Error) {
          onError(wrapped);
        } else {
          throw wrapped;
        }
      }
    }
  );
}

export async function saveConsortiumReport(
  user: User,
  existingReport: ConsortiumReportRecord | null,
  existingPortfolioIds: string[],
  form: ReportFormPayload,
  portfolios: Portfolio[]
): Promise<{ reportDocId: string; portfolioIds: string[] }> {
  const sanitizedReport = sanitizeReportForm(form);
  const ownerName = clampString(
    user.displayName || user.email || 'Editorial Desk',
    BLUEPRINT_LIMITS.ownerNameMax,
    'Editorial Desk'
  );

  const isUpdate = Boolean(existingReport);
  const reportDocId = existingReport ? existingReport.id : generateSafeDocId('rpt');
  const reportOwnerId = existingReport ? existingReport.ownerId : user.uid;

  if (!BLUEPRINT_LIMITS.validIdPattern.test(reportDocId)) {
    throw new Error('Invalid report document identifier.');
  }

  const batch = writeBatch(db);
  const reportRef = doc(db, 'consortiumReports', reportDocId);

  if (isUpdate) {
    batch.update(reportRef, {
      ...sanitizedReport,
      ownerName,
      updatedAt: serverTimestamp(),
    });
  } else {
    batch.set(reportRef, {
      ...sanitizedReport,
      ownerId: reportOwnerId,
      ownerName,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  }

  const existingIdSet = new Set(existingPortfolioIds);
  const nextPortfolioIds: string[] = [];

  portfolios.forEach((p, idx) => {
    const sortOrder = Math.min(BLUEPRINT_LIMITS.maxSortOrder, idx);
    const hasExisting = Boolean(p.id && existingIdSet.has(p.id));
    const portfolioId = hasExisting && p.id ? p.id : generateSafeDocId('port');
    nextPortfolioIds.push(portfolioId);

    const portfolioRef = doc(db, 'consortiumReports', reportDocId, 'portfolios', portfolioId);
    const sanitizedFields = {
      sortOrder,
      office: clampString(p.office, BLUEPRINT_LIMITS.officeMax, `RACE ${idx + 1}`),
      status: clampString(p.status, BLUEPRINT_LIMITS.statusMax, ''),
      volatile: Boolean(p.volatile),
      metric: clampString(p.metric, BLUEPRINT_LIMITS.metricMax, ''),
      candidates: sanitizeCandidates(p.candidates),
    };

    if (hasExisting) {
      batch.update(portfolioRef, {
        ...sanitizedFields,
        updatedAt: serverTimestamp(),
      });
    } else {
      batch.set(portfolioRef, {
        reportDocId,
        ownerId: reportOwnerId,
        ...sanitizedFields,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
  });

  // Delete portfolios removed by the user
  const keptIdSet = new Set(nextPortfolioIds);
  existingPortfolioIds.forEach((oldId) => {
    if (!keptIdSet.has(oldId)) {
      const oldRef = doc(db, 'consortiumReports', reportDocId, 'portfolios', oldId);
      batch.delete(oldRef);
    }
  });

  const path = `consortiumReports/${reportDocId}`;
  try {
    await batch.commit();
    return { reportDocId, portfolioIds: nextPortfolioIds };
  } catch (error) {
    handleFirestoreError(error, isUpdate ? OperationType.UPDATE : OperationType.CREATE, path);
  }
}

export async function deleteConsortiumReport(
  reportDocId: string,
  existingPortfolioIds: string[]
): Promise<void> {
  const path = `consortiumReports/${reportDocId}`;
  const batch = writeBatch(db);

  existingPortfolioIds.forEach((pId) => {
    const pRef = doc(db, 'consortiumReports', reportDocId, 'portfolios', pId);
    batch.delete(pRef);
  });

  const reportRef = doc(db, 'consortiumReports', reportDocId);
  batch.delete(reportRef);

  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}
