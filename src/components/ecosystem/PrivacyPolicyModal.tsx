import React from 'react';
import { Language } from '../../types';
import {
  ShieldCheck,
  X,
  Lock,
  Phone,
  CheckCircle2,
  AlertTriangle,
  HeartHandshake,
  ArrowLeft,
  FileText,
} from 'lucide-react';
import { useBrandConfig } from '../../config/brandConfig';

interface PrivacyPolicyModalProps {
  isOpen: boolean;
  onClose: () => void;
  lang: Language;
}

export const PrivacyPolicyModal: React.FC<PrivacyPolicyModalProps> = ({
  isOpen,
  onClose,
  lang,
}) => {
  const brand = useBrandConfig();
  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center p-2.5 sm:p-4 bg-black/80 overflow-y-auto modal-scroll-contain"
      role="dialog"
      aria-modal="true"
      aria-label={lang === 'bn' ? 'গোপনীয়তা নীতি ও ব্যবহারের শর্তাবলি' : 'Privacy Policy & Terms of Service'}
    >
      <div className="w-full max-w-xl my-2 sm:my-auto rounded-2xl sm:rounded-3xl bg-white dark:bg-[#1e293b] text-slate-900 dark:text-white p-4 sm:p-6 shadow-2xl border border-slate-300 dark:border-slate-700 transition-all text-left space-y-4">
        {/* Header with Back & Close */}
        <div className="flex items-start justify-between pb-3 border-b border-slate-200 dark:border-slate-700 gap-2">
          <div className="flex items-center gap-2.5 min-w-0">
            <button
              type="button"
              onClick={onClose}
              aria-label={lang === 'bn' ? 'ফিরে যান' : 'Back'}
              className="min-h-[38px] px-2.5 rounded-xl btn-surface inline-flex items-center gap-1 text-xs font-bold cursor-pointer shrink-0"
            >
              <ArrowLeft className="w-4 h-4 shrink-0" />
              <span className="hidden sm:inline">{lang === 'bn' ? 'ফিরে যান' : 'Back'}</span>
            </button>
            <div className="w-10 h-10 rounded-2xl bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-200 dark:border-emerald-800 text-emerald-700 dark:text-emerald-400 flex items-center justify-center shrink-0">
              <ShieldCheck className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h2 className="text-base sm:text-lg font-black text-slate-900 dark:text-white truncate">
                {lang === 'bn' ? 'গোপনীয়তা নীতি ও ব্যবহারের শর্তাবলি' : 'Privacy Policy & Terms of Service'}
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                {lang === 'bn'
                  ? 'বিনামূল্যে মানবিক স্বেচ্ছাসেবী রক্তদান নেটওয়ার্ক · Bangladesh'
                  : 'Free Voluntary Emergency Blood Donor Network · Bangladesh'}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="min-h-[38px] min-w-[38px] flex items-center justify-center rounded-xl text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Content Body */}
        <div className="space-y-3.5 text-xs text-slate-700 dark:text-slate-300 max-h-[70vh] overflow-y-auto pr-1">
          {/* 1. Platform Role & Legal Disclaimer */}
          <div className="p-3.5 rounded-2xl bg-rose-50/75 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-900/60 space-y-2">
            <div className="flex items-center gap-2 font-bold text-rose-900 dark:text-rose-200">
              <AlertTriangle className="w-4 h-4 text-rose-600 dark:text-rose-400 shrink-0" />
              <span>
                {lang === 'bn'
                  ? '১. প্ল্যাটফর্মের ভূমিকা ও জরুরি ডিসক্লেইমার'
                  : '1. Platform Role & Medical Disclaimer'}
              </span>
            </div>
            <p className="leading-relaxed">
              {lang === 'bn'
                ? `${brand.brandName} সম্পূর্ণ বিনামূল্যে একটি স্বেচ্ছাসেবী সংযোগ প্ল্যাটফর্ম। এটি কেবল জরুরি রক্তের প্রয়োজনে থাকা রোগীর পরিবার ও স্বেচ্ছাসেবী রক্তদাতাদের মধ্যে সরাসরি যোগাযোগ স্থাপনে সহায়তা করে। আমরা কোনো রক্ত সংগ্রহ, সংরক্ষণ, পরীক্ষা বা সরবরাহ করি না।`
                : `${brand.brandName} is a 100% free voluntary community connector. We solely help families in urgent need reach willing volunteer blood donors directly. We do not collect, store, test, or supply blood.`}
            </p>
          </div>

          {/* 2. Privacy & Consent Policy */}
          <div className="p-3.5 rounded-2xl bg-slate-50 dark:bg-[#0f172a] border border-slate-200 dark:border-slate-800 space-y-2">
            <div className="flex items-center gap-2 font-bold text-slate-900 dark:text-white">
              <Lock className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
              <span>{lang === 'bn' ? '২. ব্যক্তিগত তথ্য সুরক্ষা ও গোপনীয়তা নীতি' : '2. Data Privacy & Zero Tracking Guarantee'}</span>
            </div>
            <p className="leading-relaxed">
              {lang === 'bn'
                ? `${brand.brandName} ব্যবহারকারীদের নাম, রক্তের গ্রুপ ও অবস্থান কেবল জরুরি রক্তদাতা সমন্বয়ের কাজে ব্যবহার করে। কোনো ব্যক্তিগত তথ্য বিজ্ঞাপনদাতা বা তৃতীয় পক্ষের কাছে বিক্রি বা শেয়ার করা হয় না।`
                : `${brand.brandName} uses your name, blood group, and district strictly to coordinate emergency blood donations. We run zero third-party ad trackers and never sell or share your personal details.`}
            </p>
            <div className="grid grid-cols-2 gap-2 pt-1 font-semibold text-[11px]">
              <div className="flex items-center gap-1.5 text-emerald-700 dark:text-emerald-400">
                <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                <span>{lang === 'bn' ? 'বিজ্ঞাপন ও ট্র্যাকারমুক্ত' : 'Zero Ad Trackers'}</span>
              </div>
              <div className="flex items-center gap-1.5 text-emerald-700 dark:text-emerald-400">
                <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                <span>{lang === 'bn' ? 'যেকোনো সময় প্রোফাইল ডিলিট' : 'Delete Data Anytime'}</span>
              </div>
            </div>
          </div>

          {/* 3. Phone Masking & Anti-Scam Safety */}
          <div className="p-3.5 rounded-2xl bg-slate-50 dark:bg-[#0f172a] border border-slate-200 dark:border-slate-800 space-y-2">
            <div className="flex items-center gap-2 font-bold text-slate-900 dark:text-white">
              <Phone className="w-4 h-4 text-rose-500 shrink-0" />
              <span>{lang === 'bn' ? '৩. ফোন নম্বর সুরক্ষা ও সম্মতি-ভিত্তিক যোগাযোগ' : '3. Contact Masking & Consent Rules'}</span>
            </div>
            <p className="leading-relaxed">
              {lang === 'bn'
                ? 'রক্তদাতা চাইলে সরাসরি যোগাযোগ বন্ধ (REQUEST_ONLY) রাখতে পারেন, যেখানে নম্বর মাস্ক করা থাকে এবং কেবল অনুমতি সাপেক্ষে বা ইন-অ্যাপ চ্যাটের মাধ্যমে যোগাযোগ করা যায়। প্রোফাইল সেটিংস থেকে যেকোনো সময় আপনার ফোন নম্বর, ছবি ও অ্যাকাউন্ট মুছে ফেলতে পারবেন।'
                : 'Donors control whether their phone number is public or request-only. Masked numbers require donor consent or secure in-app chat. You may pause availability or permanently delete your profile at any time.'}
            </p>
          </div>

          {/* 4. Terms of Service & Clinical 5-Test Protocol */}
          <div className="p-3.5 rounded-2xl bg-slate-50 dark:bg-[#0f172a] border border-slate-200 dark:border-slate-800 space-y-2">
            <div className="flex items-center gap-2 font-bold text-slate-900 dark:text-white">
              <FileText className="w-4 h-4 text-sky-600 dark:text-sky-400 shrink-0" />
              <span>{lang === 'bn' ? '৪. ব্যবহারের শর্তাবলি ও নিরাপদ রক্ত সঞ্চালন নিয়ম' : '4. Terms of Service & Safe Transfusion Rules'}</span>
            </div>
            <ul className="space-y-1.5 list-disc pl-4 leading-relaxed">
              <li>
                {lang === 'bn'
                  ? 'স্বেচ্ছায় রক্তদান সম্পূর্ণ বিনামূল্যে। রক্তের বিনিময়ে কোনো টাকা, বিকাশ/নগদ বা যাতায়াত ভাড়া দাবি করা বা পাঠানো সম্পূর্ণ নিষিদ্ধ।'
                  : 'Voluntary blood donation is 100% free. Demanding or sending money (bKash/Nagad/transport fee) in advance is strictly prohibited.'}
              </li>
              <li>
                {lang === 'bn'
                  ? 'প্রতিটি রক্ত সঞ্চালনের আগে অনুমোদিত হাসপাতাল বা ব্লাড ব্যাংকে অবশ্যই রক্তদাতার ক্রস-ম্যাচ এবং ৫টি বাধ্যতামূলক স্ক্রিনিং টেস্ট (HBV, HCV, HIV, Syphilis, Malaria) সম্পন্ন করতে হবে।'
                  : 'Always verify cross-matching and mandatory 5-test screening (HBV, HCV, HIV, Syphilis, Malaria) at a licensed hospital blood bank before transfusion.'}
              </li>
              <li>
                {lang === 'bn'
                  ? 'ভুয়া প্রোফাইল, ভুয়া আবেদন বা অর্থ দাবির ঘটনা ঘটলে প্রতিটি কার্ডের "রিপোর্ট করুন" বাটনে ক্লিক করে অ্যাডমিনকে জানান।'
                  : 'Use the "Report" button on any donor card or blood request to flag fake listings, harassment, or advance money demands.'}
              </li>
            </ul>
          </div>

          {/* 5. Official Emergency Bangladesh Helplines */}
          <div className="p-3.5 rounded-2xl bg-slate-50 dark:bg-[#0f172a] border border-slate-200 dark:border-slate-800 space-y-2">
            <div className="flex items-center gap-2 font-bold text-slate-900 dark:text-white">
              <HeartHandshake className="w-4 h-4 text-rose-500 shrink-0" />
              <span>{lang === 'bn' ? '৫. জরুরি জাতীয় হটলাইন নম্বরসমূহ' : '5. Official Emergency Bangladesh Helplines'}</span>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1 font-mono text-[11px]">
              <a
                href="tel:16263"
                className="p-2 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 flex items-center justify-between text-slate-800 dark:text-slate-200 hover:border-rose-400"
              >
                <span>স্বাস্থ্য বাতায়ন (Health)</span>
                <span className="font-bold text-rose-600">16263</span>
              </a>
              <a
                href="tel:999"
                className="p-2 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 flex items-center justify-between text-slate-800 dark:text-slate-200 hover:border-rose-400"
              >
                <span>জাতীয় জরুরি সেবা (Emergency)</span>
                <span className="font-bold text-rose-600">999</span>
              </a>
              <a
                href="tel:029116563"
                className="p-2 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 flex items-center justify-between text-slate-800 dark:text-slate-200 hover:border-rose-400"
              >
                <span>রেড ক্রিসেন্ট ব্লাড ব্যাংক</span>
                <span className="font-bold text-rose-600">02-9116563</span>
              </a>
              <a
                href="tel:01714010869"
                className="p-2 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 flex items-center justify-between text-slate-800 dark:text-slate-200 hover:border-rose-400"
              >
                <span>কোয়ান্টাম ব্লাড ল্যাব</span>
                <span className="font-bold text-rose-600">01714-010869</span>
              </a>
            </div>
          </div>
        </div>

        {/* Footer Button */}
        <div className="pt-2 border-t border-slate-200 dark:border-slate-800 flex items-center justify-between gap-2">
          <div className="text-[11px] text-slate-500 dark:text-slate-400">
            {lang === 'bn' ? 'বিনামূল্যে স্বেচ্ছাসেবী প্ল্যাটফর্ম' : '100% Free Volunteer Platform'}
          </div>
          <button
            type="button"
            onClick={onClose}
            className="min-h-[40px] px-5 py-2 rounded-xl btn-crimson font-bold text-xs cursor-pointer whitespace-nowrap"
          >
            {lang === 'bn' ? 'বুঝেছি ও বন্ধ করুন' : 'I Understand & Close'}
          </button>
        </div>
      </div>
    </div>
  );
};
