import { eq } from "drizzle-orm";
import { expect, test, type Browser, type Page } from "@playwright/test";
import type Stripe from "stripe";
import { db, gameAccountsTable, gameEntitlementsTable } from "@workspace/db";
import { createTestAccount, deleteTestAccount, signInTestUser } from "./test-account";
import { getStripeWebhookSecret, getUncachableStripeClient } from "../../api-server/src/stripeClient";

test("signed-out checkout recovery cannot change an account entitlement", async ({ page, browser }) => {
  const userId = await createTestAccount(page, true);
  let anonymousContext: Awaited<ReturnType<Browser["newContext"]>> | undefined;
  try {
    anonymousContext = await browser.newContext();
    const beforeRows = await db.select({
      userId: gameEntitlementsTable.userId,
      checkoutSessionId: gameEntitlementsTable.checkoutSessionId,
      paymentIntentId: gameEntitlementsTable.paymentIntentId,
      stripeCustomerId: gameEntitlementsTable.stripeCustomerId,
      revokedAt: gameEntitlementsTable.revokedAt,
      revocationReason: gameEntitlementsTable.revocationReason,
    }).from(gameEntitlementsTable)
      .where(eq(gameEntitlementsTable.userId, userId))
      .limit(1);
    expect(beforeRows).toHaveLength(1);

    const anonymousPage = await anonymousContext.newPage();
    await anonymousPage.goto("/");
    const recovery = await anonymousPage.evaluate(async () => {
      const response = await fetch("/api/game/checkout/recover", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ sessionId: "cs_test_signed_out_recovery" }),
      });
      return { status: response.status, body: await response.json() };
    });

    expect(recovery.status).toBe(401);
    expect(recovery.body).toMatchObject({
      error: "Sign in to access your game account.",
    });
    const afterRows = await db.select({
      userId: gameEntitlementsTable.userId,
      checkoutSessionId: gameEntitlementsTable.checkoutSessionId,
      paymentIntentId: gameEntitlementsTable.paymentIntentId,
      stripeCustomerId: gameEntitlementsTable.stripeCustomerId,
      revokedAt: gameEntitlementsTable.revokedAt,
      revocationReason: gameEntitlementsTable.revocationReason,
    }).from(gameEntitlementsTable)
      .where(eq(gameEntitlementsTable.userId, userId))
      .limit(1);
    expect(afterRows).toEqual(beforeRows);
  } finally {
    if (anonymousContext) await anonymousContext.close();
    await deleteTestAccount(userId);
  }
});

test("a paid hosted test checkout unlocks the same account on a second device", async ({ page, browser }) => {
  test.skip(
    process.env.RUN_STRIPE_TEST_CHECKOUT !== "1",
    "Set RUN_STRIPE_TEST_CHECKOUT=1 to submit one Stripe test-mode card payment.",
  );
  test.setTimeout(240_000);

  const stripe = await getUncachableStripeClient();
  const modeCheck = await stripe.prices.list({ limit: 1 });
  expect(modeCheck.data.length).toBeGreaterThan(0);
  expect(modeCheck.data.every((price) => price.livemode === false), "Never submit a real payment in this test").toBe(true);
  const userId = await createTestAccount(page, false);
  let secondDevice: { context: Awaited<ReturnType<Browser["newContext"]>>; page: Page } | undefined;
  let otherAccountId: string | undefined;
  let otherDevice: { context: Awaited<ReturnType<Browser["newContext"]>>; page: Page } | undefined;
  try {
    await page.getByTestId("settings-button").click();
    await page.getByTestId("settings-unlock-button").click();
    await page.getByTestId("checkout-button").click();
    await expect(page).toHaveURL(/checkout\.stripe\.com/, { timeout: 30_000 });

    // Current Managed Payments hosted UI: "Email" + "Payment method" headings, card row "Pay with card".
    const getPaymentFrame = async () => {
      for (const frame of page.frames()) {
        const text = await frame.locator("body").innerText().catch(() => "");
        if (text.includes("Payment method") && text.includes("Email")) return frame;
      }
      return undefined;
    };
    await expect.poll(async () => Boolean(await getPaymentFrame()), { timeout: 30_000 }).toBe(true);
    const paymentFrame = await getPaymentFrame();
    if (!paymentFrame) throw new Error("Stripe Checkout payment form did not finish loading.");

    // The "Pay with card" accordion button is zero-sized and overlaid by the Card row,
    // so expand the card form by clicking the visible Card row.
    const cardRow = paymentFrame.locator("#payment-method-label-card");
    await expect(cardRow).toBeAttached({ timeout: 15_000 });
    const cardRowBox = await cardRow.boundingBox();
    if (!cardRowBox) throw new Error("Stripe Checkout Card payment option is not visible.");
    await page.mouse.click(cardRowBox.x + cardRowBox.width / 2, cardRowBox.y + cardRowBox.height / 2);
    await expect(paymentFrame.locator("#cardNumber")).toBeVisible({ timeout: 15_000 });

    const manualAddress = paymentFrame.getByRole("button", { name: "Enter address manually" });
    if (await manualAddress.isVisible().catch(() => false)) await manualAddress.click();
    await expect(paymentFrame.locator("#billingAddressLine1")).toBeVisible({ timeout: 10_000 });

    await paymentFrame.locator("#email").fill("checkout-smoke@example.com");
    await paymentFrame.locator("#cardNumber").fill("4242424242424242");
    await paymentFrame.locator("#cardExpiry").fill("1234");
    await paymentFrame.locator("#cardCvc").fill("123");
    await paymentFrame.locator("#billingName").fill("Test Card");
    await paymentFrame.locator("#billingAddressLine1").fill("1 Test Street");
    await paymentFrame.locator("#billingLocality").fill("Testville");
    await paymentFrame.locator("#billingPostalCode").fill("10001");
    await paymentFrame.locator("#billingAdministrativeArea").selectOption("NY");
    const saveWithLink = paymentFrame.locator("#enableStripePass");
    if (await saveWithLink.isChecked()) await saveWithLink.uncheck();
    await expect(saveWithLink).not.toBeChecked();

    // Before paying, confirm the hosted session is a test-mode, open $3.99 USD session for this account.
    const checkoutSessionId = new URL(page.url()).pathname.match(/cs_[A-Za-z0-9_]+/)?.[0];
    if (!checkoutSessionId) throw new Error("Stripe Checkout session id is missing from the hosted URL.");
    const preflightSession = await stripe.checkout.sessions.retrieve(checkoutSessionId);
    expect(preflightSession.livemode, "Checkout must be a test-mode session").toBe(false);
    expect(preflightSession.amount_total).toBe(399);
    expect(preflightSession.currency).toBe("usd");
    expect(preflightSession.status).toBe("open");
    expect(preflightSession.metadata?.userId).toBe(userId);
    console.log(`Preflight Stripe checkout session ${checkoutSessionId}: livemode=false amount_total=399 currency=usd`);

    const payButton = paymentFrame.getByTestId("hosted-payment-submit-button");
    const successReturn = page.waitForURL((url) =>
      url.searchParams.get("checkout") === "success" && Boolean(url.searchParams.get("session_id")),
      { timeout: 90_000 },
    );
    await payButton.click();
    await successReturn;

    const findPaidCompletedEvent = async () => {
      const completedEvents = await stripe.events.list({ types: ["checkout.session.completed"], limit: 100 });
      return completedEvents.data.find((event) => {
        const session = event.data.object as Stripe.Checkout.Session;
        return session.id === checkoutSessionId && session.payment_status === "paid";
      });
    };
    let completedEvent = await findPaidCompletedEvent();
    for (let attempt = 0; !completedEvent && attempt < 30; attempt += 1) {
      await new Promise((resolve) => setTimeout(resolve, 2_000));
      completedEvent = await findPaidCompletedEvent();
    }
    if (!completedEvent) throw new Error("Stripe did not create a paid Checkout Session event for this account.");
    const paidSession = completedEvent.data.object as Stripe.Checkout.Session;
    console.log(
      `Paid Stripe checkout session ${paidSession.id}: status=${paidSession.status} payment_status=${paidSession.payment_status} livemode=${paidSession.livemode} amount_total=${paidSession.amount_total} event=${completedEvent.id} pending_webhooks=${completedEvent.pending_webhooks}`,
    );

    // Recovery must grant access from Stripe's live session even before webhook delivery.
    await expect.poll(async () => {
      const rows = await db.select({
        userId: gameEntitlementsTable.userId,
        checkoutSessionId: gameEntitlementsTable.checkoutSessionId,
      }).from(gameEntitlementsTable)
        .where(eq(gameEntitlementsTable.userId, userId))
        .limit(1);
      return rows[0]?.checkoutSessionId;
    }, { timeout: 30_000, intervals: [500, 1_000, 2_000] }).toBe(paidSession.id);

    await expect(page.getByTestId("unlock-modal")).toContainText("Full game unlocked", { timeout: 30_000 });

    const endpoints = await stripe.webhookEndpoints.list({ limit: 100 });
    const webhookEndpoint = endpoints.data.find((endpoint) =>
      endpoint.status === "enabled" && endpoint.url.endsWith("/api/stripe/webhook"),
    );
    if (!webhookEndpoint) throw new Error("The enabled game webhook endpoint is missing.");

    // Remove the success-return recovery result so the two independent grant
    // paths compete to create the same entitlement.
    await db.delete(gameEntitlementsTable).where(eq(gameEntitlementsTable.userId, userId));

    const payload = JSON.stringify(completedEvent);
    const signature = stripe.webhooks.generateTestHeaderString({
      payload,
      secret: await getStripeWebhookSecret(),
    });
    const failedDelivery = await fetch(webhookEndpoint.url, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Stripe-Signature": stripe.webhooks.generateTestHeaderString({
          payload,
          secret: "whsec_temporary_test_failure",
        }),
      },
      body: payload,
    });
    expect(failedDelivery.ok, "the injected failed delivery must not be acknowledged").toBe(false);
    expect(await db.select().from(gameEntitlementsTable)
      .where(eq(gameEntitlementsTable.userId, userId))).toHaveLength(0);

    // Recovery and a subsequent valid webhook delivery must converge on one
    // entitlement for the paid session and its owning account.
    const [recoveryResult, webhookResponse] = await Promise.all([
      page.evaluate(async (sessionId) => {
        const response = await fetch("/api/game/checkout/recover", {
          method: "POST",
          credentials: "include",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ sessionId }),
        });
        return { status: response.status, body: await response.json() };
      }, paidSession.id),
      fetch(webhookEndpoint.url, {
        method: "POST",
        headers: { "Content-Type": "application/json", "Stripe-Signature": signature },
        body: payload,
      }),
    ]);
    expect(recoveryResult.status).toBe(200);
    expect(recoveryResult.body).toMatchObject({ unlocked: true });
    expect(webhookResponse.status).toBe(200);

    for (let delivery = 0; delivery < 2; delivery += 1) {
      const redeliveryResponse = await fetch(webhookEndpoint.url, {
        method: "POST",
        headers: { "Content-Type": "application/json", "Stripe-Signature": signature },
        body: payload,
      });
      expect(redeliveryResponse.status).toBe(200);
    }

    await expect.poll(async () => {
      const accountRows = await db.select({
        userId: gameEntitlementsTable.userId,
        checkoutSessionId: gameEntitlementsTable.checkoutSessionId,
      })
        .from(gameEntitlementsTable)
        .where(eq(gameEntitlementsTable.userId, userId))
        .limit(2);
      const sessionRows = await db.select({
        userId: gameEntitlementsTable.userId,
        checkoutSessionId: gameEntitlementsTable.checkoutSessionId,
      })
        .from(gameEntitlementsTable)
        .where(eq(gameEntitlementsTable.checkoutSessionId, paidSession.id))
        .limit(2);
      return accountRows.length === 1 &&
        accountRows[0]?.checkoutSessionId === paidSession.id &&
        sessionRows.length === 1 &&
        sessionRows[0]?.userId === userId;
    }, { timeout: 90_000, intervals: [500, 1_000, 2_000] }).toBe(true);

    // Recovery must reject a paid session created for a different account and
    // leave both the owner’s entitlement and the signed-in account unchanged.
    const otherContext = await browser.newContext({
      viewport: { width: 844, height: 390 },
      isMobile: true,
      hasTouch: true,
    });
    otherDevice = { context: otherContext, page: await otherContext.newPage() };
    otherAccountId = await createTestAccount(otherDevice.page, false);
    const entitlementSnapshot = async (accountId: string) => {
      const rows = await db.select({
        userId: gameEntitlementsTable.userId,
        checkoutSessionId: gameEntitlementsTable.checkoutSessionId,
        paymentIntentId: gameEntitlementsTable.paymentIntentId,
        stripeCustomerId: gameEntitlementsTable.stripeCustomerId,
        revokedAt: gameEntitlementsTable.revokedAt,
        revocationReason: gameEntitlementsTable.revocationReason,
      }).from(gameEntitlementsTable)
        .where(eq(gameEntitlementsTable.userId, accountId))
        .limit(1);
      return rows[0] ?? null;
    };

    const ownerEntitlementBefore = await entitlementSnapshot(userId);
    const otherEntitlementBefore = await entitlementSnapshot(otherAccountId);
    expect(ownerEntitlementBefore?.checkoutSessionId).toBe(paidSession.id);
    expect(otherEntitlementBefore).toBeNull();
    const foreignRecovery = await otherDevice.page.evaluate(async (sessionId) => {
      const response = await fetch("/api/game/checkout/recover", {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ sessionId }),
      });
      return { status: response.status, body: await response.json() };
    }, paidSession.id);
    expect(foreignRecovery.status).toBe(404);
    expect(foreignRecovery.body).toMatchObject({
      error: "This payment could not be verified for this account.",
    });
    expect(await entitlementSnapshot(userId)).toEqual(ownerEntitlementBefore);
    expect(await entitlementSnapshot(otherAccountId)).toBeNull();

    // Start a correctly attributed Checkout for the second account, but do not
    // complete payment. The authenticated return must keep access locked.
    const checkoutStart = await otherDevice.page.evaluate(async () => {
      const response = await fetch("/api/game/checkout", {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({}),
      });
      return { status: response.status, body: await response.json() };
    });
    expect(checkoutStart.status).toBe(200);
    expect(checkoutStart.body.url).toMatch(/^https:\/\/checkout\.stripe\.com\//);
    const [otherAccount] = await db.select({
      stripeCustomerId: gameAccountsTable.stripeCustomerId,
    }).from(gameAccountsTable)
      .where(eq(gameAccountsTable.userId, otherAccountId))
      .limit(1);
    expect(otherAccount?.stripeCustomerId).toBeTruthy();
    const pendingSessions = await stripe.checkout.sessions.list({
      customer: otherAccount!.stripeCustomerId!,
      limit: 10,
    });
    const pendingSession = pendingSessions.data.find((session) =>
      session.metadata?.userId === otherAccountId &&
      session.status === "open" &&
      session.payment_status === "unpaid",
    );
    expect(pendingSession, "the unpaid Checkout Session should remain open").toBeTruthy();
    const pendingRecovery = await otherDevice.page.evaluate(async (sessionId) => {
      const response = await fetch("/api/game/checkout/recover", {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ sessionId }),
      });
      return { status: response.status, body: await response.json() };
    }, pendingSession!.id);
    expect(pendingRecovery.status).toBe(202);
    expect(pendingRecovery.body).toMatchObject({ unlocked: false, recovered: false });
    expect(await entitlementSnapshot(otherAccountId)).toBeNull();
    expect(await entitlementSnapshot(userId)).toEqual(ownerEntitlementBefore);

    // An expired session can still match every account and purchase field, but
    // it must remain locked and must not create or change an entitlement.
    const [otherAccountBeforeExpiry] = await db.select({
      stripeCustomerId: gameAccountsTable.stripeCustomerId,
    }).from(gameAccountsTable)
      .where(eq(gameAccountsTable.userId, otherAccountId))
      .limit(1);
    const expiredSession = await stripe.checkout.sessions.expire(pendingSession!.id);
    expect(expiredSession.status).toBe("expired");
    expect(expiredSession.payment_status).toBe("unpaid");
    expect(expiredSession.mode).toBe("payment");
    expect(expiredSession.amount_total).toBe(399);
    expect(expiredSession.currency).toBe("usd");
    expect(expiredSession.metadata).toMatchObject({ userId: otherAccountId, sku: "soul-food-full-game" });
    expect(expiredSession.client_reference_id).toBe(otherAccountId);
    expect(typeof expiredSession.customer === "string"
      ? expiredSession.customer
      : expiredSession.customer?.id).toBe(otherAccountBeforeExpiry?.stripeCustomerId);
    const expiredLineItems = await stripe.checkout.sessions.listLineItems(expiredSession.id, { limit: 2 });
    expect(expiredLineItems.data).toHaveLength(1);
    expect(expiredLineItems.data[0]).toMatchObject({
      quantity: 1,
      amount_total: 399,
      currency: "usd",
    });
    const expiredRecovery = await otherDevice.page.evaluate(async (sessionId) => {
      const response = await fetch("/api/game/checkout/recover", {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ sessionId }),
      });
      return { status: response.status, body: await response.json() };
    }, expiredSession.id);
    expect(expiredRecovery.status).toBe(410);
    expect(expiredRecovery.body).toMatchObject({
      error: "This Checkout Session has expired.",
      unlocked: false,
      recovered: false,
    });
    expect(await entitlementSnapshot(otherAccountId)).toBeNull();
    expect(await entitlementSnapshot(userId)).toEqual(ownerEntitlementBefore);

    const firstDeviceAccess = await page.evaluate(async () => {
      const response = await fetch("/api/game/access", { credentials: "include" });
      return response.json();
    });
    expect(firstDeviceAccess).toMatchObject({ unlocked: true, maxDevices: 3 });

    const context = await browser.newContext({
      viewport: { width: 844, height: 390 },
      isMobile: true,
      hasTouch: true,
    });
    secondDevice = { context, page: await context.newPage() };
    await signInTestUser(secondDevice.page, userId);
    await secondDevice.page.getByTestId("settings-button").click();
    await expect(secondDevice.page.getByTestId("access-status")).toContainText("Full game unlocked");
    const secondDeviceAccess = await secondDevice.page.evaluate(async () => {
      const response = await fetch("/api/game/access", { credentials: "include" });
      return response.json();
    });
    expect(secondDeviceAccess).toMatchObject({ unlocked: true, maxDevices: 3 });
    expect(secondDeviceAccess.registeredDevices).toHaveLength(2);

    const paymentIntentId = typeof paidSession.payment_intent === "string"
      ? paidSession.payment_intent
      : paidSession.payment_intent?.id;
    if (!paymentIntentId) throw new Error("The paid Checkout Session has no payment intent.");
    await stripe.refunds.create({ payment_intent: paymentIntentId });
    const isFullRefundForPurchase = (event: Stripe.Event) => {
      const charge = event.data.object as Stripe.Charge;
      const eventPaymentIntentId = typeof charge.payment_intent === "string"
        ? charge.payment_intent
        : charge.payment_intent?.id;
      return eventPaymentIntentId === paymentIntentId &&
        charge.amount > 0 &&
        charge.amount_refunded >= charge.amount;
    };
    await expect.poll(async () => {
      const refundEvents = await stripe.events.list({ types: ["charge.refunded"], limit: 100 });
      return refundEvents.data.some(isFullRefundForPurchase);
    }, { timeout: 30_000, intervals: [500, 1_000, 2_000] }).toBe(true);

    const refundEvents = await stripe.events.list({ types: ["charge.refunded"], limit: 100 });
    const refundEvent = refundEvents.data.find(isFullRefundForPurchase);
    if (!refundEvent) throw new Error("Stripe did not create a full-refund event for the test purchase.");

    const deliverEvent = async (event: Stripe.Event) => {
      const payload = JSON.stringify(event);
      const signature = stripe.webhooks.generateTestHeaderString({
        payload,
        secret: await getStripeWebhookSecret(),
      });
      return fetch(webhookEndpoint.url, {
        method: "POST",
        headers: { "Content-Type": "application/json", "Stripe-Signature": signature },
        body: payload,
      });
    };

    const refundResponse = await deliverEvent(refundEvent);
    expect(refundResponse.status).toBe(200);
    await expect.poll(async () => {
      const entitlement = await entitlementSnapshot(userId);
      return entitlement?.revocationReason === "full_refund" && Boolean(entitlement.revokedAt);
    }, { timeout: 30_000, intervals: [500, 1_000, 2_000] }).toBe(true);

    const lateCheckoutResponse = await deliverEvent(completedEvent);
    expect(lateCheckoutResponse.status).toBe(200);
    const lockedEntitlement = await entitlementSnapshot(userId);
    expect(lockedEntitlement).toMatchObject({
      checkoutSessionId: paidSession.id,
      paymentIntentId,
      revocationReason: "full_refund",
    });
    expect(lockedEntitlement?.revokedAt).toBeTruthy();
    const lockedAccess = await page.evaluate(async () => {
      const response = await fetch("/api/game/access", { credentials: "include" });
      return response.json();
    });
    expect(lockedAccess).toMatchObject({
      unlocked: false,
      accessRevokedReason: "full_refund",
    });
  } finally {
    if (secondDevice) await secondDevice.context.close();
    if (otherDevice) await otherDevice.context.close();
    if (otherAccountId) await deleteTestAccount(otherAccountId);
    await deleteTestAccount(userId);
  }
});
