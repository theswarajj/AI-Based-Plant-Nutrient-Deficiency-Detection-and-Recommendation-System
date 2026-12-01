import { useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { toast } from 'sonner';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { ArrowRight, Check, Clock, ShieldAlert, ShieldCheck, UserCheck } from 'lucide-react';
import { CROP_LIST } from '@/config/crops';
import { ease } from '@/config/motion';
import { UNIT_LABELS, type AreaUnit } from '@/config/units';
import { useAppStore } from '@/store/useAppStore';
import { PageReveal } from '@/features/components/MotionPrimitives';
import { FertileafLogo, LeafMark } from '@/features/intro/LeafMark';
import type { CropKey, UserRole } from '@/types';

export function LoginPage() {
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const initialRole = (params.get('role') === 'admin' ? 'admin' : 'farmer') as UserRole;

  const users = useAppStore((s) => s.users);
  const loginById = useAppStore((s) => s.loginById);
  const loginWithCredentials = useAppStore((s) => s.loginWithCredentials);

  const demoFarmer =
    users.find((u) => u.id === 'usr-farmer-1') ||
    users.find((u) => u.role === 'farmer' && u.status === 'active') ||
    users.find((u) => u.role === 'farmer');
  const demoAdmin =
    users.find((u) => u.id === 'usr-admin-1') ||
    users.find((u) => u.role === 'admin' && u.status === 'active') ||
    users.find((u) => u.role === 'admin');

  const defaultFarmerContact = demoFarmer?.contact || 'arjun.nair@fertileaf.ai';
  const defaultAdminContact = demoAdmin?.contact || 'admin@fertileaf.ai';

  const [roleTab, setRoleTab] = useState<UserRole>(initialRole);
  const [contact, setContact] = useState(
    initialRole === 'admin' ? defaultAdminContact : defaultFarmerContact,
  );
  const [password, setPassword] = useState('••••••••');
  const [error, setError] = useState<string | null>(null);

  const handleRoleSwitch = (next: UserRole) => {
    setRoleTab(next);
    setError(null);
    setContact(next === 'admin' ? defaultAdminContact : defaultFarmerContact);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    const user = loginWithCredentials(contact, roleTab);
    if (!user) {
      setError(`No ${roleTab} account found for '${contact}'. Try the quick demo sign-in below.`);
      return;
    }
    if (user.status === 'pending') {
      navigate('/pending');
      return;
    }
    if (user.status === 'suspended') {
      navigate('/suspended');
      return;
    }
    toast.success(`Signed in as ${user.name}`);
    navigate(user.role === 'admin' ? '/admin' : '/app');
  };

  const handleDemoLogin = (role: UserRole) => {
    const targetUser = role === 'admin' ? demoAdmin : demoFarmer;
    const id = targetUser?.id || (role === 'admin' ? 'usr-admin-1' : 'usr-farmer-1');
    loginById(id);
    toast.success(
      targetUser
        ? `Signed in as ${targetUser.name}`
        : role === 'admin'
          ? 'Signed in to Admin Console'
          : 'Signed in to Farmer Workbench',
    );
    navigate(role === 'admin' ? '/admin' : '/app');
  };

  return (
    <div className="relative min-h-screen bg-mist flex items-center justify-center p-10 overflow-hidden">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-vein-grid opacity-75 [mask-image:radial-gradient(ellipse_70%_70%_at_50%_50%,black_30%,transparent_100%)]"
      />
      <PageReveal className="relative w-[960px] grid grid-cols-12 rounded-panel border border-line bg-paper overflow-hidden shadow-[0_28px_64px_-24px_rgba(16,40,28,0.22)]">
        {/* Left Botanical Brand Column */}
        <div className="relative overflow-hidden col-span-5 bg-gradient-to-br from-leaf-700 via-leaf-700 to-leaf-600 p-10 text-white flex flex-col justify-between">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -right-10 -bottom-12 text-white/[0.07] rotate-12"
          >
            <LeafMark size={220} />
          </div>

          <Link to="/" className="relative group flex items-center gap-3 w-fit">
            <span className="flex h-10 w-10 items-center justify-center rounded-control bg-white/95 border border-white/50 p-1 shadow-sm transition-transform duration-300 group-hover:scale-105 group-hover:-rotate-3">
              <FertileafLogo size={30} glow className="animate-fertileaf-emblem" />
            </span>
            <span className="wordmark-breath text-2xl font-semibold text-white">Fertileaf AI</span>
          </Link>

          <div className="relative space-y-4">
            <div className="inline-flex items-center gap-2 rounded-chip border border-white/20 bg-white/10 px-3 py-1 text-[11px] font-semibold text-leaf-50">
              <span className="h-1.5 w-1.5 rounded-full bg-leaf-200" />
              Desktop Agronomy Workbench
            </div>
            <h2 className="font-display text-3xl text-white">
              Precision foliar nutrition across 8 crops.
            </h2>
            <p className="text-sm text-leaf-50/90 leading-relaxed">
              Sign in as a Farmer to scan leaves, see ranked confidence scores, and calculate land-area fertilizer quantities, or enter Admin to manage users and crop advice.
            </p>
          </div>

          <div className="relative text-xs text-leaf-50/80 border-t border-white/20 pt-4">
            8 Crop Engines · Grad-CAM++ · Extension Calculator
          </div>
        </div>

        {/* Right Sign-in Form */}
        <div className="col-span-7 p-10 space-y-6">
          <div className="flex items-center justify-between">
            <h1 className="font-display text-2xl text-ink">Sign in</h1>
            <Link to="/register" className="text-sm font-semibold text-leaf-600 hover:underline">
              Create farmer account
            </Link>
          </div>

          {/* Animated Role Toggle */}
          <div className="grid grid-cols-2 gap-1.5 rounded-control border border-line bg-mist p-1">
            {(['farmer', 'admin'] as UserRole[]).map((r) => {
              const active = roleTab === r;
              return (
                <button
                  key={r}
                  type="button"
                  onClick={() => handleRoleSwitch(r)}
                  className={`relative rounded-control py-2 text-sm font-semibold capitalize transition-colors ${
                    active ? 'text-white' : 'text-muted hover:text-ink'
                  }`}
                >
                  {active && (
                    <motion.span
                      layoutId="auth-role-pill"
                      transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                      className="absolute inset-0 rounded-control bg-gradient-to-r from-leaf-700 to-leaf-600 shadow-sm"
                    />
                  )}
                  <span className="relative z-10">{r} login</span>
                </button>
              );
            })}
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="block text-xs font-semibold text-muted mb-1.5">
                Email or phone
              </label>
              <input
                type="text"
                required
                value={contact}
                onChange={(e) => setContact(e.target.value)}
                className="w-full rounded-control border border-line bg-paper px-3.5 py-2.5 text-sm text-ink"
                placeholder="name@fertileaf.ai"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-muted mb-1.5">
                Password
              </label>
              <input
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full rounded-control border border-line bg-paper px-3.5 py-2.5 text-sm text-ink"
              />
            </div>

            {error && (
              <div className="rounded-control border border-red-200 bg-danger-50 px-3.5 py-2.5 text-xs text-danger">
                {error}
              </div>
            )}

            <button
              type="submit"
              className="hover-sheen group w-full inline-flex items-center justify-center gap-2 rounded-control bg-gradient-to-r from-leaf-700 to-leaf-600 py-3 text-sm font-semibold text-white shadow-[0_12px_24px_-12px_rgba(21,97,60,0.6)] hover:shadow-[0_16px_30px_-12px_rgba(21,97,60,0.72)] transition-all"
            >
              <span>Sign in as {roleTab === 'admin' ? 'Admin' : 'Farmer'}</span>
              <ArrowRight className="h-4 w-4 transition-transform duration-300 group-hover:translate-x-0.5" />
            </button>
          </form>

          {/* Instant Demo Access Buttons */}
          <div className="border-t border-line pt-5 space-y-2.5">
            <div className="text-xs font-medium text-muted">Instant workspace preview</div>
            <div className="grid grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => handleDemoLogin('farmer')}
                className="harita-surface-hover group flex items-center justify-between rounded-control border border-line bg-mist px-3.5 py-2.5 text-left hover:border-leaf-600 hover:bg-leaf-50/50 transition-all"
              >
                <div>
                  <div className="text-xs font-semibold text-ink">Demo Farmer Login</div>
                  <div className="text-[11px] text-muted capitalize">
                    {demoFarmer ? `${demoFarmer.name} · ${demoFarmer.status}` : 'Farmer Demo'}
                  </div>
                </div>
                <UserCheck className="h-4 w-4 text-leaf-600 opacity-75 group-hover:opacity-100 transition-opacity" />
              </button>
              <button
                type="button"
                onClick={() => handleDemoLogin('admin')}
                className="harita-surface-hover group flex items-center justify-between rounded-control border border-line bg-mist px-3.5 py-2.5 text-left hover:border-leaf-600 hover:bg-leaf-50/50 transition-all"
              >
                <div>
                  <div className="text-xs font-semibold text-ink">Demo Admin Login</div>
                  <div className="text-[11px] text-muted">{demoAdmin?.name || 'Admin Demo'}</div>
                </div>
                <ShieldCheck className="h-4 w-4 text-leaf-600 opacity-75 group-hover:opacity-100 transition-opacity" />
              </button>
            </div>
          </div>
        </div>
      </PageReveal>
    </div>
  );
}

export function RegisterPage() {
  const navigate = useNavigate();
  const sysReduce = useReducedMotion();
  const appReduce = useAppStore((s) => s.reduceMotion);
  const reduce = Boolean(sysReduce || appReduce);
  const registerFarmer = useAppStore((s) => s.registerFarmer);

  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [name, setName] = useState('');
  const [contact, setContact] = useState('');
  const [location, setLocation] = useState('');
  const [language, setLanguage] = useState('EN');
  const [selectedCrops, setSelectedCrops] = useState<CropKey[]>(['rice', 'tomato']);
  const [plotName, setPlotName] = useState('Main Field');
  const [areaValue, setAreaValue] = useState(1.5);
  const [unit, setUnit] = useState<AreaUnit>('acre');
  const [consent, setConsent] = useState(false);

  const toggleCrop = (key: CropKey) => {
    setSelectedCrops((prev) =>
      prev.includes(key) ? prev.filter((c) => c !== key) : [...prev, key],
    );
  };

  const handleFinish = (e: React.FormEvent) => {
    e.preventDefault();
    if (!consent) {
      toast.error('Please accept the data storage & privacy summary to submit.');
      return;
    }
    registerFarmer({
      name: name || 'New Farmer',
      contact: contact || 'farmer@fertileaf.ai',
      location: location || 'Kerala',
      crops: selectedCrops,
      plotName,
      areaValue,
      unit,
      language,
    });
    toast.success('Registration submitted for admin approval');
    navigate('/pending');
  };

  const STEP_LABELS = ['Identity', 'Crops & Plot', 'Consent'];

  return (
    <div className="relative min-h-screen bg-mist flex items-center justify-center p-10 overflow-hidden">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-vein-grid opacity-75 [mask-image:radial-gradient(ellipse_70%_70%_at_50%_50%,black_30%,transparent_100%)]"
      />
      <PageReveal className="relative w-[760px] rounded-panel border border-line bg-paper p-10 shadow-[0_28px_64px_-24px_rgba(16,40,28,0.22)] space-y-7">
        <div className="flex items-center justify-between border-b border-line pb-5">
          <Link to="/" className="group flex items-center gap-2.5">
            <span className="flex h-9 w-9 items-center justify-center rounded-control border border-leaf-200 bg-leaf-50/70 p-1">
              <FertileafLogo size={26} glow className="animate-fertileaf-emblem" />
            </span>
            <span className="wordmark-breath text-xl font-semibold text-ink">Fertileaf AI</span>
          </Link>

          <div className="flex items-center gap-2">
            {STEP_LABELS.map((lbl, i) => {
              const sNum = i + 1;
              const active = step === sNum;
              const done = step > sNum;
              return (
                <div
                  key={lbl}
                  className={`inline-flex items-center gap-1.5 rounded-chip border px-3 py-1 text-[11px] font-semibold transition-all ${
                    active
                      ? 'border-leaf-600 bg-leaf-600 text-white'
                      : done
                        ? 'border-leaf-200 bg-leaf-50 text-leaf-700'
                        : 'border-line bg-mist text-muted opacity-65'
                  }`}
                >
                  <span className="tabular-nums">{done ? '✓' : sNum}</span>
                  <span>{lbl}</span>
                </div>
              );
            })}
          </div>
        </div>

        <h1 className="font-display text-3xl text-ink">Create farmer account</h1>

        <form onSubmit={handleFinish} className="space-y-6">
          <AnimatePresence mode="wait">
            {step === 1 && (
              <motion.div
                key="reg-step-1"
                initial={reduce ? false : { opacity: 0, x: 12 }}
                animate={{ opacity: 1, x: 0 }}
                exit={reduce ? undefined : { opacity: 0, x: -12 }}
                transition={{ duration: 0.2, ease: ease.out }}
                className="grid grid-cols-2 gap-4"
              >
                <div className="col-span-2">
                  <label className="block text-xs font-semibold text-muted mb-1.5">Full name</label>
                  <input
                    type="text"
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    className="w-full rounded-control border border-line px-3.5 py-2.5 text-sm"
                    placeholder="e.g., Lakshmi Devi"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-muted mb-1.5">Phone or email</label>
                  <input
                    type="text"
                    required
                    value={contact}
                    onChange={(e) => setContact(e.target.value)}
                    className="w-full rounded-control border border-line px-3.5 py-2.5 text-sm"
                    placeholder="+91 98... or email"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-muted mb-1.5">Village / District</label>
                  <input
                    type="text"
                    required
                    value={location}
                    onChange={(e) => setLocation(e.target.value)}
                    className="w-full rounded-control border border-line px-3.5 py-2.5 text-sm"
                    placeholder="Coimbatore, Tamil Nadu"
                  />
                </div>
                <div className="col-span-2">
                  <label className="block text-xs font-semibold text-muted mb-1.5">Preferred language</label>
                  <select
                    value={language}
                    onChange={(e) => setLanguage(e.target.value)}
                    className="w-full rounded-control border border-line bg-paper px-3.5 py-2.5 text-sm"
                  >
                    <option value="EN">English</option>
                    <option value="HI">Hindi (हिन्दी)</option>
                    <option value="ML">Malayalam (മലയാളം)</option>
                    <option value="TA">Tamil (தமிழ்)</option>
                    <option value="TE">Telugu (తెలుగు)</option>
                    <option value="KN">Kannada (ಕನ್ನಡ)</option>
                  </select>
                </div>
              </motion.div>
            )}

            {step === 2 && (
              <motion.div
                key="reg-step-2"
                initial={reduce ? false : { opacity: 0, x: 12 }}
                animate={{ opacity: 1, x: 0 }}
                exit={reduce ? undefined : { opacity: 0, x: -12 }}
                transition={{ duration: 0.2, ease: ease.out }}
                className="space-y-5"
              >
                <div>
                  <label className="block text-xs font-semibold text-muted mb-2">Main crops grown</label>
                  <div className="grid grid-cols-4 gap-2.5">
                    {CROP_LIST.map((crop) => {
                      const active = selectedCrops.includes(crop.key);
                      const hasSelection = selectedCrops.length > 0;
                      return (
                        <button
                          key={crop.key}
                          type="button"
                          onClick={() => toggleCrop(crop.key)}
                          className={`flex items-center justify-between rounded-control border px-3 py-2 text-xs font-semibold transition-all duration-200 ${
                            active
                              ? 'border-leaf-600 bg-leaf-600 text-white shadow-sm opacity-100 scale-[1.01]'
                              : hasSelection
                                ? 'border-line bg-paper text-muted opacity-60 hover:opacity-100 hover:text-ink'
                                : 'border-line bg-paper text-muted hover:text-ink'
                          }`}
                        >
                          <span>{crop.displayName}</span>
                          {active && <Check className="h-3.5 w-3.5" />}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="grid grid-cols-3 gap-4">
                  <div>
                    <label className="block text-xs font-semibold text-muted mb-1.5">Plot name</label>
                    <input
                      type="text"
                      value={plotName}
                      onChange={(e) => setPlotName(e.target.value)}
                      className="w-full rounded-control border border-line px-3 py-2 text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-muted mb-1.5">Area</label>
                    <input
                      type="number"
                      min={0.1}
                      step={0.1}
                      value={areaValue}
                      onChange={(e) => setAreaValue(Number(e.target.value))}
                      className="w-full rounded-control border border-line px-3 py-2 text-sm tabular-nums"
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
              </motion.div>
            )}

            {step === 3 && (
              <motion.div
                key="reg-step-3"
                initial={reduce ? false : { opacity: 0, x: 12 }}
                animate={{ opacity: 1, x: 0 }}
                exit={reduce ? undefined : { opacity: 0, x: -12 }}
                transition={{ duration: 0.2, ease: ease.out }}
                className="space-y-4"
              >
                <div className="rounded-card border border-line bg-mist p-5 text-sm text-muted space-y-2">
                  <div className="font-semibold text-ink">Plain-language privacy summary</div>
                  <p>
                    Uploaded leaf photos are stored with your scan record so you can inspect history and calculate fertilizer bags. Location EXIF data is not published. Admins can preview accounts in read-only mode (logged in the audit trail), and you can export or delete your data anytime from Profile.
                  </p>
                </div>
                <label className="flex items-start gap-3 text-sm text-ink cursor-pointer rounded-control border border-line bg-mist/40 p-3.5 hover:border-leaf-500 transition-colors">
                  <input
                    type="checkbox"
                    checked={consent}
                    onChange={(e) => setConsent(e.target.checked)}
                    className="mt-1 h-4 w-4 accent-leaf-600"
                  />
                  <span>I understand how my leaf photos and field plots are stored and consent to account creation.</span>
                </label>
              </motion.div>
            )}
          </AnimatePresence>

          <div className="flex items-center justify-between pt-2 border-t border-line">
            {step > 1 ? (
              <button
                type="button"
                onClick={() => setStep((s) => (s - 1) as 1 | 2 | 3)}
                className="rounded-control border border-line px-4 py-2 text-sm font-medium text-ink hover:border-leaf-600 transition-colors"
              >
                Back
              </button>
            ) : (
              <Link to="/login" className="text-sm text-muted hover:text-ink">
                Already registered? Sign in
              </Link>
            )}

            {step < 3 ? (
              <button
                type="button"
                onClick={() => setStep((s) => (s + 1) as 1 | 2 | 3)}
                className="hover-sheen rounded-control bg-gradient-to-r from-leaf-700 to-leaf-600 px-6 py-2.5 text-sm font-semibold text-white hover:shadow-md transition-all"
              >
                Continue
              </button>
            ) : (
              <button
                type="submit"
                className="hover-sheen rounded-control bg-gradient-to-r from-leaf-700 to-leaf-600 px-6 py-2.5 text-sm font-semibold text-white hover:shadow-md transition-all"
              >
                Submit registration
              </button>
            )}
          </div>
        </form>
      </PageReveal>
    </div>
  );
}

export function PendingApprovalPage() {
  const navigate = useNavigate();
  const logout = useAppStore((s) => s.logout);
  return (
    <div className="min-h-screen bg-mist flex items-center justify-center p-10">
      <div className="w-[540px] rounded-panel border border-line bg-paper p-10 text-center space-y-5 shadow-plate">
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-marigold-50 text-marigold-ink border border-amber-200">
          <Clock className="h-6 w-6" />
        </div>
        <h1 className="font-display text-3xl text-ink">Account waiting for approval</h1>
        <p className="text-sm text-muted leading-relaxed">
          Your account is waiting for approval. An administrator will review your registration and activate access shortly.
        </p>
        <div className="flex items-center justify-center gap-3 pt-2">
          <button
            type="button"
            onClick={() => {
              logout();
              navigate('/login');
            }}
            className="rounded-control border border-line px-5 py-2.5 text-sm font-semibold text-ink hover:border-leaf-600"
          >
            Back to sign in
          </button>
          <button
            type="button"
            onClick={() => navigate('/login?role=admin')}
            className="rounded-control bg-leaf-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-leaf-700"
          >
            Open Admin to approve
          </button>
        </div>
      </div>
    </div>
  );
}

export function SuspendedAccountPage() {
  const navigate = useNavigate();
  const logout = useAppStore((s) => s.logout);
  return (
    <div className="min-h-screen bg-mist flex items-center justify-center p-10">
      <div className="w-[540px] rounded-panel border border-line bg-paper p-10 text-center space-y-5 shadow-plate">
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-danger-50 text-danger border border-red-200">
          <ShieldAlert className="h-6 w-6" />
        </div>
        <h1 className="font-display text-3xl text-ink">Account suspended</h1>
        <p className="text-sm text-muted">
          This account has been suspended by an administrator. Contact your agronomy coordinator (`admin@fertileaf.ai`) to restore access.
        </p>
        <button
          type="button"
          onClick={() => {
            logout();
            navigate('/login');
          }}
          className="rounded-control border border-line px-5 py-2.5 text-sm font-semibold text-ink"
        >
          Return to sign in
        </button>
      </div>
    </div>
  );
}
