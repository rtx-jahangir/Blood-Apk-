import React, { useState } from 'react';
import { ActiveTab, Language } from '../../types';
import { BrandLogo } from '../BrandLogo';
import { useBrandConfig } from '../../config/brandConfig';
import { usePWAInstall } from '../../hooks/usePWAInstall';
import {
  ArrowLeft,
  Home,
  Search,
  Droplet,
  MapPin,
  MessageSquare,
  Sun,
  Moon,
  CheckCircle2,
  Menu,
  X,
  LogIn,
  LogOut,
  UserPlus,
  Download,
  Type,
  PlusCircle,
  Volume2,
  VolumeX,
  ShieldCheck,
  User as UserIcon,
  Leaf,
  CreditCard,
} from 'lucide-react';

interface MobileAppHeaderProps {
  activeTab: ActiveTab;
  setActiveTab: (tab: ActiveTab) => void;
  lang: Language;
  setLang: (lang: Language) => void;
  darkMode: boolean;
  setDarkMode: (dark: boolean) => void;
  onOpenSOSModal: () => void;
  onOpenAuthModal: () => void;
  onOpenRegisterModal: (role?: 'USER' | 'ADMIN') => void;
  onOpenFamilyModal: () => void;
  onOpenArchitectureModal?: () => void;
  onOpenSlideDeck?: () => void;
  onOpenPlayStoreModal?: () => void;
  onOpenCommercialModal?: () => void;
  isDeckMode: boolean;
  onExitDeckMode: () => void;
  liveUserLabel?: string | null;
  userRole?: 'USER' | 'ADMIN';
  onSignOut?: () => void;
  seniorMode?: boolean;
  setSeniorMode?: (enabled: boolean) => void;
  unreadSosCount?: number;
  unreadChatCount?: number;
  sosSoundEnabled?: boolean;
  onToggleSosSound?: () => void;
  ecoMode?: boolean;
  setEcoMode?: (enabled: boolean) => void;
  canGoBack?: boolean;
  onGoBack?: () => void;
  backTargetLabel?: string;
  onOpenChatWidget?: () => void;
  onOpenPrivacyPolicy?: () => void;
}

export const MobileAppHeader: React.FC<MobileAppHeaderProps> = ({
  activeTab,
  setActiveTab,
  lang,
  setLang,
  darkMode,
  setDarkMode,
  onOpenSOSModal,
  onOpenAuthModal,
  onOpenRegisterModal,
  onOpenPlayStoreModal,
  isDeckMode,
  onExitDeckMode,
  liveUserLabel,
  userRole = 'USER',
  onSignOut,
  seniorMode = false,
  setSeniorMode,
  unreadSosCount = 0,
  unreadChatCount = 0,
  sosSoundEnabled = true,
  onToggleSosSound,
  ecoMode = true,
  setEcoMode,
  canGoBack = false,
  onGoBack,
  backTargetLabel,
  onOpenChatWidget,
  onOpenPrivacyPolicy,
}) => {
  const brand = useBrandConfig();
  const { isInstallable, isInstalled, promptInstall } = usePWAInstall();
  const [menuOpen, setMenuOpen] = useState(false);

  const getScreenTitle = () => {
    if (isDeckMode) return lang === 'bn' ? 'প্রেজেন্টেশন ওভারভিউ' : 'Presentation Deck';
    switch (activeTab) {
      case 'onboarding':
      case 'search':
        return lang === 'bn' ? 'রক্তদাতা খুঁজুন' : 'Find Donors';
      case 'requests':
        return lang === 'bn' ? 'জরুরি রক্তের আবেদন' : 'Emergency Requests';
      case 'chat':
        return lang === 'bn' ? 'লাইভ মেসেজিং' : 'Live Chat';
      case 'badges':
        return lang === 'bn' ? 'ডোনার সম্মাননা' : 'Achievements';
      case 'profile':
        return lang === 'bn' ? 'আমার প্রোফাইল ও আইডি' : 'My Profile & ID';
      case 'map':
        return lang === 'bn' ? 'লাইভ জিপিএস ম্যাপ' : 'Live GPS Map';
      case 'admin':
        return lang === 'bn' ? 'অ্যাডমিন কন্ট্রোল প্যানেল' : 'Admin Control Panel';
      case 'compatibility':
        return lang === 'bn' ? 'রক্তের গ্রুপ সামঞ্জস্যতা' : 'Compatibility';
      case 'eligibility':
        return lang === 'bn' ? 'রক্তদানের যোগ্যতা যাচাই' : 'Eligibility Check';
      case 'security':
        return lang === 'bn' ? 'নিরাপত্তা লগ' : 'Security Audit';
      default:
        return brand.brandName;
    }
  };

  const showBackButton = Boolean(canGoBack || isDeckMode || activeTab !== 'home');

  const handleHeaderBack = () => {
    if (onGoBack) {
      onGoBack();
      return;
    }
    if (isDeckMode) onExitDeckMode();
    else setActiveTab('home');
  };

  // Cohesive clinical navigation links (single unified rose active accent, calm neutral surface)
  const desktopNavItems: Array<{
    id: ActiveTab;
    labelBn: string;
    labelEn: string;
    icon: React.ComponentType<{ className?: string }>;
    badge?: number;
  }> = [
    {
      id: 'home',
      labelBn: 'হোম',
      labelEn: 'Home',
      icon: Home,
    },
    {
      id: 'search',
      labelBn: 'ডোনার খুঁজুন',
      labelEn: 'Find Donors',
      icon: Search,
    },
    {
      id: 'requests',
      labelBn: 'জরুরি আবেদন',
      labelEn: 'Requests',
      icon: Droplet,
      badge: unreadSosCount > 0 ? unreadSosCount : undefined,
    },
    {
      id: 'map',
      labelBn: 'লাইভ ম্যাপ',
      labelEn: 'Live Map',
      icon: MapPin,
    },
    {
      id: 'chat',
      labelBn: 'চ্যাট',
      labelEn: 'Chat',
      icon: MessageSquare,
      badge: unreadChatCount > 0 ? unreadChatCount : undefined,
    },
    {
      id: 'profile',
      labelBn: 'স্মার্ট কার্ড',
      labelEn: 'Smart Card',
      icon: CreditCard,
    },
  ];

  const isAdminAccount = userRole === 'ADMIN';

  return (
    <header
      className={`sticky top-0 z-40 w-full border-b transition-colors ${
        ecoMode
          ? 'bg-[#fbfcfb] dark:bg-[#090f0c] border-slate-200 dark:border-slate-800'
          : 'bg-white/95 dark:bg-[#0b111c]/95 backdrop-blur-md border-slate-200/90 dark:border-slate-800/90 shadow-[0_2px_12px_-4px_rgba(15,23,42,0.05)]'
      }`}
    >
      <div className="h-[2px] w-full bg-rose-400/80 dark:bg-rose-500/80" />
      <div className="max-w-7xl mx-auto h-16 px-3.5 sm:px-6 flex items-center justify-between gap-3 lg:gap-4">
        {/* Zone 1: Brand Wordmark or Universal Back Button */}
        <div className="flex items-center gap-2 min-w-0 shrink-0">
          {showBackButton ? (
            <>
              <button
                type="button"
                onClick={handleHeaderBack}
                aria-label={
                  backTargetLabel
                    ? `${lang === 'bn' ? 'ফিরে যান' : 'Back'}: ${backTargetLabel}`
                    : lang === 'bn'
                    ? 'ফিরে যান'
                    : 'Go Back'
                }
                title={
                  backTargetLabel
                    ? `${lang === 'bn' ? 'ফিরে যান:' : 'Back to'} ${backTargetLabel}`
                    : lang === 'bn'
                    ? 'ফিরে যান'
                    : 'Go Back'
                }
                className="lg:hidden min-h-[42px] min-w-[42px] px-2.5 rounded-xl btn-surface inline-flex items-center justify-center gap-1.5 cursor-pointer shrink-0"
              >
                <ArrowLeft className="w-4.5 h-4.5 text-rose-600 dark:text-rose-400 shrink-0" />
              </button>
              <h1 className="lg:hidden font-bold text-base text-[#0b2239] dark:text-white truncate">
                {getScreenTitle()}
              </h1>
              <div className="hidden lg:flex items-center gap-2">
                <button
                  type="button"
                  onClick={handleHeaderBack}
                  className="min-h-[38px] px-3 py-1.5 rounded-xl btn-soft-rose text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0"
                  title={
                    backTargetLabel
                      ? `${lang === 'bn' ? 'ফিরে যান:' : 'Back to'} ${backTargetLabel}`
                      : lang === 'bn'
                      ? 'ফিরে যান'
                      : 'Go Back'
                  }
                >
                  <ArrowLeft className="w-3.5 h-3.5 shrink-0" />
                  <span>{lang === 'bn' ? 'ফিরে যান' : 'Back'}</span>
                </button>
                <div
                  onClick={() => setActiveTab('home')}
                  className="cursor-pointer select-none"
                  title={brand.brandName}
                >
                  <BrandLogo variant="lockup" size="sm" hideSubtitle />
                </div>
              </div>
            </>
          ) : (
            <div
              onClick={() => setActiveTab('home')}
              className="cursor-pointer select-none min-w-0"
              title={brand.brandName}
            >
              <BrandLogo variant="lockup" size="sm" hideSubtitle />
            </div>
          )}
        </div>

        {/* Zone 2: Clean Unified Clinical Desktop Navigation */}
        {!isDeckMode && (
          <nav
            aria-label="Desktop Navigation"
            className="hidden lg:flex items-center gap-1"
          >
            {desktopNavItems.map((item) => {
              const Icon = item.icon;
              const isActive =
                activeTab === item.id ||
                (item.id === 'search' && activeTab === 'onboarding');
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    if (item.id === 'chat' && onOpenChatWidget) {
                      onOpenChatWidget();
                      return;
                    }
                    setActiveTab(item.id);
                  }}
                  className={`relative min-h-[40px] px-2.5 xl:px-3.5 py-2 rounded-xl border text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0 transition-colors ${
                    isActive
                      ? 'bg-rose-50 dark:bg-rose-950/50 border-rose-200 dark:border-rose-800/80 text-[#b91c1c] dark:text-rose-300'
                      : 'bg-transparent border-transparent text-slate-600 dark:text-slate-300 hover:bg-slate-100/90 dark:hover:bg-slate-800/70 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  <Icon
                    className={`w-3.5 h-3.5 shrink-0 ${
                      isActive
                        ? 'text-[#b91c1c] dark:text-rose-400'
                        : 'text-slate-400 dark:text-slate-500'
                    }`}
                  />
                  <span>{lang === 'bn' ? item.labelBn : item.labelEn}</span>
                  {item.badge !== undefined && item.badge > 0 && (
                    <span className="text-[11px] font-mono font-bold tabular-nums text-[#b91c1c] dark:text-rose-400">
                      ({item.badge > 9 ? '9+' : item.badge})
                    </span>
                  )}
                </button>
              );
            })}
          </nav>
        )}

        {/* Zone 3: Single Primary Crimson CTA + Calm Neutral Account & Settings Controls */}
        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={onOpenSOSModal}
            className="hidden sm:inline-flex min-h-[40px] px-3.5 py-2 rounded-xl btn-crimson text-xs font-extrabold items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0"
          >
            <PlusCircle className="w-4 h-4 shrink-0" />
            <span>{lang === 'bn' ? 'জরুরি রক্ত চাই' : 'Request Blood'}</span>
          </button>

          {liveUserLabel ? (
            <button
              type="button"
              onClick={() => setActiveTab('profile')}
              className={`min-h-[40px] px-3 sm:px-3.5 py-2 rounded-xl border text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0 transition-colors ${
                activeTab === 'profile'
                  ? 'bg-rose-50 dark:bg-rose-950/50 border-rose-300 dark:border-rose-800 text-[#b91c1c] dark:text-rose-300'
                  : 'btn-surface'
              }`}
              title={
                isAdminAccount
                  ? `${liveUserLabel} (Admin)`
                  : `${liveUserLabel} (Donor)`
              }
            >
              {isAdminAccount ? (
                <ShieldCheck className="w-3.5 h-3.5 shrink-0 text-amber-600 dark:text-amber-400" />
              ) : (
                <UserIcon className="w-3.5 h-3.5 shrink-0 text-[#b91c1c] dark:text-rose-400" />
              )}
              <span className="max-w-[92px] sm:max-w-[125px] truncate">{liveUserLabel}</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={onOpenAuthModal}
              className="min-h-[40px] px-3.5 py-2 rounded-xl btn-surface text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0"
            >
              <LogIn className="w-3.5 h-3.5 shrink-0 text-slate-500 dark:text-slate-400" />
              <span>{lang === 'bn' ? 'সাইন ইন' : 'Sign In'}</span>
            </button>
          )}

          {/* Clean Settings Drawer Button */}
          <button
            type="button"
            onClick={() => setMenuOpen((prev) => !prev)}
            aria-label="Open Quick Settings"
            aria-expanded={menuOpen}
            className={`min-h-[40px] min-w-[40px] rounded-xl border flex items-center justify-center cursor-pointer shrink-0 transition-colors ${
              menuOpen
                ? 'bg-slate-900 dark:bg-white border-slate-900 dark:border-white text-white dark:text-slate-900'
                : 'btn-surface'
            }`}
          >
            {menuOpen ? <X className="w-4 h-4" /> : <Menu className="w-4 h-4" />}
          </button>
        </div>
      </div>

      {/* Streamlined, Theme-Cohesive Quick Settings Drawer */}
      {menuOpen && (
        <div className="border-t border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0b111c] shadow-lg">
          <div className="max-w-7xl mx-auto px-3.5 sm:px-6 py-4 space-y-3">
            {/* Row 1: Essential Display & Sound Toggles */}
            <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-100 dark:border-slate-800">
              <span className="text-xs font-bold text-slate-700 dark:text-slate-200">
                {lang === 'bn' ? 'দ্রুত সেটিংস' : 'Quick Settings'}
              </span>
              <div className="flex items-center gap-2 flex-wrap">
                <button
                  type="button"
                  onClick={() => setLang(lang === 'bn' ? 'en' : 'bn')}
                  className="min-h-[38px] px-3.5 py-1.5 rounded-xl btn-surface text-xs font-bold cursor-pointer whitespace-nowrap"
                >
                  {lang === 'bn' ? 'Language: English' : 'ভাষা: বাংলা'}
                </button>

                <button
                  type="button"
                  onClick={() => setDarkMode(!darkMode)}
                  className={`min-h-[38px] px-3.5 py-1.5 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap ${
                    darkMode ? 'btn-obsidian' : 'btn-surface'
                  }`}
                >
                  {darkMode ? (
                    <>
                      <Sun className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                      <span>{lang === 'bn' ? 'লাইট থিম' : 'Light Mode'}</span>
                    </>
                  ) : (
                    <>
                      <Moon className="w-3.5 h-3.5 text-slate-600 shrink-0" />
                      <span>{lang === 'bn' ? 'ডার্ক থিম' : 'Dark Mode'}</span>
                    </>
                  )}
                </button>

                {setSeniorMode && (
                  <button
                    type="button"
                    onClick={() => setSeniorMode(!seniorMode)}
                    aria-pressed={seniorMode}
                    className={`min-h-[38px] px-3.5 py-1.5 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap ${
                      seniorMode ? 'btn-crimson' : 'btn-surface'
                    }`}
                  >
                    <Type className="w-3.5 h-3.5 shrink-0" />
                    <span>
                      {seniorMode
                        ? lang === 'bn'
                          ? 'স্বাভাবিক লেখা (অ-)'
                          : 'Normal Text'
                        : lang === 'bn'
                          ? 'বড় লেখা (অ+)'
                          : 'Large Text'}
                    </span>
                  </button>
                )}

                {setEcoMode && (
                  <button
                    type="button"
                    onClick={() => setEcoMode(!ecoMode)}
                    aria-pressed={ecoMode}
                    className={`min-h-[38px] px-3.5 py-1.5 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap ${
                      ecoMode ? 'btn-soft-emerald' : 'btn-surface'
                    }`}
                  >
                    <Leaf className="w-3.5 h-3.5 shrink-0" />
                    <span>
                      {ecoMode
                        ? lang === 'bn'
                          ? 'ইকো মোড: চালু'
                          : 'Eco Mode: On'
                        : lang === 'bn'
                          ? 'ইকো মোড চালু করুন'
                          : 'Enable Eco Mode'}
                    </span>
                  </button>
                )}

                {onToggleSosSound && (
                  <button
                    type="button"
                    onClick={onToggleSosSound}
                    className={`min-h-[38px] px-3.5 py-1.5 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap ${
                      sosSoundEnabled ? 'btn-soft-emerald' : 'btn-soft-rose'
                    }`}
                  >
                    {sosSoundEnabled ? (
                      <Volume2 className="w-3.5 h-3.5 shrink-0" />
                    ) : (
                      <VolumeX className="w-3.5 h-3.5 shrink-0" />
                    )}
                    <span>
                      {sosSoundEnabled
                        ? lang === 'bn'
                          ? 'সাউন্ড অন'
                          : 'Sound On'
                        : lang === 'bn'
                          ? 'সাউন্ড অফ'
                          : 'Sound Muted'}
                    </span>
                  </button>
                )}
              </div>
            </div>

            {/* Row 2: Essential Actions Only (Calm Theme-Cohesive Hierarchy) */}
            <div
              className={`grid grid-cols-1 sm:grid-cols-2 ${
                liveUserLabel && onSignOut ? 'lg:grid-cols-4' : 'lg:grid-cols-3'
              } gap-2.5`}
            >
              <button
                type="button"
                onClick={() => {
                  onOpenRegisterModal('USER');
                  setMenuOpen(false);
                }}
                className="min-h-[44px] flex items-center gap-2 px-3.5 py-2.5 rounded-xl btn-crimson text-xs font-bold cursor-pointer whitespace-nowrap"
              >
                <UserPlus className="w-4 h-4 shrink-0" />
                <span className="truncate">
                  {liveUserLabel
                    ? lang === 'bn'
                      ? 'ডোনার প্রোফাইল আপডেট'
                      : 'Update Donor Profile'
                    : lang === 'bn'
                      ? 'রক্তদাতা প্রোফাইল খুলুন'
                      : 'Setup Donor Profile'}
                </span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setActiveTab('profile');
                  setMenuOpen(false);
                }}
                className="min-h-[44px] flex items-center gap-2 px-3.5 py-2.5 rounded-xl btn-surface text-xs font-bold cursor-pointer whitespace-nowrap"
              >
                <CreditCard className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
                <span className="truncate">
                  {lang === 'bn' ? 'স্মার্ট আইডি কার্ড দেখুন' : 'View Smart ID Card'}
                </span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setActiveTab('eligibility');
                  setMenuOpen(false);
                }}
                className="min-h-[44px] flex items-center gap-2 px-3.5 py-2.5 rounded-xl btn-surface text-xs font-bold cursor-pointer whitespace-nowrap"
              >
                <CheckCircle2 className="w-4 h-4 text-[#b91c1c] dark:text-rose-400 shrink-0" />
                <span className="truncate">
                  {lang === 'bn' ? 'রক্তদানের যোগ্যতা যাচাই' : 'Eligibility Check'}
                </span>
              </button>

              {onOpenPrivacyPolicy && (
                <button
                  type="button"
                  onClick={() => {
                    onOpenPrivacyPolicy();
                    setMenuOpen(false);
                  }}
                  className="min-h-[44px] flex items-center gap-2 px-3.5 py-2.5 rounded-xl btn-surface text-xs font-bold cursor-pointer whitespace-nowrap"
                >
                  <ShieldCheck className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
                  <span className="truncate">
                    {lang === 'bn' ? 'প্রাইভেসি ও শর্তাবলি' : 'Privacy & Terms'}
                  </span>
                </button>
              )}

              {!isInstalled && (
                <button
                  type="button"
                  onClick={async () => {
                    if (isInstallable) {
                      await promptInstall();
                      setMenuOpen(false);
                      return;
                    }
                    if (onOpenPlayStoreModal) {
                      onOpenPlayStoreModal();
                    }
                    setMenuOpen(false);
                  }}
                  className="min-h-[44px] flex items-center gap-2 px-3.5 py-2.5 rounded-xl btn-surface text-xs font-bold cursor-pointer whitespace-nowrap"
                >
                  <Download className="w-4 h-4 text-[#b91c1c] dark:text-rose-400 shrink-0" />
                  <span className="truncate">
                    {lang === 'bn' ? 'ব্লাড অ্যাপ ইন স্টোর / ইনস্টল' : 'Blood App In Store'}
                  </span>
                </button>
              )}

              {liveUserLabel && onSignOut && (
                <button
                  type="button"
                  onClick={() => {
                    onSignOut();
                    setMenuOpen(false);
                  }}
                  className="min-h-[44px] flex items-center gap-2 px-3.5 py-2.5 rounded-xl btn-soft-rose text-xs font-bold cursor-pointer whitespace-nowrap"
                >
                  <LogOut className="w-4 h-4 shrink-0" />
                  <span className="truncate">
                    {lang === 'bn' ? 'লগআউট করুন' : 'Sign Out'}
                  </span>
                </button>
              )}
            </div>
          </div>
        </div>
      )}
    </header>
  );
};

