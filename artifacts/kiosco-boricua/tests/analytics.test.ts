import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { afterEach, test } from 'node:test';
import ts from 'typescript';
import {
  getAnalyticsPreference,
  isAnalyticsEnabled,
  OPTIONAL_ANALYTICS_EVENTS,
  setAnalyticsEnabled,
  setAnalyticsPreferenceSyncPending,
  trackEvent,
  trackVerifiedUnlockOnce,
} from '../src/analytics.ts';
import { requestCheckoutSession } from '../src/checkout.ts';

const appSource = readFileSync(new URL('../src/App.tsx', import.meta.url), 'utf8');
const sourceFile = ts.createSourceFile('App.tsx', appSource, ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX);
const htmlSource = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
const apiGameSource = readFileSync(new URL('../../api-server/src/routes/game.ts', import.meta.url), 'utf8');
const checkoutSource = readFileSync(new URL('../src/checkout.ts', import.meta.url), 'utf8');
const checkoutSourceFile = ts.createSourceFile('checkout.ts', checkoutSource, ts.ScriptTarget.Latest, true);
const originalWindow = Object.getOwnPropertyDescriptor(globalThis, 'window');

afterEach(() => {
  Object.defineProperty(globalThis, 'window', {
    configurable: true,
    value: {
      localStorage: {
        getItem: () => null,
        setItem: () => {},
      },
    },
  });
  setAnalyticsEnabled(true);
  setAnalyticsPreferenceSyncPending(false);
  if (originalWindow) Object.defineProperty(globalThis, 'window', originalWindow);
  else Reflect.deleteProperty(globalThis, 'window');
});

test('signed-out analytics preference remains local and defaults to enabled', () => {
  const storage = new Map<string, string>();
  Object.defineProperty(globalThis, 'window', {
    configurable: true,
    value: {
      localStorage: {
        getItem: (key: string) => storage.get(key) ?? null,
        setItem: (key: string, value: string) => storage.set(key, value),
      },
    },
  });

  assert.equal(getAnalyticsPreference(), true);
  setAnalyticsEnabled(false);
  assert.equal(getAnalyticsPreference(), false);
  assert.equal(storage.get('kiosco-boricua-optional-analytics-v1'), 'false');
});

test('optional events stay disabled until an account preference is synced', () => {
  const sentEvents: string[] = [];
  Object.defineProperty(globalThis, 'window', {
    configurable: true,
    value: { umami: { track: (name: string) => sentEvents.push(name) } },
  });

  setAnalyticsEnabled(true);
  setAnalyticsPreferenceSyncPending(true);
  assert.equal(isAnalyticsEnabled(), false);
  trackEvent('account_signup', { method: 'clerk' });
  assert.deepEqual(sentEvents, []);

  setAnalyticsPreferenceSyncPending(false);
  trackEvent('account_signup', { method: 'clerk' });
  assert.deepEqual(sentEvents, ['account_signup']);
});

test('a verified unlock is tracked once per checkout session without sending its ID', () => {
  const sentEvents: Array<{ name: string; data?: Record<string, string | number | boolean> }> = [];
  const stored = new Map<string, string>();
  Object.defineProperty(globalThis, 'window', {
    configurable: true,
    value: {
      localStorage: {
        getItem: (key: string) => stored.get(key) ?? null,
        setItem: (key: string, value: string) => stored.set(key, value),
      },
      umami: {
        track: (name: string, data?: Record<string, string | number | boolean>) => sentEvents.push({ name, data }),
      },
    },
  });

  trackVerifiedUnlockOnce('cs_test_same_purchase');
  trackVerifiedUnlockOnce('cs_test_same_purchase');
  trackVerifiedUnlockOnce('cs_test_another_purchase');

  assert.deepEqual(sentEvents, [
    { name: 'game_unlock_verified', data: { product: 'full_game', verification: 'server_confirmed' } },
    { name: 'game_unlock_verified', data: { product: 'full_game', verification: 'server_confirmed' } },
  ]);
  assert.ok([...stored.keys()].some((key) => key.includes('cs_test_same_purchase')));
});

test('a verified unlock falls back to session storage when persistent storage cannot save', () => {
  const sentEvents: Array<{ name: string; data?: Record<string, string | number | boolean> }> = [];
  const sessionStored = new Map<string, string>();
  Object.defineProperty(globalThis, 'window', {
    configurable: true,
    value: {
      localStorage: {
        getItem: (key: string) => key === 'kiosco-boricua-optional-analytics-v1' ? 'true' : null,
        setItem: () => { throw new Error('storage quota exceeded'); },
      },
      sessionStorage: {
        getItem: (key: string) => sessionStored.get(key) ?? null,
        setItem: (key: string, value: string) => sessionStored.set(key, value),
      },
      umami: {
        track: (name: string, data?: Record<string, string | number | boolean>) => sentEvents.push({ name, data }),
      },
    },
  });

  trackVerifiedUnlockOnce('cs_test_storage_fallback');
  trackVerifiedUnlockOnce('cs_test_storage_fallback');

  assert.equal(sentEvents.length, 1);
  assert.ok([...sessionStored.keys()].some((key) => key.includes('cs_test_storage_fallback')));
});

test('all app analytics payloads use the privacy-safe event contract', () => {
  const expectedFields: Record<string, string[]> = {
    account_signup: ['method'],
    checkout_cancel: ['product'],
    game_unlock_verified: ['product', 'verification'],
    checkout_start: ['product', 'provider', 'source'],
    device_removed: ['remaining_devices'],
    unlock_offer_dismissed: ['product', 'source'],
    unlock_offer_viewed: ['product', 'source'],
    free_trial_completed: ['product'],
  };
  const forbiddenIdentifier = /(?:^|_)(?:email|account(?:_?id)?|user(?:_?id)?|device_?id|payment(?:_?id)?|customer_?id|session_?id|transaction_?id)(?:_|$)/i;
  const calls: ts.CallExpression[] = [];

  const visit = (node: ts.Node) => {
    if (
      ts.isCallExpression(node) &&
      ts.isIdentifier(node.expression) &&
      node.expression.text === 'trackEvent'
    ) {
      calls.push(node);
    }
    ts.forEachChild(node, visit);
  };
  visit(sourceFile);
  visit(checkoutSourceFile);

  assert.ok(calls.length > 0, 'Expected the app to define analytics events');
  for (const call of calls) {
    const [eventArgument, payloadArgument] = call.arguments;
    assert.ok(eventArgument && ts.isStringLiteral(eventArgument), 'Event names must be explicit');
    const eventName = eventArgument.text;
    const expected = expectedFields[eventName];
    assert.ok(expected, `Add a privacy-reviewed payload contract for "${eventName}"`);
    assert.ok(payloadArgument && ts.isObjectLiteralExpression(payloadArgument), `${eventName} must use a literal payload`);

    const keys = payloadArgument.properties.map((property) => {
      if (ts.isPropertyAssignment(property) &&
        (ts.isIdentifier(property.name) || ts.isStringLiteral(property.name))) {
        return property.name.text;
      }
      if (ts.isShorthandPropertyAssignment(property)) return property.name.text;
      assert.fail(`Unexpected analytics payload entry: ${property.getText(sourceFile)}`);
    });
    for (const key of keys) {
      assert.doesNotMatch(key, forbiddenIdentifier, `${eventName} must not include identifier field "${key}"`);
    }
    assert.deepEqual([...keys].sort(), [...expected].sort(), `${eventName} payload fields changed`);

    for (const property of payloadArgument.properties) {
      const isShorthand = ts.isShorthandPropertyAssignment(property);
      assert.ok(isShorthand || ts.isPropertyAssignment(property));
      const key = property.name.text;
      const value = isShorthand ? property.name : property.initializer;
      const approvedDynamicSource = key === 'source' && ts.isIdentifier(value) &&
        ((eventName === 'checkout_start' && (value.text === 'unlockOfferSource' || value.text === 'source')) ||
          (eventName === 'unlock_offer_viewed' && value.text === 'source') ||
          (eventName === 'unlock_offer_dismissed' && value.text === 'unlockOfferSource'));
      const approvedDeviceCount = eventName === 'device_removed' && key === 'remaining_devices' &&
        value.getText(sourceFile) === 'body.devices?.length ?? 0';
      assert.ok(
        ts.isStringLiteral(value) || ts.isNumericLiteral(value) || approvedDynamicSource || approvedDeviceCount,
        `${eventName}.${key} must be a fixed safe value or an approved enum/count`,
      );
      if (ts.isStringLiteral(value)) {
        assert.doesNotMatch(value.text, /[\w.+-]+@[\w.-]+\.[A-Za-z]{2,}/, `${eventName}.${key} must not contain an email`);
        assert.doesNotMatch(value.text, /\b(?:cus|pi|cs|pm|ch|acct)_[A-Za-z0-9]+\b/i, `${eventName}.${key} must not contain a payment or account identifier`);
      }
    }
  }
});

test('the player-facing notice documents every optional event', () => {
  const documentedEvents = OPTIONAL_ANALYTICS_EVENTS.map(({ name }) => name).sort();
  assert.deepEqual(documentedEvents, [
    'account_signup',
    'checkout_cancel',
    'checkout_start',
    'device_removed',
    'free_trial_completed',
    'game_unlock_verified',
    'unlock_offer_dismissed',
    'unlock_offer_viewed',
  ]);
  assert.equal(new Set(documentedEvents).size, documentedEvents.length);
});

test('the privacy notice distinguishes active analytics retention from reporting and backups', () => {
  assert.match(appSource, /Replit Project Analytics/);
  assert.match(appSource, /A 30-day reporting window is not a retention period/);
  assert.match(appSource, /does not specify a separate backup-retention period/);
  assert.match(appSource, /Umami Cloud retention details/);
  assert.match(appSource, /self-hosted retention details/);
  assert.match(appSource, /Umami backup terms/);
});

test('the analytics notice matches the platform-injected pageview setup', () => {
  // Replit injects this tracker only into published HTML; keep the source app from quietly
  // adding its own tracker while the disclosure describes Replit's default pageview behavior.
  assert.doesNotMatch(htmlSource, /i\.replit\.com\/script\.js|data-website-id/);
  assert.match(appSource, /automatically records page views/);
  assert.match(appSource, /page URL and query parameters, title, referrer, browser language, and screen dimensions/);
  assert.match(apiGameSource, /successUrl: `\$\{browserOrigin\}\/\?checkout=success&session_id=\{CHECKOUT_SESSION_ID\}`/);
  assert.match(appSource, /checkoutParams\.get\('session_id'\)/);
  assert.match(appSource, /checkout return URL temporarily includes a Stripe Checkout session ID; Soul Food removes it while loading, but the tracker may record it first/);
  assert.match(appSource, /approximate visitor trends and breakdowns by referrer, country, browser, and device/);
  assert.match(appSource, /default visitor metrics use IP traffic data/);
  assert.match(appSource, /controls only the optional game events, not those page views/);
  assert.match(appSource, /publishing analytics setting controls whether its injected tracker runs/);
});

test('checkout starts retain the source of each unlock offer without identifiers', () => {
  const declarations = new Map<string, ts.VariableDeclaration>();
  const checkoutEvents: ts.CallExpression[] = [];

  const visit = (node: ts.Node) => {
    if (ts.isVariableDeclaration(node) && ts.isIdentifier(node.name)) {
      declarations.set(node.name.text, node);
    }

    if (ts.isCallExpression(node) && ts.isIdentifier(node.expression) &&
      node.expression.text === 'trackEvent' &&
      node.arguments[0] &&
      ts.isStringLiteral(node.arguments[0]) &&
      node.arguments[0].text === 'checkout_start') {
      checkoutEvents.push(node);
    }
    ts.forEachChild(node, visit);
  };
  visit(sourceFile);
  visit(checkoutSourceFile);

  const sourcesIn = (node: ts.Node | undefined): string[] => {
    const sources: string[] = [];
    if (!node) return sources;
    const findSources = (current: ts.Node) => {
      if (ts.isCallExpression(current) && ts.isIdentifier(current.expression) &&
        current.expression.text === 'showUnlockOffer') {
        const [source] = current.arguments;
        assert.ok(source && ts.isStringLiteral(source), 'Unlock offer entry points must use explicit sources');
        sources.push(source.text);
      }
      ts.forEachChild(current, findSources);
    };
    findSources(node);
    return sources;
  };

  assert.deepEqual(sourcesIn(declarations.get('finishOrder')?.initializer), ['trial_completion']);
  assert.deepEqual(sourcesIn(declarations.get('startGame')?.initializer), ['game_start']);

  const settingsAccount = declarations.get('settingsAccount')?.initializer;
  assert.ok(settingsAccount && ts.isObjectLiteralExpression(settingsAccount));
  const settingsUnlock = settingsAccount.properties.find(
    (property) => ts.isPropertyAssignment(property) && ts.isIdentifier(property.name) && property.name.text === 'onUnlock',
  );
  assert.ok(settingsUnlock && ts.isPropertyAssignment(settingsUnlock));
  assert.deepEqual(sourcesIn(settingsUnlock.initializer), ['settings_menu']);

  assert.equal(checkoutEvents.length, 1, 'Checkout start must be tracked at one controlled point');

  const payload = checkoutEvents[0].arguments[1];
  assert.ok(payload && ts.isObjectLiteralExpression(payload));
  const fields = new Map(
    payload.properties.map((property) => {
      assert.ok(ts.isPropertyAssignment(property));
      assert.ok(ts.isIdentifier(property.name));
      return [property.name.text, property.initializer] as const;
    }),
  );
  assert.deepEqual([...fields.keys()].sort(), ['product', 'provider', 'source']);
  assert.equal(fields.get('source')?.getText(checkoutSourceFile), 'source');
  assert.equal(fields.get('product')?.getText(checkoutSourceFile), "'full_game'");
  assert.equal(fields.get('provider')?.getText(checkoutSourceFile), "'stripe'");
});

test('a failed checkout response does not emit checkout_start', async () => {
  const sentEvents: Array<{ name: string; data?: Record<string, string | number | boolean> }> = [];
  Object.defineProperty(globalThis, 'window', {
    configurable: true,
    value: { umami: { track: (name: string, data?: Record<string, string | number | boolean>) => sentEvents.push({ name, data }) } },
  });

  await assert.rejects(
    requestCheckoutSession('settings_menu', async () => new Response(
      JSON.stringify({ error: 'stripe_unavailable', message: 'Checkout is unavailable.' }),
      { status: 503 },
    )),
    /Checkout is unavailable/,
  );
  await assert.rejects(
    requestCheckoutSession('settings_menu', async () => new Response(JSON.stringify({}), { status: 200 })),
    /Checkout could not be started/,
  );
  assert.deepEqual(sentEvents, []);
});

test('a device-limit checkout response does not emit checkout_start', async () => {
  const sentEvents: Array<{ name: string; data?: Record<string, string | number | boolean> }> = [];
  Object.defineProperty(globalThis, 'window', {
    configurable: true,
    value: { umami: { track: (name: string, data?: Record<string, string | number | boolean>) => sentEvents.push({ name, data }) } },
  });

  const result = await requestCheckoutSession('settings_menu', async () => new Response(
    JSON.stringify({ error: 'device_limit', message: 'Remove a device first.' }),
    { status: 403 },
  ));
  assert.deepEqual(result, {
    kind: 'device_limit',
    body: { error: 'device_limit', message: 'Remove a device first.' },
  });
  assert.deepEqual(sentEvents, []);
});

test('a successful checkout response emits one checkout_start with the offer source', async () => {
  const sentEvents: Array<{ name: string; data?: Record<string, string | number | boolean> }> = [];
  Object.defineProperty(globalThis, 'window', {
    configurable: true,
    value: { umami: { track: (name: string, data?: Record<string, string | number | boolean>) => sentEvents.push({ name, data }) } },
  });

  const result = await requestCheckoutSession('settings_menu', async () => new Response(
    JSON.stringify({ url: 'https://checkout.stripe.com/session' }),
    { status: 200 },
  ));
  assert.deepEqual(result, { kind: 'ready', url: 'https://checkout.stripe.com/session' });
  assert.deepEqual(sentEvents, [{
    name: 'checkout_start',
    data: { product: 'full_game', provider: 'stripe', source: 'settings_menu' },
  }]);
});

test('tracking with no browser window is a no-op', () => {
  Reflect.deleteProperty(globalThis, 'window');
  assert.doesNotThrow(() => trackEvent('account_signup', { method: 'clerk' }));
});

test('tracking with no hosted tracker is a no-op', () => {
  Object.defineProperty(globalThis, 'window', { configurable: true, value: {} });
  assert.doesNotThrow(() => trackEvent('checkout_start', {
    product: 'full_game',
    provider: 'stripe',
    source: 'settings_menu',
  }));
});

test('a throwing hosted tracker never escapes into gameplay', () => {
  Object.defineProperty(globalThis, 'window', {
    configurable: true,
    value: {
      umami: {
        track() {
          throw new Error('tracker unavailable');
        },
      },
    },
  });
  assert.doesNotThrow(() => trackEvent('free_trial_completed', { product: 'full_game' }));
});

test('storage access failures preserve an explicit opt-out without interrupting gameplay', () => {
  const sentEvents: string[] = [];
  Object.defineProperty(globalThis, 'window', {
    configurable: true,
    value: {
      get localStorage() {
        throw new Error('storage unavailable');
      },
      umami: { track: (name: string) => sentEvents.push(name) },
    },
  });

  setAnalyticsEnabled(false);
  assert.equal(getAnalyticsPreference(), false);
  assert.equal(isAnalyticsEnabled(), false);
  assert.doesNotThrow(() => trackEvent('free_trial_completed', { product: 'full_game' }));
  assert.deepEqual(sentEvents, []);
});

test('a failed opt-out write cannot be overridden by stale stored consent', () => {
  const sentEvents: string[] = [];
  Object.defineProperty(globalThis, 'window', {
    configurable: true,
    value: {
      localStorage: {
        getItem: () => 'true',
        setItem: () => { throw new Error('storage is read-only'); },
      },
      umami: { track: (name: string) => sentEvents.push(name) },
    },
  });

  setAnalyticsEnabled(false);
  assert.equal(getAnalyticsPreference(), false);
  assert.doesNotThrow(() => trackEvent('account_signup', { method: 'clerk' }));
  assert.deepEqual(sentEvents, []);
});

test('malformed saved preferences fail closed and do not interrupt gameplay', () => {
  const sentEvents: string[] = [];
  Object.defineProperty(globalThis, 'window', {
    configurable: true,
    value: {
      localStorage: {
        getItem: () => 'enabled',
        setItem: () => {},
      },
      umami: { track: (name: string) => sentEvents.push(name) },
    },
  });

  assert.equal(getAnalyticsPreference(), false);
  assert.equal(isAnalyticsEnabled(), false);
  assert.doesNotThrow(() => trackEvent('free_trial_completed', { product: 'full_game' }));
  assert.deepEqual(sentEvents, []);
});

test('the saved opt-out disables every event until the preference is enabled again', () => {
  const stored = new Map<string, string>();
  const sentEvents: string[] = [];
  Object.defineProperty(globalThis, 'window', {
    configurable: true,
    value: {
      localStorage: {
        getItem: (key: string) => stored.get(key) ?? null,
        setItem: (key: string, value: string) => stored.set(key, value),
      },
      umami: { track: (name: string) => sentEvents.push(name) },
    },
  });

  setAnalyticsEnabled(false);
  assert.equal(stored.get('kiosco-boricua-optional-analytics-v1'), 'false');
  assert.equal(isAnalyticsEnabled(), false);
  trackEvent('account_signup', { method: 'clerk' });
  trackEvent('checkout_start', { product: 'full_game', provider: 'stripe', source: 'settings_menu' });
  assert.deepEqual(sentEvents, []);

  setAnalyticsEnabled(true);
  assert.equal(stored.get('kiosco-boricua-optional-analytics-v1'), 'true');
  trackEvent('account_signup', { method: 'clerk' });
  assert.deepEqual(sentEvents, ['account_signup']);
});

test('a saved opt-out is honored before the first event after a simulated reload', async () => {
  const calls: string[] = [];
  Object.defineProperty(globalThis, 'window', {
    configurable: true,
    value: {
      localStorage: {
        getItem: (key: string) => {
          calls.push(`read:${key}`);
          return key === 'kiosco-boricua-optional-analytics-v1' ? 'false' : null;
        },
        setItem: () => {},
      },
      umami: {
        track: (name: string) => calls.push(`track:${name}`),
      },
    },
  });

  // A unique module URL recreates the module-scoped preference state as a page reload would.
  const reloadedAnalytics = await import(new URL('../src/analytics.ts?simulated-reload', import.meta.url).href);
  reloadedAnalytics.trackEvent('account_signup', { method: 'clerk' });

  assert.deepEqual(calls, ['read:kiosco-boricua-optional-analytics-v1']);
});
