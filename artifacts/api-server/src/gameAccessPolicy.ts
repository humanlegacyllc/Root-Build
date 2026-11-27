import type Stripe from "stripe";

export const DEVICE_LIMIT = 3;
export const FULL_GAME_SKU = "soul-food-full-game";
export const FULL_GAME_PRICE_CENTS = 399;

export function canRegisterAnotherDevice(registeredDeviceCount: number, limit = DEVICE_LIMIT): boolean {
  return Number.isInteger(registeredDeviceCount) && registeredDeviceCount >= 0 && registeredDeviceCount < limit;
}

export function matchesFullGameCheckout(
  session: Stripe.Checkout.Session,
  lineItems: Stripe.ApiList<Stripe.LineItem>,
  expected: {
    userId: string;
    stripeCustomerId: string;
    productId: string;
    priceId: string;
  },
): boolean {
  const lineItem = lineItems.data[0];
  const lineProductId = typeof lineItem?.price?.product === "string"
    ? lineItem.price.product
    : lineItem?.price?.product.id;
  const sessionCustomerId = typeof session.customer === "string"
    ? session.customer
    : session.customer?.id;
  return (
    session.mode === "payment" &&
    session.amount_total === FULL_GAME_PRICE_CENTS &&
    session.currency === "usd" &&
    session.metadata?.sku === FULL_GAME_SKU &&
    session.metadata.userId === expected.userId &&
    session.client_reference_id === expected.userId &&
    sessionCustomerId === expected.stripeCustomerId &&
    lineItems.data.length === 1 &&
    lineItem?.quantity === 1 &&
    lineItem.amount_total === FULL_GAME_PRICE_CENTS &&
    lineItem.currency === "usd" &&
    lineItem.price?.id === expected.priceId &&
    lineProductId === expected.productId
  );
}

export function qualifiesForFullGameEntitlement(
  eventType: string,
  session: Stripe.Checkout.Session,
  lineItems: Stripe.ApiList<Stripe.LineItem>,
  expected: {
    userId: string;
    stripeCustomerId: string;
    productId: string;
    priceId: string;
  },
): boolean {
  return (
    (eventType === "checkout.session.completed" || eventType === "checkout.session.async_payment_succeeded") &&
    session.status === "complete" &&
    session.payment_status === "paid" &&
    matchesFullGameCheckout(session, lineItems, expected)
  );
}
