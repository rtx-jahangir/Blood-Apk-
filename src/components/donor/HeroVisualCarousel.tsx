import React, { useEffect, useState } from 'react';
import { ChevronLeft, ChevronRight, ArrowRight, Pause, Play } from 'lucide-react';
import heroConnectImg from '../../assets/images/hero_blood_connect_1796320478069.jpg';
import sosNetworkImg from '../../assets/images/sos_hospital_network_1796320478949.jpg';
import safeDonorCareImg from '../../assets/images/safe_donor_care_1796320478700.jpg';
import type { Language } from '../../types';
import {
  CarouselSlideDescriptor,
  clampSlideIndex,
  getLocalizedSlideCopy,
  getNextSlideIndex,
  getPrevSlideIndex,
} from '../../utils/carouselSlides';

const HOME_CAROUSEL_SLIDES: CarouselSlideDescriptor[] = [
  {
    id: 'verified-network',
    imageSrc: heroConnectImg,
    titleBn: '৬৪ জেলায় যাচাইকৃত রক্তদাতা নেটওয়ার্ক',
    titleEn: 'Verified 64-District Blood Donor Network',
    captionBn: 'উপরে রক্তের গ্রুপ নির্বাচন করে ১ ক্লিকেই নিকটস্থ প্রস্তুত রক্তদাতার সাথে সরাসরি কল বা WhatsApp-এ যোগাযোগ করুন।',
    captionEn: 'Pick any blood group above to connect with nearby ready donors via direct call or WhatsApp in seconds.',
    altBn: 'হাসপাতাল রিসেপশনে স্বাস্থ্যকর্মী মোবাইল ফোনে রক্তদাতার সাথে যোগাযোগ করছেন',
    altEn: 'Hospital coordinator connecting with a verified blood donor via smartphone in a bright lobby',
    ctaLabelBn: 'ডোনার ডিরেক্টরি দেখুন',
    ctaLabelEn: 'Browse Donors',
    actionType: 'SEARCH',
  },
  {
    id: 'emergency-sos',
    imageSrc: sosNetworkImg,
    titleBn: 'তাৎক্ষণিক জরুরি SOS রক্তের অ্যালার্ট',
    titleEn: 'Rapid Hospital SOS Dispatch',
    captionBn: 'রোগীর জরুরি প্রয়োজনে হাসপাতাল ও ব্যাগ সংখ্যা উল্লেখ করে SOS পোস্ট করুন — সাথে সাথে ম্যাচিং ডোনারদের কাছে বার্তা পৌঁছে যাবে।',
    captionEn: 'Post an urgent hospital blood request to alert compatible nearby donors and track responses in real time.',
    altBn: 'জরুরি হাসপাতাল প্রবেশদ্বারের সামনে অ্যাম্বুলেন্স প্রস্তুত রয়েছে',
    altEn: 'Emergency hospital entrance at dusk with an ambulance ready for urgent blood transport',
    ctaLabelBn: 'জরুরি রক্তের আবেদন',
    ctaLabelEn: 'Post Emergency SOS',
    actionType: 'SOS',
  },
  {
    id: 'safe-recovery',
    imageSrc: safeDonorCareImg,
    titleBn: '৯০-দিন নিরাপদ রিকভারি ও ডোনার কেয়ার',
    titleEn: '90-Day Safe Recovery & Donor Care',
    captionBn: 'সর্বশেষ রক্তদানের তারিখ সংরক্ষণ করুন এবং পূর্ণ রক্তের ৯০ দিন ও প্লাটিলেটের ১৪ দিনের নিরাপদ বিরতি ট্র্যাক করুন।',
    captionEn: 'Log donations to automatically monitor your 90-day whole blood and 14-day platelet readiness schedule.',
    altBn: 'পরিচ্ছন্ন ও আরামদায়ক রক্তদান কেন্দ্রের ভেতরের দৃশ্য',
    altEn: 'Calm modern blood donation clinic interior bathed in natural daylight',
    ctaLabelBn: 'যোগ্যতা যাচাই করুন',
    ctaLabelEn: 'Check Eligibility',
    actionType: 'ELIGIBILITY',
  },
];

interface HeroVisualCarouselProps {
  lang: Language;
  ecoMode?: boolean;
  onAction: (action: CarouselSlideDescriptor['actionType']) => void;
}

export const HeroVisualCarousel: React.FC<HeroVisualCarouselProps> = ({
  lang,
  ecoMode = false,
  onAction,
}) => {
  const [activeIndex, setActiveIndex] = useState(0);
  const [isPaused, setIsPaused] = useState(false);
  const [failedImages, setFailedImages] = useState<Record<string, boolean>>({});
  const [prefersReducedMotion, setPrefersReducedMotion] = useState(() =>
    typeof window !== 'undefined' && typeof window.matchMedia === 'function'
      ? window.matchMedia('(prefers-reduced-motion: reduce)').matches
      : false
  );

  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return;
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    const onChange = (event: MediaQueryListEvent) => setPrefersReducedMotion(event.matches);
    mq.addEventListener?.('change', onChange);
    return () => mq.removeEventListener?.('change', onChange);
  }, []);

  useEffect(() => {
    if (isPaused || prefersReducedMotion || ecoMode) return;
    const timer = window.setInterval(() => {
      setActiveIndex((prev) => getNextSlideIndex(prev, HOME_CAROUSEL_SLIDES.length));
    }, 6000);
    return () => window.clearInterval(timer);
  }, [isPaused, prefersReducedMotion, ecoMode]);

  const currentSlide = HOME_CAROUSEL_SLIDES[activeIndex] ?? HOME_CAROUSEL_SLIDES[0];
  const copy = getLocalizedSlideCopy(currentSlide, lang);
  const hasImageFailed = Boolean(failedImages[currentSlide.id]);

  return (
    <section
      aria-label={lang === 'bn' ? 'প্ল্যাটফর্ম ভিজ্যুয়াল পরিচিতি' : 'Platform Visual Guide'}
      onMouseEnter={() => setIsPaused(true)}
      onMouseLeave={() => setIsPaused(false)}
      className="surface-card rounded-2xl overflow-hidden"
    >
      <div className="relative aspect-[16/9] sm:aspect-[21/9] w-full bg-slate-900 overflow-hidden">
        {!hasImageFailed ? (
          <img
            src={currentSlide.imageSrc}
            alt={copy.alt}
            referrerPolicy="no-referrer"
            onError={() =>
              setFailedImages((prev) => ({
                ...prev,
                [currentSlide.id]: true,
              }))
            }
            className="w-full h-full object-cover object-center transition-opacity duration-300"
          />
        ) : (
          <div className="w-full h-full bg-gradient-to-br from-slate-900 via-slate-800 to-rose-950 flex items-center justify-center p-6">
            <svg
              viewBox="0 0 120 80"
              className="w-28 h-20 text-rose-400/60"
              aria-hidden="true"
              fill="none"
            >
              <path
                d="M60 12C60 12 36 36 36 51C36 64.2548 46.7452 75 60 75C73.2548 75 84 64.2548 84 51C84 36 60 12 60 12Z"
                stroke="currentColor"
                strokeWidth="3"
              />
              <path d="M52 52H68M60 44V60" stroke="currentColor" strokeWidth="3" strokeLinecap="round" />
            </svg>
          </div>
        )}

        {/* Scrim for guaranteed readable contrast on desktop */}
        <div className="hidden sm:block absolute inset-0 bg-gradient-to-t from-slate-950/92 via-slate-950/45 to-slate-950/15 pointer-events-none" />

        {/* Top Slide Counter & Motion Toggle */}
        <div className="absolute top-3 left-3 right-3 flex items-center justify-between gap-2">
          <span className="px-2.5 py-1 rounded-lg bg-slate-950/75 text-white/95 text-[11px] font-mono font-bold tabular-nums border border-white/15">
            {String(activeIndex + 1).padStart(2, '0')} / {String(HOME_CAROUSEL_SLIDES.length).padStart(2, '0')}
          </span>
          <button
            type="button"
            onClick={() => setIsPaused((p) => !p)}
            aria-label={
              isPaused
                ? lang === 'bn'
                  ? 'স্লাইড চালু করুন'
                  : 'Resume slideshow'
                : lang === 'bn'
                  ? 'স্লাইড থামান'
                  : 'Pause slideshow'
            }
            className="w-8 h-8 rounded-lg bg-slate-950/75 hover:bg-slate-950/90 text-white border border-white/15 flex items-center justify-center cursor-pointer"
          >
            {isPaused ? <Play className="w-3.5 h-3.5" /> : <Pause className="w-3.5 h-3.5" />}
          </button>
        </div>

        {/* Left / Right Slide Navigation */}
        <button
          type="button"
          onClick={() =>
            setActiveIndex((prev) => getPrevSlideIndex(prev, HOME_CAROUSEL_SLIDES.length))
          }
          aria-label={lang === 'bn' ? 'পূর্ববর্তী স্লাইড' : 'Previous slide'}
          className="absolute left-3 top-1/2 -translate-y-1/2 w-10 h-10 rounded-xl bg-slate-950/75 hover:bg-slate-950/95 text-white border border-white/20 flex items-center justify-center cursor-pointer"
        >
          <ChevronLeft className="w-5 h-5" />
        </button>

        <button
          type="button"
          onClick={() =>
            setActiveIndex((prev) => getNextSlideIndex(prev, HOME_CAROUSEL_SLIDES.length))
          }
          aria-label={lang === 'bn' ? 'পরবর্তী স্লাইড' : 'Next slide'}
          className="absolute right-3 top-1/2 -translate-y-1/2 w-10 h-10 rounded-xl bg-slate-950/75 hover:bg-slate-950/95 text-white border border-white/20 flex items-center justify-center cursor-pointer"
        >
          <ChevronRight className="w-5 h-5" />
        </button>

        {/* Desktop Visual Caption Overlay */}
        <div className="hidden sm:flex absolute bottom-0 inset-x-0 p-5 items-end justify-between gap-3">
          <div className="space-y-1 max-w-xl">
            <h2 className="text-xl font-black text-white leading-snug tracking-tight">
              {copy.title}
            </h2>
            <p className="text-sm text-slate-200 leading-relaxed line-clamp-2">
              {copy.caption}
            </p>
          </div>
          <button
            type="button"
            onClick={() => onAction(currentSlide.actionType)}
            className="min-h-[40px] px-4 py-2 rounded-xl btn-crimson text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0"
          >
            <span>{copy.ctaLabel}</span>
            <ArrowRight className="w-3.5 h-3.5 shrink-0" />
          </button>
        </div>
      </div>

      {/* Mobile Clean Caption Band (Below Image so Nav Arrows Never Overlap Text) */}
      <div className="sm:hidden p-4 bg-slate-900 text-white space-y-2.5">
        <h2 className="text-base font-black leading-snug tracking-tight">
          {copy.title}
        </h2>
        <p className="text-xs text-slate-300 leading-relaxed">
          {copy.caption}
        </p>
        <button
          type="button"
          onClick={() => onAction(currentSlide.actionType)}
          className="min-h-[40px] px-4 py-2 rounded-xl btn-crimson text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
        >
          <span>{copy.ctaLabel}</span>
          <ArrowRight className="w-3.5 h-3.5 shrink-0" />
        </button>
      </div>

      {/* Bottom Slide Selector Strip */}
      <div className="px-4 py-2.5 bg-slate-50 dark:bg-slate-900/70 border-t border-slate-200/80 dark:border-slate-800 flex items-center justify-between gap-3">
        <div className="flex items-center gap-2 overflow-x-auto scrollbar-none">
          {HOME_CAROUSEL_SLIDES.map((slide, idx) => {
            const isSelected = idx === activeIndex;
            const label = lang === 'bn' ? slide.titleBn : slide.titleEn;
            return (
              <button
                key={slide.id}
                type="button"
                onClick={() => setActiveIndex(clampSlideIndex(idx, HOME_CAROUSEL_SLIDES.length))}
                aria-current={isSelected ? 'true' : undefined}
                className={`min-h-[32px] px-3 py-1 rounded-lg text-[11px] font-bold cursor-pointer whitespace-nowrap transition-colors ${
                  isSelected
                    ? 'bg-[#b91c1c] text-white'
                    : 'bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-700'
                }`}
              >
                {label}
              </button>
            );
          })}
        </div>
      </div>
    </section>
  );
};
