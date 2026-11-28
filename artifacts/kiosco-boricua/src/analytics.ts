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
