export type CropKey =
  | 'rice'
  | 'banana'
  | 'ashgourd'
  | 'bitter_gourd'
  | 'coffee'
  | 'cucumber'
  | 'eggplant'
  | 'tomato';

export type UserRole = 'farmer' | 'admin';
export type AccountStatus = 'active' | 'pending' | 'suspended';

export interface RecommendationItem {
  region: string;
  description: string;
  action: string;
  severity_note: string;
}

export interface RankedConfidence {
  rawClass: string;
  label: string;
  confidence: number; // 0..1
  isHealthy: boolean;
  recommendation: RecommendationItem;
}

export interface GradcamFocusStats {
  coverage_pct: number;
  peak_val: number;
  focus_type: string;
  zone: string;
}

export interface ScanResult {
  scanId: string;
  crop: CropKey;
  cropDisplay: string;
  imageName: string;
  predictedClass: string;
  predictedLabel: string;
  confidence: number; // 0..1
  agreement: string;
  votes?: { agree: number; of: number };
  ranked: RankedConfidence[];
  nutrientRisks: Record<string, number>;
  gradcamFocus: GradcamFocusStats;
  focusPoint: { x: number; y: number };
  recommendation: RecommendationItem;
  modelNote: string | null;
  modelInfo?: string | null;
  warning?: string | null;
  dashboardUrl?: string | null;
  originalUrl: string | null;
  gradcamOverlayUrl: string | null;
  gradcamHeatmapUrl: string | null;
  igOverlayUrl: string | null;
  igSignedUrl: string | null;
  farmerName?: string;
  plotName?: string;
  farmerFeedback?: {
    verdict: 'confirmed' | 'corrected';
    correctedLabel?: string;
    note?: string;
    reviewedByAdmin?: boolean;
  };
  createdAt: string;
}

export interface FertilizerProduct {
  id: string;
  name: string;
  type: 'chemical' | 'organic';
  grade: string;
  n: number;
  p2o5: number;
  k2o: number;
  packSizeKg: number;
  pricePerBagInr: number;
  targetNutrients: string[];
  crops: CropKey[];
  applicationMethod: 'basal' | 'top-dress' | 'foliar' | 'ring';
  description: string;
  retailerLabel: string;
  retailerUrl: string;
  isAffiliate: boolean;
  status: 'published' | 'draft';
}

export interface LandPlot {
  id: string;
  name: string;
  crop: CropKey;
  areaValue: number;
  unit: 'ha' | 'acre' | 'cent' | 'guntha' | 'm2';
}

export interface UserAccount {
  id: string;
  name: string;
  contact: string;
  role: UserRole;
  status: AccountStatus;
  location: string;
  crops: CropKey[];
  plots: LandPlot[];
  language: string;
  lastActive: string;
  joinedAt: string;
  notes?: string;
}

export interface AuditEntry {
  id: string;
  actor: string;
  actorRole: UserRole;
  action: string;
  target: string;
  details: string;
  timestamp: string;
}

export interface DoseSchedule {
  nKgHa: [number, number]; // [low, high]
  p2o5KgHa: [number, number];
  k2oKgHa: [number, number];
  basalPct: number;
  topDressPct: number;
  maxCapKgHa: number;
  sourceLabel: string;
}

export interface CropConfig {
  key: CropKey;
  displayName: string;
  botanicalName: string;
  status: 'ready';
  hasHealthy: boolean;
  architectureLabel: string;
  modelNote: string | null;
  description: string;
  accentColor: string;
  sampleFiles: string[];
  classes: { raw: string; label: string; nutrientTag?: 'N' | 'P' | 'K' | 'Mg' | 'Ca' | 'B' | 'Fe' | 'Zn' | 'Mn' | 'S' | 'Healthy' | 'Disease' }[];
  recommendations: Record<string, RecommendationItem>;
  doseByCondition: Record<string, DoseSchedule>;
}

export interface PdfReportSettings {
  brandName: string;
  reportSubtitle: string;
  softwareDetails: string;
  footerText: string;
  advisoryNote: string;
  watermarkEnabled: boolean;
  watermarkText: string;
  watermarkOpacity: number;
}

export interface LandingStatItem {
  value: string;
  label: string;
}

export interface LandingWorkflowStep {
  step: string;
  title: string;
  detail: string;
}

export interface LandingPageSettings {
  brandName: string;
  heroTitle: string;
  heroSubtitle: string;
  primaryCtaLabel: string;
  secondaryCtaLabel: string;
  stats: LandingStatItem[];
  confidenceEyebrow: string;
  confidenceTitle: string;
  confidenceDescription: string;
  confidenceBullets: string[];
  workflowEyebrow: string;
  workflowTitle: string;
  workflowSubtitle: string;
  workflowSteps: LandingWorkflowStep[];
  ctaBannerTitle: string;
  ctaBannerDescription: string;
  ctaFarmerLabel: string;
  ctaAdminLabel: string;
}
