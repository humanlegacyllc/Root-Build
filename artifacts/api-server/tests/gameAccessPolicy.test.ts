import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import test from "node:test";
import type Stripe from "stripe";
import { and, eq, inArray } from "drizzle-orm";
import { db, gameEntitlementsTable, pool } from "@workspace/db";
import {
  getEntitlementChange,
  isAuthorizedSupportUser,
  qualifiesForFullGameEntitlement,
} from "../src/gameAccessPolicy.ts";
import {
  grantFullGameEntitlement,
  getSupportEntitlementStatus,
  revokeFullGameEntitlement,
} from "../src/gameEntitlement.ts";
import { processClosedDispute } from "../src/webhookHandlers.ts";

const expected = {
  userId: "user_1",
  stripeCustomerId: "cus_1",
  productId: "prod_full_game",
  priceId: "price_full_game",
};

function makeCheckout(
  sessionOverrides: Partial<Stripe.Checkout.Session> = {},
  lineItemOverrides: Partial<Stripe.LineItem> = {},
) {
  const session = {
    id: "cs_test_example",
    object: "checkout.session",
    mode: "payment",
    status: "complete",
    payment_status: "paid",
    amount_total: 399,
    currency: "usd",
    metadata: { userId: expected.userId, sku: "soul-food-full-game" },
    client_reference_id: expected.userId,
    customer: expected.stripeCustomerId,
    ...sessionOverrides,
  } as Stripe.Checkout.Session;
  const lineItems = {
    object: "list",
    data: [{
      id: "li_example",
      object: "item",
      quantity: 1,
      amount_total: 399,
      currency: "usd",
      price: { id: expected.priceId, product: expected.productId },
      ...lineItemOverrides,
    }],
    has_more: false,
    url: "/v1/checkout/sessions/cs_test_example/line_items",
  } as unknown as Stripe.ApiList<Stripe.LineItem>;
  return { session, lineItems };
}

test("a completed paid session for the expected account, product, and price qualifies", () => {
  const { session, lineItems } = makeCheckout();
  assert.equal(qualifiesForFullGameEntitlement("checkout.session.completed", session, lineItems, expected), true);
  assert.equal(qualifiesForFullGameEntitlement("checkout.session.async_payment_succeeded", session, lineItems, expected), true);
});

test("checkout recovery rejects mismatched account, customer, product, amount, and payment state", () => {
  const mismatches: Array<[Partial<Stripe.Checkout.Session>, Partial<Stripe.LineItem>]> = [
    [{ metadata: { userId: "another_user", sku: "soul-food-full-game" } }, {}],
    [{ customer: "cus_another_account" }, {}],
    [{ client_reference_id: "another_user" }, {}],
    [{}, { price: { id: expected.priceId, product: "prod_another_product" } as Stripe.Price }],
    [{}, { price: { id: "price_another_product", product: expected.productId } as Stripe.Price }],
    [{ amount_total: 398 }, {}],
    [{ payment_status: "unpaid" }, {}],
  ];
  for (const [sessionOverrides, lineItemOverrides] of mismatches) {
    const { session, lineItems } = makeCheckout(sessionOverrides, lineItemOverrides);
    assert.equal(qualifiesForFullGameEntitlement("checkout.session.completed", session, lineItems, expected), false);
  }
});

test("only successful Checkout Session events can grant access", () => {
  const { session, lineItems } = makeCheckout();
  assert.equal(qualifiesForFullGameEntitlement("checkout.session.expired", session, lineItems, expected), false);
  assert.equal(qualifiesForFullGameEntitlement(
    "checkout.session.completed",
    { ...session, status: "open" },
    lineItems,
    expected,
  ), false);
});

test("a full refund revokes access, including repeated refund deliveries", () => {
  const refundedCharge = { amount: 399, amount_refunded: 399 };
  assert.equal(getEntitlementChange("charge.refunded", refundedCharge), "full_refund");
  // Reapplying the same decision is safe: the stored state remains full_refund.
  assert.equal(getEntitlementChange("charge.refunded", refundedCharge), "full_refund");
});

test("partial and failed refunds do not revoke access", () => {
  assert.equal(getEntitlementChange("charge.refunded", { amount: 399, amount_refunded: 100 }), null);
  assert.equal(getEntitlementChange("refund.failed", { amount: 399, amount_refunded: 399 }), null);
});

test("disputes revoke access only when lost and restore it when won", () => {
  assert.equal(getEntitlementChange("charge.dispute.created", { status: "under_review" }), null);
  assert.equal(getEntitlementChange("charge.dispute.closed", { status: "lost" }), "dispute_lost");
  assert.equal(getEntitlementChange("charge.dispute.closed", { status: "won" }), "dispute_won");
});

test("support lookup allowlist matches exact configured Clerk user IDs", () => {
  assert.equal(isAuthorizedSupportUser("user_support_1", "user_support_1, user_support_2"), true);
  assert.equal(isAuthorizedSupportUser("user_support", "user_support_1"), false);
  assert.equal(isAuthorizedSupportUser("user_support_1", undefined), false);
  assert.equal(isAuthorizedSupportUser("user_support_1", " , "), false);
});

test("database entitlement state survives refund, replacement purchase, and dispute outcomes", async (t) => {
  t.after(async () => pool.end());

  const suffix = randomUUID();
  const refundedUserId = `entitlement-refund-${suffix}`;
  const disputeUserId = `entitlement-dispute-${suffix}`;
  const refundedDisputeUserId = `entitlement-refunded-dispute-${suffix}`;
  const retryUserId = `entitlement-webhook-retry-${suffix}`;
  const userIds = [refundedUserId, disputeUserId, refundedDisputeUserId, retryUserId];
  const checkout = (id: string, paymentIntentId: string) => ({
    id,
    payment_intent: paymentIntentId,
    customer: `cus_test_${suffix}`,
  }) as Stripe.Checkout.Session;

  try {
    const originalPurchase = checkout(`cs_original_${suffix}`, `pi_original_${suffix}`);
    const replacementPurchase = checkout(`cs_replacement_${suffix}`, `pi_replacement_${suffix}`);

    const paidSession = checkout(`cs_paid_retry_${suffix}`, `pi_paid_retry_${suffix}`);
    let syncAttempts = 0;
    const deliverPaidWebhook = async () => {
      syncAttempts += 1;
      if (syncAttempts === 1) throw new Error("Temporary Stripe synchronization failure.");
      return grantFullGameEntitlement(retryUserId, paidSession);
    };

    await assert.rejects(deliverPaidWebhook, /Temporary Stripe synchronization failure/);
    assert.deepEqual(
      await db.select().from(gameEntitlementsTable)
        .where(eq(gameEntitlementsTable.userId, retryUserId)),
      [],
      "a failed synchronization must not create a partial entitlement",
    );

    assert.equal((await deliverPaidWebhook()).unlocked, true, "the retry should grant the paid session");
    assert.equal((await deliverPaidWebhook()).unlocked, true, "a repeated delivery should remain idempotent");
    const retryEntitlements = await db.select().from(gameEntitlementsTable)
      .where(eq(gameEntitlementsTable.userId, retryUserId));
    assert.equal(retryEntitlements.length, 1);
    assert.equal(retryEntitlements[0]?.userId, retryUserId);
    assert.equal(retryEntitlements[0]?.checkoutSessionId, paidSession.id);
    assert.equal(retryEntitlements[0]?.paymentIntentId, `pi_paid_retry_${suffix}`);
    assert.equal(retryEntitlements[0]?.stripeCustomerId, `cus_test_${suffix}`);

    assert.equal((await grantFullGameEntitlement(refundedUserId, originalPurchase)).unlocked, true);
    assert.deepEqual(await getSupportEntitlementStatus(refundedUserId), {
      unlocked: true,
      accessRevokedReason: null,
    });
    await revokeFullGameEntitlement(`pi_original_${suffix}`, "full_refund");
    assert.deepEqual(await getSupportEntitlementStatus(refundedUserId), {
      unlocked: false,
      accessRevokedReason: "full_refund",
    });
    const replayAfterRefund = await grantFullGameEntitlement(refundedUserId, originalPurchase);
    assert.equal(replayAfterRefund.unlocked, false, "replaying the refunded checkout must not restore access");

    const [stillRefunded] = await db.select().from(gameEntitlementsTable)
      .where(eq(gameEntitlementsTable.userId, refundedUserId));
    assert.equal(stillRefunded?.checkoutSessionId, originalPurchase.id);
    assert.ok(stillRefunded?.revokedAt);
    assert.equal(stillRefunded?.revocationReason, "full_refund");

    assert.equal((await grantFullGameEntitlement(refundedUserId, replacementPurchase)).unlocked, true);
    const [replacementEntitlement] = await db.select().from(gameEntitlementsTable)
      .where(eq(gameEntitlementsTable.userId, refundedUserId));
    assert.equal(replacementEntitlement?.checkoutSessionId, replacementPurchase.id);
    assert.equal(replacementEntitlement?.paymentIntentId, `pi_replacement_${suffix}`);
    assert.equal(replacementEntitlement?.revokedAt, null);
    assert.equal(replacementEntitlement?.revocationReason, null);
    assert.deepEqual(await getSupportEntitlementStatus(refundedUserId), {
      unlocked: true,
      accessRevokedReason: null,
    });

    await revokeFullGameEntitlement(`pi_original_${suffix}`, "full_refund");
    const [afterOldRefund] = await db.select().from(gameEntitlementsTable)
      .where(eq(gameEntitlementsTable.userId, refundedUserId));
    assert.equal(afterOldRefund?.checkoutSessionId, replacementPurchase.id);
    assert.equal(afterOldRefund?.paymentIntentId, `pi_replacement_${suffix}`);
    assert.equal(afterOldRefund?.revokedAt, null);
    assert.equal(afterOldRefund?.revocationReason, null);
    assert.deepEqual(await getSupportEntitlementStatus(refundedUserId), {
      unlocked: true,
      accessRevokedReason: null,
    });

    const replayAfterReplacement = await grantFullGameEntitlement(refundedUserId, originalPurchase);
    assert.equal(replayAfterReplacement.unlocked, true, "the replacement purchase must remain active");
    const [afterOldEventReplay] = await db.select().from(gameEntitlementsTable)
      .where(eq(gameEntitlementsTable.userId, refundedUserId));
    assert.equal(afterOldEventReplay?.checkoutSessionId, replacementPurchase.id);
    assert.equal(afterOldEventReplay?.revokedAt, null);

    await grantFullGameEntitlement(disputeUserId, checkout(`cs_dispute_${suffix}`, `pi_dispute_${suffix}`));
    const disputeId = `dp_dispute_${suffix}`;
    const disputeSnapshot = (status: "lost" | "won") => ({
      id: disputeId,
      payment_intent: `pi_dispute_${suffix}`,
      status,
    });
    const deliverClosedDispute = async (
      eventStatus: "lost" | "won",
      currentStatus: "lost" | "won",
    ) => processClosedDispute(disputeSnapshot(eventStatus), async (requestedDisputeId) => {
      assert.equal(requestedDisputeId, disputeId);
      return disputeSnapshot(currentStatus);
    });

    // An old lost delivery must not revoke access after Stripe says the dispute was won.
    await deliverClosedDispute("lost", "won");
    assert.deepEqual(await getSupportEntitlementStatus(disputeUserId), {
      unlocked: true,
      accessRevokedReason: null,
    });

    // An old won delivery must not restore access after Stripe says the dispute was lost.
    await deliverClosedDispute("won", "lost");
    assert.deepEqual(await getSupportEntitlementStatus(disputeUserId), {
      unlocked: false,
      accessRevokedReason: "dispute_lost",
    });
    const [lostDispute] = await db.select().from(gameEntitlementsTable)
      .where(eq(gameEntitlementsTable.userId, disputeUserId));
    assert.equal(lostDispute?.revocationReason, "dispute_lost");

    // A later current win restores access even when its delivery carries an old lost state.
    await deliverClosedDispute("lost", "won");
    assert.deepEqual(await getSupportEntitlementStatus(disputeUserId), {
      unlocked: true,
      accessRevokedReason: null,
    });
    const [wonDispute] = await db.select().from(gameEntitlementsTable)
      .where(eq(gameEntitlementsTable.userId, disputeUserId));
    assert.equal(wonDispute?.revokedAt, null);
    assert.equal(wonDispute?.revocationReason, null);

    await grantFullGameEntitlement(
      refundedDisputeUserId,
      checkout(`cs_full_refund_dispute_${suffix}`, `pi_full_refund_dispute_${suffix}`),
    );
    await revokeFullGameEntitlement(`pi_full_refund_dispute_${suffix}`, "full_refund");
    const fullRefundDispute = (status: "lost" | "won") => ({
      id: `dp_full_refund_${suffix}`,
      payment_intent: `pi_full_refund_dispute_${suffix}`,
      status,
    });
    await processClosedDispute(fullRefundDispute("won"), async () => fullRefundDispute("lost"));
    await processClosedDispute(fullRefundDispute("lost"), async () => fullRefundDispute("won"));
    const [fullRefundStillRevoked] = await db.select().from(gameEntitlementsTable)
      .where(and(
        eq(gameEntitlementsTable.userId, refundedDisputeUserId),
        eq(gameEntitlementsTable.paymentIntentId, `pi_full_refund_dispute_${suffix}`),
      ));
    assert.equal(fullRefundStillRevoked?.revocationReason, "full_refund");
    assert.ok(fullRefundStillRevoked?.revokedAt);
  } finally {
    await db.delete(gameEntitlementsTable)
      .where(inArray(gameEntitlementsTable.userId, userIds));
  }
});
