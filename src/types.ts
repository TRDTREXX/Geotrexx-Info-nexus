export type CategoryId = 
  | 'ghana' 
  | 'politics' 
  | 'business' 
  | 'football'
  | 'sports' 
  | 'stem' 
  | 'entertainment' 
  | 'world' 
  | 'opinion'
  | 'news';

export interface CategoryInfo {
  id: CategoryId;
  slug: string; // The URL slug (e.g. 'stem')
  sanitySlug: string; // The Sanity CMS slug value
  name: string;
  description: string;
  subcategories: string[];
}

export interface Author {
  id: string;
  name: string;
  role: string;
  beat: string;
  avatar: string;
  bio: string;
  credentials: string;
  email: string;
  twitter?: string;
}

export interface Article {
  id: string;
  slug: string;
  title: string;
  subtitle: string;
  kicker: string; // e.g. "SPECIAL DISPATCH", "INVESTIGATION"
  category: CategoryId;
  categoryLabel: string;
  subcategory: string;
  author: Author;
  publishedAt: string;
  updatedAt: string;
  readTimeMinutes: number;
  imageUrl: string;
  imageCaption: string;
  imageCredit: string;
  isLeadStory?: boolean;
  isBreaking?: boolean;
  isFactChecked: boolean;
  factCheckerName?: string;
  canonicalUrl: string;
  wordCount: number;
  summary: string;
  keyTakeaways: string[];
  content: string[]; // Multi-paragraph robust journalism text
  tags: string[];
  sanityDocumentId: string;
  syncStatus: 'synced' | 'revalidated' | 'pending';
}

export interface MarketItem {
  symbol: string;
  name: string;
  value: string;
  change: string;
  isPositive: boolean;
}

export interface GROQQueryDebug {
  queryName: string;
  faultyQuery: string;
  fixedQuery: string;
  faultyResultCount: number;
  fixedResultCount: number;
  explanation: string;
}

export interface SEOAuditResult {
  hasNewsArticleSchema: boolean;
  hasCanonicalTag: boolean;
  hasBreadcrumbs: boolean;
  hasNewsSitemap: boolean;
  hasRobotsTxt: boolean;
  adToContentRatio: number; // percentage
  trustSignalsScore: number; // 0-100
  mobileSpeedScore: number;
}
