import { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion, useReducedMotion } from 'motion/react';
import { toast } from 'sonner';
import {
  Check,
  Copy,
  ExternalLink,
  Flame,
  Leaf,
  MapPin,
  Minus,
  PackageCheck,
  Plus,
  RotateCcw,
  ShoppingBag,
  Sparkles,
  Wand2,
} from 'lucide-react';
import { UNIT_LABELS, areaInHa, type AreaUnit } from '@/config/units';
import { dur, ease } from '@/config/motion';
import {
  computeSelectedFertilizerPlan,
  detectIntensityFromScan,
  getFertilizerOrderUrl,
  recommendProductsForContext,
  type DeficiencyIntensity,
} from '@/features/calculator/plan';
import { AnimatedNumber } from '@/features/components/AnimatedNumber';
import type { FieldPlanSnapshot } from '@/lib/pdfReport';
import { useAppStore } from '@/store/useAppStore';
import type { FertilizerProduct, RankedConfidence, ScanResult } from '@/types';

interface MicronutrientCard {
  name: string;
  dosePerHaKg: number;
  packKg: number;
  approxPriceInr: number;
  method: string;
}

function getTraceMicronutrientOption(rawClass: string): MicronutrientCard | null {
  const c = rawClass.toLowerCase();
  if (c.includes('boron') || c === 'boron-b') {
    return { name: 'Borax / Solubor (Boron 20%)', dosePerHaKg: 10, packKg: 1, approxPriceInr: 320, method: 'Soil / 0.2% foliar spray' };
  }
  if (c.includes('zinc')) {
    return { name: 'Zinc Sulfate Heptahydrate (21% Zn)', dosePerHaKg: 25, packKg: 5, approxPriceInr: 550, method: 'Soil drench / 0.5% foliar spray' };
  }
  if (c.includes('iron')) {
    return { name: 'Chelated Iron Fe-EDTA (12% Fe)', dosePerHaKg: 5, packKg: 1, approxPriceInr: 620, method: '0.5% foliar spray on new flush' };
  }
  if (c.includes('calcium')) {
    return { name: 'Agricultural Gypsum / Calcium Nitrate', dosePerHaKg: 100, packKg: 25, approxPriceInr: 850, method: 'Soil application + 0.5% spray' };
  }
  if (c.includes('manganese')) {
    return { name: 'Manganese Sulfate (30.5% Mn)', dosePerHaKg: 12, packKg: 1, approxPriceInr: 280, method: '0.5% foliar spray' };
  }
  return null;
}

const INTENSITY_META: Record<
  DeficiencyIntensity,
  { label: string; hint: string; dotClass: string; badgeClass: string; mult: number }
> = {
  mild: {
    label: 'Mild',
    hint: '<11% leaf focus · Gentle dose',
    dotClass: 'bg-leaf-600',
    badgeClass: 'border-leaf-200 bg-leaf-50 text-leaf-700',
    mult: 0.75,
  },
  moderate: {
    label: 'Moderate',
    hint: '11–25% focus · Standard dose',
    dotClass: 'bg-marigold',
    badgeClass: 'border-amber-200 bg-marigold-50 text-marigold-ink',
    mult: 1.0,
  },
  severe: {
    label: 'Severe',
    hint: '>25% focus · Intensive dose',
    dotClass: 'bg-danger',
    badgeClass: 'border-red-200 bg-danger-50 text-danger',
    mult: 1.3,
  },
};

type RoleKey = 'n' | 'k' | 'p' | 'mg';

interface FieldFertilizerPlannerProps {
  scan: ScanResult;
  activeClass: RankedConfidence;
  onPlanChange?: (snapshot: FieldPlanSnapshot) => void;
}

/**
 * Interactive post-scan fertilizer planner:
 * Auto-selects optimal fertilizer products from deficiency intensity + land area,
 * lets the farmer fine-tune land, intensity, product choice, manual kg/bags & price,
 * and opens quantity-matched purchase links.
 */
export function FieldFertilizerPlanner({ scan, activeClass, onPlanChange }: FieldFertilizerPlannerProps) {
  const navigate = useNavigate();
  const sysReduce = useReducedMotion();
  const appReduce = useAppStore((s) => s.reduceMotion);
  const reduce = Boolean(sysReduce || appReduce);

  const products = useAppStore((s) => s.products);
  const defaultUnit = useAppStore((s) => s.defaultUnit);
  const currentUserId = useAppStore((s) => s.currentUserId);
  const impersonateUserId = useAppStore((s) => s.impersonateUserId);
  const users = useAppStore((s) => s.users);

  const activeUser = users.find((u) => u.id === (impersonateUserId || currentUserId));
  const savedPlots = activeUser?.plots || [];
  const matchingPlot = savedPlots.find((p) => p.crop === scan.crop) || savedPlots[0];

  const published = useMemo(() => products.filter((p) => p.status === 'published'), [products]);

  const nOptions = useMemo(
    () => published.filter((p) => (p.n >= 4 && p.p2o5 < 20) || (p.n > 0 && p.targetNutrients.includes('Nitrogen') && p.p2o5 < 20)),
    [published],
  );
  const kOptions = useMemo(
    () => published.filter((p) => p.k2o >= 5),
    [published],
  );
  const pOptions = useMemo(
    () => published.filter((p) => p.p2o5 >= 15),
    [published],
  );
  const mgOptions = useMemo(
    () => published.filter((p) => p.targetNutrients.some((t) => t.toLowerCase().includes('magnesium'))),
    [published],
  );

  const detectedIntensity = useMemo(() => detectIntensityFromScan(scan), [scan]);

  const [areaValue, setAreaValue] = useState<number>(matchingPlot?.areaValue ?? 1.25);
  const [unit, setUnit] = useState<AreaUnit>(matchingPlot?.unit ?? defaultUnit);
  const [intensity, setIntensity] = useState<DeficiencyIntensity>(detectedIntensity);

  const areaHa = useMemo(() => areaInHa(areaValue, unit), [areaValue, unit]);

  const rawLower = activeClass.rawClass.toLowerCase();
  const isHealthy = activeClass.isHealthy;
  const isFungalDisease = rawLower.includes('mildew');

  const needsN =
    rawLower.includes('nitrogen') ||
    rawLower === 'n' ||
    rawLower === 'n_k' ||
    rawLower.includes('more-deficiencies');
  const needsK =
    rawLower.includes('potas') ||
    rawLower === 'k' ||
    rawLower === 'n_k' ||
    rawLower.includes('more-deficiencies');
  const needsP = rawLower.includes('phosphor') || rawLower === 'p' || rawLower.includes('more-deficiencies');
  const needsMg = rawLower.includes('magnesium') || rawLower.includes('mg');

  const autoRecommendation = useMemo(
    () =>
      recommendProductsForContext({
        crop: scan.crop,
        rawClass: activeClass.rawClass,
        areaHa,
        intensity,
        products,
      }),
    [scan.crop, activeClass.rawClass, areaHa, intensity, products],
  );

  const [manualSelection, setManualSelection] = useState<boolean>(false);
  const [includeN, setIncludeN] = useState<boolean>(!isHealthy && !isFungalDisease && (needsN || (!needsK && !needsP && !needsMg)));
  const [includeK, setIncludeK] = useState<boolean>(!isHealthy && !isFungalDisease && needsK);
  const [includeP, setIncludeP] = useState<boolean>(!isHealthy && !isFungalDisease && autoRecommendation.includeP);
  const [includeMg, setIncludeMg] = useState<boolean>(!isHealthy && !isFungalDisease && needsMg);
  const [showMaintenancePlan, setShowMaintenancePlan] = useState<boolean>(false);

  const [selectedNId, setSelectedNId] = useState<string>(autoRecommendation.nId);
  const [selectedKId, setSelectedKId] = useState<string>(autoRecommendation.kId);
  const [selectedPId, setSelectedPId] = useState<string>(autoRecommendation.pId);
  const [selectedMgId, setSelectedMgId] = useState<string>(autoRecommendation.mgId);

  // Manual quantity (kg) & unit price overrides per nutrient role
  const [manualKgByRole, setManualKgByRole] = useState<Partial<Record<RoleKey, number>>>({});
  const [manualPriceByProduct, setManualPriceByProduct] = useState<Record<string, number>>({});

  // Reset scan defaults when scan or active ranked class changes
  useEffect(() => {
    setIntensity(detectedIntensity);
    setManualSelection(false);
    setManualKgByRole({});
    if (isHealthy || isFungalDisease) {
      setIncludeN(false);
      setIncludeK(false);
      setIncludeP(false);
      setIncludeMg(false);
      setShowMaintenancePlan(false);
    } else {
      setIncludeN(needsN || (!needsK && !needsP && !needsMg));
      setIncludeK(needsK);
      setIncludeMg(needsMg);
    }
  }, [scan.scanId, activeClass.rawClass, detectedIntensity, isHealthy, isFungalDisease, needsN, needsK, needsMg]);

  // Auto-select best fertilizer products & starter P whenever intensity or land area changes (unless overridden)
  useEffect(() => {
    if (manualSelection) return;
    setSelectedNId(autoRecommendation.nId);
    setSelectedKId(autoRecommendation.kId);
    setSelectedPId(autoRecommendation.pId);
    setSelectedMgId(autoRecommendation.mgId);
    if (!isHealthy && !isFungalDisease) {
      setIncludeP(autoRecommendation.includeP);
    }
  }, [autoRecommendation, manualSelection, isHealthy, isFungalDisease]);

  const applyAutoPick = () => {
    setManualSelection(false);
    setManualKgByRole({});
    setSelectedNId(autoRecommendation.nId);
    setSelectedKId(autoRecommendation.kId);
    setSelectedPId(autoRecommendation.pId);
    setSelectedMgId(autoRecommendation.mgId);
    setIncludeP(autoRecommendation.includeP);
    toast.success('Auto-selected best options for your plot & intensity');
  };

  const selectedN: FertilizerProduct | null = includeN
    ? nOptions.find((p) => p.id === selectedNId) || nOptions[0] || null
    : null;
  const selectedK: FertilizerProduct | null = includeK
    ? kOptions.find((p) => p.id === selectedKId) || kOptions[0] || null
    : null;
  const selectedP: FertilizerProduct | null = includeP
    ? pOptions.find((p) => p.id === selectedPId) || pOptions[0] || null
    : null;
  const selectedMg: FertilizerProduct | null = includeMg
    ? mgOptions.find((p) => p.id === selectedMgId) || mgOptions[0] || null
    : null;

  const basePlan = useMemo(
    () =>
      computeSelectedFertilizerPlan({
        crop: scan.crop,
        rawClass: activeClass.rawClass,
        areaValue,
        unit,
        intensity,
        selectedN,
        selectedP,
        selectedK,
        selectedMg,
      }),
    [scan.crop, activeClass.rawClass, areaValue, unit, intensity, selectedN, selectedP, selectedK, selectedMg],
  );

  // Merge manual kg & price adjustments cleanly on top of auto-calculated plan lines
  const effectiveLines = useMemo(
    () =>
      basePlan.lines.map((line) => {
        const hasManualKg = manualKgByRole[line.roleKey] !== undefined;
        const effectiveKg = Math.max(0, hasManualKg ? manualKgByRole[line.roleKey]! : line.requiredKg);
        const pack = line.product.packSizeKg || 50;
        const bagsNeeded = effectiveKg > 0 ? Math.ceil(effectiveKg / pack) : 0;
        const unitPrice = manualPriceByProduct[line.product.id] ?? line.product.pricePerBagInr;
        const totalCostInr = bagsNeeded * unitPrice;
        return {
          ...line,
          autoKg: line.requiredKg,
          requiredKg: effectiveKg,
          bagsNeeded,
          unitPrice,
          totalCostInr,
          basalKg: (effectiveKg * basePlan.schedule.basalPct) / 100,
          topDressKg: (effectiveKg * basePlan.schedule.topDressPct) / 100,
          isAdjusted: hasManualKg,
          orderUrl: getFertilizerOrderUrl(line.product, bagsNeeded),
        };
      }),
    [basePlan, manualKgByRole, manualPriceByProduct],
  );

  const traceMicro = useMemo(() => getTraceMicronutrientOption(activeClass.rawClass), [activeClass.rawClass]);
  const [manualTraceKg, setManualTraceKg] = useState<number | null>(null);
  const autoTraceKg = traceMicro ? traceMicro.dosePerHaKg * basePlan.areaHa * INTENSITY_META[intensity].mult : 0;
  const traceKg = manualTraceKg !== null ? Math.max(0, manualTraceKg) : autoTraceKg;
  const traceBags = traceMicro && traceKg > 0 ? Math.ceil(traceKg / traceMicro.packKg) : 0;
  const traceCost = traceMicro ? traceBags * traceMicro.approxPriceInr : 0;

  const grandTotalCost = effectiveLines.reduce((s, l) => s + l.totalCostInr, 0) + traceCost;
  const grandTotalBags = effectiveLines.reduce((s, l) => s + l.bagsNeeded, 0) + traceBags;
  const grandTotalKg = effectiveLines.reduce((s, l) => s + l.requiredKg, 0) + traceKg;

  const onPlanChangeRef = useRef(onPlanChange);
  onPlanChangeRef.current = onPlanChange;

  useEffect(() => {
    onPlanChangeRef.current?.({
      areaValue,
      unit,
      areaHa: basePlan.areaHa,
      intensity,
      detectedIntensity,
      schedule: basePlan.schedule,
      activeDose: basePlan.activeDose,
      dapNitrogenCreditKg: basePlan.dapNitrogenCreditKg,
      lines: effectiveLines.map((l) => ({
        roleKey: l.roleKey,
        roleLabel: l.roleLabel,
        product: l.product,
        requiredKg: l.requiredKg,
        bagsNeeded: l.bagsNeeded,
        unitPrice: l.unitPrice,
        totalCostInr: l.totalCostInr,
        basalKg: l.basalKg,
        topDressKg: l.topDressKg,
        isAdjusted: l.isAdjusted,
        orderUrl: l.orderUrl,
      })),
      traceMicro: traceMicro
        ? {
            name: traceMicro.name,
            method: traceMicro.method,
            kg: traceKg,
            packs: traceBags,
            packKg: traceMicro.packKg,
            costInr: traceCost,
            orderUrl: getFertilizerOrderUrl(
              { name: traceMicro.name, grade: '', packSizeKg: traceMicro.packKg, retailerUrl: '' },
              traceBags,
            ),
          }
        : null,
      grandTotalBags,
      grandTotalKg,
      grandTotalCost,
      isHealthy,
      isFungalDisease,
      showMaintenancePlan,
      autoReason: autoRecommendation.reason,
    });
  }, [
    areaValue,
    unit,
    basePlan,
    intensity,
    detectedIntensity,
    effectiveLines,
    traceMicro,
    traceKg,
    traceBags,
    traceCost,
    grandTotalBags,
    grandTotalKg,
    grandTotalCost,
    isHealthy,
    isFungalDisease,
    showMaintenancePlan,
    autoRecommendation.reason,
  ]);

  const handleCopyOrder = () => {
    const lines = [
      `Fertileaf AI Fertilizer Order — ${scan.cropDisplay} (${activeClass.label})`,
      `Land: ${areaValue} ${unit} (${basePlan.areaHa.toFixed(2)} ha) · Intensity: ${INTENSITY_META[intensity].label}`,
      ...effectiveLines.map(
        (l) =>
          `- ${l.product.name} (${l.product.grade}): ${l.requiredKg.toFixed(1)} kg -> ${l.bagsNeeded} × ${l.product.packSizeKg}kg bags = ₹${l.totalCostInr.toLocaleString('en-IN')}`,
      ),
      ...(traceMicro && traceBags > 0
        ? [`- ${traceMicro.name}: ${traceKg.toFixed(1)} kg -> ${traceBags} × ${traceMicro.packKg}kg = ₹${traceCost.toLocaleString('en-IN')}`]
        : []),
      `Total Estimated Cost: ₹${grandTotalCost.toLocaleString('en-IN')}`,
    ];
    void navigator.clipboard.writeText(lines.join('\n'));
    toast.success('Fertilizer order summary copied');
  };

  const getRecommendedId = (roleKey: RoleKey) => {
    if (roleKey === 'n') return autoRecommendation.nId;
    if (roleKey === 'k') return autoRecommendation.kId;
    if (roleKey === 'p') return autoRecommendation.pId;
    return autoRecommendation.mgId;
  };

  const renderSlotCard = (
    title: string,
    requiredFlag: boolean,
    enabled: boolean,
    onToggle: () => void,
    options: FertilizerProduct[],
    selectedId: string,
    onSelectId: (id: string) => void,
    roleKey: RoleKey,
  ) => {
    if (options.length === 0) return null;
    const activeLine = effectiveLines.find((l) => l.roleKey === roleKey);
    const autoId = getRecommendedId(roleKey);
    const colGridClass = options.length <= 2 ? 'grid-cols-2' : 'grid-cols-3';

    return (
      <motion.div
        animate={
          reduce
            ? undefined
            : {
                opacity: enabled ? 1 : 0.48,
                scale: enabled ? 1 : 0.995,
              }
        }
        transition={{ duration: dur.quick, ease: ease.out }}
        className={`rounded-card border p-5 transition-colors space-y-4 ${
          enabled
            ? 'border-leaf-200 bg-paper shadow-[0_10px_28px_-18px_rgba(27,122,76,0.3)]'
            : 'border-line bg-mist/50 grayscale-[35%]'
        }`}
      >
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <span className="font-display text-lg font-medium text-ink">{title}</span>
            {requiredFlag && (
              <span className="inline-flex items-center gap-1 rounded-chip border border-leaf-200 bg-leaf-50 px-2.5 py-0.5 text-[11px] font-semibold text-leaf-700">
                <Sparkles className="h-3 w-3" />
                AI Suggested need
              </span>
            )}
          </div>
          <label className="inline-flex items-center gap-2 rounded-chip border border-line bg-mist px-3 py-1 text-xs font-medium text-ink cursor-pointer hover:border-leaf-500">
            <input
              type="checkbox"
              checked={enabled}
              onChange={onToggle}
              className="h-3.5 w-3.5 accent-leaf-600 cursor-pointer"
            />
            {enabled ? 'Included' : 'Include'}
          </label>
        </div>

        {enabled && (
          <>
            <div className={`grid ${colGridClass} gap-3`}>
              {options.map((opt) => {
                const picked = opt.id === (activeLine?.product.id || selectedId);
                const isAutoMatch = opt.id === autoId;
                const priceVal = manualPriceByProduct[opt.id] ?? opt.pricePerBagInr;

                return (
                  <motion.button
                    key={opt.id}
                    type="button"
                    animate={
                      reduce
                        ? undefined
                        : {
                            opacity: picked ? 1 : 0.56,
                            scale: picked ? 1 : 0.985,
                          }
                    }
                    whileHover={reduce ? undefined : { opacity: 1, scale: 1 }}
                    transition={{ duration: dur.quick, ease: ease.out }}
                    onClick={() => {
                      setManualSelection(true);
                      onSelectId(opt.id);
                      setManualKgByRole((prev) => {
                        const next = { ...prev };
                        delete next[roleKey];
                        return next;
                      });
                    }}
                    className={`relative rounded-card border p-3.5 text-left transition-colors flex flex-col justify-between gap-2.5 ${
                      picked
                        ? 'border-leaf-600 bg-gradient-to-br from-leaf-50 via-paper to-leaf-200/25 ring-2 ring-leaf-600/20 shadow-[0_12px_24px_-14px_rgba(27,122,76,0.5)]'
                        : 'border-line bg-mist/40 hover:border-leaf-400 hover:bg-paper'
                    }`}
                  >
                    <div className="space-y-1">
                      <div className="flex items-start justify-between gap-2">
                        <span className={`text-xs font-semibold leading-snug ${picked ? 'text-leaf-900' : 'text-ink'}`}>
                          {opt.name}
                        </span>
                        {picked && (
                          <motion.span
                            initial={reduce ? false : { scale: 0.6 }}
                            animate={{ scale: 1 }}
                            className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-leaf-600 text-white shadow-sm"
                          >
                            <Check className="h-3 w-3" />
                          </motion.span>
                        )}
                      </div>
                      <div className="flex items-center justify-between text-[11px] text-muted">
                        <span>{opt.grade}</span>
                        <span className="capitalize">{opt.type}</span>
                      </div>
                    </div>

                    <div className="flex items-center justify-between gap-2 border-t border-line/70 pt-2">
                      <span className={`text-xs font-bold tabular-nums ${picked ? 'text-leaf-700' : 'text-ink/80'}`}>
                        ₹{priceVal.toLocaleString('en-IN')} / {opt.packSizeKg}kg
                      </span>
                      {isAutoMatch && (
                        <span
                          className={`inline-flex items-center gap-1 rounded-chip px-2 py-0.5 text-[10px] font-semibold ${
                            picked
                              ? 'bg-leaf-600 text-white'
                              : 'bg-leaf-600/10 text-leaf-700 border border-leaf-200'
                          }`}
                        >
                          <Sparkles className="h-2.5 w-2.5" />
                          AI Suggested
                        </span>
                      )}
                    </div>
                  </motion.button>
                );
              })}
            </div>

            {activeLine && (
              <div className="rounded-card border border-leaf-200 bg-gradient-to-r from-leaf-50/80 via-mist to-leaf-50/50 p-4 flex flex-wrap items-center justify-between gap-4">
                {/* Manual Quantity & Price Adjusters */}
                <div className="flex flex-wrap items-center gap-5">
                  <div className="space-y-1">
                    <div className="flex items-center gap-1.5 text-[11px] text-muted">
                      <span>Quantity (kg)</span>
                      {activeLine.isAdjusted && (
                        <button
                          type="button"
                          onClick={() =>
                            setManualKgByRole((prev) => {
                              const next = { ...prev };
                              delete next[roleKey];
                              return next;
                            })
                          }
                          className="inline-flex items-center gap-0.5 text-[10px] font-semibold text-leaf-700 hover:underline"
                          title={`Reset to auto (${activeLine.autoKg.toFixed(1)} kg)`}
                        >
                          <RotateCcw className="h-2.5 w-2.5" />
                          Reset
                        </button>
                      )}
                    </div>
                    <div className="inline-flex items-center rounded-control border border-line bg-paper overflow-hidden">
                      <button
                        type="button"
                        onClick={() =>
                          setManualKgByRole((prev) => ({
                            ...prev,
                            [roleKey]: Math.max(0, Number((activeLine.requiredKg - 5).toFixed(1))),
                          }))
                        }
                        className="px-2 py-1.5 text-muted hover:bg-mist hover:text-ink"
                        aria-label="Decrease kg by 5"
                      >
                        <Minus className="h-3.5 w-3.5" />
                      </button>
                      <input
                        type="number"
                        min={0}
                        step={0.5}
                        value={Number(activeLine.requiredKg.toFixed(1))}
                        onChange={(e) =>
                          setManualKgByRole((prev) => ({
                            ...prev,
                            [roleKey]: Math.max(0, Number(e.target.value)),
                          }))
                        }
                        className="w-16 border-x border-line bg-paper py-1 text-center text-sm font-bold text-ink tabular-nums focus:outline-none"
                      />
                      <button
                        type="button"
                        onClick={() =>
                          setManualKgByRole((prev) => ({
                            ...prev,
                            [roleKey]: Number((activeLine.requiredKg + 5).toFixed(1)),
                          }))
                        }
                        className="px-2 py-1.5 text-muted hover:bg-mist hover:text-ink"
                        aria-label="Increase kg by 5"
                      >
                        <Plus className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>

                  {/* Bags Stepper */}
                  <div className="space-y-1">
                    <div className="text-[11px] text-muted">Bags ({activeLine.product.packSizeKg}kg)</div>
                    <div className="inline-flex items-center rounded-control border border-line bg-paper overflow-hidden">
                      <button
                        type="button"
                        onClick={() => {
                          const nextBags = Math.max(0, activeLine.bagsNeeded - 1);
                          setManualKgByRole((prev) => ({
                            ...prev,
                            [roleKey]: nextBags * (activeLine.product.packSizeKg || 50),
                          }));
                        }}
                        className="px-2 py-1.5 text-muted hover:bg-mist hover:text-ink"
                        aria-label="Remove 1 bag"
                      >
                        <Minus className="h-3.5 w-3.5" />
                      </button>
                      <span className="px-3 py-1 text-sm font-bold text-ink tabular-nums">
                        {activeLine.bagsNeeded} bag{activeLine.bagsNeeded === 1 ? '' : 's'}
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          const nextBags = activeLine.bagsNeeded + 1;
                          setManualKgByRole((prev) => ({
                            ...prev,
                            [roleKey]: nextBags * (activeLine.product.packSizeKg || 50),
                          }));
                        }}
                        className="px-2 py-1.5 text-muted hover:bg-mist hover:text-ink"
                        aria-label="Add 1 bag"
                      >
                        <Plus className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>

                  {/* Adjustable Bag Price */}
                  <div className="space-y-1">
                    <div className="text-[11px] text-muted">Price / bag (₹)</div>
                    <input
                      type="number"
                      min={0}
                      step={10}
                      value={activeLine.unitPrice}
                      onChange={(e) =>
                        setManualPriceByProduct((prev) => ({
                          ...prev,
                          [activeLine.product.id]: Math.max(0, Number(e.target.value)),
                        }))
                      }
                      className="w-20 rounded-control border border-line bg-paper px-2.5 py-1.5 text-sm font-semibold text-ink tabular-nums"
                    />
                  </div>

                  {/* Split & Line Total */}
                  <div className="space-y-0.5">
                    <div className="text-[11px] text-muted">
                      Split: {activeLine.basalKg.toFixed(0)}kg basal · {activeLine.topDressKg.toFixed(0)}kg top
                    </div>
                    <div className="font-display text-xl font-semibold text-leaf-700 tabular-nums">
                      ₹{activeLine.totalCostInr.toLocaleString('en-IN')}
                    </div>
                  </div>
                </div>

                {/* Direct Quantity-Matched Store Link */}
                <a
                  href={activeLine.orderUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-2 rounded-control bg-gradient-to-r from-leaf-600 to-leaf-700 px-4 py-2.5 text-xs font-semibold text-white shadow-[0_8px_18px_-10px_rgba(27,122,76,0.65)] hover:from-leaf-700 hover:to-leaf-900 transition-all shrink-0"
                >
                  <span>
                    {activeLine.bagsNeeded > 0
                      ? `Order ${activeLine.bagsNeeded} × ${activeLine.product.packSizeKg}kg`
                      : 'View store'}
                  </span>
                  <ExternalLink className="h-3.5 w-3.5" />
                </a>
              </div>
            )}
          </>
        )}
      </motion.div>
    );
  };

  return (
    <motion.section
      initial={reduce ? false : { opacity: 0, y: 14 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: dur.base, ease: ease.out }}
      className="rounded-panel border border-leaf-200 bg-paper p-6 space-y-6 shadow-[0_18px_44px_-28px_rgba(27,122,76,0.35)]"
    >
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-line pb-4">
        <div className="space-y-1">
          <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-leaf-700">
            <ShoppingBag className="h-4 w-4" />
            Land & Fertilizer Quantity Planner
          </div>
          <h2 className="font-display text-2xl text-ink">
            Smart fertilizer selection, quantity & order links
          </h2>
        </div>

        <div className="flex items-center gap-2.5">
          <span
            className={`inline-flex items-center gap-1.5 rounded-chip border px-3 py-1 text-xs font-semibold ${INTENSITY_META[detectedIntensity].badgeClass}`}
          >
            <Sparkles className="h-3.5 w-3.5" />
            AI Suggested: {INTENSITY_META[detectedIntensity].label} ({scan.gradcamFocus.coverage_pct.toFixed(1)}% leaf focus)
          </span>
          {manualSelection && (
            <button
              type="button"
              onClick={applyAutoPick}
              className="inline-flex items-center gap-1.5 rounded-chip border border-leaf-600 bg-leaf-50 px-3 py-1 text-xs font-semibold text-leaf-700 hover:bg-leaf-600 hover:text-white transition-colors"
            >
              <Wand2 className="h-3 w-3" />
              Restore AI picks
            </button>
          )}
        </div>
      </div>

      {/* Healthy or Fungal special notice */}
      {(isHealthy || isFungalDisease) && !showMaintenancePlan && (
        <div className="rounded-card border border-leaf-200 bg-leaf-50 p-5 flex flex-wrap items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="font-semibold text-sm text-leaf-900 flex items-center gap-2">
              <Leaf className="h-4 w-4 text-leaf-600" />
              {isHealthy
                ? 'Leaf looks healthy — no emergency deficiency correction needed'
                : 'Powdery Mildew is a fungal condition — apply sulfur or bicarbonate spray'}
            </div>
            <p className="text-xs text-leaf-700">
              {isHealthy
                ? 'Maintain regular irrigation and balanced feeding, or open a maintenance schedule for your plot.'
                : 'Avoid heavy nitrogen top-dressing during active fungal spread; improve canopy airflow.'}
            </p>
          </div>
          <button
            type="button"
            onClick={() => {
              setShowMaintenancePlan(true);
              setIncludeN(true);
              setIncludeK(true);
              setIncludeP(true);
            }}
            className="rounded-control border border-leaf-600 bg-paper px-4 py-2 text-xs font-semibold text-leaf-700 hover:bg-leaf-50"
          >
            Plan maintenance dose anyway
          </button>
        </div>
      )}

      {((!isHealthy && !isFungalDisease) || showMaintenancePlan) && (
        <>
          {/* Step 1 & 2: Attractive Elevated Input Panel */}
          <div className="grid grid-cols-12 gap-5 rounded-card border border-leaf-200 bg-gradient-to-br from-leaf-50/75 via-paper to-mist p-5">
            {/* Land Area Card */}
            <div className="col-span-6 rounded-card border border-line bg-paper p-4 space-y-3 shadow-[0_4px_14px_-10px_rgba(16,40,28,0.12)]">
              <div className="flex items-center justify-between">
                <label className="text-xs font-semibold text-ink">1. Your land area</label>
                <span className="rounded-chip border border-leaf-200 bg-leaf-50 px-2.5 py-0.5 text-xs font-bold text-leaf-700 tabular-nums">
                  {basePlan.areaHa.toFixed(2)} ha
                </span>
              </div>

              <div className="flex items-center gap-2.5">
                <div className="inline-flex items-center rounded-control border border-line bg-mist/40 overflow-hidden">
                  <button
                    type="button"
                    onClick={() => setAreaValue((v) => Math.max(0.1, Number((v - 0.25).toFixed(2))))}
                    className="px-2.5 py-2 text-muted hover:bg-leaf-50 hover:text-leaf-700 transition-colors"
                    aria-label="Decrease land area"
                  >
                    <Minus className="h-3.5 w-3.5" />
                  </button>
                  <input
                    type="number"
                    min={0.05}
                    step={0.1}
                    value={areaValue}
                    onChange={(e) => setAreaValue(Math.max(0.01, Number(e.target.value)))}
                    className="w-20 border-x border-line bg-paper py-2 text-center text-sm font-bold text-ink tabular-nums focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => setAreaValue((v) => Number((v + 0.25).toFixed(2)))}
                    className="px-2.5 py-2 text-muted hover:bg-leaf-50 hover:text-leaf-700 transition-colors"
                    aria-label="Increase land area"
                  >
                    <Plus className="h-3.5 w-3.5" />
                  </button>
                </div>

                <select
                  value={unit}
                  onChange={(e) => setUnit(e.target.value as AreaUnit)}
                  className="flex-1 rounded-control border border-line bg-paper px-3 py-2 text-sm font-medium text-ink focus:border-leaf-600 focus:outline-none"
                >
                  {Object.entries(UNIT_LABELS).map(([k, lbl]) => (
                    <option key={k} value={k}>
                      {lbl}
                    </option>
                  ))}
                </select>
              </div>

              {savedPlots.length > 0 && (
                <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
                  <span className="text-[11px] text-muted flex items-center gap-1 mr-0.5">
                    <MapPin className="h-3 w-3 text-leaf-600" /> Saved:
                  </span>
                  {savedPlots.map((pl) => {
                    const isPicked = pl.areaValue === areaValue && pl.unit === unit;
                    return (
                      <motion.button
                        key={pl.id}
                        type="button"
                        animate={reduce ? undefined : { opacity: isPicked ? 1 : 0.62, scale: isPicked ? 1 : 0.97 }}
                        whileHover={reduce ? undefined : { opacity: 1, scale: 1 }}
                        transition={{ duration: dur.quick }}
                        onClick={() => {
                          setAreaValue(pl.areaValue);
                          setUnit(pl.unit);
                        }}
                        className={`rounded-chip border px-2.5 py-0.5 text-[11px] font-medium transition-colors ${
                          isPicked
                            ? 'border-leaf-600 bg-leaf-600 text-white shadow-[0_6px_14px_-6px_rgba(27,122,76,0.55)]'
                            : 'border-line bg-mist text-ink hover:border-leaf-500'
                        }`}
                      >
                        {pl.name} ({pl.areaValue} {pl.unit})
                      </motion.button>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Deficiency Intensity Card */}
            <div className="col-span-6 rounded-card border border-line bg-paper p-4 space-y-3 shadow-[0_4px_14px_-10px_rgba(16,40,28,0.12)] flex flex-col justify-between">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold text-ink flex items-center gap-1.5">
                  <Flame className="h-3.5 w-3.5 text-leaf-600" />
                  2. Deficiency intensity
                </span>
                <span className="text-[11px] text-muted">{INTENSITY_META[intensity].hint}</span>
              </div>

              <div className="grid grid-cols-3 gap-2 rounded-control border border-line bg-mist/60 p-1">
                {(['mild', 'moderate', 'severe'] as const).map((lvl) => {
                  const active = intensity === lvl;
                  const isAiSuggested = lvl === detectedIntensity;
                  return (
                    <motion.button
                      key={lvl}
                      type="button"
                      animate={reduce ? undefined : { opacity: active ? 1 : 0.58 }}
                      whileHover={reduce ? undefined : { opacity: 1 }}
                      transition={{ duration: dur.quick }}
                      onClick={() => {
                        setIntensity(lvl);
                        setManualKgByRole({});
                      }}
                      className={`relative rounded-control py-2.5 px-2 text-xs font-semibold transition-colors flex items-center justify-center gap-1.5 ${
                        active ? 'text-white' : 'text-muted hover:text-ink'
                      }`}
                    >
                      {active && (
                        <motion.span
                          layoutId="planner-intensity-pill"
                          transition={{ duration: reduce ? 0 : dur.quick, ease: ease.out }}
                          className="absolute inset-0 rounded-control bg-gradient-to-r from-leaf-600 to-leaf-700 shadow-[0_6px_16px_-6px_rgba(27,122,76,0.65)]"
                        />
                      )}
                      <span
                        className={`relative z-10 h-2 w-2 rounded-full ${
                          active ? 'bg-white' : INTENSITY_META[lvl].dotClass
                        }`}
                      />
                      <span className="relative z-10">{INTENSITY_META[lvl].label}</span>
                      {isAiSuggested && (
                        <span
                          className={`relative z-10 rounded-chip px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wide ${
                            active
                              ? 'bg-white/20 text-white'
                              : 'bg-leaf-600/10 text-leaf-700'
                          }`}
                        >
                          AI
                        </span>
                      )}
                    </motion.button>
                  );
                })}
              </div>

              <div className="text-[11px] text-leaf-700 font-medium flex items-center gap-1.5">
                <Sparkles className="h-3 w-3 shrink-0" />
                <span>AI Suggested · {autoRecommendation.reason}</span>
              </div>
            </div>
          </div>

          {/* Step 3: Auto-Picked + Adjustable Fertilizer Cards */}
          <div className="space-y-3.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-semibold text-muted flex items-center gap-1.5">
                <Sparkles className="h-3.5 w-3.5 text-leaf-600" />
                3. Select fertilizer, adjust quantity or price, and order directly
              </span>
              {basePlan.dapNitrogenCreditKg > 0 && (
                <span className="rounded-chip border border-leaf-200 bg-leaf-50 px-2.5 py-0.5 text-[11px] font-semibold text-leaf-700">
                  −{basePlan.dapNitrogenCreditKg.toFixed(1)} kg Nitrogen credit applied from DAP
                </span>
              )}
            </div>

            {renderSlotCard(
              'Nitrogen Fertilizer',
              needsN,
              includeN,
              () => setIncludeN((v) => !v),
              nOptions,
              selectedNId,
              setSelectedNId,
              'n',
            )}

            {renderSlotCard(
              'Potassium Fertilizer',
              needsK,
              includeK,
              () => setIncludeK((v) => !v),
              kOptions,
              selectedKId,
              setSelectedKId,
              'k',
            )}

            {renderSlotCard(
              'Magnesium Supplement',
              needsMg,
              includeMg,
              () => setIncludeMg((v) => !v),
              mgOptions,
              selectedMgId,
              setSelectedMgId,
              'mg',
            )}

            {renderSlotCard(
              'Phosphorus / Starter (DAP Credit)',
              needsP,
              includeP,
              () => setIncludeP((v) => !v),
              pOptions,
              selectedPId,
              setSelectedPId,
              'p',
            )}

            {/* Micronutrient Specialist Option (when crop predicts B/Ca/Fe/Zn/Mn) */}
            {traceMicro && (
              <div className="rounded-card border border-leaf-200 bg-leaf-50/60 p-4 flex flex-wrap items-center justify-between gap-4">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-semibold text-sm text-ink">{traceMicro.name}</span>
                    <span className="rounded-chip border border-leaf-200 bg-paper px-2 py-0.5 text-[11px] font-semibold text-leaf-700">
                      Targeted micronutrient
                    </span>
                  </div>
                  <div className="text-xs text-muted mt-0.5">{traceMicro.method}</div>
                </div>
                <div className="flex flex-wrap items-center gap-4 text-xs">
                  <div className="inline-flex items-center rounded-control border border-line bg-paper overflow-hidden">
                    <button
                      type="button"
                      onClick={() => setManualTraceKg(Math.max(0, Number((traceKg - 1).toFixed(1))))}
                      className="px-2 py-1 text-muted hover:bg-mist"
                    >
                      <Minus className="h-3 w-3" />
                    </button>
                    <input
                      type="number"
                      min={0}
                      step={0.5}
                      value={Number(traceKg.toFixed(1))}
                      onChange={(e) => setManualTraceKg(Math.max(0, Number(e.target.value)))}
                      className="w-14 border-x border-line py-1 text-center font-bold text-ink tabular-nums"
                    />
                    <button
                      type="button"
                      onClick={() => setManualTraceKg(Number((traceKg + 1).toFixed(1)))}
                      className="px-2 py-1 text-muted hover:bg-mist"
                    >
                      <Plus className="h-3 w-3" />
                    </button>
                  </div>
                  <span className="font-semibold text-ink tabular-nums">
                    {traceBags} × {traceMicro.packKg}kg
                  </span>
                  <span className="font-display text-lg font-semibold text-leaf-700 tabular-nums">
                    ₹{traceCost.toLocaleString('en-IN')}
                  </span>
                  <a
                    href={getFertilizerOrderUrl(
                      { name: traceMicro.name, grade: '', packSizeKg: traceMicro.packKg, retailerUrl: '' },
                      traceBags,
                    )}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 rounded-control bg-leaf-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-leaf-700"
                  >
                    Order {traceBags} pack{traceBags === 1 ? '' : 's'}
                    <ExternalLink className="h-3.5 w-3.5" />
                  </a>
                </div>
              </div>
            )}
          </div>

          {/* Premium Checkout Summary & Direct Links Panel */}
          <div className="rounded-card border border-leaf-500 bg-gradient-to-r from-leaf-700 to-leaf-600 p-5 text-white space-y-4 shadow-[0_18px_36px_-22px_rgba(21,97,60,0.65)]">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div className="flex flex-wrap items-center gap-6">
                <div className="flex items-center gap-2.5">
                  <span className="flex h-10 w-10 items-center justify-center rounded-control bg-white/15 border border-white/20">
                    <PackageCheck className="h-5 w-5" />
                  </span>
                  <div>
                    <div className="text-xs text-leaf-50/85">Selected farm order</div>
                    <div className="text-base font-semibold tabular-nums">
                      {grandTotalBags} bag{grandTotalBags === 1 ? '' : 's'} · {grandTotalKg.toFixed(1)} kg total
                    </div>
                  </div>
                </div>

                <div className="border-l border-white/20 pl-6">
                  <div className="text-xs text-leaf-50/85">Estimated total price</div>
                  <div className="font-display text-3xl font-semibold tabular-nums">
                    <AnimatedNumber value={grandTotalCost} decimals={0} prefix="₹" />
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-2.5">
                <button
                  type="button"
                  onClick={handleCopyOrder}
                  className="inline-flex items-center gap-1.5 rounded-control border border-white/30 bg-white/10 px-4 py-2 text-xs font-semibold text-white hover:bg-white/20 transition-colors"
                >
                  <Copy className="h-3.5 w-3.5" />
                  Copy order list
                </button>
                <button
                  type="button"
                  onClick={() =>
                    navigate(`/app/calculator?crop=${scan.crop}&condition=${encodeURIComponent(activeClass.rawClass)}`)
                  }
                  className="rounded-control bg-paper px-4 py-2 text-xs font-semibold text-leaf-700 hover:bg-leaf-50 transition-colors"
                >
                  Detailed calculator
                </button>
              </div>
            </div>

            {effectiveLines.length > 0 && (
              <div className="border-t border-white/20 pt-3 flex flex-wrap items-center gap-2.5">
                <span className="text-xs font-medium text-leaf-50/90 mr-1">Quick buy links:</span>
                {effectiveLines.map((l) => (
                  <a
                    key={l.product.id}
                    href={l.orderUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 rounded-chip border border-white/25 bg-white/15 px-3 py-1.5 text-xs font-semibold text-white hover:bg-white hover:text-leaf-700 transition-colors"
                  >
                    <span>
                      {l.product.name} ({l.bagsNeeded} bag{l.bagsNeeded === 1 ? '' : 's'})
                    </span>
                    <ExternalLink className="h-3 w-3" />
                  </a>
                ))}
              </div>
            )}
          </div>
        </>
      )}
    </motion.section>
  );
}
