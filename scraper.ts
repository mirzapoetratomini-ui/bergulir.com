import dns from 'node:dns/promises';
import net from 'node:net';
import { decodeHtmlEntities, htmlToSimpleText, simpleTextToCleanHtml } from './src/lib/articleFormat.ts';

export interface ScraperPreset {
  id: string;
  name: string;
  sourceName: string;
  topic: string;
  topicGroup: 'Nasional' | 'Dunia' | 'Teknologi' | 'Politik & Hukum' | 'Ekonomi' | 'Olahraga' | 'Otomotif' | 'Pendidikan';
  defaultCategorySlug: string;
  url: string;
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

export const SCRAPER_PRESETS: ScraperPreset[] = [
  {
    id: 'antara-top',
    name: 'ANTARA — Top News',
    sourceName: 'ANTARA News',
    topic: 'Nasional',
    topicGroup: 'Nasional',
    defaultCategorySlug: 'nasional',
    url: 'https://www.antaranews.com/rss/top-news.xml',
  },
  {
    id: 'antara-terkini',
    name: 'ANTARA — Terkini',
    sourceName: 'ANTARA News',
    topic: 'Nasional',
    topicGroup: 'Nasional',
    defaultCategorySlug: 'nasional',
    url: 'https://www.antaranews.com/rss/terkini.xml',
  },
  {
    id: 'cnn-nasional',
    name: 'CNN Indonesia — Nasional',
    sourceName: 'CNN Indonesia',
    topic: 'Nasional',
    topicGroup: 'Nasional',
    defaultCategorySlug: 'nasional',
    url: 'https://www.cnnindonesia.com/nasional/rss',
  },
  {
    id: 'republika-nasional',
    name: 'Republika — Nasional',
    sourceName: 'Republika',
    topic: 'Nasional',
    topicGroup: 'Nasional',
    defaultCategorySlug: 'nasional',
    url: 'https://www.republika.co.id/rss/nasional',
  },
  {
    id: 'cnbc-news',
    name: 'CNBC Indonesia — News',
    sourceName: 'CNBC Indonesia',
    topic: 'Ekonomi & Nasional',
    topicGroup: 'Nasional',
    defaultCategorySlug: 'nasional',
    url: 'https://www.cnbcindonesia.com/news/rss',
  },
  {
    id: 'tempo-nasional',
    name: 'Tempo — Nasional',
    sourceName: 'Tempo.co',
    topic: 'Nasional',
    topicGroup: 'Nasional',
    defaultCategorySlug: 'nasional',
    url: 'https://rss.tempo.co/nasional',
  },
  {
    id: 'sindonews-nasional',
    name: 'Sindonews — Nasional',
    sourceName: 'Sindonews',
    topic: 'Nasional',
    topicGroup: 'Nasional',
    defaultCategorySlug: 'nasional',
    url: 'https://nasional.sindonews.com/rss',
  },
  {
    id: 'okezone-nasional',
    name: 'Okezone — Nasional',
    sourceName: 'Okezone',
    topic: 'Nasional',
    topicGroup: 'Nasional',
    defaultCategorySlug: 'nasional',
    url: 'https://sindikasi.okezone.com/index.php/rss/1/RSS2.0',
  },
  {
    id: 'antara-dunia',
    name: 'ANTARA — Dunia',
    sourceName: 'ANTARA News',
    topic: 'Dunia',
    topicGroup: 'Dunia',
    defaultCategorySlug: 'dunia',
    url: 'https://www.antaranews.com/rss/dunia.xml',
  },
  {
    id: 'cnn-internasional',
    name: 'CNN Indonesia — Internasional',
    sourceName: 'CNN Indonesia',
    topic: 'Dunia',
    topicGroup: 'Dunia',
    defaultCategorySlug: 'dunia',
    url: 'https://www.cnnindonesia.com/internasional/rss',
  },
  {
    id: 'republika-internasional',
    name: 'Republika — Internasional',
    sourceName: 'Republika',
    topic: 'Dunia',
    topicGroup: 'Dunia',
    defaultCategorySlug: 'dunia',
    url: 'https://www.republika.co.id/rss/internasional',
  },
  {
    id: 'sindo-internasional',
    name: 'Sindonews — Internasional',
    sourceName: 'Sindonews',
    topic: 'Dunia',
    topicGroup: 'Dunia',
    defaultCategorySlug: 'dunia',
    url: 'https://international.sindonews.com/rss',
  },
  {
    id: 'antara-tekno',
    name: 'ANTARA — Tekno',
    sourceName: 'ANTARA News',
    topic: 'Teknologi',
    topicGroup: 'Teknologi',
    defaultCategorySlug: 'teknologi',
    url: 'https://www.antaranews.com/rss/tekno.xml',
  },
  {
    id: 'cnn-teknologi',
    name: 'CNN Indonesia — Teknologi',
    sourceName: 'CNN Indonesia',
    topic: 'Teknologi',
    topicGroup: 'Teknologi',
    defaultCategorySlug: 'teknologi',
    url: 'https://www.cnnindonesia.com/teknologi/rss',
  },
  {
    id: 'republika-tekno',
    name: 'Republika — Trendtek',
    sourceName: 'Republika',
    topic: 'Teknologi',
    topicGroup: 'Teknologi',
    defaultCategorySlug: 'teknologi',
    url: 'https://www.republika.co.id/rss/trendtek',
  },
  {
    id: 'cnbc-tech',
    name: 'CNBC Indonesia — Tech',
    sourceName: 'CNBC Indonesia',
    topic: 'Teknologi',
    topicGroup: 'Teknologi',
    defaultCategorySlug: 'teknologi',
    url: 'https://www.cnbcindonesia.com/tech/rss',
  },
  {
    id: 'sindo-tekno',
    name: 'Sindonews — Tekno',
    sourceName: 'Sindonews',
    topic: 'Teknologi',
    topicGroup: 'Teknologi',
    defaultCategorySlug: 'teknologi',
    url: 'https://tekno.sindonews.com/rss',
  },
  {
    id: 'okezone-tekno',
    name: 'Okezone — Techno',
    sourceName: 'Okezone',
    topic: 'Teknologi',
    topicGroup: 'Teknologi',
    defaultCategorySlug: 'teknologi',
    url: 'https://sindikasi.okezone.com/index.php/rss/16/RSS2.0',
  },
  {
    id: 'antara-politik',
    name: 'ANTARA — Politik',
    sourceName: 'ANTARA News',
    topic: 'Politik',
    topicGroup: 'Politik & Hukum',
    defaultCategorySlug: 'politik',
    url: 'https://www.antaranews.com/rss/politik.xml',
  },
  {
    id: 'antara-hukum',
    name: 'ANTARA — Hukum',
    sourceName: 'ANTARA News',
    topic: 'Hukum',
    topicGroup: 'Politik & Hukum',
    defaultCategorySlug: 'hukum-kriminal',
    url: 'https://www.antaranews.com/rss/hukum.xml',
  },
  {
    id: 'antara-metro',
    name: 'ANTARA — Megapolitan / Metro',
    sourceName: 'ANTARA News',
    topic: 'Megapolitan',
    topicGroup: 'Nasional',
    defaultCategorySlug: 'megapolitan',
    url: 'https://www.antaranews.com/rss/metro.xml',
  },
  {
    id: 'antara-ekonomi',
    name: 'ANTARA — Ekonomi',
    sourceName: 'ANTARA News',
    topic: 'Ekonomi',
    topicGroup: 'Ekonomi',
    defaultCategorySlug: 'ekonomi-wisata',
    url: 'https://www.antaranews.com/rss/ekonomi.xml',
  },
  {
    id: 'cnn-ekonomi',
    name: 'CNN Indonesia — Ekonomi',
    sourceName: 'CNN Indonesia',
    topic: 'Ekonomi',
    topicGroup: 'Ekonomi',
    defaultCategorySlug: 'ekonomi-wisata',
    url: 'https://www.cnnindonesia.com/ekonomi/rss',
  },
  {
    id: 'antara-olahraga',
    name: 'ANTARA — Olahraga',
    sourceName: 'ANTARA News',
    topic: 'Olahraga',
    topicGroup: 'Olahraga',
    defaultCategorySlug: 'olahraga',
    url: 'https://www.antaranews.com/rss/olahraga.xml',
  },
  {
    id: 'cnn-olahraga',
    name: 'CNN Indonesia — Olahraga',
    sourceName: 'CNN Indonesia',
    topic: 'Olahraga',
    topicGroup: 'Olahraga',
    defaultCategorySlug: 'olahraga',
    url: 'https://www.cnnindonesia.com/olahraga/rss',
  },
  {
    id: 'republika-olahraga',
    name: 'Republika — Sepak Bola',
    sourceName: 'Republika',
    topic: 'Olahraga',
    topicGroup: 'Olahraga',
    defaultCategorySlug: 'olahraga',
    url: 'https://www.republika.co.id/rss/sepakbola',
  },
  {
    id: 'antara-otomotif',
    name: 'ANTARA — Otomotif',
    sourceName: 'ANTARA News',
    topic: 'Otomotif',
    topicGroup: 'Otomotif',
    defaultCategorySlug: 'otomotif',
    url: 'https://www.antaranews.com/rss/otomotif.xml',
  },
  {
    id: 'republika-otomotif',
    name: 'Republika — Otomotif',
    sourceName: 'Republika',
    topic: 'Otomotif',
    topicGroup: 'Otomotif',
    defaultCategorySlug: 'otomotif',
    url: 'https://www.republika.co.id/rss/otomotif',
  },
  {
    id: 'republika-pendidikan',
    name: 'Republika — Pendidikan',
    sourceName: 'Republika',
    topic: 'Pendidikan',
    topicGroup: 'Pendidikan',
    defaultCategorySlug: 'pendidikan',
    url: 'https://www.republika.co.id/rss/pendidikan',
  },
  {
    id: 'antara-humaniora',
    name: 'ANTARA — Humaniora & Pendidikan',
    sourceName: 'ANTARA News',
    topic: 'Pendidikan',
    topicGroup: 'Pendidikan',
    defaultCategorySlug: 'pendidikan',
    url: 'https://www.antaranews.com/rss/humaniora.xml',
  },
];

export const DEFAULT_AUTO_SCRAPER_PRESET_IDS: string[] = [
  'antara-top',
  'antara-dunia',
  'republika-internasional',
  'antara-tekno',
  'cnbc-tech',
  'antara-politik',
  'antara-hukum',
  'antara-ekonomi',
  'antara-olahraga',
  'antara-otomotif',
  'republika-pendidikan',
  'antara-metro',
];

export interface CategoryClassification {
  primarySlug: string;
  extraSlugs: string[];
}

const CATEGORY_RULES: Array<{ slug: string; urlRe?: RegExp; titleRe: RegExp; bodyRe: RegExp; extraSlugs?: string[] }> = [
  {
    slug: 'olahraga',
    urlRe: /\/(?:olahraga|sport|sports|sepak-?bola|bola|motogp|moto-?gp|badminton|bulutangkis|basket|f1)\//i,
    titleRe: /\b(?:olahraga|sepak\s*bola|liga\s+(?:inggris|italia|spanyol|jerman|champions|indonesia|1)|bundesliga|premier\s+league|serie\s+a|la\s+liga|timnas|fifa|pssi|gol\b|dua\s+gol|hat-?trick|libas|tekuk|menang\s+\d+-\d+|klasemen|striker|kiper|pelatih|stadion|piala\s+(?:dunia|asia|eropa|aff)|badminton|bulu\s*tangkis|bwf|motogp|moto2|formula\s*1|f1|basket|nba|ibl|voli|tenis|tinju|atlet|medali|pon\b|sea\s+games|olimpiade|juara|leverkusen|dortmund|leipzig|madrid|barcelona|sociedad|arsenal|liverpool|chelsea|juventus|milan|inter|persib|persija|persebaya|arema)\b/i,
    bodyRe: /\b(?:pertandingan|babak\s+pertama|babak\s+kedua|gol\b|klasemen|stadion|pelatih|penalti|turnamen|atlet|kompetisi|timnas)\b/i,
  },
  {
    slug: 'otomotif',
    urlRe: /\/(?:otomotif|auto|mobil|motor)\//i,
    titleRe: /\b(?:otomotif|mobil\b|motor\b|sepeda\s+motor|skutik|suv\b|mpv\b|ev\b|mobil\s+listrik|motor\s+listrik|baterai\s+ev|honda|toyota|yamaha|suzuki|mitsubishi|hyundai|wuling|byd|mazda|daihatsu|kawasaki|vespa|chery|vinfast|stnk|bpkb|giias|iims|ban\s+mobil|mesin\s+turbo|oli\s+mesin|bengkel)\b/i,
    bodyRe: /\b(?:otomotif|kendaraan\s+bermotor|mobil\s+listrik|pengemudi|spesifikasi\s+mesin|transmisi|suspensi|interior\s+mobil|dealer)\b/i,
  },
  {
    slug: 'pendidikan',
    urlRe: /\/(?:pendidikan|edukasi|kampus|sekolah|akademik)\//i,
    titleRe: /\b(?:pendidikan|sekolah|siswa|siswi|pelajar|guru\b|dosen|mahasiswa|mahasiswi|kampus|universitas|rektor|beasiswa|kurikulum|kemendikdasmen|kemendikti|snbt|snbp|utbk|osn|pesantren|madrasah|paud|sdn\b|smpn\b|sman\b|smkn\b|kuliah|wisuda|literasi|uji\s+kompetensi|ujian\s+nasional|ppdb|spmb)\b/i,
    bodyRe: /\b(?:pendidikan|peserta\s+didik|tenaga\s+pendidik|kurikulum|pembelajaran|perguruan\s+tinggi|akademik|beasiswa|sekolah\s+dasar|sekolah\s+menengah)\b/i,
  },
  {
    slug: 'hukum-kriminal',
    urlRe: /\/(?:hukum|kriminal|crime|peradilan|pengadilan)\//i,
    titleRe: /\b(?:hukum|kriminal|polisi|polri|polres|polda|kejaksaan|jaksa|pengadilan|hakim|vonis|tersangka|terdakwa|korupsi|kpk|suap|gratifikasi|penjara|bui|pidana|perdata|ajb\b|shgb\b|shm\b|sertifikat\s+(?:tanah|rumah)|sengketa|penipuan|pencurian|perampokan|pembunuhan|penganiayaan|narkoba|sabu|begal|tawuran|pencabulan|kekerasan|penangkapan|razia|buron|tilang|undang-?undang|ku\s*hp|kuhap|gugatan|mk\b|ma\b)\b/i,
    bodyRe: /\b(?:penyidik|barang\s+bukti|pasal\s+\d+|ku\s*hp|kejaksaan|pengadilan\s+negeri|pidana|tersangka|tahanan|laporan\s+polisi|sertifikat\s+hak\s+milik)\b/i,
  },
  {
    slug: 'politik',
    urlRe: /\/(?:politik|pemilu|pilkada|pemilu-2024)\//i,
    titleRe: /\b(?:politik|pemilu|pilkada|pilpres|pileg|dpr\b|dprd|dpd\b|mpr\b|partai|parpol|koalisi|oposisi|kpu\b|bawaslu|caleg|capres|cawapres|presiden|wapres|menteri|kabinet|reshuffle|parlemen|fraksi|kampanye)\b/i,
    bodyRe: /\b(?:partai\s+politik|koalisi|pemilihan\s+umum|legislatif|parlemen|konstitusi|dpr\s+ri|kpu|bawaslu)\b/i,
    extraSlugs: ['pemerintahan'],
  },
  {
    slug: 'pemerintahan',
    urlRe: /\/(?:pemerintahan|birokrasi|aparatur|cpns)\//i,
    titleRe: /\b(?:cpns|pppk|asn\b|pns\b|bkn\b|kemenpan|pemkab|pemkot|pemprov|birokrasi|gubernur|bupati|wali\s+kota|kementerian|ksp\b|skpd|instansi\s+pemerintah|apel\s+pagi|musrenbang)\b/i,
    bodyRe: /\b(?:aparatur\s+sipil|rekrutmen\s+cpns|pemerintah\s+daerah|pelayanan\s+publik|kepala\s+daerah|sekretaris\s+daerah)\b/i,
  },
  {
    slug: 'ekonomi-wisata',
    urlRe: /\/(?:ekonomi|bisnis|finance|keuangan|market|moneter|pariwisata|wisata|travel|investasi)\//i,
    titleRe: /\b(?:ekonomi|bisnis|ihsg|saham|bursa|inflasi|deflasi|rupiah|dolar|bank\b|perbankan|gubernur\s+bi|bank\s+indonesia|bi\s+rate|suku\s+bunga|ojk|pajak|apbn|apbd|investasi|umkm|ekspor|impor|komoditas|tambang|nikel|kelapa\s+sawit|harga\s+beras|harga\s+emas|bbm|transaksi|kredit|wisata|pariwisata|destinasi|hotel|bandara|maskapai|kuliner|festival\s+wisata|lhkpn|harta\s+rp)\b/i,
    bodyRe: /\b(?:pertumbuhan\s+ekonomi|pasar\s+modal|suku\s+bunga|inflasi|investor|perbankan|pendapatan|nilai\s+tukar|pariwisata|wisatawan|bank\s+indonesia)\b/i,
  },
  {
    slug: 'teknologi',
    urlRe: /\/(?:tekno|teknologi|trendtek|tech|gadget|digital|sains)\//i,
    titleRe: /\b(?:teknologi|gadget|smartphone|ponsel|iphone|android|samsung|xiaomi|huawei|oppo|vivo|laptop|komputer|ai\b|kecerdasan\s+buatan|chatgpt|gemini|aplikasi|software|siber|cyber|hacker|peretas|data\s+pribadi|internet|jaringan\s+5g|smartwatch|watch\s+d\d+|chip|semikonduktor|startup|robot|satelit|gta\s+(?:v|vi)|gameplay|grafis|game\b|blokir|nomor\s+hp)\b/i,
    bodyRe: /\b(?:teknologi|kecerdasan\s+buatan|spesifikasi|perangkat\s+lunak|sistem\s+operasi|fitur\s+unggulan|keamanan\s+siber|pengguna\s+internet|permainan\s+video)\b/i,
  },
  {
    slug: 'megapolitan',
    urlRe: /\/(?:megapolitan|jabodetabek|metro|jakarta)\//i,
    titleRe: /\b(?:megapolitan|jabodetabek|jakarta|dki\s+jakarta|bodetabek|bogor|depok|tangerang|bekasi|mrt\b|lrt\b|transjakarta|krl\b|commuter\s+line|pemprov\s+dki)\b/i,
    bodyRe: /\b(?:jabodetabek|pemprov\s+dki|dki\s+jakarta|transjakarta|commuter\s+line)\b/i,
  },
  {
    slug: 'dunia',
    urlRe: /\/(?:dunia|internasional|international|global|world)\//i,
    titleRe: /\b(?:amerika\s+serikat|\bas\b|trump|biden|china|tiongkok|rusia|putin|ukraina|israel|tel\s+aviv|palestina|gaza|iran|arab\s+saudi|turki|jepang|korea\s+(?:utara|selatan)|eropa|prancis|inggris|jerman|india|malaysia|singapura|australia|pbb\b|nato|g7|g20|asean|nepal|liberia|netanyahu|thailand|pemimpin\s+dunia|pesawat\s+bawa\s+\d+\s+orang)\b/i,
    bodyRe: /\b(?:internasional|diplomasi|gedung\s+putih|perserikatan\s+bangsa-bangsa|kementerian\s+luar\s+negeri|duta\s+besar|geopolitik|mancanegara)\b/i,
  },
];

const CRIMINAL_SUB_RE = /\b(?:kriminal|polisi|polri|polres|polda|tersangka|pencurian|perampokan|pembunuhan|penganiayaan|narkoba|sabu|begal|tawuran|pencabulan|penipuan|penangkapan|razia|buron|kekerasan|korupsi)\b/i;
const LAW_SUB_RE = /\b(?:hukum|pengadilan|hakim|jaksa|kejaksaan|vonis|gugatan|perdata|pidana|ajb\b|shgb\b|shm\b|sertifikat\s+(?:tanah|rumah)|sengketa|ku\s*hp|kuhap|undang-?undang|mk\b|ma\b|kpk)\b/i;

export function classifyArticleCategory(input: {
  title?: string;
  excerpt?: string;
  content?: string;
  sourceUrl?: string;
  defaultCategorySlug?: string;
}): CategoryClassification {
  const title = String(input.title || '');
  const excerpt = String(input.excerpt || '');
  const body = String(input.content || '').replace(/<[^>]*>/g, ' ').slice(0, 1800);
  const url = String(input.sourceUrl || '');
  const fallbackSlug = String(input.defaultCategorySlug || 'nasional').trim().toLowerCase() || 'nasional';

  let bestSlug = fallbackSlug;
  let bestScore = 0;
  let bestExtras: string[] = [];

  for (const rule of CATEGORY_RULES) {
    let score = 0;
    if (rule.urlRe && rule.urlRe.test(url)) score += 3;
    const titleHits = (title.match(new RegExp(rule.titleRe.source, 'gi')) || []).length;
    const excerptHits = (excerpt.match(new RegExp(rule.titleRe.source, 'gi')) || []).length;
    const bodyHits = (body.match(new RegExp(rule.bodyRe.source, 'gi')) || []).length;

    score += Math.min(titleHits, 3) * 4;
    score += Math.min(excerptHits, 2) * 2;
    score += Math.min(bodyHits, 3) * 1;

    if (score > bestScore) {
      bestScore = score;
      bestSlug = rule.slug;
      bestExtras = rule.extraSlugs ? [...rule.extraSlugs] : [];
    }
  }

  // Require clear signal before overriding a specific non-generic preset category
  const isGenericFallback = fallbackSlug === 'nasional' || fallbackSlug === 'berita' || fallbackSlug === 'teknologi' || fallbackSlug === 'hukum-kriminal';
  const threshold = isGenericFallback ? 3 : 5;
  let primarySlug = bestScore >= threshold ? bestSlug : fallbackSlug;

  const extraSet = new Set<string>(bestExtras);
  const combined = `${title} ${excerpt}`;

  // Keep CPNS / PPPK recruitment stories in Pemerintahan (add Hukum if Kejaksaan/Pengadilan)
  if (/\b(?:cpns|pppk|bkn|kemenpan|seleksi\s+asn)\b/i.test(title)) {
    primarySlug = 'pemerintahan';
    extraSet.delete('pemerintahan');
    if (/\b(?:kejaksaan|pengadilan|kemenkum|mahkamah)\b/i.test(title)) extraSet.add('hukum');
  }

  // Keep foreign election / US politics stories in Dunia with secondary Politik tag
  const isForeignPolitics =
    /\b(?:amerika|as\b|trump|biden|mamdani|putin|rusia|netanyahu|israel|tel\s+aviv|iran|china|tiongkok|jepang|eropa|prancis|inggris|jerman|korea|thailand|nepal|liberia|gaza|palestina|ukraina)\b/i.test(title);
  if (isForeignPolitics && (primarySlug === 'politik' || fallbackSlug === 'dunia')) {
    primarySlug = 'dunia';
    extraSet.delete('pemerintahan');
    if (/\b(?:capres|pemilu|politik|partai|parlemen|presiden|demo|koalisi)\b/i.test(title)) {
      extraSet.add('politik');
    }
  }

  if (primarySlug === 'hukum-kriminal') {
    if (CRIMINAL_SUB_RE.test(combined)) extraSet.add('kriminal');
    if (LAW_SUB_RE.test(combined) || !extraSet.has('kriminal')) extraSet.add('hukum');
  }
  if (primarySlug === 'politik') {
    extraSet.add('pemerintahan');
  }
  if (primarySlug === 'kriminal' || primarySlug === 'hukum') {
    extraSet.add('hukum-kriminal');
  }
  extraSet.delete(primarySlug);

  return {
    primarySlug,
    extraSlugs: Array.from(extraSet),
  };
}

function isPrivateOrReservedIp(ip: string): boolean {
  const clean = ip.replace(/^\[|\]$/g, '').toLowerCase();
  if (net.isIPv4(clean)) {
    const parts = clean.split('.').map(Number);
    if (parts.length !== 4 || parts.some((n) => Number.isNaN(n))) return true;
    const [a, b] = parts;
    if (a === 0 || a === 10 || a === 127) return true;
    if (a === 169 && b === 254) return true;
    if (a === 172 && b >= 16 && b <= 31) return true;
    if (a === 192 && b === 168) return true;
    if (a === 100 && b >= 64 && b <= 127) return true; // CGNAT
    if (a >= 224) return true; // multicast/reserved
    return false;
  }
  if (net.isIPv6(clean)) {
    if (clean === '::' || clean === '::1') return true;
    if (clean.startsWith('fc') || clean.startsWith('fd')) return true; // unique local
    if (clean.startsWith('fe80') || clean.startsWith('fe9') || clean.startsWith('fea') || clean.startsWith('feb')) return true; // link-local
    if (clean.startsWith('::ffff:')) {
      const mapped = clean.slice(7);
      if (net.isIPv4(mapped)) return isPrivateOrReservedIp(mapped);
      return true;
    }
    return false;
  }
  return true;
}

export function sanitizePublicHttpUrl(raw: unknown): string {
  const val = String(raw || '').trim();
  if (!val) return '';
  try {
    const parsed = new URL(val);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') return '';
    if (parsed.username || parsed.password) return '';
    const host = parsed.hostname.toLowerCase();
    if (
      !host ||
      host === 'localhost' ||
      host.endsWith('.localhost') ||
      host.endsWith('.local') ||
      host.endsWith('.internal')
    ) {
      return '';
    }
    if (net.isIP(host.replace(/^\[|\]$/g, ''))) {
      if (isPrivateOrReservedIp(host)) return '';
    }
    return parsed.toString();
  } catch {
    return '';
  }
}

async function assertPublicDestination(rawUrl: string): Promise<URL> {
  const safe = sanitizePublicHttpUrl(rawUrl);
  if (!safe) {
    throw new Error('URL tidak valid atau diarahkan ke alamat jaringan internal.');
  }
  const parsed = new URL(safe);
  const hostLiteral = parsed.hostname.replace(/^\[|\]$/g, '');
  if (net.isIP(hostLiteral)) {
    if (isPrivateOrReservedIp(hostLiteral)) {
      throw new Error('Alamat IP tujuan tidak diizinkan.');
    }
    return parsed;
  }
  let records: Array<{ address: string }>;
  try {
    records = await dns.lookup(parsed.hostname, { all: true, verbatim: true });
  } catch {
    throw new Error(`Domain ${parsed.hostname} tidak dapat dijangkau.`);
  }
  if (!records.length || records.some((r) => isPrivateOrReservedIp(r.address))) {
    throw new Error('Domain tujuan mengarah ke alamat jaringan internal yang tidak diizinkan.');
  }
  return parsed;
}

async function readBodyWithLimit(res: Response, maxBytes: number): Promise<string> {
  const contentLength = Number(res.headers.get('content-length') || 0);
  if (contentLength > maxBytes) {
    throw new Error('Ukuran respons dari situs sumber melebihi batas aman.');
  }
  if (!res.body) {
    const txt = await res.text();
    if (Buffer.byteLength(txt, 'utf8') > maxBytes) {
      throw new Error('Ukuran respons dari situs sumber melebihi batas aman.');
    }
    return txt;
  }
  const reader = res.body.getReader();
  const chunks: Uint8Array[] = [];
  let total = 0;
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    if (value) {
      total += value.byteLength;
      if (total > maxBytes) {
        await reader.cancel().catch(() => undefined);
        throw new Error('Ukuran respons dari situs sumber melebihi batas aman.');
      }
      chunks.push(value);
    }
  }
  return Buffer.concat(chunks.map((c) => Buffer.from(c))).toString('utf8');
}

async function safeFetchExternal(
  rawUrl: string,
  opts: { maxBytes: number; accept: string; timeoutMs?: number }
): Promise<{ body: string; contentType: string; finalUrl: string }> {
  let currentUrl = rawUrl;
  const maxRedirects = 3;

  for (let hop = 0; hop <= maxRedirects; hop += 1) {
    const validated = await assertPublicDestination(currentUrl);
    const res = await fetch(validated.toString(), {
      method: 'GET',
      redirect: 'manual',
      signal: AbortSignal.timeout(opts.timeoutMs ?? 10_000),
      headers: {
        'User-Agent':
          'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36 BergulirCurator/1.0',
        Accept: opts.accept,
        'Accept-Language': 'id-ID,id;q=0.9,en;q=0.8',
      },
    });

    if ([301, 302, 303, 307, 308].includes(res.status)) {
      const location = res.headers.get('location');
      if (!location || hop === maxRedirects) {
        throw new Error('Terlalu banyak pengalihan URL dari situs sumber.');
      }
      currentUrl = new URL(location, validated.toString()).toString();
      continue;
    }

    if (!res.ok) {
      if (res.status === 403 || res.status === 401) {
        throw new Error(`Situs sumber menolak akses otomatis (HTTP ${res.status}). Anda masih bisa mengambil ringkasan RSS lalu melengkapi isi di editor.`);
      }
      throw new Error(`Situs sumber mengembalikan status HTTP ${res.status}.`);
    }

    const body = await readBodyWithLimit(res, opts.maxBytes);
    return {
      body,
      contentType: (res.headers.get('content-type') || '').toLowerCase(),
      finalUrl: validated.toString(),
    };
  }

  throw new Error('Gagal mengambil konten dari situs sumber.');
}

function extractXmlTag(block: string, tagName: string): string {
  const escaped = tagName.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const cdataRe = new RegExp(`<${escaped}(?:\\s[^>]*)?>\\s*<!\\[CDATA\\[([\\s\\S]*?)\\]\\]>\\s*<\\/${escaped}>`, 'i');
  const cdataMatch = block.match(cdataRe);
  if (cdataMatch) return cdataMatch[1].trim();
  const plainRe = new RegExp(`<${escaped}(?:\\s[^>]*)?>([\\s\\S]*?)<\\/${escaped}>`, 'i');
  const plainMatch = block.match(plainRe);
  return plainMatch ? decodeHtmlEntities(plainMatch[1].trim()) : '';
}

function stripTagsPlain(html = ''): string {
  return decodeHtmlEntities(
    html
      .replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, ' ')
      .replace(/<style\b[^>]*>[\s\S]*?<\/style>/gi, ' ')
      .replace(/<[^>]+>/g, ' ')
  )
    .replace(/\u00a0/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function inferSourceNameFromUrl(url: string): string {
  try {
    const host = new URL(url).hostname.replace(/^www\.|^rss\.|^news\.|^nasional\.|^sindikasi\./i, '');
    const preset = SCRAPER_PRESETS.find((p) => {
      try {
        return new URL(p.url).hostname.includes(host.split('.')[0]);
      } catch {
        return false;
      }
    });
    if (preset) return preset.sourceName;
    const base = host.split('.')[0] || host;
    return base.charAt(0).toUpperCase() + base.slice(1);
  } catch {
    return 'Media Nasional';
  }
}

export async function fetchRssFeed(
  feedUrl: string,
  limit = 20
): Promise<{ sourceName: string; feedTitle: string; feedUrl: string; items: ScrapedFeedItem[] }> {
  const safeLimit = Math.min(40, Math.max(1, Number(limit) || 20));
  const { body, finalUrl } = await safeFetchExternal(feedUrl, {
    maxBytes: 2_500_000,
    accept: 'application/rss+xml, application/atom+xml, application/xml, text/xml;q=0.9, */*;q=0.2',
  });

  if (!/<(?:rss|feed|channel)\b/i.test(body)) {
    throw new Error('URL tersebut bukan feed RSS/Atom yang valid.');
  }

  const channelTitleRaw = extractXmlTag(body.split(/<(?:item|entry)\b/i)[0] || '', 'title');
  const feedTitle = stripTagsPlain(channelTitleRaw).slice(0, 120);
  const sourceName = inferSourceNameFromUrl(finalUrl);

  const itemBlocks = body.match(/<item[\s>][\s\S]*?<\/item>/gi) || [];
  const entryBlocks = itemBlocks.length ? [] : body.match(/<entry[\s>][\s\S]*?<\/entry>/gi) || [];
  const blocks = itemBlocks.length ? itemBlocks : entryBlocks;

  const items: ScrapedFeedItem[] = [];
  for (const block of blocks) {
    if (items.length >= safeLimit) break;

    const title = stripTagsPlain(extractXmlTag(block, 'title')).slice(0, 220);
    let rawLink = extractXmlTag(block, 'link');
    if (!rawLink) {
      const atomLink = block.match(/<link[^>]*href\s*=\s*["']([^"']+)["'][^>]*\/?>/i);
      if (atomLink) rawLink = decodeHtmlEntities(atomLink[1]);
    }
    const link = sanitizePublicHttpUrl(rawLink);
    if (!title || !link) continue;

    const rawDesc =
      extractXmlTag(block, 'description') ||
      extractXmlTag(block, 'summary') ||
      extractXmlTag(block, 'content:encoded') ||
      extractXmlTag(block, 'content');
    const excerpt = stripTagsPlain(rawDesc).slice(0, 280);

    let rawImage = '';
    const enclosure = block.match(/<enclosure[^>]*url\s*=\s*["']([^"']+)["'][^>]*>/i);
    if (enclosure) rawImage = decodeHtmlEntities(enclosure[1]);
    if (!rawImage) {
      const mediaContent = block.match(/<media:(?:content|thumbnail)[^>]*url\s*=\s*["']([^"']+)["'][^>]*>/i);
      if (mediaContent) rawImage = decodeHtmlEntities(mediaContent[1]);
    }
    if (!rawImage) {
      const imgInDesc = rawDesc.match(/<img[^>]*src\s*=\s*["']([^"']+)["']/i);
      if (imgInDesc) rawImage = decodeHtmlEntities(imgInDesc[1]);
    }
    const imageUrl = sanitizePublicHttpUrl(rawImage);

    const rawDate =
      extractXmlTag(block, 'pubDate') ||
      extractXmlTag(block, 'published') ||
      extractXmlTag(block, 'updated') ||
      extractXmlTag(block, 'dc:date');
    const parsedDate = rawDate ? new Date(rawDate) : null;
    const pubDate =
      parsedDate && !Number.isNaN(parsedDate.getTime())
        ? parsedDate.toISOString()
        : new Date().toISOString();

    items.push({
      title,
      link,
      excerpt,
      pubDate,
      imageUrl,
      sourceName,
    });
  }

  return {
    sourceName,
    feedTitle: feedTitle || sourceName,
    feedUrl: finalUrl,
    items,
  };
}

function extractMetaContent(html: string, attrValue: string): string {
  const escaped = attrValue.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const re1 = new RegExp(`<meta[^>]+(?:property|name)\\s*=\\s*["']${escaped}["'][^>]+content\\s*=\\s*["']([^"']*)["'][^>]*>`, 'i');
  const m1 = html.match(re1);
  if (m1) return decodeHtmlEntities(m1[1]).trim();
  const re2 = new RegExp(`<meta[^>]+content\\s*=\\s*["']([^"']*)["'][^>]+(?:property|name)\\s*=\\s*["']${escaped}["'][^>]*>`, 'i');
  const m2 = html.match(re2);
  if (m2) return decodeHtmlEntities(m2[1]).trim();
  return '';
}

function extractBalancedElementByClass(html: string, classRegex: RegExp): string {
  const openTagRe = /<div\b[^>]*>/gi;
  let match: RegExpExecArray | null;
  while ((match = openTagRe.exec(html)) !== null) {
    const tag = match[0];
    if (!classRegex.test(tag)) continue;

    const startIdx = match.index + tag.length;
    let depth = 1;
    const tagRe = /<\/?div\b[^>]*>/gi;
    tagRe.lastIndex = startIdx;
    let innerMatch: RegExpExecArray | null;
    while ((innerMatch = tagRe.exec(html)) !== null) {
      const isClose = innerMatch[0].startsWith('</');
      const isSelfClose = innerMatch[0].endsWith('/>');
      if (!isSelfClose) {
        depth += isClose ? -1 : 1;
      }
      if (depth === 0) {
        return html.slice(startIdx, innerMatch.index);
      }
    }
  }
  return '';
}

function extractJsonLdArticle(html: string): {
  headline?: string;
  description?: string;
  articleBody?: string;
  author?: string;
  datePublished?: string;
  image?: string;
} {
  const scripts = html.match(/<script[^>]*type\s*=\s*["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi) || [];
  const result: {
    headline?: string;
    description?: string;
    articleBody?: string;
    author?: string;
    datePublished?: string;
    image?: string;
  } = {};

  const walk = (node: unknown) => {
    if (!node || typeof node !== 'object') return;
    if (Array.isArray(node)) {
      node.forEach(walk);
      return;
    }
    const obj = node as Record<string, unknown>;
    if (Array.isArray(obj['@graph'])) walk(obj['@graph']);
    const typeVal = String(obj['@type'] || '');
    if (/NewsArticle|Article|ReportageNewsArticle/i.test(typeVal)) {
      if (!result.headline && typeof obj.headline === 'string') result.headline = decodeHtmlEntities(obj.headline).trim();
      if (!result.description && typeof obj.description === 'string') result.description = decodeHtmlEntities(obj.description).trim();
      if (!result.articleBody && typeof obj.articleBody === 'string') result.articleBody = decodeHtmlEntities(obj.articleBody).trim();
      if (!result.datePublished && typeof obj.datePublished === 'string') result.datePublished = obj.datePublished;
      if (!result.author) {
        const auth = obj.author;
        if (typeof auth === 'string') result.author = auth.trim();
        else if (Array.isArray(auth) && auth[0] && typeof (auth[0] as Record<string, unknown>).name === 'string') {
          result.author = String((auth[0] as Record<string, unknown>).name).trim();
        } else if (auth && typeof auth === 'object' && typeof (auth as Record<string, unknown>).name === 'string') {
          result.author = String((auth as Record<string, unknown>).name).trim();
        }
      }
      if (!result.image) {
        const img = obj.image;
        if (typeof img === 'string') result.image = img;
        else if (Array.isArray(img) && typeof img[0] === 'string') result.image = img[0];
        else if (img && typeof img === 'object' && typeof (img as Record<string, unknown>).url === 'string') {
          result.image = String((img as Record<string, unknown>).url);
        }
      }
    }
  };

  for (const script of scripts) {
    const inner = script.replace(/^<script[^>]*>/i, '').replace(/<\/script>$/i, '').trim();
    if (!inner) continue;
    try {
      walk(JSON.parse(inner));
    } catch {
      // ignore malformed JSON-LD blocks
    }
  }
  return result;
}

const NOISE_LINE_RE =
  /^(?:ADVERTISEMENT|SCROLL\s+TO\s+CONTINUE(?:\s+WITH\s+CONTENT)?|SCROLL\s+TO\s+RESUME\s+CONTENT|BACA\s+JUGA\s*:?|Simak\s+(?:Juga\s+)?Video|Lihat\s+Juga\s*:?|Pewarta\s*:|Editor\s*:|Dilarang\s+keras\s+mengambil\s+konten|COPYRIGHT\s+©|Foto\s*:|Sumber\s*:?\s*$|\([a-z0-9/]{2,12}\)$)/i;

function cleanScrapedParagraphs(containerHtml: string): string {
  const stripped = containerHtml
    .replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, '')
    .replace(/<style\b[^>]*>[\s\S]*?<\/style>/gi, '')
    .replace(/<noscript\b[^>]*>[\s\S]*?<\/noscript>/gi, '')
    .replace(/<svg\b[^>]*>[\s\S]*?<\/svg>/gi, '')
    .replace(/<iframe\b[^>]*>[\s\S]*?<\/iframe>/gi, '')
    .replace(/<form\b[^>]*>[\s\S]*?<\/form>/gi, '')
    .replace(/<aside\b[^>]*>[\s\S]*?<\/aside>/gi, '')
    .replace(/<nav\b[^>]*>[\s\S]*?<\/nav>/gi, '')
    .replace(/<footer\b[^>]*>[\s\S]*?<\/footer>/gi, '')
    .replace(/<figure\b[^>]*>[\s\S]*?<\/figure>/gi, '')
    .replace(/<div[^>]*class\s*=\s*["'][^"']*(?:baca-juga|related|lihat-juga|share|ads|advertisement|banner|tag|copyright|social|embed|video-embed|pic-caption)[^"']*["'][^>]*>[\s\S]*?<\/div>/gi, '');

  const rawBlocks = stripped.match(/<(?:p|h2|h3|blockquote|ul|ol)\b[^>]*>[\s\S]*?<\/(?:p|h2|h3|blockquote|ul|ol)>/gi) || [];
  const kept: string[] = [];

  for (const blk of rawBlocks) {
    const plain = stripTagsPlain(blk);
    if (!plain || plain.length < 18) continue;
    if (NOISE_LINE_RE.test(plain)) continue;
    if (/^(?:baca\s+juga|baca\s+pula|simak\s+juga|lihat\s+juga)\b/i.test(plain)) continue;
    if (/^\[Gambas:/i.test(plain)) continue;
    kept.push(blk);
  }

  return htmlToSimpleText(kept.join('\n\n'));
}

export async function scrapeArticleUrl(
  rawUrl: string,
  fallback?: { sourceName?: string; title?: string; excerpt?: string; imageUrl?: string; pubDate?: string }
): Promise<ScrapedArticleResult> {
  const { body: html, finalUrl } = await safeFetchExternal(rawUrl, {
    maxBytes: 3_500_000,
    accept: 'text/html,application/xhtml+xml;q=0.9,*/*;q=0.2',
  });

  const ld = extractJsonLdArticle(html);

  const h1Match = html.match(/<h1[^>]*>([\s\S]*?)<\/h1>/i);
  const titleTagMatch = html.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
  const rawTitle = (
    extractMetaContent(html, 'og:title') ||
    ld.headline ||
    (h1Match ? stripTagsPlain(h1Match[1]) : '') ||
    extractMetaContent(html, 'twitter:title') ||
    (titleTagMatch ? stripTagsPlain(titleTagMatch[1]).split('|')[0].split(' - ')[0].trim() : '') ||
    fallback?.title ||
    ''
  )
    .replace(/\s+/g, ' ')
    .replace(/\s*\|\s*(?:Republika\s*Online|ANTARA\s*News|CNN\s*Indonesia|CNBC\s*Indonesia|Tempo\.co|SINDOnews(?:\.com)?|Okezone(?:\.com)?|Kompas\.com|Detik\.com|Tribunnews\.com)\s*$/i, '')
    .replace(/\s*[-–—]\s*(?:ANTARA\s*News|CNN\s*Indonesia|CNBC\s*Indonesia|Republika\s*Online|Tempo\.co)\s*$/i, '')
    .trim();
  const title = rawTitle.slice(0, 220);

  const excerpt = (
    extractMetaContent(html, 'og:description') ||
    extractMetaContent(html, 'description') ||
    ld.description ||
    fallback?.excerpt ||
    ''
  )
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 280);

  const rawImage =
    extractMetaContent(html, 'og:image') ||
    ld.image ||
    extractMetaContent(html, 'twitter:image') ||
    fallback?.imageUrl ||
    '';
  const featuredImage = sanitizePublicHttpUrl(rawImage);

  const author = (
    ld.author ||
    extractMetaContent(html, 'author') ||
    extractMetaContent(html, 'article:author') ||
    'Tim Redaksi'
  ).slice(0, 80);

  const sourceName = (
    fallback?.sourceName ||
    extractMetaContent(html, 'og:site_name') ||
    inferSourceNameFromUrl(finalUrl)
  ).slice(0, 80);

  const rawPublished =
    extractMetaContent(html, 'article:published_time') ||
    ld.datePublished ||
    fallback?.pubDate ||
    '';
  const parsedPub = rawPublished ? new Date(rawPublished) : null;
  const publishedAt =
    parsedPub && !Number.isNaN(parsedPub.getTime())
      ? parsedPub.toISOString()
      : new Date().toISOString();

  // Try well-known Indonesian news content containers first
  const candidates: string[] = [
    extractBalancedElementByClass(html, /class\s*=\s*["'][^"']*(?:wrap__article-detail-content|post-content)[^"']*["']/i),
    extractBalancedElementByClass(html, /class\s*=\s*["'][^"']*detail-text[^"']*["']/i),
    extractBalancedElementByClass(html, /class\s*=\s*["'][^"']*article-content[^"']*["']/i),
    extractBalancedElementByClass(html, /class\s*=\s*["'][^"']*read__content[^"']*["']/i),
    extractBalancedElementByClass(html, /class\s*=\s*["'][^"']*(?:detail_text|content_detail|entry-content|news-content|detail__body-text)[^"']*["']/i),
    extractBalancedElementByClass(html, /itemprop\s*=\s*["']articleBody["']/i),
    (html.match(/<article\b[^>]*>([\s\S]*?)<\/article>/i)?.[1] || ''),
  ];

  let plainContent = '';
  let extractionNote = '';

  for (const candidate of candidates) {
    if (!candidate) continue;
    const cleaned = cleanScrapedParagraphs(candidate);
    if (cleaned.split(/\s+/).filter(Boolean).length >= 35) {
      plainContent = cleaned;
      break;
    }
  }

  if (!plainContent && ld.articleBody) {
    plainContent = htmlToSimpleText(ld.articleBody);
  }

  if (!plainContent) {
    plainContent = excerpt;
    extractionNote =
      'Isi penuh artikel tidak dapat diekstrak otomatis dari halaman sumber (kemungkinan berupa galeri foto/video atau halaman diproteksi). Ringkasan telah diambil untuk Anda lengkapi di editor.';
  }

  const htmlContent = simpleTextToCleanHtml(plainContent);
  const wordCount = stripTagsPlain(htmlContent).split(/\s+/).filter(Boolean).length;

  return {
    title: title || 'Berita Nasional',
    excerpt: excerpt || stripTagsPlain(htmlContent).slice(0, 200),
    plainContent,
    htmlContent,
    featuredImage,
    author,
    sourceName,
    sourceUrl: finalUrl,
    publishedAt,
    wordCount,
    extractionNote,
  };
}
