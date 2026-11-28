import assert from "node:assert/strict";
import test from "node:test";
import { getUncachableStripeClient as appClient } from "../../artifacts/api-server/src/stripeClient";
import { getUncachableStripeClient as setupClient } from "../src/stripeClient";

test("Stripe credentials are isolated by environment without contacting Stripe", async () => {
  const originalFetch = globalThis.fetch;
  const originalEnvironment = process.env.NODE_ENV;
  const originalHostname = process.env.REPLIT_CONNECTORS_HOSTNAME;
  const originalIdentity = process.env.REPL_IDENTITY;
  let key = "";
  // All keys below are intentionally invalid fixtures, never real credentials.
  process.env.REPLIT_CONNECTORS_HOSTNAME = "connector.invalid";
  process.env.REPL_IDENTITY = "fixture-identity";
  globalThis.fetch = async (input) => {
    assert.match(String(input), /^https:\/\/connector\.invalid\/api\/v2\/connection\?/);
    return Response.json({ items: [{ settings: { secret: key } }] });
  };
  try {
    for (const createClient of [appClient, setupClient]) {
      for (const environment of ["development", "test", "production"]) {
        process.env.NODE_ENV = environment;
        for (const prefix of ["sk_test_", "rk_test_", "sk_live_", "rk_live_", "pk_live_", "unknown_"]) {
          key = `${prefix}invalid_fixture`;
          const allowed = environment === "production"
            ? prefix === "sk_live_" || prefix === "rk_live_"
            : prefix === "sk_test_" || prefix === "rk_test_";
          if (allowed) {
            assert.ok(await createClient());
          } else {
            await assert.rejects(createClient(), /credentials/);
          }
        }
      }
    }
  } finally {
    globalThis.fetch = originalFetch;
    for (const [name, value] of [
      ["NODE_ENV", originalEnvironment],
      ["REPLIT_CONNECTORS_HOSTNAME", originalHostname],
      ["REPL_IDENTITY", originalIdentity],
    ] as const) {
      if (value === undefined) delete process.env[name];
      else process.env[name] = value;
    }
  }
});
