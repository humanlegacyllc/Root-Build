import assert from "node:assert/strict";
import test from "node:test";
import type Stripe from "stripe";
import { canRegisterAnotherDevice, FULL_GAME_PRICE_CENTS, FULL_GAME_SKU, qualifiesForFullGameEntitlement } from "../../artifacts/api-server/src/gameAccessPolicy";
import { getNextProgression, getProgressAfterUnlock } from "../../artifacts/kiosco-boricua/src/gameProgression";

function checkoutSession(overrides: Partial<Stripe.Checkout.Session> = {}): Stripe.Checkout.Session {
  return {
    id: "cs_test_full_game",
    object: "checkout.session",
    mode: "payment",
    payment_status: "paid",
    amount_total: FULL_GAME_PRICE_CENTS,
    currency: "usd",
    client_reference_id: "user_test_123",
    metadata: { userId: "user_test_123", sku: FULL_GAME_SKU },
    ...overrides,
  } as Stripe.Checkout.Session;
}

function checkoutLineItems(overrides: Partial<Stripe.LineItem> = {}): Stripe.ApiList<Stripe.LineItem> {
  return {
    object: "list",
    data: [{
      id: "li_test_full_game",
      object: "item",
      quantity: 1,
      amount_total: FULL_GAME_PRICE_CENTS,
      currency: "usd",
      ...overrides,
    } as Stripe.LineItem],
    has_more: false,
    url: "/v1/checkout/sessions/cs_test_full_game/line_items",
  } as Stripe.ApiList<Stripe.LineItem>;
}

test("an unpaid player stops at Level 1 Stage 1 without losing the completed order", () => {
  assert.deepEqual(getNextProgression({
    level: 1, stage: 1, stageOrders: 9, stageGoal: 10, stagesPerLevel: 5, unlocked: false,
  }), {
    level: 1, stage: 1, stageOrders: 0, doneStage: true, doneLevel: false, trialFinished: true,
  });
});

test("a free-trial order before the boundary keeps its current stage", () => {
  const next = getNextProgression({
    level: 1, stage: 1, stageOrders: 4, stageGoal: 10, stagesPerLevel: 5, unlocked: false,
  });
  assert.deepEqual({ level: next.level, stage: next.stage, stageOrders: next.stageOrders }, {
    level: 1, stage: 1, stageOrders: 5,
  });
  assert.equal(next.trialFinished, false);
});

test("a paid player advances beyond Stage 1 and through a level boundary", () => {
  const nextStage = getNextProgression({
    level: 1, stage: 1, stageOrders: 9, stageGoal: 10, stagesPerLevel: 5, unlocked: true,
  });
  assert.deepEqual({ level: nextStage.level, stage: nextStage.stage, trialFinished: nextStage.trialFinished }, {
    level: 1, stage: 2, trialFinished: false,
  });
  const nextLevel = getNextProgression({
    level: 1, stage: 5, stageOrders: 49, stageGoal: 50, stagesPerLevel: 5, unlocked: true,
  });
  assert.deepEqual({ level: nextLevel.level, stage: nextLevel.stage, doneLevel: nextLevel.doneLevel }, {
    level: 2, stage: 1, doneLevel: true,
  });
});

test("after paying, a completed free trial resumes at Stage 2 while older saves stay intact", () => {
  assert.deepEqual(getProgressAfterUnlock(
    { level: 1, stage: 1, stageOrders: 0 },
    true,
    false,
  ), { level: 1, stage: 2, stageOrders: 0 });
  assert.deepEqual(getProgressAfterUnlock(
    { level: 4, stage: 3, stageOrders: 2 },
    true,
    true,
  ), { level: 4, stage: 3, stageOrders: 2 });
});

test("the fourth device is blocked and removing one device makes a slot available", () => {
  assert.equal(canRegisterAnotherDevice(0), true);
  assert.equal(canRegisterAnotherDevice(2), true);
  assert.equal(canRegisterAnotherDevice(3), false);
  assert.equal(canRegisterAnotherDevice(2), true);
  assert.equal(canRegisterAnotherDevice(-1), false);
});

test("a signed paid $3.99 full-game Checkout Session qualifies for access", () => {
  assert.equal(qualifiesForFullGameEntitlement(
    "checkout.session.completed",
    checkoutSession(),
    checkoutLineItems(),
  ), true);
});

test("failed, cancelled, unpaid, or altered Checkout Sessions never qualify", () => {
  const valid = checkoutSession();
  const lineItems = checkoutLineItems();
  assert.equal(qualifiesForFullGameEntitlement("checkout.session.expired", valid, lineItems), false);
  assert.equal(qualifiesForFullGameEntitlement("checkout.session.completed", checkoutSession({ payment_status: "unpaid" }), lineItems), false);
  assert.equal(qualifiesForFullGameEntitlement("checkout.session.completed", checkoutSession({ mode: "subscription" }), lineItems), false);
  assert.equal(qualifiesForFullGameEntitlement("checkout.session.completed", checkoutSession({ amount_total: 400 }), lineItems), false);
  assert.equal(qualifiesForFullGameEntitlement("checkout.session.completed", checkoutSession({ metadata: { userId: "user_test_123", sku: "other" } }), lineItems), false);
  assert.equal(qualifiesForFullGameEntitlement("checkout.session.completed", checkoutSession({ client_reference_id: "someone_else" }), lineItems), false);
  assert.equal(qualifiesForFullGameEntitlement("checkout.session.completed", valid, checkoutLineItems({ quantity: 2 })), false);
  assert.equal(qualifiesForFullGameEntitlement("checkout.session.completed", valid, checkoutLineItems({ amount_total: 400 })), false);
});
