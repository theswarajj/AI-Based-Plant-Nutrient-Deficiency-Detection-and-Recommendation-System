import { AREA_M2, areaInHa, type AreaUnit } from '@/config/units';
import { CROP_BY_KEY } from '@/config/crops';
import type { CropKey, DoseSchedule, FertilizerProduct, ScanResult } from '@/types';

export type DeficiencyIntensity = 'mild' | 'moderate' | 'severe';

export interface GradeProduct {
  id: string;
  name: string;
  n: number;
  p2o5: number;
  k2o: number;
  packSizeKg?: number;
  pricePerBagInr?: number;
}

export interface PlanBreakdown {
  areaHa: number;
  needKg: { n: number; p2o5: number; k2o: number };
  dapNitrogenCreditKg: number;
  remainingNitrogenKg: number;
  quantitiesKg: Record<string, number>;
  steps: { label: string; formula: string; result: string }[];
}

export interface SelectedPlanLine {
  roleKey: 'p' | 'n' | 'k' | 'mg';
  roleLabel: string;
  nutrientFocus: string;
  product: FertilizerProduct;
  requiredKg: number;
  bagsNeeded: number;
  leftoverKg: number;
  totalCostInr: number;
  basalKg: number;
  topDressKg: number;
  orderUrl: string;
}

export interface IntegratedFieldPlan {
  areaHa: number;
  intensity: DeficiencyIntensity;
  schedule: DoseSchedule;
  activeDose: { n: number; p2o5: number; k2o: number; mgKgHa: number };
  needKg: { n: number; p2o5: number; k2o: number; mg: number };
  dapNitrogenCreditKg: number;
  remainingNitrogenKg: number;
  lines: SelectedPlanLine[];
  totalCostInr: number;
  totalBags: number;
  totalKg: number;
}

const div = (a: number, b: number) => (b > 0 ? a / b : 0);

/**
 * Automatically infers deficiency intensity from leaf scan coverage % (consistent with UI bands).
 */
export function detectIntensityFromScan(scan?: Pick<ScanResult, 'gradcamFocus' | 'confidence'> | null): DeficiencyIntensity {
  if (!scan) return 'moderate';
  const cov = scan.gradcamFocus?.coverage_pct ?? 15;
  if (cov >= 25) return 'severe';
  if (cov > 0 && cov < 11) return 'mild';
  return 'moderate';
}

export interface AutoProductSelection {
  nId: string;
  kId: string;
  pId: string;
  mgId: string;
  includeP: boolean;
  reason: string;
}

/**
 * Recommends the most suitable fertilizer options and starter inclusion
 * from deficiency intensity, land area (ha), and crop type.
 */
export function recommendProductsForContext(params: {
  crop: CropKey;
  rawClass: string;
  areaHa: number;
  intensity: DeficiencyIntensity;
  products: FertilizerProduct[];
}): AutoProductSelection {
  const { crop, rawClass, areaHa, intensity, products } = params;
  const published = products.filter((p) => p.status === 'published');
  const findById = (id: string) => published.find((p) => p.id === id);

  const isSmallPlot = areaHa <= 0.45;
  const isLargePlot = areaHa >= 0.9;
  const rawLower = rawClass.toLowerCase();
  const needsP = rawLower.includes('phosphor') || rawLower === 'p' || rawLower.includes('more-deficiencies');

  // Nitrogen choice: mild + small plot prefers organic neem cake if crop-supported; otherwise high-analysis Urea
  let nProd = findById('urea');
  if (intensity === 'mild' && isSmallPlot) {
    const neem = findById('neem-cake');
    if (neem && neem.crops.includes(crop)) {
      nProd = neem;
    }
  }
  if (!nProd) {
    nProd = published.find((p) => p.n > 0 && p.p2o5 < 20);
  }

  // Potassium choice: mild/small or chloride-sensitive fruiting crops (tomato/cucumber) -> SOP (25kg) or Wood Ash;
  // severe or larger field plots -> concentrated MOP (0-0-60)
  const chlorideSensitive = crop === 'tomato' || crop === 'cucumber';
  let kProd = findById('mop');
  if (intensity === 'mild' && isSmallPlot) {
    kProd = (chlorideSensitive ? findById('sop') : findById('wood-ash')) || findById('sop') || findById('mop');
  } else if (intensity === 'moderate') {
    kProd = chlorideSensitive ? findById('sop') || findById('mop') : findById('mop') || findById('sop');
  } else if (intensity === 'severe' || isLargePlot) {
    kProd = findById('mop') || findById('sop');
  }
  if (!kProd) {
    kProd = published.find((p) => p.k2o >= 5);
  }

  const pProd = findById('dap') || published.find((p) => p.p2o5 >= 15);
  const mgProd = findById('epsom') || published.find((p) => p.targetNutrients.some((t) => t.toLowerCase().includes('magnesium')));

  const includeP = needsP || intensity !== 'mild';
  const reason =
    intensity === 'mild' && isSmallPlot
      ? 'Small-pack gentle options auto-selected for mild stress & compact plot'
      : intensity === 'severe' || isLargePlot
        ? 'High-concentration commercial grades auto-selected for stronger/wider correction'
        : `Crop-matched balanced options auto-selected for ${areaHa.toFixed(2)} ha`;

  return {
    nId: nProd?.id || 'urea',
    kId: kProd?.id || 'mop',
    pId: pProd?.id || 'dap',
    mgId: mgProd?.id || 'epsom',
    includeP,
    reason,
  };
}

/**
 * Resolves an agronomic kg/ha dose schedule for any crop + predicted class.
 */
export function getDoseScheduleForCondition(crop: CropKey, rawClass: string): DoseSchedule {
  const cfg = CROP_BY_KEY[crop];
  if (cfg?.doseByCondition[rawClass]) {
    return cfg.doseByCondition[rawClass];
  }

  const c = rawClass.toLowerCase();
  if (c === 'healthy') {
    return {
      nKgHa: [30, 45],
      p2o5KgHa: [20, 30],
      k2oKgHa: [25, 35],
      basalPct: 50,
      topDressPct: 50,
      maxCapKgHa: 90,
      sourceLabel: `${cfg?.displayName || 'Crop'} Maintenance Baseline`,
    };
  }
  if ((c.includes('nitrogen') || c.includes('n_k')) && (c.includes('potas') || c.includes('n_k'))) {
    return {
      nKgHa: [55, 75],
      p2o5KgHa: [30, 40],
      k2oKgHa: [55, 75],
      basalPct: 45,
      topDressPct: 55,
      maxCapKgHa: 120,
      sourceLabel: `${cfg?.displayName || 'Crop'} Combined N+K Guide`,
    };
  }
  if (c.includes('nitrogen') || c === 'n') {
    return {
      nKgHa: [50, 75],
      p2o5KgHa: [25, 35],
      k2oKgHa: [25, 40],
      basalPct: 40,
      topDressPct: 60,
      maxCapKgHa: 120,
      sourceLabel: `${cfg?.displayName || 'Crop'} Nitrogen Correction`,
    };
  }
  if (c.includes('potas') || c === 'k') {
    return {
      nKgHa: [35, 50],
      p2o5KgHa: [25, 35],
      k2oKgHa: [55, 80],
      basalPct: 45,
      topDressPct: 55,
      maxCapKgHa: 120,
      sourceLabel: `${cfg?.displayName || 'Crop'} Potassium Correction`,
    };
  }
  if (c.includes('phosphor') || c === 'p') {
    return {
      nKgHa: [30, 45],
      p2o5KgHa: [45, 65],
      k2oKgHa: [25, 35],
      basalPct: 75,
      topDressPct: 25,
      maxCapKgHa: 100,
      sourceLabel: `${cfg?.displayName || 'Crop'} Phosphorus Correction`,
    };
  }
  if (c.includes('magnesium') || c.includes('mg')) {
    return {
      nKgHa: [45, 60],
      p2o5KgHa: [25, 35],
      k2oKgHa: [40, 60],
      basalPct: 50,
      topDressPct: 50,
      maxCapKgHa: 110,
      sourceLabel: `${cfg?.displayName || 'Crop'} Magnesium + NPK Guide`,
    };
  }
  return (
    Object.values(cfg?.doseByCondition || {})[0] || {
      nKgHa: [45, 65],
      p2o5KgHa: [25, 35],
      k2oKgHa: [35, 55],
      basalPct: 50,
      topDressPct: 50,
      maxCapKgHa: 110,
      sourceLabel: `${cfg?.displayName || 'Crop'} Balanced Baseline`,
    }
  );
}

/**
 * Scales a dose schedule by deficiency intensity (mild -> low, moderate -> midpoint, severe -> high).
 */
export function scaleDoseByIntensity(
  schedule: DoseSchedule,
  intensity: DeficiencyIntensity,
  rawClass = '',
): { n: number; p2o5: number; k2o: number; mgKgHa: number } {
  const pick = (pair: [number, number]) => {
    if (intensity === 'mild') return pair[0];
    if (intensity === 'severe') return pair[1];
    return Math.round((pair[0] + pair[1]) / 2);
  };
  const needsMg = rawClass.toLowerCase().includes('magnesium') || rawClass.toLowerCase().includes('mg');
  const mgKgHa = needsMg ? (intensity === 'mild' ? 15 : intensity === 'severe' ? 30 : 22) : 0;

  return {
    n: pick(schedule.nKgHa),
    p2o5: pick(schedule.p2o5KgHa),
    k2o: pick(schedule.k2oKgHa),
    mgKgHa,
  };
}

/**
 * Returns a quantity-aware purchase/search URL for the selected fertilizer and bag count.
 */
export function getFertilizerOrderUrl(
  product: Pick<FertilizerProduct, 'name' | 'grade' | 'packSizeKg' | 'retailerUrl'>,
  bagsNeeded?: number,
): string {
  const base = product.retailerUrl?.trim() || '';
  if (!base || base.includes('example.org')) {
    const query = encodeURIComponent(`${product.name} ${product.packSizeKg}kg`);
    const qtySuffix = bagsNeeded && bagsNeeded > 0 ? `&qty=${bagsNeeded}` : '';
    return `https://www.bighaat.com/search?q=${query}${qtySuffix}`;
  }
  try {
    const url = new URL(base);
    if (bagsNeeded && bagsNeeded > 0) {
      url.searchParams.set('qty', String(bagsNeeded));
    }
    return url.toString();
  } catch {
    return base;
  }
}

/**
 * Computes per-product fertilizer quantities, rounded bags, costs, split doses, and buy links.
 */
export function computeSelectedFertilizerPlan(params: {
  crop: CropKey;
  rawClass: string;
  areaValue: number;
  unit: AreaUnit;
  intensity: DeficiencyIntensity;
  selectedN?: FertilizerProduct | null;
  selectedP?: FertilizerProduct | null;
  selectedK?: FertilizerProduct | null;
  selectedMg?: FertilizerProduct | null;
}): IntegratedFieldPlan {
  const { crop, rawClass, areaValue, unit, intensity, selectedN, selectedP, selectedK, selectedMg } = params;
  const areaHa = areaInHa(areaValue, unit);
  const schedule = getDoseScheduleForCondition(crop, rawClass);
  const activeDose = scaleDoseByIntensity(schedule, intensity, rawClass);

  const needKg = {
    n: activeDose.n * areaHa,
    p2o5: activeDose.p2o5 * areaHa,
    k2o: activeDose.k2o * areaHa,
    mg: activeDose.mgKgHa * areaHa,
  };

  const pKg = selectedP && selectedP.p2o5 > 0 ? div(needKg.p2o5, selectedP.p2o5 / 100) : 0;
  const dapNitrogenCreditKg = selectedP ? (pKg * selectedP.n) / 100 : 0;
  const remainingNitrogenKg = Math.max(0, needKg.n - dapNitrogenCreditKg);
  const nKg = selectedN && selectedN.n > 0 ? div(remainingNitrogenKg, selectedN.n / 100) : 0;
  const kKg = selectedK && selectedK.k2o > 0 ? div(needKg.k2o, selectedK.k2o / 100) : 0;
  const mgKg = selectedMg ? needKg.mg : 0;

  const buildLine = (
    roleKey: 'p' | 'n' | 'k' | 'mg',
    roleLabel: string,
    nutrientFocus: string,
    product: FertilizerProduct | null | undefined,
    requiredKg: number,
  ): SelectedPlanLine | null => {
    if (!product || requiredKg <= 0) return null;
    const pack = product.packSizeKg || 50;
    const bagsNeeded = Math.ceil(requiredKg / pack);
    const leftoverKg = Math.max(0, bagsNeeded * pack - requiredKg);
    const totalCostInr = bagsNeeded * (product.pricePerBagInr || 0);
    return {
      roleKey,
      roleLabel,
      nutrientFocus,
      product,
      requiredKg,
      bagsNeeded,
      leftoverKg,
      totalCostInr,
      basalKg: (requiredKg * schedule.basalPct) / 100,
      topDressKg: (requiredKg * schedule.topDressPct) / 100,
      orderUrl: getFertilizerOrderUrl(product, bagsNeeded),
    };
  };

  const lines = [
    buildLine('n', 'Nitrogen Supply', dapNitrogenCreditKg > 0 ? 'Remaining N after DAP credit' : 'Primary Nitrogen', selectedN, nKg),
    buildLine('k', 'Potassium Supply', 'Potash (K₂O)', selectedK, kKg),
    buildLine('p', 'Phosphorus Starter', 'P₂O₅ + 18% N credit', selectedP, pKg),
    buildLine('mg', 'Magnesium Foliar / Soil', 'Magnesium + Sulphur', selectedMg, mgKg),
  ].filter((l): l is SelectedPlanLine => Boolean(l));

  return {
    areaHa,
    intensity,
    schedule,
    activeDose,
    needKg,
    dapNitrogenCreditKg,
    remainingNitrogenKg,
    lines,
    totalCostInr: lines.reduce((sum, l) => sum + l.totalCostInr, 0),
    totalBags: lines.reduce((sum, l) => sum + l.bagsNeeded, 0),
    totalKg: lines.reduce((sum, l) => sum + l.requiredKg, 0),
  };
}

/**
 * Standard extension-service fertilizer calculator with DAP nitrogen credit.
 */
export function plan(
  dose: { n: number; p2o5: number; k2o: number },
  areaHa: number,
  use: { n: GradeProduct; p: GradeProduct; k: GradeProduct },
): Record<string, number> {
  const need = {
    n: dose.n * areaHa,
    p2o5: dose.p2o5 * areaHa,
    k2o: dose.k2o * areaHa,
  };
  const pKg = div(need.p2o5, use.p.p2o5 / 100);
  const nCredit = (pKg * use.p.n) / 100;
  const nKg = div(Math.max(0, need.n - nCredit), use.n.n / 100);
  const kKg = div(need.k2o, use.k.k2o / 100);
  return {
    [use.p.id]: pKg,
    [use.n.id]: nKg,
    [use.k.id]: kKg,
  };
}

export function calculateDetailedPlan(
  dose: { n: number; p2o5: number; k2o: number },
  areaValue: number,
  unit: AreaUnit,
  use: { n: GradeProduct; p: GradeProduct; k: GradeProduct },
): PlanBreakdown {
  const areaHa = areaInHa(areaValue, unit);
  const need = {
    n: dose.n * areaHa,
    p2o5: dose.p2o5 * areaHa,
    k2o: dose.k2o * areaHa,
  };
  const pKg = div(need.p2o5, use.p.p2o5 / 100);
  const nCredit = (pKg * use.p.n) / 100;
  const remN = Math.max(0, need.n - nCredit);
  const nKg = div(remN, use.n.n / 100);
  const kKg = div(need.k2o, use.k.k2o / 100);

  return {
    areaHa,
    needKg: need,
    dapNitrogenCreditKg: nCredit,
    remainingNitrogenKg: remN,
    quantitiesKg: { [use.p.id]: pKg, [use.n.id]: nKg, [use.k.id]: kKg },
    steps: [
      {
        label: '1. Area conversion',
        formula: `${areaValue} ${unit} × ${AREA_M2[unit]} m² ÷ 10,000`,
        result: `${areaHa.toFixed(3)} ha`,
      },
      {
        label: '2. Total nutrient demand',
        formula: `(${dose.n} N, ${dose.p2o5} P₂O₅, ${dose.k2o} K₂O) × ${areaHa.toFixed(3)} ha`,
        result: `${need.n.toFixed(1)} kg N · ${need.p2o5.toFixed(1)} kg P₂O₅ · ${need.k2o.toFixed(1)} kg K₂O`,
      },
      {
        label: `3. ${use.p.name} for Phosphorus`,
        formula: `${need.p2o5.toFixed(1)} kg ÷ ${(use.p.p2o5 / 100).toFixed(2)}`,
        result: `${pKg.toFixed(1)} kg`,
      },
      {
        label: `4. Nitrogen credit from ${use.p.name}`,
        formula: `${pKg.toFixed(1)} kg × ${(use.p.n / 100).toFixed(2)}`,
        result: `${nCredit.toFixed(1)} kg N credited`,
      },
      {
        label: `5. ${use.n.name} for remaining Nitrogen`,
        formula: `max(0, ${need.n.toFixed(1)} − ${nCredit.toFixed(1)}) ÷ ${(use.n.n / 100).toFixed(2)}`,
        result: `${nKg.toFixed(1)} kg`,
      },
      {
        label: `6. ${use.k.name} for Potassium`,
        formula: `${need.k2o.toFixed(1)} kg ÷ ${(use.k.k2o / 100).toFixed(2)}`,
        result: `${kKg.toFixed(1)} kg`,
      },
    ],
  };
}
