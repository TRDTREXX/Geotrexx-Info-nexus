export interface Candidate {
  id: string;
  positionId: string;
  name: string;
  photoUrl?: string;
}

export interface Position {
  id: string;
  name: string;
  seats: number;
}

export interface PollResult {
  candidateId: string;
  candidateName: string;
  percentage: number;
}

export interface Poll {
  id: string;
  positionId: string;
  title: string;
  organisation: string;
  sampleSize: number;
  marginOfError: number;
  undecided: number;
  refused: number;
  startDate: string;
  endDate: string;
  notes: string;
  verified: boolean;
  results: PollResult[];
}

export interface Endorsement {
  id: string;
  candidateId: string;
  candidateName: string;
  endorserName: string;
  region: string;
  sourceName: string;
  sourceUrl: string;
}

export interface ElectionWorkspace {
  id: string;
  code: string;
  name: string;
  organisation: string;
  logoUrl: string;
  voterType: string;
  expectedVoters: number;
  votingDate: string;
  positions: Position[];
  candidates: Candidate[];
  polls: Poll[];
  endorsements: Endorsement[];
  updatedAt: string;
}

const STORAGE_KEY = 'geotrexx_studio_workspaces_v3';
const ACTIVE_ID_KEY = 'geotrexx_studio_active_id_v3';

export function loadWorkspaces(): ElectionWorkspace[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveWorkspaces(workspaces: ElectionWorkspace[]): void {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(workspaces));
}

export function getActiveWorkspaceId(): string | null {
  return localStorage.getItem(ACTIVE_ID_KEY);
}

export function setActiveWorkspaceId(id: string): void {
  localStorage.setItem(ACTIVE_ID_KEY, id);
}

export function upsertWorkspace(workspace: ElectionWorkspace): ElectionWorkspace[] {
  const list = loadWorkspaces();
  const next = { ...workspace, updatedAt: new Date().toISOString() };
  const idx = list.findIndex((w) => w.id === workspace.id);
  const updated = idx >= 0 ? list.map((w, i) => (i === idx ? next : w)) : [next, ...list];
  saveWorkspaces(updated);
  setActiveWorkspaceId(next.id);
  return updated;
}

export function deleteWorkspace(id: string): ElectionWorkspace[] {
  const updated = loadWorkspaces().filter((w) => w.id !== id);
  saveWorkspaces(updated);
  return updated;
}

export function exportBackupJson(): void {
  const data = loadWorkspaces();
  const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `geotrexx-backup-${new Date().toISOString().slice(0, 10)}.json`;
  a.click();
  URL.revokeObjectURL(url);
}

export async function importBackupJson(file: File): Promise<ElectionWorkspace[]> {
  const text = await file.text();
  const parsed = JSON.parse(text);
  if (!Array.isArray(parsed)) throw new Error('Invalid backup file.');
  saveWorkspaces(parsed);
  return parsed;
}
