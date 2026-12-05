import React from 'react';
import { ActiveTab, Language } from '../types';
import { Home, Search, PlusCircle, MapPin, ShieldCheck, User } from 'lucide-react';

interface MobileBottomNavProps {
  activeTab: ActiveTab;
  setActiveTab: (tab: ActiveTab) => void;
  lang: Language;
  userRole?: 'USER' | 'ADMIN';
  unreadSosCount?: number;
  unreadChatCount?: number;
  onOpenSOSModal: () => void;
}

export const MobileBottomNav: React.FC<MobileBottomNavProps> = ({
  activeTab,
  setActiveTab,
  lang,
  userRole = 'USER',
  unreadSosCount = 0,
  onOpenSOSModal,
}) => {
  const isAdmin = userRole === 'ADMIN';

  return (
    <nav
      aria-label="Primary Mobile Navigation"
      className="lg:hidden fixed bottom-0 left-0 right-0 z-40 w-full bg-white/95 dark:bg-[#0e1420]/95 backdrop-blur-md border-t border-slate-200/90 dark:border-slate-800/85 shadow-[0_-6px_24px_rgba(11,34,57,0.07)] pb-safe transition-colors"
    >
      <div className="max-w-lg mx-auto h-16 px-2 grid grid-cols-5 items-center gap-1.5">
        {/* 1. Home */}
        <button
          type="button"
          onClick={() => setActiveTab('home')}
          className={`min-h-[48px] rounded-xl border flex flex-col items-center justify-center gap-0.5 cursor-pointer whitespace-nowrap transition-colors ${
            activeTab === 'home'
              ? 'bg-rose-50 dark:bg-rose-950/50 border-rose-200 dark:border-rose-800/80 text-[#b91c1c] dark:text-rose-300 font-bold'
              : 'bg-transparent border-transparent text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800/80 font-semibold'
          }`}
        >
          <Home className="w-4.5 h-4.5 stroke-[2.2]" />
          <span className="text-[10px] leading-tight">
            {lang === 'bn' ? 'হোম' : 'Home'}
          </span>
        </button>

        {/* 2. Search Donors */}
        <button
          type="button"
          onClick={() => setActiveTab('search')}
          className={`min-h-[48px] rounded-xl border flex flex-col items-center justify-center gap-0.5 cursor-pointer whitespace-nowrap transition-colors ${
            activeTab === 'search' || activeTab === 'onboarding'
              ? 'bg-rose-50 dark:bg-rose-950/50 border-rose-200 dark:border-rose-800/80 text-[#b91c1c] dark:text-rose-300 font-bold'
              : 'bg-transparent border-transparent text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800/80 font-semibold'
          }`}
        >
          <Search className="w-4.5 h-4.5 stroke-[2.2]" />
          <span className="text-[10px] leading-tight">
            {lang === 'bn' ? 'ডোনার' : 'Donors'}
          </span>
        </button>

        {/* 3. Primary Emergency SOS (Crimson) */}
        <div className="flex items-center justify-center">
          <button
            type="button"
            onClick={onOpenSOSModal}
            aria-label={lang === 'bn' ? 'জরুরি রক্তের আবেদন করুন' : 'Post Emergency Blood Request'}
            className="relative w-full min-h-[48px] px-2 rounded-xl btn-crimson text-white flex flex-col items-center justify-center gap-0.5 cursor-pointer whitespace-nowrap"
          >
            <PlusCircle className="w-5 h-5 stroke-[2.3]" />
            <span className="text-[10px] font-black tracking-tight leading-none">
              {lang === 'bn' ? 'রক্ত চাই' : 'SOS'}
            </span>
            {unreadSosCount > 0 && (
              <span className="absolute -top-1.5 -right-1 min-w-[18px] h-[18px] px-1 rounded-md bg-amber-400 text-slate-950 text-[10px] font-black tabular-nums flex items-center justify-center ring-2 ring-white dark:ring-slate-900">
                {unreadSosCount > 9 ? '9+' : unreadSosCount}
              </span>
            )}
          </button>
        </div>

        {/* 4. Live Map (Moved from embedded Home map) */}
        <button
          type="button"
          onClick={() => setActiveTab('map')}
          className={`relative min-h-[48px] rounded-xl border flex flex-col items-center justify-center gap-0.5 cursor-pointer whitespace-nowrap transition-colors ${
            activeTab === 'map'
              ? 'bg-rose-50 dark:bg-rose-950/50 border-rose-200 dark:border-rose-800/80 text-[#b91c1c] dark:text-rose-300 font-bold'
              : 'bg-transparent border-transparent text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800/80 font-semibold'
          }`}
        >
          <MapPin className="w-4.5 h-4.5 stroke-[2.2]" />
          <span className="text-[10px] leading-tight">
            {lang === 'bn' ? 'ম্যাপ' : 'Map'}
          </span>
        </button>

        {/* 5. Profile */}
        <button
          type="button"
          onClick={() => setActiveTab('profile')}
          className={`min-h-[48px] rounded-xl border flex flex-col items-center justify-center gap-0.5 cursor-pointer whitespace-nowrap transition-colors ${
            activeTab === 'profile'
              ? 'bg-rose-50 dark:bg-rose-950/50 border-rose-200 dark:border-rose-800/80 text-[#b91c1c] dark:text-rose-300 font-bold'
              : 'bg-transparent border-transparent text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800/80 font-semibold'
          }`}
        >
          {isAdmin ? (
            <ShieldCheck className="w-4.5 h-4.5 stroke-[2.2] text-amber-600 dark:text-amber-400" />
          ) : (
            <User className="w-4.5 h-4.5 stroke-[2.2]" />
          )}
          <span className="text-[10px] leading-tight">
            {isAdmin
              ? lang === 'bn'
                ? 'অ্যাডমিন'
                : 'Admin'
              : lang === 'bn'
                ? 'প্রোফাইল'
                : 'Profile'}
          </span>
        </button>
      </div>
    </nav>
  );
};

