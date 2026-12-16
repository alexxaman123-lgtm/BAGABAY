// Browser acceptance checks for the built storefront.
// Run "vite preview" (or the dev server), then: BASE_URL=http://127.0.0.1:4173 PLAYWRIGHT=/path/to/playwright/index.mjs node checks/homepage-browser.mjs
import assert from 'node:assert/strict';

const { chromium } = await import(process.env.PLAYWRIGHT ?? 'playwright');
const base = (process.env.BASE_URL ?? 'http://127.0.0.1:4173').replace(/\/$/, '');
const shots = process.env.SCREENSHOTS;
const browser = await chromium.launch({ headless: true, channel: process.env.BROWSER_CHANNEL });
const rupees = text => Number(/₹([\d,]+)/.exec(text)[1].replaceAll(',', ''));
const readCart = page => page.evaluate(() => JSON.parse(sessionStorage.getItem('bagabay_cart_v1') ?? '[]'));
const noOverflow = page => page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1);

async function checkHero(page, width) {
  await page.goto(base + '/');
  await page.locator('.intro-hero.go').waitFor();
  const at = fraction => page.locator('.intro-art').evaluate((art, time) => {
    for (const animation of document.querySelector('.intro-hero').getAnimations({ subtree: true })) { animation.pause(); animation.currentTime = time; }
    const rect = element => { const r = element.getBoundingClientRect(); return { top: r.top, bottom: r.bottom, left: r.left, right: r.right, width: r.width }; };
    return { art: rect(art), box: rect(document.querySelector('.intro-boxbox')), boxOpacity: Number(getComputedStyle(document.querySelector('.ib-front')).opacity) };
  }, 6400 * fraction);
  const inBox = await at(.23), turning = await at(.48), hung = await at(.999);
  assert.ok(inBox.art.top >= inBox.box.top && inBox.art.bottom <= inBox.box.bottom + 1, 'canvas starts inside the box');
  assert.ok(turning.art.bottom < inBox.art.bottom - 40 && turning.art.width < hung.art.width * .9, 'canvas lifts and turns');
  assert.ok(hung.boxOpacity === 0 && hung.art.bottom < inBox.art.bottom, 'box clears and canvas hangs');
  await page.locator('.intro-hero').evaluate(hero => hero.getAnimations({ subtree: true }).forEach(a => a.play()));
  await page.waitForFunction(() => !document.querySelector('.intro-hero').classList.contains('go'));
  const end = await page.evaluate(() => {
    const rect = selector => { const r = document.querySelector(selector).getBoundingClientRect(); return { top: r.top, bottom: r.bottom, left: r.left, right: r.right, width: r.width }; };
    return { art: rect('.intro-art'), h1: rect('.intro-copy h1'), cta: rect('.hero-ctas'), header: rect('.bb-header-left'), opacity: getComputedStyle(document.querySelector('.intro-copy')).opacity, vh: innerHeight };
  });
  assert.equal(end.opacity, '1');
  assert.ok(end.art.top >= 36 && end.art.bottom < end.vh && end.h1.bottom < end.vh && end.cta.bottom <= end.vh, 'artwork, headline and buttons finish on screen ' + JSON.stringify(end));
  const apart = (a, b) => a.right <= b.left || b.right <= a.left || a.bottom <= b.top + 2 || b.bottom <= a.top + 2;
  assert.ok(apart(end.art, end.h1) && apart(end.art, end.cta), 'headline and buttons never cover the artwork');
  if (width > 900) assert.ok(end.art.width >= width * .17, 'desktop artwork is prominent');

  // The reveal must never hold the page.
  await page.reload();
  await page.locator('.intro-hero.go').waitFor();
  await page.mouse.move(width / 2, 400);
  await page.mouse.wheel(0, 500);
  await page.waitForFunction(() => scrollY > 200, null, { timeout: 2500 });
  assert.equal(await page.locator('.intro-hero.go').count(), 0);
}

async function checkShop(page, width) {
  await page.goto(base + '/?intro=0');
  const stage = page.locator('.oval-stage'), panel = page.locator('.shop-panel');
  await stage.waitFor();
  assert.equal(await stage.locator('.oval-item').count(), 6);
  await page.waitForFunction(() => [...document.querySelectorAll('.oval-canvas img')].every(i => i.naturalWidth > 0));
  assert.ok(await stage.locator('.oval-canvas').evaluateAll(list => list.every(canvas => {
    const image = canvas.querySelector('img');
    return Math.abs(canvas.offsetWidth / canvas.offsetHeight - image.naturalWidth / image.naturalHeight) < .03 && getComputedStyle(canvas).transformStyle === 'preserve-3d';
  })), 'canvases keep their original proportions');
  const name = () => panel.locator('h3').textContent();
  const first = await name();

  // Automatic browsing: right to left, one canvas at a time.
  await stage.scrollIntoViewIfNeeded();
  await page.mouse.move(2, 2);
  await page.waitForFunction(before => document.querySelector('.shop-panel h3').textContent !== before, first, { timeout: 9000 });

  // Interacting with the panel ends it for good.
  await panel.locator('[data-size]').first().click();
  const held = await name();
  await page.mouse.move(2, 2);
  await page.waitForTimeout(4200);
  assert.equal(await name(), held, 'artwork never changes after the visitor starts choosing');

  // Arrows, then drag.
  await page.getByRole('button', { name: 'Next canvas' }).click();
  assert.notEqual(await name(), held);
  await page.getByRole('button', { name: 'Previous canvas' }).click();
  assert.equal(await name(), held);
  await page.waitForTimeout(900);
  await stage.scrollIntoViewIfNeeded();
  const box = await stage.boundingBox();
  await page.mouse.move(box.x + box.width * .6, box.y + box.height * .5);
  await page.mouse.down();
  await page.mouse.move(box.x + box.width * .6 - box.width * .31, box.y + box.height * .5, { steps: 10 });
  await page.waitForTimeout(150);
  await page.mouse.up();
  assert.notEqual(await name(), held, 'dragging left brings the next canvas forward');
  assert.equal(new URL(page.url()).pathname, '/', 'a drag never opens a product');
  await page.waitForTimeout(1200);
  const centred = await stage.locator('[aria-pressed="true"]').evaluate(el => { const r = el.getBoundingClientRect(), s = el.parentElement.getBoundingClientRect(); return Math.abs(r.left + r.width / 2 - s.left - s.width / 2); });
  assert.ok(centred < 4, 'the selected canvas settles in the middle');

  // Every artwork, size and finish on the homepage against the cart drawer.
  let checked = 0;
  const drawer = page.getByRole('dialog', { name: 'Shopping cart and checkout' });
  for (let index = 0; index < 6; index++) {
    const sizes = await panel.locator('[data-size]').evaluateAll(list => list.map(b => b.dataset.size));
    for (const size of sizes) {
      await panel.locator('[data-size="' + size + '"]').click();
      const select = panel.locator('select');
      const finishes = await select.count() ? await select.locator('option').evaluateAll(list => list.map(o => o.value)) : ['stretched'];
      for (const finish of width === 1280 ? finishes : finishes.slice(-1)) {
        if (await select.count()) await select.selectOption(finish);
        const title = await name();
        const price = rupees(await panel.locator('.shop-price strong').textContent());
        const offer = panel.locator('.shop-offer');
        const total = await offer.count() ? rupees(await offer.textContent()) : price;
        const label = await panel.locator('[data-size="' + size + '"] strong').textContent();
        await panel.locator('.shop-add').click();
        await drawer.waitFor();
        const cart = await readCart(page);
        assert.equal(cart.length, 1);
        assert.deepEqual([cart[0].size, cart[0].quantity], [finish === 'stretched' ? size : size + '-' + finish, 1]);
        const text = (await drawer.innerText()).replaceAll('\xa0', ' ');
        assert.ok(text.toUpperCase().includes(title.toUpperCase()), title + ' in cart'); // the drawer capitalises titles in CSS
        assert.ok(text.includes(label.replaceAll('\xa0', ' ')), label + ' in cart: ' + text);
        assert.ok(text.includes('₹' + price.toLocaleString('en-IN')), 'list price ' + price);
        assert.ok(text.includes('₹' + total.toLocaleString('en-IN')), 'checkout total ' + total);
        if (shots && index === 0 && size === sizes.at(-1) && finish === finishes.at(-1)) { await page.waitForTimeout(500); await page.screenshot({ path: shots + '/cart-' + width + '.png' }); }
        await drawer.getByRole('button', { name: /^Remove/ }).first().click();
        await page.waitForFunction(() => sessionStorage.getItem('bagabay_cart_v1') === '[]');
        await page.keyboard.press('Escape');
        await drawer.waitFor({ state: 'detached' });
        checked++;
      }
    }
    await page.getByRole('button', { name: 'Next canvas' }).click();
  }

  // The room preview follows the same selection and scales with the size.
  const roomWidth = () => page.locator('.home-room-art').evaluate(el => el.style.getPropertyValue('--art-width'));
  const roomSizes = page.locator('.home-room [data-size]');
  await roomSizes.first().click(); const small = parseFloat(await roomWidth());
  await roomSizes.last().click(); const large = parseFloat(await roomWidth());
  assert.ok(large > small);
  assert.equal(await panel.locator('[data-size][aria-pressed="true"]').getAttribute('data-size'), await roomSizes.last().getAttribute('data-size'));
  assert.ok(await noOverflow(page), 'no sideways page scroll');
  return checked;
}

async function checkShopPage(page) {
  await page.goto(base + '/shop');
  const cards = page.locator('.bb-card');
  await cards.first().waitFor();
  assert.equal(await cards.count(), 18);
  const sizes = cards.first().locator('select');
  const chosen = await sizes.locator('option:not([disabled])').last().getAttribute('value');
  await sizes.selectOption(chosen);
  await cards.first().locator('.bb-card-add').click();
  await page.getByRole('dialog', { name: 'Shopping cart and checkout' }).waitFor();
  const cart = await readCart(page);
  assert.deepEqual([cart.length, cart[0].size, cart[0].quantity], [1, chosen, 1]);
  await page.route('**/api/checkout/status', route => route.fulfill({ json: { enabled: true, mode: 'live' } }));
  await page.getByRole('button', { name: 'Checkout', exact: true }).click();
  await page.locator('#checkout-form').waitFor();
}

try {
  for (const [width, height] of [[1280, 800], [1440, 900], [1920, 1080], [768, 1024], [390, 844], [320, 640]]) {
    const context = await browser.newContext({ viewport: { width, height }, reducedMotion: 'no-preference' });
    const page = await context.newPage();
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    await checkHero(page, width);
    const checked = await checkShop(page, width);
    await checkShopPage(page);
    assert.deepEqual(errors, []);
    console.log('PASS ' + width + 'x' + height + ': hero reveal, oval, ' + checked + ' homepage options matched in cart, room preview, shop page');
    await context.close();
  }

  // Touch: a horizontal swipe browses, a vertical one scrolls the page.
  const phone = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, deviceScaleFactor: 2 });
  const page = await phone.newPage();
  await page.goto(base + '/?intro=0');
  const stage = page.locator('.oval-stage');
  await stage.scrollIntoViewIfNeeded();
  await page.locator('.shop-panel [data-size]').first().tap();
  const touch = await phone.newCDPSession(page);
  const swipe = async (from, to) => {
    await touch.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [from] });
    for (let i = 1; i <= 8; i++) { await touch.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: from.x + (to.x - from.x) * i / 8, y: from.y + (to.y - from.y) * i / 8 }] }); await page.waitForTimeout(16); }
    await touch.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  };
  await page.evaluate(() => document.querySelector('#bestsellers').scrollIntoView({ behavior: 'instant' }));
  await page.waitForTimeout(300);
  const box = await stage.boundingBox(), y = box.y + box.height / 2;
  const before = await page.locator('.shop-panel h3').textContent();
  await swipe({ x: 280, y }, { x: 150, y: y + 4 });
  await page.waitForTimeout(900);
  const after = await page.locator('.shop-panel h3').textContent();
  assert.notEqual(after, before, 'swipe changes the canvas');
  const scrolled = await page.evaluate(() => scrollY);
  await swipe({ x: 200, y: y + 60 }, { x: 204, y: y - 140 });
  await page.waitForTimeout(700);
  assert.ok(await page.evaluate(() => scrollY) > scrolled + 60, 'vertical swipe scrolls');
  assert.equal(await page.locator('.shop-panel h3').textContent(), after);
  console.log('PASS touch: swipe browses, vertical swipe scrolls');
  await phone.close();

  const calm = await browser.newPage({ viewport: { width: 390, height: 844 }, reducedMotion: 'reduce' });
  await calm.goto(base + '/');
  await calm.locator('.oval-stage').waitFor();
  assert.equal(await calm.locator('.intro-hero.go').count(), 0);
  const still = await calm.locator('.shop-panel h3').textContent();
  await calm.locator('.oval-stage').scrollIntoViewIfNeeded();
  await calm.waitForTimeout(4200);
  assert.equal(await calm.locator('.shop-panel h3').textContent(), still);
  await calm.getByRole('button', { name: 'Next canvas' }).click();
  assert.notEqual(await calm.locator('.shop-panel h3').textContent(), still);
  console.log('PASS reduced motion');
} finally { await browser.close(); }
