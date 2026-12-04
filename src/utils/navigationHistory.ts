import type { ActiveTab, Language } from '../types';

export interface NavViewState {
  tab: ActiveTab;
  viewMode: 'app' | 'deck';
}

export const ROOT_NAV_STATE: NavViewState = {
  tab: 'home',
  viewMode: 'app',
};

const MAX_HISTORY_ENTRIES = 32;

export function isSameNavState(a: NavViewState, b: NavViewState): boolean {
  return a.tab === b.tab && a.viewMode === b.viewMode;
}

/**
 * Push a transition onto the navigation stack only when moving to a genuinely
 * different destination, preventing consecutive duplicate entries.
 */
export function pushNavHistory(
  history: NavViewState[],
  current: NavViewState,
  next: NavViewState
): NavViewState[] {
  if (isSameNavState(current, next)) {
    return history;
  }
  const top = history[history.length - 1];
  if (top && isSameNavState(top, current)) {
    return history;
  }
  const nextHistory = [...history, current];
  if (nextHistory.length > MAX_HISTORY_ENTRIES) {
    return nextHistory.slice(nextHistory.length - MAX_HISTORY_ENTRIES);
  }
  return nextHistory;
}

/**
 * Pop the most recent previous screen from history, defaulting cleanly to Home.
 */
export function popNavHistory(history: NavViewState[]): {
  previous: NavViewState;
  remaining: NavViewState[];
} {
  if (history.length === 0) {
    return {
      previous: ROOT_NAV_STATE,
      remaining: [],
    };
  }
  const remaining = history.slice(0, -1);
  const previous = history[history.length - 1] ?? ROOT_NAV_STATE;
  return { previous, remaining };
}

export function canNavigateBack(
  history: NavViewState[],
  current: NavViewState
): boolean {
  return history.length > 0 || current.tab !== 'home' || current.viewMode === 'deck';
}

export function getNavStateLabel(
  state: NavViewState,
  lang: Language
): string {
  if (state.viewMode === 'deck') {
    return lang === 'bn' ? 'প্রেজেন্টেশন ওভারভিউ' : 'Presentation Deck';
  }
  switch (state.tab) {
    case 'home':
      return lang === 'bn' ? 'হোম' : 'Home';
    case 'onboarding':
      return lang === 'bn' ? 'ব্লাড হেল্প গাইড' : 'Blood Help';
    case 'search':
      return lang === 'bn' ? 'রক্তদাতা খুঁজুন' : 'Find Donors';
    case 'requests':
      return lang === 'bn' ? 'জরুরি রক্তের আবেদন' : 'Emergency Requests';
    case 'map':
      return lang === 'bn' ? 'লাইভ হাসপাতাল ও ম্যাপ' : 'Live GPS Map';
    case 'chat':
      return lang === 'bn' ? 'সরাসরি চ্যাট' : 'Live Chat';
    case 'badges':
      return lang === 'bn' ? 'ডোনার সম্মাননা' : 'Achievements';
    case 'profile':
      return lang === 'bn' ? 'আমার প্রোফাইল ও আইডি' : 'My Profile & ID';
    case 'compatibility':
      return lang === 'bn' ? 'রক্তের গ্রুপ সামঞ্জস্যতা' : 'Blood Compatibility';
    case 'eligibility':
      return lang === 'bn' ? 'রক্তদানের যোগ্যতা যাচাই' : 'Eligibility Check';
    case 'security':
      return lang === 'bn' ? 'নিরাপত্তা লগ' : 'Security Audit';
    case 'admin':
      return lang === 'bn' ? 'অ্যাডমিন প্যানেল' : 'Admin Portal';
    default:
      return lang === 'bn' ? 'হোম' : 'Home';
  }
}
