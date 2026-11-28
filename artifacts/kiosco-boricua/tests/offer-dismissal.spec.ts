import { randomUUID } from "node:crypto";
import { expect, test, type Page } from "@playwright/test";
import { db, gameEntitlementsTable } from "@workspace/db";
import { createTestAccount, deleteTestAccount } from "./test-account";

const stageOneOrder = {
  order: [
    { category: "starch", foodId: "southern-fried-chicken" },
    { category: "fried", foodId: "level1-sides-french-fries" },
    { category: "drink", foodId: "southern-sweet-tea" },
  ],
  placed: {},
  timeLeft: 40,
  room: "front",
  alert: false,
  supplyBonusPending: false,
  alertTime: 55,
  lowStockCycleActive: false,
};

async function recordAnalyticsInBrowser(page: Page) {
  await page.addInitScript(() => {
    const analyticsWindow = window as Window & {
      __analyticsEvents?: Array<{ name: string; data?: Record<string, string | number | boolean> }>;
      umami?: { track(name: string, data?: Record<string, string | number | boolean>): void };
    };
    analyticsWindow.__analyticsEvents = JSON.parse(
      sessionStorage.getItem("kiosco-e2e-analytics-events") ?? "[]",
    ) as Array<{ name: string; data?: Record<string, string | number | boolean> }>;
    analyticsWindow.umami = {
      track(name, data) {
        analyticsWindow.__analyticsEvents?.push({ name, data });
        sessionStorage.setItem("kiosco-e2e-analytics-events", JSON.stringify(analyticsWindow.__analyticsEvents));
      },
    };
  });
}

async function trackedEvents(page: Page, name: string) {
  return page.evaluate((eventName) =>
    ((window as Window & {
      __analyticsEvents?: Array<{ name: string; data?: Record<string, string | number | boolean> }>;
    }).__analyticsEvents ?? []).filter((event) => event.name === eventName),
  name);
}

async function openSignedInGame(page: Page, seedTrialProgress = false) {
  await page.setViewportSize({ width: 844, height: 390 });
  await recordAnalyticsInBrowser(page);
  if (seedTrialProgress) {
    await page.addInitScript((session) => {
      localStorage.setItem("kiosco-boricua-save-v1", JSON.stringify({
        score: 500, highScore: 600, coins: 120, orders: 9,
        stage: 1, stageOrders: 9, level: 1, inventory: [], sound: false, music: false,
      }));
      localStorage.setItem("kiosco-boricua-session-v1", JSON.stringify(session));
    }, stageOneOrder);
  }
  return createTestAccount(page, false);
}

async function finishTrialOrder(page: Page) {
  for (const [foodId, slot] of [
    ["southern-fried-chicken", 0],
    ["level1-sides-french-fries", 1],
    ["southern-sweet-tea", 2],
  ] as const) {
    const food = page.getByTestId(`food-${foodId}`);
    await food.scrollIntoViewIfNeeded();
    await food.locator(".food-art").tap();
    await page.getByTestId(`order-slot-${slot}`).tap();
  }
}

async function expectOneDismissal(page: Page, source: string) {
  await expect.poll(() => trackedEvents(page, "unlock_offer_dismissed")).toEqual([
    { name: "unlock_offer_dismissed", data: { product: "full_game", source } },
  ]);
}

test("closing the offer after trial completion records one trial dismissal", async ({ page }) => {
  const userId = await openSignedInGame(page, true);
  try {
    await page.getByTestId("play-button").click();
    await expect(page.getByTestId("game-screen")).toBeVisible();
    await finishTrialOrder(page);
    await expect(page.getByTestId("unlock-modal")).toBeVisible({ timeout: 8_000 });

    await page.getByTestId("unlock-close").click();

    await expectOneDismissal(page, "trial_completion");
    expect(await trackedEvents(page, "unlock_offer_viewed")).toEqual([
      { name: "unlock_offer_viewed", data: { product: "full_game", source: "trial_completion" } },
    ]);
  } finally {
    await deleteTestAccount(userId);
  }
});

test("closing the offer from a game-start attempt records one game-start dismissal", async ({ page }) => {
  const userId = await openSignedInGame(page);
  try {
    const result = await page.evaluate(async () => {
      const response = await fetch("/api/game/trial-complete", { method: "POST", credentials: "include" });
      return { ok: response.ok, body: await response.json() };
    });
    expect(result).toMatchObject({ ok: true, body: { trialCompleted: true } });
    await page.reload();

    await page.getByTestId("play-button").click();
    await expect(page.getByTestId("unlock-modal")).toBeVisible();
    await page.getByTestId("unlock-close").click();

    await expectOneDismissal(page, "game_start");
    expect(await trackedEvents(page, "unlock_offer_viewed")).toEqual([
      { name: "unlock_offer_viewed", data: { product: "full_game", source: "game_start" } },
    ]);
  } finally {
    await deleteTestAccount(userId);
  }
});

test("closing the offer from settings records one settings dismissal", async ({ page }) => {
  const userId = await openSignedInGame(page);
  try {
    await page.getByTestId("settings-button").click();
    await page.getByTestId("settings-unlock-button").click();
    await expect(page.getByTestId("unlock-modal")).toBeVisible();
    await page.getByTestId("unlock-close").click();

    await expectOneDismissal(page, "settings_menu");
    expect(await trackedEvents(page, "unlock_offer_viewed")).toEqual([
      { name: "unlock_offer_viewed", data: { product: "full_game", source: "settings_menu" } },
    ]);
  } finally {
    await deleteTestAccount(userId);
  }
});

test("repeated rapid close activations record only one offer dismissal", async ({ page }) => {
  const userId = await openSignedInGame(page);
  try {
    await page.getByTestId("settings-button").click();
    await page.getByTestId("settings-unlock-button").click();
    const closeButton = page.getByTestId("unlock-close");
    await expect(closeButton).toBeVisible();

    await closeButton.evaluate((button) => {
      for (let click = 0; click < 3; click += 1) {
        button.dispatchEvent(new MouseEvent("click", { bubbles: true }));
      }
    });

    await expect(page.getByTestId("unlock-modal")).toHaveCount(0);
    await expectOneDismissal(page, "settings_menu");
  } finally {
    await deleteTestAccount(userId);
  }
});

test("reopening the offer from settings after device management uses the settings source", async ({ page }) => {
  const userId = await openSignedInGame(page);
  try {
    const result = await page.evaluate(async () => {
      const response = await fetch("/api/game/trial-complete", { method: "POST", credentials: "include" });
      return { ok: response.ok, body: await response.json() };
    });
    expect(result).toMatchObject({ ok: true, body: { trialCompleted: true } });
    await page.reload();

    await page.getByTestId("play-button").click();
    await expect(page.getByTestId("unlock-modal")).toBeVisible();

    await page.getByTestId("unlock-manage-devices").click();
    await expect(page.getByTestId("device-manager")).toBeVisible();
    await expect(page.getByTestId("unlock-modal")).toHaveCount(0);
    expect(await trackedEvents(page, "unlock_offer_dismissed")).toEqual([]);
    await expect.poll(() => trackedEvents(page, "unlock_offer_viewed")).toEqual([
      { name: "unlock_offer_viewed", data: { product: "full_game", source: "game_start" } },
    ]);

    await page.getByRole("button", { name: "Done" }).click();
    await page.getByTestId("settings-unlock-button").click();
    await expect(page.getByTestId("unlock-modal")).toBeVisible();
    await page.getByTestId("unlock-close").click();

    await expectOneDismissal(page, "settings_menu");
    expect(await trackedEvents(page, "unlock_offer_viewed")).toEqual([
      { name: "unlock_offer_viewed", data: { product: "full_game", source: "game_start" } },
      { name: "unlock_offer_viewed", data: { product: "full_game", source: "settings_menu" } },
    ]);
  } finally {
    await deleteTestAccount(userId);
  }
});

test("closing the server-verified unlocked dialog does not record an offer dismissal", async ({ page }) => {
  const userId = await openSignedInGame(page);
  try {
    const checkoutSessionId = `cs_test_${randomUUID().replaceAll("-", "")}`;
    await page.getByTestId("settings-button").click();
    await page.getByTestId("settings-unlock-button").click();
    await expect(page.getByTestId("unlock-modal")).toBeVisible();

    const trialResult = await page.evaluate(async () => {
      const response = await fetch("/api/game/trial-complete", { method: "POST", credentials: "include" });
      return { ok: response.ok, body: await response.json() };
    });
    expect(trialResult).toMatchObject({ ok: true, body: { trialCompleted: true } });
    await db.insert(gameEntitlementsTable).values({
      userId,
      checkoutSessionId,
      paymentIntentId: null,
      stripeCustomerId: null,
    });

    await page.route("**/api/game/checkout/recover", (route) => route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({ unlocked: true, recovered: false }),
    }));
    const checkoutReturnUrl = `/?checkout=success&session_id=${checkoutSessionId}`;
    await page.goto(checkoutReturnUrl);

    const unlockedDialog = page.getByTestId("unlock-modal");
    await expect(unlockedDialog).toBeVisible({ timeout: 15_000 });
    await expect(unlockedDialog).toContainText("Full game unlocked!");
    await expect.poll(() => trackedEvents(page, "game_unlock_verified")).toEqual([
      { name: "game_unlock_verified", data: { product: "full_game", verification: "server_confirmed" } },
    ]);

    await page.goto(checkoutReturnUrl);
    await expect(unlockedDialog).toBeVisible({ timeout: 15_000 });
    await expect.poll(() => trackedEvents(page, "game_unlock_verified")).toEqual([
      { name: "game_unlock_verified", data: { product: "full_game", verification: "server_confirmed" } },
    ]);

    await page.getByTestId("unlock-close").click();

    expect(await trackedEvents(page, "unlock_offer_dismissed")).toEqual([]);
    await page.getByTestId("play-button").click();
    await expect(page.getByTestId("game-screen")).toBeVisible();
    await expect(page.getByTestId("unlock-modal")).toHaveCount(0);
    await expect(page.locator(".progress-tab")).toContainText("LEVEL 1");
    await expect(page.locator(".progress-tab")).toContainText("STAGE 2");

    const access = await page.evaluate(async () => {
      const response = await fetch("/api/game/access", { credentials: "include" });
      return { ok: response.ok, body: await response.json() };
    });
    expect(access).toMatchObject({
      ok: true,
      body: { unlocked: true, trialCompleted: true },
    });
  } finally {
    await deleteTestAccount(userId);
  }
});
