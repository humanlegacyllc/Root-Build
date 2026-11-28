import { randomUUID } from "node:crypto";
import { createClerkClient } from "@clerk/backend";
import type { Page } from "@playwright/test";
import { eq } from "drizzle-orm";
import {
  db,
  gameAccountsTable,
  gameDevicesTable,
  gameEntitlementsTable,
  gameSavesTable,
} from "@workspace/db";

const secretKey = process.env.CLERK_SECRET_KEY;
if (!secretKey) throw new Error("CLERK_SECRET_KEY must be available to run authenticated gameplay tests.");
const clerk = createClerkClient({ secretKey });

export async function createTestAccount(page: Page, unlocked = false): Promise<string> {
  const user = await clerk.users.createUser({
    emailAddress: [`soul-food-e2e-${randomUUID()}@example.com`],
    firstName: "Soul Food Test",
    skipPasswordRequirement: true,
  });

  try {
    if (unlocked) {
      await db.insert(gameEntitlementsTable).values({
        userId: user.id,
        checkoutSessionId: `cs_test_${randomUUID()}`,
        paymentIntentId: null,
        stripeCustomerId: null,
      });
    }
    await signInTestUser(page, user.id);
    return user.id;
  } catch (error) {
    await deleteTestAccount(user.id);
    throw error;
  }
}

export async function signInTestUser(page: Page, userId: string): Promise<void> {
  let signInToken;
  let lastSignInTokenError: unknown;
  for (let attempt = 0; attempt < 3; attempt += 1) {
    try {
      signInToken = await clerk.signInTokens.createSignInToken({
        userId,
        expiresInSeconds: 300,
      });
      break;
    } catch (error) {
      lastSignInTokenError = error;
      if (attempt < 2) await new Promise((resolve) => setTimeout(resolve, 400 * (attempt + 1)));
    }
  }
  if (!signInToken) throw lastSignInTokenError ?? new Error("Unable to create a temporary test sign-in.");
  await page.goto("/");
  await page.waitForFunction(
    () => Boolean((window as Window & { Clerk?: { loaded?: boolean } }).Clerk?.loaded),
    null,
    { timeout: 30_000 },
  );
  // Observe the app's initial registration request instead of sending a second
  // cookie-less request in parallel, which would register a phantom device.
  const accessReady = page.waitForResponse((response) =>
    new URL(response.url()).pathname === "/api/game/access" &&
    (response.status() === 200 || response.status() === 403),
    { timeout: 30_000 },
  );
  await page.evaluate(async (ticket) => {
    const clerk = (window as Window & { Clerk?: any }).Clerk;
    if (!clerk?.client?.signIn || !clerk.setActive) throw new Error("Clerk sign-in is unavailable in the browser.");
    const attempt = await clerk.client.signIn.create({ strategy: "ticket", ticket });
    if (attempt.status !== "complete" || !attempt.createdSessionId) {
      throw new Error(`Clerk test sign-in did not complete (${attempt.status}).`);
    }
    await clerk.setActive({ session: attempt.createdSessionId });
  }, signInToken.token);
  await page.getByTestId("play-button").waitFor({ state: "visible", timeout: 30_000 });
  await accessReady;
}

export async function deleteTestAccount(userId: string): Promise<void> {
  await db.delete(gameSavesTable).where(eq(gameSavesTable.userId, userId));
  await db.delete(gameDevicesTable).where(eq(gameDevicesTable.userId, userId));
  await db.delete(gameEntitlementsTable).where(eq(gameEntitlementsTable.userId, userId));
  await db.delete(gameAccountsTable).where(eq(gameAccountsTable.userId, userId));
  await clerk.users.deleteUser(userId);
}
