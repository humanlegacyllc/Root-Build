import { trackEvent } from './analytics';

export type UnlockOfferSource = 'trial_completion' | 'game_start' | 'settings_menu';

type CheckoutBody = {
  url?: string;
  error?: string;
  message?: string;
  registeredDevices?: Array<{ id: string; userId: string; label: string; createdAt: string; lastSeenAt: string }>;
  maxDevices?: number;
};

export type CheckoutSessionResult =
  | { kind: 'ready'; url: string }
  | { kind: 'device_limit'; body: CheckoutBody };

export async function requestCheckoutSession(
  source: UnlockOfferSource,
  fetcher: typeof fetch = fetch,
): Promise<CheckoutSessionResult> {
  const response = await fetcher('/api/game/checkout', {
    method: 'POST',
    credentials: 'include',
  });
  const body = await response.json() as CheckoutBody;

  if (response.status === 403 && body.error === 'device_limit') {
    return { kind: 'device_limit', body };
  }
  if (!response.ok || !body.url) {
    throw new Error(body.message || body.error || 'Checkout could not be started. Please try again.');
  }

  trackEvent('checkout_start', {
    product: 'full_game',
    provider: 'stripe',
    source: source,
  });
  return { kind: 'ready', url: body.url };
}
