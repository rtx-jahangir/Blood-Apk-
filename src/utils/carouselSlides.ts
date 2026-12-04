import type { Language } from '../types';

export interface CarouselSlideDescriptor {
  id: string;
  imageSrc: string;
  titleBn: string;
  titleEn: string;
  captionBn: string;
  captionEn: string;
  altBn: string;
  altEn: string;
  ctaLabelBn: string;
  ctaLabelEn: string;
  actionType: 'SEARCH' | 'SOS' | 'ELIGIBILITY';
}

export function getNextSlideIndex(currentIndex: number, totalSlides: number): number {
  if (totalSlides <= 0) return 0;
  return ((currentIndex % totalSlides) + totalSlides + 1) % totalSlides;
}

export function getPrevSlideIndex(currentIndex: number, totalSlides: number): number {
  if (totalSlides <= 0) return 0;
  return (((currentIndex % totalSlides) + totalSlides - 1) % totalSlides);
}

export function clampSlideIndex(targetIndex: number, totalSlides: number): number {
  if (totalSlides <= 0) return 0;
  return ((targetIndex % totalSlides) + totalSlides) % totalSlides;
}

export function getLocalizedSlideCopy(
  slide: CarouselSlideDescriptor,
  lang: Language
): {
  title: string;
  caption: string;
  alt: string;
  ctaLabel: string;
} {
  return {
    title: lang === 'bn' ? slide.titleBn : slide.titleEn,
    caption: lang === 'bn' ? slide.captionBn : slide.captionEn,
    alt: lang === 'bn' ? slide.altBn : slide.altEn,
    ctaLabel: lang === 'bn' ? slide.ctaLabelBn : slide.ctaLabelEn,
  };
}
