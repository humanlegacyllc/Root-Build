import type Stripe from "stripe";
import { db } from "@workspace/db";
import { sql } from "drizzle-orm";
import { FULL_GAME_SKU } from "./gameAccessPolicy";

type UserCheckoutLock = <T>(userId: string, work: () => Promise<T>) => Promise<T>;

const withUserCheckoutLock: UserCheckoutLock = (userId, work) =>
  db.transaction(async (tx) => {
    await tx.execute(sql`SELECT pg_advisory_xact_lock(hashtext(${"soul-food-checkout:" + userId}))`);
    return work();
  });

type CheckoutDetails = {
  userId: string;
  customerId: string;
  priceId: string;
  successUrl: string;
  cancelUrl: string;
};

export async function getOrCreateFullGameCheckoutSession(
  stripe: Stripe,
  details: CheckoutDetails,
  lockUser: UserCheckoutLock = withUserCheckoutLock,
): Promise<Stripe.Checkout.Session> {
  return lockUser(details.userId, async () => {
    const openSessions = await stripe.checkout.sessions.list({
      customer: details.customerId,
      status: "open",
      limit: 100,
    });
    const existingSession = openSessions.data.find((session) =>
      session.status === "open" &&
      session.mode === "payment" &&
      session.client_reference_id === details.userId &&
      session.metadata?.userId === details.userId &&
      session.metadata?.sku === FULL_GAME_SKU &&
      Boolean(session.url),
    );
    if (existingSession) return existingSession;

    return stripe.checkout.sessions.create({
      mode: "payment",
      customer: details.customerId,
      // Let Stripe's Managed Payments configuration select compatible methods.
      line_items: [{ price: details.priceId, quantity: 1 }],
      client_reference_id: details.userId,
      metadata: { userId: details.userId, sku: FULL_GAME_SKU },
      success_url: details.successUrl,
      cancel_url: details.cancelUrl,
    });
  });
}
