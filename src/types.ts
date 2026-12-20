export interface TaxonomyItem {
  id: number;
  name: string;
  slug: string;
  count?: number;
  description?: string;
}

export interface SeoMeta {
  title: string;
  description: string;
  canonical: string;
  ogImage: string;
}

export interface Article {
  id: string;
  wpId?: number;
  slug: string;
  title: string;
  excerpt: string;
  content: string;
  date: string;
  modified: string;
  status: 'published' | 'draft';
  author: string;
  editor?: string;
  sourceName?: string;
  sourceUrl?: string;
  dateline?: string;
  photoCredit?: string;
  category: string;
  categorySlug: string;
  categories: TaxonomyItem[];
  tags: TaxonomyItem[];
  featuredImage: string;
  imageCaption?: string;
  imageFrame?: boolean;
  originalUrl?: string;
  readTimeMinutes: number;
  wordCount: number;
  sticky: boolean;
  isPremium: boolean;
  views: number;
  reactions?: Record<string, number>;
  seo: SeoMeta;
  source: 'wordpress-migration' | 'node-cms' | 'wxr-import';
}

export interface StaticPage {
  id: string;
  slug: string;
  title: string;
  content: string;
  modified: string;
}

export interface ReaderComment {
  id: string;
  postId: string;
  postTitle?: string;
  authorName: string;
  authorEmail?: string;
  content: string;
  createdAt: string;
  status: 'approved' | 'pending';
}

export interface NewsletterSubscriber {
  id: string;
  email: string;
  name: string;
  plan: 'free' | 'plus';
  createdAt: string;
}

export type AdType = 'direct' | 'adsense' | 'network';

export interface AdSlot {
  id: string;
  name: string;
  slot: string;
  active: boolean;
  adType?: AdType;
  networkName?: string;
  adClient?: string;
  adSlotId?: string;
  adFormat?: 'auto' | 'fluid' | 'rectangle' | 'horizontal' | 'vertical';
  customCode?: string;
  title: string;
  subtitle: string;
  ctaText: string;
  targetUrl: string;
  imageUrl?: string;
  sizeLabel?: string;
  priceLabel?: string;
  sponsorName?: string;
  impressions?: number;
  clicks?: number;
  expiresAt?: string;
}

export interface AdNetworkSettings {
  adsenseEnabled: boolean;
  adsensePublisherId: string;
  autoAdsEnabled: boolean;
  hideForMembers: boolean;
  showPlaceholders: boolean;
  headerScript: string;
  adsTxt: string;
}

export interface AdInquiry {
  id: string;
  companyName: string;
  contactName: string;
  email: string;
  phone: string;
  packageName: string;
  budget: string;
  startDate: string;
  duration: string;
  notes: string;
  status: 'baru' | 'dihubungi' | 'aktif' | 'selesai';
  createdAt: string;
}

export interface PollOption {
  id: string;
  label: string;
  votes: number;
}

export interface Poll {
  id: string;
  question: string;
  active: boolean;
  options: PollOption[];
}

export interface EditorialTip {
  id: string;
  name: string;
  email: string;
  subject: 'Kirim Berita' | 'Hak Jawab' | 'Kerja Sama' | 'Iklan' | 'Redaksi';
  message: string;
  createdAt: string;
}

export type ReaderWorkCategory =
  | 'Puisi'
  | 'Cerpen'
  | 'Esai & Opini'
  | 'Catatan Perjalanan'
  | 'Karya Lain';

export interface ReaderWork {
  id: string;
  slug: string;
  title: string;
  category: ReaderWorkCategory;
  authorName: string;
  authorCity?: string;
  authorEmail?: string;
  authorBio?: string;
  content: string;
  excerpt: string;
  imageUrl?: string;
  responsibilityAccepted: boolean;
  status: 'published' | 'pending';
  views: number;
  likes: number;
  createdAt: string;
  updatedAt: string;
}

export interface ReaderWorksResponse {
  items: ReaderWork[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

export interface ShareSettings {
  headerText: string;
  template: string;
  ctaText: string;
  footerText: string;
  defaultHashtags: string;
  includeExcerpt: boolean;
  includeSource: boolean;
  includeHashtags: boolean;
  excerptMaxLength: number;
}

export interface SiteMeta {
  siteName: string;
  tagline: string;
  sourceUrl: string;
  migratedAt: string;
  totalPostsMigrated: number;
  totalCategoriesMigrated: number;
  totalTagsMigrated: number;
  totalPagesMigrated: number;
  lastSyncedAt: string;
  paywallEnabled?: boolean;
  adSettings?: AdNetworkSettings;
  shareSettings?: ShareSettings;
}

export interface BootstrapData {
  meta: SiteMeta;
  categories: TaxonomyItem[];
  tags: TaxonomyItem[];
  pages: StaticPage[];
  polls: Poll[];
  ads: AdSlot[];
  adSettings?: AdNetworkSettings;
  shareSettings?: ShareSettings;
  stats: {
    totalPosts: number;
    publishedPosts: number;
    draftPosts: number;
    premiumPosts: number;
    totalViews: number;
    totalComments: number;
    totalSubscribers: number;
    totalWords: number;
    totalAdInquiries?: number;
    totalReaderWorks?: number;
  };
}

export interface PostsResponse {
  items: Article[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

export interface ArticleDetailResponse {
  article: Article;
  related: Article[];
  comments: ReaderComment[];
  jsonLd: Record<string, unknown>;
}

export interface AnalyticsResponse {
  summary: {
    totalPosts: number;
    publishedPosts: number;
    draftPosts: number;
    premiumPosts: number;
    totalViews: number;
    totalWords: number;
    avgReadTime: number;
    totalSubscribers: number;
    totalComments: number;
    seoCompletePercent: number;
    imagesReadyPercent: number;
  };
  monthlyPosts: Array<{ month: string; count: number; views: number }>;
  categoryBreakdown: Array<{ name: string; count: number; views: number }>;
  topArticles: Array<{ id: string; slug: string; title: string; category: string; views: number; date: string }>;
}

export interface SyncReport {
  sourceUrl: string;
  fetchedPosts: number;
  addedPosts: number;
  updatedPosts: number;
  totalPostsNow: number;
  categoriesCount: number;
  tagsCount: number;
  pagesCount: number;
  syncedAt: string;
}

export interface WeatherCity {
  id: string;
  name: string;
  regionLabel: string;
  temperature: number;
  humidity: number;
  windSpeed: number;
  weatherCode: number;
  condition: string;
  updatedAt: string;
}

export interface SultengWeatherResponse {
  timezone: string;
  label: string;
  updatedAt: string;
  cities: WeatherCity[];
}

export interface SeoAuditResponse {
  score: number;
  totalPublished: number;
  completeMetaCount: number;
  missingDescCount: number;
  longTitleCount: number;
  missingImageCount: number;
  missingTagsCount: number;
  avgWords: number;
  issues: Array<{
    id: string;
    slug: string;
    title: string;
    category: string;
    views: number;
    problems: string[];
  }>;
  promoteCandidates: Array<{
    id: string;
    slug: string;
    title: string;
    category: string;
    views: number;
    readTimeMinutes: number;
    date: string;
  }>;
}

export type AdminRole = 'super_admin' | 'editor' | 'writer' | 'ad_manager';

export interface AdminUser {
  id: string;
  username: string;
  displayName: string;
  email: string;
  role: AdminRole;
  active: boolean;
  mustChangePassword?: boolean;
  createdAt: string;
  lastLoginAt?: string;
}

export interface AuditLogEntry {
  id: string;
  action: string;
  actor: string;
  role: string;
  target?: string;
  detail?: string;
  ip?: string;
  createdAt: string;
}

export interface AuthStatusResponse {
  needsSetup: boolean;
  envConfigured: boolean;
  user: AdminUser | null;
}

export interface ScraperPreset {
  id: string;
  name: string;
  sourceName: string;
  topic: string;
  topicGroup: 'Nasional' | 'Dunia' | 'Teknologi' | 'Politik & Hukum' | 'Ekonomi' | 'Olahraga' | 'Otomotif' | 'Pendidikan';
  defaultCategorySlug: string;
  url: string;
}

export interface ScraperAutoConfig {
  enabled: boolean;
  intervalMinutes: number;
  maxPerFeedPerRun: number;
  autoPublish: boolean;
  autoFrame: boolean;
  presetIds: string[];
  lastRunAt?: string;
  lastRunStatus?: 'idle' | 'running' | 'ok' | 'error';
  lastRunSummary?: string;
  totalAutoImported: number;
}

export interface ScraperAutoStatusResponse {
  config: ScraperAutoConfig;
  isRunning: boolean;
  presets: ScraperPreset[];
  recentImported: Array<{
    id: string;
    slug: string;
    title: string;
    category: string;
    sourceName: string;
    date: string;
    status: 'published' | 'draft';
  }>;
}

export interface ScraperAutoRunResponse {
  imported: number;
  skipped: number;
  errors: string[];
  config: ScraperAutoConfig;
  importedArticles: Array<{
    id: string;
    slug: string;
    title: string;
    category: string;
    sourceName: string;
    status: 'published' | 'draft';
  }>;
}

export interface ScrapedFeedItem {
  title: string;
  link: string;
  excerpt: string;
  pubDate: string;
  imageUrl: string;
  sourceName: string;
  alreadyImported?: boolean;
}

export interface ScrapedArticleResult {
  title: string;
  excerpt: string;
  plainContent: string;
  htmlContent: string;
  featuredImage: string;
  author: string;
  sourceName: string;
  sourceUrl: string;
  publishedAt: string;
  wordCount: number;
  extractionNote?: string;
}

export type AppView =
  | 'home'
  | 'article'
  | 'index'
  | 'saved'
  | 'page'
  | 'pembaca'
  | 'iklan'
  | 'redaksi'
  | 'studio';
