import type Stripe from "stripe";

export const DEVICE_LIMIT = 3;
export const FULL_GAME_SKU = "soul-food-full-game";
export const FULL_GAME_PRICE_CENTS = 399;

export function canRegisterAnotherDevice(registeredDeviceCount: number, limit = DEVICE_LIMIT): boolean {
  return Number.isInteger(registeredDeviceCount) && registeredDeviceCount >= 0 && registeredDeviceCount < limit;
}

export function qualifiesForFullGameEntitlement(
  eventType: string,
  session: Stripe.Checkout.Session,
  lineItems: Stripe.ApiList<Stripe.LineItem>,
): boolean {
  const lineItem = lineItems.data[0];
  return (
    (eventType === "checkout.session.completed" || eventType === "checkout.session.async_payment_succeeded") &&
    session.mode === "payment" &&
    session.payment_status === "paid" &&
    session.amount_total === FULL_GAME_PRICE_CENTS &&
    session.currency === "usd" &&
    session.metadata?.sku === FULL_GAME_SKU &&
    Boolean(session.metadata.userId) &&
    session.client_reference_id === session.metadata.userId &&
    lineItems.data.length === 1 &&
    lineItem?.quantity === 1 &&
    lineItem.amount_total === FULL_GAME_PRICE_CENTS &&
    lineItem.currency === "usd"
  );
}
