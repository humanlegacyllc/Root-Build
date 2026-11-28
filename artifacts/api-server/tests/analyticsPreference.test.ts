import assert from "node:assert/strict";
import { once } from "node:events";
import express from "express";
import type { Server } from "node:http";
import test from "node:test";
import { createAnalyticsPreferenceRouter } from "../src/routes/analyticsPreference.ts";

test("analytics preference HTTP routes reject anonymous access and isolate accounts", async (t) => {
  const preferences = new Map<string, boolean>([
    ["player_one", false],
    ["player_two", true],
  ]);

  const app = express();
  app.use(express.json());
  app.use("/api/game/analytics-preference", createAnalyticsPreferenceRouter({
    resolveUserId: (req, res) => {
      const userId = req.header("x-test-user-id");
      if (!userId) {
        res.status(401).json({ error: "Sign in to access your game account." });
        return null;
      }
      return userId;
    },
    readPreference: async (userId) => preferences.get(userId) ?? null,
    writePreference: async (userId, enabled) => {
      preferences.set(userId, enabled);
      return preferences.get(userId) ?? null;
    },
  }));

  let server: Server | undefined;
  t.after(async () => {
    if (server?.listening) {
      await new Promise<void>((resolve, reject) => {
        server?.close((error) => error ? reject(error) : resolve());
      });
    }
  });
  server = app.listen(0);
  await once(server, "listening");
  const address = server.address();
  assert.ok(address && typeof address !== "string");
  const endpoint = `http://127.0.0.1:${address.port}/api/game/analytics-preference`;

  const anonymousRead = await fetch(endpoint);
  assert.equal(anonymousRead.status, 401);
  const anonymousWrite = await fetch(endpoint, {
    method: "PUT",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ enabled: true }),
  });
  assert.equal(anonymousWrite.status, 401);

  const readPreference = async (userId: string) => {
    const response = await fetch(endpoint, { headers: { "x-test-user-id": userId } });
    assert.equal(response.status, 200);
    return response.json();
  };
  assert.deepEqual(await readPreference("player_one"), { enabled: false });
  assert.deepEqual(await readPreference("player_two"), { enabled: true });

  const updateSecond = await fetch(endpoint, {
    method: "PUT",
    headers: { "content-type": "application/json", "x-test-user-id": "player_two" },
    body: JSON.stringify({ enabled: false }),
  });
  assert.equal(updateSecond.status, 200);
  assert.deepEqual(await updateSecond.json(), { enabled: false });

  const updateFirst = await fetch(endpoint, {
    method: "PUT",
    headers: { "content-type": "application/json", "x-test-user-id": "player_one" },
    body: JSON.stringify({ enabled: true }),
  });
  assert.equal(updateFirst.status, 200);
  assert.deepEqual(await updateFirst.json(), { enabled: true });

  assert.deepEqual(await readPreference("player_one"), { enabled: true });
  assert.deepEqual(await readPreference("player_two"), { enabled: false });
});
