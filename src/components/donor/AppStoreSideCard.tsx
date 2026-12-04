import React from 'react';
import { Download, Smartphone, ShieldCheck, ChevronRight } from 'lucide-react';
import type { Language } from '../../types';
import { BrandLogo } from '../BrandLogo';

interface AppStoreSideCardProps {
  lang: Language;
  onOpenPlayStore?: () => void;
}

export const AppStoreSideCard: React.FC<AppStoreSideCardProps> = ({
  lang,
  onOpenPlayStore,
}) => {
  return (
    <aside
      aria-label={lang === 'bn' ? 'ব্লাড অ্যাপ ইন স্টোর' : 'Blood App In Store'}
      className="surface-card rounded-2xl overflow-hidden border border-slate-200/90 dark:border-slate-800"
    >
      {/* Subtle Top Clinical Accent Header */}
      <div className="px-4 py-3 bg-slate-900 dark:bg-[#0d1422] text-white flex items-center justify-between gap-2 border-b border-slate-800">
        <div className="flex items-center gap-2 min-w-0">
          <div className="w-7 h-7 rounded-lg bg-[#b91c1c] text-white flex items-center justify-center shrink-0">
            <Smartphone className="w-4 h-4" />
          </div>
          <span className="text-xs font-extrabold tracking-tight truncate">
            {lang === 'bn' ? 'ব্লাড অ্যাপ ইন স্টোর' : 'Blood App In Store'}
          </span>
        </div>
        <span className="text-[10px] font-mono font-bold uppercase tracking-wider text-rose-300 shrink-0">
          Android · PWA
        </span>
      </div>

      {/* Promo Ad-Style Body */}
      <div className="p-4 space-y-3.5">
        <div className="flex items-start gap-3">
          <BrandLogo
            variant="card"
            className="w-12 h-12 shrink-0 ring-1 ring-slate-200 dark:ring-slate-700"
          />
          <div className="min-w-0 flex-1 space-y-1">
            <h3 className="text-sm font-black text-slate-900 dark:text-white leading-snug">
              {lang === 'bn'
                ? 'ফোনে সরাসরি ব্যবহার করুন BloodSearch'
                : 'Get BloodSearch on Your Phone'}
            </h3>
            <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
              {lang === 'bn'
                ? 'সাইটটি ভালো লাগলে Android APK বা মোবাইল অ্যাপ ইনস্টল করে অফলাইন ব্লাড ব্যাংক ও ১-ট্যাপ SOS পান।'
                : 'Install the Android APK or web app for instant offline blood bank numbers & 1-tap SOS alerts.'}
            </p>
          </div>
        </div>

        <ul className="space-y-1.5 text-[11px] text-slate-600 dark:text-slate-300 pt-0.5">
          <li className="flex items-center gap-2">
            <ShieldCheck className="w-3.5 h-3.5 text-[#b91c1c] dark:text-rose-400 shrink-0" />
            <span>
              {lang === 'bn'
                ? 'তাৎক্ষণিক জরুরি SOS অ্যালার্ট ও ম্যাপ'
                : 'Instant SOS notifications & live map'}
            </span>
          </li>
          <li className="flex items-center gap-2">
            <ShieldCheck className="w-3.5 h-3.5 text-[#b91c1c] dark:text-rose-400 shrink-0" />
            <span>
              {lang === 'bn'
                ? '৬৪ জেলার ব্লাড ব্যাংক অফলাইনেও সচল'
                : '64-district blood bank directory offline'}
            </span>
          </li>
        </ul>

        {onOpenPlayStore && (
          <button
            type="button"
            onClick={onOpenPlayStore}
            className="w-full min-h-[44px] px-4 py-2.5 rounded-xl btn-crimson text-xs font-extrabold flex items-center justify-between gap-2 cursor-pointer"
          >
            <span className="inline-flex items-center gap-2">
              <Download className="w-4 h-4 shrink-0" />
              <span>
                {lang === 'bn' ? 'অ্যাপ স্টোর / APK দেখুন' : 'Open App Store & APK'}
              </span>
            </span>
            <ChevronRight className="w-4 h-4 shrink-0" />
          </button>
        )}
      </div>
    </aside>
  );
};
