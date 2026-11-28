import { useState } from 'react';
import { motion } from 'motion/react';
import { ExternalLink, Filter, X } from 'lucide-react';
import { CROP_LIST } from '@/config/crops';
import { getFertilizerOrderUrl } from '@/features/calculator/plan';
import { PageReveal, SlideDrawer, StaggerItem } from '@/features/components/MotionPrimitives';
import { useAppStore } from '@/store/useAppStore';
import type { CropKey, FertilizerProduct } from '@/types';

export function FertilizersPage() {
  const products = useAppStore((s) => s.products);

  const [tab, setTab] = useState<'all' | 'chemical' | 'organic'>('all');
  const [cropFilter, setCropFilter] = useState<CropKey | 'all'>('all');
  const [nutrientFilter, setNutrientFilter] = useState<string>('all');
  const [hoveredProdId, setHoveredProdId] = useState<string | null>(null);
  const [drawerProduct, setDrawerProduct] = useState<FertilizerProduct | null>(null);

  const nutrients = ['Nitrogen', 'Phosphorus', 'Potassium', 'Magnesium', 'Sulphur', 'Organic Matter'];

  const filtered = products.filter((p) => {
    if (p.status !== 'published') return false;
    if (tab !== 'all' && p.type !== tab) return false;
    if (cropFilter !== 'all' && !p.crops.includes(cropFilter)) return false;
    if (
      nutrientFilter !== 'all' &&
      !p.targetNutrients.some((n) => n.toLowerCase().includes(nutrientFilter.toLowerCase()))
    ) {
      return false;
    }
    return true;
  });

  return (
    <PageReveal className="space-y-7">
      <div className="flex items-end justify-between border-b border-line pb-5">
        <div>
          <h1 className="font-display text-4xl text-ink">Fertilizer options</h1>
          <p className="text-sm text-muted mt-1">
            Verified NPK grades and organic products with bag prices and order links.
          </p>
        </div>

        <div className="flex items-center gap-1 rounded-control border border-line bg-mist p-1">
          {(['all', 'chemical', 'organic'] as const).map((t) => {
            const active = tab === t;
            return (
              <button
                key={t}
                type="button"
                onClick={() => setTab(t)}
                className={`relative rounded-control px-4 py-1.5 text-xs font-semibold capitalize transition-colors ${
                  active ? 'text-white' : 'text-muted hover:text-ink'
                }`}
              >
                {active && (
                  <motion.span
                    layoutId="fert-type-pill"
                    transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                    className="absolute inset-0 rounded-control bg-gradient-to-r from-leaf-700 to-leaf-600 shadow-sm"
                  />
                )}
                <span className="relative z-10">{t}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Filters Row */}
      <div className="harita-surface flex items-center gap-4 rounded-card border border-line bg-mist/70 p-4">
        <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-muted">
          <Filter className="h-3.5 w-3.5" /> Filter
        </span>

        <select
          value={cropFilter}
          onChange={(e) => setCropFilter(e.target.value as CropKey | 'all')}
          className="rounded-control border border-line bg-paper px-3 py-1.5 text-xs font-medium text-ink"
        >
          <option value="all">All 8 crops</option>
          {CROP_LIST.map((c) => (
            <option key={c.key} value={c.key}>
              {c.displayName}
            </option>
          ))}
        </select>

        <select
          value={nutrientFilter}
          onChange={(e) => setNutrientFilter(e.target.value)}
          className="rounded-control border border-line bg-paper px-3 py-1.5 text-xs font-medium text-ink"
        >
          <option value="all">All nutrients</option>
          {nutrients.map((n) => (
            <option key={n} value={n}>
              {n}
            </option>
          ))}
        </select>

        <span className="ml-auto text-xs text-muted tabular-nums">
          {filtered.length} product{filtered.length === 1 ? '' : 's'}
        </span>
      </div>

      {/* Catalogue Desktop Grid */}
      <div className="grid grid-cols-3 gap-5">
        {filtered.map((prod, idx) => {
          const isFocused = hoveredProdId === prod.id;
          const isDimmed = hoveredProdId !== null && hoveredProdId !== prod.id;
          return (
            <StaggerItem key={prod.id} index={idx} hoverLift>
              <div
                onClick={() => setDrawerProduct(prod)}
                onMouseEnter={() => setHoveredProdId(prod.id)}
                onMouseLeave={() => setHoveredProdId(null)}
                className={`harita-surface-hover h-full rounded-card border p-5 cursor-pointer flex flex-col justify-between gap-4 transition-all duration-200 ${
                  isFocused
                    ? 'border-leaf-600 bg-leaf-50/30 shadow-[0_16px_30px_-14px_rgba(27,122,76,0.35)] opacity-100'
                    : isDimmed
                      ? 'border-line bg-paper opacity-70'
                      : 'harita-surface border-line bg-paper opacity-100'
                }`}
              >
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="rounded-chip border border-line bg-mist px-2.5 py-0.5 text-[11px] font-semibold capitalize text-ink">
                      {prod.type} · {prod.applicationMethod}
                    </span>
                    <span className="text-xs font-bold text-leaf-700 tabular-nums">{prod.grade}</span>
                  </div>
                  <h2 className="font-display text-xl text-ink">{prod.name}</h2>
                  <p className="text-xs text-muted leading-relaxed line-clamp-2">{prod.description}</p>
                </div>

                <div className="space-y-3 border-t border-line pt-3">
                  <div className="flex flex-wrap gap-1.5">
                    {prod.targetNutrients.map((nt) => (
                      <span key={nt} className="rounded-chip bg-leaf-50 border border-leaf-200 px-2.5 py-0.5 text-[11px] font-medium text-leaf-700">
                        {nt}
                      </span>
                    ))}
                  </div>
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-semibold text-ink tabular-nums">
                      ₹{prod.pricePerBagInr.toLocaleString('en-IN')} / {prod.packSizeKg}kg
                    </span>
                    <span className="font-semibold text-leaf-700">Details & buy link →</span>
                  </div>
                </div>
              </div>
            </StaggerItem>
          );
        })}
      </div>

      {/* Smooth Slide-Over Product Detail Drawer */}
      <SlideDrawer open={Boolean(drawerProduct)} onClose={() => setDrawerProduct(null)}>
        {drawerProduct && (
          <>
            <div className="space-y-6">
              <div className="flex items-start justify-between">
                <div>
                  <span className="rounded-chip border border-line bg-mist px-3 py-1 text-xs font-semibold capitalize text-ink">
                    {drawerProduct.type} · {drawerProduct.grade}
                  </span>
                  <h2 className="mt-3 font-display text-3xl text-ink">{drawerProduct.name}</h2>
                </div>
                <button
                  type="button"
                  onClick={() => setDrawerProduct(null)}
                  className="rounded-control border border-line p-2 text-muted hover:text-ink hover:border-leaf-500 transition-colors"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              <p className="text-sm text-muted leading-relaxed">{drawerProduct.description}</p>

              <div className="grid grid-cols-3 gap-3 rounded-card border border-line bg-mist p-4 text-center">
                <div>
                  <div className="text-xs text-muted">N</div>
                  <div className="font-display text-2xl text-nutrient-n tabular-nums">{drawerProduct.n}%</div>
                </div>
                <div>
                  <div className="text-xs text-muted">P₂O₅</div>
                  <div className="font-display text-2xl text-nutrient-p tabular-nums">{drawerProduct.p2o5}%</div>
                </div>
                <div>
                  <div className="text-xs text-muted">K₂O</div>
                  <div className="font-display text-2xl text-nutrient-k tabular-nums">{drawerProduct.k2o}%</div>
                </div>
              </div>

              <div className="space-y-2 text-sm">
                <div className="flex justify-between border-b border-line pb-2">
                  <span className="text-muted">Bag size</span>
                  <span className="font-semibold text-ink tabular-nums">{drawerProduct.packSizeKg} kg</span>
                </div>
                <div className="flex justify-between border-b border-line pb-2">
                  <span className="text-muted">Price per bag</span>
                  <span className="font-semibold text-ink tabular-nums">₹{drawerProduct.pricePerBagInr.toLocaleString('en-IN')}</span>
                </div>
                <div className="flex justify-between border-b border-line pb-2">
                  <span className="text-muted">Method</span>
                  <span className="font-semibold capitalize text-ink">{drawerProduct.applicationMethod}</span>
                </div>
              </div>
            </div>

            <div className="border-t border-line pt-5">
              <a
                href={getFertilizerOrderUrl(drawerProduct)}
                target="_blank"
                rel={drawerProduct.isAffiliate ? 'noopener noreferrer sponsored' : 'noopener noreferrer'}
                className="hover-sheen w-full inline-flex items-center justify-center gap-2 rounded-control bg-gradient-to-r from-leaf-700 to-leaf-600 py-3 text-sm font-semibold text-white hover:shadow-md transition-all"
              >
                {drawerProduct.retailerLabel || 'Order fertilizer'}
                <ExternalLink className="h-4 w-4" />
              </a>
            </div>
          </>
        )}
      </SlideDrawer>
    </PageReveal>
  );
}
