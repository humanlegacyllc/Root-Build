import { expect, test } from '@playwright/test';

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
  language: 'en',
  sound: false,
  music: false,
};

const initialSession = {
  order: [
    { category: 'starch', foodId: 'arroz' },
    { category: 'fried', foodId: 'carne' },
    { category: 'drink', foodId: 'parcha' },
    { category: 'dessert', foodId: 'flan' },
  ],
  placed: {},
  timeLeft: 36,
  room: 'front',
  alert: false,
  supplyBonusPending: false,
  alertTime: 55,
  lowStockCycleActive: false,
};

test('game instructions explain the unlimited level path and stockroom in both languages', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 720 });
  await page.addInitScript((save) => {
    localStorage.setItem('kiosco-boricua-save-v1', JSON.stringify(save));
  }, initialSave);

  await page.goto('/');
  await page.getByTestId('home-instructions').click();
  const guide = page.getByTestId('instructions-modal');
  await expect(guide).toBeVisible();
  await expect(guide).toContainText('There are unlimited levels.');
  await expect(guide).toContainText('serve 10 orders, then 15, 25, 35, and 50');
  await expect(guide).toContainText('135 orders per level');
  await expect(guide).toContainText('Sauces unlock at Level 2, Sides at Level 3, and A la carte at Level 4');
  await expect(guide).toContainText('the customer timer pauses while you shop');
  await expect(guide).toContainText('12 extra coins and 60 points');
  await page.getByTestId('close-instructions').click();

  await page.getByTestId('home-settings').click();
  await page.getByTestId('language-toggle').click();
  await page.getByTestId('close-settings').click();
  await page.getByTestId('home-instructions').click();
  await expect(guide).toContainText('Hay niveles ilimitados.');
  await expect(guide).toContainText('Son 135 órdenes por nivel.');
  await expect(guide).toContainText('Ve al Almacén para comprar paquetes con monedas');
  await page.getByTestId('instructions-done').click();

  await page.getByTestId('play-button').click();
  await page.getByTestId('pause-button').click();
  await page.getByTestId('pause-instructions').click();
  await expect(guide).toBeVisible();
  await page.getByTestId('close-instructions').click();
  await expect(page.getByTestId('pause-modal')).toBeHidden();
  await expect(page.getByTestId('game-screen')).toBeVisible();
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
  await expect(timer).toHaveText('00:36');

  await page.setViewportSize({ width: 844, height: 390 });
  await expect(page.getByTestId('rotate-overlay')).toBeHidden();
  await expect
    .poll(async () => timer.innerText(), { timeout: 3_000 })
    .not.toBe(portraitTime);

  await page.getByTestId('food-arroz').tap();
  await expect(page.getByTestId('food-arroz')).toHaveClass(/selected/);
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
    ['carne', 1],
    ['parcha', 2],
    ['flan', 3],
  ] as const) {
    await page.getByTestId(`food-${foodId}`).tap();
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
  await page.setViewportSize({ width: 844, height: 390 });
  await page.addInitScript(({ save, session }) => {
    localStorage.setItem('kiosco-boricua-save-v1', JSON.stringify(save));
    localStorage.setItem('kiosco-boricua-session-v1', JSON.stringify(session));
  }, { save: initialSave, session: initialSession });

  await page.goto('/');
  await page.getByTestId('play-button').click();
  const food = page.getByTestId('food-arroz');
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

  const secondFood = page.getByTestId('food-carne');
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

test('all 111 foods are scrollable and the category images load', async ({ page }) => {
  await page.setViewportSize({ width: 844, height: 390 });
  await page.addInitScript((save) => {
    localStorage.setItem('kiosco-boricua-save-v1', JSON.stringify(save));
  }, { ...initialSave, level: 4 });

  await page.goto('/');
  await page.getByTestId('play-button').click();
  await expect(page.getByTestId('game-screen')).toBeVisible();
  const frontBackground = page.getByTestId('front-background');
  await expect(frontBackground).toBeVisible();
  await expect.poll(() => frontBackground.evaluate((image: HTMLImageElement) =>
    image.complete && image.naturalWidth > 0,
  )).toBe(true);
  await expect(frontBackground).toHaveCSS('object-fit', 'cover');
  await expect(page.locator('[data-testid="food-menu"] .food-card')).toHaveCount(111);
  await expect(page.locator('[data-testid="category-starch"] .food-card')).toHaveCount(8);
  await expect(page.locator('[data-testid="category-starch"] .food-image img')).toHaveCount(8);
  await expect(page.locator('[data-testid="category-fried"] .food-card')).toHaveCount(22);
  await expect(page.locator('[data-testid="category-drink"] .food-card')).toHaveCount(24);
  const drinkImages = page.locator('[data-testid="category-drink"] .food-image img');
  await expect(drinkImages).toHaveCount(24);
  await expect(page.locator('[data-testid="category-dessert"] .food-card')).toHaveCount(24);
  const dessertImages = page.locator('[data-testid="category-dessert"] .food-image img');
  await expect(dessertImages).toHaveCount(24);
  await expect(page.locator('[data-testid="category-sauce"] .food-card')).toHaveCount(9);
  const sauceImages = page.locator('[data-testid="category-sauce"] .food-image img');
  await expect(sauceImages).toHaveCount(9);
  await expect(page.locator('[data-testid="category-sauce"]')).toHaveCSS('background-color', 'rgb(237, 250, 229)');
  await expect(page.locator('[data-testid="category-sauce"] h3')).toHaveCSS('background-color', 'rgb(70, 230, 0)');
  await expect(page.locator('[data-testid="category-side"] .food-card')).toHaveCount(8);
  const sideImages = page.locator('[data-testid="category-side"] .food-image img');
  await expect(sideImages).toHaveCount(8);
  await expect(page.locator('[data-testid="category-side"]')).toHaveCSS('background-color', 'rgb(255, 243, 220)');
  await expect(page.locator('[data-testid="category-side"] h3')).toHaveCSS('background-color', 'rgb(253, 161, 17)');
  await expect(page.locator('[data-testid="category-alacarte"] .food-card')).toHaveCount(16);
  const alacarteImages = page.locator('[data-testid="category-alacarte"] .food-image img');
  await expect(alacarteImages).toHaveCount(16);
  await expect(page.locator('[data-testid="category-alacarte"]')).toHaveCSS('background-color', 'rgb(23, 23, 23)');
  await expect(page.locator('[data-testid="category-alacarte"] h3')).toHaveCSS('background-color', 'rgb(16, 16, 16)');
  for (const foodId of ['arrozamarillo', 'arrozblancoalacarte', 'cebollas', 'gandulesalacarte', 'garbanzosalacarte', 'habichuelasblancas', 'habichuelascoloradas', 'habichuelasnegras', 'habichuelasrosadas', 'huevoduro', 'jamonillaalacarte', 'maiz', 'papalhorno', 'papafrita', 'salchichas', 'tomatelechuga']) {
    await expect(page.locator(`[data-testid="food-${foodId}"] .food-image img`)).toHaveCount(1);
  }
  for (const sideId of ['ensalada', 'habichuelas', 'aguacate', 'ensaladaaguacate', 'ensaladapapa', 'ensaladapulpo', 'gandules', 'garbanzos']) {
    await expect(page.locator(`[data-testid="food-${sideId}"] .food-image img`)).toHaveCount(1);
  }
  for (const dessertId of ['flan', 'flancoco', 'arrozdulce', 'tembleque', 'lechecortada', 'majarete', 'natilla', 'pastelillosguayaba', 'polvorones', 'quesitosguayaba', 'quesitos', 'torrijas']) {
    await expect(page.locator(`[data-testid="food-${dessertId}"] .food-image img`)).toHaveCount(1);
  }
  for (const drinkId of ['parcha', 'pina', 'malta', 'mango', 'tamarindo', 'kolachampagne', 'limonadarosada', 'pinacolada', 'refresco']) {
    await expect(page.locator(`[data-testid="food-${drinkId}"] .food-image img`)).toHaveCount(1);
  }
  const friedImages = page.locator('[data-testid="category-fried"] .food-image img');
  await expect(friedImages).toHaveCount(22);
  await expect(page.getByTestId('food-albondigas')).toContainText('Fried Meatballs');
  await expect(page.getByTestId('food-chicharron')).toContainText('Pork Cracklings');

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
  await expect.poll(() => sideImages.evaluateAll((images) =>
    images.every((image) => (image as HTMLImageElement).complete && (image as HTMLImageElement).naturalWidth > 0),
  )).toBe(true);
  const sideScroll = page.locator('[data-testid="category-side"] .food-scroll');
  await expect.poll(() => sideScroll.evaluate((element) => element.scrollHeight > element.clientHeight)).toBe(true);
  await expect.poll(() => alacarteImages.evaluateAll((images) =>
    images.every((image) => (image as HTMLImageElement).complete && (image as HTMLImageElement).naturalWidth > 0),
  )).toBe(true);
  const alacarteScroll = page.locator('[data-testid="category-alacarte"] .food-scroll');
  await expect.poll(() => alacarteScroll.evaluate((element) => element.scrollHeight > element.clientHeight)).toBe(true);

  for (const foodId of ['arrozblanco', 'piononos', 'rallados', 'rellenos']) {
    const image = page.locator(`[data-testid="food-${foodId}"] .food-image img`);
    await expect.poll(() => image.evaluate((element: HTMLImageElement) => element.complete && element.naturalWidth > 0)).toBe(true);
  }
  for (const category of ['starch', 'fried', 'drink', 'dessert', 'sauce', 'side', 'alacarte']) {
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
