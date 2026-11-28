import { useEffect, useMemo, useState } from 'react';
import { motion } from 'motion/react';
import { toast } from 'sonner';
import { Check, Edit3, ExternalLink, Link2, Plus, RotateCcw, Search, Trash2 } from 'lucide-react';
import { CROP_BY_KEY, CROP_LIST } from '@/config/crops';
import { useAppStore } from '@/store/useAppStore';
import { PageReveal } from '@/features/components/MotionPrimitives';
import type { CropKey, FertilizerProduct, RecommendationItem } from '@/types';

type CatalogueTab = 'products' | 'recommendations';

const EMPTY_PRODUCT: FertilizerProduct = {
  id: '',
  name: '',
  type: 'chemical',
  grade: '46-0-0',
  n: 46,
  p2o5: 0,
  k2o: 0,
  packSizeKg: 45,
  pricePerBagInr: 266,
  targetNutrients: ['Nitrogen'],
  crops: ['rice', 'tomato'],
  applicationMethod: 'top-dress',
  description: '',
  retailerLabel: 'IFFCO / Cooperative',
  retailerUrl: 'https://www.iffcobazar.in/',
  isAffiliate: false,
  status: 'published',
};

export function AdminCataloguePage() {
  const [tab, setTab] = useState<CatalogueTab>('products');

  // Product Management State
  const products = useAppStore((s) => s.products);
  const upsertProduct = useAppStore((s) => s.upsertProduct);
  const deleteProduct = useAppStore((s) => s.deleteProduct);

  const [query, setQuery] = useState('');
  const [typeFilter, setTypeFilter] = useState<'all' | 'chemical' | 'organic'>('all');
  const [form, setForm] = useState<FertilizerProduct>({ ...EMPTY_PRODUCT, id: `prod-${Date.now()}` });
  const [editingExisting, setEditingExisting] = useState(false);
  const [targetNutrientsText, setTargetNutrientsText] = useState('Nitrogen');

  const filteredProducts = useMemo(() => {
    const q = query.trim().toLowerCase();
    return products.filter((p) => {
      if (typeFilter !== 'all' && p.type !== typeFilter) return false;
      if (!q) return true;
      return (
        p.name.toLowerCase().includes(q) ||
        p.grade.toLowerCase().includes(q) ||
        p.targetNutrients.some((n) => n.toLowerCase().includes(q))
      );
    });
  }, [products, query, typeFilter]);

  const startNewProduct = () => {
    setEditingExisting(false);
    setForm({ ...EMPTY_PRODUCT, id: `prod-${Date.now()}` });
    setTargetNutrientsText('Nitrogen');
  };

  const loadForEdit = (p: FertilizerProduct) => {
    setEditingExisting(true);
    setForm({ ...p, crops: [...p.crops], targetNutrients: [...p.targetNutrients] });
    setTargetNutrientsText(p.targetNutrients.join(', '));
  };

  const toggleProductCrop = (crop: CropKey) => {
    setForm((prev) => {
      const exists = prev.crops.includes(crop);
      return {
        ...prev,
        crops: exists ? prev.crops.filter((c) => c !== crop) : [...prev.crops, crop],
      };
    });
  };

  const handleSaveProduct = (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.name.trim()) {
      toast.error('Product name is required.');
      return;
    }
    const nutrients = targetNutrientsText
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);

    const payload: FertilizerProduct = {
      ...form,
      id: form.id || `prod-${Date.now()}`,
      targetNutrients: nutrients.length ? nutrients : ['General'],
      crops: form.crops.length ? form.crops : ['rice'],
    };
    upsertProduct(payload);
    toast.success(editingExisting ? `Updated ${payload.name}` : `Added ${payload.name} to catalogue`);
    if (!editingExisting) {
      startNewProduct();
    }
  };

  // Crop Recommendation Editor State
  const recommendations = useAppStore((s) => s.recommendations);
  const updateRecommendation = useAppStore((s) => s.updateRecommendation);

  const [recCrop, setRecCrop] = useState<CropKey>('tomato');
  const recCropCfg = CROP_BY_KEY[recCrop];
  const [recClass, setRecClass] = useState<string>(recCropCfg.classes[0].raw);

  useEffect(() => {
    setRecClass(CROP_BY_KEY[recCrop].classes[0].raw);
  }, [recCrop]);

  const currentRec = recommendations[recCrop]?.[recClass] ||
    recCropCfg.recommendations[recClass] || {
    region: '',
    description: '',
    action: '',
    severity_note: '',
  };

  const [recForm, setRecForm] = useState<RecommendationItem>(currentRec);

  useEffect(() => {
    setRecForm(currentRec);
  }, [recCrop, recClass, currentRec]);

  const handleSaveRec = (e: React.FormEvent) => {
    e.preventDefault();
    updateRecommendation(recCrop, recClass, recForm);
    toast.success(`Saved treatment advice for ${recCropCfg.displayName} · ${recClass}`);
  };

  const handleResetRecDefault = () => {
    const def = CROP_BY_KEY[recCrop].recommendations[recClass];
    if (!def) return;
    setRecForm(def);
    updateRecommendation(recCrop, recClass, def);
    toast.success('Restored crop reference recommendation');
  };

  return (
    <PageReveal className="space-y-7">
      {/* Header + Sub-tabs */}
      <div className="flex items-end justify-between border-b border-line pb-5">
        <div>
          <h1 className="font-display text-4xl text-ink">Fertilizer Catalogue & Field Advice</h1>
          <p className="text-sm text-muted mt-1">
            Curate NPK & micronutrient grades for the farmer calculator and customize crop-specific guidance.
          </p>
        </div>

        <div className="inline-flex rounded-control border border-line bg-mist p-1">
          {([
            { id: 'products' as const, label: `Fertilizer Products (${products.length})` },
            { id: 'recommendations' as const, label: 'Crop Treatment Advice' },
          ]).map((t) => {
            const active = tab === t.id;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => setTab(t.id)}
                className={`relative rounded-control px-4 py-2 text-sm font-semibold transition-colors ${
                  active ? 'text-white' : 'text-muted hover:text-ink'
                }`}
              >
                {active && (
                  <motion.span
                    layoutId="admin-catalogue-tab-pill"
                    transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                    className="absolute inset-0 rounded-control bg-gradient-to-r from-leaf-700 to-leaf-600 shadow-sm"
                  />
                )}
                <span className="relative z-10">{t.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {tab === 'products' ? (
        <div className="grid grid-cols-12 gap-7 items-start">
          {/* Left: Product Table */}
          <div className="col-span-7 space-y-4">
            <div className="flex items-center justify-between gap-3">
              <div className="relative flex-1">
                <Search className="h-4 w-4 text-muted absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Search product name, grade, or nutrient..."
                  className="w-full rounded-control border border-line bg-paper pl-10 pr-4 py-2 text-sm"
                />
              </div>

              <div className="inline-flex rounded-control border border-line bg-mist p-1 text-xs font-semibold">
                {(['all', 'chemical', 'organic'] as const).map((t) => (
                  <button
                    key={t}
                    type="button"
                    onClick={() => setTypeFilter(t)}
                    className={`rounded-control px-3 py-1.5 capitalize ${typeFilter === t ? 'bg-paper text-ink shadow-sm' : 'text-muted'
                      }`}
                  >
                    {t}
                  </button>
                ))}
              </div>
            </div>

            <div className="rounded-card border border-line bg-paper overflow-hidden">
              <table className="w-full text-sm">
                <thead className="border-b border-line bg-mist/60 text-left text-xs uppercase text-muted">
                  <tr>
                    <th className="py-3 px-4">Product</th>
                    <th className="py-3 px-4">Grade</th>
                    <th className="py-3 px-4">Pack / Rate</th>
                    <th className="py-3 px-4">Status</th>
                    <th className="py-3 px-4 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {filteredProducts.map((p) => {
                    const isSelectedRow = editingExisting && form.id === p.id;
                    const safeUrl = (p.retailerUrl || '').trim();
                    const isSafeHttpUrl = /^https?:\/\//i.test(safeUrl);
                    return (
                      <tr
                        key={p.id}
                        className={`transition-all duration-200 ${isSelectedRow
                          ? 'bg-leaf-50/90 opacity-100 ring-1 ring-inset ring-leaf-500/30'
                          : editingExisting
                            ? 'opacity-70 hover:opacity-100 hover:bg-mist/40'
                            : 'hover:bg-mist/40'
                          }`}
                      >
                        <td className="py-3.5 px-4">
                          <div className="flex items-center gap-2">
                            <span className="font-semibold text-ink">{p.name}</span>
                            {p.isAffiliate && (
                              <span className="rounded-chip border border-leaf-300 bg-leaf-50 px-2 py-0.5 text-[10px] font-semibold text-leaf-700">
                                Partner Link
                              </span>
                            )}
                          </div>
                          <div className="text-xs text-muted mt-0.5">
                            {p.type} · {p.applicationMethod} · {p.targetNutrients.join(', ')} · {p.crops.length} crop{p.crops.length === 1 ? '' : 's'}
                          </div>
                          {p.retailerLabel && (
                            <div className="mt-1 flex items-center gap-1.5 text-[11px]">
                              <Link2 className="h-3 w-3 text-leaf-600 shrink-0" />
                              {isSafeHttpUrl ? (
                                <a
                                  href={safeUrl}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="inline-flex items-center gap-1 font-medium text-leaf-700 hover:underline truncate max-w-[260px]"
                                >
                                  {p.retailerLabel}
                                  <ExternalLink className="h-3 w-3 shrink-0" />
                                </a>
                              ) : (
                                <span className="text-muted">{p.retailerLabel}</span>
                              )}
                            </div>
                          )}
                        </td>
                        <td className="py-3.5 px-4 font-mono text-xs font-semibold text-ink">
                          {p.grade}
                        </td>
                        <td className="py-3.5 px-4 text-xs text-muted tabular-nums">
                          {p.packSizeKg} kg · ₹{p.pricePerBagInr}
                        </td>
                        <td className="py-3.5 px-4">
                          <span
                            className={`inline-block rounded-chip px-2.5 py-0.5 text-xs font-semibold capitalize ${p.status === 'published'
                              ? 'bg-leaf-50 text-leaf-700'
                              : 'bg-marigold-50 text-marigold-ink'
                              }`}
                          >
                            {p.status}
                          </span>
                        </td>
                        <td className="py-3.5 px-4 text-right">
                          <div className="inline-flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => loadForEdit(p)}
                              title="Edit product & store link"
                              className={`rounded-control border px-2.5 py-1 text-xs font-semibold transition-colors ${isSelectedRow
                                ? 'border-leaf-600 bg-leaf-600 text-white'
                                : 'border-line text-ink hover:border-leaf-600'
                                }`}
                            >
                              <Edit3 className="h-3.5 w-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                deleteProduct(p.id);
                                toast.success(`Removed ${p.name}`);
                                if (form.id === p.id) startNewProduct();
                              }}
                              title="Remove product"
                              className="rounded-control border border-line px-2.5 py-1 text-xs font-semibold text-danger hover:bg-danger-50"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>

          {/* Right: Create / Edit Product Form */}
          <form
            onSubmit={handleSaveProduct}
            className="col-span-5 rounded-card border border-line bg-paper p-6 space-y-4 sticky top-6"
          >
            <div className="flex items-center justify-between border-b border-line pb-3">
              <h2 className="font-display text-xl text-ink">
                {editingExisting ? 'Edit Fertilizer Product' : 'Add Fertilizer Product'}
              </h2>
              {editingExisting && (
                <button
                  type="button"
                  onClick={startNewProduct}
                  className="inline-flex items-center gap-1 text-xs font-semibold text-leaf-700 hover:underline"
                >
                  <Plus className="h-3.5 w-3.5" />
                  New product
                </button>
              )}
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="col-span-2 space-y-1">
                <label className="text-xs font-semibold text-ink">Product name</label>
                <input
                  value={form.name}
                  onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
                  placeholder="e.g., Neem-Coated Urea (46-0-0)"
                  className="w-full rounded-control border border-line px-3 py-2 text-sm"
                />
              </div>

              <div className="space-y-1">
                <label className="text-xs font-semibold text-ink">Type</label>
                <select
                  value={form.type}
                  onChange={(e) =>
                    setForm((f) => ({ ...f, type: e.target.value as 'chemical' | 'organic' }))
                  }
                  className="w-full rounded-control border border-line bg-paper px-3 py-2 text-sm"
                >
                  <option value="chemical">Chemical</option>
                  <option value="organic">Organic</option>
                </select>
              </div>

              <div className="space-y-1">
                <label className="text-xs font-semibold text-ink">Grade label</label>
                <input
                  value={form.grade}
                  onChange={(e) => setForm((f) => ({ ...f, grade: e.target.value }))}
                  placeholder="19-19-19"
                  className="w-full rounded-control border border-line px-3 py-2 text-sm"
                />
              </div>

              <div className="col-span-2 grid grid-cols-3 gap-2">
                <div className="space-y-1">
                  <label className="text-[11px] font-semibold text-muted">N %</label>
                  <input
                    type="number"
                    min={0}
                    max={100}
                    step="0.1"
                    value={form.n}
                    onChange={(e) => setForm((f) => ({ ...f, n: Number(e.target.value) }))}
                    className="w-full rounded-control border border-line px-2.5 py-1.5 text-sm"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-[11px] font-semibold text-muted">P₂O₅ %</label>
                  <input
                    type="number"
                    min={0}
                    max={100}
                    step="0.1"
                    value={form.p2o5}
                    onChange={(e) => setForm((f) => ({ ...f, p2o5: Number(e.target.value) }))}
                    className="w-full rounded-control border border-line px-2.5 py-1.5 text-sm"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-[11px] font-semibold text-muted">K₂O %</label>
                  <input
                    type="number"
                    min={0}
                    max={100}
                    step="0.1"
                    value={form.k2o}
                    onChange={(e) => setForm((f) => ({ ...f, k2o: Number(e.target.value) }))}
                    className="w-full rounded-control border border-line px-2.5 py-1.5 text-sm"
                  />
                </div>
              </div>

              <div className="space-y-1">
                <label className="text-xs font-semibold text-ink">Bag size (kg)</label>
                <input
                  type="number"
                  min={1}
                  value={form.packSizeKg}
                  onChange={(e) => setForm((f) => ({ ...f, packSizeKg: Number(e.target.value) }))}
                  className="w-full rounded-control border border-line px-3 py-2 text-sm"
                />
              </div>

              <div className="space-y-1">
                <label className="text-xs font-semibold text-ink">Price / bag (₹)</label>
                <input
                  type="number"
                  min={0}
                  value={form.pricePerBagInr}
                  onChange={(e) => setForm((f) => ({ ...f, pricePerBagInr: Number(e.target.value) }))}
                  className="w-full rounded-control border border-line px-3 py-2 text-sm"
                />
              </div>

              <div className="space-y-1">
                <label className="text-xs font-semibold text-ink">Application</label>
                <select
                  value={form.applicationMethod}
                  onChange={(e) =>
                    setForm((f) => ({
                      ...f,
                      applicationMethod: e.target.value as FertilizerProduct['applicationMethod'],
                    }))
                  }
                  className="w-full rounded-control border border-line bg-paper px-3 py-2 text-sm"
                >
                  <option value="basal">Basal</option>
                  <option value="top-dress">Top-dress</option>
                  <option value="foliar">Foliar</option>
                  <option value="ring">Ring basin</option>
                </select>
              </div>

              <div className="space-y-1">
                <label className="text-xs font-semibold text-ink">Publish state</label>
                <select
                  value={form.status}
                  onChange={(e) =>
                    setForm((f) => ({ ...f, status: e.target.value as 'published' | 'draft' }))
                  }
                  className="w-full rounded-control border border-line bg-paper px-3 py-2 text-sm"
                >
                  <option value="published">Published</option>
                  <option value="draft">Draft</option>
                </select>
              </div>

              <div className="col-span-2 space-y-1">
                <label className="text-xs font-semibold text-ink">
                  Target nutrients (comma separated)
                </label>
                <input
                  value={targetNutrientsText}
                  onChange={(e) => setTargetNutrientsText(e.target.value)}
                  placeholder="Nitrogen, Potassium"
                  className="w-full rounded-control border border-line px-3 py-2 text-sm"
                />
              </div>

              <div className="col-span-2 space-y-1.5">
                <label className="text-xs font-semibold text-ink">Applicable crops</label>
                <div className="flex flex-wrap gap-1.5">
                  {CROP_LIST.map((crop) => {
                    const active = form.crops.includes(crop.key);
                    const hasAnySelected = form.crops.length > 0;
                    return (
                      <button
                        key={crop.key}
                        type="button"
                        onClick={() => toggleProductCrop(crop.key)}
                        className={`rounded-chip border px-2.5 py-1 text-xs font-medium transition-all duration-200 ${active
                          ? 'border-leaf-600 bg-leaf-600 text-white shadow-sm opacity-100 scale-[1.02]'
                          : hasAnySelected
                            ? 'border-line bg-mist text-muted opacity-60 hover:opacity-95 hover:border-leaf-400'
                            : 'border-line bg-mist text-muted hover:border-leaf-400'
                          }`}
                      >
                        {crop.displayName}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="col-span-2 space-y-3 rounded-control border border-leaf-200/80 bg-leaf-50/40 p-3.5">
                <div className="flex items-center justify-between">
                  <span className="flex items-center gap-1.5 text-xs font-semibold text-leaf-700">
                    <Link2 className="h-3.5 w-3.5" />
                    Retailer & Order Link Settings
                  </span>
                  {/^https?:\/\//i.test(form.retailerUrl.trim()) && (
                    <a
                      href={form.retailerUrl.trim()}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 text-[11px] font-semibold text-leaf-700 hover:underline"
                    >
                      Test link
                      <ExternalLink className="h-3 w-3" />
                    </a>
                  )}
                </div>

                <div className="space-y-1">
                  <label className="text-xs font-semibold text-ink">Retailer / Link Button Label</label>
                  <input
                    value={form.retailerLabel}
                    onChange={(e) => setForm((f) => ({ ...f, retailerLabel: e.target.value }))}
                    placeholder="BigHaat · Order Online"
                    className="w-full rounded-control border border-line bg-paper px-3 py-2 text-sm"
                  />
                </div>

                <div className="space-y-1">
                  <label className="text-xs font-semibold text-ink">Store / Order URL</label>
                  <input
                    value={form.retailerUrl}
                    onChange={(e) => setForm((f) => ({ ...f, retailerUrl: e.target.value }))}
                    placeholder="https://www.bighaat.com/search?q=..."
                    className="w-full rounded-control border border-line bg-paper px-3 py-2 text-sm"
                  />
                </div>

                <label className="flex items-center gap-2 text-xs text-ink cursor-pointer">
                  <input
                    type="checkbox"
                    checked={form.isAffiliate}
                    onChange={(e) => setForm((f) => ({ ...f, isAffiliate: e.target.checked }))}
                    className="accent-leaf-600"
                  />
                  Mark as partner / affiliate purchase link
                </label>
              </div>

              <div className="col-span-2 space-y-1">
                <label className="text-xs font-semibold text-ink">Usage note</label>
                <textarea
                  rows={2}
                  value={form.description}
                  onChange={(e) => setForm((f) => ({ ...f, description: e.target.value }))}
                  className="w-full rounded-control border border-line px-3 py-2 text-sm"
                />
              </div>
            </div>

            <button
              type="submit"
              className="hover-sheen w-full inline-flex items-center justify-center gap-2 rounded-control bg-gradient-to-r from-leaf-700 to-leaf-600 py-2.5 text-sm font-semibold text-white hover:shadow-md transition-all"
            >
              <Check className="h-4 w-4" />
              {editingExisting ? 'Update Product' : 'Save New Product'}
            </button>
          </form>
        </div>
      ) : (
        /* Tab 2: Crop × Condition Recommendation Editor */
        <div className="grid grid-cols-12 gap-7 items-start">
          <div className="col-span-4 rounded-card border border-line bg-paper p-5 space-y-4">
            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-muted mb-2">
                Select Crop
              </label>
              <div className="grid grid-cols-2 gap-2">
                {CROP_LIST.map((c) => {
                  const selectedCrop = recCrop === c.key;
                  return (
                    <button
                      key={c.key}
                      type="button"
                      onClick={() => setRecCrop(c.key)}
                      className={`rounded-control border px-3 py-2 text-left text-xs font-semibold transition-all duration-200 ${selectedCrop
                        ? 'border-leaf-600 bg-leaf-600 text-white shadow-sm opacity-100 scale-[1.01]'
                        : 'border-line bg-paper text-muted opacity-65 hover:opacity-100 hover:border-leaf-400 hover:text-ink'
                        }`}
                    >
                      {c.displayName}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="border-t border-line pt-4">
              <label className="block text-xs font-semibold uppercase tracking-wider text-muted mb-2">
                Condition Classes ({recCropCfg.classes.length})
              </label>
              <div className="space-y-1.5">
                {recCropCfg.classes.map((cls) => {
                  const selectedCls = recClass === cls.raw;
                  return (
                    <button
                      key={cls.raw}
                      type="button"
                      onClick={() => setRecClass(cls.raw)}
                      className={`w-full flex items-center justify-between rounded-control border px-3 py-2.5 text-left text-sm font-medium transition-all duration-200 ${selectedCls
                        ? 'border-leaf-600 bg-leaf-600 text-white shadow-sm opacity-100'
                        : 'border-line bg-mist/50 text-ink opacity-65 hover:opacity-100 hover:border-leaf-400'
                        }`}
                    >
                      <span>{cls.label}</span>
                      <span className="text-[11px] opacity-80">{cls.nutrientTag}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          <form
            onSubmit={handleSaveRec}
            className="col-span-8 rounded-card border border-line bg-paper p-7 space-y-5"
          >
            <div className="flex items-center justify-between border-b border-line pb-4">
              <div>
                <div className="text-xs font-semibold uppercase tracking-wider text-muted">
                  Editing live farmer guidance
                </div>
                <h2 className="font-display text-2xl text-ink">
                  {recCropCfg.displayName} · {recClass}
                </h2>
              </div>
              <button
                type="button"
                onClick={handleResetRecDefault}
                className="inline-flex items-center gap-1.5 rounded-control border border-line px-3 py-1.5 text-xs font-semibold text-muted hover:text-ink"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                Reset default
              </button>
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-ink">Primary leaf region affected</label>
              <input
                value={recForm.region}
                onChange={(e) => setRecForm((f) => ({ ...f, region: e.target.value }))}
                className="w-full rounded-control border border-line px-3.5 py-2.5 text-sm"
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-ink">Field symptom description</label>
              <textarea
                rows={3}
                value={recForm.description}
                onChange={(e) => setRecForm((f) => ({ ...f, description: e.target.value }))}
                className="w-full rounded-control border border-line px-3.5 py-2.5 text-sm"
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-ink">Recommended corrective dosage & timing</label>
              <textarea
                rows={3}
                value={recForm.action}
                onChange={(e) => setRecForm((f) => ({ ...f, action: e.target.value }))}
                className="w-full rounded-control border border-line px-3.5 py-2.5 text-sm"
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-ink">Agronomic mobility / severity note</label>
              <input
                value={recForm.severity_note}
                onChange={(e) => setRecForm((f) => ({ ...f, severity_note: e.target.value }))}
                className="w-full rounded-control border border-line px-3.5 py-2.5 text-sm"
              />
            </div>

            <div className="flex justify-end pt-2">
              <button
                type="submit"
                className="inline-flex items-center gap-2 rounded-control bg-leaf-600 px-6 py-2.5 text-sm font-semibold text-white hover:bg-leaf-700"
              >
                <Check className="h-4 w-4" />
                Save Treatment Advice
              </button>
            </div>
          </form>
        </div>
      )}
    </PageReveal>
  );
}
