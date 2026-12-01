import type { DeficiencyIntensity } from '@/features/calculator/plan';
import type { FieldPlanSnapshot } from '@/lib/pdfReport';
import type { RankedConfidence, RecommendationItem, ScanResult } from '@/types';

export type GradeKey = 'A' | 'B' | 'C' | 'D' | 'E';

export interface GradeDefinition {
  grade: GradeKey;
  title: string;
  shortLabel: string;
  conditionBand: string;
  urgencyLabel: string;
  actionWindow: string;
  hexColor: string;
  hexBg: string;
  hexBorder: string;
  badgeClass: string;
  cardClass: string;
  tileActiveClass: string;
}

export interface FertilizerPrescriptionItem {
  name: string;
  role: string;
  guidance: string;
}

export interface ConditionGradeEvaluation {
  grade: GradeKey;
  healthScore: number; // 10..100 (100 = best condition)
  meta: GradeDefinition;
  effectiveIntensity: DeficiencyIntensity;
  sharpSummary: string;
  shapEvidence: string;
  fertilizersNeeded: FertilizerPrescriptionItem[];
  fertilizerHeadline: string;
  scale: GradeDefinition[];
}

export const GRADE_SCALE: GradeDefinition[] = [
  {
    grade: 'A',
    title: 'Best Condition',
    shortLabel: 'Optimal',
    conditionBand: 'Healthy & Balanced',
    urgencyLabel: 'No Urgency',
    actionWindow: 'Routine scout (14–21 days)',
    hexColor: '#15613C',
    hexBg: '#EEF7F1',
    hexBorder: '#73BA91',
    badgeClass: 'border-leaf-200 bg-leaf-50 text-leaf-700',
    cardClass: 'border-leaf-200 bg-leaf-50/60',
    tileActiveClass: 'border-leaf-600 bg-leaf-600 text-white shadow-sm',
  },
  {
    grade: 'B',
    title: 'Mild Condition',
    shortLabel: 'Early Watch',
    conditionBand: 'Mild Localized Stress',
    urgencyLabel: 'Low Urgency',
    actionWindow: 'Treat within 7–10 days',
    hexColor: '#0F766E',
    hexBg: '#ECFEFF',
    hexBorder: '#5EEAD4',
    badgeClass: 'border-teal-200 bg-teal-50 text-teal-800',
    cardClass: 'border-teal-200 bg-teal-50/50',
    tileActiveClass: 'border-teal-700 bg-teal-700 text-white shadow-sm',
  },
  {
    grade: 'C',
    title: 'Moderate Condition',
    shortLabel: 'Developing',
    conditionBand: 'Moderate Deficiency',
    urgencyLabel: 'Action Soon',
    actionWindow: 'Apply within 3–5 days',
    hexColor: '#B45309',
    hexBg: '#FFF6DC',
    hexBorder: '#F59E0B',
    badgeClass: 'border-amber-300 bg-marigold-50 text-marigold-ink',
    cardClass: 'border-amber-200 bg-marigold-50/70',
    tileActiveClass: 'border-amber-600 bg-amber-600 text-white shadow-sm',
  },
  {
    grade: 'D',
    title: 'Poor Condition',
    shortLabel: 'High Stress',
    conditionBand: 'Spreading / High Deficit',
    urgencyLabel: 'Urgent',
    actionWindow: 'Apply within 24–48 hours',
    hexColor: '#C2410C',
    hexBg: '#FFF0E5',
    hexBorder: '#FB923C',
    badgeClass: 'border-orange-300 bg-orange-50 text-orange-800',
    cardClass: 'border-orange-200 bg-orange-50/70',
    tileActiveClass: 'border-orange-600 bg-orange-600 text-white shadow-sm',
  },
  {
    grade: 'E',
    title: 'Worst / Critical',
    shortLabel: 'Emergency',
    conditionBand: 'Severe / Critical Urgency',
    urgencyLabel: 'Immediate Action',
    actionWindow: 'Immediate (< 24 hours)',
    hexColor: '#B42318',
    hexBg: '#FEF3F2',
    hexBorder: '#F87171',
    badgeClass: 'border-red-300 bg-danger-50 text-danger',
    cardClass: 'border-red-200 bg-danger-50/70',
    tileActiveClass: 'border-danger bg-danger text-white shadow-sm',
  },
];

const GRADE_BY_KEY: Record<GradeKey, GradeDefinition> = GRADE_SCALE.reduce(
  (acc, item) => {
    acc[item.grade] = item;
    return acc;
  },
  {} as Record<GradeKey, GradeDefinition>,
);

function getConditionFertilizerItems(
  crop: ScanResult['crop'],
  rawClass: string,
  grade: GradeKey,
  planSnapshot?: FieldPlanSnapshot | null,
): { items: FertilizerPrescriptionItem[]; headline: string } {
  const c = rawClass.toLowerCase();
  const isUrgent = grade === 'D' || grade === 'E';

  if (c === 'healthy') {
    if (grade === 'A') {
      return {
        items: [
          {
            name: 'No Corrective Deficiency Fertilizer Needed',
            role: 'Maintenance Only',
            guidance: 'Foliage shows balanced nutrition — continue scheduled organic compost or crop-stage feeding.',
          },
          {
            name: 'Enriched Vermicompost (1.5-0.8-1.2)',
            role: 'Optional Soil Health',
            guidance: 'Maintain microbial cation exchange on routine monthly schedule.',
          },
        ],
        headline: 'Healthy leaf (Grade A) — no corrective chemical fertilizer required.',
      };
    }
    return {
      items: [
        {
          name: 'Preventive Observation + Enriched Vermicompost',
          role: 'Borderline Watch',
          guidance: 'Confusable or borderline signal detected — verify older leaves before adding chemical N/K.',
        },
      ],
      headline: 'Borderline healthy check (Grade B) — inspect leaf margins before fertilizing.',
    };
  }

  if (c.includes('mildew')) {
    return {
      items: [
        {
          name: 'Wettable Sulfur Fungicide / Potassium Bicarbonate Spray',
          role: 'Disease Control (Not NPK)',
          guidance: isUrgent
            ? 'Spray urgently to halt fungal spread; prune severely coated leaves and improve airflow.'
            : 'Apply preventive sulfur or potassium bicarbonate spray; avoid excess nitrogen top-dressing.',
        },
      ],
      headline: 'Fungal Powdery Mildew — treat with Sulfur / Potassium Bicarbonate spray (not NPK).',
    };
  }

  const items: FertilizerPrescriptionItem[] = [];

  // If live planner lines exist from FieldFertilizerPlanner, lead with exact selected bags/kg
  if (planSnapshot && !planSnapshot.isHealthy && !planSnapshot.isFungalDisease && planSnapshot.lines.length > 0) {
    planSnapshot.lines.forEach((line) => {
      items.push({
        name: `${line.product.name} (${line.product.grade})`,
        role: line.roleLabel,
        guidance: `${line.requiredKg.toFixed(1)} kg (${line.bagsNeeded} × ${line.product.packSizeKg}kg) · ${Math.round(line.basalKg)} kg basal / ${Math.round(line.topDressKg)} kg top-dress`,
      });
    });
    if (planSnapshot.traceMicro && planSnapshot.traceMicro.packs > 0) {
      items.push({
        name: planSnapshot.traceMicro.name,
        role: 'Trace Micronutrient',
        guidance: `${planSnapshot.traceMicro.kg.toFixed(1)} kg (${planSnapshot.traceMicro.packs} × ${planSnapshot.traceMicro.packKg}kg) · ${planSnapshot.traceMicro.method}`,
      });
    }
    const names = items.map((i) => i.name.split(' (')[0]).join(' + ');
    return {
      items,
      headline: `${names} (${planSnapshot.grandTotalBags} bag${planSnapshot.grandTotalBags === 1 ? '' : 's'} · ${planSnapshot.grandTotalKg.toFixed(1)} kg for ${planSnapshot.areaValue} ${planSnapshot.unit})`,
    };
  }

  // Fallback / general condition-based fertilizer mapping when no planner snapshot is passed
  const hasN = c.includes('nitrogen') || c === 'n' || c === 'n_k' || c.includes('more-deficiencies');
  const hasK = c.includes('potas') || c === 'k' || c === 'n_k' || c.includes('more-deficiencies');
  const hasP = c.includes('phosphor') || c === 'p' || c.includes('more-deficiencies');
  const hasMg = c.includes('magnesium') || c.includes('mg');
  const chlorideSensitive = crop === 'tomato' || crop === 'cucumber';

  if (hasN) {
    items.push(
      grade === 'B'
        ? {
            name: 'Cold-Pressed Neem Cake (4.5-1.0-1.5) or 1.5% Urea Foliar',
            role: 'Nitrogen Supply',
            guidance: 'Gentle nitrogen top-up for mild chlorophyll loss without excess vegetative flush.',
          }
        : {
            name: 'Neem-Coated Urea (46-0-0)',
            role: 'Primary Nitrogen',
            guidance: isUrgent
              ? 'Immediate soil top-dress + 2% Urea foliar spray for rapid chlorophyll recovery.'
              : 'Split soil application (basal + active vegetative top-dress).',
          },
    );
  }
  if (hasP) {
    items.push({
      name: 'Diammonium Phosphate — DAP (18-46-0) or SSP',
      role: 'Phosphorus Starter',
      guidance: 'Root-zone placement to restore energy transfer (includes 18% starter N credit).',
    });
  }
  if (hasK) {
    items.push(
      chlorideSensitive || grade === 'B'
        ? {
            name: 'Potassium Sulfate — SOP (0-0-50 + 17.5% S)',
            role: 'Potassium Supply',
            guidance: 'Chloride-free water-soluble potash for drip/foliar uptake and margin strength.',
          }
        : {
            name: 'Muriate of Potash — MOP (0-0-60)',
            role: 'Primary Potassium',
            guidance: isUrgent
              ? 'Full potash split + foliar 0.5% SOP rescue to stop marginal leaf scorch.'
              : 'Split soil application around active root zone.',
          },
    );
  }
  if (hasMg) {
    items.push({
      name: 'Magnesium Sulfate — Epsom Salt (Mg 9.6% · S 12%)',
      role: 'Magnesium Correction',
      guidance: '2% foliar spray to halt interveinal chlorosis and restore chlorophyll core.',
    });
  }
  if (c.includes('boron') || c === 'boron-b') {
    items.push({
      name: 'Borax / Solubor (Boron 20%)',
      role: 'Boron Micronutrient',
      guidance: 'Soil 10–20 g/plant or 0.2% boric acid foliar spray on new flush.',
    });
  }
  if (c.includes('calcium') || c === 'calcium-ca') {
    items.push({
      name: 'Agricultural Gypsum (CaSO₄) / Calcium Nitrate',
      role: 'Calcium Amendment',
      guidance: 'Soil amendment + 0.5% CaCl₂ foliar spray to stabilize young leaf walls.',
    });
  }
  if (c.includes('iron') || c === 'iron-fe') {
    items.push({
      name: 'Chelated Iron Fe-EDTA (12% Fe) / Ferrous Sulfate',
      role: 'Iron Micronutrient',
      guidance: '0.5% foliar spray on youngest chlorotic leaves; verify soil pH < 7.0.',
    });
  }
  if (c.includes('manganese') || c === 'manganese-mn') {
    items.push({
      name: 'Manganese Sulfate (30.5% Mn)',
      role: 'Manganese Micronutrient',
      guidance: '0.5% foliar spray with lime buffer on mottled new leaves.',
    });
  }
  if (c.includes('zinc')) {
    items.push({
      name: 'Zinc Sulfate Heptahydrate (21% Zn)',
      role: 'Zinc Micronutrient',
      guidance: '0.5% foliar spray + soil drench to correct narrow chlorotic leaves.',
    });
  }
  if (c.includes('sulphur')) {
    items.push({
      name: 'Gypsum (CaSO₄) / Potassium Sulfate (SOP)',
      role: 'Sulphur Correction',
      guidance: '0.5% foliar SOP or soil gypsum to restore uniform pale-yellow young leaves.',
    });
  }
  if (c.includes('more-deficiencies')) {
    items.push({
      name: 'Balanced NPK (19-19-19) + Chelated Micronutrients',
      role: 'Multi-Nutrient Recovery',
      guidance: 'Apply balanced foliar + soil NPK and confirm exact ratios via soil test.',
    });
  }

  if (items.length === 0) {
    items.push({
      name: 'Crop-Matched Balanced NPK (19-19-19)',
      role: 'General Corrective Feed',
      guidance: 'Apply balanced soluble NPK per local extension guidelines.',
    });
  }

  return {
    items,
    headline: items.map((i) => i.name.split(' — ')[0].split(' (')[0]).join(' + '),
  };
}

/**
 * Evaluates a clinical A–E Condition Grade (A = Best, E = Worst / Urgent),
 * generates a sharp SHAP (Integrated Gradients) & Grad-CAM++ condition detail,
 * and maps exact fertilizers required for the condition and urgency level.
 */
export function evaluateConditionGrade(params: {
  scan: ScanResult;
  activeClass: RankedConfidence;
  activeRec: RecommendationItem;
  intensity?: DeficiencyIntensity;
  planSnapshot?: FieldPlanSnapshot | null;
}): ConditionGradeEvaluation {
  const { scan, activeClass, activeRec, planSnapshot } = params;
  const coverage = Number(scan.gradcamFocus?.coverage_pct ?? 15);
  const conf = Number(activeClass.confidence ?? scan.confidence ?? 0.5);
  const rawLower = activeClass.rawClass.toLowerCase();

  const inferredIntensity: DeficiencyIntensity =
    coverage >= 25 ? 'severe' : coverage > 0 && coverage < 11 ? 'mild' : 'moderate';
  const effectiveIntensity: DeficiencyIntensity =
    planSnapshot?.intensity ?? params.intensity ?? inferredIntensity;

  const isHealthy = activeClass.isHealthy;
  const isFungal = rawLower.includes('mildew');
  const isMulti =
    rawLower.includes('nitrogen_potassium') ||
    rawLower === 'n_k' ||
    rawLower.includes('nitrogen_magnesium') ||
    rawLower.includes('potassium_magnesium') ||
    rawLower.includes('more-deficiencies');

  let grade: GradeKey;
  let healthScore: number;

  if (isHealthy) {
    if (conf >= 0.65 && !scan.warning) {
      grade = 'A';
      healthScore = Math.min(99, Math.max(88, Math.round(86 + conf * 13)));
    } else {
      grade = 'B';
      healthScore = Math.min(86, Math.max(72, Math.round(70 + conf * 18)));
    }
  } else if (isFungal) {
    if (effectiveIntensity === 'severe' || coverage >= 25) {
      grade = 'E';
      healthScore = Math.max(12, Math.min(28, Math.round(34 - coverage * 0.4)));
    } else if (effectiveIntensity === 'moderate') {
      grade = 'D';
      healthScore = Math.max(32, Math.min(48, Math.round(52 - coverage * 0.5)));
    } else {
      grade = 'C';
      healthScore = Math.max(52, Math.min(66, Math.round(68 - coverage * 0.6)));
    }
  } else if (effectiveIntensity === 'mild') {
    if (isMulti && coverage >= 8) {
      grade = 'C';
      healthScore = Math.max(54, Math.min(68, Math.round(70 - coverage * 0.9)));
    } else {
      grade = 'B';
      healthScore = Math.max(70, Math.min(86, Math.round(86 - coverage * 0.9)));
    }
  } else if (effectiveIntensity === 'moderate') {
    if (isMulti || coverage >= 20) {
      grade = 'D';
      healthScore = Math.max(34, Math.min(49, Math.round(54 - coverage * 0.55)));
    } else {
      grade = 'C';
      healthScore = Math.max(50, Math.min(68, Math.round(72 - coverage * 0.7)));
    }
  } else {
    // severe intensity
    if (coverage >= 28 || conf >= 0.68 || isMulti) {
      grade = 'E';
      healthScore = Math.max(12, Math.min(29, Math.round(35 - coverage * 0.35)));
    } else {
      grade = 'D';
      healthScore = Math.max(31, Math.min(47, Math.round(50 - coverage * 0.45)));
    }
  }

  const meta = GRADE_BY_KEY[grade];
  const { items: fertilizersNeeded, headline: fertilizerHeadline } = getConditionFertilizerItems(
    scan.crop,
    activeClass.rawClass,
    grade,
    planSnapshot,
  );

  const zone = scan.gradcamFocus?.zone || 'Central';
  const focusType = scan.gradcamFocus?.focus_type || 'Regional';
  const region = activeRec.region || 'foliar lamina';
  const hasIg = Boolean(scan.igOverlayUrl);

  const sharpSummary = isHealthy
    ? grade === 'A'
      ? `${activeClass.label} confirmed (${(conf * 100).toFixed(1)}%) — intact chlorophyll and healthy lamina with no corrective deficiency intervention needed.`
      : `${activeClass.label} primary match (${(conf * 100).toFixed(1)}%), flagged for early follow-up inspection before applying fertilizer.`
    : `${activeClass.label} (${(conf * 100).toFixed(1)}% · ${effectiveIntensity} intensity) affecting ${region.toLowerCase()}. ${activeRec.severity_note}`;

  const shapEvidence = hasIg
    ? `SHAP (Integrated Gradients) pixel attribution & Grad-CAM++ (${focusType.toLowerCase()} focus, ${coverage.toFixed(1)}% area in ${zone} zone) isolate positive symptom evidence directly on the ${region.toLowerCase()}.`
    : `Grad-CAM++ spatial attribution (${focusType.toLowerCase()} focus, ${coverage.toFixed(1)}% leaf area in ${zone} zone) concentrates on the ${region.toLowerCase()} to validate this ${grade}-grade diagnosis.`;

  return {
    grade,
    healthScore,
    meta,
    effectiveIntensity,
    sharpSummary,
    shapEvidence,
    fertilizersNeeded,
    fertilizerHeadline,
    scale: GRADE_SCALE,
  };
}
