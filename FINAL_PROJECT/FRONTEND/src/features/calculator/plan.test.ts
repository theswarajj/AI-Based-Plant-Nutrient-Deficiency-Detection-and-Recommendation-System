import { expect, test } from 'vitest';
import {
  computeSelectedFertilizerPlan,
  detectIntensityFromScan,
  getFertilizerOrderUrl,
  plan,
  recommendProductsForContext,
} from './plan';
import { areaInHa } from '@/config/units';
import { INITIAL_PRODUCTS } from '@/data/mockData';

test('worked example from the plan (0.5 ha with DAP credit)', () => {
  const urea = { id: 'urea', name: 'Urea', n: 46, p2o5: 0, k2o: 0 };
  const dap = { id: 'dap', name: 'DAP', n: 18, p2o5: 46, k2o: 0 };
  const mop = { id: 'mop', name: 'MOP', n: 0, p2o5: 0, k2o: 60 };
  const r = plan({ n: 60, p2o5: 40, k2o: 40 }, 0.5, { n: urea, p: dap, k: mop });
  expect(r.dap).toBeCloseTo(43.48, 1);
  expect(r.urea).toBeCloseTo(48.2, 1);
  expect(r.mop).toBeCloseTo(33.33, 1);
});

test('unit conversions to hectares', () => {
  expect(areaInHa(1, 'ha')).toBeCloseTo(1.0, 4);
  expect(areaInHa(1, 'acre')).toBeCloseTo(0.4047, 3);
  expect(areaInHa(100, 'cent')).toBeCloseTo(0.4047, 3);
});

test('deficiency intensity detection scales quantities and cost', () => {
  expect(
    detectIntensityFromScan({ confidence: 0.78, gradcamFocus: { coverage_pct: 6.5, peak_val: 1, focus_type: 'Focused', zone: 'Central' } }),
  ).toBe('mild');
  expect(
    detectIntensityFromScan({ confidence: 0.95, gradcamFocus: { coverage_pct: 32.0, peak_val: 1, focus_type: 'Broad', zone: 'Central' } }),
  ).toBe('severe');

  const urea = INITIAL_PRODUCTS.find((p) => p.id === 'urea')!;
  const dap = INITIAL_PRODUCTS.find((p) => p.id === 'dap')!;
  const mop = INITIAL_PRODUCTS.find((p) => p.id === 'mop')!;

  const mild = computeSelectedFertilizerPlan({
    crop: 'tomato',
    rawClass: 'N_K',
    areaValue: 1,
    unit: 'ha',
    intensity: 'mild',
    selectedN: urea,
    selectedP: dap,
    selectedK: mop,
  });
  const severe = computeSelectedFertilizerPlan({
    crop: 'tomato',
    rawClass: 'N_K',
    areaValue: 1,
    unit: 'ha',
    intensity: 'severe',
    selectedN: urea,
    selectedP: dap,
    selectedK: mop,
  });

  expect(severe.totalKg).toBeGreaterThan(mild.totalKg);
  expect(severe.totalCostInr).toBeGreaterThanOrEqual(mild.totalCostInr);
  expect(getFertilizerOrderUrl(urea, 2)).toContain('Urea');
  expect(getFertilizerOrderUrl(urea, 2)).toContain('qty=2');
  expect(getFertilizerOrderUrl({ name: 'Borax', grade: '20%', packSizeKg: 1, retailerUrl: '' }, 3)).toContain('qty=3');

  const mildSmall = recommendProductsForContext({
    crop: 'tomato',
    rawClass: 'N_K',
    areaHa: 0.25,
    intensity: 'mild',
    products: INITIAL_PRODUCTS,
  });
  expect(mildSmall.nId).toBe('neem-cake');
  expect(mildSmall.kId).toBe('sop');
  expect(mildSmall.includeP).toBe(false);

  const severeLarge = recommendProductsForContext({
    crop: 'tomato',
    rawClass: 'N_K',
    areaHa: 1.5,
    intensity: 'severe',
    products: INITIAL_PRODUCTS,
  });
  expect(severeLarge.nId).toBe('urea');
  expect(severeLarge.kId).toBe('mop');
  expect(severeLarge.includeP).toBe(true);
});
