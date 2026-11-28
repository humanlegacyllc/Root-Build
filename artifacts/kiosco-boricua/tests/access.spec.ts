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

test("the home page keeps account options hidden until Play is selected", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByTestId("account-gate")).toHaveCount(0);
  await expect(page.getByTestId("home-account-panel")).toHaveCount(0);

  await page.getByTestId("play-button").click();
  const accountGate = page.getByTestId("account-gate");
  await expect(accountGate).toBeVisible();
  await expect(accountGate).toContainText("Create an account or sign in to continue.");
  await expect(accountGate).not.toContainText("Level 1");
  await expect(accountGate).not.toContainText("Manage devices");
  await expect(accountGate).not.toContainText("$3.99");

  await page.getByTestId("account-gate-close").click();
  await page.getByTestId("settings-button").click();
  await expect(page.getByTestId("settings-account-section")).toContainText("Create account");
});

test("choosing account setup from Play carries the launch intent to sign-up", async ({ page }) => {
  await page.goto("/");
  await page.getByTestId("play-button").click();
  await page.getByTestId("account-gate-sign-up").click();
  await expect(page).toHaveURL(/\/sign-up/);
  await expect.poll(() => page.evaluate(() => sessionStorage.getItem("soul-food-play-after-auth-v1"))).toBe("1");
});

test("returning from account setup starts the new player's Level 1 Stage 1 game", async ({ page }) => {
  await page.setViewportSize({ width: 844, height: 390 });
  const userId = await createTestAccount(page, false);
  try {
    await page.evaluate(() => sessionStorage.setItem("soul-food-play-after-auth-v1", "1"));
    await page.goto("/?signup=success");
    await expect(page.getByTestId("game-screen")).toBeVisible({ timeout: 15_000 });
    await expect(page.locator(".progress-tab")).toContainText("LEVEL 1");
    await expect(page.locator(".progress-tab")).toContainText("STAGE 1");
  } finally {
    await deleteTestAccount(userId);
  }
});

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

async function finishCurrentOrder(page: Page) {
  for (let slot = 0; slot < 3; slot += 1) {
    const orderSlot = page.getByTestId(`order-slot-${slot}`);
    const foodName = await orderSlot.locator(".slot-food-name").innerText();
    const foodCard = page.locator('[data-testid="food-menu"] .food-card').filter({ hasText: foodName }).first();
    await foodCard.scrollIntoViewIfNeeded();
    await foodCard.locator(".food-art").tap();
    await orderSlot.tap();
  }
}

async function signInAnotherDevice(browser: Browser, userId: string, initialSession?: Record<string, unknown>) {
  const context = await browser.newContext({
    viewport: { width: 844, height: 390 },
    isMobile: true,
    hasTouch: true,
  });
  const page = await context.newPage();
  if (initialSession) {
    await page.addInitScript((session) => {
      localStorage.setItem("kiosco-boricua-session-v1", JSON.stringify(session));
    }, initialSession);
  }
  await signInTestUser(page, userId);
  return { context, page };
}

async function expectAccountSaveSynced(page: Page, timeout = 15_000) {
  await page.getByTestId("settings-button").click();
  await expect(page.getByTestId("game-save-sync-status")).toBeVisible({ timeout });
  await page.getByTestId("close-settings").click();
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
    await page.getByTestId("settings-button").click();
    await expect(page.getByTestId("access-status")).toContainText("Free trial: Level 1 · Stage 1");
    await expect(page.getByTestId("settings-account-section")).toContainText("Manage devices");
    await expect(page.getByTestId("settings-account-section")).toContainText("Unlock the full game");
    await page.getByTestId("close-settings").click();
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
    await page.getByTestId("settings-button").click();
    await expect(page.getByTestId("access-status")).toContainText("Free trial complete");
    await page.getByTestId("close-settings").click();
    await page.getByTestId("play-button").click();
    await expect(page.getByTestId("unlock-modal")).toBeVisible();
  } finally {
    await deleteTestAccount(userId);
  }
});

test("a Stripe Checkout cancellation leaves the account locked", async ({ page }) => {
  const userId = await createTestAccount(page, false);
  try {
    await page.getByTestId("settings-button").click();
    await page.getByTestId("settings-unlock-button").click();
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
    expect(initial.body.registeredDevices).toHaveLength(1);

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
    await fourthDevice.page.getByTestId("play-button").click();
    await expect(fourthDevice.page.getByTestId("device-manager")).toContainText("3/3");
    await fourthDevice.page.getByTestId(`remove-device-${deviceToRemove}`).click();

    await expect.poll(() => fourthDevice.page.evaluate(async () => {
      const response = await fetch("/api/game/access", { credentials: "include" });
      return { status: response.status, body: await response.json() };
    })).toMatchObject({ status: 200, body: { maxDevices: 3 } });
    await expect(fourthDevice.page.getByTestId("device-manager")).toContainText("3/3");
    await expect(fourthDevice.page.getByTestId(`remove-device-${deviceToRemove}`)).toHaveCount(0);
    await fourthDevice.page.getByTestId("close-settings").click();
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
    await expectAccountSaveSynced(page);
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
    await expectAccountSaveSynced(secondDevice.page);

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

test("active devices receive remote score and inventory without losing local edits", async ({ page, browser }) => {
  test.setTimeout(90_000);
  await page.setViewportSize({ width: 844, height: 390 });
  const initialSave = {
    score: 500,
    highScore: 500,
    coins: 120,
    orders: 0,
    stage: 1,
    stageOrders: 0,
    level: 1,
    inventory: [],
    sound: true,
    music: true,
  };
  const session = { ...stageOneOrder, room: "back", supplyBonusPending: true };
  await page.addInitScript(({ save, gameSession }) => {
    localStorage.setItem("kiosco-boricua-save-v1", JSON.stringify(save));
    localStorage.setItem("kiosco-boricua-session-v1", JSON.stringify(gameSession));
  }, { save: initialSave, gameSession: session });

  const userId = await createTestAccount(page, true);
  let secondDevice: Awaited<ReturnType<typeof signInAnotherDevice>> | undefined;
  let releaseHeldWrite!: () => void;
  try {
    await expectAccountSaveSynced(page);
    secondDevice = await signInAnotherDevice(browser, userId, session);
    await expectAccountSaveSynced(secondDevice.page);
    await page.getByTestId("play-button").click();
    await secondDevice.page.getByTestId("play-button").click();
    await expect(page.getByTestId("game-screen")).toBeVisible();
    await expect(secondDevice.page.getByTestId("game-screen")).toBeVisible();
    await expect(page.getByTestId("game-save-notice")).toHaveCount(0);

    const secondChickenQty = secondDevice.page.getByTestId("stock-quantity-whole-chicken").locator("b");
    const initialChickenQty = Number(await secondChickenQty.innerText());
    let writeIntercepted!: () => void;
    const writeStarted = new Promise<void>((resolve) => { writeIntercepted = resolve; });
    const heldWrite = new Promise<void>((resolve) => { releaseHeldWrite = resolve; });
    let hasHeldWrite = false;
    await secondDevice.page.route("**/api/game/save", async (route) => {
      if (route.request().method() !== "PUT") {
        await route.continue();
        return;
      }
      if (!hasHeldWrite) {
        hasHeldWrite = true;
        writeIntercepted();
        await heldWrite;
      }
      await route.continue();
    });

    await secondDevice.page.getByTestId("settings-button").click();
    await secondDevice.page.getByTestId("sound-toggle").click();
    await secondDevice.page.getByTestId("close-settings").click();
    await writeStarted;

    const chickenAdd = page.getByTestId("supply-plus-whole-chicken");
    await expect(chickenAdd).toHaveCount(1);
    await chickenAdd.click();
    await page.getByTestId("purchase-button").click();

    await expect(secondDevice.page.getByTestId("score-value")).toHaveText("560", { timeout: 15_000 });
    await expect.poll(async () => Number(await secondChickenQty.innerText()), { timeout: 15_000 })
      .toBeGreaterThan(initialChickenQty);
    await expect(secondDevice.page.getByTestId("game-save-notice"))
      .toContainText("Your game was updated from another device.");
    const localSave = await secondDevice.page.evaluate(() =>
      JSON.parse(localStorage.getItem("kiosco-boricua-save-v1") ?? "{}"),
    );
    expect(localSave.sound).toBe(false);
    expect(await secondDevice.page.getByTestId("game-screen").isVisible()).toBe(true);
  } finally {
    releaseHeldWrite?.();
    if (secondDevice) await secondDevice.context.close();
    await deleteTestAccount(userId);
  }
});

test("two active devices retry stale saves and keep the merged score and inventory", async ({ page, browser }) => {
  test.setTimeout(90_000);
  await page.setViewportSize({ width: 844, height: 390 });
  const initialSave = {
    score: 500,
    highScore: 500,
    coins: 120,
    orders: 0,
    stage: 1,
    stageOrders: 0,
    level: 1,
    inventory: [],
    sound: true,
    music: true,
  };
  const firstSession = {
    ...stageOneOrder,
    room: "back",
    supplyBonusPending: true,
    alertTime: 300,
    lowStockCycleActive: true,
  };
  const secondSession = {
    ...stageOneOrder,
    room: "back",
    supplyBonusPending: false,
    alertTime: 300,
    lowStockCycleActive: false,
  };
  await page.addInitScript(({ save, session }) => {
    localStorage.setItem("kiosco-boricua-save-v1", JSON.stringify(save));
    localStorage.setItem("kiosco-boricua-session-v1", JSON.stringify(session));
  }, { save: initialSave, session: firstSession });

  const userId = await createTestAccount(page, true);
  let secondDevice: Awaited<ReturnType<typeof signInAnotherDevice>> | undefined;
  try {
    await expectAccountSaveSynced(page);
    const initialEnvelope = await page.evaluate(async () => {
      const response = await fetch("/api/game/save", { credentials: "include" });
      return response.json();
    });
    expect(initialEnvelope).toMatchObject({ save: { score: 500 }, revision: 1 });

    secondDevice = await signInAnotherDevice(browser, userId, secondSession);
    await expectAccountSaveSynced(secondDevice.page);
    const secondEnvelope = await secondDevice.page.evaluate(async () => {
      const response = await fetch("/api/game/save", { credentials: "include" });
      return response.json();
    });
    expect(secondEnvelope.revision).toBe(initialEnvelope.revision);

    await Promise.all([page.reload(), secondDevice.page.reload()]);
    await expectAccountSaveSynced(page);
    await expectAccountSaveSynced(secondDevice.page);
    const [reloadedEnvelope, secondReloadedEnvelope] = await Promise.all([
      page.evaluate(async () => {
        const response = await fetch("/api/game/save", { credentials: "include" });
        return response.json();
      }),
      secondDevice.page.evaluate(async () => {
        const response = await fetch("/api/game/save", { credentials: "include" });
        return response.json();
      }),
    ]);
    expect(secondReloadedEnvelope.revision).toBe(reloadedEnvelope.revision);

    await page.getByTestId("play-button").click();
    await secondDevice.page.getByTestId("play-button").click();
    await expect(page.getByTestId("game-screen")).toBeVisible();
    await expect(secondDevice.page.getByTestId("game-screen")).toBeVisible();
    await expect(page.getByTestId("supply-bonus-timer")).toBeVisible();
    await expect(page.getByTestId("room-title")).toHaveText("BACK END");
    await expect(secondDevice.page.getByTestId("room-title")).toHaveText("BACK END");
    const [concurrentBase, secondConcurrentBase] = await Promise.all([
      page.evaluate(async () => {
        const response = await fetch("/api/game/save", { credentials: "include" });
        return response.json();
      }),
      secondDevice.page.evaluate(async () => {
        const response = await fetch("/api/game/save", { credentials: "include" });
        return response.json();
      }),
    ]);
    expect(concurrentBase.revision).toBe(reloadedEnvelope.revision);
    expect(secondConcurrentBase.revision).toBe(concurrentBase.revision);

    const heldWrites: Array<{ device: string; revision: number; save: typeof initialSave }> = [];
    const responses: Array<{ device: string; status: number; revision: number }> = [];
    let releaseOverlap!: () => void;
    const overlapBarrier = new Promise<void>((resolve) => { releaseOverlap = resolve; });
    const installWriteGate = async (target: Page, device: string) => {
      target.on("response", (response) => {
        if (response.url().endsWith("/api/game/save") && response.request().method() === "PUT") {
          const body = response.request().postDataJSON() as { revision: number };
          responses.push({ device, status: response.status(), revision: body.revision });
        }
      });
      await target.route("**/api/game/save", async (route) => {
        if (route.request().method() !== "PUT") {
          await route.continue();
          return;
        }
        const body = route.request().postDataJSON() as { revision: number; save: typeof initialSave };
        heldWrites.push({ device, revision: body.revision, save: body.save });
        if (heldWrites.length <= 2) {
          if (heldWrites.length === 2) releaseOverlap();
          await overlapBarrier;
        }
        await route.continue();
      });
    };
    await installWriteGate(page, "first");
    await installWriteGate(secondDevice.page, "second");

    const buySupply = async (target: Page, supplyId: string) => {
      const addSupply = target.getByTestId(`supply-plus-${supplyId}`);
      await expect(addSupply).toHaveCount(1, { timeout: 5_000 });
      await addSupply.scrollIntoViewIfNeeded();
      await addSupply.click({ timeout: 10_000 });
      await target.getByTestId("purchase-button").click({ timeout: 10_000 });
    };
    await Promise.all([
      buySupply(page, "whole-chicken"),
      buySupply(secondDevice.page, "black-tea-bags"),
    ]);

    await expect.poll(() => heldWrites.length).toBeGreaterThanOrEqual(3);
    await expect.poll(() => responses.length).toBeGreaterThanOrEqual(3);
    expect(heldWrites[0]!.revision).toBe(concurrentBase.revision);
    expect(heldWrites[1]!.revision).toBe(concurrentBase.revision);
    expect(new Set(heldWrites.slice(0, 2).map((write) => write.device)).size).toBe(2);
    expect(heldWrites[0]!.save.score).not.toBe(heldWrites[1]!.save.score);
    expect(heldWrites[2]!.revision).toBeGreaterThan(concurrentBase.revision);
    expect(responses.slice(0, 2).map((response) => response.status).sort()).toEqual([200, 409]);
    const winner = responses.slice(0, 2).find((response) => response.status === 200)!.device;
    const winnerPage = winner === "first" ? page : secondDevice.page;

    await expect.poll(async () => {
      const envelope = await page.evaluate(async () => {
        const response = await fetch("/api/game/save", { credentials: "include" });
        return response.json();
      });
      return envelope.revision;
    }).toBeGreaterThanOrEqual(concurrentBase.revision + 2);
    const savedAfterRetry = await page.evaluate(async () => {
      const response = await fetch("/api/game/save", { credentials: "include" });
      return response.json();
    });
    expect(savedAfterRetry.save.score).toBe(560);
    expect(savedAfterRetry.save.inventory).toContainEqual(expect.objectContaining({
      id: "whole-chicken",
      qty: expect.any(Number),
    }));
    expect(savedAfterRetry.save.inventory.find((item: { id: string }) => item.id === "whole-chicken").qty)
      .toBeGreaterThan(initialEnvelope.save.inventory.find((item: { id: string }) => item.id === "whole-chicken").qty);
    expect(savedAfterRetry.save.inventory.find((item: { id: string }) => item.id === "black-tea-bags").qty)
      .toBeGreaterThan(initialEnvelope.save.inventory.find((item: { id: string }) => item.id === "black-tea-bags").qty);

    const responsesBeforeWinnerEdit = responses.length;
    await winnerPage.getByTestId("settings-button").click();
    await winnerPage.getByTestId("sound-toggle").click();
    await expect.poll(() => responses.length).toBeGreaterThanOrEqual(responsesBeforeWinnerEdit + 2);
    await expect.poll(async () => {
      const local = await winnerPage.evaluate(() => JSON.parse(localStorage.getItem("kiosco-boricua-save-v1") ?? "{}"));
      const rice = local.inventory.find((item: { id: string }) => item.id === "whole-chicken")?.qty;
      const tea = local.inventory.find((item: { id: string }) => item.id === "black-tea-bags")?.qty;
      return { score: local.score, chicken: rice, tea };
    }).toEqual({
      score: savedAfterRetry.save.score,
      chicken: savedAfterRetry.save.inventory.find((item: { id: string }) => item.id === "whole-chicken").qty,
      tea: savedAfterRetry.save.inventory.find((item: { id: string }) => item.id === "black-tea-bags").qty,
    });
    const loserPage = winner === "first" ? secondDevice.page : page;
    await expect.poll(async () => {
      const local = await loserPage.evaluate(() => JSON.parse(localStorage.getItem("kiosco-boricua-save-v1") ?? "{}"));
      const chicken = local.inventory.find((item: { id: string }) => item.id === "whole-chicken")?.qty;
      const tea = local.inventory.find((item: { id: string }) => item.id === "black-tea-bags")?.qty;
      return { score: local.score, chicken, tea };
    }).toEqual({
      score: savedAfterRetry.save.score,
      chicken: savedAfterRetry.save.inventory.find((item: { id: string }) => item.id === "whole-chicken").qty,
      tea: savedAfterRetry.save.inventory.find((item: { id: string }) => item.id === "black-tea-bags").qty,
    });
  } finally {
    if (secondDevice) await secondDevice.context.close();
    await deleteTestAccount(userId);
  }
});

test("two active devices keep the farther stage progress after overlapping saves", async ({ page, browser }) => {
  test.setTimeout(90_000);
  await page.setViewportSize({ width: 844, height: 390 });
  const initialSave = {
    score: 500,
    highScore: 500,
    coins: 120,
    orders: 8,
    stage: 1,
    stageOrders: 8,
    level: 1,
    inventory: [],
    sound: true,
    music: true,
  };
  await page.addInitScript(({ save, session }) => {
    localStorage.setItem("kiosco-boricua-save-v1", JSON.stringify(save));
    localStorage.setItem("kiosco-boricua-session-v1", JSON.stringify(session));
  }, { save: initialSave, session: stageOneOrder });

  const userId = await createTestAccount(page, true);
  let secondDevice: Awaited<ReturnType<typeof signInAnotherDevice>> | undefined;
  let releaseWrites!: () => void;
  const heldWrites: Array<{
    device: string;
    revision: number;
    progression: { level: number; stage: number; stageOrders: number };
  }> = [];
  const responses: Array<{
    device: string;
    status: number;
    revision: number;
    progression: { level: number; stage: number; stageOrders: number };
  }> = [];
  try {
    await expectAccountSaveSynced(page);
    const initialEnvelope = await page.evaluate(async () => {
      const response = await fetch("/api/game/save", { credentials: "include" });
      return response.json();
    });
    expect(initialEnvelope).toMatchObject({
      save: { level: 1, stage: 1, stageOrders: 8 },
      revision: 1,
    });

    secondDevice = await signInAnotherDevice(browser, userId, stageOneOrder);
    await expectAccountSaveSynced(secondDevice.page);
    const secondEnvelope = await secondDevice.page.evaluate(async () => {
      const response = await fetch("/api/game/save", { credentials: "include" });
      return response.json();
    });
    expect(secondEnvelope).toMatchObject({
      save: { level: 1, stage: 1, stageOrders: 8 },
      revision: initialEnvelope.revision,
    });
    const [firstConcurrentBase, secondConcurrentBase] = await Promise.all([
      page.evaluate(async () => {
        const response = await fetch("/api/game/save", { credentials: "include" });
        return response.json();
      }),
      secondDevice.page.evaluate(async () => {
        const response = await fetch("/api/game/save", { credentials: "include" });
        return response.json();
      }),
    ]);
    expect(firstConcurrentBase.revision).toBe(secondConcurrentBase.revision);
    expect(firstConcurrentBase.save).toMatchObject({ level: 1, stage: 1, stageOrders: 8 });
    const concurrentBaseRevision = firstConcurrentBase.revision;

    await Promise.all([
      page.getByTestId("play-button").click(),
      secondDevice.page.getByTestId("play-button").click(),
    ]);
    await expect(page.getByTestId("game-screen")).toBeVisible();
    await expect(secondDevice.page.getByTestId("game-screen")).toBeVisible();

    const heldFirstWrite = new Promise<void>((resolve) => { releaseWrites = resolve; });
    const observeWrites = (target: Page, device: string) => {
      target.on("response", (response) => {
        if (response.url().endsWith("/api/game/save") && response.request().method() === "PUT") {
          const body = response.request().postDataJSON() as {
            revision: number;
            save: { level: number; stage: number; stageOrders: number };
          };
          responses.push({
            device,
            status: response.status(),
            revision: body.revision,
            progression: body.save,
          });
        }
      });
    };
    observeWrites(page, "first");
    observeWrites(secondDevice.page, "second");
    await page.route("**/api/game/save", async (route) => {
      if (route.request().method() !== "PUT") {
        await route.continue();
        return;
      }
      if (heldWrites.length === 0) {
        const body = route.request().postDataJSON() as {
          revision: number;
          save: { level: number; stage: number; stageOrders: number };
        };
        heldWrites.push({ device: "first", revision: body.revision, progression: body.save });
        await heldFirstWrite;
      }
      await route.continue();
    });

    await Promise.all([finishOneOrder(page), finishOneOrder(secondDevice.page)]);
    await expect.poll(async () => {
      const local = await page.evaluate(() => JSON.parse(
        localStorage.getItem("kiosco-boricua-save-v1") ?? "{}",
      ));
      const otherLocal = await secondDevice!.page.evaluate(() => JSON.parse(
        localStorage.getItem("kiosco-boricua-save-v1") ?? "{}",
      ));
      return [local.stageOrders, otherLocal.stageOrders];
    }).toEqual([9, 9]);
    await expect.poll(() => heldWrites.length).toBe(1);
    expect(heldWrites[0]!.revision).toBeGreaterThanOrEqual(concurrentBaseRevision);
    expect(heldWrites[0]!.progression).toMatchObject({ level: 1, stage: 1, stageOrders: 9 });
    await expect.poll(() => responses.some((response) =>
      response.device === "second" && response.status === 200 &&
      response.progression.stage === 1 && response.progression.stageOrders === 9,
    )).toBe(true);

    await expect(secondDevice.page.locator(".ticket-progress")).toHaveText("0/3", { timeout: 10_000 });
    await finishCurrentOrder(secondDevice.page);
    await expect(secondDevice.page.getByTestId("stage-modal")).toBeVisible({ timeout: 10_000 });
    await secondDevice.page.getByTestId("continue-button").click();
    await expect.poll(() => secondDevice!.page.evaluate(() => {
      const local = JSON.parse(localStorage.getItem("kiosco-boricua-save-v1") ?? "{}");
      return { level: local.level, stage: local.stage, stageOrders: local.stageOrders };
    })).toEqual({ level: 1, stage: 2, stageOrders: 0 });

    await expect.poll(async () => {
      const envelope = await page.evaluate(async () => {
        const response = await fetch("/api/game/save", { credentials: "include" });
        return response.json();
      });
      return {
        revision: envelope.revision,
        level: envelope.save.level,
        stage: envelope.save.stage,
        stageOrders: envelope.save.stageOrders,
      };
    }, { timeout: 20_000 }).toMatchObject({
      revision: expect.any(Number),
      level: 1,
      stage: 2,
      stageOrders: 0,
    });
    await expect.poll(async () => page.evaluate(() => {
      const local = JSON.parse(localStorage.getItem("kiosco-boricua-save-v1") ?? "{}");
      return { level: local.level, stage: local.stage, stageOrders: local.stageOrders };
    }), { timeout: 10_000 }).toEqual({ level: 1, stage: 2, stageOrders: 0 });

    releaseWrites();
    await expect.poll(() => responses.some((response) =>
      response.device === "first" && response.status === 409,
    )).toBe(true);
    expect(responses.find((response) => response.device === "first")?.revision)
      .toBe(responses.find((response) => response.device === "second")?.revision);
    await expect.poll(async () => {
      const first = await page.evaluate(() => {
        const local = JSON.parse(localStorage.getItem("kiosco-boricua-save-v1") ?? "{}");
        return { level: local.level, stage: local.stage, stageOrders: local.stageOrders };
      });
      const second = await secondDevice!.page.evaluate(() => {
        const local = JSON.parse(localStorage.getItem("kiosco-boricua-save-v1") ?? "{}");
        return { level: local.level, stage: local.stage, stageOrders: local.stageOrders };
      });
      return [first, second];
    }, { timeout: 20_000 }).toEqual([
      { level: 1, stage: 2, stageOrders: 0 },
      { level: 1, stage: 2, stageOrders: 0 },
    ]);
  } finally {
    releaseWrites?.();
    if (secondDevice) await secondDevice.context.close();
    await deleteTestAccount(userId);
  }
});

test("reloading during the stage celebration resumes from the saved next stage", async ({ page }) => {
  await page.setViewportSize({ width: 844, height: 390 });
  const initialSave = {
    score: 500,
    highScore: 500,
    coins: 120,
    orders: 9,
    stage: 1,
    stageOrders: 9,
    level: 1,
    inventory: [],
    sound: false,
    music: false,
  };
  await page.addInitScript(({ session, save }) => {
    localStorage.setItem("kiosco-boricua-session-v1", JSON.stringify(session));
    localStorage.setItem("kiosco-boricua-save-v1", JSON.stringify(save));
  }, { session: stageOneOrder, save: initialSave });

  const userId = await createTestAccount(page, true);
  try {
    await expectAccountSaveSynced(page);
    const initialEnvelope = await page.evaluate(async () => {
      const response = await fetch("/api/game/save", { credentials: "include" });
      return response.json();
    });
    expect(initialEnvelope).toMatchObject({
      save: { level: 1, stage: 1, stageOrders: 9 },
      revision: 1,
    });

    await page.getByTestId("play-button").click();
    await expect(page.getByTestId("game-screen")).toBeVisible();
    const nextStageSave = page.waitForResponse((response) => {
      const request = response.request();
      if (!response.url().endsWith("/api/game/save") || request.method() !== "PUT") return false;
      const body = request.postDataJSON() as {
        save?: { level?: number; stage?: number; stageOrders?: number };
      };
      return body.save?.level === 1 && body.save.stage === 2 && body.save.stageOrders === 0;
    });

    await finishCurrentOrder(page);
    const saveResponse = await nextStageSave;
    expect(saveResponse.ok()).toBe(true);
    await expect(page.getByTestId("stage-modal")).toBeVisible({ timeout: 8_000 });

    const savedDuringCelebration = await page.evaluate(async () => {
      const response = await fetch("/api/game/save", { credentials: "include" });
      return response.json();
    });
    expect(savedDuringCelebration.revision).toBeGreaterThan(initialEnvelope.revision);
    expect(savedDuringCelebration.save).toMatchObject({
      level: 1,
      stage: 2,
      stageOrders: 0,
      orders: 10,
    });

    await page.reload();
    await page.getByTestId("play-button").click();
    await expect(page.getByTestId("game-screen")).toBeVisible();
    await expect(page.locator(".progress-tab")).toContainText("LEVEL 1");
    await expect(page.locator(".progress-tab")).toContainText("STAGE 2");
    await expect.poll(() => page.evaluate(() => {
      const local = JSON.parse(localStorage.getItem("kiosco-boricua-save-v1") ?? "{}");
      return { level: local.level, stage: local.stage, stageOrders: local.stageOrders };
    })).toEqual({ level: 1, stage: 2, stageOrders: 0 });
  } finally {
    await deleteTestAccount(userId);
  }
});

test("offline stage advancement is restored to the account when the browser reconnects", async ({ page }) => {
  await page.setViewportSize({ width: 844, height: 390 });
  const initialSave = {
    score: 500,
    highScore: 500,
    coins: 120,
    orders: 9,
    stage: 1,
    stageOrders: 9,
    level: 1,
    inventory: [],
    sound: true,
    music: true,
  };
  await page.addInitScript(({ session, save }) => {
    localStorage.setItem("kiosco-boricua-session-v1", JSON.stringify(session));
    localStorage.setItem("kiosco-boricua-save-v1", JSON.stringify(save));
  }, { session: stageOneOrder, save: initialSave });
  const userId = await createTestAccount(page, true);
  try {
    await expectAccountSaveSynced(page);
    const initialEnvelope = await page.evaluate(async () => {
      const response = await fetch("/api/game/save", { credentials: "include" });
      return response.json();
    });
    expect(initialEnvelope).toMatchObject({
      save: { level: 1, stage: 1, stageOrders: 9 },
      revision: 1,
    });

    await page.context().setOffline(true);
    await page.getByTestId("play-button").click();
    await expect(page.getByTestId("game-screen")).toBeVisible();
    await finishCurrentOrder(page);
    await expect(page.getByTestId("stage-modal")).toBeVisible();
    await page.getByTestId("continue-button").click();
    await expect.poll(() => page.evaluate(() => {
      const local = JSON.parse(localStorage.getItem("kiosco-boricua-save-v1") ?? "{}");
      return { level: local.level, stage: local.stage, stageOrders: local.stageOrders };
    })).toEqual({ level: 1, stage: 2, stageOrders: 0 });
    await expect(page.getByTestId("game-save-notice")).toContainText(
      "saved on this device, but account sync still needs attention",
    );
    const queued = await page.evaluate(() => {
      const pending = JSON.parse(localStorage.getItem("kiosco-boricua-pending-account-save-v1") ?? "null");
      return pending && { hasSave: Boolean(pending.save), revision: pending.revision };
    });
    expect(queued).toMatchObject({ hasSave: true, revision: expect.any(Number) });

    await page.context().setOffline(false);
    await expect(page.getByTestId("game-save-notice")).toHaveText(
      "Your game progress is synced to your account.",
      { timeout: 15_000 },
    );
    await expect.poll(() => page.evaluate(() =>
      localStorage.getItem("kiosco-boricua-pending-account-save-v1"),
    )).toBeNull();
    const saved = await page.evaluate(async () => {
      const response = await fetch("/api/game/save", { credentials: "include" });
      return response.json();
    });
    expect(saved.revision).toBeGreaterThan(initialEnvelope.revision);
    expect(saved.save).toMatchObject({ level: 1, stage: 2, stageOrders: 0, orders: 10 });
    await expect.poll(() => page.evaluate(() => {
      const local = JSON.parse(localStorage.getItem("kiosco-boricua-save-v1") ?? "{}");
      return { level: local.level, stage: local.stage, stageOrders: local.stageOrders };
    })).toEqual({ level: 1, stage: 2, stageOrders: 0 });
  } finally {
    await deleteTestAccount(userId);
  }
});

test("repeated shared-save read failures warn without stopping play and clear after recovery", async ({ page }) => {
  await page.setViewportSize({ width: 844, height: 390 });
  await page.addInitScript((session) => {
    localStorage.setItem("kiosco-boricua-session-v1", JSON.stringify(session));
  }, stageOneOrder);
  const userId = await createTestAccount(page, true);
  try {
    await expectAccountSaveSynced(page);
    let failReads = true;
    await page.route("**/api/game/save", async (route) => {
      if (route.request().method() === "GET" && failReads) {
        await route.fulfill({
          status: 503,
          contentType: "application/json",
          body: JSON.stringify({ error: "Temporary save read failure" }),
        });
        return;
      }
      await route.continue();
    });

    await page.getByTestId("play-button").click();
    await expect(page.getByTestId("game-screen")).toBeVisible();
    const warning = page.getByTestId("game-save-notice");
    await expect(warning).toContainText(
      "Shared progress could not refresh. You can keep playing; this device will keep trying.",
      { timeout: 15_000 },
    );
    await expect(page.getByTestId("game-screen")).toBeVisible();

    await finishOneOrder(page);
    await expect.poll(() => page.evaluate(() => {
      const save = JSON.parse(localStorage.getItem("kiosco-boricua-save-v1") ?? "{}");
      return save.orders;
    })).toBe(1);

    failReads = false;
    await expect(warning).toHaveCount(0, { timeout: 10_000 });
    await expect(page.getByTestId("game-screen")).toBeVisible();
  } finally {
    await deleteTestAccount(userId);
  }
});
