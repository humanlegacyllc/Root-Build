import { randomUUID } from "node:crypto";
import { Router, type IRouter, type Request, type Response } from "express";
import { getAuth } from "@clerk/express";
import { and, desc, eq, sql } from "drizzle-orm";
import {
  GetAnalyticsPreferenceResponse,
  UpdateAnalyticsPreferenceBody,
  UpdateAnalyticsPreferenceResponse,
  UpdateGameSaveBody,
  UpdateGameSaveResponse,
} from "@workspace/api-zod";
import { db, gameAccountsTable, gameDevicesTable, gameEntitlementsTable, gameSavesTable, gameSupportLookupAuditsTable } from "@workspace/db";
import { getUncachableStripeClient } from "../stripeClient";
import { canRegisterAnotherDevice, DEVICE_LIMIT, FULL_GAME_SKU, isAuthorizedSupportUser } from "../gameAccessPolicy";
import {
  getFullGameProductAndPrice,
  getSupportEntitlementStatus,
  grantFullGameEntitlement,
  verifyFullGameCheckoutSession,
} from "../gameEntitlement";

const router: IRouter = Router();
const COOKIE_NAME = "soul_food_device";

type AuthenticatedRequest = Request & { signedCookies?: Record<string, string | false> };
type GameDevice = typeof gameDevicesTable.$inferSelect;

function getUserId(req: Request, res: Response): string | null {
  const userId = getAuth(req).userId;
  if (!userId) {
    res.status(401).json({ error: "Sign in to access your game account." });
    return null;
  }
  return userId;
}

function deviceLabel(userAgent: string | undefined): string {
  const ua = userAgent ?? "";
  const browser = /Edg\//.test(ua) ? "Edge" : /Firefox\//.test(ua) ? "Firefox" : /Chrome\//.test(ua) ? "Chrome" : /Safari\//.test(ua) ? "Safari" : "Web browser";
  const platform = /Android/.test(ua) ? "Android" : /iPhone|iPad/.test(ua) ? "iOS" : /Windows/.test(ua) ? "Windows" : /Mac OS/.test(ua) ? "macOS" : /Linux/.test(ua) ? "Linux" : "device";
  return `${browser} on ${platform}`;
}

async function ensureAccount(userId: string) {
  await db.insert(gameAccountsTable)
    .values({ userId })
    .onConflictDoNothing();
  const [account] = await db.select().from(gameAccountsTable)
    .where(eq(gameAccountsTable.userId, userId))
    .limit(1);
  if (!account) throw new Error("Unable to initialize the game account.");
  return account;
}

async function getDevices(userId: string): Promise<GameDevice[]> {
  return db.select().from(gameDevicesTable)
    .where(eq(gameDevicesTable.userId, userId))
    .orderBy(desc(gameDevicesTable.lastSeenAt));
}

async function requireRegisteredDevice(req: Request, res: Response, userId: string): Promise<boolean> {
  const deviceId = (req as AuthenticatedRequest).signedCookies?.[COOKIE_NAME];
  if (typeof deviceId === "string" && deviceId) {
    const [device] = await db.select({ id: gameDevicesTable.id }).from(gameDevicesTable)
      .where(and(eq(gameDevicesTable.id, deviceId), eq(gameDevicesTable.userId, userId)))
      .limit(1);
    if (device) return true;
  }
  res.status(403).json({
    error: "device_limit",
    message: "Register this device before syncing your game.",
  });
  return false;
}

function setDeviceCookie(res: Response, deviceId: string) {
  const secret = process.env.CLERK_SECRET_KEY;
  if (!secret) throw new Error("CLERK_SECRET_KEY is required to protect registered devices.");
  res.cookie(COOKIE_NAME, deviceId, {
    signed: true,
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: 365 * 24 * 60 * 60 * 1000,
  });
}

async function registerDevice(req: AuthenticatedRequest, res: Response, userId: string) {
  await ensureAccount(userId);
  let deviceId = req.signedCookies?.[COOKIE_NAME];
  if (typeof deviceId !== "string" || !deviceId) {
    deviceId = randomUUID();
    setDeviceCookie(res, deviceId);
  }
  const label = deviceLabel(req.get("user-agent"));

  return db.transaction(async (tx) => {
    await tx.execute(sql`SELECT pg_advisory_xact_lock(hashtext(${userId}))`);
    const [deviceIdOwner] = await tx.select({ userId: gameDevicesTable.userId })
      .from(gameDevicesTable)
      .where(eq(gameDevicesTable.id, deviceId))
      .limit(1);
    if (deviceIdOwner && deviceIdOwner.userId !== userId) {
      deviceId = randomUUID();
      setDeviceCookie(res, deviceId);
    }
    const [existing] = await tx.select().from(gameDevicesTable)
      .where(and(eq(gameDevicesTable.userId, userId), eq(gameDevicesTable.id, deviceId)))
      .limit(1);
    if (existing) {
      const [updated] = await tx.update(gameDevicesTable)
        .set({ label, lastSeenAt: new Date() })
        .where(and(eq(gameDevicesTable.id, deviceId), eq(gameDevicesTable.userId, userId)))
        .returning();
      const devices = await tx.select().from(gameDevicesTable)
        .where(eq(gameDevicesTable.userId, userId))
        .orderBy(desc(gameDevicesTable.lastSeenAt));
      return { allowed: true as const, deviceId, devices: devices.length ? devices : [updated] };
    }
    const devices = await tx.select().from(gameDevicesTable)
      .where(eq(gameDevicesTable.userId, userId))
      .orderBy(desc(gameDevicesTable.lastSeenAt));
    if (!canRegisterAnotherDevice(devices.length)) return { allowed: false as const, deviceId, devices };
    const [registered] = await tx.insert(gameDevicesTable).values({ id: deviceId, userId, label }).returning();
    return { allowed: true as const, deviceId, devices: [...devices, registered] };
  });
}

router.get("/game/access", async (req, res): Promise<void> => {
  const userId = getUserId(req, res);
  if (!userId) return;
  const [account, entitlement] = await Promise.all([
    ensureAccount(userId),
    db.select().from(gameEntitlementsTable).where(eq(gameEntitlementsTable.userId, userId)).limit(1).then((rows) => rows[0]),
  ]);
  const activeEntitlement = Boolean(entitlement && !entitlement.revokedAt);
  const device = await registerDevice(req as AuthenticatedRequest, res, userId);
  if (!device.allowed) {
    res.status(403).json({
      error: "device_limit",
      message: "This account is already registered on three devices. Remove one below to use this device.",
      unlocked: activeEntitlement,
      accessRevokedReason: entitlement?.revocationReason ?? null,
      trialCompleted: account.trialCompleted,
      registeredDevices: device.devices,
      maxDevices: DEVICE_LIMIT,
    });
    return;
  }
  res.json({
    unlocked: activeEntitlement,
    accessRevokedReason: entitlement?.revocationReason ?? null,
    trialCompleted: account.trialCompleted,
    registeredDevices: device.devices,
    currentDeviceId: device.deviceId,
    maxDevices: DEVICE_LIMIT,
  });
});

type SupportLookupOutcome = "success" | "denied";
type SupportLookupRecorder = (
  staffUserId: string,
  targetUserId: string,
  outcome: SupportLookupOutcome,
) => Promise<void>;

const recordSupportLookup: SupportLookupRecorder = async (staffUserId, targetUserId, outcome) => {
  await db.insert(gameSupportLookupAuditsTable).values({ staffUserId, targetUserId, outcome });
};

export function createSupportEntitlementsRouter(options: {
  resolveSupportUserId?: typeof getUserId;
  recordLookup?: SupportLookupRecorder;
} = {}): IRouter {
  const resolveSupportUserId = options.resolveSupportUserId ?? getUserId;
  const recordLookup = options.recordLookup ?? recordSupportLookup;
  const supportRouter: IRouter = Router();
  supportRouter.get("/:userId", async (req, res): Promise<void> => {
    const supportUserId = resolveSupportUserId(req, res);
    if (!supportUserId) return;

    const userId = Array.isArray(req.params.userId) ? req.params.userId[0] : req.params.userId;
    const targetUserId = userId ?? "";
    const record = (outcome: SupportLookupOutcome) => recordLookup(supportUserId, targetUserId, outcome);

    const configuredSupportUserIds = process.env.SOUL_FOOD_SUPPORT_USER_IDS;
    if (!configuredSupportUserIds?.trim()) {
      await record("denied");
      res.status(503).json({ error: "Support lookup is not configured." });
      return;
    }
    if (!isAuthorizedSupportUser(supportUserId, configuredSupportUserIds)) {
      await record("denied");
      res.status(403).json({ error: "You are not authorized to look up game access." });
      return;
    }

    if (!userId || userId.length > 255 || userId.trim() !== userId || /\s/.test(userId)) {
      await record("denied");
      res.status(400).json({ error: "A valid account ID is required." });
      return;
    }

    const entitlementStatus = await getSupportEntitlementStatus(userId);
    await record("success");
    res.json({
      accountId: userId,
      ...entitlementStatus,
    });
  });
  return supportRouter;
}

router.use("/game/support/entitlements", createSupportEntitlementsRouter());

router.get("/game/devices", async (req, res): Promise<void> => {
  const userId = getUserId(req, res);
  if (!userId) return;
  const devices = await getDevices(userId);
  const currentDeviceId = (req as AuthenticatedRequest).signedCookies?.[COOKIE_NAME];
  res.json({ devices, currentDeviceId, maxDevices: DEVICE_LIMIT });
});

router.delete("/game/devices/:deviceId", async (req, res): Promise<void> => {
  const userId = getUserId(req, res);
  if (!userId) return;
  const deviceId = Array.isArray(req.params.deviceId) ? req.params.deviceId[0] : req.params.deviceId;
  if (!deviceId || deviceId.length > 80) {
    res.status(400).json({ error: "Invalid device identifier." });
    return;
  }
  const removed = await db.delete(gameDevicesTable)
    .where(and(eq(gameDevicesTable.id, deviceId), eq(gameDevicesTable.userId, userId)))
    .returning({ id: gameDevicesTable.id });
  if (!removed.length) {
    res.status(404).json({ error: "Device not found." });
    return;
  }
  res.json({ devices: await getDevices(userId), maxDevices: DEVICE_LIMIT });
});

router.post("/game/trial-complete", async (req, res): Promise<void> => {
  const userId = getUserId(req, res);
  if (!userId) return;
  await ensureAccount(userId);
  await db.update(gameAccountsTable)
    .set({ trialCompleted: true, updatedAt: new Date() })
    .where(eq(gameAccountsTable.userId, userId));
  res.json({ trialCompleted: true });
});

router.get("/game/analytics-preference", async (req, res): Promise<void> => {
  const userId = getUserId(req, res);
  if (!userId) return;
  const account = await ensureAccount(userId);
  res.json(GetAnalyticsPreferenceResponse.parse({
    enabled: account.optionalAnalyticsEnabled,
  }));
});

router.put("/game/analytics-preference", async (req, res): Promise<void> => {
  const userId = getUserId(req, res);
  if (!userId) return;
  const parsed = UpdateAnalyticsPreferenceBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "The analytics preference is invalid." });
    return;
  }
  await ensureAccount(userId);
  const [account] = await db.update(gameAccountsTable)
    .set({ optionalAnalyticsEnabled: parsed.data.enabled, updatedAt: new Date() })
    .where(eq(gameAccountsTable.userId, userId))
    .returning({ optionalAnalyticsEnabled: gameAccountsTable.optionalAnalyticsEnabled });
  res.json(UpdateAnalyticsPreferenceResponse.parse({
    enabled: account?.optionalAnalyticsEnabled ?? parsed.data.enabled,
  }));
});

router.get("/game/save", async (req, res): Promise<void> => {
  const userId = getUserId(req, res);
  if (!userId) return;
  if (!await requireRegisteredDevice(req, res, userId)) return;
  const [record] = await db.select().from(gameSavesTable)
    .where(eq(gameSavesTable.userId, userId))
    .limit(1);
  res.json(UpdateGameSaveResponse.parse({
    save: record?.save ?? null,
    revision: record?.revision ?? 0,
    updatedAt: record?.updatedAt ?? null,
  }));
});

router.put("/game/save", async (req, res): Promise<void> => {
  const userId = getUserId(req, res);
  if (!userId) return;
  if (!await requireRegisteredDevice(req, res, userId)) return;
  const parsed = UpdateGameSaveBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "The saved game data is invalid." });
    return;
  }
  await ensureAccount(userId);

  const outcome = await db.transaction(async (tx) => {
    await tx.execute(sql`SELECT pg_advisory_xact_lock(hashtext(${userId}))`);
    const [current] = await tx.select().from(gameSavesTable)
      .where(eq(gameSavesTable.userId, userId))
      .limit(1);
    if ((current?.revision ?? 0) !== parsed.data.revision) {
      return {
        conflict: true as const,
        body: UpdateGameSaveResponse.parse({
          save: current?.save ?? null,
          revision: current?.revision ?? 0,
          updatedAt: current?.updatedAt ?? null,
        }),
      };
    }

    const now = new Date();
    const [record] = current
      ? await tx.update(gameSavesTable)
        .set({ save: parsed.data.save, revision: current.revision + 1, updatedAt: now })
        .where(eq(gameSavesTable.userId, userId))
        .returning()
      : await tx.insert(gameSavesTable)
        .values({ userId, save: parsed.data.save, revision: 1, updatedAt: now })
        .returning();
    return {
      conflict: false as const,
      body: UpdateGameSaveResponse.parse({
        save: record.save,
        revision: record.revision,
        updatedAt: record.updatedAt,
      }),
    };
  });

  res.status(outcome.conflict ? 409 : 200).json(outcome.body);
});

router.post("/game/checkout", async (req, res): Promise<void> => {
  const userId = getUserId(req, res);
  if (!userId) return;
  const [account, entitlement] = await Promise.all([
    ensureAccount(userId),
    db.select().from(gameEntitlementsTable).where(eq(gameEntitlementsTable.userId, userId)).limit(1).then((rows) => rows[0]),
  ]);
  if (entitlement && !entitlement.revokedAt) {
    res.status(409).json({ error: "This account already has the full-game unlock." });
    return;
  }
  const device = await registerDevice(req as AuthenticatedRequest, res, userId);
  if (!device.allowed) {
    res.status(403).json({ error: "device_limit", message: "Remove a registered device before purchasing on this device.", registeredDevices: device.devices, maxDevices: DEVICE_LIMIT });
    return;
  }
  const stripe = await getUncachableStripeClient();
  let customerId = account.stripeCustomerId;
  if (!customerId) {
    const customer = await stripe.customers.create(
      { metadata: { soul_food_user_id: userId } },
      { idempotencyKey: `soul-food-customer-${userId}` },
    );
    customerId = customer.id;
    await db.update(gameAccountsTable)
      .set({ stripeCustomerId: customerId, updatedAt: new Date() })
      .where(eq(gameAccountsTable.userId, userId));
  }
  const { priceId } = await getFullGameProductAndPrice(stripe);
  const browserOrigin = req.get("origin");
  const host = req.get("host");
  let originHost = "";
  try {
    originHost = new URL(browserOrigin ?? "").host;
  } catch {
    originHost = "";
  }
  if (!browserOrigin || !host || originHost !== host) {
    res.status(400).json({ error: "Checkout must be started from the Soul Food website." });
    return;
  }
  const checkout = await stripe.checkout.sessions.create({
    mode: "payment",
    customer: customerId,
    // Let Stripe's Managed Payments configuration select compatible methods.
    line_items: [{ price: priceId, quantity: 1 }],
    client_reference_id: userId,
    metadata: { userId, sku: FULL_GAME_SKU },
    success_url: `${browserOrigin}/?checkout=success&session_id={CHECKOUT_SESSION_ID}`,
    cancel_url: `${browserOrigin}/?checkout=cancelled`,
  });
  if (!checkout.url) {
    res.status(502).json({ error: "Stripe did not return a checkout link." });
    return;
  }
  res.json({ url: checkout.url });
});

router.post("/game/checkout/recover", async (req, res): Promise<void> => {
  const userId = getUserId(req, res);
  if (!userId) return;
  const sessionId = req.body?.sessionId;
  if (typeof sessionId !== "string" || sessionId.length > 255 || !/^cs_[A-Za-z0-9_]+$/.test(sessionId)) {
    res.status(400).json({ error: "A valid Stripe Checkout Session is required." });
    return;
  }

  const verification = await verifyFullGameCheckoutSession(sessionId, userId);
  if (!verification.matchesPurchase) {
    res.status(404).json({ error: "This payment could not be verified for this account." });
    return;
  }
  if (verification.session.status === "expired") {
    res.status(410).json({
      error: "This Checkout Session has expired.",
      unlocked: false,
      recovered: false,
    });
    return;
  }
  if (!verification.paid) {
    res.status(202).json({ unlocked: false, recovered: false });
    return;
  }

  const result = await grantFullGameEntitlement(userId, verification.session);
  if (!result.unlocked) {
    res.status(409).json({ error: "The payment could not be attached to this account." });
    return;
  }
  res.json(result);
});

export default router;
