import { describe, expect, it } from 'vitest';
import { INITIAL_PRODUCTS } from '@/data/mockData';
import { evaluateConditionGrade, GRADE_SCALE } from './conditionGrade';
import type { RankedConfidence, RecommendationItem, ScanResult } from '@/types';
import type { FieldPlanSnapshot } from './pdfReport';

function makeRec(overrides: Partial<RecommendationItem> = {}): RecommendationItem {
  return {
    severity_note: 'Localized leaf symptom observed.',
    region: 'Older lower leaves',
    description: 'Uniform chlorosis along the leaf blade.',
    action: 'Apply recommended foliar and soil correction.',
    ...overrides,
  };
}

function makeRanked(overrides: Partial<RankedConfidence> = {}): RankedConfidence {
  return {
    rawClass: 'Nitrogen',
    label: 'Nitrogen Deficiency',
    confidence: 0.86,
    isHealthy: false,
    recommendation: makeRec(),
    ...overrides,
  };
}

function makeScan(overrides: Partial<ScanResult> = {}): ScanResult {
  const ranked = overrides.ranked || [makeRanked()];
  return {
    scanId: 'scan-test-1',
    crop: 'banana',
    cropDisplay: 'Banana',
    farmerName: 'Test Grower',
    plotName: 'Block A',
    createdAt: '2026-12-01T10:00:00.000Z',
    imageName: 'leaf.jpg',
    originalUrl: 'data:image/jpeg;base64,test',
    gradcamHeatmapUrl: 'data:image/jpeg;base64,cam',
    gradcamOverlayUrl: 'data:image/jpeg;base64,camoverlay',
    igOverlayUrl: 'data:image/jpeg;base64,ig',
    igSignedUrl: null,
    predictedClass: ranked[0].rawClass,
    predictedLabel: ranked[0].label,
    confidence: ranked[0].confidence,
    agreement: '3/3',
    votes: { agree: 3, of: 3 },
    nutrientRisks: {},
    gradcamFocus: {
      focus_type: 'Regional',
      zone: 'Central-Left',
      coverage_pct: 14.5,
      peak_val: 0.91,
    },
    focusPoint: { x: 0.4, y: 0.4 },
    recommendation: ranked[0].recommendation,
    modelNote: null,
    ranked,
    ...overrides,
  };
}

describe('evaluateConditionGrade (A–E clinical grading & fertilizer mapping)', () => {
  it('exposes a complete 5-tier A to E grading scale ordered from best to worst', () => {
    expect(GRADE_SCALE.map((g) => g.grade)).toEqual(['A', 'B', 'C', 'D', 'E']);
    expect(GRADE_SCALE[0].title).toBe('Best Condition');
    expect(GRADE_SCALE[4].title).toBe('Worst / Critical');
  });

  it('assigns Grade A with no corrective deficiency fertilizer for confident healthy leaves', () => {
    const activeClass = makeRanked({
      rawClass: 'Healthy',
      label: 'Healthy Leaf',
      confidence: 0.92,
      isHealthy: true,
    });
    const activeRec = makeRec({
      region: 'Entire lamina',
      severity_note: 'No stress detected.',
    });
    const res = evaluateConditionGrade({
      scan: makeScan({ ranked: [activeClass] }),
      activeClass,
      activeRec,
    });

    expect(res.grade).toBe('A');
    expect(res.healthScore).toBeGreaterThanOrEqual(88);
    expect(res.fertilizersNeeded[0].name).toContain('No Corrective');
    expect(res.shapEvidence).toContain('SHAP (Integrated Gradients)');
  });

  it('assigns Grade B for healthy leaves that carry a low-confidence or quality warning', () => {
    const activeClass = makeRanked({
      rawClass: 'healthy',
      label: 'Healthy',
      confidence: 0.58,
      isHealthy: true,
    });
    const res = evaluateConditionGrade({
      scan: makeScan({ warning: 'Uncertain background lighting', ranked: [activeClass] }),
      activeClass,
      activeRec: makeRec(),
    });

    expect(res.grade).toBe('B');
    expect(res.meta.urgencyLabel).toBe('Low Urgency');
  });

  it('assigns Grade B for mild single-nutrient deficiency and maps condition-specific fertilizers', () => {
    const activeClass = makeRanked({
      rawClass: 'boron-B',
      label: 'Boron Deficiency',
      confidence: 0.81,
    });
    const res = evaluateConditionGrade({
      scan: makeScan({
        crop: 'coffee',
        ranked: [activeClass],
        gradcamFocus: { focus_type: 'Focal', zone: 'Apex', coverage_pct: 7.2, peak_val: 0.85 },
      }),
      activeClass,
      activeRec: makeRec({ region: 'Apical growing tips' }),
    });

    expect(res.grade).toBe('B');
    expect(res.effectiveIntensity).toBe('mild');
    expect(res.fertilizerHeadline).toContain('Borax');
  });

  it('assigns Grade C for moderate single-nutrient deficiency and maps Potassium sources', () => {
    const activeClass = makeRanked({
      rawClass: 'Potassium',
      label: 'Potassium Deficiency',
      confidence: 0.84,
    });
    const res = evaluateConditionGrade({
      scan: makeScan({
        crop: 'banana',
        ranked: [activeClass],
        gradcamFocus: { focus_type: 'Regional', zone: 'Margins', coverage_pct: 16.0, peak_val: 0.88 },
      }),
      activeClass,
      activeRec: makeRec({ region: 'Leaf margins' }),
    });

    expect(res.grade).toBe('C');
    expect(res.effectiveIntensity).toBe('moderate');
    expect(res.meta.actionWindow).toBe('Apply within 3–5 days');
    expect(res.fertilizerHeadline).toContain('Muriate of Potash');
  });

  it('assigns Grade D for moderate multi-nutrient or high-coverage (>20%) stress', () => {
    const activeClass = makeRanked({
      rawClass: 'Nitrogen_Potassium',
      label: 'Nitrogen + Potassium Deficiency',
      confidence: 0.79,
    });
    const res = evaluateConditionGrade({
      scan: makeScan({
        crop: 'ashgourd',
        ranked: [activeClass],
        gradcamFocus: { focus_type: 'Regional', zone: 'Lamina', coverage_pct: 18.0, peak_val: 0.9 },
      }),
      activeClass,
      activeRec: makeRec({ region: 'Older leaf margins & blade' }),
    });

    expect(res.grade).toBe('D');
    expect(res.meta.urgencyLabel).toBe('Urgent');
    expect(res.fertilizersNeeded.length).toBeGreaterThanOrEqual(2);
    expect(res.fertilizerHeadline).toContain('Urea');
    expect(res.fertilizerHeadline).toContain('Muriate of Potash');
  });

  it('assigns Grade E (Emergency / Worst) for severe high-coverage deficiency and respects planSnapshot quantities', () => {
    const activeClass = makeRanked({
      rawClass: 'Nitrogen',
      label: 'Nitrogen Deficiency',
      confidence: 0.91,
    });
    const ureaProduct = INITIAL_PRODUCTS.find((p) => p.n >= 40) || INITIAL_PRODUCTS[0];
    const planSnapshot: FieldPlanSnapshot = {
      unit: 'acre',
      areaValue: 2,
      areaHa: 0.809,
      intensity: 'severe',
      detectedIntensity: 'severe',
      autoReason: '36.4% symptomatic blade coverage',
      activeDose: { n: 330, p2o5: 110, k2o: 250, mgKgHa: 0 },
      schedule: {
        nKgHa: [200, 240],
        p2o5KgHa: [100, 120],
        k2oKgHa: [220, 260],
        basalPct: 40,
        topDressPct: 60,
        maxCapKgHa: 400,
        sourceLabel: 'ICAR Banana Standard',
      },
      isHealthy: false,
      isFungalDisease: false,
      showMaintenancePlan: false,
      lines: [
        {
          product: ureaProduct,
          roleKey: 'n',
          roleLabel: 'Nitrogen Booster',
          isAdjusted: false,
          requiredKg: 580,
          bagsNeeded: 13,
          basalKg: 232,
          topDressKg: 348,
          unitPrice: ureaProduct.pricePerBagInr,
          totalCostInr: 3458,
          orderUrl: 'https://example.com',
        },
      ],
      traceMicro: null,
      dapNitrogenCreditKg: 0,
      grandTotalBags: 13,
      grandTotalKg: 580,
      grandTotalCost: 3458,
    };

    const res = evaluateConditionGrade({
      scan: makeScan({
        crop: 'banana',
        ranked: [activeClass],
        gradcamFocus: { focus_type: 'Broad', zone: 'Entire Blade', coverage_pct: 36.4, peak_val: 0.96 },
      }),
      activeClass,
      activeRec: makeRec(),
      planSnapshot,
    });

    expect(res.grade).toBe('E');
    expect(res.meta.shortLabel).toBe('Emergency');
    expect(res.meta.urgencyLabel).toBe('Immediate Action');
    expect(res.meta.actionWindow).toBe('Immediate (< 24 hours)');
    expect(res.healthScore).toBeLessThanOrEqual(29);
    expect(res.fertilizersNeeded[0].name).toContain(ureaProduct.name);
    expect(res.fertilizersNeeded[0].guidance).toContain('580.0 kg');
    expect(res.fertilizersNeeded[0].guidance).toContain(`13 × ${ureaProduct.packSizeKg}kg`);
  });

  it('prescribes non-NPK antifungal spray for severe Powdery Mildew at Grade E', () => {
    const activeClass = makeRanked({
      rawClass: 'Powdery_Mildew',
      label: 'Powdery Mildew',
      confidence: 0.89,
    });
    const res = evaluateConditionGrade({
      scan: makeScan({
        crop: 'ashgourd',
        ranked: [activeClass],
        gradcamFocus: { focus_type: 'Broad', zone: 'Upper Surface', coverage_pct: 32, peak_val: 0.93 },
      }),
      activeClass,
      activeRec: makeRec({ region: 'Adaxial leaf surface' }),
    });

    expect(res.grade).toBe('E');
    expect(res.fertilizersNeeded[0].name).toContain('Sulfur');
  });
});
