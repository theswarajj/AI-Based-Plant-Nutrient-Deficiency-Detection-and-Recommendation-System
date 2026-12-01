import { useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { toast } from 'sonner';
import { motion } from 'motion/react';
import { ChevronDown, ChevronUp, Copy, ExternalLink, Printer, ShoppingBag } from 'lucide-react';
import { CROP_BY_KEY, CROP_LIST } from '@/config/crops';
import { UNIT_LABELS, type AreaUnit } from '@/config/units';
import {
  calculateDetailedPlan,
  getDoseScheduleForCondition,
  getFertilizerOrderUrl,
  scaleDoseByIntensity,
  type DeficiencyIntensity,
} from '@/features/calculator/plan';
import { useAppStore } from '@/store/useAppStore';
import { AnimatedNumber } from '@/features/components/AnimatedNumber';
import { PageReveal } from '@/features/components/MotionPrimitives';
import type { CropKey } from '@/types';

export function FertilizerCalculatorPage() {
  const [params] = useSearchParams();
  const defaultUnit = useAppStore((s) => s.defaultUnit);
  const products = useAppStore((s) => s.products);
  const currentUserId = useAppStore((s) => s.currentUserId);
  const impersonateUserId = useAppStore((s) => s.impersonateUserId);
  const users = useAppStore((s) => s.users);

  const activeUser = users.find((u) => u.id === (impersonateUserId || currentUserId));
  const initCrop = (params.get('crop') as CropKey) || 'tomato';
  const [crop, setCrop] = useState<CropKey>(CROP_BY_KEY[initCrop] ? initCrop : 'tomato');
  const cropCfg = CROP_BY_KEY[crop];

  const initCond = params.get('condition');
  const [condition, setCondition] = useState<string>(
    initCond && cropCfg.classes.some((c) => c.raw === initCond)
      ? initCond
      : cropCfg.classes.find((c) => !c.raw.toLowerCase().includes('healthy'))?.raw || cropCfg.classes[0].raw,
  );

  const [areaValue, setAreaValue] = useState<number>(1.25);
  const [unit, setUnit] = useState<AreaUnit>(defaultUnit);
  const [intensity, setIntensity] = useState<DeficiencyIntensity>('moderate');
  const [showFormula, setShowFormula] = useState(false);

  const published = useMemo(() => products.filter((p) => p.status === 'published'), [products]);
  const nOptions = useMemo(() => published.filter((p) => p.n > 0 && p.p2o5 < 20), [published]);
  const pOptions = useMemo(() => published.filter((p) => p.p2o5 >= 15), [published]);
  const kOptions = useMemo(() => published.filter((p) => p.k2o > 0), [published]);

  const [selectedNId, setSelectedNId] = useState<string>('urea');
  const [selectedPId, setSelectedPId] = useState<string>('dap');
  const [selectedKId, setSelectedKId] = useState<string>('mop');

  const schedule = useMemo(() => getDoseScheduleForCondition(crop, condition), [crop, condition]);
  const activeDose = useMemo(
    () => scaleDoseByIntensity(schedule, intensity, condition),
    [schedule, intensity, condition],
  );

  const ureaProd = nOptions.find((p) => p.id === selectedNId) || nOptions[0] || {
    id: 'urea',
    name: 'Neem-Coated Urea',
    n: 46,
    p2o5: 0,
    k2o: 0,
    packSizeKg: 45,
    pricePerBagInr: 266,
    grade: '46-0-0',
    retailerUrl: '',
  };
  const dapProd = pOptions.find((p) => p.id === selectedPId) || pOptions[0] || {
    id: 'dap',
    name: 'DAP',
    n: 18,
    p2o5: 46,
    k2o: 0,
    packSizeKg: 50,
    pricePerBagInr: 1350,
    grade: '18-46-0',
    retailerUrl: '',
  };
  const mopProd = kOptions.find((p) => p.id === selectedKId) || kOptions[0] || {
    id: 'mop',
    name: 'MOP',
    n: 0,
    p2o5: 0,
    k2o: 60,
    packSizeKg: 50,
    pricePerBagInr: 1650,
    grade: '0-0-60',
    retailerUrl: '',
  };

  const breakdown = useMemo(
    () =>
      calculateDetailedPlan(activeDose, areaValue, unit, {
        n: ureaProd,
        p: dapProd,
        k: mopProd,
      }),
    [activeDose, areaValue, unit, ureaProd, dapProd, mopProd],
  );

  const materials = [
    { prod: dapProd, kg: breakdown.quantitiesKg[dapProd.id] || 0, role: 'Phosphorus (+18% N credit)', accent: 'text-nutrient-p' },
    { prod: ureaProd, kg: breakdown.quantitiesKg[ureaProd.id] || 0, role: 'Remaining Nitrogen', accent: 'text-nutrient-n' },
    { prod: mopProd, kg: breakdown.quantitiesKg[mopProd.id] || 0, role: 'Potassium', accent: 'text-nutrient-k' },
  ];

  const totalCostInr = materials.reduce((sum, m) => {
    const pack = m.prod.packSizeKg || 50;
    const bags = m.kg > 0 ? Math.ceil(m.kg / pack) : 0;
    return sum + bags * (m.prod.pricePerBagInr || 0);
  }, 0);

  const copyShoppingList = () => {
    const lines = [
      `Fertileaf AI Fertilizer Plan — ${cropCfg.displayName} (${condition.replace(/_/g, ' ')})`,
      `Plot Area: ${areaValue} ${unit} (${breakdown.areaHa.toFixed(3)} ha) · Intensity: ${intensity}`,
      ...materials.map((m) => {
        const pack = m.prod.packSizeKg || 50;
        const bags = m.kg > 0 ? Math.ceil(m.kg / pack) : 0;
        return `- ${m.prod.name}: ${m.kg.toFixed(1)} kg (${bags} × ${pack}kg bags)`;
      }),
      `Estimated Bag Cost: ₹${totalCostInr.toLocaleString('en-IN')}`,
    ];
    void navigator.clipboard.writeText(lines.join('\n'));
    toast.success('Shopping list copied');
  };

  return (
    <PageReveal className="space-y-7">
      <div className="flex items-end justify-between border-b border-line pb-5">
        <div>
          <h1 className="font-display text-4xl text-ink">Fertilizer calculator</h1>
          <p className="text-sm text-muted mt-1">
            Calculate fertilizer quantities, bag prices, and direct order links from land area and deficiency intensity.
          </p>
        </div>

        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={copyShoppingList}
            className="inline-flex items-center gap-2 rounded-control border border-line bg-paper px-4 py-2.5 text-sm font-semibold text-ink hover:border-leaf-600 transition-colors"
          >
            <Copy className="h-4 w-4" />
            Copy list
          </button>
          <button
            type="button"
            onClick={() => window.print()}
            className="hover-sheen inline-flex items-center gap-2 rounded-control bg-gradient-to-r from-leaf-700 to-leaf-600 px-4 py-2.5 text-sm font-semibold text-white hover:shadow-md transition-all"
          >
            <Printer className="h-4 w-4" />
            Print
          </button>
        </div>
      </div>

      <div className="grid grid-cols-12 gap-7 items-start">
        {/* Left Inputs */}
        <div className="harita-surface col-span-5 rounded-card border border-line bg-paper p-6 space-y-5">
          <h2 className="font-display text-xl text-ink">Land & deficiency inputs</h2>

          {(activeUser?.plots || []).length > 0 && (
            <div className="space-y-1.5">
              <div className="text-xs font-semibold text-muted">Saved plots</div>
              <div className="flex flex-wrap gap-2">
                {activeUser!.plots.map((pl) => (
                  <button
                    key={pl.id}
                    type="button"
                    onClick={() => {
                      setCrop(pl.crop);
                      setAreaValue(pl.areaValue);
                      setUnit(pl.unit);
                    }}
                    className="rounded-chip border border-line bg-mist px-3 py-1 text-xs font-medium text-ink hover:border-leaf-600"
                  >
                    {pl.name} ({pl.areaValue} {pl.unit})
                  </button>
                ))}
              </div>
            </div>
          )}

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-muted mb-1.5">Crop</label>
              <select
                value={crop}
                onChange={(e) => {
                  const next = e.target.value as CropKey;
                  setCrop(next);
                  const nextCond =
                    CROP_BY_KEY[next].classes.find((c) => !c.raw.toLowerCase().includes('healthy'))?.raw ||
                    CROP_BY_KEY[next].classes[0].raw;
                  setCondition(nextCond);
                }}
                className="w-full rounded-control border border-line bg-paper px-3 py-2 text-sm"
              >
                {CROP_LIST.map((c) => (
                  <option key={c.key} value={c.key}>
                    {c.displayName}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-muted mb-1.5">Deficiency</label>
              <select
                value={condition}
                onChange={(e) => setCondition(e.target.value)}
                className="w-full rounded-control border border-line bg-paper px-3 py-2 text-sm"
              >
                {cropCfg.classes.map((cl) => (
                  <option key={cl.raw} value={cl.raw}>
                    {cl.label}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-muted mb-1.5">Land area</label>
              <input
                type="number"
                min={0.01}
                step={0.1}
                value={areaValue}
                onChange={(e) => setAreaValue(Math.max(0, Number(e.target.value)))}
                className="w-full rounded-control border border-line bg-paper px-3 py-2 text-sm tabular-nums"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-muted mb-1.5">Unit</label>
              <select
                value={unit}
                onChange={(e) => setUnit(e.target.value as AreaUnit)}
                className="w-full rounded-control border border-line bg-paper px-3 py-2 text-sm"
              >
                {Object.entries(UNIT_LABELS).map(([k, lbl]) => (
                  <option key={k} value={k}>
                    {lbl}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="rounded-control border border-leaf-200 bg-leaf-50 px-4 py-3 flex items-center justify-between text-xs">
            <span className="text-leaf-700 font-medium">Converted area</span>
            <span className="font-display text-lg font-semibold text-leaf-700 tabular-nums">
              {breakdown.areaHa.toFixed(3)} ha
            </span>
          </div>

          <div className="space-y-1.5">
            <div className="text-xs font-semibold text-muted">Deficiency intensity</div>
            <div className="grid grid-cols-3 gap-1.5 rounded-control border border-line bg-mist p-1">
              {(['mild', 'moderate', 'severe'] as const).map((lvl) => {
                const active = intensity === lvl;
                return (
                  <button
                    key={lvl}
                    type="button"
                    onClick={() => setIntensity(lvl)}
                    className={`relative rounded-control py-1.5 text-xs font-semibold capitalize transition-colors ${active ? 'text-white' : 'text-muted hover:text-ink'
                      }`}
                  >
                    {active && (
                      <motion.span
                        layoutId="calc-intensity-pill"
                        transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                        className="absolute inset-0 rounded-control bg-gradient-to-r from-leaf-700 to-leaf-600 shadow-sm"
                      />
                    )}
                    <span className="relative z-10">{lvl}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Selectable Fertilizer Options */}
          <div className="space-y-3 border-t border-line pt-4">
            <div className="text-xs font-semibold text-muted">Select fertilizer products & prices</div>
            <div className="space-y-2">
              <select
                value={selectedNId}
                onChange={(e) => setSelectedNId(e.target.value)}
                className="w-full rounded-control border border-line bg-paper px-3 py-2 text-xs font-medium"
              >
                {nOptions.map((p) => (
                  <option key={p.id} value={p.id}>
                    N: {p.name} ({p.grade}) — ₹{p.pricePerBagInr}/{p.packSizeKg}kg
                  </option>
                ))}
              </select>
              <select
                value={selectedKId}
                onChange={(e) => setSelectedKId(e.target.value)}
                className="w-full rounded-control border border-line bg-paper px-3 py-2 text-xs font-medium"
              >
                {kOptions.map((p) => (
                  <option key={p.id} value={p.id}>
                    K: {p.name} ({p.grade}) — ₹{p.pricePerBagInr}/{p.packSizeKg}kg
                  </option>
                ))}
              </select>
              <select
                value={selectedPId}
                onChange={(e) => setSelectedPId(e.target.value)}
                className="w-full rounded-control border border-line bg-paper px-3 py-2 text-xs font-medium"
              >
                {pOptions.map((p) => (
                  <option key={p.id} value={p.id}>
                    P: {p.name} ({p.grade}) — ₹{p.pricePerBagInr}/{p.packSizeKg}kg
                  </option>
                ))}
              </select>
            </div>
          </div>
        </div>

        {/* Right Material Output Table & Order Links */}
        <div className="col-span-7 space-y-5">
          <div className="harita-surface rounded-card border border-line bg-paper p-6 space-y-5">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <ShoppingBag className="h-5 w-5 text-leaf-600" />
                <h2 className="font-display text-xl text-ink">Required quantities & order links</h2>
              </div>
              <div className="text-right">
                <div className="text-xs text-muted">Estimated total</div>
                <div className="font-display text-2xl font-semibold text-leaf-700">
                  <AnimatedNumber value={totalCostInr} decimals={0} prefix="₹" />
                </div>
              </div>
            </div>

            <div className="overflow-hidden rounded-control border border-line">
              <table className="w-full text-sm">
                <thead className="bg-mist text-xs text-muted border-b border-line">
                  <tr>
                    <th className="px-4 py-3 text-left font-semibold">Fertilizer</th>
                    <th className="px-4 py-3 text-right font-semibold">Qty (kg)</th>
                    <th className="px-4 py-3 text-right font-semibold">Bags</th>
                    <th className="px-4 py-3 text-right font-semibold">Cost</th>
                    <th className="px-4 py-3 text-right font-semibold">Buy</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {materials.map((m) => {
                    const pack = m.prod.packSizeKg || 50;
                    const bags = m.kg > 0 ? Math.ceil(m.kg / pack) : 0;
                    const cost = bags * (m.prod.pricePerBagInr || 0);
                    const url = getFertilizerOrderUrl(
                      { name: m.prod.name, grade: m.prod.grade || '', packSizeKg: pack, retailerUrl: m.prod.retailerUrl || '' },
                      bags,
                    );
                    return (
                      <tr key={m.prod.id} className="hover:bg-mist/40">
                        <td className="px-4 py-3.5">
                          <div className="font-semibold text-ink">{m.prod.name}</div>
                          <div className={`text-xs ${m.accent}`}>{m.role}</div>
                        </td>
                        <td className="px-4 py-3.5 text-right font-semibold tabular-nums text-ink">
                          <AnimatedNumber value={m.kg} decimals={1} suffix=" kg" />
                        </td>
                        <td className="px-4 py-3.5 text-right tabular-nums text-ink">
                          {bags} × {pack}kg
                        </td>
                        <td className="px-4 py-3.5 text-right font-semibold tabular-nums text-ink">
                          ₹{cost.toLocaleString('en-IN')}
                        </td>
                        <td className="px-4 py-3.5 text-right">
                          <a
                            href={url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 rounded-control bg-leaf-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-leaf-700"
                          >
                            Order <ExternalLink className="h-3 w-3" />
                          </a>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {/* Split Application Timing Bar */}
            <div className="rounded-control border border-line bg-mist p-4 space-y-2">
              <div className="flex items-center justify-between text-xs font-semibold text-ink">
                <span>Split schedule</span>
                <span className="tabular-nums">
                  {schedule.basalPct}% Basal · {schedule.topDressPct}% Top-Dress
                </span>
              </div>
              <div className="flex h-2.5 w-full overflow-hidden rounded-full bg-paper border border-line">
                <div className="bg-leaf-600" style={{ width: `${schedule.basalPct}%` }} />
                <div className="bg-leaf-400" style={{ width: `${schedule.topDressPct}%` }} />
              </div>
            </div>

            {/* Collapsible Formula Trace */}
            <div className="rounded-control border border-line bg-paper">
              <button
                type="button"
                onClick={() => setShowFormula((s) => !s)}
                className="w-full flex items-center justify-between px-4 py-3 text-xs font-semibold text-ink hover:bg-mist/50"
              >
                <span>View calculation steps</span>
                {showFormula ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
              </button>
              {showFormula && (
                <div className="border-t border-line px-4 py-3 space-y-2 text-xs">
                  {breakdown.steps.map((st) => (
                    <div key={st.label} className="flex items-center justify-between gap-4">
                      <span className="font-medium text-ink">{st.label}</span>
                      <span className="text-muted font-mono">{st.formula}</span>
                      <span className="font-semibold text-leaf-700 tabular-nums">{st.result}</span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </PageReveal>
  );
}
