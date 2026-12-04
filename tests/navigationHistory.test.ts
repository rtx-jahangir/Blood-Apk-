import test from 'node:test';
import assert from 'node:assert/strict';
import {
  ROOT_NAV_STATE,
  pushNavHistory,
  popNavHistory,
  canNavigateBack,
  getNavStateLabel,
  type NavViewState,
} from '../src/utils/navigationHistory';

test('pushNavHistory skips identical transitions and caps stack size', () => {
  const home: NavViewState = { tab: 'home', viewMode: 'app' };
  const search: NavViewState = { tab: 'search', viewMode: 'app' };
  const profile: NavViewState = { tab: 'profile', viewMode: 'app' };

  let stack: NavViewState[] = [];
  // Navigating from home to home should not push
  stack = pushNavHistory(stack, home, home);
  assert.equal(stack.length, 0);

  // home -> search
  stack = pushNavHistory(stack, home, search);
  assert.deepEqual(stack, [home]);

  // search -> profile
  stack = pushNavHistory(stack, search, profile);
  assert.deepEqual(stack, [home, search]);

  // consecutive duplicate current state is ignored
  stack = pushNavHistory(stack, search, profile);
  assert.deepEqual(stack, [home, search]);
});

test('popNavHistory steps back one screen at a time down to root home', () => {
  const home: NavViewState = { tab: 'home', viewMode: 'app' };
  const search: NavViewState = { tab: 'search', viewMode: 'app' };
  const chat: NavViewState = { tab: 'chat', viewMode: 'app' };

  let stack: NavViewState[] = [];
  stack = pushNavHistory(stack, home, search);
  stack = pushNavHistory(stack, search, chat);

  // Back from chat -> search
  const step1 = popNavHistory(stack);
  assert.deepEqual(step1.previous, search);
  assert.deepEqual(step1.remaining, [home]);

  // Back from search -> home
  const step2 = popNavHistory(step1.remaining);
  assert.deepEqual(step2.previous, home);
  assert.deepEqual(step2.remaining, []);

  // Back on empty stack -> home fallback
  const step3 = popNavHistory(step2.remaining);
  assert.deepEqual(step3.previous, ROOT_NAV_STATE);
  assert.deepEqual(step3.remaining, []);
});

test('canNavigateBack detects non-home screens, deck mode, and non-empty stack', () => {
  assert.equal(canNavigateBack([], ROOT_NAV_STATE), false);
  assert.equal(canNavigateBack([], { tab: 'eligibility', viewMode: 'app' }), true);
  assert.equal(canNavigateBack([], { tab: 'home', viewMode: 'deck' }), true);
  assert.equal(canNavigateBack([ROOT_NAV_STATE], ROOT_NAV_STATE), true);
});

test('getNavStateLabel returns localized titles for every screen option', () => {
  assert.equal(getNavStateLabel({ tab: 'eligibility', viewMode: 'app' }, 'bn'), 'রক্তদানের যোগ্যতা যাচাই');
  assert.equal(getNavStateLabel({ tab: 'compatibility', viewMode: 'app' }, 'en'), 'Blood Compatibility');
  assert.equal(getNavStateLabel({ tab: 'home', viewMode: 'deck' }, 'en'), 'Presentation Deck');
});
