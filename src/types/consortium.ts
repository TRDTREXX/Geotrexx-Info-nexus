import { Timestamp } from 'firebase/firestore';

export type ElectionCategory =
  | 'presidential'
  | 'parliamentary'
  | 'party_primary'
  | 'party_executive'
  | 'regional_constituency'
  | 'church_leadership'
  | 'christian_org'
  | 'pastors_association'
  | 'denominational_leadership'
  | 'student_union'
  | 'university_src'
  | 'professional_association'
  | 'corporate_institutional'
  | 'other_organisational';

export type ElectoralStructure =
  | 'general_electorate'
  | 'delegate_college'
  | 'denominational_council'
  | 'student_body'
  | 'association_members'
  | 'board_hybrid';

export type ElectionStatus = 'draft' | 'active' | 'review' | 'published' | 'archived';

export type PhotoLicense =
  | 'original_upload'
  | 'public_domain'
  | 'creative_commons'
  | 'editorial_licensed'
  | 'unverified';

export type SamplingMethod =
  | 'random_probability'
  | 'stratified_probability'
  | 'cluster_probability'
  | 'delegate_census'
  | 'online_convenience'
  | 'non_probability_quota';

export type CollectionMethod =
  | 'face_to_face_capi'
  | 'telephone_cati'
  | 'delegate_ballot_panel'
  | 'online_panel'
  | 'mixed_mode';

export type FieldResearchMethod =
  | 'delegate_interview'
  | 'focus_group'
  | 'constituency_canvass'
  | 'branch_coordinator_audit'
  | 'church_council_briefing'
  | 'campus_field_check';

export type EndorserType =
  | 'individual'
  | 'mp_caucus'
  | 'regional_executive'
  | 'church_council'
  | 'student_body'
  | 'association'
  | 'traditional_authority'
  | 'organisation';

export type EndorsementStatus = 'confirmed' | 'reported' | 'unverified' | 'denied' | 'withdrawn';

export type SourceType =
  | 'official_election_site'
  | 'party_website'
  | 'institutional_website'
  | 'news_publication'
  | 'social_post'
  | 'public_survey_report'
  | 'official_results';

export type ReliabilityTier = 'primary' | 'reputable_secondary' | 'social_claim' | 'unverified';
export type SourcePlatform = 'web' | 'facebook' | 'x' | 'instagram' | 'tiktok' | 'youtube' | 'print_pdf';
export type SentimentLabel = 'positive' | 'negative' | 'neutral' | 'mixed' | 'unclear';
export type VerificationStatus = 'pending' | 'verified' | 'flagged';
export type SourceVerificationStatus = 'pending' | 'verified' | 'rejected';

export interface IndexWeights {
  delegateSupport: number;
  surveyPerformance: number;
  recognition: number;
  favourability: number;
  groundAppeal: number;
  regionalReach: number;
  campaignMomentum: number;
}

export interface ElectionRecord {
  id: string;
  code: string;
  name: string;
  organisation: string;
  country: string;
  regionScope: string;
  category: ElectionCategory;
  electoralStructure: ElectoralStructure;
  voterPopulation: number;
  nominationPeriod: string;
  campaignPeriod: string;
  votingDate: string;
  dataCollectionPeriod: string;
  researchFramework: string;
  methodology: string;
  indexWeights: IndexWeights;
  indexVersion: string;
  status: ElectionStatus;
  ownerId: string;
  ownerName: string;
  createdAt?: Timestamp | null;
  updatedAt?: Timestamp | null;
}

export interface ElectionPositionRecord {
  id: string;
  electionId: string;
  ownerId: string;
  title: string;
  seats: number;
  sortOrder: number;
  volatile: boolean;
  callStatus: string;
  intelSignal: string;
  createdAt?: Timestamp | null;
  updatedAt?: Timestamp | null;
}

export interface CandidateProfileRecord {
  id: string;
  electionId: string;
  ownerId: string;
  positionId: string;
  fullName: string;
  affiliation: string;
  constituencyRegion: string;
  currentPosition: string;
  biography: string;
  education: string;
  experience: string;
  campaignPromises: string;
  photoUrl: string;
  photoAttribution: string;
  photoLicense: PhotoLicense;
  photoVerified: boolean;
  recognitionScore: number; // -1 means missing/unmeasured
  favourabilityScore: number; // -1 means missing/unmeasured
  acceptabilityScore: number; // -1 means missing/unmeasured
  campaignMomentum: number; // -1 means missing/unmeasured
  socialMentions: number;
  sentimentPositive: number;
  sentimentNegative: number;
  sentimentNeutral: number;
  officialResultPct: number; // -1 means not yet recorded
  isLead: boolean;
  createdAt?: Timestamp | null;
  updatedAt?: Timestamp | null;
}

export interface PollCandidateResult {
  candidateId: string;
  candidateName: string;
  pct: number;
}

export interface PollRecord {
  id: string;
  electionId: string;
  ownerId: string;
  positionId: string;
  title: string;
  researchOrg: string;
  commissionedBy: string;
  targetPopulation: string;
  sampleSize: number;
  samplingMethod: SamplingMethod;
  isProbabilitySample: boolean;
  geographicCoverage: string;
  collectionMethod: CollectionMethod;
  fieldworkStart: string;
  fieldworkEnd: string;
  responseRate: number; // -1 unavailable
  weightingMethod: string;
  confidenceLevel: number;
  marginOfError: number; // -1 when non-probability
  undecidedPct: number;
  refusedPct: number;
  limitations: string;
  results: PollCandidateResult[];
  verified: boolean;
  createdAt?: Timestamp | null;
  updatedAt?: Timestamp | null;
}

export interface FieldReportRecord {
  id: string;
  electionId: string;
  ownerId: string;
  candidateId: string;
  candidateName: string;
  region: string;
  constituencyOrBranch: string;
  enumeratorId: string;
  collectionDate: string;
  researchMethod: FieldResearchMethod;
  respondentCount: number;
  groundAppealScore: number;
  delegateAlignmentPct: number; // -1 if not delegate-based
  notes: string;
  verificationStatus: VerificationStatus;
  createdAt?: Timestamp | null;
  updatedAt?: Timestamp | null;
}

export interface EndorsementRecord {
  id: string;
  electionId: string;
  ownerId: string;
  candidateId: string;
  candidateName: string;
  endorserName: string;
  endorserType: EndorserType;
  region: string;
  endorsementDate: string;
  sourceUrl: string;
  publisher: string;
  status: EndorsementStatus;
  evidenceNotes: string;
  createdAt?: Timestamp | null;
  updatedAt?: Timestamp | null;
}

export interface ResearchSourceRecord {
  id: string;
  electionId: string;
  ownerId: string;
  candidateId: string;
  candidateName: string;
  title: string;
  url: string;
  publisher: string;
  sourceType: SourceType;
  reliabilityTier: ReliabilityTier;
  platform: SourcePlatform;
  sentiment: SentimentLabel;
  publishedDate: string;
  excerpt: string;
  verificationStatus: SourceVerificationStatus;
  createdAt?: Timestamp | null;
  updatedAt?: Timestamp | null;
}

export interface CategoryPreset {
  id: ElectionCategory;
  label: string;
  sector: 'Political' | 'Religious & Christian' | 'Academic & Student' | 'Institutional';
  defaultStructure: ElectoralStructure;
  defaultFramework: string;
  defaultWeights: IndexWeights;
}

export const ELECTION_CATEGORY_PRESETS: CategoryPreset[] = [
  {
    id: 'presidential',
    label: 'Presidential Election',
    sector: 'Political',
    defaultStructure: 'general_electorate',
    defaultFramework: 'National Stratified Voting-Intention & Regional Swing Framework',
    defaultWeights: {
      delegateSupport: 0,
      surveyPerformance: 35,
      recognition: 10,
      favourability: 15,
      groundAppeal: 15,
      regionalReach: 15,
      campaignMomentum: 10,
    },
  },
  {
    id: 'parliamentary',
    label: 'Parliamentary Election',
    sector: 'Political',
    defaultStructure: 'general_electorate',
    defaultFramework: 'Constituency Stratified Polling & Grassroots Canvass Framework',
    defaultWeights: {
      delegateSupport: 0,
      surveyPerformance: 35,
      recognition: 10,
      favourability: 15,
      groundAppeal: 25,
      regionalReach: 5,
      campaignMomentum: 10,
    },
  },
  {
    id: 'party_primary',
    label: 'Political Party Primary',
    sector: 'Political',
    defaultStructure: 'delegate_college',
    defaultFramework: 'Electoral College Delegate Alignment & Caucus Intelligence Framework',
    defaultWeights: {
      delegateSupport: 40,
      surveyPerformance: 15,
      recognition: 5,
      favourability: 10,
      groundAppeal: 15,
      regionalReach: 10,
      campaignMomentum: 5,
    },
  },
  {
    id: 'party_executive',
    label: 'National Party Executive Election',
    sector: 'Political',
    defaultStructure: 'delegate_college',
    defaultFramework: 'Multi-Variable Delegate, Parliamentary Caucus & Regional Bloc Index',
    defaultWeights: {
      delegateSupport: 40,
      surveyPerformance: 15,
      recognition: 5,
      favourability: 10,
      groundAppeal: 15,
      regionalReach: 10,
      campaignMomentum: 5,
    },
  },
  {
    id: 'regional_constituency',
    label: 'Regional & Constituency Executive',
    sector: 'Political',
    defaultStructure: 'delegate_college',
    defaultFramework: 'Polling Station Executive & Delegate Alignment Framework',
    defaultWeights: {
      delegateSupport: 40,
      surveyPerformance: 10,
      recognition: 10,
      favourability: 10,
      groundAppeal: 20,
      regionalReach: 5,
      campaignMomentum: 5,
    },
  },
  {
    id: 'church_leadership',
    label: 'Church Leadership Election',
    sector: 'Religious & Christian',
    defaultStructure: 'denominational_council',
    defaultFramework: 'Church Delegate Council, Branch Representation & Institutional Trust Framework',
    defaultWeights: {
      delegateSupport: 35,
      surveyPerformance: 15,
      recognition: 10,
      favourability: 15,
      groundAppeal: 15,
      regionalReach: 10,
      campaignMomentum: 0,
    },
  },
  {
    id: 'christian_org',
    label: 'Christian Organisation Election',
    sector: 'Religious & Christian',
    defaultStructure: 'denominational_council',
    defaultFramework: 'Christian Institutional Governance & Delegate Preference Framework',
    defaultWeights: {
      delegateSupport: 35,
      surveyPerformance: 15,
      recognition: 10,
      favourability: 15,
      groundAppeal: 15,
      regionalReach: 10,
      campaignMomentum: 0,
    },
  },
  {
    id: 'pastors_association',
    label: "Pastors' Association Election",
    sector: 'Religious & Christian',
    defaultStructure: 'association_members',
    defaultFramework: 'Clergy Council Representation & Regional Fellowship Consensus Framework',
    defaultWeights: {
      delegateSupport: 35,
      surveyPerformance: 15,
      recognition: 10,
      favourability: 20,
      groundAppeal: 10,
      regionalReach: 10,
      campaignMomentum: 0,
    },
  },
  {
    id: 'denominational_leadership',
    label: 'Denominational Leadership Election',
    sector: 'Religious & Christian',
    defaultStructure: 'denominational_council',
    defaultFramework: 'Synod / General Council Electoral College & Regional Diocese Framework',
    defaultWeights: {
      delegateSupport: 40,
      surveyPerformance: 10,
      recognition: 10,
      favourability: 15,
      groundAppeal: 15,
      regionalReach: 10,
      campaignMomentum: 0,
    },
  },
  {
    id: 'student_union',
    label: 'Student Union Election',
    sector: 'Academic & Student',
    defaultStructure: 'student_body',
    defaultFramework: 'Campus Hall, Faculty & Student Voter Turnout Framework',
    defaultWeights: {
      delegateSupport: 0,
      surveyPerformance: 30,
      recognition: 15,
      favourability: 15,
      groundAppeal: 20,
      regionalReach: 5,
      campaignMomentum: 15,
    },
  },
  {
    id: 'university_src',
    label: 'University SRC Election',
    sector: 'Academic & Student',
    defaultStructure: 'student_body',
    defaultFramework: 'Hall-of-Residence, Faculty Coalition & Campus Ground Canvass Framework',
    defaultWeights: {
      delegateSupport: 0,
      surveyPerformance: 30,
      recognition: 15,
      favourability: 15,
      groundAppeal: 20,
      regionalReach: 5,
      campaignMomentum: 15,
    },
  },
  {
    id: 'professional_association',
    label: 'Professional Association Election',
    sector: 'Institutional',
    defaultStructure: 'association_members',
    defaultFramework: 'Member-Body Preference, Chapter Representation & Credential Audit Framework',
    defaultWeights: {
      delegateSupport: 20,
      surveyPerformance: 25,
      recognition: 15,
      favourability: 15,
      groundAppeal: 15,
      regionalReach: 10,
      campaignMomentum: 0,
    },
  },
  {
    id: 'corporate_institutional',
    label: 'Corporate & Institutional Leadership',
    sector: 'Institutional',
    defaultStructure: 'board_hybrid',
    defaultFramework: 'Stakeholder Governance & Institutional Consensus Assessment',
    defaultWeights: {
      delegateSupport: 30,
      surveyPerformance: 20,
      recognition: 15,
      favourability: 15,
      groundAppeal: 10,
      regionalReach: 10,
      campaignMomentum: 0,
    },
  },
  {
    id: 'other_organisational',
    label: 'Other Organisational Election',
    sector: 'Institutional',
    defaultStructure: 'association_members',
    defaultFramework: 'Configurable Multi-Variable Organisational Intelligence Framework',
    defaultWeights: {
      delegateSupport: 20,
      surveyPerformance: 25,
      recognition: 10,
      favourability: 15,
      groundAppeal: 15,
      regionalReach: 10,
      campaignMomentum: 5,
    },
  },
];

export function getCategoryPreset(category: ElectionCategory): CategoryPreset {
  return (
    ELECTION_CATEGORY_PRESETS.find((c) => c.id === category) || ELECTION_CATEGORY_PRESETS[0]
  );
}

export const PROBABILITY_SAMPLING_METHODS: SamplingMethod[] = [
  'random_probability',
  'stratified_probability',
  'cluster_probability',
  'delegate_census',
];
