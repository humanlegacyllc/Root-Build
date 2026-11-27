import assert from "node:assert/strict";
import test from "node:test";
import type Stripe from "stripe";
import { getEntitlementChange, qualifiesForFullGameEntitlement } from "../src/gameAccessPolicy.ts";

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
