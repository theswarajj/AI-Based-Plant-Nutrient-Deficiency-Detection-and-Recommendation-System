import type { AreaUnit } from '@/config/units';
import { CROP_BY_KEY } from '@/config/crops';
import { buildSpecimenSvgs } from '@/data/mockData';
import type {
  AccountStatus,
  AuditEntry,
  CropKey,
  FertilizerProduct,
  LandPlot,
  RecommendationItem,
  ScanResult,
  UserAccount,
  UserRole,
} from '@/types';

export interface BackendHealth {
  connected: boolean;
  device: string;
  cropsReady: number;
  totalScans?: number;
  totalUsers?: number;
}

export interface BackendCropMeta {
  key: string;
  displayName: string;
  status: string;
  hasHealthy: boolean;
  architectureLabel: string;
  weightsCount: number;
  allWeightsCount: number;
  supportsAllModels: boolean;
  supportsLrSwitch: boolean;
  modelNote: string | null;
  description: string;
  classes: { raw: string; label: string }[];
  sampleImages: string[];
  recommendations: Record<string, RecommendationItem>;
}

export interface BootstrapPayload {
  health: BackendHealth;
  crops: BackendCropMeta[];
  scans: ScanResult[];
  state: {
    users: UserAccount[];
    products: FertilizerProduct[];
    recommendations: Record<CropKey, Record<string, RecommendationItem>>;
    auditLog: AuditEntry[];
    settings: {
      announcementBanner: string;
      defaultUnit: AreaUnit;
      language: string;
      pdfSettings?: import('@/types').PdfReportSettings;
      landingSettings?: import('@/types').LandingPageSettings;
    };
  };
}

export async function bootstrapBackend(): Promise<BootstrapPayload | null> {
  try {
    const res = await fetch('/api/bootstrap', { signal: AbortSignal.timeout(2500) });
    if (!res.ok) return null;
    const data = await res.json();
    return {
      ...data,
      health: {
        connected: true,
        device: String(data.health?.device || 'CPU').toUpperCase(),
        cropsReady: Number(data.health?.cropsReady || 8),
        totalScans: data.health?.totalScans,
        totalUsers: data.health?.totalUsers,
      },
    };
  } catch {
    return null;
  }
}

export async function checkBackendHealth(): Promise<BackendHealth> {
  try {
    const res = await fetch('/api/health', { signal: AbortSignal.timeout(1800) });
    if (!res.ok) throw new Error('offline');
    const data = await res.json();
    return {
      connected: true,
      device: String(data.device || 'cpu').toUpperCase(),
      cropsReady: Number(data.cropsReady || 8),
      totalScans: data.totalScans,
      totalUsers: data.totalUsers,
    };
  } catch {
    return { connected: false, device: 'DEMO', cropsReady: 8 };
  }
}

export async function fetchBackendCrops(): Promise<Record<string, string[]> | null> {
  try {
    const res = await fetch('/api/crops', { signal: AbortSignal.timeout(2500) });
    if (!res.ok) return null;
    const data = await res.json();
    const sampleMap: Record<string, string[]> = {};
    for (const c of data.crops || []) {
      sampleMap[c.key] = c.sampleImages || [];
    }
    return sampleMap;
  } catch {
    return null;
  }
}

export async function fetchBackendHistory(): Promise<ScanResult[] | null> {
  try {
    const res = await fetch('/api/history', { signal: AbortSignal.timeout(3000) });
    if (!res.ok) return null;
    const data = await res.json();
    return Array.isArray(data.scans) ? data.scans : null;
  } catch {
    return null;
  }
}

function fileToBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}

function createOfflineMockResult(crop: CropKey, imageName: string, localUrl: string | null): ScanResult {
  const cfg = CROP_BY_KEY[crop];
  const classes = cfg.classes;
  const primaryIdx = classes.length > 1 && classes[0].raw.toLowerCase() === 'healthy' ? 1 : 0;
  const weights = classes.map((_, idx) =>
    idx === primaryIdx ? 0.76 : 0.24 / Math.max(classes.length - 1, 1),
  );
  const ranked = classes
    .map((c, idx) => ({
      rawClass: c.raw,
      label: c.label,
      confidence: Number(weights[idx].toFixed(4)),
      isHealthy: c.raw.toLowerCase() === 'healthy',
      recommendation: cfg.recommendations[c.raw] ?? {
        region: 'Foliar lamina',
        description: `${c.label} symptoms indicated.`,
        action: 'Apply targeted corrective nutrient dose.',
        severity_note: 'Verify locally before treatment.',
      },
    }))
    .sort((a, b) => b.confidence - a.confidence);

  const top = ranked[0];
  const focusPoint = { x: 0.44, y: 0.48 };
  const svgs = buildSpecimenSvgs(cfg.displayName, focusPoint);
  const totalModels = ['coffee', 'cucumber', 'eggplant', 'tomato'].includes(crop) ? 5 : 1;
  const agree = totalModels > 1 ? 4 : 1;

  return {
    scanId: `offline-${Date.now()}`,
    crop,
    cropDisplay: cfg.displayName,
    imageName,
    predictedClass: top.rawClass,
    predictedLabel: top.label,
    confidence: top.confidence,
    agreement: `${agree}/${totalModels}`,
    votes: { agree, of: totalModels },
    ranked,
    nutrientRisks: {},
    gradcamFocus: { coverage_pct: 12.4, peak_val: 1.0, focus_type: 'Regional', zone: 'Central' },
    focusPoint,
    recommendation: top.recommendation,
    modelNote: cfg.modelNote,
    modelInfo: `${cfg.architectureLabel} (Offline Demo Preview)`,
    warning: null,
    originalUrl: localUrl ?? svgs.originalUrl,
    gradcamOverlayUrl: localUrl ?? svgs.originalUrl,
    gradcamHeatmapUrl: svgs.gradcamHeatmapUrl,
    igOverlayUrl: svgs.igOverlayUrl,
    igSignedUrl: svgs.igSignedUrl,
    createdAt: new Date().toISOString(),
  };
}

class BackendServerError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'BackendServerError';
  }
}

export async function runCropDiagnosis(params: {
  crop: CropKey;
  file?: File | null;
  sampleName?: string | null;
  includeIg?: boolean;
  camMethod?: 'gradcam++' | 'gradcam';
  allModels?: boolean;
  modelVariant?: string | null;
  eggplantLr?: '5e-05' | '1e-05';
  farmerName?: string;
  plotName?: string;
  actorRole?: UserRole;
}): Promise<{ scan: ScanResult; live: boolean }> {
  const {
    crop,
    file,
    sampleName,
    includeIg = true,
    camMethod = 'gradcam++',
    allModels = false,
    modelVariant = null,
    eggplantLr = '5e-05',
    farmerName,
    plotName,
    actorRole,
  } = params;

  try {
    const bodyPayload: Record<string, unknown> = {
      crop,
      includeIg,
      camMethod,
      allModels,
      modelVariant,
      eggplantLr,
      farmerName,
      plotName,
      actorRole,
    };
    if (sampleName) {
      bodyPayload.sampleName = sampleName;
    } else if (file) {
      bodyPayload.imageBase64 = await fileToBase64(file);
      bodyPayload.filename = file.name;
    }

    const res = await fetch('/api/predict', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(bodyPayload),
    });

    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new BackendServerError(err.error || `app.py returned status ${res.status}`);
    }

    const scan: ScanResult = await res.json();
    return { scan, live: true };
  } catch (err) {
    // Re-throw genuine backend validation / inference errors rather than masking them
    if (err instanceof BackendServerError) {
      throw err;
    }
    // Only fall back when python app.py --serve is unreachable on the network
    const localUrl = file ? await fileToBase64(file) : null;
    const imgName = sampleName || file?.name || `${crop}_leaf.jpg`;
    return { scan: createOfflineMockResult(crop, imgName, localUrl), live: false };
  }
}

async function postJson(url: string, payload: unknown): Promise<void> {
  try {
    await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
  } catch {
    // No-op when offline demo mode is active
  }
}

async function putJson(url: string, payload: unknown): Promise<void> {
  try {
    await fetch(url, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
  } catch {
    // No-op when offline demo mode is active
  }
}

export function syncLogin(payload: { userId?: string; contact?: string; roleHint?: UserRole }) {
  return postJson('/api/auth/login', payload);
}

export function syncRegister(payload: Record<string, unknown>) {
  return postJson('/api/auth/register', payload);
}

export function syncUserStatus(userId: string, status: AccountStatus, reason?: string, actor?: string) {
  return postJson(`/api/users/${encodeURIComponent(userId)}/status`, { status, reason, actor });
}

export function syncUserRole(userId: string, role: UserRole, actor?: string) {
  return postJson(`/api/users/${encodeURIComponent(userId)}/role`, { role, actor });
}

export function syncUserPlot(userId: string, plot: LandPlot) {
  return postJson(`/api/users/${encodeURIComponent(userId)}/plots`, { plot });
}

export function syncUpdateUserProfile(
  userId: string,
  patch: Partial<UserAccount>,
  actor?: string,
  actorRole?: UserRole,
) {
  return putJson(`/api/users/${encodeURIComponent(userId)}`, { patch, actor, actorRole });
}

export function syncCreateUser(user: UserAccount, actor?: string) {
  return postJson('/api/users', { user, actor });
}

export function syncDeleteUser(userId: string) {
  return fetch(`/api/users/${encodeURIComponent(userId)}`, { method: 'DELETE' }).catch(() => undefined);
}

export function syncUpdateUserPlot(userId: string, plot: LandPlot) {
  return putJson(`/api/users/${encodeURIComponent(userId)}/plots/${encodeURIComponent(plot.id)}`, { plot });
}

export function syncDeleteUserPlot(userId: string, plotId: string) {
  return fetch(`/api/users/${encodeURIComponent(userId)}/plots/${encodeURIComponent(plotId)}`, {
    method: 'DELETE',
  }).catch(() => undefined);
}

export function syncScanFeedback(
  scanId: string,
  payload: {
    verdict: 'confirmed' | 'corrected';
    correctedLabel?: string;
    note?: string;
    actor?: string;
    actorRole?: UserRole;
  },
) {
  return postJson(`/api/scans/${encodeURIComponent(scanId)}/feedback`, payload);
}

export function syncUpsertProduct(product: FertilizerProduct, actor?: string) {
  return putJson('/api/products', { product, actor });
}

export function syncDeleteProduct(productId: string) {
  return fetch(`/api/products/${encodeURIComponent(productId)}`, { method: 'DELETE' }).catch(() => undefined);
}

export function syncRecommendation(crop: CropKey, rawClass: string, item: RecommendationItem, actor?: string) {
  return putJson(`/api/recommendations/${encodeURIComponent(crop)}/${encodeURIComponent(rawClass)}`, {
    item,
    actor,
  });
}

export function syncSettings(
  settings: Partial<{
    announcementBanner: string;
    defaultUnit: AreaUnit;
    language: string;
    pdfSettings: import('@/types').PdfReportSettings;
    landingSettings: import('@/types').LandingPageSettings;
  }>,
  actor?: string,
) {
  return putJson('/api/settings', { ...settings, actor });
}

export function syncAudit(payload: {
  actor: string;
  actorRole: UserRole;
  action: string;
  target: string;
  details: string;
}) {
  return postJson('/api/audit', payload);
}
