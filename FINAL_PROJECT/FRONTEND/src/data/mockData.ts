import type { AuditEntry, CropKey, FertilizerProduct, ScanResult, UserAccount } from '@/types';
import { CROP_BY_KEY } from '@/config/crops';

/**
 * Generates crisp inline SVG botanical specimen plates (raw leaf, Grad-CAM++ RGBA,
 * and Integrated Gradients evidence) so the Specimen Plate slider works cleanly
 * even when the Python backend is not started yet.
 */
function encodeSvg(svg: string): string {
  return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
}

export function buildSpecimenSvgs(
  cropLabel: string,
  focus: { x: number; y: number },
  leafTone = '#558B47',
  symptomTone = '#D99B26',
) {
  const fx = Math.round(focus.x * 480);
  const fy = Math.round(focus.y * 360);

  const originalSvg = encodeSvg(`
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 480 360">
      <rect width="480" height="360" fill="#EDF3EF"/>
      <g opacity="0.22" stroke="#51645A" stroke-width="0.6">
        <line x1="0" y1="90" x2="480" y2="90"/>
        <line x1="0" y1="180" x2="480" y2="180"/>
        <line x1="0" y1="270" x2="480" y2="270"/>
        <line x1="120" y1="0" x2="120" y2="360"/>
        <line x1="240" y1="0" x2="240" y2="360"/>
        <line x1="360" y1="0" x2="360" y2="360"/>
      </g>
      <defs>
        <radialGradient id="symptom" cx="${focus.x}" cy="${focus.y}" r="0.34">
          <stop offset="0%" stop-color="${symptomTone}" stop-opacity="0.92"/>
          <stop offset="55%" stop-color="${symptomTone}" stop-opacity="0.35"/>
          <stop offset="100%" stop-color="${leafTone}" stop-opacity="0"/>
        </radialGradient>
        <linearGradient id="blade" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stop-color="#3C6E3B"/>
          <stop offset="55%" stop-color="${leafTone}"/>
          <stop offset="100%" stop-color="#76A454"/>
        </linearGradient>
      </defs>
      <path d="M88 214 C135 92, 275 56, 396 140 C342 260, 198 296, 88 214 Z" fill="url(#blade)" stroke="#244524" stroke-width="2.2"/>
      <path d="M88 214 C135 92, 275 56, 396 140 C342 260, 198 296, 88 214 Z" fill="url(#symptom)"/>
      <path d="M62 224 C150 198, 285 162, 392 141" fill="none" stroke="#DCEAD5" stroke-width="3" stroke-linecap="round"/>
      <g stroke="#CFE1C6" stroke-width="1.4" fill="none" opacity="0.82">
        <path d="M150 198 C166 155, 190 124, 218 106"/>
        <path d="M210 182 C228 140, 256 112, 288 101"/>
        <path d="M272 167 C292 134, 316 118, 344 114"/>
        <path d="M160 195 C186 226, 215 245, 248 253"/>
        <path d="M222 178 C248 212, 276 228, 308 232"/>
        <path d="M286 164 C308 188, 326 198, 350 198"/>
      </g>
      <text x="20" y="340" font-family="sans-serif" font-size="11" fill="#51645A">${cropLabel} · Botanical Specimen Plate</text>
    </svg>
  `);

  const gradcamHeatmapSvg = encodeSvg(`
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 480 360">
      <defs>
        <radialGradient id="cam1" cx="${focus.x}" cy="${focus.y}" r="0.32">
          <stop offset="0%" stop-color="#FF2A1F" stop-opacity="0.92"/>
          <stop offset="38%" stop-color="#FF9F1C" stop-opacity="0.72"/>
          <stop offset="72%" stop-color="#2EC4B6" stop-opacity="0.36"/>
          <stop offset="100%" stop-color="#1E6091" stop-opacity="0"/>
        </radialGradient>
        <radialGradient id="cam2" cx="${Math.min(0.85, focus.x + 0.14)}" cy="${Math.max(0.2, focus.y - 0.1)}" r="0.18">
          <stop offset="0%" stop-color="#FFD166" stop-opacity="0.7"/>
          <stop offset="100%" stop-color="#2EC4B6" stop-opacity="0"/>
        </radialGradient>
      </defs>
      <ellipse cx="${fx}" cy="${fy}" rx="124" ry="94" fill="url(#cam1)"/>
      <ellipse cx="${fx + 44}" cy="${fy - 22}" rx="72" ry="52" fill="url(#cam2)"/>
      <ellipse cx="${fx}" cy="${fy}" rx="54" ry="38" fill="none" stroke="#FFFFFF" stroke-width="1.5" stroke-opacity="0.88"/>
      <ellipse cx="${fx}" cy="${fy}" rx="84" ry="62" fill="none" stroke="#79C0FF" stroke-width="1.2" stroke-dasharray="5 4" stroke-opacity="0.85"/>
    </svg>
  `);

  const igOverlaySvg = encodeSvg(`
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 480 360">
      <rect width="480" height="360" fill="#101815"/>
      <path d="M88 214 C135 92, 275 56, 396 140 C342 260, 198 296, 88 214 Z" fill="#192822" stroke="#365345" stroke-width="1.6"/>
      <g fill="#FF6B4A" opacity="0.88">
        <circle cx="${fx - 12}" cy="${fy - 6}" r="3.2"/>
        <circle cx="${fx + 6}" cy="${fy + 4}" r="4.1"/>
        <circle cx="${fx - 26}" cy="${fy + 14}" r="2.6"/>
        <circle cx="${fx + 18}" cy="${fy - 14}" r="3.4"/>
        <circle cx="${fx + 30}" cy="${fy + 10}" r="2.4"/>
        <circle cx="${fx - 6}" cy="${fy - 22}" r="2.8"/>
      </g>
      <g fill="#38BDF8" opacity="0.75">
        <circle cx="290" cy="148" r="2.5"/>
        <circle cx="315" cy="172" r="2.2"/>
        <circle cx="242" cy="130" r="2.4"/>
      </g>
      <path d="M150 198 C166 155, 190 124, 218 106 M210 182 C228 140, 256 112, 288 101" stroke="#FF8A65" stroke-width="2" fill="none" stroke-dasharray="4 3"/>
    </svg>
  `);

  return {
    originalUrl: originalSvg,
    gradcamHeatmapUrl: gradcamHeatmapSvg,
    gradcamOverlayUrl: originalSvg,
    igOverlayUrl: igOverlaySvg,
    igSignedUrl: igOverlaySvg,
  };
}

function makeMockScan(
  scanId: string,
  crop: CropKey,
  imageName: string,
  probs: Record<string, number>,
  agreement: string,
  focusPoint: { x: number; y: number },
  zone: string,
  coveragePct: number,
  createdAt: string,
  farmerName = 'Arjun Nair',
  plotName = 'North Block A',
): ScanResult {
  const cfg = CROP_BY_KEY[crop];
  const rankedPairs = Object.entries(probs).sort((a, b) => b[1] - a[1]);
  const [topRaw, topConf] = rankedPairs[0];
  const labelMap = Object.fromEntries(cfg.classes.map((c) => [c.raw, c.label]));
  const [agree, total] = agreement.split('/').map(Number);

  const ranked = rankedPairs.map(([raw, p]) => ({
    rawClass: raw,
    label: labelMap[raw] ?? raw.replace(/_/g, ' '),
    confidence: p,
    isHealthy: raw.toLowerCase() === 'healthy',
    recommendation: cfg.recommendations[raw] ?? {
      region: 'Foliar zone',
      description: `${raw} symptoms observed.`,
      action: 'Follow balanced nutrient management.',
      severity_note: 'Verify with local soil test.',
    },
  }));

  const nutrientRisks: Record<string, number> = {};
  if ('N' in probs && 'K' in probs && 'N_K' in probs) {
    nutrientRisks['Nitrogen Risk'] = Math.round((probs.N + probs.N_K) * 100);
    nutrientRisks['Potassium Risk'] = Math.round((probs.K + probs.N_K) * 100);
  } else if ('Nitrogen' in probs && 'Nitrogen_Potassium' in probs) {
    nutrientRisks['Nitrogen Risk'] = Math.round((probs.Nitrogen + probs.Nitrogen_Potassium + (probs.Nitrogen_Magnesium ?? 0)) * 100);
    nutrientRisks['Potassium Risk'] = Math.round(((probs.Potassium ?? 0) + probs.Nitrogen_Potassium + (probs.Potassium_Magnesium ?? 0)) * 100);
  }

  const svgs = buildSpecimenSvgs(
    cfg.displayName,
    focusPoint,
    topRaw.toLowerCase() === 'healthy' ? '#3B8242' : '#588142',
    topRaw.toLowerCase() === 'healthy' ? '#4FA64F' : '#D98E26',
  );

  return {
    scanId,
    crop,
    cropDisplay: cfg.displayName,
    imageName,
    predictedClass: topRaw,
    predictedLabel: labelMap[topRaw] ?? topRaw,
    confidence: topConf,
    agreement,
    votes: { agree: agree || 1, of: total || 1 },
    ranked,
    nutrientRisks,
    gradcamFocus: {
      coverage_pct: coveragePct,
      peak_val: 1.0,
      focus_type: coveragePct < 12 ? 'Focused' : coveragePct < 28 ? 'Regional' : 'Diffuse',
      zone,
    },
    focusPoint,
    recommendation: ranked[0].recommendation,
    modelNote: cfg.modelNote,
    ...svgs,
    farmerName,
    plotName,
    createdAt,
  };
}

export const INITIAL_SCANS: ScanResult[] = [
  makeMockScan(
    'demo-tomato-16',
    'tomato',
    'tomato__N_K (16).JPG',
    { N_K: 0.8264, N: 0.1081, K: 0.0364, healthy: 0.0291 },
    '4/5',
    { x: 0.44, y: 0.56 },
    'Central',
    6.7,
    '2026-11-28T15:18:04',
    'Arjun Nair',
    'Polyhouse Tomato Plot',
  ),
  makeMockScan(
    'demo-coffee-3',
    'coffee',
    'Ca (3).jpg',
    {
      'calcium-Ca': 0.9112,
      'phosphorus-P': 0.0141,
      'boron-B': 0.0124,
      'nitrogen-N': 0.0119,
      'potasium-K': 0.0117,
      'iron-Fe': 0.0108,
      'manganese-Mn': 0.0099,
      'magnesium-Mg': 0.0096,
      'more-deficiencies': 0.0084,
    },
    '5/5',
    { x: 0.28, y: 0.52 },
    'Left',
    8.9,
    '2026-11-28T15:12:20',
    'Meera Deshmukh',
    'Wayanad Arabica Slope',
  ),
  makeMockScan(
    'demo-eggplant-2',
    'eggplant',
    'eggplant__JAS (2).JPG',
    { Potassium: 0.8293, Healthy: 0.0696, Nitrogen: 0.0587, Nitrogen_Potassium: 0.0424 },
    '5/5',
    { x: 0.34, y: 0.48 },
    'Left',
    16.4,
    '2026-11-28T15:09:44',
    'Arjun Nair',
    'South Terrace Bed',
  ),
  makeMockScan(
    'demo-cucumber-2',
    'cucumber',
    'cucumber__N (2).JPG',
    { N: 0.7524, N_K: 0.1721, healthy: 0.0502, K: 0.0253 },
    '5/5',
    { x: 0.48, y: 0.42 },
    'Central',
    14.2,
    '2026-11-28T14:58:10',
    'Karthik Reddy',
    'Drip Line Block 3',
  ),
  makeMockScan(
    'demo-banana-2',
    'banana',
    'b_2.jpg',
    {
      Boron: 0.977,
      Potassium: 0.016,
      Zinc: 0.004,
      Magnesium: 0.001,
      Healthy: 0.001,
      Iron: 0.001,
      Calcium: 0.0,
      Sulphur: 0.0,
    },
    '1/1',
    { x: 0.52, y: 0.49 },
    'Central',
    29.0,
    '2026-11-28T14:40:00',
    'Arjun Nair',
    'Riverbank Nendran',
  ),
  makeMockScan(
    'demo-rice-3785',
    'rice',
    'IMG_3785.JPG',
    { Potassium: 0.866, Phosphorus: 0.125, Nitrogen: 0.009 },
    '1/1',
    { x: 0.56, y: 0.38 },
    'Upper',
    38.4,
    '2026-11-28T14:20:00',
    'Meera Deshmukh',
    'Lowland Paddy Basin',
  ),
];

export const INITIAL_PRODUCTS: FertilizerProduct[] = [
  {
    id: 'urea',
    name: 'Neem-Coated Urea',
    type: 'chemical',
    grade: '46-0-0',
    n: 46,
    p2o5: 0,
    k2o: 0,
    packSizeKg: 45,
    pricePerBagInr: 266,
    targetNutrients: ['Nitrogen'],
    crops: ['rice', 'banana', 'ashgourd', 'bitter_gourd', 'coffee', 'cucumber', 'eggplant', 'tomato'],
    applicationMethod: 'top-dress',
    description: 'High-analysis slow-release nitrogen granules for vegetative vigour and leaf chlorophyll recovery.',
    retailerLabel: 'Order on BigHaat',
    retailerUrl: 'https://www.bighaat.com/search?q=Neem+Coated+Urea',
    isAffiliate: false,
    status: 'published',
  },
  {
    id: 'dap',
    name: 'Diammonium Phosphate (DAP)',
    type: 'chemical',
    grade: '18-46-0',
    n: 18,
    p2o5: 46,
    k2o: 0,
    packSizeKg: 50,
    pricePerBagInr: 1350,
    targetNutrients: ['Phosphorus', 'Nitrogen'],
    crops: ['rice', 'coffee', 'tomato', 'eggplant', 'cucumber'],
    applicationMethod: 'basal',
    description: 'Primary phosphorus source with 18% starter nitrogen (automatically credited in calculator).',
    retailerLabel: 'Order on IFFCO Bazar',
    retailerUrl: 'https://www.iffcobazar.in/en/catalogsearch/result/?q=DAP',
    isAffiliate: false,
    status: 'published',
  },
  {
    id: 'mop',
    name: 'Muriate of Potash (MOP)',
    type: 'chemical',
    grade: '0-0-60',
    n: 0,
    p2o5: 0,
    k2o: 60,
    packSizeKg: 50,
    pricePerBagInr: 1650,
    targetNutrients: ['Potassium'],
    crops: ['rice', 'banana', 'ashgourd', 'bitter_gourd', 'coffee', 'eggplant'],
    applicationMethod: 'basal',
    description: 'Concentrated potassium chloride supporting fruit weight, turgor, and disease tolerance.',
    retailerLabel: 'Order on BigHaat',
    retailerUrl: 'https://www.bighaat.com/search?q=Muriate+of+Potash',
    isAffiliate: false,
    status: 'published',
  },
  {
    id: 'sop',
    name: 'Potassium Sulfate (SOP)',
    type: 'chemical',
    grade: '0-0-50 (+17.5 S)',
    n: 0,
    p2o5: 0,
    k2o: 50,
    packSizeKg: 25,
    pricePerBagInr: 1950,
    targetNutrients: ['Potassium', 'Sulphur'],
    crops: ['tomato', 'cucumber', 'banana', 'coffee'],
    applicationMethod: 'foliar',
    description: 'Chloride-free water-soluble potassium with sulphur, ideal for fruiting vegetables and drip lines.',
    retailerLabel: 'Order on BigHaat',
    retailerUrl: 'https://www.bighaat.com/search?q=Potassium+Sulphate+0+0+50',
    isAffiliate: false,
    status: 'published',
  },
  {
    id: 'epsom',
    name: 'Magnesium Sulfate (Epsom Salt)',
    type: 'chemical',
    grade: 'Mg 9.6% · S 12%',
    n: 0,
    p2o5: 0,
    k2o: 0,
    packSizeKg: 25,
    pricePerBagInr: 680,
    targetNutrients: ['Magnesium', 'Sulphur'],
    crops: ['banana', 'ashgourd', 'bitter_gourd', 'coffee'],
    applicationMethod: 'foliar',
    description: 'Rapidly soluble 2% foliar spray to halt interveinal chlorosis on mature leaves.',
    retailerLabel: 'Order on BigHaat',
    retailerUrl: 'https://www.bighaat.com/search?q=Magnesium+Sulphate',
    isAffiliate: false,
    status: 'published',
  },
  {
    id: 'vermicompost',
    name: 'Enriched Vermicompost',
    type: 'organic',
    grade: '1.5-0.8-1.2 (Organic)',
    n: 1.5,
    p2o5: 0.8,
    k2o: 1.2,
    packSizeKg: 50,
    pricePerBagInr: 420,
    targetNutrients: ['Nitrogen', 'Organic Matter'],
    crops: ['rice', 'banana', 'ashgourd', 'bitter_gourd', 'coffee', 'cucumber', 'eggplant', 'tomato'],
    applicationMethod: 'ring',
    description: 'Humus-rich earthworm castings improving soil cation exchange and microbial nutrient release.',
    retailerLabel: 'Order on BigHaat',
    retailerUrl: 'https://www.bighaat.com/search?q=Vermicompost',
    isAffiliate: false,
    status: 'published',
  },
  {
    id: 'neem-cake',
    name: 'Cold-Pressed Neem Cake',
    type: 'organic',
    grade: '4.5-1.0-1.5 (Organic)',
    n: 4.5,
    p2o5: 1.0,
    k2o: 1.5,
    packSizeKg: 25,
    pricePerBagInr: 720,
    targetNutrients: ['Nitrogen', 'Soil Health'],
    crops: ['eggplant', 'tomato', 'banana', 'coffee', 'cucumber'],
    applicationMethod: 'basal',
    description: 'Natural nitrification inhibitor and organic nitrogen supplement applied at planting.',
    retailerLabel: 'Order on BigHaat',
    retailerUrl: 'https://www.bighaat.com/search?q=Neem+Cake+Fertilizer',
    isAffiliate: false,
    status: 'published',
  },
  {
    id: 'wood-ash',
    name: 'Sieved Hardwood Ash',
    type: 'organic',
    grade: '0-1.5-5.0 + Ca (Organic)',
    n: 0,
    p2o5: 1.5,
    k2o: 5.0,
    packSizeKg: 25,
    pricePerBagInr: 290,
    targetNutrients: ['Potassium', 'Calcium'],
    crops: ['ashgourd', 'bitter_gourd', 'banana', 'coffee', 'eggplant'],
    applicationMethod: 'ring',
    description: 'Traditional alkaline potassium and calcium amendment for acidic beds.',
    retailerLabel: 'Order on BigHaat',
    retailerUrl: 'https://www.bighaat.com/search?q=Wood+Ash+Fertilizer',
    isAffiliate: false,
    status: 'published',
  },
];

export const INITIAL_USERS: UserAccount[] = [
  {
    id: 'usr-farmer-1',
    name: 'Arjun Nair',
    contact: 'arjun.nair@fertileaf.ai',
    role: 'farmer',
    status: 'active',
    location: 'Thrissur, Kerala',
    crops: ['tomato', 'banana', 'eggplant', 'rice'],
    plots: [
      { id: 'plot-1', name: 'Polyhouse Tomato Plot', crop: 'tomato', areaValue: 1.25, unit: 'acre' },
      { id: 'plot-2', name: 'Riverbank Nendran', crop: 'banana', areaValue: 0.8, unit: 'ha' },
    ],
    language: 'EN',
    lastActive: '2026-11-28T15:18:04',
    joinedAt: '2026-09-14',
  },
  {
    id: 'usr-farmer-2',
    name: 'Meera Deshmukh',
    contact: 'meera.d@fertileaf.ai',
    role: 'farmer',
    status: 'active',
    location: 'Wayanad, Kerala',
    crops: ['coffee', 'rice'],
    plots: [{ id: 'plot-3', name: 'Wayanad Arabica Slope', crop: 'coffee', areaValue: 2.5, unit: 'acre' }],
    language: 'EN',
    lastActive: '2026-11-28T15:12:20',
    joinedAt: '2026-09-22',
  },
  {
    id: 'usr-farmer-3',
    name: 'Karthik Reddy',
    contact: 'karthik.r@fertileaf.ai',
    role: 'farmer',
    status: 'active',
    location: 'Guntur, Andhra Pradesh',
    crops: ['cucumber', 'ashgourd', 'bitter_gourd'],
    plots: [{ id: 'plot-4', name: 'Drip Line Block 3', crop: 'cucumber', areaValue: 1.0, unit: 'acre' }],
    language: 'EN',
    lastActive: '2026-11-28T14:58:10',
    joinedAt: '2026-10-05',
  },
  {
    id: 'usr-pending-1',
    name: 'Lakshmi Devi',
    contact: 'lakshmi.devi@farmmail.in',
    role: 'farmer',
    status: 'pending',
    location: 'Coimbatore, Tamil Nadu',
    crops: ['banana', 'tomato', 'eggplant'],
    plots: [{ id: 'plot-5', name: 'East Well Plot', crop: 'eggplant', areaValue: 1.5, unit: 'acre' }],
    language: 'TA',
    lastActive: '2026-11-28T11:40:00',
    joinedAt: '2026-11-28',
  },
  {
    id: 'usr-pending-2',
    name: 'Suresh Gowda',
    contact: 'suresh.gowda@coffeeestate.in',
    role: 'farmer',
    status: 'pending',
    location: 'Chikkamagaluru, Karnataka',
    crops: ['coffee'],
    plots: [{ id: 'plot-6', name: 'Hill Shade Block', crop: 'coffee', areaValue: 3.0, unit: 'acre' }],
    language: 'KN',
    lastActive: '2026-11-28T10:15:00',
    joinedAt: '2026-11-28',
  },
  {
    id: 'usr-admin-1',
    name: 'Dr. Jyothika Menon',
    contact: 'admin@fertileaf.ai',
    role: 'admin',
    status: 'active',
    location: 'Agronomy HQ',
    crops: ['rice', 'banana', 'ashgourd', 'bitter_gourd', 'coffee', 'cucumber', 'eggplant', 'tomato'],
    plots: [],
    language: 'EN',
    lastActive: '2026-11-28T18:10:00',
    joinedAt: '2026-08-01',
  },
];

export const INITIAL_AUDIT: AuditEntry[] = [
  {
    id: 'aud-1',
    actor: 'Dr. Jyothika Menon',
    actorRole: 'admin',
    action: 'Published Catalogue',
    target: 'Potassium Sulfate (SOP)',
    details: 'Updated drip fertigation guidance for Tomato and Cucumber.',
    timestamp: '2026-11-28T14:15:00',
  },
  {
    id: 'aud-2',
    actor: 'Arjun Nair',
    actorRole: 'farmer',
    action: 'Analyzed Leaf',
    target: 'Tomato · tomato__N_K (16).JPG',
    details: 'Top prediction: Nitrogen + Potassium (82.6% confidence).',
    timestamp: '2026-11-28T15:18:04',
  },
  {
    id: 'aud-3',
    actor: 'Meera Deshmukh',
    actorRole: 'farmer',
    action: 'Analyzed Leaf',
    target: 'Coffee · Ca (3).jpg',
    details: 'Top prediction: Calcium (Ca) (91.1% confidence).',
    timestamp: '2026-11-28T15:12:20',
  },
];
