import assert from "node:assert/strict";
import test from "node:test";
import type Stripe from "stripe";
import { FULL_GAME_SKU } from "../src/gameAccessPolicy.ts";
import { getOrCreateFullGameCheckoutSession } from "../src/checkoutSessions.ts";

const details = {
  userId: "user_checkout_test",
  customerId: "cus_checkout_test",
  priceId: "price_full_game",
  successUrl: "https://soul-food.example/?checkout=success",
  cancelUrl: "https://soul-food.example/?checkout=cancelled",
};

function makeSession(
  id: string,
  overrides: Partial<Stripe.Checkout.Session> = {},
): Stripe.Checkout.Session {
  return {
    id,
    object: "checkout.session",
    status: "open",
    mode: "payment",
    client_reference_id: details.userId,
    metadata: { userId: details.userId, sku: FULL_GAME_SKU },
    url: `https://checkout.stripe.com/${id}`,
    ...overrides,
  } as Stripe.Checkout.Session;
}

function fakeStripe(
  listOpenSessions: () => Promise<Stripe.Checkout.Session[]>,
  createSession: (params: Stripe.Checkout.SessionCreateParams) => Promise<Stripe.Checkout.Session>,
) {
  return {
    checkout: {
      sessions: {
        list: async () => ({ data: await listOpenSessions() }),
        create: createSession,
      },
    },
  } as unknown as Stripe;
}

test("parallel checkout starts for one account reuse the same active session", async () => {
  const sessions: Stripe.Checkout.Session[] = [];
  let createCount = 0;
  const stripe = fakeStripe(
    async () => sessions,
    async () => {
      createCount += 1;
      await new Promise((resolve) => setTimeout(resolve, 20));
      const session = makeSession("cs_shared_checkout");
      sessions.push(session);
      return session;
    },
  );
  const [first, second] = await Promise.all([
    getOrCreateFullGameCheckoutSession(stripe, details),
    getOrCreateFullGameCheckoutSession(stripe, details),
  ]);

  assert.equal(createCount, 1);
  assert.equal(first.id, "cs_shared_checkout");
  assert.equal(second.id, first.id);
});

test("a failed creation can be retried", async () => {
  let createCount = 0;
  const stripe = fakeStripe(
    async () => [],
    async () => {
      createCount += 1;
      if (createCount === 1) throw new Error("temporary Stripe failure");
      return makeSession("cs_retry");
    },
  );

  await assert.rejects(getOrCreateFullGameCheckoutSession(stripe, details), /temporary Stripe failure/);
  const retry = await getOrCreateFullGameCheckoutSession(stripe, details);

  assert.equal(retry.id, "cs_retry");
  assert.equal(createCount, 2);
});

test("an expired checkout session does not block a new attempt", async () => {
  let createCount = 0;
  const stripe = fakeStripe(
    async () => [makeSession("cs_expired", { status: "expired" })],
    async () => {
      createCount += 1;
      return makeSession("cs_after_expiry");
    },
  );

  const retry = await getOrCreateFullGameCheckoutSession(stripe, details);

  assert.equal(retry.id, "cs_after_expiry");
  assert.equal(createCount, 1);
});
