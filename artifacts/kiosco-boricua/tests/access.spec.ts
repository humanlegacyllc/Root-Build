import { expect, test, type Browser, type Page } from "@playwright/test";
import { createTestAccount, deleteTestAccount, signInTestUser } from "./test-account";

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

async function finishOneOrder(page: Page) {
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

async function signInAnotherDevice(browser: Browser, userId: string) {
  const context = await browser.newContext({
    viewport: { width: 844, height: 390 },
    isMobile: true,
    hasTouch: true,
  });
  const page = await context.newPage();
  await signInTestUser(page, userId);
  return { context, page };
}

test("a new account can play Stage 1 and old advanced progress stays backed up", async ({ page }) => {
  const oldSave = {
    score: 820,
    highScore: 940,
    coins: 210,
    orders: 38,
    stage: 4,
    stageOrders: 12,
    level: 3,
    inventory: [],
    sound: false,
    music: false,
  };
  await page.addInitScript((save) => {
    localStorage.setItem("kiosco-boricua-save-v1", JSON.stringify(save));
  }, oldSave);

  const userId = await createTestAccount(page, false);
  try {
    await expect(page.getByTestId("access-status")).toContainText("Free trial: Level 1 · Stage 1");
    const saves = await page.evaluate(() => ({
      active: JSON.parse(localStorage.getItem("kiosco-boricua-save-v1") ?? "{}"),
      backup: JSON.parse(localStorage.getItem("kiosco-boricua-pre-unlock-save-v1") ?? "{}"),
    }));
    expect({ level: saves.active.level, stage: saves.active.stage, score: saves.active.score }).toEqual({
      level: 1, stage: 1, score: oldSave.score,
    });
    expect({ level: saves.backup.level, stage: saves.backup.stage, score: saves.backup.score }).toEqual({
      level: oldSave.level, stage: oldSave.stage, score: oldSave.score,
    });

    await page.setViewportSize({ width: 844, height: 390 });
    await page.getByTestId("play-button").click();
    await expect(page.getByTestId("game-screen")).toBeVisible();
    await expect(page.locator(".progress-tab")).toContainText("LEVEL 1");
    await expect(page.locator(".progress-tab")).toContainText("STAGE 1");
  } finally {
    await deleteTestAccount(userId);
  }
});

test("finishing the free trial stays locked and shows the full unlock terms", async ({ page }) => {
  await page.setViewportSize({ width: 844, height: 390 });
  await page.addInitScript((session) => {
    localStorage.setItem("kiosco-boricua-save-v1", JSON.stringify({
      score: 500, highScore: 600, coins: 120, orders: 9,
      stage: 1, stageOrders: 9, level: 1, inventory: [], sound: false, music: false,
    }));
    localStorage.setItem("kiosco-boricua-session-v1", JSON.stringify(session));
  }, stageOneOrder);

  const userId = await createTestAccount(page, false);
  try {
    await page.getByTestId("play-button").click();
    await expect(page.getByTestId("game-screen")).toBeVisible();
    await finishOneOrder(page);

    const unlock = page.getByTestId("unlock-modal");
    await expect(unlock).toBeVisible({ timeout: 8_000 });
    await expect(unlock).toContainText("$3.99");
    await expect(unlock).toContainText("one-time payment");
    await expect(unlock).toContainText("three registered devices");
    await expect(unlock).toContainText("Every remaining stage and level");
    await expect(unlock).toContainText("Remove a device from your account to make room");

    await expect.poll(() => page.evaluate(async () => {
      const response = await fetch("/api/game/access", { credentials: "include" });
      return response.json();
    })).toMatchObject({ unlocked: false, trialCompleted: true });
    const saved = await page.evaluate(() => JSON.parse(localStorage.getItem("kiosco-boricua-save-v1") ?? "{}"));
    expect({ level: saved.level, stage: saved.stage, stageOrders: saved.stageOrders }).toEqual({
      level: 1, stage: 1, stageOrders: 0,
    });

    await page.reload();
    await expect(page.getByTestId("access-status")).toContainText("Free trial complete");
    await page.getByTestId("play-button").click();
    await expect(page.getByTestId("unlock-modal")).toBeVisible();
  } finally {
    await deleteTestAccount(userId);
  }
});

test("a Stripe Checkout cancellation leaves the account locked", async ({ page }) => {
  const userId = await createTestAccount(page, false);
  try {
    await page.getByRole("button", { name: "See full-game unlock" }).click();
    await page.getByTestId("checkout-button").click();
    await expect(page).toHaveURL(/checkout\.stripe\.com/, { timeout: 30_000 });

    await page.goto("/?checkout=cancelled");
    await expect(page.getByText("Checkout was cancelled. No payment was taken and the full game remains locked.")).toBeVisible();
    const access = await page.evaluate(async () => {
      const response = await fetch("/api/game/access", { credentials: "include" });
      return response.json();
    });
    expect(access).toMatchObject({ unlocked: false, trialCompleted: false });
  } finally {
    await deleteTestAccount(userId);
  }
});

test("a fourth device is blocked until one registered device is removed", async ({ page, browser }) => {
  await page.setViewportSize({ width: 844, height: 390 });
  const userId = await createTestAccount(page, true);
  const additionalDevices: Array<{ context: Awaited<ReturnType<Browser["newContext"]>>; page: Page }> = [];
  try {
    const initial = await page.evaluate(async () => {
      const response = await fetch("/api/game/access", { credentials: "include" });
      return { status: response.status, body: await response.json() };
    });
    expect(initial.status).toBe(200);

    for (let index = 0; index < 3; index += 1) {
      const device = await signInAnotherDevice(browser, userId);
      additionalDevices.push(device);
    }
    const fourthDevice = additionalDevices[2]!;
    const blocked = await fourthDevice.page.evaluate(async () => {
      const response = await fetch("/api/game/access", { credentials: "include" });
      return { status: response.status, body: await response.json() };
    });
    expect(blocked.status).toBe(403);
    expect(blocked.body).toMatchObject({ error: "device_limit", maxDevices: 3 });

    const deviceToRemove = blocked.body.registeredDevices[0].id as string;
    await fourthDevice.page.getByRole("button", { name: "Manage devices" }).click();
    await expect(fourthDevice.page.getByTestId("device-manager")).toContainText("3/3");
    await fourthDevice.page.getByTestId(`remove-device-${deviceToRemove}`).click();

    await expect.poll(() => fourthDevice.page.evaluate(async () => {
      const response = await fetch("/api/game/access", { credentials: "include" });
      return { status: response.status, body: await response.json() };
    })).toMatchObject({ status: 200, body: { maxDevices: 3 } });
    await expect(fourthDevice.page.getByTestId("device-manager")).toContainText("3/3");
    await expect(fourthDevice.page.getByTestId(`remove-device-${deviceToRemove}`)).toHaveCount(0);
    await fourthDevice.page.getByTestId("play-button").click();
    await expect(fourthDevice.page.getByTestId("game-screen")).toBeVisible();
  } finally {
    for (const device of additionalDevices) await device.context.close();
    await deleteTestAccount(userId);
  }
});

test("an authenticated save follows the player to another registered device", async ({ page, browser }) => {
  await page.setViewportSize({ width: 844, height: 390 });
  const browserSave = {
    score: 740,
    highScore: 1_280,
    coins: 265,
    orders: 31,
    stage: 2,
    stageOrders: 9,
    level: 1,
    inventory: [
      {
        id: "long-grain-white-rice",
        es: "Arroz de grano largo",
        en: "Long-grain white rice",
        icon: "◉",
        qty: 28,
        max: 30,
        cost: 8,
        pack: 10,
        section: "cooking",
      },
    ],
    sound: false,
    music: false,
  };
  await page.addInitScript((save) => {
    localStorage.setItem("kiosco-boricua-save-v1", JSON.stringify(save));
  }, browserSave);

  const userId = await createTestAccount(page, true);
  let secondDevice: Awaited<ReturnType<typeof signInAnotherDevice>> | undefined;
  try {
    await expect(page.getByTestId("game-save-sync-status")).toBeVisible({ timeout: 15_000 });
    const firstDeviceSave = await page.evaluate(async () => {
      const response = await fetch("/api/game/save", { credentials: "include" });
      return response.json();
    });
    expect(firstDeviceSave).toMatchObject({
      save: { score: 740, highScore: 1_280, coins: 265, orders: 31, stage: 2, stageOrders: 9, level: 1 },
      revision: 1,
    });
    expect(firstDeviceSave.save.inventory).toContainEqual(expect.objectContaining({
      id: "long-grain-white-rice",
      qty: 28,
    }));

    secondDevice = await signInAnotherDevice(browser, userId);
    await expect.poll(() => secondDevice!.page.evaluate(() => {
      const saved = JSON.parse(localStorage.getItem("kiosco-boricua-save-v1") ?? "{}");
      return { score: saved.score, highScore: saved.highScore, rice: saved.inventory.find(
        (item: { id: string }) => item.id === "long-grain-white-rice",
      )?.qty };
    })).toEqual({ score: 740, highScore: 1_280, rice: 28 });
    await expect(secondDevice.page.getByTestId("game-save-sync-status")).toBeVisible();

    const current = await secondDevice.page.evaluate(async () => {
      const response = await fetch("/api/game/save", { credentials: "include" });
      return response.json();
    });
    const staleWrite = (score: number) => ({
      save: { ...current.save, score },
      revision: current.revision,
    });
    const [firstWrite, secondWrite] = await Promise.all([
      page.evaluate(async (body) => {
        const response = await fetch("/api/game/save", {
          method: "PUT",
          credentials: "include",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(body),
        });
        return response.status;
      }, staleWrite(current.save.score + 5)),
      secondDevice.page.evaluate(async (body) => {
        const response = await fetch("/api/game/save", {
          method: "PUT",
          credentials: "include",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(body),
        });
        return response.status;
      }, staleWrite(current.save.score + 10)),
    ]);
    expect([firstWrite, secondWrite].sort()).toEqual([200, 409]);
  } finally {
    if (secondDevice) await secondDevice.context.close();
    await deleteTestAccount(userId);
  }
});
