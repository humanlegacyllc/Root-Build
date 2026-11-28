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
let analyticsPreferenceWriteFailed = false;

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
    // A failed opt-out write must not be overridden by a stale stored "true".
    if (analyticsPreferenceWriteFailed && inMemoryAnalyticsPreference !== null) {
      return inMemoryAnalyticsPreference;
    }

    try {
      const storage = window.localStorage;
      if (!storage) return inMemoryAnalyticsPreference ?? false;
      const storedPreference = storage.getItem(ANALYTICS_PREFERENCE_KEY);
      if (storedPreference === 'true') return true;
      if (storedPreference === 'false') return false;
      if (storedPreference !== null && storedPreference !== undefined) return false;
    } catch {
      // Without a readable preference, preserve an explicit choice or fail closed.
      return inMemoryAnalyticsPreference ?? false;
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
    analyticsPreferenceWriteFailed = false;
  } catch {
    // Keep an explicit choice in memory when browser storage is unavailable.
    analyticsPreferenceWriteFailed = true;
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

export function trackVerifiedUnlockOnce(checkoutSessionId: string): void {
  if (typeof window === 'undefined' || !isAnalyticsEnabled()) return;

  const storageKey = `kiosco-boricua-verified-checkout-v1:${checkoutSessionId}`;
  const storages: Storage[] = [];
  try {
    if (window.localStorage) storages.push(window.localStorage);
  } catch {
    // Try session storage when persistent storage is unavailable.
  }
  try {
    if (window.sessionStorage) storages.push(window.sessionStorage);
  } catch {
    // Keep analytics best-effort if browser storage is unavailable.
  }

  for (const storage of storages) {
    try {
      if (storage.getItem(storageKey)) return;
      storage.setItem(storageKey, '1');
      break;
    } catch {
      // Try the next available storage type.
    }
  }

  trackEvent('game_unlock_verified', { product: 'full_game', verification: 'server_confirmed' });
}
