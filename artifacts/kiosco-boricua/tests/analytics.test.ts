import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { afterEach, test } from 'node:test';
import ts from 'typescript';
import { isAnalyticsEnabled, setAnalyticsEnabled, trackEvent } from '../src/analytics.ts';

const appSource = readFileSync(new URL('../src/App.tsx', import.meta.url), 'utf8');
const sourceFile = ts.createSourceFile('App.tsx', appSource, ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX);
const originalWindow = Object.getOwnPropertyDescriptor(globalThis, 'window');

afterEach(() => {
  setAnalyticsEnabled(true);
  if (originalWindow) Object.defineProperty(globalThis, 'window', originalWindow);
  else Reflect.deleteProperty(globalThis, 'window');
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
        ((eventName === 'checkout_start' && value.text === 'unlockOfferSource') ||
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
