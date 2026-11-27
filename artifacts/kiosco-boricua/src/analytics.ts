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

declare global {
  interface Window {
    umami?: {
      track(name: string, data?: AnalyticsData): void;
    };
  }
}

export function trackEvent<EventName extends keyof AnalyticsEventPayloads>(
  name: EventName,
  data: AnalyticsEventPayloads[EventName],
): void {
  if (typeof window === 'undefined') return;

  try {
    window.umami?.track(name, data);
  } catch {
    // Analytics must never break the game.
  }
}
