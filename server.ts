import express from 'express';
import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import { fileURLToPath } from 'url';
import dotenv from 'dotenv';
import { createServer as createViteServer } from 'vite';
import { simpleTextToCleanHtml } from './src/lib/articleFormat.ts';
import {
  DEFAULT_AUTO_SCRAPER_PRESET_IDS,
  SCRAPER_PRESETS,
  classifyArticleCategory,
  fetchRssFeed,
  sanitizePublicHttpUrl,
  scrapeArticleUrl,
} from './scraper.ts';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const DATA_DIR = path.join(__dirname, 'data');
const DB_FILE = path.join(DATA_DIR, 'bergulir-db.json');
const READER_UPLOADS_DIR = path.resolve(DATA_DIR, 'uploads', 'reader-works');
const MAX_READER_IMAGE_BYTES = 4 * 1024 * 1024;
const READER_UPLOAD_FILENAME_RE = /^rw-\d+-[a-f0-9]{12}\.(jpg|png|webp|gif)$/;
const READER_UPLOAD_URL_PREFIX = '/api/uploads/reader-works/';

const SULTENG_REGION_CATEGORIES = [
  { name: 'Kota Palu', slug: 'kota-palu', description: 'Berita terkini Kota Palu, ibu kota Provinsi Sulawesi Tengah.' },
  { name: 'Banggai', slug: 'banggai', description: 'Kabar pembangunan, pemerintahan, dan masyarakat Kabupaten Banggai.' },
  { name: 'Banggai Kepulauan', slug: 'banggai-kepulauan', description: 'Informasi dan peristiwa terbaru dari Kabupaten Banggai Kepulauan.' },
  { name: 'Banggai Laut', slug: 'banggai-laut', description: 'Liputan daerah dan kemasyarakatan Kabupaten Banggai Laut.' },
  { name: 'Buol', slug: 'buol', description: 'Berita pemerintahan, sosial, dan ekonomi Kabupaten Buol.' },
  { name: 'Donggala', slug: 'donggala', description: 'Kabar terbaru pesisir, pariwisata, dan publik Kabupaten Donggala.' },
  { name: 'Morowali', slug: 'morowali', description: 'Berita industri, ekonomi, dan dinamika masyarakat Kabupaten Morowali.' },
  { name: 'Morowali Utara', slug: 'morowali-utara', description: 'Informasi terkini pemerintahan dan warga Kabupaten Morowali Utara.' },
  { name: 'Parigi Moutong', slug: 'parigi-moutong', description: 'Liputan berita terbaru dari Kabupaten Parigi Moutong.' },
  { name: 'Poso', slug: 'poso', description: 'Kabar terbaru, budaya, dan pemerintahan Kabupaten Poso.' },
  { name: 'Sigi', slug: 'sigi', description: 'Berita pertanian, sosial, dan pemerintahan Kabupaten Sigi.' },
  { name: 'Tojo Una-Una', slug: 'tojo-una-una', description: 'Berita utama, pemerintahan, dan warga Kabupaten Tojo Una-Una (Ampana).' },
  { name: 'Tolitoli', slug: 'tolitoli', description: 'Informasi dan liputan masyarakat terbaru dari Kabupaten Tolitoli.' },
];

interface TaxonomyItem {
  id: number;
  name: string;
  slug: string;
  count?: number;
  description?: string;
}

interface ArticleRecord {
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
  seo: {
    title: string;
    description: string;
    canonical: string;
    ogImage: string;
  };
  source: 'wordpress-migration' | 'node-cms' | 'wxr-import';
}

interface StaticPageRecord {
  id: string;
  slug: string;
  title: string;
  content: string;
  modified: string;
}

interface CommentRecord {
  id: string;
  postId: string;
  postTitle?: string;
  authorName: string;
  authorEmail?: string;
  content: string;
  createdAt: string;
  status: 'approved' | 'pending';
}

interface SubscriberRecord {
  id: string;
  email: string;
  name: string;
  plan: 'free' | 'plus';
  createdAt: string;
}

interface AdNetworkSettingsRecord {
  adsenseEnabled: boolean;
  adsensePublisherId: string;
  autoAdsEnabled: boolean;
  hideForMembers: boolean;
  showPlaceholders: boolean;
  headerScript: string;
  adsTxt: string;
}

interface AdRecord {
  id: string;
  name: string;
  slot: string;
  active: boolean;
  adType?: 'direct' | 'adsense' | 'network';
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

const DEFAULT_AD_SETTINGS: AdNetworkSettingsRecord = {
  adsenseEnabled: false,
  adsensePublisherId: '',
  autoAdsEnabled: true,
  hideForMembers: true,
  showPlaceholders: false,
  headerScript: '',
  adsTxt: '# Tambahkan baris verifikasi Google AdSense atau jaringan iklan lain di sini.\n# Contoh:\n# google.com, pub-0000000000000000, DIRECT, f08c47fec0942fa0\n',
};

interface ShareSettingsRecord {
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

const DEFAULT_SHARE_SETTINGS: ShareSettingsRecord = {
  headerText: '🔴 *BERITA TERKINI | BERGULIR.COM*',
  template:
    '{header}\n\n*{title}*\n\n{excerpt}\n\n🏷️ Rubrik: {category}{source_line}\n{cta}\n{url}\n\n{hashtags}\n_{footer}_',
  ctaText: '👉 Baca selengkapnya di:',
  footerText: 'Bergulir.com — Fakta yang Terus Bergulir',
  defaultHashtags: '#BergulirCom #SulawesiTengah #BeritaTerkini',
  includeExcerpt: true,
  includeSource: true,
  includeHashtags: true,
  excerptMaxLength: 160,
};

const ADSENSE_CLIENT_RE = /^ca-pub-\d{10,20}$/;
const ADSENSE_SLOT_RE = /^\d{5,20}$/;
const SAFE_DATA_IMAGE_RE = /^data:image\/(png|jpeg|jpg|webp|gif);base64,[A-Za-z0-9+/=]+$/i;

function sanitizeAdTargetUrl(raw: unknown): string {
  const val = String(raw || '').trim().slice(0, 500);
  if (!val) return '#iklan';
  if (val.startsWith('#') || (val.startsWith('/') && !val.startsWith('//'))) return val;
  try {
    const parsed = new URL(val);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') return parsed.toString();
  } catch {
    return '#iklan';
  }
  return '#iklan';
}

function sanitizeAdImageUrl(raw: unknown): string {
  const val = String(raw || '').trim();
  if (!val) return '';
  if (SAFE_DATA_IMAGE_RE.test(val) && val.length <= 2_800_000) return val;
  if (val.startsWith('/') && !val.startsWith('//')) return val.slice(0, 500);
  try {
    const parsed = new URL(val);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') return parsed.toString().slice(0, 500);
  } catch {
    return '';
  }
  return '';
}

function normalizeAdFormat(raw: unknown): AdRecord['adFormat'] {
  const val = String(raw || 'auto').toLowerCase();
  if (val === 'fluid' || val === 'rectangle' || val === 'horizontal' || val === 'vertical') return val;
  return 'auto';
}

function normalizeAdType(raw: unknown): AdRecord['adType'] {
  const val = String(raw || 'direct').toLowerCase();
  if (val === 'adsense' || val === 'network') return val;
  return 'direct';
}

interface AdInquiryRecord {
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

interface PollRecord {
  id: string;
  question: string;
  active: boolean;
  options: Array<{ id: string; label: string; votes: number }>;
}

interface TipRecord {
  id: string;
  name: string;
  email: string;
  subject: string;
  message: string;
  createdAt: string;
}

type ReaderWorkCategory = 'Puisi' | 'Cerpen' | 'Esai & Opini' | 'Catatan Perjalanan' | 'Karya Lain';

interface ReaderWorkRecord {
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

const VALID_READER_WORK_CATEGORIES: ReaderWorkCategory[] = [
  'Puisi',
  'Cerpen',
  'Esai & Opini',
  'Catatan Perjalanan',
  'Karya Lain',
];

const readerWorkRateLimiter = new Map<string, number[]>();
const READER_WORK_WINDOW_MS = 10 * 60 * 1000;
const READER_WORK_MAX_PER_WINDOW = 5;

interface ScraperAutoConfigRecord {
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

const DEFAULT_SCRAPER_AUTO_CONFIG: ScraperAutoConfigRecord = {
  enabled: true,
  intervalMinutes: 15,
  maxPerFeedPerRun: 2,
  autoPublish: true,
  autoFrame: true,
  presetIds: DEFAULT_AUTO_SCRAPER_PRESET_IDS.slice(),
  lastRunStatus: 'idle',
  lastRunSummary: 'Menunggu jadwal pemindaian otomatis pertama.',
  totalAutoImported: 0,
};

const VALID_PRESET_ID_SET = new Set(SCRAPER_PRESETS.map((p) => p.id));

interface DatabaseSchema {
  meta: {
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
    adSettings?: AdNetworkSettingsRecord;
    shareSettings?: ShareSettingsRecord;
    scraperAuto?: ScraperAutoConfigRecord;
  };
  posts: ArticleRecord[];
  categories: TaxonomyItem[];
  tags: TaxonomyItem[];
  pages: StaticPageRecord[];
  comments: CommentRecord[];
  subscribers: SubscriberRecord[];
  bookmarks?: string[];
  members?: unknown[];
  ads: AdRecord[];
  adInquiries?: AdInquiryRecord[];
  polls: PollRecord[];
  tips?: TipRecord[];
  readerWorks?: ReaderWorkRecord[];
  adminUsers?: AdminUserRecord[];
  auditLogs?: AuditLogRecord[];
}

type AdminRole = 'super_admin' | 'editor' | 'writer' | 'ad_manager';

interface AdminUserRecord {
  id: string;
  username: string;
  displayName: string;
  email: string;
  role: AdminRole;
  active: boolean;
  mustChangePassword?: boolean;
  passwordHash: string;
  createdAt: string;
  lastLoginAt?: string;
}

interface PublicAdminUser {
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

interface AuditLogRecord {
  id: string;
  action: string;
  actor: string;
  role: string;
  target?: string;
  detail?: string;
  ip?: string;
  createdAt: string;
}

interface SessionRecord {
  userId: string;
  username: string;
  displayName: string;
  email: string;
  role: AdminRole;
  expiresAt: number;
}

const VALID_ROLES: AdminRole[] = ['super_admin', 'editor', 'writer', 'ad_manager'];
const USERNAME_RE = /^[a-z0-9._-]{4,32}$/;
const SESSION_TTL_MS = 8 * 60 * 60 * 1000;
const MAX_LOGIN_ATTEMPTS = 5;
const LOCKOUT_MS = 15 * 60 * 1000;

const activeSessions = new Map<string, SessionRecord>();
const loginAttempts = new Map<string, { count: number; lockedUntil: number }>();

function hashToken(rawToken: string): string {
  return crypto.createHash('sha256').update(rawToken).digest('hex');
}

function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

function verifyPassword(password: string, storedHash: string): boolean {
  const parts = storedHash.split(':');
  if (parts.length !== 2) return false;
  const [salt, expectedHex] = parts;
  if (!salt || !expectedHex) return false;
  try {
    const actual = crypto.scryptSync(password, salt, 64);
    const expected = Buffer.from(expectedHex, 'hex');
    if (actual.length !== expected.length) return false;
    return crypto.timingSafeEqual(actual, expected);
  } catch {
    return false;
  }
}

function timingSafeTextEqual(a: string, b: string): boolean {
  const bufA = Buffer.from(hashToken(a), 'hex');
  const bufB = Buffer.from(hashToken(b), 'hex');
  return bufA.length === bufB.length && crypto.timingSafeEqual(bufA, bufB);
}

function validatePasswordStrength(password: string): string | null {
  if (password.length < 10) return 'Password minimal 10 karakter.';
  if (!/[a-z]/.test(password)) return 'Password harus mengandung huruf kecil.';
  if (!/[A-Z]/.test(password)) return 'Password harus mengandung huruf besar.';
  if (!/[0-9]/.test(password)) return 'Password harus mengandung angka.';
  if (!/[^A-Za-z0-9]/.test(password)) return 'Password harus mengandung simbol (mis. !@#$%^&*).';
  return null;
}

function toPublicUser(u: AdminUserRecord): PublicAdminUser {
  return {
    id: u.id,
    username: u.username,
    displayName: u.displayName,
    email: u.email,
    role: u.role,
    active: u.active,
    mustChangePassword: Boolean(u.mustChangePassword),
    createdAt: u.createdAt,
    lastLoginAt: u.lastLoginAt,
  };
}

function getClientIp(req: express.Request): string {
  const fwd = req.headers['x-forwarded-for'];
  if (typeof fwd === 'string' && fwd.trim()) return fwd.split(',')[0].trim();
  return req.socket?.remoteAddress || 'unknown';
}

function extractBearerToken(req: express.Request): string | null {
  const header = req.headers.authorization;
  if (!header || !header.startsWith('Bearer ')) return null;
  const token = header.slice(7).trim();
  return token || null;
}

function getSessionFromRequest(req: express.Request): SessionRecord | null {
  const token = extractBearerToken(req);
  if (!token) return null;
  const key = hashToken(token);
  const sess = activeSessions.get(key);
  if (!sess) return null;
  if (Date.now() > sess.expiresAt) {
    activeSessions.delete(key);
    return null;
  }
  // Ensure DB user is still active (unless env super admin)
  if (sess.userId !== 'env-super-admin') {
    const u = (db.adminUsers || []).find((x) => x.id === sess.userId);
    if (!u || !u.active) {
      activeSessions.delete(key);
      return null;
    }
    sess.role = u.role;
    sess.displayName = u.displayName;
    sess.email = u.email;
  }
  return sess;
}

function createSession(user: PublicAdminUser): { token: string; expiresAt: number } {
  const rawToken = crypto.randomBytes(32).toString('hex');
  const expiresAt = Date.now() + SESSION_TTL_MS;
  activeSessions.set(hashToken(rawToken), {
    userId: user.id,
    username: user.username,
    displayName: user.displayName,
    email: user.email,
    role: user.role,
    expiresAt,
  });
  return { token: rawToken, expiresAt };
}

function appendAudit(
  action: string,
  actor: string,
  role: string,
  extra?: { target?: string; detail?: string; ip?: string }
): void {
  if (!Array.isArray(db.auditLogs)) db.auditLogs = [];
  db.auditLogs.unshift({
    id: `log-${Date.now()}-${crypto.randomBytes(3).toString('hex')}`,
    action: action.slice(0, 80),
    actor: actor.slice(0, 60),
    role: role.slice(0, 30),
    target: extra?.target?.slice(0, 120),
    detail: extra?.detail?.slice(0, 220),
    ip: extra?.ip?.slice(0, 60),
    createdAt: new Date().toISOString(),
  });
  if (db.auditLogs.length > 200) {
    db.auditLogs = db.auditLogs.slice(0, 200);
  }
}

function hasEnvAdmin(): boolean {
  return Boolean(process.env.ADMIN_USERNAME?.trim() && process.env.ADMIN_PASSWORD?.trim());
}

function requireAuth(req: express.Request, res: express.Response, next: express.NextFunction): void {
  const sess = getSessionFromRequest(req);
  if (!sess) {
    res.status(401).json({ error: 'Sesi admin tidak valid atau telah berakhir. Silakan login kembali.' });
    return;
  }
  (req as express.Request & { adminSession?: SessionRecord }).adminSession = sess;
  next();
}

function requireRole(...roles: AdminRole[]) {
  return (req: express.Request, res: express.Response, next: express.NextFunction): void => {
    const sess = getSessionFromRequest(req);
    if (!sess) {
      res.status(401).json({ error: 'Sesi admin tidak valid atau telah berakhir. Silakan login kembali.' });
      return;
    }
    if (!roles.includes(sess.role)) {
      res.status(403).json({ error: 'Akses ditolak: peran akun Anda tidak memiliki izin untuk tindakan ini.' });
      return;
    }
    if (sess.userId !== 'env-super-admin') {
      const record = (db.adminUsers || []).find((u) => u.id === sess.userId);
      if (record?.mustChangePassword) {
        res.status(403).json({ error: 'Demi keamanan, silakan ganti password sementara Anda terlebih dahulu.' });
        return;
      }
    }
    (req as express.Request & { adminSession?: SessionRecord }).adminSession = sess;
    next();
  };
}

function getActor(req: express.Request): SessionRecord {
  return (req as express.Request & { adminSession?: SessionRecord }).adminSession!;
}

function loadDatabase(): DatabaseSchema {
  if (!fs.existsSync(DB_FILE)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
    const empty: DatabaseSchema = {
      meta: {
        siteName: 'Bergulir.com',
        tagline: 'Fakta yang terus bergulir',
        sourceUrl: 'https://bergulir.com',
        migratedAt: new Date().toISOString(),
        totalPostsMigrated: 0,
        totalCategoriesMigrated: 0,
        totalTagsMigrated: 0,
        totalPagesMigrated: 0,
        lastSyncedAt: new Date().toISOString(),
        paywallEnabled: true,
      },
      posts: [],
      categories: [],
      tags: [],
      pages: [],
      comments: [],
      subscribers: [],
      ads: [],
      adInquiries: [],
      polls: [],
      tips: [],
    };
    saveDatabase(empty);
    return empty;
  }
  const raw = fs.readFileSync(DB_FILE, 'utf8');
  const parsed = JSON.parse(raw) as DatabaseSchema;
  if (!Array.isArray(parsed.tips)) parsed.tips = [];
  if (!Array.isArray(parsed.readerWorks)) parsed.readerWorks = [];
  if (!Array.isArray(parsed.adInquiries)) parsed.adInquiries = [];
  if (!Array.isArray(parsed.ads)) parsed.ads = [];
  if (!Array.isArray(parsed.adminUsers)) parsed.adminUsers = [];
  if (!Array.isArray(parsed.auditLogs)) parsed.auditLogs = [];
  const SLOT_DEFAULT_PRICES: Record<string, string> = {
    header_leaderboard: 'Rp 150.000 / bulan',
    sticky_bottom: 'Rp 125.000 / bulan',
    in_feed_banner: 'Rp 100.000 / bulan',
    in_article_top: 'Rp 100.000 / bulan',
    sidebar_mpu: 'Rp 75.000 / bulan',
    in_article_mid: 'Rp 75.000 / bulan',
    footer_banner: 'Rp 60.000 / bulan',
  };
  const LEGACY_DEFAULT_PRICES = new Set([
    'Rp 3.500.000 / bulan',
    'Rp 1.750.000 / bulan',
    'Rp 2.250.000 / bulan',
    'Rp 2.500.000 / bulan',
    'Rp 2.500.000 / tayang',
    'Rp 150.000 / bulan',
  ]);
  // Normalize existing ad slots with default rate-card specs
  let adPricesUpdated = false;
  parsed.ads = parsed.ads.map((ad) => {
    const slotPrice = SLOT_DEFAULT_PRICES[ad.slot] || 'Rp 100.000 / bulan';
    const nextPrice = !ad.priceLabel || LEGACY_DEFAULT_PRICES.has(ad.priceLabel.trim())
      ? slotPrice
      : ad.priceLabel;
    if (nextPrice !== ad.priceLabel) adPricesUpdated = true;
    return {
      ...ad,
      sizeLabel:
        ad.sizeLabel ||
        (ad.slot === 'header_leaderboard'
          ? '970 × 120 px (Desktop) / 320 × 100 px (Mobile)'
          : ad.slot === 'sidebar_mpu'
          ? '300 × 250 px'
          : ad.slot === 'in_feed_banner'
          ? '728 × 90 px'
          : 'Responsif 16:9'),
      priceLabel: nextPrice,
      adType: normalizeAdType(ad.adType),
      impressions: ad.impressions ?? 0,
      clicks: ad.clicks ?? 0,
    };
  });
  if (parsed.meta.paywallEnabled === undefined) parsed.meta.paywallEnabled = true;
  parsed.meta.adSettings = {
    ...DEFAULT_AD_SETTINGS,
    ...(parsed.meta.adSettings || {}),
  };
  const rawShare = parsed.meta.shareSettings;
  parsed.meta.shareSettings = {
    ...DEFAULT_SHARE_SETTINGS,
    ...(rawShare || {}),
    excerptMaxLength: Math.min(
      320,
      Math.max(60, Number(rawShare?.excerptMaxLength ?? DEFAULT_SHARE_SETTINGS.excerptMaxLength) || 160)
    ),
  };

  let schemaSeeded = false;
  const rawAuto = parsed.meta.scraperAuto;
  const normalizedPresetIds = Array.isArray(rawAuto?.presetIds)
    ? rawAuto.presetIds.filter((id) => typeof id === 'string' && VALID_PRESET_ID_SET.has(id))
    : [];
  const upgradedPresetIds = normalizedPresetIds.slice();
  const hasNewTopicPresets = upgradedPresetIds.some((id) =>
    ['antara-olahraga', 'antara-otomotif', 'republika-pendidikan', 'antara-metro'].includes(id)
  );
  if (upgradedPresetIds.length === 0) {
    upgradedPresetIds.push(...DEFAULT_AUTO_SCRAPER_PRESET_IDS);
  } else if (!hasNewTopicPresets) {
    for (const defId of DEFAULT_AUTO_SCRAPER_PRESET_IDS) {
      if (!upgradedPresetIds.includes(defId)) upgradedPresetIds.push(defId);
    }
    schemaSeeded = true;
  }
  const nextScraperAuto: ScraperAutoConfigRecord = {
    ...DEFAULT_SCRAPER_AUTO_CONFIG,
    ...(rawAuto || {}),
    intervalMinutes: Math.min(120, Math.max(5, Number(rawAuto?.intervalMinutes ?? DEFAULT_SCRAPER_AUTO_CONFIG.intervalMinutes) || 15)),
    maxPerFeedPerRun: Math.min(5, Math.max(1, Number(rawAuto?.maxPerFeedPerRun ?? DEFAULT_SCRAPER_AUTO_CONFIG.maxPerFeedPerRun) || 2)),
    presetIds: upgradedPresetIds,
    totalAutoImported: Number(rawAuto?.totalAutoImported || 0),
  };
  if (!rawAuto) schemaSeeded = true;
  parsed.meta.scraperAuto = nextScraperAuto;

  // Ensure dedicated national/global, core topic, and all 13 Sulawesi Tengah regional categories exist
  if (!Array.isArray(parsed.categories)) parsed.categories = [];
  const requiredCategories = [
    {
      name: 'Nasional',
      slug: 'nasional',
      description: 'Berita nasional penting yang berdampak bagi masyarakat Sulawesi Tengah.',
    },
    {
      name: 'Dunia',
      slug: 'dunia',
      description: 'Berita internasional, diplomasi, dan dinamika geopolitik dunia terkini.',
    },
    {
      name: 'Teknologi',
      slug: 'teknologi',
      description: 'Inovasi teknologi, kecerdasan buatan, gawai, internet, dan transformasi digital.',
    },
    {
      name: 'Olahraga',
      slug: 'olahraga',
      description: 'Kabar olahraga nasional, internasional, sepak bola, dan prestasi atlet.',
    },
    {
      name: 'Otomotif',
      slug: 'otomotif',
      description: 'Informasi mobil, sepeda motor, kendaraan listrik, dan tren industri otomotif.',
    },
    {
      name: 'Pendidikan',
      slug: 'pendidikan',
      description: 'Berita sekolah, kampus, beasiswa, kurikulum, dan kebijakan pendidikan.',
    },
    {
      name: 'Hukum & Kriminal',
      slug: 'hukum-kriminal',
      description: 'Peristiwa hukum, peradilan, kebijakan regulasi, dan keamanan masyarakat.',
    },
    {
      name: 'Hukum',
      slug: 'hukum',
      description: 'Berita peradilan, regulasi, hak warga, dan proses penegakan hukum.',
    },
    {
      name: 'Kriminal',
      slug: 'kriminal',
      description: 'Laporan peristiwa kriminalitas, penanganan kepolisian, dan keamanan publik.',
    },
    {
      name: 'Politik',
      slug: 'politik',
      description: 'Dinamika politik nasional dan daerah, parlemen, partai, serta pemilu.',
    },
    {
      name: 'Pemerintahan',
      slug: 'pemerintahan',
      description: 'Kebijakan publik, birokrasi, pelayanan warga, dan aparatur negara.',
    },
    {
      name: 'Ekonomi & Wisata',
      slug: 'ekonomi-wisata',
      description: 'Kabar ekonomi, bisnis, perbankan, investasi, UMKM, dan pariwisata.',
    },
    {
      name: 'Megapolitan',
      slug: 'megapolitan',
      description: 'Berita perkotaan, transportasi publik, dan dinamika wilayah metropolitan.',
    },
    ...SULTENG_REGION_CATEGORIES,
  ];
  for (const reqCat of requiredCategories) {
    if (!parsed.categories.some((c) => c.slug === reqCat.slug)) {
      const nextId = parsed.categories.reduce((m, c) => Math.max(m, Number(c.id || 0)), 112) + 1;
      parsed.categories.push({
        id: nextId,
        name: reqCat.name,
        slug: reqCat.slug,
        description: reqCat.description,
        count: 0,
      });
      schemaSeeded = true;
    }
  }

  // Replace leftover demo template pages (e.g. wpberita / Liputan6) and incomplete guidelines with official Bergulir.com pages
  const nowIso = new Date().toISOString();
  const officialPages: Record<string, { id: string; title: string; content: string; shouldReplace: (p?: StaticPageRecord) => boolean }> = {
    'pedoman-media-siber': {
      id: '38',
      title: 'Pedoman Media Siber',
      shouldReplace: (p) => !p || (p.content || '').length < 1500,
      content: `<p>Kemerdekaan berpendapat, kemerdekaan berekspresi, dan kemerdekaan pers adalah hak asasi manusia yang dilindungi Pancasila, Undang-Undang Dasar 1945, dan Deklarasi Universal Hak Asasi Manusia PBB. Keberadaan media siber <strong>Bergulir.com</strong> di Indonesia merupakan bagian dari kemerdekaan berpendapat dan kemerdekaan pers yang dilaksanakan secara bertanggung jawab sesuai Undang-Undang Nomor 40 Tahun 1999 tentang Pers dan Kode Etik Jurnalistik.</p>
<h2>1. Ruang Lingkup</h2>
<p>Media siber adalah segala bentuk media yang menggunakan wahana internet dan melaksanakan kegiatan jurnalistik serta memenuhi persyaratan Undang-Undang Pers dan Standar Perusahaan Pers yang ditetapkan Dewan Pers. Isi Buatan Pengguna (<em>User Generated Content</em>) mencakup komentar pembaca, tulisan opini, dan kiriman informasi masyarakat.</p>
<h2>2. Verifikasi dan Keberimbangan Berita</h2>
<p>Pada prinsipnya setiap berita wajib melalui verifikasi. Berita yang dapat merugikan pihak lain memerlukan verifikasi pada berita yang sama untuk memenuhi prinsip akurasi dan keberimbangan. Pengecualian verifikasi hanya berlaku untuk informasi yang benar-benar mendesak bagi kepentingan publik dengan menyebutkan secara jelas bahwa berita tersebut masih memerlukan verifikasi lebih lanjut.</p>
<h2>3. Isi Buatan Pengguna (User Generated Content)</h2>
<p>Bergulir.com mencantumkan syarat dan ketentuan bagi pembaca yang menyampaikan komentar atau kiriman berita agar tidak memuat isi bohong, fitnah, sadis, cabul, ujaran kebencian, SARA, atau melanggar hak cipta. Redaksi berhak menyunting atau menghapus konten buatan pengguna yang melanggar ketentuan tersebut.</p>
<h2>4. Ralat, Koreksi, dan Hak Jawab</h2>
<p>Ralat, koreksi, dan hak jawab mengacu pada Undang-Undang Pers, Kode Etik Jurnalistik, dan Pedoman Hak Jawab Dewan Pers. Ralat dan koreksi wajib ditautkan pada berita yang diralat disertai waktu pemutakhiran data. Permohonan hak jawab dapat dikirimkan ke <strong>redaksibergulircom@gmail.com</strong>.</p>
<h2>5. Pencabutan Berita</h2>
<p>Berita yang sudah dipublikasikan tidak dapat dicabut karena alasan penyensoran dari pihak luar redaksi, kecuali terkait masalah SARA, kesusilaan, masa depan anak, pengalaman traumatik korban, atau pertimbangan khusus lain dari Dewan Pers, disertai penjelasan terbuka mengenai alasan pencabutan.</p>
<h2>6. Iklan</h2>
<p>Bergulir.com membedakan secara tegas antara produk berita dan iklan (advertorial/konten berbayar). Setiap materi iklan atau kerja sama komersial diberi label penanda yang jelas.</p>
<h2>7. Hak Cipta</h2>
<p>Redaksi menghormati hak cipta sebagaimana diatur dalam peraturan perundang-undangan. Berita kurasi atau rilis resmi wajib mencantumkan sumber asli secara jelas.</p>`,
    },
    'kode-etik': {
      id: '36',
      title: 'Kode Etik Jurnalistik',
      shouldReplace: (p) => !p || (p.content || '').length < 1500,
      content: `<p>Kemerdekaan berpendapat, berekspresi, dan pers adalah hak asasi manusia yang dilindungi Pancasila, Undang-Undang Dasar 1945, dan Deklarasi Universal Hak Asasi Manusia PBB. Dalam menjalankan tugas jurnalistik, seluruh wartawan dan redaksi <strong>Bergulir.com</strong> berpegang teguh pada <strong>Kode Etik Jurnalistik (KEJ)</strong> yang ditetapkan Dewan Pers:</p>
<ol>
  <li><strong>Independen dan Berimbang:</strong> Wartawan Indonesia bersikap independen, menghasilkan berita yang akurat, berimbang, dan tidak beritikad buruk.</li>
  <li><strong>Profesionalisme:</strong> Wartawan menempuh cara-cara yang profesional dalam melaksanakan tugas jurnalistik, termasuk menunjukkan identitas diri kepada narasumber dan menghormati hak privasi.</li>
  <li><strong>Uji Informasi:</strong> Wartawan selalu menguji informasi, memberitakan secara berimbang, tidak mencampurkan fakta dan opini yang menghakimi, serta menerapkan asas praduga tak bersalah.</li>
  <li><strong>Anti-Plagiarisme dan Hoaks:</strong> Wartawan tidak membuat berita bohong, fitnah, sadis, dan cabul.</li>
  <li><strong>Perlindungan Identitas Korban dan Anak:</strong> Wartawan tidak menyebutkan dan menyiarkan identitas korban kejahatan susila serta tidak menyebutkan identitas anak yang menjadi pelaku kejahatan.</li>
  <li><strong>Integritas Profesi:</strong> Wartawan tidak menyalahgunakan profesi dan tidak menerima suap.</li>
  <li><strong>Hak Tolak dan Embargo:</strong> Wartawan memiliki hak tolak untuk melindungi narasumber yang tidak bersedia diketahui identitasnya, menghargai ketentuan embargo, informasi latar belakang, dan off the record.</li>
  <li><strong>Anti-Diskriminasi:</strong> Wartawan tidak menulis atau menyiarkan berita berdasarkan prasangka atau diskriminasi atas dasar suku, ras, warna kulit, agama, jenis kelamin, dan bahasa.</li>
  <li><strong>Penghormatan Privasi:</strong> Wartawan menghormati hak narasumber tentang kehidupan pribadinya, kecuali untuk kepentingan publik.</li>
  <li><strong>Ralat dan Hak Jawab:</strong> Wartawan segera mencabut, meralat, dan memperbaiki berita yang keliru serta tidak akurat disertai permintaan maaf kepada pembaca, pendengar, atau pemirsa.</li>
  <li><strong>Pelayanan Hak Jawab:</strong> Wartawan melayani hak jawab dan hak koreksi secara proporsional.</li>
</ol>
<p>Pengaduan terkait pelanggaran kode etik atau permintaan hak jawab dapat disampaikan melalui email resmi redaksi: <strong>redaksibergulircom@gmail.com</strong>.</p>`,
    },
    'privacy-policy-2': {
      id: '213',
      title: 'Privacy Policy',
      shouldReplace: (p) => !p || /wpberita|demo\.idtheme/i.test(p.content || ''),
      content: `<p>Kebijakan Privasi (<em>Privacy Policy</em>) ini menjelaskan bagaimana <strong>Bergulir.com</strong> mengumpulkan, menggunakan, menyimpan, dan melindungi informasi pribadi pengunjung ketika mengakses situs web dan layanan digital kami.</p>
<h2>1. Informasi yang Kami Kumpulkan</h2>
<ul>
  <li><strong>Data yang diberikan secara sukarela:</strong> Nama, alamat email, nomor kontak, atau pesan saat Anda mengirim komentar artikel, berlangganan newsletter, mengirim informasi berita/hak jawab, atau mengajukan pemesanan iklan.</li>
  <li><strong>Data teknis &amp; preferensi browser:</strong> Preferensi tampilan (mode terang/gelap), daftar artikel tersimpan, riwayat baca lokal, serta status partisipasi jajak pendapat yang disimpan di perangkat Anda (<em>localStorage</em>).</li>
  <li><strong>Data kunjungan anonim:</strong> Informasi jumlah tayangan halaman dan statistik agregat pembaca guna meningkatkan kualitas konten redaksi.</li>
</ul>
<h2>2. Penggunaan Informasi</h2>
<p>Informasi yang dikumpulkan digunakan untuk menyajikan berita dan layanan pembaca secara optimal, memoderasi komentar, menindaklanjuti kiriman berita atau hak jawab, mengirimkan newsletter bagi pelanggan terdaftar, serta menangani komunikasi kerja sama dan pemasangan iklan.</p>
<h2>3. Cookie dan Layanan Pihak Ketiga</h2>
<p>Bergulir.com dapat menggunakan cookie serta layanan pihak ketiga (seperti analitik trafik atau jaringan periklanan resmi seperti Google AdSense apabila diaktifkan) untuk menayangkan iklan yang relevan dan menjaga performa situs. Pengunjung dapat mengatur atau menonaktifkan cookie melalui pengaturan peramban masing-masing.</p>
<h2>4. Keamanan dan Perlindungan Data</h2>
<p>Kami menerapkan langkah pengamanan teknis dan operasional untuk melindungi data dari akses tidak sah, penyalahgunaan, maupun kebocoran. Kami tidak menjual atau menyewakan data pribadi pembaca kepada pihak ketiga.</p>
<h2>5. Tautan ke Situs Eksternal</h2>
<p>Artikel tertentu dapat memuat tautan ke sumber resmi atau media lain. Bergulir.com tidak bertanggung jawab atas kebijakan privasi atau konten yang berada pada situs eksternal tersebut.</p>
<h2>6. Perubahan Kebijakan &amp; Kontak</h2>
<p>Kebijakan ini dapat diperbarui sewaktu-waktu sesuai perkembangan layanan dan regulasi yang berlaku. Pertanyaan terkait data pribadi dapat dikirim ke <strong>redaksibergulircom@gmail.com</strong>.</p>`,
    },
    disclaimer: {
      id: '2',
      title: 'Disclaimer',
      shouldReplace: (p) => !p || /Liputan6\.com/i.test(p.content || ''),
      content: `<p>Informasi yang dimuat di <strong>Bergulir.com</strong> disediakan untuk tujuan informasi dan kepentingan publik. Redaksi senantiasa berupaya menyajikan berita secara akurat, cepat, berimbang, dan terverifikasi sesuai standar jurnalistik yang berlaku.</p>
<h2>1. Akurasi dan Pembaruan Informasi</h2>
<p>Meskipun redaksi berusaha menjaga ketepatan dan kemutakhiran informasi, perkembangan situasi di lapangan dapat berubah sewaktu-waktu. Apabila ditemukan kekeliruan data, pembaca dipersilakan menyampaikan koreksi atau hak jawab kepada redaksi untuk segera ditindaklanjuti.</p>
<h2>2. Tanggung Jawab Opini dan Komentar</h2>
<p>Seluruh opini, kiriman pembaca, dan komentar yang tayang merupakan tanggung jawab masing-masing penulis dan tidak selalu mencerminkan pandangan resmi redaksi Bergulir.com. Redaksi berhak menyunting atau menghapus materi yang melanggar hukum, SARA, atau norma kesusilaan.</p>
<h2>3. Berita Kurasi dan Tautan Eksternal</h2>
<p>Beberapa berita nasional atau referensi dapat merujuk atau mencantumkan tautan ke situs media dan instansi eksternal sebagai sumber asli. Bergulir.com mencantumkan sumber tersebut secara terbuka dan tidak mengendalikan perubahan konten pada situs pihak ketiga.</p>
<h2>4. Kontak Redaksi</h2>
<p>Untuk klarifikasi, koreksi, hak jawab, atau kerja sama, silakan hubungi kami melalui <strong>redaksibergulircom@gmail.com</strong>.</p>`,
    },
  };

  if (!Array.isArray(parsed.pages)) parsed.pages = [];
  let pagesUpdated = false;
  for (const [slug, spec] of Object.entries(officialPages)) {
    const idx = parsed.pages.findIndex((pg) => pg.slug === slug);
    const existing = idx >= 0 ? parsed.pages[idx] : undefined;
    if (spec.shouldReplace(existing)) {
      const nextPage: StaticPageRecord = {
        id: existing?.id || spec.id,
        slug,
        title: spec.title,
        content: spec.content,
        modified: nowIso,
      };
      if (idx >= 0) parsed.pages[idx] = nextPage;
      else parsed.pages.push(nextPage);
      pagesUpdated = true;
    }
  }
  if (pagesUpdated || schemaSeeded || adPricesUpdated) {
    saveDatabase(parsed);
  }

  return parsed;
}

function saveDatabase(db: DatabaseSchema): void {
  fs.mkdirSync(DATA_DIR, { recursive: true });
  const tmpFile = `${DB_FILE}.tmp`;
  fs.writeFileSync(tmpFile, JSON.stringify(db, null, 2), 'utf8');
  fs.renameSync(tmpFile, DB_FILE);
}

let db: DatabaseSchema = loadDatabase();

function decodeHtmlEntities(str = ''): string {
  return str
    .replace(/&#(\d+);/g, (_, dec) => String.fromCharCode(Number(dec)))
    .replace(/&#x([0-9a-fA-F]+);/g, (_, hex) => String.fromCharCode(parseInt(hex, 16)))
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#039;|&apos;/g, "'")
    .replace(/&nbsp;/g, ' ')
    .replace(/&hellip;/g, '…')
    .replace(/&ndash;/g, '–')
    .replace(/&mdash;/g, '—')
    .replace(/&lsquo;|&rsquo;/g, "'")
    .replace(/&ldquo;|&rdquo;/g, '"');
}

function stripTags(html = ''): string {
  return decodeHtmlEntities(html.replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim());
}

function sanitizeServerHtml(html = ''): string {
  return html
    .replace(/<script\b[^<]*(?:(?!<\/script>)<[^<]*)*<\/script>/gi, '')
    .replace(/<style\b[^<]*(?:(?!<\/style>)<[^<]*)*<\/style>/gi, '')
    .replace(/<iframe\b[^>]*>.*?<\/iframe>/gi, '')
    .replace(/<object\b[^>]*>.*?<\/object>/gi, '')
    .replace(/<embed\b[^>]*>/gi, '')
    .replace(/\son[a-z]+\s*=\s*"[^"]*"/gi, '')
    .replace(/\son[a-z]+\s*=\s*'[^']*'/gi, '')
    .replace(/\son[a-z]+\s*=\s*[^\s>]+/gi, '')
    .replace(/(href|src)\s*=\s*["']\s*javascript:[^"']*["']/gi, '$1="#"');
}

function calcWordCount(html = ''): number {
  return stripTags(html).split(/\s+/).filter(Boolean).length;
}

function calcReadTime(html = ''): number {
  return Math.max(1, Math.round(calcWordCount(html) / 200));
}

function makeSlug(text = ''): string {
  return text
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9\s-]/g, '')
    .trim()
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-')
    .slice(0, 90) || `artikel-${Date.now()}`;
}

function escapeXml(str = ''): string {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function escapeCsvCell(val: unknown): string {
  const str = String(val ?? '');
  if (/[",\n\r]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

function isSafeExternalWpUrl(rawUrl: string): URL | null {
  try {
    const parsed = new URL(rawUrl);
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') return null;
    const host = parsed.hostname.toLowerCase();
    if (
      host === 'localhost' ||
      host === '0.0.0.0' ||
      host.endsWith('.local') ||
      host.endsWith('.internal') ||
      host === '::1' ||
      /^127\./.test(host) ||
      /^10\./.test(host) ||
      /^192\.168\./.test(host) ||
      /^169\.254\./.test(host) ||
      /^172\.(1[6-9]|2\d|3[01])\./.test(host)
    ) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

function recomputeCategoryCounts(): void {
  const countMap = new Map<string, number>();
  for (const post of db.posts) {
    if (post.status !== 'published') continue;
    const seen = new Set<string>();
    for (const c of post.categories || []) {
      const slug = c.slug || makeSlug(c.name);
      if (!seen.has(slug)) {
        seen.add(slug);
        countMap.set(slug, (countMap.get(slug) || 0) + 1);
      }
    }
    const primarySlug = post.categorySlug || makeSlug(post.category);
    if (!seen.has(primarySlug)) {
      countMap.set(primarySlug, (countMap.get(primarySlug) || 0) + 1);
    }
  }
  db.categories = db.categories.map((cat) => ({
    ...cat,
    count: countMap.get(cat.slug) || 0,
  }));
}

interface WeatherCityData {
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

const SULTENG_CITIES = [
  { id: 'ampana', name: 'Ampana', regionLabel: 'Tojo Una-Una', lat: -0.8712, lon: 121.5841 },
  { id: 'palu', name: 'Palu', regionLabel: 'Ibu Kota Sulteng', lat: -0.8917, lon: 119.8707 },
  { id: 'poso', name: 'Poso', regionLabel: 'Kab. Poso', lat: -1.3959, lon: 120.7536 },
  { id: 'luwuk', name: 'Luwuk', regionLabel: 'Banggai', lat: -0.9516, lon: 122.7875 },
  { id: 'morowali', name: 'Bungku', regionLabel: 'Morowali', lat: -2.548, lon: 121.9708 },
];

function mapWmoCodeToIndonesian(code: number): string {
  if (code === 0) return 'Cerah';
  if (code <= 2) return 'Cerah Berawan';
  if (code === 3) return 'Berawan';
  if (code === 45 || code === 48) return 'Berkabut';
  if (code >= 51 && code <= 57) return 'Gerimis';
  if (code >= 61 && code <= 67) return 'Hujan';
  if (code >= 80 && code <= 82) return 'Hujan Ringan';
  if (code >= 95) return 'Hujan Petir';
  return 'Berawan';
}

let weatherCache: { fetchedAt: number; cities: WeatherCityData[] } | null = null;

async function fetchWpJson(url: string) {
  const res = await fetch(url, {
    headers: { 'User-Agent': 'BergulirNodeMigrator/2.0' },
  });
  if (!res.ok) {
    throw new Error(`WordPress API mengembalikan HTTP ${res.status} untuk ${url}`);
  }
  const data = await res.json();
  return { data, headers: res.headers };
}

function buildNewsArticleJsonLd(article: ArticleRecord, baseUrl: string) {
  const isCurated = Boolean(article.sourceUrl || article.sourceName);
  if (isCurated) {
    const safeSrc = article.sourceUrl && /^https?:\/\//i.test(article.sourceUrl) ? article.sourceUrl : undefined;
    return {
      '@context': 'https://schema.org',
      '@type': 'WebPage',
      name: article.title,
      description: article.seo?.description || article.excerpt,
      url: `${baseUrl}/?artikel=${encodeURIComponent(article.slug)}`,
      inLanguage: 'id-ID',
      ...(safeSrc ? { isBasedOn: safeSrc, mainEntityOfPage: safeSrc } : {}),
      ...(article.sourceName ? { creditText: `Sumber asli: ${article.sourceName}` } : {}),
    };
  }
  return {
    '@context': 'https://schema.org',
    '@type': 'NewsArticle',
    mainEntityOfPage: {
      '@type': 'WebPage',
      '@id': `${baseUrl}/?artikel=${encodeURIComponent(article.slug)}`,
    },
    headline: article.title,
    description: article.seo?.description || article.excerpt,
    image: article.featuredImage ? [article.featuredImage] : [],
    datePublished: article.date,
    dateModified: article.modified || article.date,
    author: {
      '@type': 'Person',
      name: article.author || 'Redaksi Bergulir',
    },
    publisher: {
      '@type': 'NewsMediaOrganization',
      name: 'Bergulir.com',
      logo: {
        '@type': 'ImageObject',
        url: `${baseUrl}/assets/aistudio/cropped-Untitled-design_20260114_220743_0000__1__3a1b2366.png`,
      },
    },
    articleSection: article.category,
    inLanguage: 'id-ID',
  };
}

function extractTagContent(block: string, tagName: string): string {
  const cdataRegex = new RegExp(`<${tagName}(?:\\s[^>]*)?>\\s*<!\\[CDATA\\[([\\s\\S]*?)\\]\\]>\\s*<\\/${tagName}>`, 'i');
  const cdataMatch = block.match(cdataRegex);
  if (cdataMatch) return cdataMatch[1].trim();
  const plainRegex = new RegExp(`<${tagName}(?:\\s[^>]*)?>([\\s\\S]*?)<\\/${tagName}>`, 'i');
  const plainMatch = block.match(plainRegex);
  return plainMatch ? decodeHtmlEntities(plainMatch[1].trim()) : '';
}

async function startServer() {
  const app = express();
  app.set('trust proxy', 1);
  app.use(express.json({ limit: '15mb' }));

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, posts: db.posts.length, lastSyncedAt: db.meta.lastSyncedAt });
  });

  // ===== AUTHENTICATION & MULTI-ACCESS ADMIN (RBAC) =====
  app.get('/api/auth/status', (req, res) => {
    const sess = getSessionFromRequest(req);
    const hasUsers = Array.isArray(db.adminUsers) && db.adminUsers.length > 0;
    const envConfigured = hasEnvAdmin();
    let user: PublicAdminUser | null = null;
    if (sess) {
      user = {
        id: sess.userId,
        username: sess.username,
        displayName: sess.displayName,
        email: sess.email,
        role: sess.role,
        active: true,
        createdAt: new Date().toISOString(),
      };
      if (sess.userId !== 'env-super-admin') {
        const record = (db.adminUsers || []).find((u) => u.id === sess.userId);
        if (record) user = toPublicUser(record);
      }
    }
    res.json({
      needsSetup: !hasUsers && !envConfigured,
      envConfigured,
      user,
    });
  });

  app.post('/api/auth/setup', (req, res) => {
    if ((db.adminUsers && db.adminUsers.length > 0) || hasEnvAdmin()) {
      res.status(403).json({ error: 'Pengaturan awal sudah terkunci karena akun admin sudah dibuat.' });
      return;
    }
    const username = String(req.body?.username || '').trim().toLowerCase();
    const displayName = stripTags(String(req.body?.displayName || 'Pemimpin Redaksi')).trim().slice(0, 80);
    const email = String(req.body?.email || '').trim().slice(0, 120);
    const password = String(req.body?.password || '');

    if (!USERNAME_RE.test(username)) {
      res.status(400).json({ error: 'Username harus 4–32 karakter (huruf kecil, angka, titik, strip, atau garis bawah).' });
      return;
    }
    const pwErr = validatePasswordStrength(password);
    if (pwErr) {
      res.status(400).json({ error: pwErr });
      return;
    }

    const adminUser: AdminUserRecord = {
      id: `adm-${Date.now()}-${crypto.randomBytes(3).toString('hex')}`,
      username,
      displayName: displayName || username,
      email,
      role: 'super_admin',
      active: true,
      passwordHash: hashPassword(password),
      createdAt: new Date().toISOString(),
      lastLoginAt: new Date().toISOString(),
    };
    db.adminUsers = [adminUser];
    appendAudit('SETUP_SUPER_ADMIN', adminUser.username, adminUser.role, {
      target: adminUser.username,
      detail: 'Akun Super Admin pertama berhasil dibuat',
      ip: getClientIp(req),
    });
    saveDatabase(db);

    const publicUser = toPublicUser(adminUser);
    const session = createSession(publicUser);
    res.status(201).json({ token: session.token, expiresAt: session.expiresAt, user: publicUser });
  });

  app.post('/api/auth/login', (req, res) => {
    const ip = getClientIp(req);
    const username = String(req.body?.username || '').trim().toLowerCase();
    const password = String(req.body?.password || '');
    if (!username || !password) {
      res.status(400).json({ error: 'Username dan password wajib diisi.' });
      return;
    }

    const attemptKey = `${ip}:${username}`;
    const existing = loginAttempts.get(attemptKey);
    if (existing && existing.lockedUntil > Date.now()) {
      const waitMin = Math.ceil((existing.lockedUntil - Date.now()) / 60000);
      res.status(429).json({
        error: `Terlalu banyak percobaan gagal. Akun dikunci sementara selama ${waitMin} menit.`,
      });
      return;
    }

    const recordFail = () => {
      const prev = loginAttempts.get(attemptKey);
      const count = prev && prev.lockedUntil <= Date.now() ? 1 : (prev?.count || 0) + 1;
      const lockedUntil = count >= MAX_LOGIN_ATTEMPTS ? Date.now() + LOCKOUT_MS : 0;
      loginAttempts.set(attemptKey, { count, lockedUntil });
      appendAudit('LOGIN_FAILED', username, 'guest', {
        detail: lockedUntil ? 'Percobaan gagal berulang — dikunci 15 menit' : `Percobaan gagal (${count}/${MAX_LOGIN_ATTEMPTS})`,
        ip,
      });
      saveDatabase(db);
    };

    if (hasEnvAdmin()) {
      const envUser = process.env.ADMIN_USERNAME!.trim().toLowerCase();
      const envPass = process.env.ADMIN_PASSWORD!.trim();
      if (timingSafeTextEqual(username, envUser) && timingSafeTextEqual(password, envPass)) {
        loginAttempts.delete(attemptKey);
        const pubUser: PublicAdminUser = {
          id: 'env-super-admin',
          username: envUser,
          displayName: 'Super Admin (Env)',
          email: '',
          role: 'super_admin',
          active: true,
          createdAt: new Date().toISOString(),
          lastLoginAt: new Date().toISOString(),
        };
        appendAudit('LOGIN_SUCCESS', pubUser.username, pubUser.role, { detail: 'Login via kredensial environment', ip });
        saveDatabase(db);
        const session = createSession(pubUser);
        res.json({ token: session.token, expiresAt: session.expiresAt, user: pubUser });
        return;
      }
    }

    const user = (db.adminUsers || []).find((u) => u.username === username);
    if (!user || !user.active || !verifyPassword(password, user.passwordHash)) {
      recordFail();
      res.status(401).json({ error: 'Username atau password salah, atau akun sedang dinonaktifkan.' });
      return;
    }

    loginAttempts.delete(attemptKey);
    user.lastLoginAt = new Date().toISOString();
    appendAudit('LOGIN_SUCCESS', user.username, user.role, { detail: 'Login panel admin berhasil', ip });
    saveDatabase(db);

    const publicUser = toPublicUser(user);
    const session = createSession(publicUser);
    res.json({ token: session.token, expiresAt: session.expiresAt, user: publicUser });
  });

  app.post('/api/auth/logout', (req, res) => {
    const token = extractBearerToken(req);
    if (token) {
      const key = hashToken(token);
      const sess = activeSessions.get(key);
      if (sess) {
        appendAudit('LOGOUT', sess.username, sess.role, { ip: getClientIp(req) });
        saveDatabase(db);
      }
      activeSessions.delete(key);
    }
    res.json({ ok: true });
  });

  app.get('/api/auth/me', requireAuth, (req, res) => {
    const sess = getActor(req);
    if (sess.userId === 'env-super-admin') {
      res.json({
        id: sess.userId,
        username: sess.username,
        displayName: sess.displayName,
        email: sess.email,
        role: sess.role,
        active: true,
        createdAt: new Date().toISOString(),
      });
      return;
    }
    const user = (db.adminUsers || []).find((u) => u.id === sess.userId);
    if (!user) {
      res.status(401).json({ error: 'Akun tidak ditemukan' });
      return;
    }
    res.json(toPublicUser(user));
  });

  app.post('/api/auth/change-password', requireAuth, (req, res) => {
    const sess = getActor(req);
    if (sess.userId === 'env-super-admin') {
      res.status(400).json({ error: 'Password akun environment diubah melalui pengaturan Secrets server.' });
      return;
    }
    const currentPassword = String(req.body?.currentPassword || '');
    const newPassword = String(req.body?.newPassword || '');
    const user = (db.adminUsers || []).find((u) => u.id === sess.userId);
    if (!user || !verifyPassword(currentPassword, user.passwordHash)) {
      res.status(401).json({ error: 'Password saat ini tidak sesuai.' });
      return;
    }
    const pwErr = validatePasswordStrength(newPassword);
    if (pwErr) {
      res.status(400).json({ error: pwErr });
      return;
    }
    user.passwordHash = hashPassword(newPassword);
    user.mustChangePassword = false;
    const currentToken = extractBearerToken(req);
    const currentHash = currentToken ? hashToken(currentToken) : '';
    for (const [k, s] of activeSessions.entries()) {
      if (s.userId === user.id && k !== currentHash) activeSessions.delete(k);
    }
    appendAudit('PASSWORD_CHANGED', user.username, user.role, { detail: 'Pengguna mengganti password sendiri', ip: getClientIp(req) });
    saveDatabase(db);
    res.json({ ok: true, user: toPublicUser(user) });
  });

  app.get('/api/admin/users', requireRole('super_admin'), (_req, res) => {
    res.json((db.adminUsers || []).map(toPublicUser));
  });

  app.post('/api/admin/users', requireRole('super_admin'), (req, res) => {
    const actor = getActor(req);
    const username = String(req.body?.username || '').trim().toLowerCase();
    const displayName = stripTags(String(req.body?.displayName || '')).trim().slice(0, 80);
    const email = String(req.body?.email || '').trim().slice(0, 120);
    const role = VALID_ROLES.includes(req.body?.role) ? (req.body.role as AdminRole) : 'writer';
    const password = String(req.body?.password || '');

    if (!USERNAME_RE.test(username)) {
      res.status(400).json({ error: 'Username harus 4–32 karakter (huruf kecil, angka, titik, strip, atau garis bawah).' });
      return;
    }
    if (!displayName) {
      res.status(400).json({ error: 'Nama tampilan wajib diisi.' });
      return;
    }
    if ((db.adminUsers || []).some((u) => u.username === username)) {
      res.status(409).json({ error: 'Username sudah digunakan oleh akun admin lain.' });
      return;
    }
    const pwErr = validatePasswordStrength(password);
    if (pwErr) {
      res.status(400).json({ error: pwErr });
      return;
    }

    const newUser: AdminUserRecord = {
      id: `adm-${Date.now()}-${crypto.randomBytes(3).toString('hex')}`,
      username,
      displayName,
      email,
      role,
      active: true,
      passwordHash: hashPassword(password),
      createdAt: new Date().toISOString(),
    };
    if (!Array.isArray(db.adminUsers)) db.adminUsers = [];
    db.adminUsers.push(newUser);
    appendAudit('ADMIN_USER_CREATED', actor.username, actor.role, {
      target: username,
      detail: `Peran: ${role}`,
      ip: getClientIp(req),
    });
    saveDatabase(db);
    res.status(201).json(toPublicUser(newUser));
  });

  app.patch('/api/admin/users/:id', requireRole('super_admin'), (req, res) => {
    const actor = getActor(req);
    const user = (db.adminUsers || []).find((u) => u.id === req.params.id);
    if (!user) {
      res.status(404).json({ error: 'Akun admin tidak ditemukan.' });
      return;
    }

    const activeSuperAdmins = (db.adminUsers || []).filter((u) => u.role === 'super_admin' && u.active);
    const nextRole = req.body?.role !== undefined && VALID_ROLES.includes(req.body.role) ? (req.body.role as AdminRole) : user.role;
    const nextActive = req.body?.active !== undefined ? Boolean(req.body.active) : user.active;

    if (user.role === 'super_admin' && user.active && (nextRole !== 'super_admin' || !nextActive) && activeSuperAdmins.length <= 1) {
      res.status(400).json({ error: 'Tidak dapat menonaktifkan atau menurunkan peran Super Admin terakhir.' });
      return;
    }

    if (req.body?.displayName !== undefined) user.displayName = stripTags(String(req.body.displayName)).trim().slice(0, 80) || user.displayName;
    if (req.body?.email !== undefined) user.email = String(req.body.email).trim().slice(0, 120);
    user.role = nextRole;
    user.active = nextActive;

    if (req.body?.newPassword) {
      const pwErr = validatePasswordStrength(String(req.body.newPassword));
      if (pwErr) {
        res.status(400).json({ error: pwErr });
        return;
      }
      user.passwordHash = hashPassword(String(req.body.newPassword));
      for (const [k, s] of activeSessions.entries()) {
        if (s.userId === user.id) activeSessions.delete(k);
      }
    }

    if (!user.active) {
      for (const [k, s] of activeSessions.entries()) {
        if (s.userId === user.id) activeSessions.delete(k);
      }
    }

    appendAudit('ADMIN_USER_UPDATED', actor.username, actor.role, {
      target: user.username,
      detail: `Peran: ${user.role}, Aktif: ${user.active}${req.body?.newPassword ? ', Password direset' : ''}`,
      ip: getClientIp(req),
    });
    saveDatabase(db);
    res.json(toPublicUser(user));
  });

  app.delete('/api/admin/users/:id', requireRole('super_admin'), (req, res) => {
    const actor = getActor(req);
    const user = (db.adminUsers || []).find((u) => u.id === req.params.id);
    if (!user) {
      res.status(404).json({ error: 'Akun admin tidak ditemukan.' });
      return;
    }
    if (user.id === actor.userId) {
      res.status(400).json({ error: 'Anda tidak dapat menghapus akun yang sedang digunakan.' });
      return;
    }
    const activeSuperAdmins = (db.adminUsers || []).filter((u) => u.role === 'super_admin' && u.active);
    if (user.role === 'super_admin' && user.active && activeSuperAdmins.length <= 1) {
      res.status(400).json({ error: 'Tidak dapat menghapus Super Admin terakhir.' });
      return;
    }
    db.adminUsers = (db.adminUsers || []).filter((u) => u.id !== user.id);
    for (const [k, s] of activeSessions.entries()) {
      if (s.userId === user.id) activeSessions.delete(k);
    }
    appendAudit('ADMIN_USER_DELETED', actor.username, actor.role, {
      target: user.username,
      ip: getClientIp(req),
    });
    saveDatabase(db);
    res.json({ deleted: true });
  });

  app.get('/api/admin/audit-logs', requireRole('super_admin'), (_req, res) => {
    res.json(db.auditLogs || []);
  });

  app.get('/api/sulteng-weather', async (_req, res) => {
    const now = Date.now();
    if (weatherCache && now - weatherCache.fetchedAt < 10 * 60 * 1000) {
      res.json({
        timezone: 'Asia/Makassar',
        label: 'WITA',
        updatedAt: new Date(weatherCache.fetchedAt).toISOString(),
        cities: weatherCache.cities,
      });
      return;
    }

    try {
      const lats = SULTENG_CITIES.map((c) => c.lat).join(',');
      const lons = SULTENG_CITIES.map((c) => c.lon).join(',');
      const url = `https://api.open-meteo.com/v1/forecast?latitude=${lats}&longitude=${lons}&current=temperature_2m,relative_humidity_2m,wind_speed_10m,weather_code&timezone=Asia%2FMakassar`;
      const apiRes = await fetch(url, { headers: { 'User-Agent': 'BergulirSultengWeather/1.0' } });
      if (!apiRes.ok) throw new Error(`HTTP ${apiRes.status}`);
      const payload = (await apiRes.json()) as Array<{ current?: Record<string, number | string> }>;
      const list = Array.isArray(payload) ? payload : [payload];
      const cities: WeatherCityData[] = SULTENG_CITIES.map((city, idx) => {
        const cur = list[idx]?.current || {};
        const code = Number(cur.weather_code ?? 3);
        return {
          id: city.id,
          name: city.name,
          regionLabel: city.regionLabel,
          temperature: Math.round(Number(cur.temperature_2m ?? 29)),
          humidity: Math.round(Number(cur.relative_humidity_2m ?? 76)),
          windSpeed: Math.round(Number(cur.wind_speed_10m ?? 9)),
          weatherCode: code,
          condition: mapWmoCodeToIndonesian(code),
          updatedAt: String(cur.time || new Date().toISOString()),
        };
      });
      weatherCache = { fetchedAt: now, cities };
      res.json({
        timezone: 'Asia/Makassar',
        label: 'WITA',
        updatedAt: new Date(now).toISOString(),
        cities,
      });
    } catch {
      res.json({
        timezone: 'Asia/Makassar',
        label: 'WITA',
        updatedAt: new Date(now).toISOString(),
        cities: SULTENG_CITIES.map((c) => ({
          id: c.id,
          name: c.name,
          regionLabel: c.regionLabel,
          temperature: 29,
          humidity: 78,
          windSpeed: 8,
          weatherCode: 2,
          condition: 'Cerah Berawan',
          updatedAt: new Date(now).toISOString(),
        })),
      });
    }
  });

  app.get('/api/image-proxy', async (req, res) => {
    const rawUrl = String(req.query.url || '');
    if (!rawUrl) {
      res.status(400).send('URL gambar diperlukan');
      return;
    }
    let parsed: URL;
    try {
      parsed = new URL(rawUrl);
    } catch {
      res.status(400).send('URL tidak valid');
      return;
    }
    const allowedHosts = new Set(['bergulir.com', 'www.bergulir.com']);
    if (!allowedHosts.has(parsed.hostname.toLowerCase()) || !['http:', 'https:'].includes(parsed.protocol)) {
      res.status(403).send('Domain gambar tidak diizinkan');
      return;
    }
    try {
      const upstream = await fetch(parsed.toString(), {
        headers: {
          'User-Agent': 'Mozilla/5.0 BergulirMediaProxy/1.0',
          Referer: 'https://bergulir.com/',
        },
      });
      if (!upstream.ok) {
        res.status(upstream.status).send('Gagal memuat gambar');
        return;
      }
      const contentType = upstream.headers.get('content-type') || '';
      if (!contentType.startsWith('image/')) {
        res.status(415).send('Respons bukan gambar');
        return;
      }
      const buffer = Buffer.from(await upstream.arrayBuffer());
      res.setHeader('Content-Type', contentType);
      res.setHeader('Cache-Control', 'public, max-age=86400, stale-while-revalidate=604800');
      res.send(buffer);
    } catch {
      res.status(502).send('Koneksi ke server gambar gagal');
    }
  });

  app.get('/api/bootstrap', (_req, res) => {
    recomputeCategoryCounts();
    const published = db.posts.filter((p) => p.status === 'published');
    res.json({
      meta: db.meta,
      categories: db.categories,
      tags: db.tags,
      pages: db.pages,
      polls: db.polls,
      ads: db.ads,
      adSettings: {
        ...DEFAULT_AD_SETTINGS,
        ...(db.meta.adSettings || {}),
      },
      shareSettings: {
        ...DEFAULT_SHARE_SETTINGS,
        ...(db.meta.shareSettings || {}),
      },
      stats: {
        totalPosts: db.posts.length,
        publishedPosts: published.length,
        draftPosts: db.posts.length - published.length,
        premiumPosts: db.posts.filter((p) => p.isPremium).length,
        totalViews: db.posts.reduce((sum, p) => sum + (p.views || 0), 0),
        totalComments: db.comments.length,
        totalSubscribers: db.subscribers.length,
        totalWords: db.posts.reduce((sum, p) => sum + (p.wordCount || 0), 0),
        totalAdInquiries: (db.adInquiries || []).length,
        totalReaderWorks: (db.readerWorks || []).filter((w) => w.status === 'published').length,
      },
    });
  });

  app.get('/api/posts', (req, res) => {
    const q = String(req.query.q || '').trim().toLowerCase();
    const category = String(req.query.category || '').trim().toLowerCase();
    const tag = String(req.query.tag || '').trim().toLowerCase();
    const requestedStatus = String(req.query.status || 'published').trim().toLowerCase();
    const sess = getSessionFromRequest(req);
    const status = sess ? requestedStatus : 'published';
    const sort = String(req.query.sort || 'newest').trim().toLowerCase();
    const premium = String(req.query.premium || '').trim().toLowerCase();
    const curated = String(req.query.curated || '').trim().toLowerCase();
    const month = String(req.query.month || '').trim();
    const page = Math.max(1, Number(req.query.page || 1));
    const limit = Math.min(200, Math.max(1, Number(req.query.limit || 12)));

    let list = db.posts.slice();

    if (status !== 'all') {
      list = list.filter((p) => p.status === status);
    }

    if (curated === 'true') {
      list = list.filter((p) => Boolean(p.sourceUrl || p.sourceName));
    } else if (curated === 'false') {
      list = list.filter((p) => !p.sourceUrl && !p.sourceName);
    }

    if (category && category !== 'semua' && category !== 'all') {
      const wantedCats = category.split(',').map((s) => s.trim().toLowerCase()).filter(Boolean);
      const wantedSet = new Set(wantedCats);
      list = list.filter(
        (p) =>
          wantedSet.has(p.categorySlug.toLowerCase()) ||
          wantedSet.has(p.category.toLowerCase()) ||
          (p.categories || []).some((c) => wantedSet.has(c.slug.toLowerCase()) || wantedSet.has(c.name.toLowerCase()))
      );
    }

    if (tag) {
      list = list.filter((p) =>
        (p.tags || []).some((t) => t.slug.toLowerCase() === tag || t.name.toLowerCase() === tag)
      );
    }

    if (premium === 'true') {
      list = list.filter((p) => p.isPremium);
    } else if (premium === 'false') {
      list = list.filter((p) => !p.isPremium);
    }

    if (month && /^\d{4}-\d{2}$/.test(month)) {
      list = list.filter((p) => p.date.startsWith(month));
    }

    if (q) {
      list = list.filter((p) => {
        const hay = `${p.title} ${p.excerpt} ${p.category} ${p.author} ${(p.tags || []).map((t) => t.name).join(' ')} ${stripTags(p.content).slice(0, 1200)}`.toLowerCase();
        return hay.includes(q);
      });
    }

    if (sort === 'popular') {
      list.sort((a, b) => (b.views || 0) - (a.views || 0));
    } else if (sort === 'oldest') {
      list.sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime());
    } else {
      list.sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());
    }

    const total = list.length;
    const totalPages = Math.max(1, Math.ceil(total / limit));
    const offset = (page - 1) * limit;
    const items = list.slice(offset, offset + limit);

    res.json({ items, total, page, limit, totalPages });
  });

  app.get('/api/posts/:slugOrId', (req, res) => {
    const key = req.params.slugOrId;
    const article = db.posts.find((p) => p.slug === key || p.id === key);
    if (!article) {
      res.status(404).json({ error: 'Artikel tidak ditemukan' });
      return;
    }

    const tagSlugs = new Set((article.tags || []).map((t) => t.slug));
    const related = db.posts
      .filter((p) => p.id !== article.id && p.status === 'published' && !p.sourceUrl && !p.sourceName)
      .map((p) => {
        let score = 0;
        if (p.categorySlug === article.categorySlug) score += 3;
        for (const t of p.tags || []) {
          if (tagSlugs.has(t.slug)) score += 2;
        }
        return { p, score };
      })
      .sort((a, b) => b.score - a.score || new Date(b.p.date).getTime() - new Date(a.p.date).getTime())
      .slice(0, 8)
      .map((x) => x.p);

    const comments = db.comments
      .filter((c) => c.postId === article.id && c.status === 'approved')
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());

    const baseUrl = `${req.protocol}://${req.get('host')}`;
    const jsonLd = buildNewsArticleJsonLd(article, baseUrl);

    res.json({ article, related, comments, jsonLd });
  });

  app.post('/api/posts/:id/view', (req, res) => {
    const article = db.posts.find((p) => p.id === req.params.id || p.slug === req.params.id);
    if (!article) {
      res.status(404).json({ error: 'Artikel tidak ditemukan' });
      return;
    }
    article.views = (article.views || 0) + 1;
    saveDatabase(db);
    res.json({ views: article.views });
  });

  app.post('/api/posts/:id/react', (req, res) => {
    const article = db.posts.find((p) => p.id === req.params.id || p.slug === req.params.id);
    if (!article) {
      res.status(404).json({ error: 'Artikel tidak ditemukan' });
      return;
    }
    const allowed = new Set(['suka', 'informatif', 'penting', 'menarik']);
    const type = String(req.body?.type || '').toLowerCase();
    if (!allowed.has(type)) {
      res.status(400).json({ error: 'Jenis reaksi tidak valid' });
      return;
    }
    if (!article.reactions) {
      article.reactions = { suka: 0, informatif: 0, penting: 0, menarik: 0 };
    }
    article.reactions[type] = (article.reactions[type] || 0) + 1;
    saveDatabase(db);
    res.json({ reactions: article.reactions });
  });

  app.post('/api/posts', requireRole('super_admin', 'editor', 'writer'), (req, res) => {
    const body = req.body || {};
    const title = String(body.title || '').trim();
    if (!title) {
      res.status(400).json({ error: 'Judul artikel wajib diisi' });
      return;
    }
    const rawContent = String(body.content || '').trim();
    const content = sanitizeServerHtml(simpleTextToCleanHtml(rawContent || title));
    const categoryName = String(body.category || 'Berita').trim();
    const categorySlug = makeSlug(categoryName);
    let slug = makeSlug(String(body.slug || title));
    if (db.posts.some((p) => p.slug === slug)) {
      slug = `${slug}-${Date.now().toString().slice(-4)}`;
    }
    const now = new Date().toISOString();
    const excerpt = String(body.excerpt || '').trim() || `${stripTags(content).slice(0, 220)}…`;
    const tagsInput: TaxonomyItem[] = Array.isArray(body.tags)
      ? body.tags
          .map((t: TaxonomyItem | string, idx: number) =>
            typeof t === 'string'
              ? { id: Date.now() + idx, name: t.trim(), slug: makeSlug(t.trim()) }
              : { id: t.id || Date.now() + idx, name: String(t.name).trim(), slug: makeSlug(t.slug || t.name) }
          )
          .filter((t: TaxonomyItem) => t.name.length > 0)
      : [];

    const sanitizeExternalSourceUrl = (raw: unknown): string => {
      const val = String(raw || '').trim().slice(0, 500);
      if (!val) return '';
      try {
        const parsed = new URL(val);
        if (parsed.protocol === 'https:' || parsed.protocol === 'http:') return parsed.toString();
      } catch {
        return '';
      }
      return '';
    };

    const categoriesInput: TaxonomyItem[] = [];
    const seenCatSlugs = new Set<string>();
    const addCat = (name: string) => {
      const clean = stripTags(name).trim().slice(0, 60);
      if (!clean) return;
      const cSlug = makeSlug(clean);
      if (seenCatSlugs.has(cSlug)) return;
      seenCatSlugs.add(cSlug);
      const found = db.categories.find((c) => c.slug === cSlug);
      categoriesInput.push(found ? { id: found.id, name: found.name, slug: found.slug } : { id: Date.now() + categoriesInput.length, name: clean, slug: cSlug });
    };
    addCat(categoryName);
    if (Array.isArray(body.categories)) {
      body.categories.forEach((c: TaxonomyItem | string) => {
        if (typeof c === 'string') addCat(c);
        else if (c?.name) addCat(String(c.name));
      });
    }

    const safeFeaturedImage = sanitizeAdImageUrl(body.featuredImage);
    const authorName = stripTags(String(body.author || getActor(req)?.displayName || 'Redaksi Bergulir')).trim().slice(0, 80);
    const editorName = stripTags(String(body.editor || '')).trim().slice(0, 80);
    const sourceName = stripTags(String(body.sourceName || '')).trim().slice(0, 100);
    const sourceUrl = sanitizeExternalSourceUrl(body.sourceUrl);
    const dateline = stripTags(String(body.dateline || '')).trim().slice(0, 50);
    const photoCredit = stripTags(String(body.photoCredit || '')).trim().slice(0, 100);

    const newPost: ArticleRecord = {
      id: `node-${Date.now()}`,
      slug,
      title,
      excerpt,
      content,
      date: body.date ? String(body.date) : now,
      modified: now,
      status: body.status === 'draft' ? 'draft' : 'published',
      author: authorName || 'Redaksi Bergulir',
      editor: editorName,
      sourceName,
      sourceUrl,
      dateline,
      photoCredit,
      category: categoryName,
      categorySlug,
      categories: categoriesInput,
      tags: tagsInput,
      featuredImage: safeFeaturedImage,
      imageCaption: stripTags(String(body.imageCaption || '')).trim().slice(0, 260),
      imageFrame: body.imageFrame !== undefined ? Boolean(body.imageFrame) : true,
      readTimeMinutes: calcReadTime(content),
      wordCount: calcWordCount(content),
      sticky: Boolean(body.sticky),
      isPremium: Boolean(body.isPremium),
      views: 0,
      seo: {
        title: stripTags(String(body.seo?.title || title)).trim().slice(0, 120),
        description: stripTags(String(body.seo?.description || excerpt)).trim().slice(0, 160),
        canonical: String(body.seo?.canonical || `https://bergulir.com/${slug}/`).trim(),
        ogImage: safeFeaturedImage,
      },
      source: 'node-cms',
    };

    if (!db.categories.some((c) => c.slug === categorySlug)) {
      db.categories.push({ id: Date.now(), name: categoryName, slug: categorySlug, count: 1 });
    }

    appendAudit('POST_CREATED', getActor(req).username, getActor(req).role, {
      target: slug,
      detail: `${newPost.status} · Penulis: ${newPost.author}${newPost.editor ? ` · Redaktur: ${newPost.editor}` : ''}`,
      ip: getClientIp(req),
    });
    db.posts.unshift(newPost);
    recomputeCategoryCounts();
    saveDatabase(db);
    res.status(201).json(newPost);
  });

  app.put('/api/posts/:id', requireRole('super_admin', 'editor', 'writer'), (req, res) => {
    const idx = db.posts.findIndex((p) => p.id === req.params.id);
    if (idx === -1) {
      res.status(404).json({ error: 'Artikel tidak ditemukan' });
      return;
    }
    const existing = db.posts[idx];
    const body = req.body || {};
    const title = body.title !== undefined ? String(body.title).trim() : existing.title;
    const content = body.content !== undefined ? sanitizeServerHtml(simpleTextToCleanHtml(String(body.content))) : existing.content;
    const category = body.category !== undefined ? String(body.category).trim() : existing.category;
    const categorySlug = makeSlug(category);
    const excerpt =
      body.excerpt !== undefined
        ? String(body.excerpt).trim()
        : existing.excerpt || `${stripTags(content).slice(0, 220)}…`;
    const featuredImage = body.featuredImage !== undefined ? String(body.featuredImage).trim() : existing.featuredImage;

    const tagsInput: TaxonomyItem[] = Array.isArray(body.tags)
      ? body.tags
          .map((t: TaxonomyItem | string, i: number) =>
            typeof t === 'string'
              ? { id: Date.now() + i, name: t.trim(), slug: makeSlug(t.trim()) }
              : { id: t.id || Date.now() + i, name: String(t.name).trim(), slug: makeSlug(t.slug || t.name) }
          )
          .filter((t: TaxonomyItem) => t.name.length > 0)
      : existing.tags;

    const sanitizeExternalSourceUrl = (raw: unknown): string => {
      const val = String(raw || '').trim().slice(0, 500);
      if (!val) return '';
      try {
        const parsed = new URL(val);
        if (parsed.protocol === 'https:' || parsed.protocol === 'http:') return parsed.toString();
      } catch {
        return '';
      }
      return '';
    };

    const nextFeaturedImage = body.featuredImage !== undefined ? sanitizeAdImageUrl(body.featuredImage) : existing.featuredImage;

    let nextCategories: TaxonomyItem[] = existing.categories;
    if (body.categories !== undefined || body.category !== undefined) {
      const cats: TaxonomyItem[] = [];
      const seen = new Set<string>();
      const pushCat = (name: string) => {
        const clean = stripTags(name).trim().slice(0, 60);
        if (!clean) return;
        const cSlug = makeSlug(clean);
        if (seen.has(cSlug)) return;
        seen.add(cSlug);
        const found = db.categories.find((c) => c.slug === cSlug);
        cats.push(found ? { id: found.id, name: found.name, slug: found.slug } : { id: Date.now() + cats.length, name: clean, slug: cSlug });
      };
      pushCat(category);
      if (Array.isArray(body.categories)) {
        body.categories.forEach((c: TaxonomyItem | string) => {
          if (typeof c === 'string') pushCat(c);
          else if (c?.name) pushCat(String(c.name));
        });
      }
      nextCategories = cats;
    }

    const updated: ArticleRecord = {
      ...existing,
      title,
      slug: body.slug ? makeSlug(String(body.slug)) : existing.slug,
      excerpt,
      content,
      modified: new Date().toISOString(),
      status: body.status === 'draft' ? 'draft' : body.status === 'published' ? 'published' : existing.status,
      author: body.author !== undefined ? stripTags(String(body.author)).trim().slice(0, 80) || existing.author : existing.author,
      editor: body.editor !== undefined ? stripTags(String(body.editor)).trim().slice(0, 80) : existing.editor,
      sourceName: body.sourceName !== undefined ? stripTags(String(body.sourceName)).trim().slice(0, 100) : existing.sourceName,
      sourceUrl: body.sourceUrl !== undefined ? sanitizeExternalSourceUrl(body.sourceUrl) : existing.sourceUrl,
      dateline: body.dateline !== undefined ? stripTags(String(body.dateline)).trim().slice(0, 50) : existing.dateline,
      photoCredit: body.photoCredit !== undefined ? stripTags(String(body.photoCredit)).trim().slice(0, 100) : existing.photoCredit,
      category,
      categorySlug,
      categories: nextCategories,
      tags: tagsInput,
      featuredImage: nextFeaturedImage,
      imageCaption: body.imageCaption !== undefined ? stripTags(String(body.imageCaption)).trim().slice(0, 260) : existing.imageCaption,
      imageFrame: body.imageFrame !== undefined ? Boolean(body.imageFrame) : existing.imageFrame,
      sticky: body.sticky !== undefined ? Boolean(body.sticky) : existing.sticky,
      isPremium: body.isPremium !== undefined ? Boolean(body.isPremium) : existing.isPremium,
      readTimeMinutes: calcReadTime(content),
      wordCount: calcWordCount(content),
      seo: {
        title: stripTags(String(body.seo?.title ?? existing.seo?.title ?? title)).trim().slice(0, 120),
        description: stripTags(String(body.seo?.description ?? existing.seo?.description ?? excerpt)).trim().slice(0, 160),
        canonical: String(body.seo?.canonical ?? existing.seo?.canonical ?? `https://bergulir.com/${existing.slug}/`).trim(),
        ogImage: nextFeaturedImage,
      },
    };

    db.posts[idx] = updated;
    if (!db.categories.some((c) => c.slug === categorySlug)) {
      db.categories.push({ id: Date.now(), name: category, slug: categorySlug, count: 1 });
    }
    appendAudit('POST_UPDATED', getActor(req).username, getActor(req).role, {
      target: updated.slug,
      detail: `${updated.status} · Penulis: ${updated.author}${updated.editor ? ` · Redaktur: ${updated.editor}` : ''}`,
      ip: getClientIp(req),
    });
    recomputeCategoryCounts();
    saveDatabase(db);
    res.json(updated);
  });

  app.post('/api/posts/bulk', requireRole('super_admin', 'editor'), (req, res) => {
    const ids = Array.isArray(req.body?.ids) ? (req.body.ids as string[]).map(String) : [];
    const action = String(req.body?.action || '');
    if (ids.length === 0) {
      res.status(400).json({ error: 'Pilih minimal satu artikel terlebih dahulu.' });
      return;
    }
    const idSet = new Set(ids);
    let updated = 0;

    if (action === 'delete') {
      const before = db.posts.length;
      db.posts = db.posts.filter((p) => !idSet.has(p.id));
      db.comments = db.comments.filter((c) => !idSet.has(c.postId));
      updated = before - db.posts.length;
    } else {
      for (const post of db.posts) {
        if (!idSet.has(post.id)) continue;
        if (action === 'publish') post.status = 'published';
        else if (action === 'draft') post.status = 'draft';
        else if (action === 'premium_on') post.isPremium = true;
        else if (action === 'premium_off') post.isPremium = false;
        else if (action === 'sticky_on') post.sticky = true;
        else if (action === 'sticky_off') post.sticky = false;
        post.modified = new Date().toISOString();
        updated += 1;
      }
    }

    recomputeCategoryCounts();
    saveDatabase(db);
    res.json({ updated });
  });

  app.delete('/api/posts/:id', requireRole('super_admin', 'editor'), (req, res) => {
    const idx = db.posts.findIndex((p) => p.id === req.params.id);
    if (idx === -1) {
      res.status(404).json({ error: 'Artikel tidak ditemukan' });
      return;
    }
    db.posts.splice(idx, 1);
    db.comments = db.comments.filter((c) => c.postId !== req.params.id);
    recomputeCategoryCounts();
    saveDatabase(db);
    res.json({ deleted: true });
  });

  app.get('/api/comments', requireRole('super_admin', 'editor'), (_req, res) => {
    const enriched = db.comments
      .map((c) => ({
        ...c,
        postTitle: db.posts.find((p) => p.id === c.postId)?.title || 'Artikel',
      }))
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
    res.json(enriched);
  });

  app.post('/api/comments', (req, res) => {
    const { postId, authorName, authorEmail, content } = req.body || {};
    const cleanName = stripTags(String(authorName || '')).slice(0, 80);
    const cleanContent = stripTags(String(content || '')).slice(0, 1500);
    if (!postId || !cleanName || !cleanContent) {
      res.status(400).json({ error: 'Nama dan isi komentar wajib diisi' });
      return;
    }
    const post = db.posts.find((p) => p.id === String(postId));
    if (!post) {
      res.status(404).json({ error: 'Artikel tidak ditemukan' });
      return;
    }
    const comment: CommentRecord = {
      id: `cmt-${Date.now()}`,
      postId: String(postId),
      postTitle: post.title,
      authorName: cleanName,
      authorEmail: stripTags(String(authorEmail || '')).slice(0, 120),
      content: cleanContent,
      createdAt: new Date().toISOString(),
      status: 'approved',
    };
    db.comments.unshift(comment);
    saveDatabase(db);
    res.status(201).json(comment);
  });

  app.patch('/api/comments/:id', requireRole('super_admin', 'editor'), (req, res) => {
    const comment = db.comments.find((c) => c.id === req.params.id);
    if (!comment) {
      res.status(404).json({ error: 'Komentar tidak ditemukan' });
      return;
    }
    comment.status = req.body?.status === 'pending' ? 'pending' : 'approved';
    saveDatabase(db);
    res.json(comment);
  });

  app.delete('/api/comments/:id', requireRole('super_admin', 'editor'), (req, res) => {
    db.comments = db.comments.filter((c) => c.id !== req.params.id);
    saveDatabase(db);
    res.json({ deleted: true });
  });

  app.get('/api/newsletter', requireRole('super_admin', 'editor'), (_req, res) => {
    res.json(db.subscribers);
  });

  app.post('/api/newsletter', (req, res) => {
    const email = String(req.body?.email || '').trim().toLowerCase();
    const name = stripTags(String(req.body?.name || 'Pembaca Bergulir')).slice(0, 80);
    const plan: 'free' | 'plus' = req.body?.plan === 'plus' ? 'plus' : 'free';
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      res.status(400).json({ error: 'Format email tidak valid' });
      return;
    }
    const existing = db.subscribers.find((s) => s.email === email);
    if (existing) {
      if (plan === 'plus') existing.plan = 'plus';
      saveDatabase(db);
      res.json(existing);
      return;
    }
    const sub: SubscriberRecord = {
      id: `sub-${Date.now()}`,
      email,
      name,
      plan,
      createdAt: new Date().toISOString(),
    };
    db.subscribers.unshift(sub);
    saveDatabase(db);
    res.status(201).json(sub);
  });

  app.post('/api/polls', requireRole('super_admin', 'editor'), (req, res) => {
    const question = stripTags(String(req.body?.question || '')).slice(0, 240);
    const rawOptions = Array.isArray(req.body?.options)
      ? req.body.options.map((o: unknown) => stripTags(String(o || '')).trim()).filter(Boolean)
      : [];
    if (!question || rawOptions.length < 2) {
      res.status(400).json({ error: 'Pertanyaan dan minimal 2 opsi pilihan wajib diisi.' });
      return;
    }
    const active = req.body?.active !== false;
    if (active) {
      db.polls = db.polls.map((p) => ({ ...p, active: false }));
    }
    const poll: PollRecord = {
      id: `poll-${Date.now()}`,
      question,
      active,
      options: rawOptions.slice(0, 6).map((label: string, idx: number) => ({
        id: `opt-${Date.now()}-${idx}`,
        label,
        votes: 0,
      })),
    };
    db.polls.unshift(poll);
    saveDatabase(db);
    res.status(201).json(poll);
  });

  app.patch('/api/polls/:id', requireRole('super_admin', 'editor'), (req, res) => {
    const poll = db.polls.find((p) => p.id === req.params.id);
    if (!poll) {
      res.status(404).json({ error: 'Jajak pendapat tidak ditemukan' });
      return;
    }
    if (req.body?.active === true) {
      db.polls = db.polls.map((p) => ({ ...p, active: p.id === poll.id }));
    } else if (req.body?.active === false) {
      poll.active = false;
    }
    if (req.body?.question) {
      poll.question = stripTags(String(req.body.question)).slice(0, 240);
    }
    saveDatabase(db);
    res.json(poll);
  });

  app.delete('/api/polls/:id', requireRole('super_admin', 'editor'), (req, res) => {
    db.polls = db.polls.filter((p) => p.id !== req.params.id);
    saveDatabase(db);
    res.json({ deleted: true });
  });

  app.post('/api/polls/:id/vote', (req, res) => {
    const poll = db.polls.find((p) => p.id === req.params.id);
    if (!poll) {
      res.status(404).json({ error: 'Jajak pendapat tidak ditemukan' });
      return;
    }
    const option = poll.options.find((o) => o.id === req.body?.optionId);
    if (!option) {
      res.status(400).json({ error: 'Pilihan tidak valid' });
      return;
    }
    option.votes += 1;
    saveDatabase(db);
    res.json(poll);
  });

  app.post('/api/categories', requireRole('super_admin', 'editor'), (req, res) => {
    const name = stripTags(String(req.body?.name || '')).trim().slice(0, 60);
    if (!name) {
      res.status(400).json({ error: 'Nama kategori wajib diisi' });
      return;
    }
    const slug = makeSlug(name);
    if (db.categories.some((c) => c.slug === slug)) {
      res.status(409).json({ error: 'Kategori dengan nama tersebut sudah ada' });
      return;
    }
    const nextId = db.categories.reduce((m, c) => Math.max(m, Number(c.id || 0)), 0) + 1;
    const cat: TaxonomyItem = {
      id: nextId,
      name,
      slug,
      count: 0,
      description: stripTags(String(req.body?.description || `Kumpulan berita dan laporan terkini rubrik ${name} di Bergulir.com.`)).slice(0, 200),
    };
    db.categories.push(cat);
    recomputeCategoryCounts();
    saveDatabase(db);
    res.status(201).json(cat);
  });

  app.delete('/api/categories/:id', requireRole('super_admin', 'editor'), (req, res) => {
    const id = Number(req.params.id);
    const before = db.categories.length;
    db.categories = db.categories.filter((c) => c.id !== id);
    if (db.categories.length === before) {
      res.status(404).json({ error: 'Kategori tidak ditemukan' });
      return;
    }
    saveDatabase(db);
    res.json({ deleted: true });
  });

  app.post('/api/ads', requireRole('super_admin', 'editor', 'ad_manager'), (req, res) => {
    const body = req.body || {};
    const name = stripTags(String(body.name || '')).trim().slice(0, 100);
    const adType = normalizeAdType(body.adType);
    const rawTitle = stripTags(String(body.title || '')).trim().slice(0, 120);
    const title = rawTitle || (adType === 'adsense' ? 'Unit Google AdSense' : adType === 'network' ? stripTags(String(body.networkName || 'Jaringan Iklan')).slice(0, 60) : '');
    if (!name || !title) {
      res.status(400).json({ error: 'Nama slot dan judul iklan wajib diisi' });
      return;
    }

    const adClient = String(body.adClient || '').trim().slice(0, 40);
    if (adType === 'adsense' && adClient && !ADSENSE_CLIENT_RE.test(adClient)) {
      res.status(400).json({ error: 'Format Publisher ID AdSense tidak valid (contoh: ca-pub-1234567890123456)' });
      return;
    }
    const adSlotId = String(body.adSlotId || '').trim().slice(0, 30);
    if (adType === 'adsense' && adSlotId && !ADSENSE_SLOT_RE.test(adSlotId)) {
      res.status(400).json({ error: 'Format Ad Slot ID harus berupa angka (5–20 digit)' });
      return;
    }

    const newAd: AdRecord = {
      id: `ad-${Date.now()}`,
      name,
      slot: stripTags(String(body.slot || 'in_feed_banner')).slice(0, 40),
      active: body.active !== false,
      adType,
      networkName: stripTags(String(body.networkName || (adType === 'adsense' ? 'Google AdSense' : adType === 'network' ? 'Adsterra / Kustom' : 'Iklan Mandiri'))).slice(0, 60),
      adClient,
      adSlotId,
      adFormat: normalizeAdFormat(body.adFormat),
      customCode: typeof body.customCode === 'string' ? body.customCode.slice(0, 10000) : '',
      title,
      subtitle: stripTags(String(body.subtitle || '')).slice(0, 220),
      ctaText: stripTags(String(body.ctaText || 'Selengkapnya')).slice(0, 40),
      targetUrl: sanitizeAdTargetUrl(body.targetUrl),
      imageUrl: sanitizeAdImageUrl(body.imageUrl),
      sizeLabel: stripTags(String(body.sizeLabel || 'Responsif')).slice(0, 80),
      priceLabel: stripTags(String(body.priceLabel || 'Hubungi Redaksi')).slice(0, 60),
      sponsorName: stripTags(String(body.sponsorName || '')).slice(0, 80),
      expiresAt: String(body.expiresAt || '').trim().slice(0, 30),
      impressions: 0,
      clicks: 0,
    };
    db.ads.unshift(newAd);
    saveDatabase(db);
    res.status(201).json(newAd);
  });

  app.patch('/api/ads/:id', requireRole('super_admin', 'editor', 'ad_manager'), (req, res) => {
    const ad = db.ads.find((a) => a.id === req.params.id);
    if (!ad) {
      res.status(404).json({ error: 'Slot iklan tidak ditemukan' });
      return;
    }
    const body = req.body || {};
    const nextType = body.adType !== undefined ? normalizeAdType(body.adType) : normalizeAdType(ad.adType);
    if (body.adClient !== undefined) {
      const cleanClient = String(body.adClient || '').trim().slice(0, 40);
      if (nextType === 'adsense' && cleanClient && !ADSENSE_CLIENT_RE.test(cleanClient)) {
        res.status(400).json({ error: 'Format Publisher ID AdSense tidak valid (contoh: ca-pub-1234567890123456)' });
        return;
      }
      ad.adClient = cleanClient;
    }
    if (body.adSlotId !== undefined) {
      const cleanSlotId = String(body.adSlotId || '').trim().slice(0, 30);
      if (nextType === 'adsense' && cleanSlotId && !ADSENSE_SLOT_RE.test(cleanSlotId)) {
        res.status(400).json({ error: 'Format Ad Slot ID harus berupa angka (5–20 digit)' });
        return;
      }
      ad.adSlotId = cleanSlotId;
    }

    if (body.active !== undefined) ad.active = Boolean(body.active);
    if (body.adType !== undefined) ad.adType = nextType;
    if (body.networkName !== undefined) ad.networkName = stripTags(String(body.networkName)).slice(0, 60);
    if (body.adFormat !== undefined) ad.adFormat = normalizeAdFormat(body.adFormat);
    if (body.customCode !== undefined && typeof body.customCode === 'string') ad.customCode = body.customCode.slice(0, 10000);
    if (body.name !== undefined) ad.name = stripTags(String(body.name)).slice(0, 100);
    if (body.slot !== undefined) ad.slot = stripTags(String(body.slot)).slice(0, 40);
    if (body.title !== undefined) ad.title = stripTags(String(body.title)).slice(0, 120);
    if (body.subtitle !== undefined) ad.subtitle = stripTags(String(body.subtitle)).slice(0, 220);
    if (body.ctaText !== undefined) ad.ctaText = stripTags(String(body.ctaText)).slice(0, 40);
    if (body.targetUrl !== undefined) ad.targetUrl = sanitizeAdTargetUrl(body.targetUrl);
    if (body.imageUrl !== undefined) ad.imageUrl = sanitizeAdImageUrl(body.imageUrl);
    if (body.sizeLabel !== undefined) ad.sizeLabel = stripTags(String(body.sizeLabel)).slice(0, 80);
    if (body.priceLabel !== undefined) ad.priceLabel = stripTags(String(body.priceLabel)).slice(0, 60);
    if (body.sponsorName !== undefined) ad.sponsorName = stripTags(String(body.sponsorName)).slice(0, 80);
    if (body.expiresAt !== undefined) ad.expiresAt = String(body.expiresAt).trim().slice(0, 30);
    saveDatabase(db);
    res.json(ad);
  });

  app.get('/api/ad-settings', requireRole('super_admin', 'ad_manager'), (_req, res) => {
    res.json({
      ...DEFAULT_AD_SETTINGS,
      ...(db.meta.adSettings || {}),
    });
  });

  app.patch('/api/ad-settings', requireRole('super_admin', 'ad_manager'), (req, res) => {
    const body = req.body || {};
    const current: AdNetworkSettingsRecord = {
      ...DEFAULT_AD_SETTINGS,
      ...(db.meta.adSettings || {}),
    };
    const nextPublisherId =
      body.adsensePublisherId !== undefined
        ? String(body.adsensePublisherId || '').trim().slice(0, 40)
        : current.adsensePublisherId;
    if (nextPublisherId && !ADSENSE_CLIENT_RE.test(nextPublisherId)) {
      res.status(400).json({ error: 'Format Publisher ID AdSense tidak valid (contoh: ca-pub-1234567890123456)' });
      return;
    }

    db.meta.adSettings = {
      adsenseEnabled: body.adsenseEnabled !== undefined ? Boolean(body.adsenseEnabled) : current.adsenseEnabled,
      adsensePublisherId: nextPublisherId,
      autoAdsEnabled: body.autoAdsEnabled !== undefined ? Boolean(body.autoAdsEnabled) : current.autoAdsEnabled,
      hideForMembers: body.hideForMembers !== undefined ? Boolean(body.hideForMembers) : current.hideForMembers,
      showPlaceholders: body.showPlaceholders !== undefined ? Boolean(body.showPlaceholders) : current.showPlaceholders,
      headerScript:
        body.headerScript !== undefined && typeof body.headerScript === 'string'
          ? body.headerScript.slice(0, 10000)
          : current.headerScript,
      adsTxt:
        body.adsTxt !== undefined && typeof body.adsTxt === 'string'
          ? body.adsTxt.slice(0, 20000)
          : current.adsTxt,
    };
    saveDatabase(db);
    res.json(db.meta.adSettings);
  });

  app.get('/api/share-settings', (_req, res) => {
    res.json({
      ...DEFAULT_SHARE_SETTINGS,
      ...(db.meta.shareSettings || {}),
    });
  });

  app.patch('/api/share-settings', requireRole('super_admin', 'editor'), (req, res) => {
    const body = req.body || {};
    const current: ShareSettingsRecord = {
      ...DEFAULT_SHARE_SETTINGS,
      ...(db.meta.shareSettings || {}),
    };
    const nextHeader =
      body.headerText !== undefined ? String(body.headerText || '').trim().slice(0, 140) : current.headerText;
    const nextTemplate =
      body.template !== undefined ? String(body.template || '').trim().slice(0, 1500) : current.template;
    const nextCta =
      body.ctaText !== undefined ? String(body.ctaText || '').trim().slice(0, 120) : current.ctaText;
    const nextFooter =
      body.footerText !== undefined ? String(body.footerText || '').trim().slice(0, 160) : current.footerText;
    const nextHashtags =
      body.defaultHashtags !== undefined
        ? String(body.defaultHashtags || '').trim().slice(0, 220)
        : current.defaultHashtags;
    const nextMaxLen =
      body.excerptMaxLength !== undefined
        ? Math.min(320, Math.max(60, Math.round(Number(body.excerptMaxLength) || 160)))
        : current.excerptMaxLength;

    db.meta.shareSettings = {
      headerText: nextHeader || DEFAULT_SHARE_SETTINGS.headerText,
      template: nextTemplate || DEFAULT_SHARE_SETTINGS.template,
      ctaText: nextCta,
      footerText: nextFooter,
      defaultHashtags: nextHashtags,
      includeExcerpt: body.includeExcerpt !== undefined ? Boolean(body.includeExcerpt) : current.includeExcerpt,
      includeSource: body.includeSource !== undefined ? Boolean(body.includeSource) : current.includeSource,
      includeHashtags: body.includeHashtags !== undefined ? Boolean(body.includeHashtags) : current.includeHashtags,
      excerptMaxLength: nextMaxLen,
    };

    const actor = getActor(req);
    appendAudit('SHARE_SETTINGS_UPDATED', actor.username, actor.role, {
      target: 'share-settings',
      detail: 'Template pesan & broadcast media sosial diperbarui',
      ip: getClientIp(req),
    });
    saveDatabase(db);
    res.json(db.meta.shareSettings);
  });

  app.delete('/api/ads/:id', requireRole('super_admin', 'editor', 'ad_manager'), (req, res) => {
    const before = db.ads.length;
    db.ads = db.ads.filter((a) => a.id !== req.params.id);
    if (db.ads.length === before) {
      res.status(404).json({ error: 'Slot iklan tidak ditemukan' });
      return;
    }
    saveDatabase(db);
    res.json({ deleted: true });
  });

  app.post('/api/ads/:id/track', (req, res) => {
    const ad = db.ads.find((a) => a.id === req.params.id);
    if (!ad) {
      res.status(404).json({ error: 'Slot iklan tidak ditemukan' });
      return;
    }
    const type = req.body?.type === 'click' ? 'click' : 'impression';
    if (type === 'click') {
      ad.clicks = (ad.clicks || 0) + 1;
    } else {
      ad.impressions = (ad.impressions || 0) + 1;
    }
    saveDatabase(db);
    res.json({ impressions: ad.impressions || 0, clicks: ad.clicks || 0 });
  });

  app.get('/api/ad-inquiries', requireRole('super_admin', 'editor', 'ad_manager'), (_req, res) => {
    res.json(db.adInquiries || []);
  });

  app.post('/api/ad-inquiries', (req, res) => {
    const companyName = stripTags(String(req.body?.companyName || '')).slice(0, 120);
    const contactName = stripTags(String(req.body?.contactName || '')).slice(0, 100);
    const email = String(req.body?.email || '').trim().slice(0, 120);
    const phone = stripTags(String(req.body?.phone || '')).slice(0, 40);
    const packageName = stripTags(String(req.body?.packageName || 'Banner Sidebar')).slice(0, 100);
    const budget = stripTags(String(req.body?.budget || '')).slice(0, 60);
    const startDate = String(req.body?.startDate || '').trim().slice(0, 30);
    const duration = stripTags(String(req.body?.duration || '1 Bulan')).slice(0, 40);
    const notes = stripTags(String(req.body?.notes || '')).slice(0, 2000);

    if (!companyName || !contactName || !email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      res.status(400).json({ error: 'Nama instansi/usaha, nama kontak, dan email valid wajib diisi.' });
      return;
    }
    const inquiry: AdInquiryRecord = {
      id: `inq-${Date.now()}`,
      companyName,
      contactName,
      email,
      phone,
      packageName,
      budget,
      startDate,
      duration,
      notes,
      status: 'baru',
      createdAt: new Date().toISOString(),
    };
    if (!db.adInquiries) db.adInquiries = [];
    db.adInquiries.unshift(inquiry);
    saveDatabase(db);
    res.status(201).json(inquiry);
  });

  app.patch('/api/ad-inquiries/:id', requireRole('super_admin', 'editor', 'ad_manager'), (req, res) => {
    const inq = (db.adInquiries || []).find((i) => i.id === req.params.id);
    if (!inq) {
      res.status(404).json({ error: 'Pesanan iklan tidak ditemukan' });
      return;
    }
    const valid = ['baru', 'dihubungi', 'aktif', 'selesai'];
    if (valid.includes(req.body?.status)) {
      inq.status = req.body.status;
    }
    saveDatabase(db);
    res.json(inq);
  });

  app.delete('/api/ad-inquiries/:id', requireRole('super_admin', 'editor', 'ad_manager'), (req, res) => {
    if (!db.adInquiries) db.adInquiries = [];
    db.adInquiries = db.adInquiries.filter((i) => i.id !== req.params.id);
    saveDatabase(db);
    res.json({ deleted: true });
  });

  app.patch('/api/settings/paywall', requireRole('super_admin'), (req, res) => {
    db.meta.paywallEnabled = Boolean(req.body?.enabled);
    saveDatabase(db);
    res.json({ paywallEnabled: db.meta.paywallEnabled });
  });

  app.get('/api/tips', requireRole('super_admin', 'editor'), (_req, res) => {
    res.json(db.tips || []);
  });

  app.post('/api/tips', (req, res) => {
    const name = stripTags(String(req.body?.name || '')).slice(0, 80);
    const email = String(req.body?.email || '').trim().slice(0, 120);
    const subject = stripTags(String(req.body?.subject || 'Redaksi')).slice(0, 40);
    const message = stripTags(String(req.body?.message || '')).slice(0, 2000);
    if (!name || !email || !message) {
      res.status(400).json({ error: 'Nama, email, dan pesan wajib diisi' });
      return;
    }
    const tip: TipRecord = {
      id: `tip-${Date.now()}`,
      name,
      email,
      subject,
      message,
      createdAt: new Date().toISOString(),
    };
    if (!db.tips) db.tips = [];
    db.tips.unshift(tip);
    saveDatabase(db);
    res.status(201).json(tip);
  });

  app.delete('/api/tips/:id', requireRole('super_admin', 'editor'), (req, res) => {
    if (!db.tips) db.tips = [];
    db.tips = db.tips.filter((t) => t.id !== req.params.id);
    saveDatabase(db);
    res.json({ deleted: true });
  });

  // ===== KOLOM PEMBACA (PUISI, CERPEN, ESAI & KARYA LAIN) =====
  const sanitizePlainMultiline = (raw: string, maxLen: number): string => {
    return raw
      .replace(/\r\n?/g, '\n')
      .replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, '')
      .replace(/<style\b[^>]*>[\s\S]*?<\/style>/gi, '')
      .replace(/<[^>]+>/g, '')
      .split('\n')
      .map((line) => line.replace(/[ \t]+$/g, ''))
      .join('\n')
      .replace(/\n{4,}/g, '\n\n\n')
      .trim()
      .slice(0, maxLen);
  };

  const saveReaderWorkImageDataUrl = (rawDataUrl: string): string => {
    const match = /^data:(image\/(?:jpeg|png|webp|gif));base64,([A-Za-z0-9+/=\s]+)$/.exec(rawDataUrl.trim());
    if (!match) {
      throw new Error('Format foto tidak didukung. Gunakan JPG, PNG, WebP, atau GIF.');
    }
    const mime = match[1];
    const base64Body = match[2].replace(/\s+/g, '');
    if (base64Body.length > Math.ceil(MAX_READER_IMAGE_BYTES * 1.37)) {
      throw new Error('Ukuran foto terlalu besar. Maksimal 4 MB.');
    }
    const buf = Buffer.from(base64Body, 'base64');
    if (buf.length < 16 || buf.length > MAX_READER_IMAGE_BYTES) {
      throw new Error('Ukuran foto tidak valid atau melebihi batas 4 MB.');
    }

    const isJpeg = buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff;
    const isPng =
      buf.length >= 8 &&
      buf.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]));
    const header6 = buf.subarray(0, 6).toString('ascii');
    const isGif = header6 === 'GIF87a' || header6 === 'GIF89a';
    const isWebp =
      buf.length >= 12 &&
      buf.subarray(0, 4).toString('ascii') === 'RIFF' &&
      buf.subarray(8, 12).toString('ascii') === 'WEBP';

    let ext: 'jpg' | 'png' | 'webp' | 'gif' | null = null;
    if (mime === 'image/jpeg' && isJpeg) ext = 'jpg';
    else if (mime === 'image/png' && isPng) ext = 'png';
    else if (mime === 'image/webp' && isWebp) ext = 'webp';
    else if (mime === 'image/gif' && isGif) ext = 'gif';

    if (!ext) {
      throw new Error('Isi berkas foto tidak sesuai dengan format gambar yang diizinkan.');
    }

    fs.mkdirSync(READER_UPLOADS_DIR, { recursive: true });
    const filename = `rw-${Date.now()}-${crypto.randomBytes(6).toString('hex')}.${ext}`;
    const destPath = path.resolve(READER_UPLOADS_DIR, filename);
    if (!destPath.startsWith(READER_UPLOADS_DIR + path.sep)) {
      throw new Error('Lokasi penyimpanan foto tidak valid.');
    }
    fs.writeFileSync(destPath, buf);
    return `${READER_UPLOAD_URL_PREFIX}${filename}`;
  };

  const deleteReaderWorkImageFile = (imageUrl?: string) => {
    if (!imageUrl || !imageUrl.startsWith(READER_UPLOAD_URL_PREFIX)) return;
    const filename = imageUrl.slice(READER_UPLOAD_URL_PREFIX.length);
    if (!READER_UPLOAD_FILENAME_RE.test(filename)) return;
    const targetPath = path.resolve(READER_UPLOADS_DIR, filename);
    if (!targetPath.startsWith(READER_UPLOADS_DIR + path.sep)) return;
    try {
      if (fs.existsSync(targetPath)) fs.unlinkSync(targetPath);
    } catch {
      // ignore cleanup error
    }
  };

  const toPublicReaderWork = (w: ReaderWorkRecord) => ({
    id: w.id,
    slug: w.slug,
    title: w.title,
    category: w.category,
    authorName: w.authorName,
    authorCity: w.authorCity || '',
    authorBio: w.authorBio || '',
    content: w.content,
    excerpt: w.excerpt,
    imageUrl: w.imageUrl && w.imageUrl.startsWith(READER_UPLOAD_URL_PREFIX) ? w.imageUrl : '',
    responsibilityAccepted: Boolean(w.responsibilityAccepted),
    status: w.status,
    views: w.views || 0,
    likes: w.likes || 0,
    createdAt: w.createdAt,
    updatedAt: w.updatedAt,
  });

  app.get('/api/uploads/reader-works/:filename', (req, res) => {
    const filename = String(req.params.filename || '');
    if (!READER_UPLOAD_FILENAME_RE.test(filename)) {
      res.status(400).end();
      return;
    }
    const filePath = path.resolve(READER_UPLOADS_DIR, filename);
    if (!filePath.startsWith(READER_UPLOADS_DIR + path.sep) || !fs.existsSync(filePath)) {
      res.status(404).end();
      return;
    }
    const mimeByExt: Record<string, string> = {
      '.jpg': 'image/jpeg',
      '.png': 'image/png',
      '.webp': 'image/webp',
      '.gif': 'image/gif',
    };
    const contentType = mimeByExt[path.extname(filename).toLowerCase()] || 'application/octet-stream';
    res.setHeader('Content-Type', contentType);
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Content-Security-Policy', "default-src 'none'; sandbox");
    res.setHeader('Cache-Control', 'public, max-age=604800, immutable');
    res.sendFile(filePath);
  });

  app.get('/api/reader-works', (req, res) => {
    const category = String(req.query.category || '').trim();
    const q = String(req.query.q || '').trim().toLowerCase();
    const sort = String(req.query.sort || 'newest').trim().toLowerCase();
    const page = Math.max(1, Number(req.query.page) || 1);
    const limit = Math.min(50, Math.max(1, Number(req.query.limit) || 12));

    let items = (db.readerWorks || []).filter((w) => w.status === 'published');
    if (category && category !== 'Semua' && category !== 'semua') {
      items = items.filter((w) => w.category.toLowerCase() === category.toLowerCase());
    }
    if (q) {
      items = items.filter(
        (w) =>
          w.title.toLowerCase().includes(q) ||
          w.authorName.toLowerCase().includes(q) ||
          (w.authorCity || '').toLowerCase().includes(q) ||
          w.content.toLowerCase().includes(q)
      );
    }

    if (sort === 'popular') {
      items.sort((a, b) => (b.likes * 3 + b.views) - (a.likes * 3 + a.views));
    } else {
      items.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
    }

    const total = items.length;
    const totalPages = Math.max(1, Math.ceil(total / limit));
    const safePage = Math.min(page, totalPages);
    const slice = items.slice((safePage - 1) * limit, safePage * limit).map(toPublicReaderWork);

    res.json({
      items: slice,
      total,
      page: safePage,
      limit,
      totalPages,
    });
  });

  app.get('/api/reader-works/admin', requireRole('super_admin', 'editor'), (_req, res) => {
    const items = (db.readerWorks || [])
      .slice()
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
    res.json(items);
  });

  app.get('/api/reader-works/:slugOrId', (req, res) => {
    const key = String(req.params.slugOrId || '').trim();
    const work = (db.readerWorks || []).find((w) => w.slug === key || w.id === key);
    if (!work) {
      res.status(404).json({ error: 'Karya pembaca tidak ditemukan.' });
      return;
    }
    const sess = getSessionFromRequest(req);
    if (work.status !== 'published' && (!sess || !['super_admin', 'editor'].includes(sess.role))) {
      res.status(404).json({ error: 'Karya pembaca tidak ditemukan.' });
      return;
    }
    res.json(toPublicReaderWork(work));
  });

  app.post('/api/reader-works', (req, res) => {
    const ip = getClientIp(req);
    const now = Date.now();
    const recent = (readerWorkRateLimiter.get(ip) || []).filter((ts) => now - ts < READER_WORK_WINDOW_MS);
    if (recent.length >= READER_WORK_MAX_PER_WINDOW) {
      res.status(429).json({
        error: 'Terlalu banyak pengiriman karya dalam waktu singkat. Silakan coba lagi beberapa menit lagi.',
      });
      return;
    }

    const title = stripTags(String(req.body?.title || '')).trim().slice(0, 160);
    const rawCat = String(req.body?.category || 'Puisi').trim() as ReaderWorkCategory;
    const category: ReaderWorkCategory = VALID_READER_WORK_CATEGORIES.includes(rawCat) ? rawCat : 'Karya Lain';
    const authorName = stripTags(String(req.body?.authorName || '')).trim().slice(0, 80);
    const authorCity = stripTags(String(req.body?.authorCity || '')).trim().slice(0, 80);
    const authorEmail = String(req.body?.authorEmail || '').trim().slice(0, 120);
    const authorBio = stripTags(String(req.body?.authorBio || '')).trim().slice(0, 240);
    const content = sanitizePlainMultiline(String(req.body?.content || ''), 25000);
    const responsibilityAccepted = req.body?.responsibilityAccepted === true;

    if (!responsibilityAccepted) {
      res.status(400).json({
        error: 'Anda wajib menyetujui pernyataan tanggung jawab penuh atas karya yang dikirimkan.',
      });
      return;
    }
    if (title.length < 3) {
      res.status(400).json({ error: 'Judul karya minimal 3 karakter.' });
      return;
    }
    if (authorName.length < 2) {
      res.status(400).json({ error: 'Nama penulis atau nama pena minimal 2 karakter.' });
      return;
    }
    if (authorEmail && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(authorEmail)) {
      res.status(400).json({ error: 'Format email penulis tidak valid.' });
      return;
    }
    if (content.length < 20) {
      res.status(400).json({ error: 'Isi naskah karya minimal 20 karakter.' });
      return;
    }

    if (!Array.isArray(db.readerWorks)) db.readerWorks = [];
    const baseSlug = makeSlug(title);
    let slug = baseSlug;
    let suffix = 2;
    while (db.readerWorks.some((w) => w.slug === slug)) {
      slug = `${baseSlug}-${suffix++}`;
    }

    const excerptSource = content.replace(/\n{2,}/g, ' / ').replace(/\n/g, ' ').trim();
    const excerpt =
      category === 'Puisi'
        ? content.split('\n').slice(0, 4).join('\n').slice(0, 200)
        : excerptSource.length > 200
          ? `${excerptSource.slice(0, 197).trim()}…`
          : excerptSource;

    let savedImageUrl = '';
    const rawImageDataUrl = typeof req.body?.imageDataUrl === 'string' ? req.body.imageDataUrl.trim() : '';
    if (rawImageDataUrl) {
      try {
        savedImageUrl = saveReaderWorkImageDataUrl(rawImageDataUrl);
      } catch (err) {
        res.status(400).json({
          error: err instanceof Error ? err.message : 'Foto gagal diproses.',
        });
        return;
      }
    }

    const nowIso = new Date().toISOString();
    const work: ReaderWorkRecord = {
      id: `rw-${Date.now()}-${crypto.randomBytes(3).toString('hex')}`,
      slug,
      title,
      category,
      authorName,
      authorCity,
      authorEmail,
      authorBio,
      content,
      excerpt,
      imageUrl: savedImageUrl || undefined,
      responsibilityAccepted: true,
      status: 'published',
      views: 0,
      likes: 0,
      createdAt: nowIso,
      updatedAt: nowIso,
    };

    recent.push(now);
    readerWorkRateLimiter.set(ip, recent);

    try {
      db.readerWorks.unshift(work);
      saveDatabase(db);
    } catch (err) {
      deleteReaderWorkImageFile(savedImageUrl);
      throw err;
    }
    res.status(201).json(toPublicReaderWork(work));
  });

  app.post('/api/reader-works/:id/view', (req, res) => {
    const work = (db.readerWorks || []).find((w) => w.id === req.params.id && w.status === 'published');
    if (!work) {
      res.status(404).json({ error: 'Karya pembaca tidak ditemukan.' });
      return;
    }
    work.views = (work.views || 0) + 1;
    saveDatabase(db);
    res.json({ views: work.views });
  });

  app.post('/api/reader-works/:id/like', (req, res) => {
    const work = (db.readerWorks || []).find((w) => w.id === req.params.id && w.status === 'published');
    if (!work) {
      res.status(404).json({ error: 'Karya pembaca tidak ditemukan.' });
      return;
    }
    work.likes = (work.likes || 0) + 1;
    saveDatabase(db);
    res.json({ likes: work.likes });
  });

  app.patch('/api/reader-works/:id', requireRole('super_admin', 'editor'), (req, res) => {
    const actor = getActor(req);
    const work = (db.readerWorks || []).find((w) => w.id === req.params.id);
    if (!work) {
      res.status(404).json({ error: 'Karya pembaca tidak ditemukan.' });
      return;
    }
    const nextStatus = req.body?.status === 'pending' ? 'pending' : 'published';
    work.status = nextStatus;
    work.updatedAt = new Date().toISOString();
    appendAudit('MODERATE_READER_WORK', actor.username, actor.role, {
      target: work.id,
      detail: `${nextStatus === 'published' ? 'Menayangkan' : 'Menyembunyikan'} karya "${work.title}"`,
      ip: getClientIp(req),
    });
    saveDatabase(db);
    res.json(work);
  });

  app.delete('/api/reader-works/:id', requireRole('super_admin', 'editor'), (req, res) => {
    const actor = getActor(req);
    if (!Array.isArray(db.readerWorks)) db.readerWorks = [];
    const target = db.readerWorks.find((w) => w.id === req.params.id);
    if (!target) {
      res.status(404).json({ error: 'Karya pembaca tidak ditemukan.' });
      return;
    }
    db.readerWorks = db.readerWorks.filter((w) => w.id !== req.params.id);
    deleteReaderWorkImageFile(target.imageUrl);
    appendAudit('DELETE_READER_WORK', actor.username, actor.role, {
      target: target.id,
      detail: `Menghapus karya pembaca "${target.title}" oleh ${target.authorName}`,
      ip: getClientIp(req),
    });
    saveDatabase(db);
    res.json({ deleted: true });
  });

  app.get('/api/analytics', requireAuth, (_req, res) => {
    const published = db.posts.filter((p) => p.status === 'published');
    const totalWords = db.posts.reduce((s, p) => s + (p.wordCount || 0), 0);
    const totalViews = db.posts.reduce((s, p) => s + (p.views || 0), 0);
    const avgReadTime = published.length
      ? Number((published.reduce((s, p) => s + (p.readTimeMinutes || 1), 0) / published.length).toFixed(1))
      : 0;
    const seoComplete = db.posts.filter((p) => p.seo?.title && p.seo?.description).length;
    const imagesReady = db.posts.filter((p) => Boolean(p.featuredImage)).length;

    const monthlyMap = new Map<string, { month: string; count: number; views: number }>();
    for (const p of published) {
      const m = p.date.slice(0, 7);
      const cur = monthlyMap.get(m) || { month: m, count: 0, views: 0 };
      cur.count += 1;
      cur.views += p.views || 0;
      monthlyMap.set(m, cur);
    }
    const monthlyPosts = Array.from(monthlyMap.values())
      .sort((a, b) => a.month.localeCompare(b.month))
      .slice(-12);

    const catMap = new Map<string, { name: string; count: number; views: number }>();
    for (const p of published) {
      const cur = catMap.get(p.category) || { name: p.category, count: 0, views: 0 };
      cur.count += 1;
      cur.views += p.views || 0;
      catMap.set(p.category, cur);
    }
    const categoryBreakdown = Array.from(catMap.values()).sort((a, b) => b.count - a.count);

    const topArticles = published
      .slice()
      .sort((a, b) => (b.views || 0) - (a.views || 0))
      .slice(0, 7)
      .map((p) => ({
        id: p.id,
        slug: p.slug,
        title: p.title,
        category: p.category,
        views: p.views || 0,
        date: p.date,
      }));

    res.json({
      summary: {
        totalPosts: db.posts.length,
        publishedPosts: published.length,
        draftPosts: db.posts.length - published.length,
        premiumPosts: db.posts.filter((p) => p.isPremium).length,
        totalViews,
        totalWords,
        avgReadTime,
        totalSubscribers: db.subscribers.length,
        totalComments: db.comments.length,
        seoCompletePercent: db.posts.length ? Math.round((seoComplete / db.posts.length) * 100) : 100,
        imagesReadyPercent: db.posts.length ? Math.round((imagesReady / db.posts.length) * 100) : 100,
      },
      monthlyPosts,
      categoryBreakdown,
      topArticles,
    });
  });

  // ===== KURASI & SCRAPER BERITA NASIONAL =====
  app.get('/api/scraper/presets', requireRole('super_admin', 'editor', 'writer'), (_req, res) => {
    res.json({ presets: SCRAPER_PRESETS });
  });

  app.post('/api/scraper/fetch-feed', requireRole('super_admin', 'editor', 'writer'), async (req, res) => {
    const feedUrl = sanitizePublicHttpUrl(req.body?.feedUrl);
    if (!feedUrl) {
      res.status(400).json({ error: 'URL feed RSS tidak valid atau mengarah ke jaringan internal.' });
      return;
    }
    const limit = Math.min(40, Math.max(1, Number(req.body?.limit || 20)));
    try {
      const feed = await fetchRssFeed(feedUrl, limit);
      const existingUrls = new Set(
        db.posts.map((p) => (p.sourceUrl || '').trim().toLowerCase()).filter(Boolean)
      );
      const existingTitles = new Set(
        db.posts.map((p) => p.title.trim().toLowerCase())
      );
      const items = feed.items.map((item) => ({
        ...item,
        alreadyImported:
          existingUrls.has(item.link.trim().toLowerCase()) ||
          existingTitles.has(item.title.trim().toLowerCase()),
      }));
      res.json({ ...feed, items });
    } catch (err) {
      res.status(502).json({
        error: err instanceof Error ? err.message : 'Gagal mengambil feed RSS dari media sumber.',
      });
    }
  });

  app.post('/api/scraper/fetch-article', requireRole('super_admin', 'editor', 'writer'), async (req, res) => {
    const url = sanitizePublicHttpUrl(req.body?.url);
    if (!url) {
      res.status(400).json({ error: 'URL artikel tidak valid atau mengarah ke jaringan internal.' });
      return;
    }
    const fallback = {
      sourceName: stripTags(String(req.body?.sourceName || '')).trim().slice(0, 80) || undefined,
      title: stripTags(String(req.body?.title || '')).trim().slice(0, 220) || undefined,
      excerpt: stripTags(String(req.body?.excerpt || '')).trim().slice(0, 280) || undefined,
      imageUrl: sanitizePublicHttpUrl(req.body?.imageUrl) || undefined,
      pubDate: typeof req.body?.pubDate === 'string' ? req.body.pubDate : undefined,
    };
    try {
      const article = await scrapeArticleUrl(url, fallback);
      res.json(article);
    } catch (err) {
      if (fallback.title && fallback.excerpt) {
        const plain = fallback.excerpt;
        res.json({
          title: fallback.title,
          excerpt: fallback.excerpt,
          plainContent: plain,
          htmlContent: simpleTextToCleanHtml(plain),
          featuredImage: fallback.imageUrl || '',
          author: fallback.sourceName || 'Redaksi Sumber',
          sourceName: fallback.sourceName || 'Media Nasional',
          sourceUrl: url,
          publishedAt: fallback.pubDate || new Date().toISOString(),
          wordCount: calcWordCount(plain),
          extractionNote:
            err instanceof Error
              ? `${err.message} Ringkasan dari RSS tetap dimuat agar dapat Anda lengkapi di editor.`
              : 'Halaman sumber membatasi pembacaan penuh. Ringkasan dari RSS dimuat agar dapat Anda lengkapi di editor.',
        });
        return;
      }
      res.status(502).json({
        error: err instanceof Error ? err.message : 'Gagal mengambil isi artikel dari URL sumber.',
      });
    }
  });

  app.post('/api/scraper/import', requireRole('super_admin', 'editor', 'writer'), (req, res) => {
    const body = req.body || {};
    const title = stripTags(String(body.title || '')).trim().slice(0, 220);
    const sourceUrl = sanitizePublicHttpUrl(body.sourceUrl);
    if (!title) {
      res.status(400).json({ error: 'Judul berita wajib ada.' });
      return;
    }
    if (sourceUrl && db.posts.some((p) => (p.sourceUrl || '').trim().toLowerCase() === sourceUrl.toLowerCase())) {
      res.status(409).json({ error: 'Berita dari URL sumber ini sudah pernah diimpor sebelumnya.' });
      return;
    }

    const rawContent = String(body.content || body.plainContent || body.excerpt || '').trim();
    const content = sanitizeServerHtml(simpleTextToCleanHtml(rawContent || title));
    const requestedCatRaw = stripTags(String(body.category || '')).trim().slice(0, 60);
    const requestedSlug = requestedCatRaw ? makeSlug(requestedCatRaw) : 'auto';
    const rawExcerptForClass = stripTags(String(body.excerpt || '')).trim().slice(0, 260);
    const classification = classifyArticleCategory({
      title,
      excerpt: rawExcerptForClass,
      content,
      sourceUrl,
      defaultCategorySlug: requestedSlug === 'auto' ? 'nasional' : requestedSlug,
    });
    const isGenericRequest =
      !requestedCatRaw ||
      requestedSlug === 'auto' ||
      requestedSlug === 'nasional' ||
      requestedSlug === 'berita';
    const resolvedPrimarySlug = isGenericRequest ? classification.primarySlug : requestedSlug;
    const foundCat =
      db.categories.find((c) => c.slug === resolvedPrimarySlug) ||
      db.categories.find((c) => c.slug === requestedSlug);
    const finalCatName = foundCat?.name || requestedCatRaw || 'Nasional';
    const finalCatSlug = foundCat?.slug || resolvedPrimarySlug || 'nasional';

    const assignedCategories: Array<{ id: number; name: string; slug: string }> = [
      foundCat
        ? { id: foundCat.id, name: foundCat.name, slug: foundCat.slug }
        : { id: Date.now(), name: finalCatName, slug: finalCatSlug },
    ];
    for (const extraSlug of classification.extraSlugs) {
      if (extraSlug === finalCatSlug) continue;
      const extraCat = db.categories.find((c) => c.slug === extraSlug);
      if (extraCat && !assignedCategories.some((c) => c.slug === extraCat.slug)) {
        assignedCategories.push({ id: extraCat.id, name: extraCat.name, slug: extraCat.slug });
      }
    }

    let slug = makeSlug(title);
    if (db.posts.some((p) => p.slug === slug)) {
      slug = `${slug}-${Date.now().toString().slice(-4)}`;
    }

    const sourceName = stripTags(String(body.sourceName || 'Media Nasional')).trim().slice(0, 80) || 'Media Nasional';
    const safeFeaturedImage = sanitizePublicHttpUrl(body.featuredImage);
    const excerpt =
      rawExcerptForClass ||
      `${stripTags(content).slice(0, 200)}…`;
    const now = new Date().toISOString();
    const parsedDate = body.publishedAt ? new Date(String(body.publishedAt)) : null;
    const articleDate = parsedDate && !Number.isNaN(parsedDate.getTime()) ? parsedDate.toISOString() : now;
    const status: 'published' | 'draft' = body.status === 'published' ? 'published' : 'draft';
    const actor = getActor(req);

    const tagMap = new Map<string, { id: number; name: string; slug: string }>();
    let tagSeq = Date.now() + 1;
    for (const c of assignedCategories) {
      if (!tagMap.has(c.slug)) tagMap.set(c.slug, { id: tagSeq++, name: c.name, slug: c.slug });
    }
    const sourceSlug = makeSlug(sourceName);
    if (sourceSlug && !tagMap.has(sourceSlug)) {
      tagMap.set(sourceSlug, { id: tagSeq++, name: sourceName, slug: sourceSlug });
    }

    const newPost: ArticleRecord = {
      id: `node-${Date.now()}-${crypto.randomBytes(2).toString('hex')}`,
      slug,
      title,
      excerpt,
      content,
      date: articleDate,
      modified: now,
      status,
      author: actor.displayName || 'Redaksi Bergulir',
      editor: '',
      sourceName,
      sourceUrl,
      dateline: '',
      photoCredit: safeFeaturedImage ? sourceName : '',
      category: finalCatName,
      categorySlug: finalCatSlug,
      categories: assignedCategories,
      tags: Array.from(tagMap.values()),
      featuredImage: safeFeaturedImage,
      imageCaption: title.slice(0, 180),
      imageFrame: body.imageFrame !== undefined ? Boolean(body.imageFrame) : true,
      readTimeMinutes: calcReadTime(content),
      wordCount: calcWordCount(content),
      sticky: false,
      isPremium: false,
      views: 0,
      seo: {
        title: title.slice(0, 120),
        description: excerpt.slice(0, 160),
        canonical: `https://bergulir.com/${slug}/`,
        ogImage: safeFeaturedImage,
      },
      source: 'node-cms',
    };

    if (!foundCat) {
      db.categories.push({ id: Date.now(), name: finalCatName, slug: finalCatSlug, count: status === 'published' ? 1 : 0 });
    }
    db.posts.unshift(newPost);
    appendAudit('SCRAPER_IMPORT', actor.username, actor.role, {
      target: slug,
      detail: `${status} · ${finalCatName} · Sumber: ${sourceName}`,
      ip: getClientIp(req),
    });
    recomputeCategoryCounts();
    saveDatabase(db);
    res.status(201).json(newPost);
  });

  // ===== AUTO-SCANNER & AUTO-PUBLISHER KURASI NASIONAL =====
  let isAutoScanRunning = false;

  const getScraperAutoConfig = (): ScraperAutoConfigRecord => {
    const raw = db.meta.scraperAuto;
    const validIds = Array.isArray(raw?.presetIds)
      ? raw.presetIds.filter((id) => VALID_PRESET_ID_SET.has(id))
      : [];
    return {
      ...DEFAULT_SCRAPER_AUTO_CONFIG,
      ...(raw || {}),
      intervalMinutes: Math.min(120, Math.max(5, Number(raw?.intervalMinutes ?? 15) || 15)),
      maxPerFeedPerRun: Math.min(5, Math.max(1, Number(raw?.maxPerFeedPerRun ?? 2) || 2)),
      presetIds: validIds.length > 0 ? validIds : DEFAULT_AUTO_SCRAPER_PRESET_IDS.slice(),
      totalAutoImported: Number(raw?.totalAutoImported || 0),
    };
  };

  const runAutoScraperCycle = async (trigger: 'schedule' | 'manual', actorLabel = 'auto-kurator') => {
    if (isAutoScanRunning) {
      return {
        imported: 0,
        skipped: 0,
        errors: ['Pemindaian otomatis sedang berlangsung.'],
        config: getScraperAutoConfig(),
        importedArticles: [] as Array<{ id: string; slug: string; title: string; category: string; sourceName: string; status: 'published' | 'draft' }>,
      };
    }

    isAutoScanRunning = true;
    const cfg = getScraperAutoConfig();
    db.meta.scraperAuto = { ...cfg, lastRunStatus: 'running' };

    const importedArticles: Array<{
      id: string;
      slug: string;
      title: string;
      category: string;
      sourceName: string;
      status: 'published' | 'draft';
    }> = [];
    const errors: string[] = [];
    let skipped = 0;

    try {
      const activePresets = cfg.presetIds
        .map((id) => SCRAPER_PRESETS.find((p) => p.id === id))
        .filter((p): p is NonNullable<typeof p> => Boolean(p));

      const existingUrls = new Set(
        db.posts.map((p) => (p.sourceUrl || '').trim().toLowerCase()).filter(Boolean)
      );
      const existingTitles = new Set(
        db.posts.map((p) => p.title.trim().toLowerCase())
      );

      const maxTotalPerCycle = 28;

      for (const preset of activePresets) {
        if (importedArticles.length >= maxTotalPerCycle) break;

        let feed;
        try {
          feed = await fetchRssFeed(preset.url, Math.max(6, cfg.maxPerFeedPerRun * 4));
        } catch (err) {
          errors.push(`${preset.name}: ${err instanceof Error ? err.message : 'Gagal membaca feed'}`);
          continue;
        }

        let importedFromFeed = 0;

        for (const item of feed.items) {
          if (importedFromFeed >= cfg.maxPerFeedPerRun || importedArticles.length >= maxTotalPerCycle) break;

          const normUrl = item.link.trim().toLowerCase();
          const normTitle = item.title.trim().toLowerCase();
          if (existingUrls.has(normUrl) || existingTitles.has(normTitle)) {
            skipped += 1;
            continue;
          }

          let extracted;
          try {
            extracted = await scrapeArticleUrl(item.link, {
              sourceName: item.sourceName || preset.sourceName,
              title: item.title,
              excerpt: item.excerpt,
              imageUrl: item.imageUrl,
              pubDate: item.pubDate,
            });
          } catch {
            // Fall back to RSS summary cleanly so feed updates still succeed if full page blocks bots
            extracted = {
              title: item.title,
              excerpt: item.excerpt,
              plainContent: item.excerpt || item.title,
              htmlContent: simpleTextToCleanHtml(item.excerpt || item.title),
              featuredImage: sanitizePublicHttpUrl(item.imageUrl),
              author: preset.sourceName,
              sourceName: preset.sourceName,
              sourceUrl: item.link,
              publishedAt: item.pubDate || new Date().toISOString(),
              wordCount: calcWordCount(item.excerpt || item.title),
            };
          }

          const finalTitle = stripTags(extracted.title || item.title).trim().slice(0, 220);
          if (!finalTitle) {
            skipped += 1;
            continue;
          }
          const finalSourceUrl = sanitizePublicHttpUrl(extracted.sourceUrl || item.link);
          if (
            (finalSourceUrl && existingUrls.has(finalSourceUrl.toLowerCase())) ||
            existingTitles.has(finalTitle.toLowerCase())
          ) {
            skipped += 1;
            continue;
          }

          const rawBody = (extracted.plainContent || extracted.excerpt || item.excerpt || finalTitle).trim();
          const content = sanitizeServerHtml(simpleTextToCleanHtml(rawBody));
          const excerpt =
            stripTags(extracted.excerpt || item.excerpt || '').trim().slice(0, 260) ||
            `${stripTags(content).slice(0, 200)}…`;
          const safeImage = sanitizePublicHttpUrl(extracted.featuredImage || item.imageUrl);
          const now = new Date().toISOString();
          const parsedPub = extracted.publishedAt ? new Date(extracted.publishedAt) : null;
          const articleDate =
            parsedPub && !Number.isNaN(parsedPub.getTime()) ? parsedPub.toISOString() : now;

          let slug = makeSlug(finalTitle);
          if (db.posts.some((p) => p.slug === slug)) {
            slug = `${slug}-${Date.now().toString().slice(-4)}`;
          }
          const status: 'published' | 'draft' = cfg.autoPublish ? 'published' : 'draft';
          const sourceName = stripTags(extracted.sourceName || preset.sourceName).trim().slice(0, 80) || preset.sourceName;

          const classification = classifyArticleCategory({
            title: finalTitle,
            excerpt,
            content,
            sourceUrl: finalSourceUrl,
            defaultCategorySlug: preset.defaultCategorySlug,
          });
          const matchedCat =
            db.categories.find((c) => c.slug === classification.primarySlug) ||
            db.categories.find((c) => c.slug === preset.defaultCategorySlug);
          const targetCatName = matchedCat?.name || preset.topic || 'Nasional';
          const targetCatSlug = matchedCat?.slug || classification.primarySlug || preset.defaultCategorySlug || 'nasional';

          const assignedCategories: Array<{ id: number; name: string; slug: string }> = [
            matchedCat
              ? { id: matchedCat.id, name: matchedCat.name, slug: matchedCat.slug }
              : { id: Date.now(), name: targetCatName, slug: targetCatSlug },
          ];
          for (const extraSlug of classification.extraSlugs) {
            if (extraSlug === targetCatSlug) continue;
            const extraCat = db.categories.find((c) => c.slug === extraSlug);
            if (extraCat && !assignedCategories.some((c) => c.slug === extraCat.slug)) {
              assignedCategories.push({ id: extraCat.id, name: extraCat.name, slug: extraCat.slug });
            }
          }

          const tagMap = new Map<string, { id: number; name: string; slug: string }>();
          let tagSeq = Date.now() + 1;
          for (const c of assignedCategories) {
            if (!tagMap.has(c.slug)) tagMap.set(c.slug, { id: tagSeq++, name: c.name, slug: c.slug });
          }
          const sourceSlug = makeSlug(sourceName);
          if (sourceSlug && !tagMap.has(sourceSlug)) {
            tagMap.set(sourceSlug, { id: tagSeq++, name: sourceName, slug: sourceSlug });
          }

          const newPost: ArticleRecord = {
            id: `node-${Date.now()}-${crypto.randomBytes(2).toString('hex')}`,
            slug,
            title: finalTitle,
            excerpt,
            content,
            date: articleDate,
            modified: now,
            status,
            author: 'Redaksi Bergulir',
            editor: '',
            sourceName,
            sourceUrl: finalSourceUrl,
            dateline: '',
            photoCredit: safeImage ? sourceName : '',
            category: targetCatName,
            categorySlug: targetCatSlug,
            categories: assignedCategories,
            tags: Array.from(tagMap.values()),
            featuredImage: safeImage,
            imageCaption: finalTitle.slice(0, 180),
            imageFrame: cfg.autoFrame,
            readTimeMinutes: calcReadTime(content),
            wordCount: calcWordCount(content),
            sticky: false,
            isPremium: false,
            views: 0,
            seo: {
              title: finalTitle.slice(0, 120),
              description: excerpt.slice(0, 160),
              canonical: `https://bergulir.com/${slug}/`,
              ogImage: safeImage,
            },
            source: 'node-cms',
          };

          if (!matchedCat) {
            db.categories.push({ id: Date.now(), name: targetCatName, slug: targetCatSlug, count: 0 });
          }

          db.posts.unshift(newPost);
          existingUrls.add(normUrl);
          if (finalSourceUrl) existingUrls.add(finalSourceUrl.toLowerCase());
          existingTitles.add(normTitle);
          existingTitles.add(finalTitle.toLowerCase());
          importedFromFeed += 1;

          importedArticles.push({
            id: newPost.id,
            slug: newPost.slug,
            title: newPost.title,
            category: newPost.category,
            sourceName: newPost.sourceName || sourceName,
            status: newPost.status,
          });
        }
      }

      const nowIso = new Date().toISOString();
      const summary =
        importedArticles.length > 0
          ? `${importedArticles.length} berita baru ${cfg.autoPublish ? 'diterbitkan' : 'disimpan sebagai draf'} (${skipped} duplikat dilewati)${errors.length ? `, ${errors.length} sumber terkendala` : ''}.`
          : `Tidak ada berita baru (${skipped} duplikat dilewati)${errors.length ? `, ${errors.length} sumber terkendala` : ''}.`;

      db.meta.scraperAuto = {
        ...getScraperAutoConfig(),
        lastRunAt: nowIso,
        lastRunStatus: errors.length > 0 && importedArticles.length === 0 ? 'error' : 'ok',
        lastRunSummary: summary,
        totalAutoImported: (cfg.totalAutoImported || 0) + importedArticles.length,
      };

      if (importedArticles.length > 0) {
        db.posts.sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());
        recomputeCategoryCounts();
        appendAudit('SCRAPER_AUTO_RUN', actorLabel, trigger === 'manual' ? 'admin' : 'system', {
          detail: `${trigger} · ${summary}`,
        });
      }
      saveDatabase(db);

      return {
        imported: importedArticles.length,
        skipped,
        errors,
        config: getScraperAutoConfig(),
        importedArticles,
      };
    } finally {
      isAutoScanRunning = false;
    }
  };

  app.get('/api/scraper/auto-config', requireRole('super_admin', 'editor', 'writer'), (_req, res) => {
    const recentImported = db.posts
      .filter((p) => Boolean(p.sourceUrl))
      .slice(0, 12)
      .map((p) => ({
        id: p.id,
        slug: p.slug,
        title: p.title,
        category: p.category,
        sourceName: p.sourceName || 'Media Nasional',
        date: p.date,
        status: p.status,
      }));
    res.json({
      config: getScraperAutoConfig(),
      isRunning: isAutoScanRunning,
      presets: SCRAPER_PRESETS,
      recentImported,
    });
  });

  app.patch('/api/scraper/auto-config', requireRole('super_admin', 'editor'), (req, res) => {
    const body = req.body || {};
    const current = getScraperAutoConfig();
    const nextPresetIds = Array.isArray(body.presetIds)
      ? body.presetIds.map(String).filter((id: string) => VALID_PRESET_ID_SET.has(id))
      : current.presetIds;

    if (nextPresetIds.length === 0) {
      res.status(400).json({ error: 'Pilih minimal satu sumber media nasional untuk dipindai otomatis.' });
      return;
    }

    const updated: ScraperAutoConfigRecord = {
      ...current,
      enabled: body.enabled !== undefined ? Boolean(body.enabled) : current.enabled,
      intervalMinutes:
        body.intervalMinutes !== undefined
          ? Math.min(120, Math.max(5, Number(body.intervalMinutes) || current.intervalMinutes))
          : current.intervalMinutes,
      maxPerFeedPerRun:
        body.maxPerFeedPerRun !== undefined
          ? Math.min(5, Math.max(1, Number(body.maxPerFeedPerRun) || current.maxPerFeedPerRun))
          : current.maxPerFeedPerRun,
      autoPublish: body.autoPublish !== undefined ? Boolean(body.autoPublish) : current.autoPublish,
      autoFrame: body.autoFrame !== undefined ? Boolean(body.autoFrame) : current.autoFrame,
      presetIds: Array.from(new Set(nextPresetIds)),
    };

    db.meta.scraperAuto = updated;
    const actor = getActor(req);
    appendAudit('SCRAPER_AUTO_CONFIG', actor.username, actor.role, {
      detail: `Aktif: ${updated.enabled} · Interval: ${updated.intervalMinutes} mnt · ${updated.presetIds.length} sumber · Auto-tayang: ${updated.autoPublish}`,
      ip: getClientIp(req),
    });
    saveDatabase(db);

    const recentImported = db.posts
      .filter((p) => Boolean(p.sourceUrl))
      .slice(0, 12)
      .map((p) => ({
        id: p.id,
        slug: p.slug,
        title: p.title,
        category: p.category,
        sourceName: p.sourceName || 'Media Nasional',
        date: p.date,
        status: p.status,
      }));
    res.json({
      config: updated,
      isRunning: isAutoScanRunning,
      presets: SCRAPER_PRESETS,
      recentImported,
    });
  });

  app.post('/api/scraper/auto-run', requireRole('super_admin', 'editor', 'writer'), async (req, res) => {
    const actor = getActor(req);
    try {
      const result = await runAutoScraperCycle('manual', actor.username);
      res.json(result);
    } catch (err) {
      res.status(502).json({
        error: err instanceof Error ? err.message : 'Gagal menjalankan pemindaian otomatis.',
      });
    }
  });

  app.post('/api/sync-wordpress', requireRole('super_admin'), async (req, res) => {
    const rawSource = String(req.body?.sourceUrl || db.meta.sourceUrl || 'https://bergulir.com').trim().replace(/\/+$/, '');
    const safeUrl = isSafeExternalWpUrl(rawSource);
    if (!safeUrl) {
      res.status(400).json({ error: 'Alamat WordPress tidak valid atau tidak diizinkan.' });
      return;
    }

    try {
      const base = `${safeUrl.origin}/wp-json/wp/v2`;
      const [catsRes, tagsRes, pagesRes] = await Promise.all([
        fetchWpJson(`${base}/categories?per_page=100`),
        fetchWpJson(`${base}/tags?per_page=100`),
        fetchWpJson(`${base}/pages?per_page=100`),
      ]);

      const firstPostsRes = await fetchWpJson(`${base}/posts?per_page=50&page=1&_embed=1`);
      const totalPages = Math.min(20, Number(firstPostsRes.headers.get('x-wp-totalpages') || 1));
      const rawPosts: Array<Record<string, any>> = Array.isArray(firstPostsRes.data) ? [...firstPostsRes.data] : [];

      for (let p = 2; p <= totalPages; p++) {
        const pageRes = await fetchWpJson(`${base}/posts?per_page=50&page=${p}&_embed=1`);
        if (Array.isArray(pageRes.data)) rawPosts.push(...pageRes.data);
      }

      const catList: Array<Record<string, any>> = Array.isArray(catsRes.data) ? catsRes.data : [];
      const tagList: Array<Record<string, any>> = Array.isArray(tagsRes.data) ? tagsRes.data : [];
      const pageList: Array<Record<string, any>> = Array.isArray(pagesRes.data) ? pagesRes.data : [];

      const catMap = new Map(catList.map((c) => [c.id, c]));
      const tagMap = new Map(tagList.map((t) => [t.id, t]));

      let addedPosts = 0;
      let updatedPosts = 0;

      for (const p of rawPosts) {
        const wpId = Number(p.id);
        const embeddedMedia = p._embedded?.['wp:featuredmedia']?.[0];
        const imageUrl =
          embeddedMedia?.source_url ||
          embeddedMedia?.media_details?.sizes?.large?.source_url ||
          p.yoast_head_json?.og_image?.[0]?.url ||
          '';
        const authorRaw = p._embedded?.author?.[0]?.name || 'Redaksi Bergulir';
        const authorName = authorRaw === 'admin' ? 'Redaksi Bergulir' : authorRaw;

        const categories = (p.categories || [])
          .map((id: number) => {
            const c = catMap.get(id);
            return c ? { id: c.id, name: c.name, slug: c.slug } : null;
          })
          .filter(Boolean) as TaxonomyItem[];

        const tags = (p.tags || [])
          .map((id: number) => {
            const t = tagMap.get(id);
            return t ? { id: t.id, name: t.name, slug: t.slug } : null;
          })
          .filter(Boolean) as TaxonomyItem[];

        const primaryCategory =
          categories.find((c) => c.slug !== 'berita' && c.slug !== 'uncategorized') ||
          categories[0] || { id: 2, name: 'Berita', slug: 'berita' };

        const contentHtml = sanitizeServerHtml(p.content?.rendered || '');
        const cleanExcerpt =
          stripTags(p.excerpt?.rendered || '').slice(0, 260) || `${stripTags(contentHtml).slice(0, 220)}…`;

        const existingIndex = db.posts.findIndex((item) => item.wpId === wpId || item.slug === p.slug);
        if (existingIndex >= 0) {
          const prev = db.posts[existingIndex];
          if (new Date(p.modified || p.date).getTime() > new Date(prev.modified || prev.date).getTime()) {
            db.posts[existingIndex] = {
              ...prev,
              title: decodeHtmlEntities(p.title?.rendered || prev.title),
              excerpt: cleanExcerpt,
              content: contentHtml,
              modified: p.modified || p.date,
              featuredImage: imageUrl || prev.featuredImage,
              categories,
              tags,
              category: primaryCategory.name,
              categorySlug: primaryCategory.slug,
              wordCount: calcWordCount(contentHtml),
              readTimeMinutes: calcReadTime(contentHtml),
            };
            updatedPosts += 1;
          }
        } else {
          db.posts.push({
            id: String(wpId),
            wpId,
            slug: String(p.slug || makeSlug(p.title?.rendered || `post-${wpId}`)),
            title: decodeHtmlEntities(p.title?.rendered || ''),
            excerpt: cleanExcerpt,
            content: contentHtml,
            date: p.date || new Date().toISOString(),
            modified: p.modified || p.date || new Date().toISOString(),
            status: p.status === 'publish' ? 'published' : 'draft',
            author: authorName,
            category: primaryCategory.name,
            categorySlug: primaryCategory.slug,
            categories,
            tags,
            featuredImage: imageUrl,
            imageCaption: stripTags(embeddedMedia?.caption?.rendered || ''),
            originalUrl: p.link,
            readTimeMinutes: calcReadTime(contentHtml),
            wordCount: calcWordCount(contentHtml),
            sticky: Boolean(p.sticky),
            isPremium: false,
            views: 150,
            seo: {
              title: decodeHtmlEntities(p.yoast_head_json?.title || p.title?.rendered || ''),
              description: decodeHtmlEntities(p.yoast_head_json?.description || cleanExcerpt).slice(0, 160),
              canonical: p.yoast_head_json?.canonical || p.link || `${safeUrl.origin}/${p.slug}/`,
              ogImage: imageUrl,
            },
            source: 'wordpress-migration',
          });
          addedPosts += 1;
        }
      }

      db.posts.sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());

      const wpCats = catList
        .filter((c) => c.slug !== 'uncategorized')
        .map((c) => ({
          id: c.id,
          name: c.name,
          slug: c.slug,
          count: c.count || 0,
          description: c.description || `Kumpulan berita dan laporan terkini rubrik ${c.name} di Bergulir.com.`,
        }));
      const wpCatSlugs = new Set(wpCats.map((c) => c.slug));
      const preservedLocalCats = db.categories.filter(
        (c) => c.slug !== 'uncategorized' && !wpCatSlugs.has(c.slug)
      );
      db.categories = [...wpCats, ...preservedLocalCats];
      for (const regionCat of SULTENG_REGION_CATEGORIES) {
        if (!db.categories.some((c) => c.slug === regionCat.slug)) {
          const nextId = db.categories.reduce((m, c) => Math.max(m, Number(c.id || 0)), 112) + 1;
          db.categories.push({ id: nextId, ...regionCat, count: 0 });
        }
      }

      db.tags = tagList.map((t) => ({ id: t.id, name: t.name, slug: t.slug, count: t.count || 0 }));

      if (pageList.length > 0) {
        db.pages = pageList.map((p) => ({
          id: String(p.id),
          slug: String(p.slug),
          title: decodeHtmlEntities(p.title?.rendered || ''),
          content: sanitizeServerHtml(p.content?.rendered || ''),
          modified: p.modified || new Date().toISOString(),
        }));
      }

      recomputeCategoryCounts();
      const now = new Date().toISOString();
      db.meta.lastSyncedAt = now;
      db.meta.totalPostsMigrated = db.posts.length;
      db.meta.totalCategoriesMigrated = db.categories.length;
      db.meta.totalTagsMigrated = db.tags.length;
      db.meta.totalPagesMigrated = db.pages.length;
      saveDatabase(db);

      res.json({
        sourceUrl: safeUrl.origin,
        fetchedPosts: rawPosts.length,
        addedPosts,
        updatedPosts,
        totalPostsNow: db.posts.length,
        categoriesCount: db.categories.length,
        tagsCount: db.tags.length,
        pagesCount: db.pages.length,
        syncedAt: now,
      });
    } catch (error) {
      res.status(502).json({
        error: error instanceof Error ? error.message : 'Gagal terhubung ke REST API WordPress',
      });
    }
  });

  app.post('/api/import-wxr', requireRole('super_admin'), (req, res) => {
    const xml = String(req.body?.xmlContent || '');
    if (!xml.includes('<item>') && !xml.includes('<rss')) {
      res.status(400).json({ error: 'Berkas bukan format WordPress WXR XML yang valid.' });
      return;
    }

    const items = xml.split(/<item>/i).slice(1);
    let importedPosts = 0;
    let importedPages = 0;

    for (const rawItem of items) {
      const itemBlock = rawItem.split(/<\/item>/i)[0] || '';
      const postType = extractTagContent(itemBlock, 'wp:post_type') || 'post';
      const status = extractTagContent(itemBlock, 'wp:status') || 'publish';
      if (status !== 'publish' && status !== 'draft') continue;
      const title = extractTagContent(itemBlock, 'title');
      if (!title) continue;
      const rawContent = extractTagContent(itemBlock, 'content:encoded');
      const content = sanitizeServerHtml(rawContent);
      const slug = extractTagContent(itemBlock, 'wp:post_name') || makeSlug(title);
      const pubDate = extractTagContent(itemBlock, 'wp:post_date') || new Date().toISOString();

      if (postType === 'page') {
        if (!db.pages.some((pg) => pg.slug === slug)) {
          db.pages.push({
            id: `wxr-page-${Date.now()}-${importedPages}`,
            slug,
            title,
            content,
            modified: pubDate,
          });
          importedPages += 1;
        }
      } else if (postType === 'post') {
        if (!db.posts.some((p) => p.slug === slug)) {
          const catMatch = itemBlock.match(/<category domain="category"[^>]*><!\[CDATA\[([^\]]+)\]\]><\/category>/i);
          const category = catMatch ? catMatch[1].trim() : 'Berita';
          const categorySlug = makeSlug(category);
          const excerpt = extractTagContent(itemBlock, 'excerpt:encoded') || `${stripTags(content).slice(0, 220)}…`;

          db.posts.push({
            id: `wxr-${Date.now()}-${importedPosts}`,
            slug,
            title,
            excerpt,
            content,
            date: new Date(pubDate).toString() === 'Invalid Date' ? new Date().toISOString() : new Date(pubDate).toISOString(),
            modified: new Date().toISOString(),
            status: status === 'publish' ? 'published' : 'draft',
            author: extractTagContent(itemBlock, 'dc:creator') || 'Redaksi Bergulir',
            category,
            categorySlug,
            categories: [{ id: Date.now(), name: category, slug: categorySlug }],
            tags: [],
            featuredImage: '',
            readTimeMinutes: calcReadTime(content),
            wordCount: calcWordCount(content),
            sticky: false,
            isPremium: false,
            views: 0,
            seo: {
              title,
              description: stripTags(excerpt).slice(0, 160),
              canonical: `https://bergulir.com/${slug}/`,
              ogImage: '',
            },
            source: 'wxr-import',
          });
          importedPosts += 1;
        }
      }
    }

    db.posts.sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());
    recomputeCategoryCounts();
    saveDatabase(db);

    res.json({ importedPosts, importedPages, totalPostsNow: db.posts.length });
  });

  app.get('/api/export/json', requireRole('super_admin', 'editor'), (_req, res) => {
    const safeExport = { ...db, adminUsers: undefined, auditLogs: undefined };
    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    res.setHeader('Content-Disposition', 'attachment; filename="bergulir-node-backup.json"');
    res.send(JSON.stringify(safeExport, null, 2));
  });

  app.get('/api/export/csv', requireRole('super_admin', 'editor'), (_req, res) => {
    const header = ['id', 'slug', 'title', 'category', 'author', 'status', 'date', 'views', 'wordCount', 'isPremium', 'featuredImage', 'originalUrl'];
    const rows = db.posts.map((p) =>
      [p.id, p.slug, p.title, p.category, p.author, p.status, p.date, p.views, p.wordCount, p.isPremium, p.featuredImage, p.originalUrl || '']
        .map(escapeCsvCell)
        .join(',')
    );
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', 'attachment; filename="bergulir-artikel-arsip.csv"');
    res.send([header.join(','), ...rows].join('\n'));
  });

  app.get('/api/rss.xml', (req, res) => {
    const baseUrl = `${req.protocol}://${req.get('host')}`;
    const latest = db.posts
      .filter((p) => p.status === 'published' && !p.sourceUrl && !p.sourceName)
      .slice(0, 40);
    const itemsXml = latest
      .map(
        (p) => `
    <item>
      <title>${escapeXml(p.title)}</title>
      <link>${escapeXml(`${baseUrl}/?artikel=${encodeURIComponent(p.slug)}`)}</link>
      <guid isPermaLink="false">${escapeXml(p.id)}</guid>
      <pubDate>${new Date(p.date).toUTCString()}</pubDate>
      <category>${escapeXml(p.category)}</category>
      <description>${escapeXml(p.excerpt)}</description>
    </item>`
      )
      .join('');

    const rss = `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom">
  <channel>
    <title>Bergulir.com — Fakta yang Terus Bergulir</title>
    <link>${escapeXml(baseUrl)}</link>
    <description>Portal berita digital modern Bergulir.com</description>
    <language>id-ID</language>
    <lastBuildDate>${new Date().toUTCString()}</lastBuildDate>
    <atom:link href="${escapeXml(`${baseUrl}/api/rss.xml`)}" rel="self" type="application/rss+xml" />${itemsXml}
  </channel>
</rss>`;

    res.setHeader('Content-Type', 'application/rss+xml; charset=utf-8');
    res.send(rss);
  });

  app.get('/api/seo-audit', requireRole('super_admin', 'editor', 'writer'), (_req, res) => {
    const published = db.posts.filter((p) => p.status === 'published' && !p.sourceUrl && !p.sourceName);
    let missingDescCount = 0;
    let longTitleCount = 0;
    let missingImageCount = 0;
    let missingTagsCount = 0;
    let completeMetaCount = 0;

    const issues: Array<{
      id: string;
      slug: string;
      title: string;
      category: string;
      views: number;
      problems: string[];
    }> = [];

    for (const p of published) {
      const problems: string[] = [];
      const desc = (p.seo?.description || '').trim();
      const seoTitle = (p.seo?.title || p.title || '').trim();
      if (!desc || desc.length < 70) {
        missingDescCount += 1;
        problems.push('Deskripsi SEO kurang dari 70 karakter');
      }
      if (seoTitle.length > 75) {
        longTitleCount += 1;
        problems.push('Judul SEO terlalu panjang (>75 karakter)');
      }
      if (!p.featuredImage) {
        missingImageCount += 1;
        problems.push('Foto utama belum tersedia');
      }
      if (!p.tags || p.tags.length === 0) {
        missingTagsCount += 1;
        problems.push('Belum ada tag topik');
      }
      if (problems.length === 0) {
        completeMetaCount += 1;
      } else {
        issues.push({
          id: p.id,
          slug: p.slug,
          title: p.title,
          category: p.category,
          views: p.views || 0,
          problems,
        });
      }
    }

    const total = published.length || 1;
    const score = Math.max(
      0,
      Math.min(
        100,
        Math.round(
          ((total - missingDescCount) / total) * 35 +
            ((total - missingImageCount) / total) * 30 +
            ((total - missingTagsCount) / total) * 20 +
            ((total - longTitleCount) / total) * 15
        )
      )
    );

    const avgWords = published.length
      ? Math.round(published.reduce((s, p) => s + (p.wordCount || 0), 0) / published.length)
      : 0;

    const promoteCandidates = published
      .slice()
      .filter((p) => Boolean(p.featuredImage))
      .sort((a, b) => (b.views || 0) * 1.2 + (b.readTimeMinutes || 1) * 50 - ((a.views || 0) * 1.2 + (a.readTimeMinutes || 1) * 50))
      .slice(0, 8)
      .map((p) => ({
        id: p.id,
        slug: p.slug,
        title: p.title,
        category: p.category,
        views: p.views || 0,
        readTimeMinutes: p.readTimeMinutes || 1,
        date: p.date,
      }));

    res.json({
      score,
      totalPublished: published.length,
      completeMetaCount,
      missingDescCount,
      longTitleCount,
      missingImageCount,
      missingTagsCount,
      avgWords,
      issues: issues.slice(0, 25),
      promoteCandidates,
    });
  });

  app.post('/api/seo/auto-fix', requireRole('super_admin', 'editor'), (req, res) => {
    const baseUrl = `${req.protocol}://${req.get('host')}`;
    let updatedCount = 0;

    for (const p of db.posts) {
      if (p.sourceUrl || p.sourceName) continue;
      let changed = false;
      const plain = stripTags(p.content || p.excerpt || p.title);
      const currentDesc = (p.seo?.description || '').trim();
      const currentTitle = (p.seo?.title || '').trim();

      const nextTitle =
        currentTitle && currentTitle.length <= 75
          ? currentTitle
          : `${p.title.slice(0, 58).trim()}${p.title.length > 58 ? '…' : ''} | Bergulir.com`;

      const nextDesc =
        currentDesc.length >= 90 && currentDesc.length <= 160
          ? currentDesc
          : `${plain.slice(0, 148).trim()}${plain.length > 148 ? '…' : ''}`;

      const nextCanonical = `${baseUrl}/?artikel=${encodeURIComponent(p.slug)}`;

      if (
        p.seo?.title !== nextTitle ||
        p.seo?.description !== nextDesc ||
        p.seo?.canonical !== nextCanonical ||
        (p.featuredImage && p.seo?.ogImage !== p.featuredImage)
      ) {
        p.seo = {
          title: nextTitle,
          description: nextDesc,
          canonical: nextCanonical,
          ogImage: p.featuredImage || p.seo?.ogImage || '',
        };
        changed = true;
      }

      if (!p.tags || p.tags.length === 0) {
        const autoTagName = p.category || 'Sulawesi Tengah';
        p.tags = [
          { id: Date.now() + updatedCount, name: autoTagName, slug: makeSlug(autoTagName) },
          { id: Date.now() + updatedCount + 1, name: 'Sulawesi Tengah', slug: 'sulawesi-tengah' },
        ];
        changed = true;
      }

      if (changed) updatedCount += 1;
    }

    if (updatedCount > 0) saveDatabase(db);
    res.json({ updatedCount, totalPosts: db.posts.length });
  });

  app.get('/robots.txt', (req, res) => {
    const baseUrl = `${req.protocol}://${req.get('host')}`;
    const txt = `User-agent: *
Allow: /
Disallow: /api/export/
Disallow: /api/ad-inquiries
Disallow: /api/tips
Disallow: /api/reader-works/admin
Disallow: /api/newsletter

User-agent: Googlebot-News
Allow: /

Sitemap: ${baseUrl}/sitemap.xml
Sitemap: ${baseUrl}/api/sitemap-news.xml
`;
    res.setHeader('Content-Type', 'text/plain; charset=utf-8');
    res.send(txt);
  });

  app.get('/ads.txt', (_req, res) => {
    const content = db.meta.adSettings?.adsTxt?.trim() || DEFAULT_AD_SETTINGS.adsTxt;
    res.setHeader('Content-Type', 'text/plain; charset=utf-8');
    res.send(`${content}\n`);
  });

  const sendSitemapXml = (req: express.Request, res: express.Response) => {
    const baseUrl = `${req.protocol}://${req.get('host')}`;
    const published = db.posts.filter((p) => p.status === 'published' && !p.sourceUrl && !p.sourceName);
    const urls = [
      `<url><loc>${escapeXml(baseUrl)}</loc><changefreq>hourly</changefreq><priority>1.0</priority></url>`,
      `<url><loc>${escapeXml(`${baseUrl}/?view=index`)}</loc><changefreq>hourly</changefreq><priority>0.9</priority></url>`,
      `<url><loc>${escapeXml(`${baseUrl}/?view=iklan`)}</loc><changefreq>monthly</changefreq><priority>0.6</priority></url>`,
      ...published.map(
        (p) =>
          `<url><loc>${escapeXml(`${baseUrl}/?artikel=${encodeURIComponent(p.slug)}`)}</loc><lastmod>${escapeXml(
            (p.modified || p.date).slice(0, 10)
          )}</lastmod><changefreq>weekly</changefreq><priority>0.8</priority></url>`
      ),
      ...db.pages.map(
        (pg) =>
          `<url><loc>${escapeXml(`${baseUrl}/?halaman=${encodeURIComponent(pg.slug)}`)}</loc><changefreq>monthly</changefreq><priority>0.5</priority></url>`
      ),
    ].join('\n  ');

    const xml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
  ${urls}
</urlset>`;

    res.setHeader('Content-Type', 'application/xml; charset=utf-8');
    res.send(xml);
  };

  app.get('/api/sitemap.xml', sendSitemapXml);
  app.get('/sitemap.xml', sendSitemapXml);

  app.get('/api/sitemap-news.xml', (req, res) => {
    const baseUrl = `${req.protocol}://${req.get('host')}`;
    const recent = db.posts
      .filter((p) => p.status === 'published' && !p.sourceUrl && !p.sourceName)
      .slice(0, 100);
    const items = recent
      .map(
        (p) => `  <url>
    <loc>${escapeXml(`${baseUrl}/?artikel=${encodeURIComponent(p.slug)}`)}</loc>
    <news:news>
      <news:publication>
        <news:name>Bergulir.com</news:name>
        <news:language>id</news:language>
      </news:publication>
      <news:publication_date>${escapeXml(new Date(p.date).toISOString())}</news:publication_date>
      <news:title>${escapeXml(p.title)}</news:title>
    </news:news>${
      p.featuredImage
        ? `\n    <image:image>\n      <image:loc>${escapeXml(p.featuredImage)}</image:loc>\n      <image:title>${escapeXml(p.title)}</image:title>\n    </image:image>`
        : ''
    }
  </url>`
      )
      .join('\n');

    const xml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"
        xmlns:news="http://www.google.com/schemas/sitemap-news/0.9"
        xmlns:image="http://www.google.com/schemas/sitemap-image/1.1">
${items}
</urlset>`;

    res.setHeader('Content-Type', 'application/xml; charset=utf-8');
    res.send(xml);
  });

  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true, hmr: process.env.DISABLE_HMR !== 'true' },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  const port = Number(process.env.PORT || 3000);
  app.listen(port, '0.0.0.0', () => {
    console.log(`Bergulir.com Node.js server berjalan di http://localhost:${port} (${db.posts.length} artikel dimigrasi)`);

    // Schedule automatic national news scanning & publishing
    const maybeRunScheduledScan = () => {
      const cfg = getScraperAutoConfig();
      if (!cfg.enabled || isAutoScanRunning) return;
      const lastMs = cfg.lastRunAt ? new Date(cfg.lastRunAt).getTime() : 0;
      const intervalMs = cfg.intervalMinutes * 60 * 1000;
      if (!lastMs || Date.now() - lastMs >= intervalMs) {
        void runAutoScraperCycle('schedule', 'auto-kurator').then((r) => {
          if (r.imported > 0) {
            console.log(`[Kurasi Otomatis] ${r.imported} berita nasional baru dipublikasikan.`);
          }
        }).catch(() => undefined);
      }
    };

    // Initial check shortly after boot so national/world/tech columns populate promptly
    setTimeout(() => {
      const cfg = getScraperAutoConfig();
      if (!cfg.enabled) return;
      const curatedCount = db.posts.filter((p) => Boolean(p.sourceUrl)).length;
      if (curatedCount === 0 || !cfg.lastRunAt) {
        void runAutoScraperCycle('schedule', 'auto-kurator').then((r) => {
          if (r.imported > 0) {
            console.log(`[Kurasi Otomatis] ${r.imported} berita nasional awal dipublikasikan.`);
          }
        }).catch(() => undefined);
      } else {
        maybeRunScheduledScan();
      }
    }, 4500);

    setInterval(maybeRunScheduledScan, 60 * 1000);
  });
}

startServer().catch((err) => {
  console.error('Gagal memulai server Bergulir.com:', err);
  process.exit(1);
});
