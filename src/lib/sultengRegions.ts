export interface SultengRegionDef {
  name: string;
  slug: string;
  shortLabel?: string;
}

export const SULTENG_REGIONS: SultengRegionDef[] = [
  { name: 'Kota Palu', slug: 'kota-palu' },
  { name: 'Banggai', slug: 'banggai' },
  { name: 'Banggai Kepulauan', slug: 'banggai-kepulauan' },
  { name: 'Banggai Laut', slug: 'banggai-laut' },
  { name: 'Buol', slug: 'buol' },
  { name: 'Donggala', slug: 'donggala' },
  { name: 'Morowali', slug: 'morowali' },
  { name: 'Morowali Utara', slug: 'morowali-utara' },
  { name: 'Parigi Moutong', slug: 'parigi-moutong' },
  { name: 'Poso', slug: 'poso' },
  { name: 'Sigi', slug: 'sigi' },
  { name: 'Tojo Una-Una', slug: 'tojo-una-una' },
  { name: 'Tolitoli', slug: 'tolitoli' },
];

export const SULTENG_REGION_SLUGS = new Set(SULTENG_REGIONS.map((r) => r.slug));
