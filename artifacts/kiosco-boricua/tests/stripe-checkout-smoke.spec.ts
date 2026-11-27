import { eq } from "drizzle-orm";
import { expect, test, type Browser, type Frame, type Page } from "@playwright/test";
import type Stripe from "stripe";
import { db, gameAccountsTable, gameEntitlementsTable } from "@workspace/db";
import { createTestAccount, deleteTestAccount, signInTestUser } from "./test-account";
import { getStripeWebhookSecret, getUncachableStripeClient } from "../../api-server/src/stripeClient";

test.skip(
  process.env.RUN_STRIPE_TEST_CHECKOUT !== "1",
  "Set RUN_STRIPE_TEST_CHECKOUT=1 to submit one Stripe test-mode card payment.",
);

test("a paid hosted test checkout unlocks the same account on a second device", async ({ page, browser }) => {
  test.setTimeout(180_000);

  const userId = await createTestAccount(page, false);
  let secondDevice: { context: Awaited<ReturnType<Browser["newContext"]>>; page: Page } | undefined;
  let otherAccountId: string | undefined;
  let otherDevice: { context: Awaited<ReturnType<Browser["newContext"]>>; page: Page } | undefined;
  try {
    await page.getByTestId("settings-button").click();
    await page.getByTestId("settings-unlock-button").click();
    await page.getByTestId("checkout-button").click();
    await expect(page).toHaveURL(/checkout\.stripe\.com/, { timeout: 30_000 });

    const getPaymentFrame = async () => {
      for (const frame of page.frames()) {
        const text = await frame.locator("body").innerText().catch(() => "");
        if (text.includes("Contact information") && text.includes("Payment method")) return frame;
      }
      return undefined;
    };
    await expect.poll(async () => Boolean(await getPaymentFrame()), { timeout: 30_000 }).toBe(true);
    const paymentFrame = await getPaymentFrame();
    if (!paymentFrame) throw new Error("Stripe Checkout payment form did not finish loading.");
    await paymentFrame.getByRole("button", { name: "Card" }).click();

    const fillField = async (name: RegExp, selectors: string[], value: string) => {
      const frames: Frame[] = page.frames();
      for (const frame of frames) {
        const labeled = frame.getByLabel(name).first();
        if (await labeled.count()) {
          await labeled.fill(value);
          return;
        }
        for (const selector of selectors) {
          const input = frame.locator(selector).first();
          if (await input.count()) {
            await input.fill(value);
            return;
          }
        }
      }
      throw new Error(`Stripe Checkout did not expose the ${name.source} field.`);
    };

    const email = paymentFrame.getByLabel(/email/i).first();
    await email.fill("checkout-smoke@example.com");
    await fillField(/card number/i, ['input[autocomplete="cc-number"]', 'input[name="cardnumber"]'], "4242424242424242");
    await fillField(/expiration/i, ['input[autocomplete="cc-exp"]', 'input[name="exp-date"]'], "1234");
    await fillField(/security code|cvc/i, ['input[autocomplete="cc-csc"]', 'input[name="cvc"]'], "123");
    await fillField(/name on card/i, ['input[autocomplete="cc-name"]', 'input[name="name"]'], "Test Card");
    await fillField(/zip code/i, ['input[autocomplete="billing postal-code"]', 'input[name="postalCode"]'], "10001");
    const saveWithLink = paymentFrame.getByRole("checkbox", { name: /save my information for faster checkout/i });
    await saveWithLink.uncheck();
    await expect(saveWithLink).not.toBeChecked();

    const payButton = paymentFrame.getByRole("button", { name: /pay/i }).last();
    const successReturn = page.waitForURL((url) =>
      url.searchParams.get("checkout") === "success" && Boolean(url.searchParams.get("session_id")),
      { timeout: 90_000 },
    );
    await payButton.click();
    await successReturn;

    const stripe = await getUncachableStripeClient();
    const completedEvents = await stripe.events.list({ types: ["checkout.session.completed"], limit: 100 });
    const completedEvent = completedEvents.data.find((event) => {
      const session = event.data.object as Stripe.Checkout.Session;
      return session.metadata?.userId === userId && session.payment_status === "paid";
    });
    if (!completedEvent) throw new Error("Stripe did not create a paid Checkout Session event for this account.");
    const paidSession = completedEvent.data.object as Stripe.Checkout.Session;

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

    await expect(page.getByTestId("access-status")).toContainText("Full game unlocked", { timeout: 30_000 });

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
  } finally {
    if (secondDevice) await secondDevice.context.close();
    if (otherDevice) await otherDevice.context.close();
    if (otherAccountId) await deleteTestAccount(otherAccountId);
    await deleteTestAccount(userId);
  }
});
