import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';
import { createTestAccount, deleteTestAccount } from './test-account';

const userIdByPage = new WeakMap<Page, string>();

test.beforeEach(async ({ page }) => {
  userIdByPage.set(page, await createTestAccount(page, true));
});

test.afterEach(async ({ page }) => {
  const userId = userIdByPage.get(page);
  if (userId) await deleteTestAccount(userId);
});

const SAVE_KEY = 'kiosco-boricua-save-v1';
const SESSION_KEY = 'kiosco-boricua-session-v1';

const initialSave = {
  score: 0,
  highScore: 0,
  coins: 120,
  orders: 0,
  stage: 1,
  stageOrders: 0,
  level: 1,
  inventory: [
    { id: 'rice', es: 'Arroz de grano mediano', en: 'Medium grain rice', icon: '◉', qty: 18, max: 30, cost: 8, pack: 10 },
    { id: 'plantain', es: 'Plátanos verdes', en: 'Green plantains', icon: '⌁', qty: 14, max: 30, cost: 10, pack: 10 },
    { id: 'pork', es: 'Pernil de cerdo', en: 'Pork shoulder', icon: '✦', qty: 12, max: 24, cost: 13, pack: 8 },
    { id: 'fruit', es: 'Frutas frescas', en: 'Fresh fruit', icon: '✿', qty: 16, max: 30, cost: 7, pack: 10 },
    { id: 'dairy', es: 'Leche y coco', en: 'Milk & coconut', icon: '◌', qty: 13, max: 24, cost: 9, pack: 8 },
    { id: 'seasoning', es: 'Especias criollas', en: 'Island seasonings', icon: '✧', qty: 10, max: 20, cost: 6, pack: 8 },
  ],
  sound: false,
  music: false,
};

const initialSession = {
  order: [
    { category: 'starch', foodId: 'southern-fried-chicken' },
    { category: 'fried', foodId: 'level1-sides-french-fries' },
    { category: 'drink', foodId: 'southern-sweet-tea' },
  ],
  placed: {},
  timeLeft: 40,
  room: 'front',
  alert: false,
  supplyBonusPending: false,
  alertTime: 55,
  lowStockCycleActive: false,
};
const sideFoodIds = [
  'baked-macaroni-cheese', 'collard-greens', 'mustard-greens', 'turnip-greens', 'candied-yams',
  'black-eyed-peas', 'butter-beans', 'lima-beans', 'pinto-beans', 'red-beans-rice', 'white-rice',
  'rice-brown-gravy', 'southern-cornbread', 'hot-water-cornbread', 'buttermilk-biscuits', 'hush-puppies',
  'fried-okra', 'fried-green-tomatoes', 'southern-cabbage', 'fried-cabbage-bacon', 'green-beans-smoked-turkey',
  'southern-potato-salad', 'creamy-coleslaw', 'deviled-eggs', 'mashed-potatoes', 'french-fries',
  'sweet-potato-fries', 'southern-corn-pudding', 'buttered-corn-cob', 'creamed-corn', 'southern-grits',
  'cheese-grits', 'sweet-potato-casserole', 'cornbread-dressing', 'southern-baked-beans', 'succotash',
  'squash-casserole', 'rice-field-peas', 'southern-hoe-cakes', 'chicken-dumplings',
];
const drinkFoodLabels = [
  ['southern-sweet-tea', 'Southern Sweet Tea'],
  ['fresh-lemonade', 'Fresh Lemonade'],
  ['strawberry-lemonade', 'Strawberry Lemonade'],
  ['peach-sweet-tea', 'Peach Sweet Tea'],
  ['half-tea-half-lemonade', 'Half Tea / Half Lemonade'],
  ['southern-fruit-punch', 'Southern Fruit Punch'],
  ['traditional-red-drink', 'Traditional Red Drink'],
  ['cherry-kool-aid', 'Cherry Kool-Aid'],
  ['grape-kool-aid', 'Grape Kool-Aid'],
  ['orange-soda', 'Orange Soda'],
  ['grape-soda', 'Grape Soda'],
  ['strawberry-soda', 'Strawberry Soda'],
  ['root-beer', 'Root Beer'],
  ['cream-soda', 'Cream Soda'],
  ['ginger-ale', 'Ginger Ale'],
  ['southern-sun-tea', 'Southern Sun Tea'],
  ['watermelon-lemonade', 'Watermelon Lemonade'],
  ['iced-hibiscus-tea', 'Iced Hibiscus Tea'],
  ['southern-buttermilk', 'Southern Buttermilk'],
  ['hot-coffee', 'Hot Coffee'],
] as const;
const sauceFoodIds = [
  'southern-brown-gravy', 'country-white-gravy', 'sausage-gravy', 'onion-gravy', 'giblet-gravy',
  'southern-hot-sauce', 'pepper-vinegar-sauce', 'sweet-bbq-sauce', 'smoky-bbq-sauce', 'spicy-bbq-sauce',
  'carolina-vinegar-bbq-sauce', 'carolina-mustard-bbq-sauce', 'honey-mustard-sauce', 'southern-comeback-sauce',
  'louisiana-remoulade', 'tartar-sauce', 'seafood-cocktail-sauce', 'hot-honey-sauce', 'chow-chow-relish',
  'pickled-pepper-relish',
];
const dessertFoodLabels = [
  ['sweet-potato-pie', 'Sweet Potato Pie'],
  ['peach-cobbler', 'Peach Cobbler'],
  ['banana-pudding', 'Banana Pudding'],
  ['red-velvet-cake', 'Red Velvet Cake'],
  ['southern-pound-cake', 'Southern Pound Cake'],
  ['7-up-pound-cake', '7-Up Pound Cake'],
  ['pecan-pie', 'Pecan Pie'],
  ['chess-pie', 'Chess Pie'],
  ['buttermilk-pie', 'Buttermilk Pie'],
  ['blackberry-cobbler', 'Blackberry Cobbler'],
  ['apple-cobbler', 'Apple Cobbler'],
  ['southern-bread-pudding', 'Southern Bread Pudding'],
  ['coconut-layer-cake', 'Coconut Layer Cake'],
  ['pineapple-upside-down-cake', 'Pineapple Upside-Down Cake'],
  ['sock-it-to-me-cake', 'Sock-It-To-Me Cake'],
  ['caramel-layer-cake', 'Caramel Layer Cake'],
  ['southern-tea-cakes', 'Southern Tea Cakes'],
  ['lemon-pound-cake', 'Lemon Pound Cake'],
  ['chocolate-fudge-cake', 'Chocolate Fudge Cake'],
  ['strawberry-shortcake', 'Strawberry Shortcake'],
] as const;
const dessertFoodIds = dessertFoodLabels.map(([id]) => id);
const drinkFoodIds = drinkFoodLabels.map(([id]) => id);

test('Back End rotates the supplied catalog by stage and supports purchases', async ({ page }) => {
  await page.setViewportSize({ width: 844, height: 390 });
  const save = {
    ...initialSave,
    sound: true,
    inventory: [
      ...initialSave.inventory,
      { id: 'malta', es: 'Malta', en: 'Malta', icon: '◌', qty: 10, max: 30, cost: 6, pack: 10 },
      { id: 'kola-champagne', es: 'Kola Champagne', en: 'Kola Champagne', icon: '◌', qty: 10, max: 30, cost: 6, pack: 10 },
      { id: 'recao', es: 'Recao', en: 'Recao', icon: '✿', qty: 8, max: 24, cost: 6, pack: 8 },
      { id: 'parchment-paper', es: 'Papel para hornear', en: 'Parchment Paper', icon: '◌', qty: 10, max: 30, cost: 4, pack: 10 },
    ],
  };
  await page.addInitScript(({ save, session }) => {
    localStorage.setItem('kiosco-boricua-save-v1', JSON.stringify(save));
    localStorage.setItem('kiosco-boricua-session-v1', JSON.stringify(session));
  }, { save, session: initialSession });
  await page.goto('/');
  await page.getByTestId('play-button').click();
  await page.getByTestId('back-end-button').click();
  await page.evaluate(() => {
    (window as any).__audioPlays = [];
    HTMLMediaElement.prototype.play = function () {
      (window as any).__audioPlays.push(this.src);
      return Promise.resolve();
    };
    HTMLMediaElement.prototype.pause = function () {};
  });

  const supplyRows = page.locator('.supply-row');
  await expect(supplyRows).toHaveCount(55);
  const riceStock = await page.evaluate(() => JSON.parse(localStorage.getItem('kiosco-boricua-save-v1') ?? '{}').inventory.find(
    (item: { id: string }) => item.id === 'long-grain-white-rice',
  ).qty);
  expect(riceStock).toBe(18);
  for (const id of ['whole-chicken', 'white-potatoes', 'vegetable-cooking-oil', 'black-tea-bags', 'granulated-sugar']) {
    await expect(page.getByTestId(`supply-${id}`)).toBeVisible();
  }
  const catalog = await page.evaluate(() => JSON.parse(localStorage.getItem('kiosco-boricua-save-v1') ?? '{}').inventory);
  expect(catalog).toHaveLength(157);
  for (const name of ['Chicken Wings', 'Fresh Collard Greens', 'Brown Gravy Mix', 'Vanilla Wafers', 'Black Tea Bags', 'Peanut Frying Oil']) {
    expect(catalog.some((item: { en: string }) => item.en === name)).toBe(true);
  }
  for (const obsoleteId of ['malta', 'kola-champagne', 'recao', 'parchment-paper']) {
    await expect(page.getByTestId(`supply-${obsoleteId}`)).toHaveCount(0);
  }
  const firstStageIds = await supplyRows.evaluateAll((rows) => rows.map((row) => row.getAttribute('data-testid')));

  await page.getByTestId('supply-plus-vegetable-cooking-oil').click();
  await expect(page.getByTestId('purchase-total')).toContainText('5');
  await page.getByTestId('purchase-button').click();
  await expect(page.getByTestId('stock-quantity-vegetable-cooking-oil')).toContainText('28');
  await expect.poll(() => page.evaluate(() => (window as any).__audioPlays.filter(
    (src: string) => src.endsWith('/game-audio/supply-purchase-success.mp3'),
  ))).toHaveLength(1);

  await page.addInitScript(() => {
    const saved = JSON.parse(localStorage.getItem('kiosco-boricua-save-v1') ?? '{}');
    saved.stage = 2;
    localStorage.setItem('kiosco-boricua-save-v1', JSON.stringify(saved));
    const session = JSON.parse(localStorage.getItem('kiosco-boricua-session-v1') ?? '{}');
    session.room = 'front';
    localStorage.setItem('kiosco-boricua-session-v1', JSON.stringify(session));
  });
  await page.reload();
  await page.getByTestId('play-button').click();
  await page.getByTestId('back-end-button').click();
  await expect(supplyRows).toHaveCount(55);
  const secondStageIds = await supplyRows.evaluateAll((rows) => rows.map((row) => row.getAttribute('data-testid')));
  expect(secondStageIds).not.toEqual(firstStageIds);
  for (const id of ['whole-chicken', 'white-potatoes', 'vegetable-cooking-oil', 'black-tea-bags', 'granulated-sugar']) {
    await expect(page.getByTestId(`supply-${id}`)).toBeVisible();
  }
});

test('saved orders using removed dishes recover into the updated menu', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 720 });
  const legacySession = {
    ...initialSession,
    order: [
      { category: 'starch', foodId: 'arroz' },
      { category: 'fried', foodId: 'carne' },
      { category: 'side', foodId: 'aguacate' },
      { category: 'drink', foodId: 'parcha' },
    ],
    placed: { 0: true },
  };
  await page.addInitScript(({ save, session }) => {
    localStorage.setItem('kiosco-boricua-save-v1', JSON.stringify({ ...save, score: 420 }));
    localStorage.setItem('kiosco-boricua-session-v1', JSON.stringify(session));
  }, { save: initialSave, session: legacySession });

  await page.goto('/');
  await page.getByTestId('play-button').click();
  await expect(page.getByTestId('game-screen')).toBeVisible();
  await expect(page.locator('[data-testid="food-menu"] .food-card.unavailable')).toHaveCount(0);
  await expect(page.getByTestId('score-value')).toHaveText('420');
  await expect(page.getByTestId('order-slot-0')).toContainText('PROTEINS');
  await expect.poll(() => page.evaluate(() => JSON.parse(
    localStorage.getItem('kiosco-boricua-session-v1') ?? '{}',
  ).order?.[0]?.foodId)).not.toBe('arroz');
  const savedSession = await page.evaluate(() => JSON.parse(localStorage.getItem('kiosco-boricua-session-v1') ?? '{}'));
  expect(savedSession.placed).toEqual({});
});

test('Level 1 regenerates saved orders that included the locked Desserts column', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 720 });
  const oldLevelOneSession = {
    ...initialSession,
    order: [...initialSession.order, { category: 'dessert', foodId: 'banana-pudding' }],
    placed: { 0: true },
  };
  await page.addInitScript(({ save, session }) => {
    localStorage.setItem('kiosco-boricua-save-v1', JSON.stringify({ ...save, level: 1 }));
    localStorage.setItem('kiosco-boricua-session-v1', JSON.stringify(session));
  }, { save: initialSave, session: oldLevelOneSession });

  await page.goto('/');
  await page.getByTestId('play-button').click();
  await expect(page.locator('[data-testid^="order-slot-"]')).toHaveCount(3);
  await expect(page.getByTestId('order-slot-3')).toHaveCount(0);
  await expect.poll(() => page.evaluate(() => JSON.parse(
    localStorage.getItem('kiosco-boricua-session-v1') ?? '{}',
  ).order?.length)).toBe(3);
  const savedSession = await page.evaluate(() => JSON.parse(localStorage.getItem('kiosco-boricua-session-v1') ?? '{}'));
  expect(savedSession.placed).toEqual({});
});

test('Level 1 shows the new Sides menu in the second column', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 720 });
  await page.addInitScript((save) => {
    localStorage.setItem('kiosco-boricua-save-v1', JSON.stringify(save));
  }, initialSave);
  await page.goto('/');
  await page.getByTestId('play-button').click();

  const columns = page.locator('[data-testid="food-menu"] .food-column');
  const columnIds = await columns.evaluateAll((elements) =>
    elements.map((element) => element.getAttribute('data-testid')),
  );
  expect(columnIds).toEqual(['category-starch', 'category-fried', 'category-drink']);
  await expect(page.locator('[data-testid="category-fried"] h3')).toContainText('SIDES');
  await expect(page.locator('[data-testid="category-fried"] .food-card')).toHaveCount(40);
});

test('Level 2 adds Sauces as the fourth column', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 720 });
  await page.addInitScript((save) => {
    localStorage.setItem('kiosco-boricua-save-v1', JSON.stringify({ ...save, level: 2 }));
  }, initialSave);
  await page.goto('/');
  await page.getByTestId('play-button').click();
  const columnIds = await page.locator('[data-testid="food-menu"] .food-column').evaluateAll((elements) =>
    elements.map((element) => element.getAttribute('data-testid')),
  );
  expect(columnIds).toEqual(['category-starch', 'category-fried', 'category-drink', 'category-sauce']);
  await expect(page.locator('[data-testid="category-sauce"] h3')).toContainText('SAUCES');
  await expect(page.locator('[data-testid="category-sauce"] .food-card')).toHaveCount(20);
  await expect(page.locator('[data-testid="category-dessert"]')).toHaveCount(0);
});

test('Level 3 adds Desserts as the fifth column', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 720 });
  await page.addInitScript((save) => {
    localStorage.setItem('kiosco-boricua-save-v1', JSON.stringify({ ...save, level: 3 }));
  }, initialSave);
  await page.goto('/');
  await page.getByTestId('play-button').click();
  const columnIds = await page.locator('[data-testid="food-menu"] .food-column').evaluateAll((elements) =>
    elements.map((element) => element.getAttribute('data-testid')),
  );
  expect(columnIds).toEqual(['category-starch', 'category-fried', 'category-drink', 'category-sauce', 'category-dessert']);
  await expect(page.locator('[data-testid="category-dessert"] h3')).toContainText('DESSERTS');
  await expect(page.locator('[data-testid="category-dessert"] .food-card')).toHaveCount(20);
});

test('mobile five-column menu centers when it fits and scrolls safely when narrow', async ({ page }) => {
  await page.setViewportSize({ width: 844, height: 390 });
  await page.addInitScript((save) => {
    localStorage.setItem('kiosco-boricua-save-v1', JSON.stringify({ ...save, level: 3 }));
  }, initialSave);
  await page.goto('/');
  await page.getByTestId('play-button').tap();

  const menu = page.getByTestId('food-menu');
  await expect(menu).toHaveAttribute('data-column-count', '5');
  const centered = await menu.evaluate((el) => {
    const columns = Array.from(el.querySelectorAll<HTMLElement>('.food-column'));
    const first = columns[0].getBoundingClientRect();
    const last = columns.at(-1)!.getBoundingClientRect();
    return {
      groupCenter: (first.left + last.right) / 2,
      firstColumnLeft: first.left,
    };
  });
  expect(Math.abs(centered.groupCenter - 422)).toBeLessThanOrEqual(4);
  expect(centered.firstColumnLeft).toBeGreaterThanOrEqual(95);

  await page.setViewportSize({ width: 667, height: 375 });
  const narrow = await menu.evaluate((el) => ({
    clientWidth: el.clientWidth,
    scrollWidth: el.scrollWidth,
    firstColumnLeft: el.querySelector<HTMLElement>('.food-column')!.getBoundingClientRect().left,
  }));
  expect(narrow.scrollWidth).toBeGreaterThan(narrow.clientWidth);
  expect(narrow.firstColumnLeft).toBeGreaterThanOrEqual(100);
  await menu.evaluate((el) => { el.scrollLeft = el.scrollWidth; });
  await expect(page.getByTestId('category-dessert')).toBeInViewport();
});

for (const [level, stage, expectedTime] of [
  [1, 1, '01:00'],
  [1, 2, '00:55'],
  [1, 3, '00:50'],
  [2, 1, '00:34'],
] as const) {
  test(`a fresh Level ${level} Stage ${stage} order starts with ${expectedTime}`, async ({ page }) => {
    await page.setViewportSize({ width: 844, height: 390 });
    await page.addInitScript(({ save, session }) => {
      localStorage.setItem('kiosco-boricua-save-v1', JSON.stringify(save));
      localStorage.setItem('kiosco-boricua-session-v1', JSON.stringify(session));
      const nativeSetInterval = window.setInterval.bind(window);
      window.setInterval = ((callback: TimerHandler, delay?: number, ...args: unknown[]) => (
        delay === 1000 ? 0 : nativeSetInterval(callback, delay, ...args)
      )) as typeof window.setInterval;
    }, {
      save: { ...initialSave, level, stage },
      session: { ...initialSession, timeLeft: undefined },
    });
    await page.goto('/');
    await page.getByTestId('play-button').tap();

    await expect(page.getByTestId('order-timer')).toContainText(expectedTime);
  });
}

test('level completion celebrates with spinning umbrellas and Continue starts the next level', async ({ page }) => {
  await page.setViewportSize({ width: 844, height: 390 });
  await page.addInitScript(({ save, session }) => {
    localStorage.setItem('kiosco-boricua-save-v1', JSON.stringify({
      ...save,
      stage: 5,
      stageOrders: 49,
      orders: 134,
      level: 1,
    }));
    localStorage.setItem('kiosco-boricua-session-v1', JSON.stringify(session));
  }, { save: initialSave, session: initialSession });
  await page.goto('/');
  await page.getByTestId('play-button').tap();

  for (const [foodId, slot] of [['southern-fried-chicken', 0], ['level1-sides-french-fries', 1], ['southern-sweet-tea', 2]] as const) {
    const food = page.getByTestId(`food-${foodId}`);
    await food.scrollIntoViewIfNeeded();
    await food.locator('.food-art').tap();
    await expect(food).toHaveClass(/selected/);
    const orderSlot = page.getByTestId(`order-slot-${slot}`);
    await orderSlot.tap();
    await expect(orderSlot).toHaveClass(/filled/);
  }

  const modal = page.getByTestId('level-modal');
  await expect(modal).toBeVisible({ timeout: 5_000 });
  await expect(modal).toContainText('LEVEL COMPLETE!');
  await expect(modal.locator('.celebration-stats')).toBeVisible();
  await expect(modal.locator('.unlock-note')).toContainText('unlocked');
  const umbrellaAnimation = page.getByTestId('level-umbrella-animation');
  await expect(umbrellaAnimation.locator('.level-umbrella')).toHaveCount(5);
  await expect(umbrellaAnimation.locator('.level-umbrella').first()).toHaveCSS('animation-name', 'umbrellaSpin');
  await page.screenshot({ path: '/tmp/kiosco-level-completion.png' });

  await modal.getByTestId('continue-button').tap();
  await expect(modal).toBeHidden();
  await expect.poll(() => page.evaluate(() => JSON.parse(
    localStorage.getItem('kiosco-boricua-save-v1') ?? '{}',
  ).level)).toBe(2);
  await expect(page.getByTestId('game-screen')).toBeVisible();
});

test('serving dishes consumes their mapped ingredients and disables dishes when stock runs out', async ({ page }) => {
  await page.setViewportSize({ width: 844, height: 390 });
  const save = {
    ...initialSave,
    level: 3,
    inventory: [
      ...initialSave.inventory,
      { id: 'chicken', es: 'Chicken', en: 'Chicken', icon: '✦', qty: 1, max: 24, cost: 10, pack: 8 },
      { id: 'potatoes', es: 'Potatoes', en: 'Potatoes', icon: '⌁', qty: 1, max: 30, cost: 7, pack: 10 },
      { id: 'beef', es: 'Beef', en: 'Beef', icon: '✦', qty: 1, max: 24, cost: 12, pack: 8 },
    ],
  };
  const session = {
    ...initialSession,
    lowStockCycleActive: true,
    order: [
      { category: 'starch', foodId: 'southern-fried-chicken' },
      { category: 'fried', foodId: 'level1-sides-french-fries' },
      { category: 'drink', foodId: 'orange-soda' },
      { category: 'sauce', foodId: 'southern-brown-gravy' },
      { category: 'dessert', foodId: 'banana-pudding' },
    ],
  };
  await page.addInitScript(({ seededSave, seededSession }) => {
    localStorage.setItem('kiosco-boricua-save-v1', JSON.stringify(seededSave));
    localStorage.setItem('kiosco-boricua-session-v1', JSON.stringify(seededSession));
  }, { seededSave: save, seededSession: session });
  await page.goto('/');
  await page.getByTestId('play-button').tap();

  for (const [, foodId, slot] of [
    ['starch', 'southern-fried-chicken', 0],
    ['fried', 'level1-sides-french-fries', 1],
    ['drink', 'orange-soda', 2],
    ['sauce', 'southern-brown-gravy', 3],
    ['dessert', 'banana-pudding', 4],
  ] as const) {
    const food = page.getByTestId(`food-${foodId}`);
    await food.scrollIntoViewIfNeeded();
    await food.locator('.food-art').tap();
    await page.getByTestId(`order-slot-${slot}`).tap();
  }

  await expect(page.getByTestId('score-value')).not.toHaveText('0');
  const savedQuantity = (supplyId: string) => page.evaluate((id) => {
    const saved = JSON.parse(localStorage.getItem('kiosco-boricua-save-v1') ?? '{}');
    return saved.inventory.find((item: { id: string }) => item.id === id)?.qty;
  }, supplyId);
  await expect(page.getByTestId('food-southern-fried-chicken')).toHaveAttribute('aria-disabled', 'true');
  await expect.poll(() => savedQuantity('whole-chicken')).toBe(0);
  await expect.poll(() => savedQuantity('white-potatoes')).toBe(0);
  await expect.poll(() => savedQuantity('beef-broth')).toBe(13);
  await expect.poll(() => savedQuantity('orange-soda')).toBe(15);
  await expect.poll(() => savedQuantity('sweetened-condensed-milk')).toBe(15);
  await expect.poll(() => savedQuantity('vanilla-extract')).toBe(15);
  await expect.poll(() => savedQuantity('granulated-sugar')).toBe(15);
});

test('selecting an unavailable dish repeats the Back End supply alert', async ({ page }) => {
  await page.setViewportSize({ width: 844, height: 390 });
  const save = {
    ...initialSave,
    sound: true,
    inventory: [
      ...initialSave.inventory,
      { id: 'chicken', es: 'Chicken', en: 'Chicken', icon: '✦', qty: 0, max: 24, cost: 10, pack: 8 },
    ],
  };
  const session = { ...initialSession, lowStockCycleActive: true };
  await page.addInitScript(({ seededSave, seededSession }) => {
    localStorage.setItem('kiosco-boricua-save-v1', JSON.stringify(seededSave));
    localStorage.setItem('kiosco-boricua-session-v1', JSON.stringify(seededSession));
    (window as any).__playedAudio = [];
    HTMLMediaElement.prototype.play = function () {
      (window as any).__playedAudio.push(this.src);
      return Promise.resolve();
    };
  }, { seededSave: save, seededSession: session });

  await page.goto('/');
  await page.getByTestId('play-button').tap();
  const supplyAlertPlays = () => page.evaluate(() => (window as any).__playedAudio.filter(
    (src: string) => src.endsWith('/game-audio/supply-alert.mp3'),
  ).length);
  await expect.poll(supplyAlertPlays).toBeGreaterThan(0);

  const unavailableDish = page.getByTestId('food-southern-fried-chicken');
  await expect(unavailableDish).toHaveAttribute('aria-disabled', 'true');
  const initialAlertCount = await supplyAlertPlays();
  await unavailableDish.evaluate((element: HTMLButtonElement) => element.click());
  await expect.poll(supplyAlertPlays).toBe(initialAlertCount + 1);
  await unavailableDish.evaluate((element: HTMLButtonElement) => element.click());
  await expect.poll(supplyAlertPlays).toBe(initialAlertCount + 2);
  await expect(unavailableDish).not.toHaveAttribute('aria-pressed', 'true');
});

test('correct dish selections play the linked success alert, but incorrect selections do not', async ({ page }) => {
  await page.setViewportSize({ width: 1200, height: 800 });
  await page.addInitScript(({ save, session }) => {
    localStorage.setItem('kiosco-boricua-save-v1', JSON.stringify({ ...save, sound: true }));
    localStorage.setItem('kiosco-boricua-session-v1', JSON.stringify(session));
    (window as any).__playedAudio = [];
    HTMLMediaElement.prototype.play = function () {
      (window as any).__playedAudio.push(this.src);
      return Promise.resolve();
    };
  }, { save: initialSave, session: initialSession });
  await page.goto('/');
  await page.getByTestId('play-button').click();

  await page.getByTestId('food-level1-sides-french-fries').locator('.food-art').click();
  await page.getByTestId('order-slot-0').click();
  await expect(page.getByTestId('order-slot-0')).not.toHaveClass(/filled/);
  await expect.poll(() => page.evaluate(() => (window as any).__playedAudio)).toEqual([
    expect.stringContaining('/game-audio/incorrect-selection.mp3'),
  ]);

  await page.getByTestId('food-southern-fried-chicken').locator('.food-art').click();
  await page.getByTestId('order-slot-0').click();
  await expect(page.getByTestId('order-slot-0')).toHaveClass(/filled/);
  await expect.poll(() => page.evaluate(() => (window as any).__playedAudio)).toEqual([
    expect.stringContaining('/game-audio/incorrect-selection.mp3'),
    expect.stringContaining('/game-audio/correct-selection.mp3'),
  ]);
});

test('phone players get a landscape notice in portrait and can play after rotating', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 700 });
  const level3Session = {
    ...initialSession,
    timeLeft: 90,
    order: [
      { category: 'starch', foodId: 'southern-fried-chicken' },
      { category: 'fried', foodId: 'level1-sides-french-fries' },
      { category: 'drink', foodId: 'southern-sweet-tea' },
      { category: 'sauce', foodId: 'southern-brown-gravy' },
      { category: 'dessert', foodId: 'banana-pudding' },
    ],
  };
  await page.addInitScript(({ save, session }) => {
    localStorage.setItem('kiosco-boricua-save-v1', JSON.stringify(save));
    localStorage.setItem('kiosco-boricua-session-v1', JSON.stringify(session));
    Object.defineProperty(document, 'fullscreenEnabled', { value: false });
  }, { save: { ...initialSave, level: 3 }, session: level3Session });
  await page.goto('/');
  await page.getByTestId('play-button').tap();
  const timer = page.getByTestId('order-timer').locator('strong');
  const portraitTime = await timer.innerText();
  await expect(page.getByTestId('rotate-overlay')).toBeVisible();
  await expect(page.getByTestId('rotate-overlay')).toContainText('designed for landscape play on every device');
  await page.waitForTimeout(1_200);
  await expect(timer).toHaveText(portraitTime);

  await page.setViewportSize({ width: 844, height: 390 });
  await expect(page.getByTestId('rotate-overlay')).toBeHidden();
  await expect(page.getByTestId('category-starch').locator('.food-card')).toHaveCount(35);
  await expect(timer).not.toHaveText(/00:00/);
  const before = await timer.innerText();
  await expect.poll(() => timer.innerText()).not.toBe(before);
  await expect(page.locator('.game-hud')).toHaveCSS('opacity', '1');
  await page.getByTestId('pause-button').tap();
  await expect(page.getByTestId('pause-modal')).toBeVisible();
  await expect(page.getByTestId('pause-host')).toContainText('SOUL FOOD HOST');
  const hostImage = page.getByTestId('pause-host').locator('img');
  await expect(hostImage).toBeVisible();
  await expect(hostImage).toHaveAttribute('src', /soul-food-hosts\.png/);
  await page.screenshot({ path: '/tmp/soul-food-host-preview.png' });
  await page.getByTestId('resume-button').tap();

  const cdp = await page.context().newCDPSession(page);
  const touchMove = async (from: { x: number; y: number }, to: { x: number; y: number }) => {
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [from] });
    for (let i = 1; i <= 12; i++) {
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: from.x + (to.x - from.x) * i / 12, y: from.y + (to.y - from.y) * i / 12 }] });
      await page.waitForTimeout(20);
    }
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  };
  await expect(page.locator('.food-drag-grip')).toHaveCount(0);
  await page.getByTestId('food-southern-fried-chicken').tap();
  await page.getByTestId('order-slot-0').tap();
  await expect(page.getByTestId('order-slot-0')).toHaveClass(/filled/);
  await expect(page.locator('.drag-ghost')).toHaveCount(0);
  await page.screenshot({ path: '/tmp/kiosco-mobile-fixed.png' });

  const scroller = page.getByTestId('category-dessert').locator('.food-scroll');
  const bounds = await scroller.boundingBox();
  await touchMove({ x: bounds!.x + bounds!.width / 4, y: bounds!.y + bounds!.height - 24 }, { x: bounds!.x + bounds!.width / 4, y: bounds!.y + 24 });
  await expect.poll(() => scroller.evaluate((el) => el.scrollTop)).toBeGreaterThan(0);
  await scroller.evaluate((el) => { el.scrollTop = el.scrollHeight; });
  await expect(page.getByTestId('food-strawberry-shortcake')).toBeInViewport();
  await scroller.evaluate((el) => { el.scrollTop = 0; });

  for (const [food, index] of [
    ['level1-sides-french-fries', 1],
    ['southern-sweet-tea', 2],
    ['southern-brown-gravy', 3],
    ['banana-pudding', 4],
  ] as const) {
    const card = page.getByTestId(`food-${food}`);
    await card.scrollIntoViewIfNeeded();
    await card.locator('.food-art').tap();
    await expect(card).toHaveAttribute('aria-pressed', 'true');
    await page.getByTestId(`order-slot-${index}`).tap();
    await expect(page.getByTestId(`order-slot-${index}`)).toHaveClass(/filled/);
  }
  await expect.poll(() => page.getByTestId('score-value').innerText()).not.toBe('0');
});

test('landscape phones show scrollable category columns with independent food scrolling', async ({ page }) => {
  await page.setViewportSize({ width: 844, height: 390 });
  await page.addInitScript(({ save, session }) => {
    localStorage.setItem('kiosco-boricua-save-v1', JSON.stringify(save));
    localStorage.setItem('kiosco-boricua-session-v1', JSON.stringify(session));
    Object.defineProperty(document, 'fullscreenEnabled', { value: false });
  }, { save: initialSave, session: { ...initialSession, timeLeft: 90 } });
  await page.goto('/');
  await page.getByTestId('play-button').tap();
  const cdp = await page.context().newCDPSession(page);
  for (const [width, height] of [[667, 375], [844, 390], [932, 430], [1024, 540], [568, 320]]) {
    await page.setViewportSize({ width, height });
    await page.getByTestId('food-menu').evaluate(el => { el.scrollLeft = 0; });
    const scroller = page.getByTestId('category-starch').locator('.food-scroll');
    await scroller.evaluate(el => { el.scrollTop = 0; });
    const scrollBox = await scroller.boundingBox();
    expect(scrollBox!.height).toBeGreaterThan(65);
    const card = await page.getByTestId('food-southern-fried-chicken').boundingBox();
    expect(card!.height).toBeLessThan(100);
    const from = { x: card!.x + card!.width / 2, y: Math.min(card!.y + 40, scrollBox!.y + scrollBox!.height - 5) };
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [from] });
    for (let step = 1; step <= 12; step++) {
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: from.x, y: from.y - step * 5 }] });
      await page.waitForTimeout(20);
    }
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    await expect.poll(() => scroller.evaluate(el => el.scrollTop)).toBeGreaterThan(10);
    await scroller.evaluate(el => { el.scrollTop = el.scrollHeight; });
    await expect(page.getByTestId('category-starch').locator('.food-card').last()).toBeInViewport();
    await scroller.evaluate(el => { el.scrollTop = 0; });

    const menuLocator = page.getByTestId('food-menu');
    const menu = await menuLocator.boundingBox();
    const visibleColumns = await page.locator('.food-column').evaluateAll((columns, menuRect) => {
      const bounds = menuRect as { x: number; y: number; width: number; height: number };
      return columns.filter(column => {
        const rect = column.getBoundingClientRect();
        return rect.right > bounds.x && rect.left < bounds.x + bounds.width
          && rect.bottom > bounds.y && rect.top < bounds.y + bounds.height;
      }).length;
    }, menu);
    expect(visibleColumns).toBeGreaterThanOrEqual(2);
    await expect(page.getByTestId('category-tab-starch')).toBeHidden();
    const menuScroll = await menuLocator.evaluate(el => ({
      clientWidth: el.clientWidth,
      scrollWidth: el.scrollWidth,
      scrollLeft: el.scrollLeft,
    }));
    const visibleColumnBounds = await page.locator('.food-column').evaluateAll((columns, menuRect) => {
      const bounds = menuRect as { x: number; y: number; width: number; height: number };
      return columns
        .map(column => {
          const rect = column.getBoundingClientRect();
          return { left: rect.left, right: rect.right, width: rect.width };
        })
        .filter(rect => rect.width > 0 && rect.right > bounds.x && rect.left < bounds.x + bounds.width);
    }, menu);
    if (menuScroll.scrollWidth <= menuScroll.clientWidth + 1) {
      const columnGroupCenter = (visibleColumnBounds[0].left + visibleColumnBounds.at(-1)!.right) / 2;
      expect(Math.abs(columnGroupCenter - width / 2)).toBeLessThanOrEqual(4);
    } else {
      expect(Math.abs(visibleColumnBounds[0].left - menu!.x)).toBeLessThanOrEqual(4);
    }
    expect(visibleColumnBounds[0].left).toBeGreaterThanOrEqual(95);
    const maxScroll = menuScroll.scrollWidth - menuScroll.clientWidth;
    const horizontalStart = { x: menu!.x + menu!.width - 30, y: scrollBox!.y + 40 };
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [horizontalStart] });
    for (let step = 1; step <= 12; step++) {
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: horizontalStart.x - step * 10, y: horizontalStart.y }] });
      await page.waitForTimeout(20);
    }
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    if (maxScroll > 10) {
      await expect.poll(() => menuLocator.evaluate(el => el.scrollLeft)).toBeGreaterThan(10);
    }
    await menuLocator.evaluate(el => { el.scrollLeft = el.scrollWidth; });
    await expect(page.getByTestId('category-drink')).toBeInViewport();

    const rail = await page.locator('.hud-metrics').boundingBox();
    expect(rail!.x + rail!.width).toBeLessThanOrEqual(100);
    const plate = await page.locator('.order-ticket').boundingBox();
    const banner = await page.locator('.room-heading').boundingBox();
    expect(plate!.x).toBeLessThan(width * .2);
    expect(plate!.y).toBeGreaterThan(banner!.y + banner!.height);
    expect(plate!.y - (banner!.y + banner!.height)).toBeLessThanOrEqual(8);
    expect(menu!.y).toBeGreaterThan(plate!.y + plate!.height);
    if (width === 844) await page.screenshot({ path: '/tmp/kiosco-landscape-compact.png' });
  }
});

test('order plate meets the banner and the Level bar clears taller food columns', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.addInitScript((save) => {
    localStorage.setItem('kiosco-boricua-save-v1', JSON.stringify(save));
  }, initialSave);
  await page.goto('/');
  await page.getByTestId('play-button').click();

  const scene = await page.locator('.front-scene').boundingBox();
  const banner = await page.locator('.room-heading').boundingBox();
  const plate = await page.locator('.order-ticket').boundingBox();
  const levelBar = await page.locator('.progress-tab').boundingBox();
  const columns = await page.getByTestId('food-menu').boundingBox();
  expect(Math.abs(plate!.y - scene!.y)).toBeLessThan(8);
  expect(plate!.y).toBeGreaterThanOrEqual(banner!.y + banner!.height);
  expect(levelBar!.y + levelBar!.height).toBeLessThanOrEqual(columns!.y);
  expect(columns!.height).toBeGreaterThan(280);
  await page.screenshot({ path: '/tmp/kiosco-order-plate-desktop.png' });
});

test('a saved expired mobile order recovers on Play', async ({ page }) => {
  await page.setViewportSize({ width: 667, height: 375 });
  await page.addInitScript(({ save, session }) => {
    localStorage.setItem('kiosco-boricua-save-v1', JSON.stringify(save));
    localStorage.setItem('kiosco-boricua-session-v1', JSON.stringify({ ...session, timeLeft: 0 }));
    Object.defineProperty(document, 'fullscreenEnabled', { value: false });
  }, { save: initialSave, session: initialSession });
  await page.goto('/');
  await page.getByTestId('play-button').tap();
  await expect(page.getByTestId('order-timer')).not.toHaveText(/00:00/);
  const scrollHeight = await page.getByTestId('category-starch').locator('.food-scroll').evaluate((el) => el.clientHeight);
  expect(scrollHeight).toBeGreaterThan(0);
  const ticket = await page.locator('.order-ticket').boundingBox();
  const menu = await page.getByTestId('food-menu').boundingBox();
  expect(menu!.y).toBeGreaterThan(ticket!.y + ticket!.height);
  await page.getByTestId('pause-button').tap();
  await expect(page.getByTestId('pause-modal')).toBeVisible();
});

test('game instructions stay English and legacy Spanish saves no longer select a translation', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 720 });
  const legacySave = { ...initialSave, language: 'es' };
  await page.addInitScript((save) => {
    localStorage.setItem('kiosco-boricua-save-v1', JSON.stringify(save));
  }, legacySave);

  await page.goto('/');
  await expect(page.getByTestId('play-button')).toBeVisible();
  await page.getByTestId('play-button').click();
  await page.getByTestId('pause-button').click();
  await page.getByTestId('pause-instructions').click();
  const guide = page.getByTestId('instructions-modal');
  await expect(guide).toBeVisible();
  await expect(guide).toContainText('There are unlimited levels.');
  await expect(guide).toContainText('serve 10 orders, then 15, 25, 35, and 50');
  await expect(guide).toContainText('135 orders per level');
  await expect(guide).toContainText('Level 1 starts with Proteins, Sides, and Drinks.');
  await expect(guide).toContainText('Sauces unlock as the fourth column at Level 2');
  await expect(guide).toContainText('Desserts unlock as the fifth column at Level 3');
  await expect(guide).toContainText('the customer timer pauses while you shop');
  await expect(guide).toContainText('12 extra coins and 60 points');
  await expect(guide).not.toContainText('Hay niveles ilimitados.');
  await page.getByTestId('close-instructions').click();

  await page.getByTestId('pause-button').click();
  await page.getByTestId('pause-settings').click();
  await expect(page.getByTestId('language-toggle')).toHaveCount(0);
  await expect(page.getByTestId('settings-modal')).not.toContainText(/Idioma|ESPAÑOL/);
  await page.getByTestId('close-settings').click();
  await expect(page.getByTestId('game-screen')).toBeVisible();
  const savedLanguage = await page.evaluate(() => JSON.parse(localStorage.getItem('kiosco-boricua-save-v1') || '{}').language);
  expect(savedLanguage).toBeUndefined();
});

test('touch orders, timer, and progress survive reloads', async ({ page }) => {
  await page.addInitScript(
    ({ save, session }) => {
      if (sessionStorage.getItem('kiosco-e2e-seeded')) return;
      localStorage.setItem('kiosco-boricua-save-v1', JSON.stringify(save));
      localStorage.setItem('kiosco-boricua-session-v1', JSON.stringify(session));
      sessionStorage.setItem('kiosco-e2e-seeded', 'true');
    },
    { save: initialSave, session: initialSession },
  );

  await page.goto('/');
  await page.getByTestId('play-button').tap();
  await expect(page.getByTestId('game-screen')).toBeVisible();
  await expect(page.getByTestId('rotate-overlay')).toBeVisible();

  const timer = page.getByTestId('order-timer').locator('strong');
  const portraitTime = await timer.innerText();
  await page.waitForTimeout(1_200);
  await expect(timer).toHaveText(portraitTime);

  await page.setViewportSize({ width: 844, height: 390 });
  await expect(page.getByTestId('rotate-overlay')).toBeHidden();
  await expect
    .poll(async () => timer.innerText(), { timeout: 3_000 })
    .not.toBe(portraitTime);

  await page.getByTestId('food-southern-fried-chicken').tap();
  await expect(page.getByTestId('food-southern-fried-chicken')).toHaveClass(/selected/);
  await page.getByTestId('order-slot-0').tap();
  await expect(page.getByTestId('order-slot-0')).toHaveClass(/filled/);

  await expect
    .poll(async () => {
      const session = await page.evaluate(
        (key) => JSON.parse(localStorage.getItem(key) ?? '{}'),
        SESSION_KEY,
      );
      return session.placed?.[0];
    })
    .toBe(true);

  await page.reload();
  await page.getByTestId('play-button').tap();
  await expect(page.getByTestId('order-slot-0')).toHaveClass(/filled/);

  for (const [foodId, slot] of [
    ['level1-sides-french-fries', 1],
    ['southern-sweet-tea', 2],
  ] as const) {
    await page.getByTestId(`food-${foodId}`).scrollIntoViewIfNeeded();
    await page.getByTestId(`food-${foodId}`).locator('.food-art').tap();
    await page.getByTestId(`order-slot-${slot}`).tap();
  }

  await expect(page.getByTestId('score-value')).not.toHaveText('0');
  await expect(page.getByTestId('coin-value')).toHaveText('138');
  await expect(page.getByTestId('game-toast')).toContainText('coins');

  const savedScore = await page.getByTestId('score-value').innerText();
  await expect
    .poll(async () => {
      const save = await page.evaluate(
        (key) => JSON.parse(localStorage.getItem(key) ?? '{}'),
        SAVE_KEY,
      );
      return save.orders;
    })
    .toBe(1);

  await page.reload();
  await page.getByTestId('play-button').tap();
  await expect(page.getByTestId('score-value')).toHaveText(savedScore);
  await expect(page.getByTestId('coin-value')).toHaveText('138');
});

test('food drag reaches its order slot and clears on pointer cancellation', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 720 });
  await page.addInitScript(({ save, session }) => {
    localStorage.setItem('kiosco-boricua-save-v1', JSON.stringify(save));
    localStorage.setItem('kiosco-boricua-session-v1', JSON.stringify(session));
  }, { save: initialSave, session: initialSession });

  await page.goto('/');
  await page.getByTestId('play-button').click();
  const food = page.getByTestId('food-southern-fried-chicken');
  const slot = page.getByTestId('order-slot-0');
  const foodBox = await food.boundingBox();
  const slotBox = await slot.boundingBox();
  expect(foodBox).not.toBeNull();
  expect(slotBox).not.toBeNull();

  await page.mouse.move(foodBox!.x + foodBox!.width / 2, foodBox!.y + foodBox!.height / 2);
  await page.mouse.down();
  await expect(page.locator('.drag-ghost')).toBeVisible();
  await page.mouse.move(slotBox!.x + slotBox!.width / 2, slotBox!.y + slotBox!.height / 2, { steps: 5 });
  await page.mouse.up();
  await expect(slot).toHaveClass(/filled/);
  await expect(page.locator('.drag-ghost')).toHaveCount(0);

  const secondFood = page.getByTestId('food-level1-sides-french-fries');
  await secondFood.scrollIntoViewIfNeeded();
  const secondFoodBox = await secondFood.boundingBox();
  expect(secondFoodBox).not.toBeNull();
  await page.mouse.move(secondFoodBox!.x + secondFoodBox!.width / 2, secondFoodBox!.y + secondFoodBox!.height / 2);
  await page.mouse.down();
  await expect(page.locator('.drag-ghost')).toBeVisible();
  await page.evaluate(() => window.dispatchEvent(new PointerEvent('pointercancel', { pointerId: 1, bubbles: true })));
  await expect(page.locator('.drag-ghost')).toHaveCount(0);
  await page.mouse.up();
  await expect(page.getByTestId('order-slot-1')).not.toHaveClass(/filled/);

  await page.mouse.down();
  await expect(page.locator('.drag-ghost')).toBeVisible();
  await page.evaluate(() => window.dispatchEvent(new PointerEvent('pointermove', {
    pointerId: 1, pointerType: 'mouse', buttons: 0, bubbles: true,
  })));
  await expect(page.locator('.drag-ghost')).toHaveCount(0);
  await page.mouse.up();
});

test('all 151 foods are scrollable and the category images load', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 720 });
  await page.addInitScript((save) => {
    localStorage.setItem('kiosco-boricua-save-v1', JSON.stringify(save));
  }, { ...initialSave, level: 4 });

  await page.goto('/');
  await page.getByTestId('play-button').click();
  await expect(page.getByTestId('game-screen')).toBeVisible();
  await expect(page.locator('[data-testid="food-menu"] .food-card.unavailable')).toHaveCount(0);
  const frontBackground = page.getByTestId('front-background');
  await expect(frontBackground).toBeVisible();
  await expect.poll(() => frontBackground.evaluate((image: HTMLImageElement) =>
    image.complete && image.naturalWidth > 0,
  )).toBe(true);
  await expect(frontBackground).toHaveCSS('object-fit', 'contain');
  await expect(page.locator('[data-testid="food-menu"] .food-card')).toHaveCount(151);
  expect(drinkFoodIds).toHaveLength(20);
  expect(new Set(drinkFoodIds).size).toBe(20);
  expect(dessertFoodIds).toHaveLength(20);
  expect(new Set(dessertFoodIds).size).toBe(20);
  expect(sideFoodIds).toHaveLength(40);
  await expect(page.locator('[data-testid="category-starch"] .food-card')).toHaveCount(35);
  await expect(page.locator('[data-testid="category-starch"] .food-image img')).toHaveCount(35);
  await expect(page.locator('[data-testid="category-starch"] h3')).toContainText('PROTEINS');
  await expect(page.locator('[data-testid="category-fried"] .food-card')).toHaveCount(40);
  await expect(page.locator('[data-testid="category-fried"] h3')).toContainText('SIDES');
  await expect(page.locator('[data-testid="category-drink"] .food-card')).toHaveCount(20);
  const drinkImages = page.locator('[data-testid="category-drink"] .food-image img');
  await expect(drinkImages).toHaveCount(20);
  await expect(page.locator('[data-testid="category-dessert"] .food-card')).toHaveCount(20);
  const dessertImages = page.locator('[data-testid="category-dessert"] .food-image img');
  await expect(dessertImages).toHaveCount(20);
  await expect(page.locator('[data-testid="category-sauce"] .food-card')).toHaveCount(20);
  const sauceImages = page.locator('[data-testid="category-sauce"] .food-image img');
  await expect(sauceImages).toHaveCount(20);
  await expect(page.locator('[data-testid="category-sauce"]')).toHaveCSS('background-color', 'rgb(237, 250, 229)');
  await expect(page.locator('[data-testid="category-sauce"] h3')).toHaveCSS('background-color', 'rgb(70, 230, 0)');
  await expect(page.locator('[data-testid="category-sauce"] h3')).toContainText('SAUCES');
  const level1SideImages = page.locator('[data-testid="category-fried"] .food-image img');
  await expect(level1SideImages).toHaveCount(40);
  await expect(page.locator('[data-testid="category-alacarte"] .food-card')).toHaveCount(16);
  const alacarteImages = page.locator('[data-testid="category-alacarte"] .food-image img');
  await expect(alacarteImages).toHaveCount(16);
  await expect(page.locator('[data-testid="category-alacarte"]')).toHaveCSS('background-color', 'rgb(23, 23, 23)');
  await expect(page.locator('[data-testid="category-alacarte"] h3')).toHaveCSS('background-color', 'rgb(16, 16, 16)');
  for (const foodId of ['arrozamarillo', 'arrozblancoalacarte', 'cebollas', 'gandulesalacarte', 'garbanzosalacarte', 'habichuelasblancas', 'habichuelascoloradas', 'habichuelasnegras', 'habichuelasrosadas', 'huevoduro', 'jamonillaalacarte', 'maiz', 'papalhorno', 'papafrita', 'salchichas', 'tomatelechuga']) {
    await expect(page.locator(`[data-testid="food-${foodId}"] .food-image img`)).toHaveCount(1);
  }
  for (const sideId of sideFoodIds) {
    await expect(page.getByTestId(`food-level1-sides-${sideId}`)).toHaveCount(1);
  }
  for (const sauceId of sauceFoodIds) {
    await expect(page.getByTestId(`food-${sauceId}`)).toHaveCount(1);
    await expect(page.locator(`[data-testid="food-${sauceId}"] .food-image img`)).toHaveCount(1);
  }
  for (const [dessertId, dessertName] of dessertFoodLabels) {
    const dessertCard = page.getByTestId(`food-${dessertId}`);
    await expect(dessertCard).toContainText(dessertName);
    await expect(dessertCard.locator('.food-image img')).toHaveCount(1);
  }
  for (const [drinkId, drinkName] of drinkFoodLabels) {
    const drinkCard = page.getByTestId(`food-${drinkId}`);
    await expect(drinkCard).toContainText(drinkName);
    await expect(drinkCard.locator('.food-image img')).toHaveCount(1);
  }
  const friedImages = page.locator('[data-testid="category-fried"] .food-image img');
  await expect(friedImages).toHaveCount(40);
  await expect(page.getByTestId('food-level1-sides-baked-macaroni-cheese')).toContainText('Baked Macaroni & Cheese');
  await expect(page.getByTestId('food-level1-sides-chicken-dumplings')).toContainText('Chicken and Dumplings');

  const starchScroll = page.locator('[data-testid="category-starch"] .food-scroll');
  await expect.poll(() => starchScroll.evaluate((element) => element.scrollHeight > element.clientHeight)).toBe(true);
  const friedScroll = page.locator('[data-testid="category-fried"] .food-scroll');
  await expect.poll(() => friedScroll.evaluate((element) => element.scrollHeight > element.clientHeight)).toBe(true);
  const drinkScroll = page.locator('[data-testid="category-drink"] .food-scroll');
  await expect.poll(() => drinkScroll.evaluate((element) => element.scrollHeight > element.clientHeight)).toBe(true);
  const dessertScroll = page.locator('[data-testid="category-dessert"] .food-scroll');
  await expect.poll(() => dessertScroll.evaluate((element) => element.scrollHeight > element.clientHeight)).toBe(true);
  await expect.poll(() => friedImages.evaluateAll((images) =>
    images.every((image) => (image as HTMLImageElement).complete && (image as HTMLImageElement).naturalWidth > 0),
  )).toBe(true);
  await expect.poll(() => drinkImages.evaluateAll((images) =>
    images.every((image) => (image as HTMLImageElement).complete && (image as HTMLImageElement).naturalWidth > 0),
  )).toBe(true);
  await expect.poll(() => dessertImages.evaluateAll((images) =>
    images.every((image) => (image as HTMLImageElement).complete && (image as HTMLImageElement).naturalWidth > 0),
  )).toBe(true);
  await expect.poll(() => sauceImages.evaluateAll((images) =>
    images.every((image) => (image as HTMLImageElement).complete && (image as HTMLImageElement).naturalWidth > 0),
  )).toBe(true);
  const sauceScroll = page.locator('[data-testid="category-sauce"] .food-scroll');
  await expect.poll(() => sauceScroll.evaluate((element) => element.scrollHeight > element.clientHeight)).toBe(true);
  await expect.poll(() => level1SideImages.evaluateAll((images) =>
    images.every((image) => (image as HTMLImageElement).complete && (image as HTMLImageElement).naturalWidth > 0),
  )).toBe(true);
  await expect.poll(() => alacarteImages.evaluateAll((images) =>
    images.every((image) => (image as HTMLImageElement).complete && (image as HTMLImageElement).naturalWidth > 0),
  )).toBe(true);
  const alacarteScroll = page.locator('[data-testid="category-alacarte"] .food-scroll');
  await expect.poll(() => alacarteScroll.evaluate((element) => element.scrollHeight > element.clientHeight)).toBe(true);

  for (const foodId of [
    'southern-fried-chicken', 'smothered-chicken', 'bbq-chicken', 'baked-chicken', 'fried-chicken-wings',
    'smothered-turkey-wings', 'smoked-turkey-legs', 'fried-pork-chops', 'smothered-pork-chops', 'bbq-pork-ribs',
    'bbq-beef-ribs', 'pulled-pork', 'southern-baked-ham', 'braised-oxtails', 'beef-pot-roast',
    'southern-meatloaf', 'smothered-hamburger-steak', 'country-fried-steak', 'chicken-fried-steak',
    'liver-and-onions', 'fried-chicken-livers', 'southern-neck-bones', 'smoked-ham-hocks', 'slow-cooked-pig-feet',
    'chitterlings', 'fried-catfish', 'fried-whiting', 'fried-croaker', 'fried-tilapia', 'salmon-croquettes',
    'fried-shrimp', 'grilled-shrimp', 'shrimp-creole', 'smothered-catfish', 'southern-fried-chicken-tenders',
  ]) {
    const image = page.locator(`[data-testid="food-${foodId}"] .food-image img`);
    await expect.poll(() => image.evaluate((element: HTMLImageElement) => element.complete && element.naturalWidth > 0)).toBe(true);
  }
  for (const category of ['starch', 'fried', 'drink', 'sauce', 'dessert', 'alacarte']) {
    await expect(page.getByTestId(`category-${category}`)).toHaveCSS('background-image', /linear-gradient/);
    await expect(page.getByTestId(`category-${category}`).locator('h3')).toHaveCSS('background-image', /linear-gradient/);
    const layout = await page.getByTestId(`category-${category}`).evaluate((column) => {
      const cards = column.querySelectorAll('.food-card');
      const first = cards[0].getBoundingClientRect();
      const second = cards[1].getBoundingClientRect();
      const artwork = cards[0].querySelector('.food-art')!.getBoundingClientRect();
      const label = cards[0].querySelector(':scope > span:not(.food-art)')!.getBoundingClientRect();
      return { firstX: first.x, secondX: second.x, firstBottom: first.bottom, secondTop: second.top, artworkBottom: artwork.bottom, labelTop: label.top };
    });
    expect(layout.firstX).toBeCloseTo(layout.secondX, 0);
    expect(layout.secondTop).toBeGreaterThanOrEqual(layout.firstBottom);
    expect(layout.labelTop).toBeGreaterThanOrEqual(layout.artworkBottom - 1);
  }
});

test('mobile game controls align left while desktop currency stays centered', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 720 });
  await page.addInitScript((save) => {
    localStorage.setItem(SAVE_KEY, JSON.stringify(save));
  }, initialSave);
  await page.goto('/');
  await page.getByTestId('play-button').click();

  const currencyMetrics = page.locator('.currency-metrics');
  const expectCentered = async () => {
    const offset = await currencyMetrics.evaluate((element) => {
      const bounds = element.getBoundingClientRect();
      return Math.abs(bounds.left + bounds.width / 2 - window.innerWidth / 2);
    });
    expect(offset).toBeLessThan(1);
  };

  await expectCentered();
  await page.setViewportSize({ width: 844, height: 390 });
  const expectLeft = async () => {
    const left = await currencyMetrics.evaluate((element) => element.getBoundingClientRect().left);
    expect(left).toBeGreaterThanOrEqual(0);
    expect(left).toBeLessThanOrEqual(10);
  };
  await expectLeft();
  await page.setViewportSize({ width: 390, height: 844 });
  await expect(page.getByTestId('rotate-overlay')).toBeVisible();
  await page.setViewportSize({ width: 844, height: 390 });
  await expectLeft();
  await page.getByTestId('back-end-button').click();
  await expect(currencyMetrics).toBeVisible();
  await expectLeft();
});

test('a missed front-end order plays the supplied alert once', async ({ page }) => {
  await page.setViewportSize({ width: 844, height: 390 });
  await page.addInitScript(({ save, session }) => {
    localStorage.setItem('kiosco-boricua-save-v1', JSON.stringify(save));
    localStorage.setItem('kiosco-boricua-session-v1', JSON.stringify(session));
    (window as any).__audioPlays = [];
    HTMLMediaElement.prototype.play = function () {
      (window as any).__audioPlays.push({ src: this.src, volume: this.volume });
      return Promise.resolve();
    };
    HTMLMediaElement.prototype.pause = function () {};
  }, { save: { ...initialSave, sound: true }, session: { ...initialSession, timeLeft: 2 } });

  await page.goto('/');
  await page.getByTestId('play-button').click();
  const missedPlays = () => page.evaluate(() => (window as any).__audioPlays.filter(
    (call: { src: string }) => call.src.endsWith('/game-audio/order-missed.mp3'),
  ));
  await expect.poll(async () => (await missedPlays()).length, { timeout: 6_000 }).toBe(1);
  expect((await missedPlays())[0].volume).toBe(0.45);
  await expect(page.getByTestId('game-toast')).toContainText('leave');
  await page.waitForTimeout(1_500);
  expect(await missedPlays()).toHaveLength(1);
});

test('a missed order stays silent when sound effects are disabled', async ({ page }) => {
  await page.setViewportSize({ width: 844, height: 390 });
  await page.addInitScript(({ save, session }) => {
    localStorage.setItem('kiosco-boricua-save-v1', JSON.stringify({ ...save, sound: false }));
    localStorage.setItem('kiosco-boricua-session-v1', JSON.stringify({ ...session, timeLeft: 2 }));
    (window as any).__audioPlays = [];
    HTMLMediaElement.prototype.play = function () {
      (window as any).__audioPlays.push(this.src);
      return Promise.resolve();
    };
    HTMLMediaElement.prototype.pause = function () {};
  }, { save: initialSave, session: initialSession });

  await page.goto('/');
  await page.getByTestId('play-button').click();
  await expect(page.getByTestId('game-toast')).toContainText('leave', { timeout: 6_000 });
  await page.waitForTimeout(250);
  const missedPlays = await page.evaluate(() => (window as any).__audioPlays.filter(
    (src: string) => src.endsWith('/game-audio/order-missed.mp3'),
  ));
  expect(missedPlays).toHaveLength(0);
});

test('background music follows the active room and the stockroom track stays subtle', async ({ page }) => {
  await page.setViewportSize({ width: 844, height: 390 });
  await page.addInitScript((save) => {
    localStorage.setItem('kiosco-boricua-save-v1', JSON.stringify(save));
    (window as any).__audioCalls = [];
    HTMLMediaElement.prototype.play = function () {
      (window as any).__audioCalls.push({
        action: 'play',
        src: this.src,
        volume: this.volume,
        loop: this.loop,
      });
      return Promise.resolve();
    };
    HTMLMediaElement.prototype.pause = function () {
      (window as any).__audioCalls.push({ action: 'pause', src: this.src });
    };
  }, { ...initialSave, music: true });

  await page.goto('/');
  await page.getByTestId('play-button').click();

  const audioCalls = () => page.evaluate(() => (window as any).__audioCalls as Array<{
    action: string;
    src: string;
    volume?: number;
    loop?: boolean;
  }>);
  await expect.poll(async () => (await audioCalls()).some((call) =>
    call.action === 'play' && call.src.endsWith('/game-audio/kiosco-background.mp3'),
  )).toBe(true);

  const frontBanner = await page.locator('.room-heading').boundingBox();
  const scorePlaque = await page.locator('.score-chip').boundingBox();
  expect(scorePlaque!.y).toBeGreaterThanOrEqual(frontBanner!.y + frontBanner!.height + 2);
  await page.getByTestId('back-end-button').click();
  await expect(page.locator('.game-screen')).toHaveClass(/room-back/);
  const stockroomBackground = page.getByTestId('stockroom-background');
  await expect(stockroomBackground).toBeVisible();
  await expect.poll(() => stockroomBackground.evaluate((image: HTMLImageElement) =>
    image.complete && image.naturalWidth > 0,
  )).toBe(true);
  await expect(stockroomBackground).toHaveCSS('object-fit', 'contain');
  await expect(page.locator('.room-heading')).toBeVisible();
  await expect(page.getByTestId('room-title')).toHaveText('BACK END');
  const backBanner = await page.locator('.room-heading').boundingBox();
  expect(backBanner!.y).toBeCloseTo(frontBanner!.y, 0);
  expect(backBanner!.x + backBanner!.width / 2).toBeCloseTo(frontBanner!.x + frontBanner!.width / 2, 0);
  const stockPanelWidth = await page.locator('.stock-panel').evaluate((panel) => {
    const panelWidth = panel.getBoundingClientRect().width;
    const sceneWidth = panel.parentElement!.getBoundingClientRect().width;
    return panelWidth / sceneWidth;
  });
  expect(stockPanelWidth).toBeCloseTo(0.5185, 2);
  await expect.poll(async () => (await audioCalls()).some((call) =>
    call.action === 'play' && call.src.endsWith('/game-audio/back-end-background.mp3'),
  )).toBe(true);
  const backTrack = (await audioCalls()).find((call) =>
    call.action === 'play' && call.src.endsWith('/game-audio/back-end-background.mp3'),
  );
  expect(backTrack?.volume).toBe(0.063);
  expect(backTrack?.loop).toBe(true);
  await expect.poll(async () => (await audioCalls()).some((call) =>
    call.action === 'pause' && call.src.endsWith('/game-audio/kiosco-background.mp3'),
  )).toBe(true);

  await page.getByTestId('return-front-button').click();
  await expect(page.locator('.game-screen')).toHaveClass(/room-front/);
  await expect.poll(async () => (await audioCalls()).some((call) =>
    call.action === 'play' && call.src.endsWith('/game-audio/kiosco-background.mp3'),
  )).toBe(true);
  await expect.poll(async () => (await audioCalls()).some((call) =>
    call.action === 'pause' && call.src.endsWith('/game-audio/back-end-background.mp3'),
  )).toBe(true);
});
