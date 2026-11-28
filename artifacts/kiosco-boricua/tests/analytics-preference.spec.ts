import { expect, test, type Browser, type Page } from "@playwright/test";
import { createTestAccount, deleteTestAccount, signInTestUser } from "./test-account";

async function openAnalyticsSetting(page: Page) {
  await page.getByTestId("settings-button").click();
  const toggle = page.getByTestId("analytics-toggle");
  await expect(toggle).toBeVisible();
  return toggle;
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

test("authenticated devices share analytics choices while signed-out choices stay local", async ({ page, browser }) => {
  const userId = await createTestAccount(page);
  let secondDevice: Awaited<ReturnType<typeof signInAnotherDevice>> | undefined;
  let signedOutContext: Awaited<ReturnType<Browser["newContext"]>> | undefined;

  try {
    secondDevice = await signInAnotherDevice(browser, userId);

    const firstToggle = await openAnalyticsSetting(page);
    const secondToggle = await openAnalyticsSetting(secondDevice.page);
    await expect(firstToggle).toHaveAttribute("aria-pressed", "true");
    await expect(secondToggle).toHaveAttribute("aria-pressed", "true");

    await firstToggle.click();
    await expect(firstToggle).toHaveAttribute("aria-pressed", "false");
    await expect(secondToggle).toHaveAttribute("aria-pressed", "false", { timeout: 10_000 });

    await secondToggle.click();
    await expect(secondToggle).toHaveAttribute("aria-pressed", "true");
    await expect(firstToggle).toHaveAttribute("aria-pressed", "true", { timeout: 10_000 });

    signedOutContext = await browser.newContext({
      viewport: { width: 390, height: 844 },
      isMobile: true,
      hasTouch: true,
    });
    const signedOutPage = await signedOutContext.newPage();
    await signedOutPage.goto("/");
    const signedOutToggle = await openAnalyticsSetting(signedOutPage);
    await expect(signedOutToggle).toHaveAttribute("aria-pressed", "true");

    await signedOutToggle.click();
    await expect(signedOutToggle).toHaveAttribute("aria-pressed", "false");
    await expect.poll(() => signedOutPage.evaluate(() =>
      localStorage.getItem("kiosco-boricua-optional-analytics-v1"),
    )).toBe("false");

    await expect(firstToggle).toHaveAttribute("aria-pressed", "true");
    await expect(secondToggle).toHaveAttribute("aria-pressed", "true");
  } finally {
    await signedOutContext?.close();
    await secondDevice?.context.close();
    await deleteTestAccount(userId);
  }
});
