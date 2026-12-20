import type {
  AdInquiry,
  AdNetworkSettings,
  AdminRole,
  AdminUser,
  AdSlot,
  AnalyticsResponse,
  Article,
  ArticleDetailResponse,
  AuditLogEntry,
  AuthStatusResponse,
  BootstrapData,
  EditorialTip,
  NewsletterSubscriber,
  Poll,
  PostsResponse,
  ReaderComment,
  ReaderWork,
  ReaderWorkCategory,
  ReaderWorksResponse,
  ScrapedArticleResult,
  ScrapedFeedItem,
  ScraperAutoConfig,
  ScraperAutoRunResponse,
  ScraperAutoStatusResponse,
  ScraperPreset,
  ShareSettings,
  SyncReport,
  TaxonomyItem,
} from '../types';

let inMemoryAuthToken: string | null = null;
let unauthorizedHandler: (() => void) | null = null;

export function setAuthToken(token: string | null): void {
  inMemoryAuthToken = token;
}

export function getAuthToken(): string | null {
  return inMemoryAuthToken;
}

export function setUnauthorizedHandler(fn: (() => void) | null): void {
  unauthorizedHandler = fn;
}

async function requestJson<T>(url: string, options?: RequestInit): Promise<T> {
  const authHeader: Record<string, string> = inMemoryAuthToken
    ? { Authorization: `Bearer ${inMemoryAuthToken}` }
    : {};
  const res = await fetch(url, {
    headers: {
      'Content-Type': 'application/json',
      ...authHeader,
      ...(options?.headers || {}),
    },
    ...options,
  });
  if (!res.ok) {
    if (res.status === 401 && inMemoryAuthToken && !url.startsWith('/api/auth/login') && !url.startsWith('/api/auth/change-password')) {
      inMemoryAuthToken = null;
      unauthorizedHandler?.();
    }
    let message = `Permintaan gagal (${res.status})`;
    try {
      const data = await res.json();
      if (data?.error) message = data.error;
    } catch {
      // ignore parse failure
    }
    throw new Error(message);
  }
  return res.json() as Promise<T>;
}

export const api = {
  getBootstrap: () => requestJson<BootstrapData>('/api/bootstrap'),

  getPosts: (params: {
    q?: string;
    category?: string;
    tag?: string;
    status?: string;
    sort?: 'newest' | 'popular' | 'oldest';
    premium?: string;
    page?: number;
    limit?: number;
    month?: string;
    curated?: boolean | string;
  }) => {
    const sp = new URLSearchParams();
    Object.entries(params).forEach(([k, v]) => {
      if (v !== undefined && v !== null && String(v).trim() !== '') {
        sp.set(k, String(v));
      }
    });
    return requestJson<PostsResponse>(`/api/posts?${sp.toString()}`);
  },

  getArticle: (slugOrId: string) =>
    requestJson<ArticleDetailResponse>(`/api/posts/${encodeURIComponent(slugOrId)}`),

  recordView: (id: string) =>
    requestJson<{ views: number }>(`/api/posts/${encodeURIComponent(id)}/view`, { method: 'POST' }),

  reactToPost: (id: string, type: 'suka' | 'informatif' | 'penting' | 'menarik') =>
    requestJson<{ reactions: Record<string, number> }>(`/api/posts/${encodeURIComponent(id)}/react`, {
      method: 'POST',
      body: JSON.stringify({ type }),
    }),

  createPost: (payload: Partial<Article>) =>
    requestJson<Article>('/api/posts', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  updatePost: (id: string, payload: Partial<Article>) =>
    requestJson<Article>(`/api/posts/${encodeURIComponent(id)}`, {
      method: 'PUT',
      body: JSON.stringify(payload),
    }),

  deletePost: (id: string) =>
    requestJson<{ deleted: boolean }>(`/api/posts/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    }),

  getAllComments: () => requestJson<ReaderComment[]>('/api/comments'),

  postComment: (payload: { postId: string; authorName: string; authorEmail?: string; content: string }) =>
    requestJson<ReaderComment>('/api/comments', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  updateCommentStatus: (id: string, status: 'approved' | 'pending') =>
    requestJson<ReaderComment>(`/api/comments/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      body: JSON.stringify({ status }),
    }),

  deleteComment: (id: string) =>
    requestJson<{ deleted: boolean }>(`/api/comments/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    }),

  getSubscribers: () => requestJson<NewsletterSubscriber[]>('/api/newsletter'),

  subscribeNewsletter: (payload: { email: string; name?: string; plan?: 'free' | 'plus' }) =>
    requestJson<NewsletterSubscriber>('/api/newsletter', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  votePoll: (pollId: string, optionId: string) =>
    requestJson<Poll>(`/api/polls/${encodeURIComponent(pollId)}/vote`, {
      method: 'POST',
      body: JSON.stringify({ optionId }),
    }),

  bulkUpdatePosts: (
    ids: string[],
    action: 'publish' | 'draft' | 'premium_on' | 'premium_off' | 'sticky_on' | 'sticky_off' | 'delete'
  ) =>
    requestJson<{ updated: number }>('/api/posts/bulk', {
      method: 'POST',
      body: JSON.stringify({ ids, action }),
    }),

  createAd: (payload: Partial<AdSlot>) =>
    requestJson<AdSlot>('/api/ads', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  updateAd: (id: string, payload: Partial<AdSlot>) =>
    requestJson<AdSlot>(`/api/ads/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),

  deleteAd: (id: string) =>
    requestJson<{ deleted: boolean }>(`/api/ads/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    }),

  trackAdEvent: (id: string, type: 'impression' | 'click') =>
    requestJson<{ impressions: number; clicks: number }>(`/api/ads/${encodeURIComponent(id)}/track`, {
      method: 'POST',
      body: JSON.stringify({ type }),
    }),

  getAdSettings: () => requestJson<AdNetworkSettings>('/api/ad-settings'),

  updateAdSettings: (payload: Partial<AdNetworkSettings>) =>
    requestJson<AdNetworkSettings>('/api/ad-settings', {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),

  getAdInquiries: () => requestJson<AdInquiry[]>('/api/ad-inquiries'),

  submitAdInquiry: (payload: Omit<AdInquiry, 'id' | 'status' | 'createdAt'>) =>
    requestJson<AdInquiry>('/api/ad-inquiries', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  updateAdInquiryStatus: (id: string, status: AdInquiry['status']) =>
    requestJson<AdInquiry>(`/api/ad-inquiries/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      body: JSON.stringify({ status }),
    }),

  deleteAdInquiry: (id: string) =>
    requestJson<{ deleted: boolean }>(`/api/ad-inquiries/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    }),

  createCategory: (payload: { name: string; description?: string }) =>
    requestJson<TaxonomyItem>('/api/categories', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  deleteCategory: (id: number) =>
    requestJson<{ deleted: boolean }>(`/api/categories/${id}`, {
      method: 'DELETE',
    }),

  createPoll: (payload: { question: string; options: string[]; active?: boolean }) =>
    requestJson<Poll>('/api/polls', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  updatePoll: (id: string, payload: { active?: boolean; question?: string }) =>
    requestJson<Poll>(`/api/polls/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),

  deletePoll: (id: string) =>
    requestJson<{ deleted: boolean }>(`/api/polls/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    }),

  togglePaywall: (enabled: boolean) =>
    requestJson<{ paywallEnabled: boolean }>('/api/settings/paywall', {
      method: 'PATCH',
      body: JSON.stringify({ enabled }),
    }),

  submitTip: (payload: Omit<EditorialTip, 'id' | 'createdAt'>) =>
    requestJson<EditorialTip>('/api/tips', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  getTips: () => requestJson<EditorialTip[]>('/api/tips'),

  deleteTip: (id: string) =>
    requestJson<{ deleted: boolean }>(`/api/tips/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    }),

  getReaderWorks: (params?: {
    category?: string;
    q?: string;
    sort?: 'newest' | 'popular';
    page?: number;
    limit?: number;
  }) => {
    const sp = new URLSearchParams();
    if (params) {
      Object.entries(params).forEach(([k, v]) => {
        if (v !== undefined && v !== null && String(v).trim() !== '') {
          sp.set(k, String(v));
        }
      });
    }
    const qs = sp.toString();
    return requestJson<ReaderWorksResponse>(`/api/reader-works${qs ? `?${qs}` : ''}`);
  },

  getReaderWork: (slugOrId: string) =>
    requestJson<ReaderWork>(`/api/reader-works/${encodeURIComponent(slugOrId)}`),

  submitReaderWork: (payload: {
    title: string;
    category: ReaderWorkCategory;
    authorName: string;
    authorCity?: string;
    authorEmail?: string;
    authorBio?: string;
    content: string;
    imageDataUrl?: string;
    responsibilityAccepted: boolean;
  }) =>
    requestJson<ReaderWork>('/api/reader-works', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  recordReaderWorkView: (id: string) =>
    requestJson<{ views: number }>(`/api/reader-works/${encodeURIComponent(id)}/view`, {
      method: 'POST',
    }),

  likeReaderWork: (id: string) =>
    requestJson<{ likes: number }>(`/api/reader-works/${encodeURIComponent(id)}/like`, {
      method: 'POST',
    }),

  getAllReaderWorksAdmin: () => requestJson<ReaderWork[]>('/api/reader-works/admin'),

  updateReaderWorkStatus: (id: string, status: 'published' | 'pending') =>
    requestJson<ReaderWork>(`/api/reader-works/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      body: JSON.stringify({ status }),
    }),

  deleteReaderWork: (id: string) =>
    requestJson<{ deleted: boolean }>(`/api/reader-works/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    }),

  getAnalytics: () => requestJson<AnalyticsResponse>('/api/analytics'),

  syncWordPress: (sourceUrl?: string) =>
    requestJson<SyncReport>('/api/sync-wordpress', {
      method: 'POST',
      body: JSON.stringify({ sourceUrl }),
    }),

  importWxr: (xmlContent: string) =>
    requestJson<{ importedPosts: number; importedPages: number; totalPostsNow: number }>('/api/import-wxr', {
      method: 'POST',
      body: JSON.stringify({ xmlContent }),
    }),

  getSultengWeather: () =>
    requestJson<import('../types').SultengWeatherResponse>('/api/sulteng-weather'),

  getSeoAudit: () =>
    requestJson<import('../types').SeoAuditResponse>('/api/seo-audit'),

  autoFixSeo: () =>
    requestJson<{ updatedCount: number; totalPosts: number }>('/api/seo/auto-fix', {
      method: 'POST',
    }),

  getAuthStatus: () => requestJson<AuthStatusResponse>('/api/auth/status'),

  setupFirstAdmin: (payload: { username: string; displayName: string; email?: string; password: string }) =>
    requestJson<{ token: string; expiresAt: number; user: AdminUser }>('/api/auth/setup', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  login: (payload: { username: string; password: string }) =>
    requestJson<{ token: string; expiresAt: number; user: AdminUser }>('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  logout: () => requestJson<{ ok: boolean }>('/api/auth/logout', { method: 'POST' }),

  changePassword: (payload: { currentPassword: string; newPassword: string }) =>
    requestJson<{ ok: boolean; user?: AdminUser }>('/api/auth/change-password', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  getAdminUsers: () => requestJson<AdminUser[]>('/api/admin/users'),

  createAdminUser: (payload: {
    username: string;
    displayName: string;
    email?: string;
    role: AdminRole;
    password: string;
  }) =>
    requestJson<AdminUser>('/api/admin/users', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  updateAdminUser: (
    id: string,
    payload: { displayName?: string; email?: string; role?: AdminRole; active?: boolean; newPassword?: string }
  ) =>
    requestJson<AdminUser>(`/api/admin/users/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),

  deleteAdminUser: (id: string) =>
    requestJson<{ deleted: boolean }>(`/api/admin/users/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    }),

  getAuditLogs: () => requestJson<AuditLogEntry[]>('/api/admin/audit-logs'),

  getScraperPresets: () => requestJson<{ presets: ScraperPreset[] }>('/api/scraper/presets'),

  fetchScraperFeed: (payload: { feedUrl: string; limit?: number }) =>
    requestJson<{ sourceName: string; feedTitle: string; feedUrl: string; items: ScrapedFeedItem[] }>(
      '/api/scraper/fetch-feed',
      {
        method: 'POST',
        body: JSON.stringify(payload),
      }
    ),

  fetchScraperArticle: (payload: {
    url: string;
    sourceName?: string;
    title?: string;
    excerpt?: string;
    imageUrl?: string;
    pubDate?: string;
  }) =>
    requestJson<ScrapedArticleResult>('/api/scraper/fetch-article', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  importScrapedArticle: (payload: {
    title: string;
    excerpt: string;
    plainContent: string;
    featuredImage?: string;
    sourceName: string;
    sourceUrl: string;
    publishedAt?: string;
    category?: string;
    status?: 'draft' | 'published';
    imageFrame?: boolean;
  }) =>
    requestJson<Article>('/api/scraper/import', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  getScraperAutoConfig: () => requestJson<ScraperAutoStatusResponse>('/api/scraper/auto-config'),

  updateScraperAutoConfig: (payload: Partial<Pick<ScraperAutoConfig, 'enabled' | 'intervalMinutes' | 'maxPerFeedPerRun' | 'autoPublish' | 'autoFrame' | 'presetIds'>>) =>
    requestJson<ScraperAutoStatusResponse>('/api/scraper/auto-config', {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),

  runScraperAutoNow: () =>
    requestJson<ScraperAutoRunResponse>('/api/scraper/auto-run', {
      method: 'POST',
    }),

  getShareSettings: () => requestJson<ShareSettings>('/api/share-settings'),

  updateShareSettings: (payload: Partial<ShareSettings>) =>
    requestJson<ShareSettings>('/api/share-settings', {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),
};
