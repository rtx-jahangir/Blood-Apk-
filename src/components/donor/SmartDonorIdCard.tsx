import React, { useState } from 'react';
import { Language } from '../../types';
import { DEFAULT_AVATAR_DATA_URI } from '../../services/bloodSearchService';
import { Download, RotateCw, Camera, ShieldCheck } from 'lucide-react';

export interface SmartDonorIdCardProps {
  lang: Language;
  donorName: string;
  bloodGroup: string;
  idCardNumber: string;
  phone: string;
  district: string;
  fullAddress?: string;
  avatarUrl: string;
  ageText?: string;
  genderText?: string;
  weightKg?: number;
  totalDonations: number;
  isAvailable: boolean;
  isVerified?: boolean;
  hasSavedProfile?: boolean;
  onDownloadPng: () => void | Promise<void>;
  onEditPhotoOrInfo?: () => void;
}

export const SmartDonorIdCard: React.FC<SmartDonorIdCardProps> = ({
  lang,
  donorName,
  bloodGroup,
  idCardNumber,
  phone,
  district,
  fullAddress,
  avatarUrl,
  ageText,
  genderText,
  weightKg,
  totalDonations,
  isAvailable,
  isVerified = false,
  hasSavedProfile = false,
  onDownloadPng,
  onEditPhotoOrInfo,
}) => {
  const [showBack, setShowBack] = useState(false);
  const [isDownloading, setIsDownloading] = useState(false);

  const effectiveAvatar = avatarUrl || DEFAULT_AVATAR_DATA_URI;
  const hasCustomPhoto =
    Boolean(avatarUrl) && avatarUrl !== DEFAULT_AVATAR_DATA_URI;
  const displayLocation =
    fullAddress && fullAddress.trim()
      ? fullAddress.trim()
      : district && district.trim()
      ? district.trim()
      : lang === 'bn'
      ? 'বাংলাদেশ'
      : 'Bangladesh';

  const cleanPhone =
    phone && phone !== '01700000000' && phone !== '—'
      ? phone
      : lang === 'bn'
      ? 'অ্যাপে যাচাইকৃত'
      : 'Verified on App';

  const metaLine = [
    ageText && ageText !== '—' ? ageText : null,
    weightKg && weightKg >= 40 ? `${weightKg} ${lang === 'bn' ? 'কেজি' : 'kg'}` : null,
    genderText && genderText !== '—' ? genderText : null,
  ]
    .filter(Boolean)
    .join(' · ');

  const handleDownloadClick = async () => {
    if (isDownloading) return;
    setIsDownloading(true);
    try {
      await onDownloadPng();
    } finally {
      setIsDownloading(false);
    }
  };

  return (
    <section
      aria-label={lang === 'bn' ? 'ডিজিটাল স্মার্ট ডোনার আইডি কার্ড' : 'Digital Smart Donor ID Card'}
      data-testid="smart-donor-id-card"
      className="rounded-2xl sm:rounded-3xl bg-white dark:bg-[#1e293b] border border-slate-200 dark:border-slate-700 p-4 sm:p-5 shadow-xs space-y-3.5 text-left"
    >
      {/* Top Section Header */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="text-sm sm:text-base font-black text-slate-900 dark:text-white flex items-center gap-1.5">
            <ShieldCheck className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
            <span>
              {lang === 'bn'
                ? 'স্মার্ট রক্তদাতা আইডি কার্ড'
                : 'Smart Blood Donor ID Card'}
            </span>
          </h3>
          <p className="text-[11px] text-slate-600 dark:text-slate-400">
            {lang === 'bn'
              ? 'আপনার নিজস্ব ছবি, রক্তের গ্রুপ ও পরিচয় তথ্যসহ ডিজিটাল স্মার্ট কার্ড'
              : 'Your personal digital smart donor pass with portrait photo and verified profile info'}
          </p>
        </div>

        <button
          type="button"
          onClick={() => setShowBack((prev) => !prev)}
          className="min-h-[36px] px-3 py-1.5 rounded-xl btn-surface text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
        >
          <RotateCw className="w-3.5 h-3.5 text-rose-600 dark:text-rose-400 shrink-0" />
          <span>
            {showBack
              ? lang === 'bn'
                ? 'সামনের অংশ দেখুন'
                : 'View Front'
              : lang === 'bn'
              ? 'পিছনের QR দেখুন'
              : 'View Back & QR'}
          </span>
        </button>
      </div>

      {/* Physical PVC Smart Card Canvas (Always Pearl-Mint Bangladesh Smart Card Styling) */}
      <div className="relative w-full max-w-[540px] mx-auto">
        {!showBack ? (
          <div
            data-testid="smart-card-front"
            className="relative overflow-hidden rounded-2xl border border-slate-300/95 shadow-md select-none text-slate-900"
            style={{
              background:
                'linear-gradient(132deg, #fcfdfc 0%, #edf7f2 52%, #f4f7fb 100%)',
            }}
          >
            {/* Subtle Bangladesh-Inspired Rose Circle & Guilloche Watermark */}
            <svg
              aria-hidden="true"
              viewBox="0 0 540 340"
              className="pointer-events-none absolute inset-0 w-full h-full"
              preserveAspectRatio="none"
            >
              <circle cx="315" cy="185" r="76" fill="#fda4af" fillOpacity="0.24" />
              <ellipse
                cx="395"
                cy="185"
                rx="130"
                ry="105"
                fill="#86efac"
                fillOpacity="0.16"
              />
              <path
                d="M0,265 Q150,220 295,260 T540,245"
                fill="none"
                stroke="#10b981"
                strokeOpacity="0.16"
                strokeWidth="1.2"
              />
              <path
                d="M0,280 Q150,235 295,275 T540,260"
                fill="none"
                stroke="#f43f5e"
                strokeOpacity="0.14"
                strokeWidth="1"
              />
            </svg>

            {/* Top Official Header Band */}
            <div className="relative z-10 px-3.5 sm:px-5 pt-3 sm:pt-3.5 pb-2 border-b border-slate-300/70 flex items-center justify-between gap-2 bg-white/55">
              <div className="flex items-center gap-2.5 min-w-0">
                {/* Circular Emblem Crest */}
                <div className="w-8 h-8 sm:w-9 sm:h-9 rounded-full bg-emerald-700 border-2 border-amber-400 flex items-center justify-center shrink-0 shadow-xs">
                  <svg viewBox="0 0 24 24" className="w-4.5 h-4.5">
                    <circle cx="12" cy="12" r="9.5" fill="#047857" />
                    <path
                      d="M12 5.2C12 5.2 7.5 10.6 7.5 13.8C7.5 16.3 9.5 18.2 12 18.2C14.5 18.2 16.5 16.3 16.5 13.8C16.5 10.6 12 5.2 12 5.2Z"
                      fill="#e11d48"
                    />
                  </svg>
                </div>

                <div className="min-w-0">
                  <div className="text-[11px] sm:text-sm font-black text-slate-900 tracking-tight truncate">
                    {lang === 'bn'
                      ? 'BloodSearch বাংলাদেশ'
                      : 'BloodSearch Bangladesh'}
                  </div>
                  <div className="text-[9px] sm:text-[10px] font-extrabold leading-tight truncate">
                    <span className="text-slate-700">
                      {lang === 'bn' ? 'স্মার্ট রক্তদাতা পরিচয়পত্র' : 'Volunteer Donor Pass'}
                    </span>
                    <span className="text-slate-400 mx-1">/</span>
                    <span className="text-rose-700 uppercase tracking-wide">
                      Smart Donor ID
                    </span>
                  </div>
                </div>
              </div>

              {/* Right Blood Group Crest Seal */}
              <div className="flex items-center gap-1.5 shrink-0">
                <div className="px-2.5 py-1 rounded-lg bg-rose-700 text-white font-black text-sm sm:text-base leading-none shadow-xs tabular-nums">
                  {bloodGroup || 'O+'}
                </div>
              </div>
            </div>

            {/* Main 3-Column Card Body */}
            <div className="relative z-10 px-3 sm:px-5 py-3 sm:py-4 grid grid-cols-[74px_1fr_auto] sm:grid-cols-[106px_1fr_auto] gap-2.5 sm:gap-4 items-center">
              {/* Left Column: Portrait Photo + Handwritten-Style Signature */}
              <div className="flex flex-col items-center gap-1.5">
                <div className="w-[72px] h-[90px] sm:w-[104px] sm:h-[124px] rounded-lg bg-white border border-slate-300 shadow-xs overflow-hidden relative">
                  <img
                    src={effectiveAvatar}
                    referrerPolicy="no-referrer"
                    onError={(e) => {
                      (e.currentTarget as HTMLImageElement).src = DEFAULT_AVATAR_DATA_URI;
                    }}
                    alt={donorName}
                    className="w-full h-full object-cover"
                  />
                  {!hasCustomPhoto && onEditPhotoOrInfo && (
                    <button
                      type="button"
                      onClick={onEditPhotoOrInfo}
                      title={lang === 'bn' ? 'আপনার ছবি যুক্ত করুন' : 'Upload your photo'}
                      className="absolute bottom-1 inset-x-1 py-0.5 rounded bg-slate-900/80 text-white text-[9px] font-bold flex items-center justify-center gap-0.5 cursor-pointer"
                    >
                      <Camera className="w-2.5 h-2.5" />
                      <span>{lang === 'bn' ? 'ছবি দিন' : 'Photo'}</span>
                    </button>
                  )}
                </div>

                {/* Signature below portrait */}
                <div className="w-full text-center border-t border-slate-300/80 pt-0.5">
                  <div className="text-[10px] sm:text-[11px] font-serif italic font-semibold text-slate-800 truncate px-0.5">
                    {donorName}
                  </div>
                </div>
              </div>

              {/* Center Column: User's Real ID Card Info */}
              <div className="min-w-0 space-y-1 sm:space-y-1.5 text-left">
                <div>
                  <div className="text-[9px] sm:text-[10px] font-bold text-slate-500 uppercase tracking-wide">
                    {lang === 'bn' ? 'নাম / Name' : 'Name'}
                  </div>
                  <div className="text-xs sm:text-base font-black text-slate-950 leading-tight truncate">
                    {donorName}
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-x-2 gap-y-1">
                  <div className="min-w-0">
                    <div className="text-[9px] font-bold text-slate-500">
                      {lang === 'bn' ? 'রক্তের গ্রুপ' : 'Blood Group'}
                    </div>
                    <div className="text-xs sm:text-sm font-black text-rose-700">
                      {bloodGroup || '—'}
                    </div>
                  </div>

                  <div className="min-w-0">
                    <div className="text-[9px] font-bold text-slate-500">
                      {lang === 'bn' ? 'রক্তদান' : 'Donations'}
                    </div>
                    <div className="text-[11px] sm:text-sm font-extrabold text-emerald-800 tabular-nums truncate">
                      {totalDonations > 0
                        ? lang === 'bn'
                          ? `${totalDonations} বার`
                          : `${totalDonations} times`
                        : isAvailable
                        ? lang === 'bn'
                          ? 'প্রস্তুত ডোনার'
                          : 'Ready'
                        : lang === 'bn'
                        ? 'নিবন্ধিত'
                        : 'Registered'}
                    </div>
                  </div>
                </div>

                <div>
                  <div className="text-[9px] font-bold text-slate-500">
                    {lang === 'bn' ? 'জেলা ও ঠিকানা' : 'District & Area'}
                  </div>
                  <div className="text-[11px] sm:text-xs font-bold text-slate-800 truncate">
                    {displayLocation}
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[10px] sm:text-[11px] text-slate-700">
                  <span className="font-mono font-bold tabular-nums">{cleanPhone}</span>
                  {metaLine && (
                    <>
                      <span aria-hidden="true" className="text-slate-400">·</span>
                      <span className="font-semibold truncate">{metaLine}</span>
                    </>
                  )}
                </div>

                {/* Bottom Card ID Number Line */}
                <div className="pt-1 border-t border-slate-300/60 flex items-center gap-1 whitespace-nowrap">
                  <span className="text-[8px] sm:text-[9px] font-bold text-slate-500 shrink-0">
                    ID:
                  </span>
                  <span className="text-[10px] sm:text-sm font-mono font-black tracking-wide text-slate-950 tabular-nums truncate">
                    {idCardNumber}
                  </span>
                </div>
              </div>

              {/* Right Column: Gold Metallic EMV Smart Card Chip */}
              <div className="flex flex-col items-end justify-center gap-1.5 shrink-0 pr-0.5 sm:pr-1">
                <svg
                  aria-hidden="true"
                  viewBox="0 0 56 42"
                  className="w-9 h-7 sm:w-13 sm:h-10 drop-shadow-xs"
                >
                  <defs>
                    <linearGradient id="bsGoldChipGrad" x1="0%" y1="0%" x2="100%" y2="100%">
                      <stop offset="0%" stopColor="#fef08a" />
                      <stop offset="45%" stopColor="#eab308" />
                      <stop offset="100%" stopColor="#a16207" />
                    </linearGradient>
                  </defs>
                  <rect
                    x="1"
                    y="1"
                    width="54"
                    height="40"
                    rx="6"
                    fill="url(#bsGoldChipGrad)"
                    stroke="#854d0e"
                    strokeWidth="1.2"
                  />
                  {/* EMV Contact Pad Lines */}
                  <rect x="18" y="11" width="20" height="20" rx="3" fill="none" stroke="#713f12" strokeWidth="1.1" />
                  <line x1="1" y1="15" x2="18" y2="15" stroke="#713f12" strokeWidth="1.1" />
                  <line x1="1" y1="27" x2="18" y2="27" stroke="#713f12" strokeWidth="1.1" />
                  <line x1="38" y1="15" x2="55" y2="15" stroke="#713f12" strokeWidth="1.1" />
                  <line x1="38" y1="27" x2="55" y2="27" stroke="#713f12" strokeWidth="1.1" />
                  <line x1="28" y1="1" x2="28" y2="11" stroke="#713f12" strokeWidth="1.1" />
                  <line x1="28" y1="31" x2="28" y2="41" stroke="#713f12" strokeWidth="1.1" />
                </svg>

                <div className="text-[8px] sm:text-[9px] font-bold text-emerald-800 text-right leading-tight">
                  {isVerified
                    ? lang === 'bn'
                      ? 'যাচাইকৃত'
                      : 'VERIFIED'
                    : isAvailable
                    ? lang === 'bn'
                      ? 'সক্রিয়'
                      : 'ACTIVE'
                    : lang === 'bn'
                    ? 'বিরতি'
                    : 'REST'}
                </div>
              </div>
            </div>

            {/* Subtle Card Footer Strip */}
            <div className="relative z-10 px-3.5 sm:px-5 py-1.5 bg-emerald-900/90 text-white text-[9px] sm:text-[10px] font-semibold flex items-center justify-between gap-2">
              <span className="truncate">
                {lang === 'bn'
                  ? 'স্বেচ্ছাসেবী ও বিনামূল্যে রক্তদান · জরুরি সহায়তা: ৯৯৯ / ১৬২৬৩'
                  : '100% Free Voluntary Donor · National Emergency: 999 / 16263'}
              </span>
              <span className="font-mono text-emerald-200 shrink-0 tabular-nums">
                {bloodGroup}
              </span>
            </div>
          </div>
        ) : (
          /* Smart Card Back Side with Hospital Check-in QR Matrix */
          <div
            data-testid="smart-card-back"
            className="relative overflow-hidden rounded-2xl border border-slate-300/95 shadow-md select-none text-slate-900"
            style={{
              background:
                'linear-gradient(132deg, #f8fafc 0%, #eef6f2 55%, #f1f5f9 100%)',
            }}
          >
            {/* Top Reference Strip */}
            <div className="bg-slate-900 text-white px-4 py-2.5 flex items-center justify-between text-[10px] sm:text-xs font-bold">
              <span>BloodSearch Bangladesh · Digital Verification Pass</span>
              <span className="font-mono text-emerald-300 tabular-nums">{idCardNumber}</span>
            </div>

            <div className="p-4 sm:p-5 flex items-center justify-between gap-4">
              {/* Deterministic Verification QR Pattern */}
              <div className="p-2 rounded-xl bg-white border border-slate-300 shadow-xs shrink-0">
                <div className="w-24 h-24 sm:w-28 sm:h-28 bg-slate-950 rounded-lg p-2 flex flex-col justify-between">
                  <div className="flex justify-between">
                    <div className="w-6 h-6 bg-white rounded-xs p-0.5 flex items-center justify-center">
                      <div className="w-3 h-3 bg-slate-950" />
                    </div>
                    <div className="w-6 h-6 bg-white rounded-xs p-0.5 flex items-center justify-center">
                      <div className="w-3 h-3 bg-slate-950" />
                    </div>
                  </div>
                  <div className="text-center font-mono text-[8px] text-white truncate">
                    {idCardNumber}
                  </div>
                  <div className="flex justify-between items-end">
                    <div className="w-6 h-6 bg-white rounded-xs p-0.5 flex items-center justify-center">
                      <div className="w-3 h-3 bg-slate-950" />
                    </div>
                    <div className="px-1.5 py-0.5 bg-rose-600 rounded-xs text-white font-black text-[9px]">
                      {bloodGroup}
                    </div>
                  </div>
                </div>
              </div>

              <div className="min-w-0 flex-1 space-y-2 text-left text-[11px] sm:text-xs text-slate-700">
                <div className="font-black text-slate-900 text-xs sm:text-sm truncate">
                  {donorName} ({bloodGroup})
                </div>
                <p className="leading-relaxed">
                  {lang === 'bn'
                    ? 'হাসপাতাল বা ব্লাড ব্যাংকের রিসেপশনে এই স্মার্ট কার্ডটি দেখিয়ে দ্রুত রক্তদাতা হিসেবে পরিচয় নিশ্চিত করুন।'
                    : 'Present this smart donor pass at any hospital blood bank reception for quick verification.'}
                </p>
                <div className="text-[10px] font-bold text-rose-700">
                  {lang === 'bn'
                    ? 'সতর্কতা: রক্তদান সম্পূর্ণ বিনামূল্যে। যাতায়াত বা বুকিংয়ের নামে অগ্রিম টাকা দেবেন না।'
                    : 'Notice: Blood donation is 100% free. Never pay or demand advance mobile money.'}
                </div>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Card Action Footer */}
      <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
        {onEditPhotoOrInfo && (
          <button
            type="button"
            onClick={onEditPhotoOrInfo}
            className="min-h-[40px] px-3.5 py-2 rounded-xl btn-surface text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Camera className="w-3.5 h-3.5 text-rose-600 dark:text-rose-400 shrink-0" />
            <span>
              {hasSavedProfile
                ? lang === 'bn'
                  ? 'ছবি ও কার্ডের তথ্য আপডেট'
                  : 'Update Photo & Info'
                : lang === 'bn'
                ? 'ছবি ও তথ্য দিয়ে কার্ড তৈরি করুন'
                : 'Add Photo & Info'}
            </span>
          </button>
        )}

        <button
          type="button"
          onClick={handleDownloadClick}
          disabled={isDownloading}
          data-testid="download-smart-card-png"
          className="min-h-[40px] px-4 py-2 rounded-xl btn-crimson text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60 ml-auto"
        >
          <Download className="w-3.5 h-3.5 shrink-0" />
          <span>
            {isDownloading
              ? lang === 'bn'
                ? 'কার্ড তৈরি হচ্ছে...'
                : 'Generating Card...'
              : lang === 'bn'
              ? 'স্মার্ট আইডি কার্ড ডাউনলোড (.PNG)'
              : 'Download Smart Card (.PNG)'}
          </span>
        </button>
      </div>
    </section>
  );
};
