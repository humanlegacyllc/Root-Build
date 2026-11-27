import { eq } from "drizzle-orm";
import type Stripe from "stripe";
import { db, gameAccountsTable, gameEntitlementsTable } from "@workspace/db";
import { FULL_GAME_PRICE_CENTS, FULL_GAME_SKU, matchesFullGameCheckout } from "./gameAccessPolicy";
import { getUncachableStripeClient } from "./stripeClient";

export async function getFullGameProductAndPrice(stripe: Stripe): Promise<{ productId: string; priceId: string }> {
  const products = await stripe.products.search({
    query: `active:'true' AND metadata['sku']:'${FULL_GAME_SKU}'`,
    limit: 10,
  });
  if (products.data.length !== 1) throw new Error("The full-game product is not configured.");
  const prices = await stripe.prices.list({ product: products.data[0].id, active: true, limit: 100 });
  const matching = prices.data.filter((price) =>
    price.unit_amount === FULL_GAME_PRICE_CENTS &&
    price.currency === "usd" &&
    price.type === "one_time",
  );
  if (matching.length !== 1) throw new Error("The full-game one-time price is not configured.");
  return { productId: products.data[0].id, priceId: matching[0].id };
}

export async function verifyFullGameCheckoutSession(sessionId: string, userId: string) {
  const stripe = await getUncachableStripeClient();
  const [session, account, expected] = await Promise.all([
    stripe.checkout.sessions.retrieve(sessionId),
    db.select().from(gameAccountsTable).where(eq(gameAccountsTable.userId, userId)).limit(1)
      .then((rows) => rows[0]),
    getFullGameProductAndPrice(stripe),
  ]);
  const lineItems = await stripe.checkout.sessions.listLineItems(session.id, { limit: 2 });
  const matchesPurchase = Boolean(
    account?.stripeCustomerId &&
    matchesFullGameCheckout(session, lineItems, {
      userId,
      stripeCustomerId: account.stripeCustomerId,
      ...expected,
    }),
  );
  return {
    session,
    matchesPurchase,
    paid: session.status === "complete" && session.payment_status === "paid",
  };
}

export async function grantFullGameEntitlement(
  userId: string,
  session: Stripe.Checkout.Session,
): Promise<{ unlocked: boolean; recovered: boolean }> {
  const paymentIntentId = typeof session.payment_intent === "string"
    ? session.payment_intent
    : session.payment_intent?.id ?? null;
  const customerId = typeof session.customer === "string"
    ? session.customer
    : session.customer?.id ?? null;

  return db.transaction(async (tx) => {
    await tx.insert(gameEntitlementsTable).values({
      userId,
      checkoutSessionId: session.id,
      paymentIntentId,
      stripeCustomerId: customerId,
    }).onConflictDoNothing();

    const [sessionOwner] = await tx.select({ userId: gameEntitlementsTable.userId })
      .from(gameEntitlementsTable)
      .where(eq(gameEntitlementsTable.checkoutSessionId, session.id))
      .limit(1);
    const [accountEntitlement] = await tx.select({ checkoutSessionId: gameEntitlementsTable.checkoutSessionId })
      .from(gameEntitlementsTable)
      .where(eq(gameEntitlementsTable.userId, userId))
      .limit(1);
    const recovered = sessionOwner?.userId === userId &&
      accountEntitlement?.checkoutSessionId === session.id;
    return { unlocked: Boolean(accountEntitlement), recovered };
  });
}
