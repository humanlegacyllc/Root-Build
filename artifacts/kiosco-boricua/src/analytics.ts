type AnalyticsEventPayloads = {
  account_signup: { method: 'clerk' };
  checkout_cancel: { product: 'full_game' };
  game_unlock_verified: { product: 'full_game'; verification: 'server_confirmed' };
  checkout_start: {
    product: 'full_game';
    provider: 'stripe';
    source: 'trial_completion' | 'game_start' | 'settings_menu';
  };
  device_removed: { remaining_devices: number };
  unlock_offer_dismissed: {
    product: 'full_game';
    source: 'trial_completion' | 'game_start' | 'settings_menu';
  };
  unlock_offer_viewed: {
    product: 'full_game';
    source: 'trial_completion' | 'game_start' | 'settings_menu';
  };
  free_trial_completed: { product: 'full_game' };
};

type AnalyticsData = Record<string, string | number | boolean>;

export const OPTIONAL_ANALYTICS_EVENTS = [
  { name: 'account_signup', purpose: 'See whether account creation is working.' },
  { name: 'checkout_cancel', purpose: 'Understand when players leave the full-game checkout flow.' },
  { name: 'game_unlock_verified', purpose: 'Measure successful full-game unlocks confirmed by the server.' },
  { name: 'checkout_start', purpose: 'Understand which game flow leads players to checkout.' },
  { name: 'device_removed', purpose: 'Understand use of device management using only the remaining device count.' },
  { name: 'unlock_offer_dismissed', purpose: 'Learn when and where players dismiss a full-game offer.' },
  { name: 'unlock_offer_viewed', purpose: 'Learn when and where players see a full-game offer.' },
  { name: 'free_trial_completed', purpose: 'Measure how often players finish the free trial.' },
] as const satisfies ReadonlyArray<{
  name: keyof AnalyticsEventPayloads;
  purpose: string;
}>;

const ANALYTICS_PREFERENCE_KEY = 'kiosco-boricua-optional-analytics-v1';
let inMemoryAnalyticsPreference: boolean | null = null;
let analyticsPreferenceSyncPending = false;

declare global {
  interface Window {
    umami?: {
      track(name: string, data?: AnalyticsData): void;
    };
  }
}

export function isAnalyticsEnabled(): boolean {
  if (analyticsPreferenceSyncPending) return false;
  return getAnalyticsPreference();
}

export function getAnalyticsPreference(): boolean {
  if (typeof window !== 'undefined') {
    try {
      const storedPreference = window.localStorage?.getItem(ANALYTICS_PREFERENCE_KEY);
      if (storedPreference === 'true') return true;
      if (storedPreference === 'false') return false;
    } catch {
      // Fall back to the in-memory preference when browser storage is unavailable.
    }
  }

  return inMemoryAnalyticsPreference ?? true;
}

export function setAnalyticsPreferenceSyncPending(pending: boolean): void {
  analyticsPreferenceSyncPending = pending;
}

export function setAnalyticsEnabled(enabled: boolean): void {
  inMemoryAnalyticsPreference = enabled;
  if (typeof window === 'undefined') return;

  try {
    window.localStorage?.setItem(ANALYTICS_PREFERENCE_KEY, String(enabled));
  } catch {
    // Keep the preference in memory even when browser storage is unavailable.
  }
}

export function trackEvent<EventName extends keyof AnalyticsEventPayloads>(
  name: EventName,
  data: AnalyticsEventPayloads[EventName],
): void {
  if (typeof window === 'undefined' || !isAnalyticsEnabled()) return;

  try {
    window.umami?.track(name, data);
  } catch {
    // Analytics must never break the game.
  }
}
