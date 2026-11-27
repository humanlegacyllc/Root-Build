import { and, eq, isNotNull, isNull, or } from "drizzle-orm";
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

export async function getSupportEntitlementStatus(userId: string): Promise<{
  unlocked: boolean;
  accessRevokedReason: "full_refund" | "dispute_lost" | null;
}> {
  const [entitlement] = await db.select({
    revokedAt: gameEntitlementsTable.revokedAt,
    revocationReason: gameEntitlementsTable.revocationReason,
  }).from(gameEntitlementsTable)
    .where(eq(gameEntitlementsTable.userId, userId))
    .limit(1);

  const unlocked = Boolean(entitlement && !entitlement.revokedAt);
  const accessRevokedReason = !unlocked &&
      (entitlement?.revocationReason === "full_refund" || entitlement?.revocationReason === "dispute_lost")
    ? entitlement.revocationReason
    : null;
  return { unlocked, accessRevokedReason };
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
    const values = {
      userId,
      checkoutSessionId: session.id,
      paymentIntentId,
      stripeCustomerId: customerId,
      revokedAt: null,
      revocationReason: null,
    };
    await tx.insert(gameEntitlementsTable).values(values).onConflictDoNothing();

    let [accountEntitlement] = await tx.select().from(gameEntitlementsTable)
      .where(eq(gameEntitlementsTable.userId, userId))
      .limit(1);
    const recovered = accountEntitlement?.checkoutSessionId === session.id;

    // A new purchase can replace a revoked purchase, but replaying the original
    // Checkout event must never reactivate a refunded or lost-dispute purchase.
    if (
      accountEntitlement &&
      accountEntitlement.checkoutSessionId !== session.id &&
      accountEntitlement.revokedAt
    ) {
      [accountEntitlement] = await tx.update(gameEntitlementsTable)
        .set(values)
        .where(and(
          eq(gameEntitlementsTable.userId, userId),
          eq(gameEntitlementsTable.checkoutSessionId, accountEntitlement.checkoutSessionId),
          isNotNull(gameEntitlementsTable.revokedAt),
        ))
        .returning();
    }

    const [sessionOwner] = await tx.select({ userId: gameEntitlementsTable.userId })
      .from(gameEntitlementsTable)
      .where(eq(gameEntitlementsTable.checkoutSessionId, session.id))
      .limit(1);
    const ownsSession = sessionOwner?.userId === userId &&
      accountEntitlement?.checkoutSessionId === session.id;
    return {
      unlocked: Boolean(accountEntitlement && !accountEntitlement.revokedAt),
      recovered: ownsSession && recovered,
    };
  });
}

export async function revokeFullGameEntitlement(
  paymentIntentId: string,
  reason: "full_refund" | "dispute_lost",
): Promise<void> {
  const revokedAt = new Date();
  const conditions = reason === "full_refund"
    ? eq(gameEntitlementsTable.paymentIntentId, paymentIntentId)
    : and(
      eq(gameEntitlementsTable.paymentIntentId, paymentIntentId),
      or(
        isNull(gameEntitlementsTable.revocationReason),
        eq(gameEntitlementsTable.revocationReason, "dispute_lost"),
      ),
    );
  await db.update(gameEntitlementsTable)
    .set({ revokedAt, revocationReason: reason })
    .where(conditions);
}

export async function restoreGameEntitlementAfterDisputeWin(paymentIntentId: string): Promise<void> {
  await db.update(gameEntitlementsTable)
    .set({ revokedAt: null, revocationReason: null })
    .where(and(
      eq(gameEntitlementsTable.paymentIntentId, paymentIntentId),
      eq(gameEntitlementsTable.revocationReason, "dispute_lost"),
    ));
}
