import React, { useState, useEffect, useMemo } from 'react';
import {
  BloodRequest,
  BloodGroup,
  Donor,
  Language,
} from '../../types';
import { isSeedDonorId, isSeedRequestId } from '../../data/mockDonors';
import { DISTRICTS } from '../../data/bangladeshGeo';
import {
  calculateRecoveryCountdown,
  getStoredDonationLogs,
  canDonorGiveToPatient,
  DonationIntervalType,
  formatRelativeRequestTime,
} from '../../utils/sosAlertEngine';
import {
  auth,
  onAuthStateChanged,
  recordCompletedDonationInFirestore,
  User as FirebaseUser,
} from '../../services/bloodSearchService';
import {
  Megaphone,
  ChevronRight,
  CheckCircle2,
  Droplet,
  Share2,
  MapPin,
  Search,
  Phone,
  Building2,
  UserPlus,
  MessageSquare,
  CalendarCheck,
  Clock,
  Stethoscope,
  FlaskConical,
  ShieldCheck,
  Zap,
  HeartPulse,
  Smartphone,
  Activity,
  FileText,
  AlertCircle,
} from 'lucide-react';
import type { CareSuiteTab } from '../ecosystem/EmergencyCareSuiteModal';

interface DonorHomeViewProps {
  donors?: Donor[];
  requests: BloodRequest[];
  lang: Language;
  ecoMode?: boolean;
  onToggleEcoMode?: () => void;
  onOpenSOSWizard: (context?: { bloodGroup?: BloodGroup; district?: string }) => void;
  onOpenRegister: (role?: 'USER' | 'ADMIN') => void;
  onSelectRequest: (req: BloodRequest) => void;
  onQuickDonate: (req: BloodRequest) => void;
  onNavigateTab: (tab: any) => void;
  onFocusMapLocation?: (locationId?: string) => void;
  onQuickSearchByGroup?: (group: BloodGroup | 'ALL', district?: string) => void;
  onOpenDirectory?: () => void;
  onOpenPoster?: () => void;
  onOpenThalassemia?: () => void;
  onOpenPlayStore?: () => void;
  onOpenCareSuite?: (tab?: CareSuiteTab) => void;
  onOpenChatWidget?: () => void;
  onOpenPrivacyPolicy?: () => void;
}

const ALL_BLOOD_GROUPS: BloodGroup[] = ['A+', 'B+', 'O+', 'AB+', 'A-', 'B-', 'O-', 'AB-'];

const DonorHomeViewInner: React.FC<DonorHomeViewProps> = ({
  donors = [],
  requests,
  lang,
  onOpenSOSWizard,
  onOpenRegister,
  onSelectRequest,
  onQuickDonate,
  onNavigateTab,
  onQuickSearchByGroup,
  onOpenDirectory,
  onOpenPoster,
  onOpenThalassemia,
  onOpenPlayStore,
  onOpenCareSuite,
  onOpenChatWidget,
  onOpenPrivacyPolicy,
}) => {
  const [rareOnlyFilter, setRareOnlyFilter] = useState(false);
  const [expressGroup, setExpressGroup] = useState<BloodGroup | 'ALL'>('ALL');
  const [expressDistrict, setExpressDistrict] = useState<string>('ALL');

  const totalReadyDonors = useMemo(
    () => donors.filter((d) => !isSeedDonorId(d.id) && d.available).length,
    [donors]
  );

  const [firebaseUser, setFirebaseUser] = useState<FirebaseUser | null>(auth.currentUser);
  const [currentUser, setCurrentUser] = useState<any>(() => {
    try {
      const saved = localStorage.getItem('bloodsearch_current_user');
      if (saved) return JSON.parse(saved);
    } catch {}
    return null;
  });

  const [clockTick, setClockTick] = useState(0);
  useEffect(() => {
    const id = window.setInterval(() => setClockTick((n) => n + 1), 30000);
    return () => window.clearInterval(id);
  }, []);

  useEffect(() => {
    const unsubAuth = onAuthStateChanged(auth, (u) => {
      setFirebaseUser(u);
    });
    const handleUserUpdate = () => {
      try {
        const saved = localStorage.getItem('bloodsearch_current_user');
        setCurrentUser(saved ? JSON.parse(saved) : null);
      } catch {}
    };
    window.addEventListener('bloodsearch_user_changed', handleUserUpdate);
    window.addEventListener('storage', handleUserUpdate);
    return () => {
      unsubAuth();
      window.removeEventListener('bloodsearch_user_changed', handleUserUpdate);
      window.removeEventListener('storage', handleUserUpdate);
    };
  }, []);

  const isLoggedIn = Boolean(currentUser || firebaseUser);
  const displayGroup: BloodGroup = currentUser?.bloodGroup || 'B+';

  const activeRequestsAll = useMemo(
    () => requests.filter((r) => !isSeedRequestId(r.id) && r.status === 'ACTIVE'),
    [requests]
  );

  const compatibleRequestsForMeCount = useMemo(
    () => activeRequestsAll.filter((r) => canDonorGiveToPatient(displayGroup, r.bloodGroup)).length,
    [activeRequestsAll, displayGroup]
  );

  const smartGroupInsight = useMemo(() => {
    if (expressGroup === 'ALL') return null;
    if (expressGroup === 'O-') {
      return lang === 'bn'
        ? 'ইউনিভার্সাল রেড-সেল ডোনার — সব গ্রুপের রোগীকে জরুরি রক্ত দিতে পারেন'
        : 'Universal red-cell donor — safe emergency match for every blood group';
    }
    if (expressGroup === 'AB+') {
      return lang === 'bn'
        ? 'ইউনিভার্সাল রিসিপিয়েন্ট — সব গ্রুপের রক্ত নিতে পারেন · জরুরি প্লাজমা ডোনার'
        : 'Universal recipient · high-value plasma donor';
    }
    if (expressGroup === 'O+') {
      return lang === 'bn'
        ? 'সর্বাধিক চাহিদাসম্পন্ন গ্রুপ — সব পজিটিভ গ্রুপের রোগীকে রক্ত দিতে পারেন'
        : 'Most requested group — compatible with all Rh-positive patients';
    }
    if (expressGroup.endsWith('-')) {
      return lang === 'bn'
        ? 'বিরল নেগেটিভ গ্রুপ — সরাসরি ভেরিফাইড ডোনার ম্যাচিং সক্রিয়'
        : 'Rare Rh-negative group — priority verified donor matching active';
    }
    return lang === 'bn'
      ? `${expressGroup} স্মার্ট ম্যাচিং ও সরাসরি কল/WhatsApp যোগাযোগ সক্রিয়`
      : `${expressGroup} smart matching & direct encrypted contact ready`;
  }, [expressGroup, lang]);

  const activeRequests = useMemo(() => {
    const filtered = rareOnlyFilter
      ? activeRequestsAll.filter((r) => r.bloodGroup.endsWith('-'))
      : activeRequestsAll;
    return filtered.slice(0, 4);
  }, [activeRequestsAll, rareOnlyFilter]);

  const [recoveryMode, setRecoveryMode] = useState<DonationIntervalType>(() => {
    const logs = getStoredDonationLogs();
    return currentUser?.lastDonationType || logs[0]?.type || 'WHOLE_BLOOD';
  });
  const [showLogDrawer, setShowLogDrawer] = useState(false);
  const [logDateInput, setLogDateInput] = useState(() => new Date().toISOString().slice(0, 10));
  const [logHospitalInput, setLogHospitalInput] = useState('');
  const [isSavingDonation, setIsSavingDonation] = useState(false);

  const recovery = useMemo(() => {
    void clockTick;
    const logs = getStoredDonationLogs();
    const lastIso = currentUser?.lastDonationDate || logs[0]?.date || '';
    return calculateRecoveryCountdown(lastIso, recoveryMode, lang);
  }, [currentUser, recoveryMode, lang, clockTick]);

  const [showReadinessCheck, setShowReadinessCheck] = useState(false);
  const [showCrossMatchGuide, setShowCrossMatchGuide] = useState(false);
  const [readinessChecks, setReadinessChecks] = useState({
    slept6Hrs: true,
    ateMeal: true,
    hydrated: true,
    noAntibiotics7d: true,
  });
  const readinessAllGood = Object.values(readinessChecks).every(Boolean);

  const [homeNotice, setHomeNotice] = useState<string | null>(null);
  const showTempNotice = (msg: string) => {
    setHomeNotice(msg);
    setTimeout(() => setHomeNotice(null), 3800);
  };

  const handleRecordDonationSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSavingDonation) return;
    setIsSavingDonation(true);
    try {
      const res = await recordCompletedDonationInFirestore({
        donationDate: logDateInput,
        donationType: recoveryMode,
        hospitalName:
          logHospitalInput.trim() ||
          (lang === 'bn' ? 'রক্ত সঞ্চালন কেন্দ্র' : 'Hospital Blood Unit'),
      });
      setShowLogDrawer(false);
      setLogHospitalInput('');
      showTempNotice(
        lang === 'bn'
          ? `রক্তদান লগ সম্পন্ন। মোট রক্তদান: ${res.totalDonations} বার। আপনার ${
              recoveryMode === 'PLATELET' ? '১৪ দিনের প্লাটিলেট' : '৯০ দিনের'
            } রিকভারি টাইমার চালু হয়েছে।`
          : `Donation recorded (${res.totalDonations} total). Recovery timer started.`
      );
    } finally {
      setIsSavingDonation(false);
    }
  };

  return (
    <div className="space-y-5 max-w-6xl mx-auto text-left pb-10">
      {homeNotice && (
        <div className="p-3.5 rounded-xl bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-800/80 text-emerald-900 dark:text-emerald-200 text-xs font-semibold">
          {homeNotice}
        </div>
      )}

      {/* 1. CLASSIC SOFT-TONED WELCOME HERO BANNER */}
      <section
        aria-label={lang === 'bn' ? 'স্বাগতম ও জরুরি রক্তের নেটওয়ার্ক' : 'Welcome & Emergency Blood Network'}
        className="hero-brand-surface rounded-3xl p-4 sm:p-7 space-y-3.5 sm:space-y-5"
      >
        <div className="flex flex-col md:flex-row md:items-start justify-between gap-4">
          <div className="space-y-2 max-w-2xl">
            <div className="inline-flex items-center gap-1.5 text-[11px] font-bold text-rose-700 dark:text-rose-300">
              <ShieldCheck className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
              <span>
                {lang === 'bn'
                  ? 'বাংলাদেশের ৬৪ জেলায় বিশ্বস্ত রক্তদাতা ও জরুরি SOS নেটওয়ার্ক'
                  : 'Trusted 64-District Verified Blood Donor & SOS Network'}
              </span>
            </div>

            <h1 className="text-xl sm:text-2xl font-black text-slate-900 dark:text-white tracking-tight leading-snug text-balance">
              {lang === 'bn'
                ? 'রক্ত খুঁজুন দ্রুত, জীবন বাঁচান বিনামূল্যে'
                : 'Find Free Volunteer Blood Donors Quickly'}
            </h1>

            <p className="text-xs sm:text-sm text-slate-700 dark:text-slate-300 leading-relaxed">
              {lang === 'bn'
                ? 'জরুরি চিকিৎসা, অস্ত্রোপচার বা অসহায় রোগীর জন্য বাংলাদেশের ৬৪ জেলায় স্বেচ্ছাসেবী রক্তদাতা খুঁজে পাওয়া সহজ করতে এই উন্মুক্ত প্ল্যাটফর্ম তৈরি। সরাসরি রক্তদাতার সাথে যোগাযোগ করুন বা জরুরি SOS আবেদন পোস্ট করুন — সম্পূর্ণ বিনামূল্যে।'
                : 'Built to help critical patients and families across all 64 districts of Bangladesh reach verified volunteer blood donors quickly and free of charge. Search nearby donors, publish urgent SOS requests, and coordinate hospital support directly.'}
            </p>

            <div className="p-2.5 rounded-xl bg-white/80 dark:bg-slate-900/70 border border-rose-200/80 dark:border-rose-900/50 text-[11px] text-slate-700 dark:text-slate-300 leading-relaxed flex items-start gap-2">
              <AlertCircle className="w-3.5 h-3.5 text-rose-600 dark:text-rose-400 shrink-0 mt-0.5" />
              <span>
                {lang === 'bn'
                  ? 'জরুরি ঘোষণা: BloodSearch শুধুমাত্র রক্তদাতা ও রোগীর পরিবারের মধ্যে সংযোগ স্থাপনকারী একটি স্বেচ্ছাসেবী মাধ্যম; আমরা সরাসরি রক্ত সংগ্রহ, সংরক্ষণ বা সরবরাহ করি না।'
                  : 'Platform Notice: BloodSearch acts strictly as a free voluntary connector between patients and donors; we do not collect, store, or supply blood.'}
              </span>
            </div>
          </div>

          {onOpenPlayStore && (
            <button
              type="button"
              onClick={onOpenPlayStore}
              className="self-start min-h-[38px] px-3.5 py-2 rounded-xl btn-surface text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0"
            >
              <Smartphone className="w-3.5 h-3.5 text-rose-600 dark:text-rose-400 shrink-0" />
              <span>{lang === 'bn' ? 'অ্যান্ড্রয়েড অ্যাপ ও ইনস্টল' : 'Android App / Store'}</span>
            </button>
          )}
        </div>

        {/* Classic Action CTA Row */}
        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => onOpenSOSWizard()}
            className="min-h-[44px] px-5 py-2.5 rounded-xl btn-crimson text-xs font-black inline-flex items-center gap-2 cursor-pointer whitespace-nowrap"
          >
            <Megaphone className="w-4 h-4 shrink-0" />
            <span>{lang === 'bn' ? 'জরুরি রক্ত চাই (SOS)' : 'Request Blood (SOS)'}</span>
          </button>

          <button
            type="button"
            onClick={() => {
              if (onQuickSearchByGroup) onQuickSearchByGroup(expressGroup, expressDistrict);
              else onNavigateTab('search');
            }}
            className="min-h-[44px] px-4 py-2.5 rounded-xl btn-soft-rose text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
          >
            <Search className="w-4 h-4 shrink-0" />
            <span>{lang === 'bn' ? 'রক্তদাতা খুঁজুন' : 'Find Donors'}</span>
          </button>

          <button
            type="button"
            onClick={() => onOpenRegister('USER')}
            className="min-h-[44px] px-4 py-2.5 rounded-xl btn-surface text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
          >
            <UserPlus className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
            <span>
              {isLoggedIn
                ? lang === 'bn'
                  ? 'প্রোফাইল আপডেট'
                  : 'Update Profile'
                : lang === 'bn'
                ? 'রক্তদাতা নিবন্ধন'
                : 'Become a Donor'}
            </span>
          </button>
        </div>

        {/* Clean 4-Metric Soft Status Strip */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 pt-1">
          <button
            type="button"
            onClick={() => {
              if (onQuickSearchByGroup) onQuickSearchByGroup('ALL', 'ALL');
              else onNavigateTab('search');
            }}
            className="p-3.5 rounded-2xl bg-white/95 dark:bg-[#192232] border border-rose-200/75 dark:border-slate-800 hover:border-rose-300 dark:hover:border-rose-700/60 text-left cursor-pointer transition-colors shadow-2xs"
          >
            <div className="flex items-center justify-between gap-1">
              <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 truncate">
                {lang === 'bn' ? 'প্রস্তুত রক্তদাতা' : 'Ready Donors'}
              </span>
              <span className="w-2 h-2 rounded-full bg-rose-500 shrink-0" />
            </div>
            <div className="text-xl font-black text-slate-900 dark:text-white font-mono tabular-nums mt-0.5">
              {totalReadyDonors}
            </div>
            <div className="text-[11px] font-bold text-rose-600 dark:text-rose-400 mt-0.5 inline-flex items-center gap-0.5">
              <span>{lang === 'bn' ? 'ডিরেক্টরি' : 'Browse'}</span>
              <ChevronRight className="w-3 h-3" />
            </div>
          </button>

          <button
            type="button"
            onClick={() => onNavigateTab('requests')}
            className="p-3.5 rounded-2xl bg-rose-50/85 dark:bg-[#192232] border border-rose-200/80 dark:border-slate-800 hover:border-rose-300 dark:hover:border-rose-700/60 text-left cursor-pointer transition-colors shadow-2xs"
          >
            <div className="flex items-center justify-between gap-1">
              <span className="text-[11px] font-semibold text-rose-700 dark:text-slate-400 truncate">
                {lang === 'bn' ? 'সক্রিয় SOS আবেদন' : 'Active SOS'}
              </span>
              <span className="w-2 h-2 rounded-full bg-rose-600 shrink-0" />
            </div>
            <div className="text-xl font-black text-slate-900 dark:text-white font-mono tabular-nums mt-0.5">
              {activeRequestsAll.length}
            </div>
            <div className="text-[11px] font-bold text-rose-600 dark:text-rose-400 mt-0.5 inline-flex items-center gap-0.5">
              <span>{lang === 'bn' ? 'তালিকা দেখুন' : 'View All'}</span>
              <ChevronRight className="w-3 h-3" />
            </div>
          </button>

          <button
            type="button"
            onClick={() => onNavigateTab('map')}
            className="p-3.5 rounded-2xl bg-sky-50/85 dark:bg-[#192232] border border-sky-200/80 dark:border-slate-800 hover:border-sky-300 dark:hover:border-slate-700 text-left cursor-pointer transition-colors shadow-2xs"
          >
            <div className="flex items-center justify-between gap-1">
              <span className="text-[11px] font-semibold text-sky-800 dark:text-slate-400 truncate">
                {isLoggedIn
                  ? lang === 'bn'
                    ? `${displayGroup} ম্যাচিং`
                    : `${displayGroup} Matches`
                  : lang === 'bn'
                  ? '৬৪ জেলা নেটওয়ার্ক'
                  : '64-District Map'}
              </span>
              <span className="w-2 h-2 rounded-full bg-sky-500 shrink-0" />
            </div>
            <div className="text-xl font-black text-slate-900 dark:text-white font-mono tabular-nums mt-0.5">
              {isLoggedIn ? compatibleRequestsForMeCount : '24/7'}
            </div>
            <div className="text-[11px] font-bold text-sky-700 dark:text-sky-400 mt-0.5 inline-flex items-center gap-0.5">
              <span>{lang === 'bn' ? 'লাইভ ম্যাপ' : 'Open Map'}</span>
              <ChevronRight className="w-3 h-3" />
            </div>
          </button>

          <button
            type="button"
            onClick={() => onNavigateTab('eligibility')}
            className="p-3.5 rounded-2xl bg-emerald-50/85 dark:bg-[#192232] border border-emerald-200/80 dark:border-slate-800 hover:border-emerald-300 dark:hover:border-emerald-700/60 text-left cursor-pointer transition-colors shadow-2xs"
          >
            <div className="flex items-center justify-between gap-1">
              <span className="text-[11px] font-semibold text-emerald-800 dark:text-slate-400 truncate">
                {lang === 'bn' ? 'রক্তদানের স্ট্যাটাস' : 'Donation Status'}
              </span>
              <span className="w-2 h-2 rounded-full bg-emerald-500 shrink-0" />
            </div>
            <div className="text-sm sm:text-base font-black text-slate-900 dark:text-white mt-1 truncate">
              {recovery.isEligible
                ? lang === 'bn'
                  ? 'প্রস্তুত আছেন'
                  : 'Eligible Now'
                : lang === 'bn'
                ? `${recovery.remainingDays} দিন বাকি`
                : `${recovery.remainingDays}d Left`}
            </div>
            <div className="text-[11px] font-bold text-emerald-700 dark:text-emerald-400 mt-0.5 inline-flex items-center gap-0.5">
              <span>{lang === 'bn' ? 'যোগ্যতা যাচাই' : 'Check Quiz'}</span>
              <ChevronRight className="w-3 h-3" />
            </div>
          </button>
        </div>
      </section>

      {/* 2. QUICK BLOOD GROUP & DISTRICT FINDER */}
      <section
        aria-label={lang === 'bn' ? 'রক্তের গ্রুপ নির্বাচন' : 'Select Blood Group'}
        className="surface-card rounded-2xl p-4 sm:p-6 space-y-4"
      >
        <div className="flex flex-wrap items-center justify-between gap-2.5">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-rose-50 dark:bg-rose-950/60 border border-rose-200/80 dark:border-rose-900/70 text-rose-600 dark:text-rose-400 flex items-center justify-center shrink-0">
              <Droplet className="w-4 h-4 fill-current" />
            </div>
            <div className="min-w-0">
              <h2 className="text-base sm:text-lg font-black text-slate-900 dark:text-white tracking-tight leading-snug">
                {lang === 'bn' ? 'রক্তের গ্রুপ নির্বাচন করুন' : 'Select Blood Group Needed'}
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {lang === 'bn'
                  ? 'গ্রুপ ও জেলা বেছে নিয়ে সরাসরি প্রস্তুত রক্তদাতার সাথে যোগাযোগ করুন'
                  : 'Choose a blood group & district to connect directly with verified donors'}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => setRareOnlyFilter((v) => !v)}
            className={`min-h-[34px] px-3 py-1 rounded-lg text-xs font-bold border cursor-pointer transition-colors whitespace-nowrap ${
              rareOnlyFilter
                ? 'btn-crimson'
                : 'btn-surface'
            }`}
          >
            {lang === 'bn' ? 'নেগেটিভ (Rare) গ্রুপ' : 'Rare (-) Only'}
          </button>
        </div>

        {/* Soft-Tinted Responsive Blood Group Grid (Zero horizontal clipping on 390px mobile) */}
        <div
          className="grid grid-cols-3 sm:flex sm:flex-wrap items-center gap-2"
          role="group"
          aria-label={lang === 'bn' ? 'রক্তের গ্রুপ বাছাই' : 'Blood Group Filter'}
        >
          <button
            type="button"
            onClick={() => setExpressGroup('ALL')}
            className={`min-h-[44px] px-3.5 py-2 rounded-xl text-xs font-black cursor-pointer whitespace-nowrap transition-colors ${
              expressGroup === 'ALL' ? 'btn-crimson' : 'btn-surface'
            }`}
          >
            {lang === 'bn' ? 'সব গ্রুপ' : 'All'}
          </button>
          {ALL_BLOOD_GROUPS.map((grp) => {
            const selected = expressGroup === grp;
            return (
              <button
                key={grp}
                type="button"
                onClick={() => setExpressGroup(grp)}
                className={`min-h-[44px] sm:min-w-[56px] px-3 py-2 rounded-xl text-xs font-black cursor-pointer whitespace-nowrap transition-colors ${
                  selected ? 'btn-crimson' : 'btn-surface'
                }`}
              >
                {grp}
              </button>
            );
          })}
        </div>

        {smartGroupInsight && (
          <div className="flex items-center gap-1.5 text-xs font-semibold text-emerald-700 dark:text-emerald-400">
            <Zap className="w-3.5 h-3.5 shrink-0" />
            <span>{smartGroupInsight}</span>
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5 pt-0.5">
          <div className="sm:col-span-5">
            <select
              id="home-express-district"
              name="expressDistrict"
              value={expressDistrict}
              onChange={(e) => setExpressDistrict(e.target.value)}
              aria-label="Express District Selector"
              className="w-full h-12 px-3 text-xs font-bold rounded-xl bg-slate-50 dark:bg-slate-900 text-slate-900 dark:text-white border border-slate-300 dark:border-slate-700 focus:outline-none focus:ring-2 focus:ring-rose-400 cursor-pointer"
            >
              <option value="ALL">
                {lang === 'bn' ? 'সকল জেলা (সমগ্র বাংলাদেশ)' : 'All 64 Districts'}
              </option>
              {DISTRICTS.map((d) => (
                <option key={d.id} value={d.id}>
                  {lang === 'bn' ? d.nameBn : d.nameEn}
                </option>
              ))}
            </select>
          </div>

          <button
            type="button"
            onClick={() => {
              if (onQuickSearchByGroup) {
                onQuickSearchByGroup(expressGroup, expressDistrict);
              } else {
                onNavigateTab('search');
              }
            }}
            className="sm:col-span-4 min-h-[48px] px-4 py-2.5 rounded-xl btn-crimson font-black text-xs flex items-center justify-center gap-2 cursor-pointer whitespace-nowrap shrink-0"
          >
            <Search className="w-4 h-4 shrink-0" />
            <span>
              {expressGroup === 'ALL'
                ? lang === 'bn'
                  ? 'সব ডোনার খুঁজুন'
                  : 'Find All Donors'
                : lang === 'bn'
                  ? `${expressGroup} ডোনার খুঁজুন`
                  : `Find ${expressGroup} Donors`}
            </span>
          </button>

          <button
            type="button"
            onClick={() =>
              onOpenSOSWizard({
                bloodGroup: expressGroup !== 'ALL' ? expressGroup : undefined,
                district: expressDistrict !== 'ALL' ? expressDistrict : undefined,
              })
            }
            className="sm:col-span-3 min-h-[48px] px-3.5 py-2.5 rounded-xl btn-soft-rose font-extrabold text-xs flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0"
          >
            <Megaphone className="w-3.5 h-3.5 shrink-0" />
            <span>{lang === 'bn' ? 'জরুরি SOS' : 'Post SOS'}</span>
          </button>
        </div>
      </section>

      {/* 3. ACTIVE EMERGENCY BLOOD REQUESTS */}
      <section className="surface-card rounded-2xl p-4 sm:p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-rose-50 dark:bg-rose-950/60 border border-rose-200/80 dark:border-rose-900/70 text-rose-600 dark:text-rose-400 flex items-center justify-center shrink-0">
              <Megaphone className="w-4 h-4" />
            </div>
            <div>
              <h2 className="text-base font-black text-slate-900 dark:text-white tracking-tight">
                {lang === 'bn' ? 'সক্রিয় জরুরি রক্তের আবেদনসমূহ' : 'Active Emergency Blood Requests'}
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {lang === 'bn'
                  ? 'রিয়েল-টাইম যাচাইকৃত জরুরি রক্তের চাহিদা'
                  : 'Real-time verified urgent blood requests'}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setRareOnlyFilter(!rareOnlyFilter)}
              className={`min-h-[36px] px-3 py-1.5 rounded-lg text-xs font-bold cursor-pointer transition-colors border whitespace-nowrap ${
                rareOnlyFilter ? 'btn-crimson' : 'btn-surface'
              }`}
            >
              {lang === 'bn' ? 'নেগেটিভ গ্রুপ' : 'Negative Only'}
            </button>
            <button
              type="button"
              onClick={() => onNavigateTab('requests')}
              className="min-h-[36px] px-3.5 py-1.5 rounded-lg text-xs font-bold btn-soft-rose cursor-pointer whitespace-nowrap"
            >
              {lang === 'bn' ? 'সব দেখুন →' : 'See All →'}
            </button>
          </div>
        </div>

        <div className="space-y-2.5">
          {activeRequests.length === 0 ? (
            <div className="p-6 rounded-xl bg-slate-50/90 dark:bg-slate-900/50 border border-slate-200/80 dark:border-slate-800 text-center space-y-3">
              <div className="w-10 h-10 rounded-xl bg-rose-50 dark:bg-rose-950/50 text-rose-600 dark:text-rose-400 flex items-center justify-center mx-auto">
                <Droplet className="w-5 h-5" />
              </div>
              <div className="space-y-1">
                <p className="text-sm font-bold text-slate-900 dark:text-white">
                  {rareOnlyFilter
                    ? lang === 'bn'
                      ? 'এই মুহূর্তে কোনো নেগেটিভ গ্রুপের সক্রিয় আবেদন নেই'
                      : 'No active negative blood group requests right now'
                    : lang === 'bn'
                    ? 'এই মুহূর্তে কোনো সক্রিয় জরুরি রক্তের আবেদন নেই'
                    : 'No active emergency blood requests right now'}
                </p>
                <p className="text-xs text-slate-500 dark:text-slate-400 max-w-md mx-auto">
                  {lang === 'bn'
                    ? 'কারো জরুরি রক্তের প্রয়োজন হলে নিচের বাটনে ক্লিক করে আবেদন পোস্ট করুন — নিকটস্থ প্রস্তুত ডোনাররা সাথে সাথে অ্যালার্ট পাবেন।'
                    : 'Need blood urgently? Post a verified request below to alert matching donors immediately.'}
                </p>
              </div>
              <div className="flex items-center justify-center gap-2.5 flex-wrap pt-1">
                {rareOnlyFilter && (
                  <button
                    type="button"
                    onClick={() => setRareOnlyFilter(false)}
                    className="min-h-[42px] px-4 py-2 rounded-xl btn-surface text-xs font-semibold cursor-pointer whitespace-nowrap"
                  >
                    {lang === 'bn' ? 'সকল গ্রুপ দেখুন' : 'Show All Groups'}
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => onOpenSOSWizard()}
                  className="min-h-[42px] px-4 py-2 rounded-xl btn-crimson text-xs font-bold flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                >
                  <Megaphone className="w-3.5 h-3.5 shrink-0" />
                  <span>
                    {lang === 'bn' ? 'জরুরি রক্তের আবেদন পোস্ট করুন' : 'Post Blood Request'}
                  </span>
                </button>
              </div>
            </div>
          ) : (
            activeRequests.map((req) => {
              const isCompatibleForMe = canDonorGiveToPatient(displayGroup, req.bloodGroup);
              const isMyOwnRequest = Boolean(
                (firebaseUser?.uid && req.authorUid === firebaseUser.uid) ||
                  (!req.authorUid && req.id.startsWith('sos_'))
              );
              const liveTime = formatRelativeRequestTime(
                req.createdAtMs,
                req.createdAt,
                lang,
                Date.now() + clockTick * 0
              );
              return (
                <div
                  key={req.id}
                  className="bg-slate-50/75 dark:bg-slate-900/60 border border-slate-200/85 dark:border-slate-800 rounded-xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:border-rose-200 dark:hover:border-rose-900/70 transition-colors"
                >
                  <div className="flex items-start gap-3 min-w-0 flex-1">
                    <div className="w-12 h-12 rounded-xl btn-crimson flex flex-col items-center justify-center font-black text-base shrink-0">
                      <span>{req.bloodGroup}</span>
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2 flex-wrap">
                        <h3 className="font-bold text-sm text-slate-900 dark:text-white leading-snug">
                          {req.hospitalName}
                        </h3>
                        <span className="text-xs font-bold text-rose-700 dark:text-rose-400">
                          ·{' '}
                          {req.urgency === 'CRITICAL'
                            ? lang === 'bn'
                              ? 'অতি জরুরি'
                              : 'Critical'
                            : req.urgency === 'URGENT'
                            ? lang === 'bn'
                              ? 'জরুরি'
                              : 'Urgent'
                            : lang === 'bn'
                            ? 'নির্ধারিত'
                            : 'Scheduled'}
                        </span>
                        {isCompatibleForMe && !isMyOwnRequest && (
                          <span className="text-xs font-semibold text-emerald-700 dark:text-emerald-400">
                            · {lang === 'bn' ? 'আপনার গ্রুপ ম্যাচ করে' : 'Matches You'}
                          </span>
                        )}
                      </div>
                      <div className="flex items-center gap-2 text-xs text-slate-600 dark:text-slate-400 mt-1 flex-wrap tabular-nums">
                        <span className="flex items-center gap-1">
                          <MapPin className="w-3.5 h-3.5 text-rose-600 dark:text-rose-400 shrink-0" />
                          <span>{req.district}</span>
                        </span>
                        <span>·</span>
                        <span>{liveTime}</span>
                        <span>·</span>
                        <span className="font-semibold text-slate-800 dark:text-slate-200">
                          {Math.max(1, req.unitsNeeded - req.unitsCollected)}{' '}
                          {lang === 'bn' ? 'ব্যাগ প্রয়োজন' : 'bag(s) needed'}
                        </span>
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 self-end sm:self-auto shrink-0">
                    {isMyOwnRequest ? (
                      <button
                        type="button"
                        onClick={() => onNavigateTab('requests')}
                        className="min-h-[40px] px-4 py-2 btn-surface font-bold text-xs rounded-xl cursor-pointer whitespace-nowrap"
                      >
                        {lang === 'bn' ? 'আপনার আবেদন দেখুন' : 'Manage Request'}
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => onQuickDonate(req)}
                        className="min-h-[40px] px-4 py-2 btn-crimson font-bold text-xs rounded-xl cursor-pointer whitespace-nowrap"
                      >
                        {lang === 'bn' ? 'আমি রক্ত দেব' : 'Respond to Donate'}
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => onSelectRequest(req)}
                      className="min-h-[40px] w-10 rounded-xl btn-surface flex items-center justify-center cursor-pointer shrink-0"
                      title={lang === 'bn' ? 'শেয়ার করুন' : 'Share'}
                    >
                      <Share2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              );
            })
          )}
        </div>
      </section>

      {/* 4. FOUR STRUCTURED CORE WORKFLOW CARDS (Clear Feature Overview) */}
      <section
        aria-label={lang === 'bn' ? 'প্রধান সেবাসমূহ' : 'Core Features Overview'}
        className="surface-card rounded-2xl p-4 sm:p-5 space-y-3.5"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-base font-black text-slate-900 dark:text-white tracking-tight">
              {lang === 'bn' ? 'কিভাবে সাহায্য পাবেন (৪টি সহজ ধাপ)' : 'Core Features & Quick Actions'}
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {lang === 'bn'
                ? 'ডোনার খোঁজা, জরুরি রক্তের আবেদন, রক্তদাতা নিবন্ধন ও লাইভ অনুরোধ ব্যবস্থাপনা'
                : 'Search donors, dispatch SOS alerts, register as a volunteer, or respond to patients'}
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigateTab('map')}
            className="min-h-[36px] px-3.5 py-1.5 btn-surface font-bold text-xs rounded-lg cursor-pointer whitespace-nowrap"
          >
            {lang === 'bn' ? 'লাইভ ম্যাপ দেখুন →' : 'Open Live Map →'}
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          <button
            type="button"
            onClick={() => {
              if (onQuickSearchByGroup) onQuickSearchByGroup(expressGroup, expressDistrict);
              else onNavigateTab('search');
            }}
            className="p-4 rounded-xl bg-rose-50/55 dark:bg-[#192232] border border-rose-200/80 dark:border-slate-800 hover:border-rose-300 dark:hover:border-rose-700/60 text-left flex flex-col justify-between gap-2.5 cursor-pointer transition-colors"
          >
            <div className="space-y-1.5">
              <div className="w-9 h-9 rounded-xl bg-rose-100/90 dark:bg-rose-500/15 border border-rose-200 dark:border-rose-500/25 text-rose-600 dark:text-rose-400 flex items-center justify-center">
                <Search className="w-4 h-4" />
              </div>
              <h3 className="text-sm font-black text-slate-900 dark:text-white">
                {lang === 'bn' ? '১. ডোনার খুঁজুন' : '1. Find Donors'}
              </h3>
              <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                {lang === 'bn'
                  ? 'গ্রুপ ও জেলা অনুযায়ী প্রস্তুত স্বেচ্ছাসেবী ডোনার খুঁজে সরাসরি কল বা মেসেজ করুন।'
                  : 'Filter available donors by blood group & district and contact them directly.'}
              </p>
            </div>
            <span className="text-xs font-bold text-rose-700 dark:text-rose-400 inline-flex items-center gap-1">
              <span>{lang === 'bn' ? 'ডোনার তালিকা' : 'Search Directory'}</span>
              <ChevronRight className="w-3.5 h-3.5" />
            </span>
          </button>

          <button
            type="button"
            onClick={() => onOpenSOSWizard()}
            className="p-4 rounded-xl bg-rose-50/80 dark:bg-[#192232] border border-rose-200/90 dark:border-slate-800 hover:border-rose-300 dark:hover:border-rose-700/60 text-left flex flex-col justify-between gap-2.5 cursor-pointer transition-colors"
          >
            <div className="space-y-1.5">
              <div className="w-9 h-9 rounded-xl bg-rose-100 dark:bg-rose-500/15 border border-rose-200 dark:border-rose-500/25 text-rose-600 dark:text-rose-400 flex items-center justify-center">
                <Megaphone className="w-4 h-4" />
              </div>
              <h3 className="text-sm font-black text-slate-900 dark:text-white">
                {lang === 'bn' ? '২. জরুরি রক্তের প্রয়োজন' : '2. Urgent Blood Needed'}
              </h3>
              <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                {lang === 'bn'
                  ? 'রোগীর গ্রুপ ও হাসপাতালের নাম দিয়ে দ্রুত SOS পোস্ট করুন এবং ম্যাচিং ডোনার খুঁজুন।'
                  : 'Publish a verified hospital SOS request to notify compatible nearby donors.'}
              </p>
            </div>
            <span className="text-xs font-bold text-rose-700 dark:text-rose-400 inline-flex items-center gap-1">
              <span>{lang === 'bn' ? 'SOS পোস্ট করুন' : 'Post SOS Request'}</span>
              <ChevronRight className="w-3.5 h-3.5" />
            </span>
          </button>

          <button
            type="button"
            onClick={() => onOpenRegister('USER')}
            className="p-4 rounded-xl bg-emerald-50/70 dark:bg-[#192232] border border-emerald-200/80 dark:border-slate-800 hover:border-emerald-300 dark:hover:border-emerald-700/60 text-left flex flex-col justify-between gap-2.5 cursor-pointer transition-colors"
          >
            <div className="space-y-1.5">
              <div className="w-9 h-9 rounded-xl bg-emerald-100 dark:bg-emerald-500/15 border border-emerald-200 dark:border-emerald-500/25 text-emerald-700 dark:text-emerald-400 flex items-center justify-center">
                <UserPlus className="w-4 h-4" />
              </div>
              <h3 className="text-sm font-black text-slate-900 dark:text-white">
                {lang === 'bn' ? '৩. রক্তদাতা হিসেবে নিবন্ধন' : '3. Become a Blood Donor'}
              </h3>
              <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                {lang === 'bn'
                  ? 'স্বেচ্ছায় রক্তদাতা হিসেবে নাম যুক্ত করুন — আপনার এলাকার জরুরি রোগীরা খুঁজে পাবেন।'
                  : 'Register your blood group & privacy controls so critical patients nearby can reach you.'}
              </p>
            </div>
            <span className="text-xs font-bold text-emerald-700 dark:text-emerald-400 inline-flex items-center gap-1">
              <span>{isLoggedIn ? (lang === 'bn' ? 'প্রোফাইল আপডেট' : 'Update Profile') : (lang === 'bn' ? 'নিবন্ধন করুন' : 'Register Now')}</span>
              <ChevronRight className="w-3.5 h-3.5" />
            </span>
          </button>

          <button
            type="button"
            onClick={() => onNavigateTab('requests')}
            className="p-4 rounded-xl bg-sky-50/75 dark:bg-[#192232] border border-sky-200/80 dark:border-slate-800 hover:border-sky-300 dark:hover:border-slate-700 text-left flex flex-col justify-between gap-2.5 cursor-pointer transition-colors"
          >
            <div className="space-y-1.5">
              <div className="w-9 h-9 rounded-xl bg-sky-100 dark:bg-sky-500/15 border border-sky-200 dark:border-sky-500/25 text-sky-700 dark:text-sky-400 flex items-center justify-center">
                <Droplet className="w-4 h-4" />
              </div>
              <h3 className="text-sm font-black text-slate-900 dark:text-white">
                {lang === 'bn' ? '৪. রক্তের অনুরোধ দেখুন' : '4. Live Blood Requests'}
              </h3>
              <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                {lang === 'bn'
                  ? 'হাসপাতালের সক্রিয় আবেদনগুলো দেখুন এবং সাধ্যমতো রক্তদানে সাড়া দিয়ে জীবন বাঁচান।'
                  : 'Browse active hospital requests across districts and volunteer to donate.'}
              </p>
            </div>
            <span className="text-xs font-bold text-sky-700 dark:text-sky-400 inline-flex items-center gap-1">
              <span>{lang === 'bn' ? 'সকল অনুরোধ দেখুন' : 'View Requests'}</span>
              <ChevronRight className="w-3.5 h-3.5" />
            </span>
          </button>
        </div>
      </section>

      {/* 5. 90-DAY WHOLE BLOOD & 14-DAY PLATELET READINESS TRACKER */}
      <div>
        <section className="surface-card rounded-2xl p-4 sm:p-5 flex flex-col justify-between space-y-3.5">
          <div className="space-y-3">
            <div className="space-y-2.5">
              <div className="flex items-center gap-2.5 min-w-0">
                <div
                  className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 border ${
                    recovery.isEligible
                      ? 'bg-emerald-50 dark:bg-emerald-950/50 border-emerald-200 dark:border-emerald-800 text-emerald-700 dark:text-emerald-400'
                      : 'bg-amber-50 dark:bg-amber-950/50 border-amber-200 dark:border-amber-800 text-amber-700 dark:text-amber-400'
                  }`}
                >
                  {recovery.isEligible ? (
                    <CheckCircle2 className="w-4 h-4" />
                  ) : (
                    <Clock className="w-4 h-4" />
                  )}
                </div>
                <div className="min-w-0 flex-1">
                  <h2 className="font-black text-sm text-slate-900 dark:text-white leading-snug">
                    {recovery.isEligible
                      ? lang === 'bn'
                        ? 'রক্তদানের জন্য প্রস্তুত'
                        : 'Eligible to Donate Today'
                      : lang === 'bn'
                      ? 'রক্তদান পরবর্তী রিকভারি বিশ্রাম'
                      : 'Post-Donation Recovery Active'}
                  </h2>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 truncate">
                    {lang === 'bn'
                      ? `সর্বশেষ: ${recovery.lastDonatedLabel} · পরবর্তী: ${recovery.nextEligibleDateLabel}`
                      : `Last: ${recovery.lastDonatedLabel} · Next: ${recovery.nextEligibleDateLabel}`}
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-1 p-1 rounded-lg bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-[11px] font-bold">
                <button
                  type="button"
                  onClick={() => setRecoveryMode('WHOLE_BLOOD')}
                  className={`px-2.5 py-1.5 rounded-md cursor-pointer transition-colors whitespace-nowrap ${
                    recoveryMode === 'WHOLE_BLOOD'
                      ? 'btn-crimson'
                      : 'text-slate-600 dark:text-slate-300 hover:bg-white/70 dark:hover:bg-slate-700'
                  }`}
                >
                  {lang === 'bn' ? 'পূর্ণ রক্ত (৯০ দিন)' : 'Whole (90d)'}
                </button>
                <button
                  type="button"
                  onClick={() => setRecoveryMode('PLATELET')}
                  className={`px-2.5 py-1.5 rounded-md cursor-pointer transition-colors whitespace-nowrap ${
                    recoveryMode === 'PLATELET'
                      ? 'btn-crimson'
                      : 'text-slate-600 dark:text-slate-300 hover:bg-white/70 dark:hover:bg-slate-700'
                  }`}
                >
                  {lang === 'bn' ? 'প্লাটিলেট (১৪ দিন)' : 'Platelet (14d)'}
                </button>
              </div>
            </div>

            {recovery.isEligible ? (
              <div className="space-y-2.5">
                <div className="p-3 rounded-xl bg-emerald-50/70 dark:bg-emerald-950/30 border border-emerald-200/80 dark:border-emerald-900/60 space-y-2">
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span className="font-bold text-slate-900 dark:text-white">
                      {recovery.daysSinceLast !== null
                        ? lang === 'bn'
                          ? 'রিকভারি বিরতি ১০০% সম্পন্ন'
                          : '100% Recovery Interval Complete'
                        : lang === 'bn'
                        ? 'বর্তমান স্ট্যাটাস: রক্তদানে প্রস্তুত'
                        : 'Current Status: Ready to Donate'}
                    </span>
                    <span className="font-mono font-bold text-[11px] text-emerald-700 dark:text-emerald-400 tabular-nums">
                      {recoveryMode === 'PLATELET'
                        ? lang === 'bn'
                          ? '১৪ দিনের চক্র'
                          : '14-Day Cycle'
                        : lang === 'bn'
                        ? '৯০ দিনের চক্র'
                        : '90-Day Cycle'}
                    </span>
                  </div>
                  <div className="w-full h-2 rounded-full bg-emerald-200/80 dark:bg-emerald-950 overflow-hidden">
                    <div className="h-full w-full bg-emerald-500" />
                  </div>
                </div>

                <div className="grid grid-cols-3 gap-2">
                  <div className="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-900/70 border border-slate-200 dark:border-slate-800">
                    <div className="text-[10px] font-semibold text-slate-500 dark:text-slate-400 truncate">
                      {lang === 'bn' ? 'নিরাপদ বিরতি' : 'Min. Interval'}
                    </div>
                    <div className="text-xs sm:text-sm font-black text-slate-900 dark:text-white font-mono tabular-nums mt-0.5">
                      {recovery.intervalDays} {lang === 'bn' ? 'দিন' : 'Days'}
                    </div>
                  </div>
                  <div className="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-900/70 border border-slate-200 dark:border-slate-800">
                    <div className="text-[10px] font-semibold text-slate-500 dark:text-slate-400 truncate">
                      {lang === 'bn' ? 'বয়স ও ওজন' : 'Age & Weight'}
                    </div>
                    <div className="text-xs sm:text-sm font-black text-slate-900 dark:text-white font-mono tabular-nums mt-0.5">
                      {lang === 'bn' ? '১৮–৬০ · ৫০+কেজি' : '18–60y · ≥50kg'}
                    </div>
                  </div>
                  <div className="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-900/70 border border-slate-200 dark:border-slate-800">
                    <div className="text-[10px] font-semibold text-slate-500 dark:text-slate-400 truncate">
                      {lang === 'bn' ? 'হিমোগ্লোবিন' : 'Hemoglobin'}
                    </div>
                    <div className="text-xs sm:text-sm font-black text-slate-900 dark:text-white font-mono tabular-nums mt-0.5">
                      ≥12.5 g/dL
                    </div>
                  </div>
                </div>

                <p className="text-[11px] text-slate-600 dark:text-slate-400 leading-relaxed">
                  {recovery.daysSinceLast !== null
                    ? lang === 'bn'
                      ? `সর্বশেষ রক্তদানের পর ${recovery.daysSinceLast} দিন অতিবাহিত হয়েছে। রক্ত দেওয়ার আগে ৬+ ঘণ্টা ঘুম ও হালকা খাবার নিশ্চিত করুন।`
                      : `${recovery.daysSinceLast} days since your last donation. Ensure 6+ hrs sleep and a meal before donating.`
                    : lang === 'bn'
                    ? 'সম্প্রতি রক্তদান করে থাকলে নিচের "রক্তদান লগ করুন" বাটনে তারিখ সংরক্ষণ করুন — পরবর্তী নিরাপদ তারিখ স্বয়ংক্রিয়ভাবে হিসাব হবে।'
                    : 'Donated recently? Tap "Log Donation" below to track your automatic 90-day or 14-day recovery schedule.'}
                </p>
              </div>
            ) : (
              <div className="space-y-2.5">
                <div className="p-3 rounded-xl bg-amber-50/80 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-900/60 space-y-2">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-bold text-amber-800 dark:text-amber-300">
                      {lang === 'bn' ? 'রিকভারি কাউন্টডাউন' : 'Recovery Countdown'}
                    </span>
                    <div className="font-mono font-bold text-slate-900 dark:text-white tabular-nums">
                      {String(recovery.remainingDays).padStart(2, '0')}d :{' '}
                      {String(recovery.remainingHours).padStart(2, '0')}h :{' '}
                      {String(recovery.remainingMinutes).padStart(2, '0')}m
                    </div>
                  </div>
                  <progress
                    value={recovery.progressPercent}
                    max={100}
                    className="w-full h-2 rounded-full overflow-hidden [&::-webkit-progress-bar]:bg-amber-200/70 [&::-webkit-progress-value]:bg-amber-500 [&::-moz-progress-bar]:bg-amber-500"
                  />
                </div>

                <div className="grid grid-cols-3 gap-2">
                  <div className="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-900/70 border border-slate-200 dark:border-slate-800">
                    <div className="text-[10px] font-semibold text-slate-500 dark:text-slate-400 truncate">
                      {lang === 'bn' ? 'সম্পন্ন দিন' : 'Completed'}
                    </div>
                    <div className="text-xs sm:text-sm font-black text-slate-900 dark:text-white font-mono tabular-nums mt-0.5">
                      {recovery.daysSinceLast ?? 0}/{recovery.intervalDays}d
                    </div>
                  </div>
                  <div className="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-900/70 border border-slate-200 dark:border-slate-800">
                    <div className="text-[10px] font-semibold text-slate-500 dark:text-slate-400 truncate">
                      {lang === 'bn' ? 'অগ্রগতি' : 'Recovered'}
                    </div>
                    <div className="text-xs sm:text-sm font-black text-amber-600 dark:text-amber-400 font-mono tabular-nums mt-0.5">
                      {recovery.progressPercent}%
                    </div>
                  </div>
                  <div className="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-900/70 border border-slate-200 dark:border-slate-800">
                    <div className="text-[10px] font-semibold text-slate-500 dark:text-slate-400 truncate">
                      {lang === 'bn' ? 'পরবর্তী তারিখ' : 'Next Date'}
                    </div>
                    <div className="text-xs font-bold text-slate-900 dark:text-white truncate mt-0.5 tabular-nums">
                      {recovery.nextEligibleDateLabel}
                    </div>
                  </div>
                </div>

                <p className="text-[11px] text-slate-600 dark:text-slate-400 leading-relaxed">
                  {lang === 'bn'
                    ? 'রিকভারি চলাকালীন আয়রনসমৃদ্ধ খাবার ও পর্যাপ্ত পানি পান করুন। জরুরি আবেদনে আপনি পরিবার বা পরিচিত ডোনার রেফার করতে পারেন।'
                    : 'Focus on hydration and iron-rich meals during recovery. You can still share SOS posts to help patients.'}
                </p>
              </div>
            )}
          </div>

          <div className="space-y-2.5">
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  setShowLogDrawer(!showLogDrawer);
                  setShowReadinessCheck(false);
                  setShowCrossMatchGuide(false);
                }}
                className="min-h-[40px] px-3.5 py-1.5 rounded-lg btn-crimson font-bold text-xs flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
              >
                <CalendarCheck className="w-3.5 h-3.5 shrink-0" />
                <span>{lang === 'bn' ? 'রক্তদান লগ করুন' : 'Log Donation'}</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setShowReadinessCheck(!showReadinessCheck);
                  setShowLogDrawer(false);
                  setShowCrossMatchGuide(false);
                }}
                className="min-h-[40px] px-3 py-1.5 rounded-lg btn-surface font-semibold text-xs flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
              >
                <Stethoscope className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
                <span>{lang === 'bn' ? 'পূর্ব-প্রস্তুতি চেক' : 'Readiness Check'}</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setShowCrossMatchGuide(!showCrossMatchGuide);
                  setShowLogDrawer(false);
                  setShowReadinessCheck(false);
                }}
                className="min-h-[40px] px-3 py-1.5 rounded-lg btn-surface font-semibold text-xs flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
              >
                <FlaskConical className="w-3.5 h-3.5 text-rose-600 dark:text-rose-400 shrink-0" />
                <span>{lang === 'bn' ? 'ক্রস-ম্যাচ গাইড' : 'Cross-Match Guide'}</span>
              </button>
            </div>

            {showLogDrawer && (
              <form
                onSubmit={handleRecordDonationSubmit}
                className="p-3 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 space-y-2.5 text-xs"
              >
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <div>
                    <label htmlFor="home-log-date" className="font-semibold text-[11px] text-slate-700 dark:text-slate-300 block mb-1">
                      {lang === 'bn' ? 'রক্তদানের তারিখ' : 'Donation Date'}
                    </label>
                    <input
                      id="home-log-date"
                      name="donationDate"
                      type="date"
                      value={logDateInput}
                      max={new Date().toISOString().slice(0, 10)}
                      onChange={(e) => setLogDateInput(e.target.value)}
                      className="w-full h-10 px-2.5 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 font-mono text-xs text-slate-900 dark:text-white"
                      required
                    />
                  </div>
                  <div>
                    <label htmlFor="home-log-hospital" className="font-semibold text-[11px] text-slate-700 dark:text-slate-300 block mb-1">
                      {lang === 'bn' ? 'হাসপাতাল / ব্লাড ব্যাংক' : 'Hospital / Blood Bank'}
                    </label>
                    <input
                      id="home-log-hospital"
                      name="donationHospital"
                      type="text"
                      value={logHospitalInput}
                      onChange={(e) => setLogHospitalInput(e.target.value)}
                      placeholder={lang === 'bn' ? 'যেমন: ঢাকা মেডিকেল' : 'e.g. DMCH'}
                      className="w-full h-10 px-2.5 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs text-slate-900 dark:text-white"
                    />
                  </div>
                </div>
                <div className="flex items-center justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setShowLogDrawer(false)}
                    className="min-h-[38px] px-3 py-1.5 rounded-lg btn-surface font-semibold cursor-pointer"
                  >
                    {lang === 'bn' ? 'বাতিল' : 'Cancel'}
                  </button>
                  <button
                    type="submit"
                    disabled={isSavingDonation}
                    className="min-h-[38px] px-3.5 py-1.5 rounded-lg btn-emerald font-bold cursor-pointer"
                  >
                    {isSavingDonation
                      ? lang === 'bn'
                        ? 'সেভ হচ্ছে...'
                        : 'Saving...'
                      : lang === 'bn'
                      ? 'ক্লাউডে সেভ করুন'
                      : 'Save & Start Timer'}
                  </button>
                </div>
              </form>
            )}

            {showReadinessCheck && (
              <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 space-y-2 text-xs">
                <div className="font-bold text-slate-900 dark:text-white">
                  {lang === 'bn'
                    ? 'রক্ত দিতে যাওয়ার আগে ৪টি জরুরি মেডিকেল চেক:'
                    : '4 Essential Checks Before Visiting the Blood Bank:'}
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                  {[
                    {
                      k: 'slept6Hrs' as const,
                      label: lang === 'bn' ? 'গত রাতে অন্তত ৬ ঘণ্টা ঘুম হয়েছে' : 'Slept 6+ hours last night',
                    },
                    {
                      k: 'ateMeal' as const,
                      label: lang === 'bn' ? 'খালি পেটে নই (হালকা খাবার খেয়েছি)' : 'Had a meal within 3 hours',
                    },
                    {
                      k: 'hydrated' as const,
                      label: lang === 'bn' ? 'পর্যাপ্ত পানি পান করেছি' : 'Hydrated before donating',
                    },
                    {
                      k: 'noAntibiotics7d' as const,
                      label: lang === 'bn' ? 'গত ৭ দিনে অ্যান্টিবায়োটিক সেবন করিনি' : 'No antibiotics in 7 days',
                    },
                  ].map((item) => (
                    <label
                      key={item.k}
                      className="p-2 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 flex items-center gap-2 cursor-pointer"
                    >
                      <input
                        name={`readiness_${item.k}`}
                        type="checkbox"
                        checked={readinessChecks[item.k]}
                        onChange={() =>
                          setReadinessChecks((prev) => ({ ...prev, [item.k]: !prev[item.k] }))
                        }
                        className="w-4 h-4 accent-emerald-600"
                      />
                      <span className="font-medium text-slate-800 dark:text-slate-200">
                        {item.label}
                      </span>
                    </label>
                  ))}
                </div>
                <div
                  className={`text-[11px] font-semibold ${
                    readinessAllGood
                      ? 'text-emerald-700 dark:text-emerald-400'
                      : 'text-amber-700 dark:text-amber-400'
                  }`}
                >
                  {readinessAllGood
                    ? lang === 'bn'
                      ? 'আপনি নিরাপদে রক্তদানের জন্য প্রস্তুত। রক্তদানের পর ১৫ মিনিট বিশ্রাম ও পানি পান করুন।'
                      : 'You are medically ready. Rest 15 mins & hydrate after donating.'
                    : lang === 'bn'
                    ? 'অনুগ্রহ করে উপরের সবগুলো শর্ত পূরণ করে তবেই রক্তদান করুন।'
                    : 'Please complete all 4 safety steps above before donating.'}
                </div>
              </div>
            )}

            {showCrossMatchGuide && (
              <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 space-y-2 text-xs">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <div className="p-2.5 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
                    <div className="font-bold text-rose-700 dark:text-rose-400">
                      Whole Blood / PRBC
                    </div>
                    <p className="text-[11px] text-slate-600 dark:text-slate-400 mt-0.5">
                      {lang === 'bn'
                        ? 'সার্জারি, রক্তক্ষরণ ও থ্যালাসেমিয়ায় ব্যবহৃত হয়। বিরতি: ৯০ দিন।'
                        : 'Trauma, surgery & thalassemia. Cooldown: 90 days.'}
                    </p>
                  </div>
                  <div className="p-2.5 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
                    <div className="font-bold text-emerald-700 dark:text-emerald-400">
                      SDP / RDP Platelet & 5-Test
                    </div>
                    <p className="text-[11px] text-slate-600 dark:text-slate-400 mt-0.5">
                      {lang === 'bn'
                        ? 'ডেঙ্গু ও ক্যান্সারে প্লাটিলেট বিরতি ১৪ দিন। HBV, HCV, HIV, Syphilis, Malaria টেস্ট আবশ্যক।'
                        : 'Platelet cooldown: 14 days. Verify mandatory 5-test lab screening.'}
                    </p>
                  </div>
                </div>
              </div>
            )}
          </div>
        </section>
      </div>

      {/* 5. ESSENTIAL BLOOD BANK, CARE TOOLS & MATCHING HELP */}
      <section className="surface-card rounded-2xl p-4 sm:p-5 space-y-3.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-base font-black text-slate-900 dark:text-white tracking-tight">
              {lang === 'bn'
                ? 'জরুরি ব্লাড ব্যাংক ও সরাসরি সহায়তা'
                : 'Essential Blood Bank & Care Tools'}
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {lang === 'bn'
                ? 'সরকারি ব্লাড ব্যাংক, সরাসরি চ্যাট, ম্যাচিং চার্ট ও স্বাস্থ্যসেবা'
                : 'Verified blood banks, live messaging, compatibility & care guides'}
            </p>
          </div>
          {onOpenPoster && (
            <button
              type="button"
              onClick={onOpenPoster}
              className="min-h-[34px] px-3 py-1 rounded-lg btn-surface text-xs font-bold cursor-pointer whitespace-nowrap"
            >
              {lang === 'bn' ? 'জরুরি পোস্টার তৈরি' : 'Create SOS Poster'}
            </button>
          )}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {[
            {
              label: lang === 'bn' ? '২৪/৭ ব্লাড ব্যাংক ও ৯৯৯ হটলাইন' : '24/7 Blood Banks & 999',
              sub:
                lang === 'bn'
                  ? 'সরকারি ও ভেরিফাইড ব্লাড ব্যাংকের সরাসরি নম্বর'
                  : 'Verified government & hospital blood bank numbers',
              icon: Building2,
              tint: 'bg-rose-50 dark:bg-rose-500/15 border-rose-200/80 dark:border-rose-500/20 text-rose-600 dark:text-rose-400',
              onClick: onOpenDirectory,
            },
            {
              label: lang === 'bn' ? 'রক্তের গ্রুপ ম্যাচিং চার্ট' : 'Blood Group Compatibility',
              sub:
                lang === 'bn'
                  ? 'কোন গ্রুপের মানুষ কাকে রক্ত দিতে ও নিতে পারবেন'
                  : 'Check who can safely donate to or receive from your group',
              icon: Droplet,
              tint: 'bg-rose-50 dark:bg-rose-500/15 border-rose-200/80 dark:border-rose-500/20 text-rose-600 dark:text-rose-400',
              onClick: () => onNavigateTab('compatibility'),
            },
            {
              label: lang === 'bn' ? 'সরাসরি ডোনার চ্যাট' : 'Direct Donor Messaging',
              sub:
                lang === 'bn'
                  ? 'রক্তদাতা ও রোগীর স্বজনের নিরাপদ লাইভ চ্যাট'
                  : 'Consent-gated secure chat & community help',
              icon: MessageSquare,
              tint: 'bg-emerald-50 dark:bg-emerald-500/15 border-emerald-200/80 dark:border-emerald-500/20 text-emerald-600 dark:text-emerald-400',
              onClick: () => (onOpenChatWidget ? onOpenChatWidget() : onNavigateTab('chat')),
            },
            {
              label: lang === 'bn' ? 'থ্যালাসেমিয়া কেয়ার' : 'Thalassemia Care Tracker',
              sub:
                lang === 'bn'
                  ? 'নিয়মিত রক্ত সঞ্চালন ও মাসিক ডোনার সমন্বয়'
                  : 'Track transfusion schedules & regular donor matching',
              icon: HeartPulse,
              tint: 'bg-sky-50 dark:bg-sky-500/15 border-sky-200/80 dark:border-sky-500/20 text-sky-600 dark:text-sky-400',
              onClick: () => (onOpenThalassemia ? onOpenThalassemia() : onNavigateTab('eligibility')),
            },
            {
              label: lang === 'bn' ? 'মাতৃত্ব ও জরুরি কেয়ার গাইড' : 'Emergency Care Suite',
              sub:
                lang === 'bn'
                  ? 'প্রসূতি জরুরি রক্ত ও অ্যাম্বুলেন্স সহায়তা'
                  : 'Maternity emergency planning & hospital coordination',
              icon: Activity,
              tint: 'bg-amber-50 dark:bg-amber-500/15 border-amber-200/80 dark:border-amber-500/20 text-amber-600 dark:text-amber-400',
              onClick: () => (onOpenCareSuite ? onOpenCareSuite('maternity') : onNavigateTab('badges')),
            },
            {
              label: lang === 'bn' ? 'ব্লাড অ্যাপ ও APK ডাউনলোড' : 'Android App & Store Guide',
              sub:
                lang === 'bn'
                  ? 'ফোনে অ্যাপ ইনস্টল ও অফলাইন SOS ব্যবহার'
                  : 'Install BloodSearch mobile app & APK setup',
              icon: Smartphone,
              tint: 'bg-slate-100 dark:bg-slate-800 border-slate-200/90 dark:border-slate-700 text-slate-700 dark:text-slate-300',
              onClick: onOpenPlayStore,
            },
          ].map((tool, idx) => {
            const Icon = tool.icon;
            return (
              <button
                key={idx}
                type="button"
                onClick={tool.onClick}
                className="min-h-[74px] p-4 rounded-xl bg-slate-50/90 dark:bg-[#192232] border border-slate-200/90 dark:border-slate-800 hover:border-rose-300 dark:hover:border-slate-600 transition-colors flex items-center gap-3 text-left cursor-pointer"
              >
                <div
                  className={`w-10 h-10 rounded-xl border flex items-center justify-center shrink-0 ${tool.tint}`}
                >
                  <Icon className="w-5 h-5" />
                </div>
                <div className="min-w-0 flex-1">
                  <div className="text-xs font-bold text-slate-900 dark:text-white leading-snug">
                    {tool.label}
                  </div>
                  <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 line-clamp-2">
                    {tool.sub}
                  </div>
                </div>
                <ChevronRight className="w-4 h-4 text-slate-400 shrink-0" />
              </button>
            );
          })}
        </div>

        {/* Calm Bottom National Helpline Strip */}
        <div className="pt-2 border-t border-slate-200/80 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2.5 text-xs">
          <span className="font-bold text-slate-700 dark:text-slate-200">
            {lang === 'bn' ? '২৪/৭ জাতীয় জরুরি হটলাইন:' : '24/7 National Helplines:'}{' '}
            <span className="font-mono font-black text-rose-700 dark:text-rose-400">999 · 16263</span>
          </span>
          <div className="flex items-center gap-2">
            <a
              href="tel:999"
              className="min-h-[36px] px-3 py-1 rounded-lg btn-surface text-xs font-bold inline-flex items-center gap-1.5"
            >
              <Phone className="w-3.5 h-3.5 text-rose-600 dark:text-rose-400 shrink-0" />
              <span>999</span>
            </a>
            <a
              href="tel:16263"
              className="min-h-[36px] px-3 py-1 rounded-lg btn-surface text-xs font-bold inline-flex items-center gap-1.5"
            >
              <Phone className="w-3.5 h-3.5 text-rose-600 dark:text-rose-400 shrink-0" />
              <span>16263</span>
            </a>
          </div>
        </div>
      </section>

      {/* 6. TRUST, SAFETY DISCLAIMER & PRIVACY POLICY FOOTER (Accessible Signed Out & In) */}
      <footer
        aria-label={lang === 'bn' ? 'নিরাপত্তা ও গোপনীয়তা তথ্য' : 'Trust, Privacy & Terms'}
        className="surface-card rounded-2xl p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs text-slate-600 dark:text-slate-300"
      >
        <div className="space-y-1 max-w-2xl">
          <div className="font-bold text-slate-900 dark:text-white">
            {lang === 'bn'
              ? 'স্বেচ্ছাসেবী ও বিনামূল্যে রক্তদান নীতিমালা'
              : '100% Free Voluntary Donation & Safety Charter'}
          </div>
          <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-relaxed">
            {lang === 'bn'
              ? 'রক্তদান সম্পূর্ণ বিনামূল্যে — কাউকে বিকাশ/নগদে টাকা পাঠাবেন না। হাসপাতালে ক্রস-ম্যাচ ও ৫টি স্ক্রিনিং টেস্ট নিশ্চিত করে রক্ত গ্রহণ করুন।'
              : 'Blood donation is always free — never send advance bKash/Nagad fees. Verify hospital cross-match and mandatory 5-test screening before transfusion.'}
          </p>
        </div>

        <div className="flex items-center gap-2 flex-wrap shrink-0">
          {onOpenPrivacyPolicy && (
            <>
              <button
                type="button"
                onClick={onOpenPrivacyPolicy}
                className="min-h-[38px] px-3.5 py-1.5 rounded-xl btn-surface text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
              >
                <ShieldCheck className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
                <span>{lang === 'bn' ? 'গোপনীয়তা নীতি' : 'Privacy Policy'}</span>
              </button>
              <button
                type="button"
                onClick={onOpenPrivacyPolicy}
                className="min-h-[38px] px-3.5 py-1.5 rounded-xl btn-surface text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
              >
                <FileText className="w-3.5 h-3.5 text-rose-600 dark:text-rose-400 shrink-0" />
                <span>{lang === 'bn' ? 'ব্যবহারের শর্তাবলি' : 'Terms of Service'}</span>
              </button>
            </>
          )}
        </div>
      </footer>
    </div>
  );
};

export const DonorHomeView = React.memo(DonorHomeViewInner);
