// Browser acceptance checks for the built storefront.
// Run "vite preview" (or the dev server), then: BASE_URL=http://127.0.0.1:4173 PLAYWRIGHT=/path/to/playwright/index.mjs node checks/homepage-browser.mjs
import assert from 'node:assert/strict';

const { chromium } = await import(process.env.PLAYWRIGHT ?? 'playwright');
const base = (process.env.BASE_URL ?? 'http://127.0.0.1:4173').replace(/\/$/, '');
const browser = await chromium.launch({ headless: true, channel: process.env.BROWSER_CHANNEL, args: process.env.BROWSER_ARGS?.split(' ') });
const rupees = text => Number(/₹([\d,]+)/.exec(text)[1].replaceAll(',', ''));
const readCart = page => page.evaluate(() => JSON.parse(sessionStorage.getItem('bagabay_cart_v1') ?? '[]'));
const noOverflow = page => page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1);
const path = page => new URL(page.url()).pathname;
const bag = page => page.getByRole('dialog', { name: 'Shopping cart and checkout' });
const show = async (page, selector) => { await page.evaluate(s => document.querySelector(s).scrollIntoView({ behavior: 'instant', block: 'center' }), selector); await page.waitForTimeout(500); };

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

/** Opens an artwork, times the move, and leaves the product view open. */
async function open(page, locator, name) {
  const before = path(page);
  await page.evaluate(() => {
    window.__open = { poses: 0 };
    const watch = new MutationObserver(() => {
      const view = document.querySelector('.gp'); if (!view) return;
      if (view.hasAttribute('data-arriving')) window.__open.flying = true;
      else if (window.__open.flying && !window.__open.end) { window.__open.end = performance.now(); watch.disconnect(); }
    });
    watch.observe(document.body, { subtree: true, childList: true, attributes: true, attributeFilter: ['data-arriving'] });
    addEventListener('click', () => { window.__open.start = performance.now(); }, { capture: true, once: true });
  });
  const box = await locator.boundingBox(), { width, height } = page.viewportSize();
  const left = Math.max(box.x, 0), right = Math.min(box.x + box.width, width), top = Math.max(box.y, 100), bottom = Math.min(box.y + box.height, height);
  await page.mouse.click((left + right) / 2, (top + bottom) / 2);
  await page.waitForFunction(() => window.__open.end, null, { timeout: 15000 });
  const ms = await page.evaluate(() => Math.round(window.__open.end - window.__open.start));
  assert.notEqual(path(page), before, name + ' has its own address');
  assert.match(path(page), /^\/products\//);
  await page.locator('.gp .product-add').first().waitFor();
  return ms;
}

async function checkGallery(page, width, limit) {
  await page.goto(base + '/');
  await page.locator('.bb-cylinder-stage').waitFor();
  const times = {};

  // The carousel turns by itself, right to left.
  await show(page, '.bb-cylinder-stage');
  await page.mouse.move(2, 2);
  const angle = () => page.locator('.bb-cylinder-rotor').evaluate(e => Number(/rotateY\((.+)deg\)/.exec(e.style.transform)[1]));
  const a = await angle(); await page.waitForTimeout(1500); const turned = (a - await angle() + 360) % 360;
  assert.ok(turned > 4 && turned < 20, 'carousel keeps its own pace: ' + turned);
  assert.equal(await page.locator('.bb-cylinder-artwork').count(), 12);

  const front = () => page.evaluate(() => {
    document.querySelector('[data-pick]')?.removeAttribute('data-pick');
    const middle = e => { const r = e.getBoundingClientRect(); return Math.abs(r.left + r.width / 2 - innerWidth / 2); };
    [...document.querySelectorAll('.bb-wrapped-canvas img')].filter(e => getComputedStyle(e).visibility !== 'hidden').sort((x, y) => middle(x) - middle(y))[0].setAttribute('data-pick', '');
  });
  const places = { hero: '.intro-art', carousel: '[data-pick]', wall: '#gods figure:nth-child(2) .gw-art', room: '.home-room-art' };
  for (const [name, selector] of Object.entries(places)) {
    if (name === 'hero') await page.evaluate(() => scrollTo({ top: 0, behavior: 'instant' }));
    else await show(page, name === 'carousel' ? '.bb-cylinder-stage' : selector);
    if (name === 'wall') await page.waitForTimeout(1800);
    if (name === 'carousel') await front();
    const y = await page.evaluate(() => scrollY);
    times[name] = await open(page, page.locator(selector).first(), name);
    assert.ok(times[name] <= limit, name + ' opened in ' + times[name] + ' ms');
    assert.ok(await page.locator('.gp .product-add').first().isEnabled());
    assert.equal(await page.title(), (await page.locator('.gp h1').textContent()) + ' | BagaBay');
    assert.ok(await noOverflow(page), 'no sideways page scroll');
    if (name === 'wall') await page.goBack(); else if (name === 'room') await page.keyboard.press('Escape'); else await page.locator('button.gp-back').click();
    await page.locator('.gp').waitFor({ state: 'detached', timeout: 6000 });
    assert.equal(path(page), '/');
    assert.ok(Math.abs(await page.evaluate(() => scrollY) - y) < 2, name + ' returns to the same place');
    assert.equal(await page.locator(selector).first().evaluate(e => [e, ...e.querySelectorAll('.wc')].some(n => n.style.visibility === 'hidden')), false, 'the canvas is back on the page');
  }
  await page.mouse.move(2, 2);
  await show(page, '.bb-cylinder-stage');
  await page.waitForTimeout(1600); const b = await angle(); await page.waitForTimeout(600);
  assert.notEqual(await angle(), b, 'carousel carries on afterwards');

  // Forward, through to a related product, then out in one step.
  await page.goForward();
  await page.locator('.gp[data-over] h1').waitFor();
  const firstTitle = await page.locator('.gp h1').textContent();
  await page.locator('.gp').evaluate(e => e.querySelector('.related-products').scrollIntoView({ behavior: 'instant' }));
  await page.waitForTimeout(600);
  await open(page, page.locator('.gp .bb-card-preview').first(), 'related');
  assert.notEqual(await page.locator('.gp h1').textContent(), firstTitle);
  assert.equal(await page.locator('.gp').evaluate(e => e.scrollTop), 0);
  await page.goBack();
  await page.waitForFunction(title => document.querySelector('.gp h1')?.textContent === title, firstTitle);
  await page.goForward();
  await page.waitForFunction(title => document.querySelector('.gp h1')?.textContent !== title, firstTitle);
  await page.waitForTimeout(300);
  await page.locator('button.gp-back').click();
  await page.locator('.gp').waitFor({ state: 'detached' });
  assert.equal(path(page), '/');
  return times;
}

async function checkViewer(page) {
  await page.goto(base + '/products/mahadev-dhyana-stretched-canvas');
  const region = page.locator('.gp-region[data-live]');
  await region.waitFor();
  await page.waitForTimeout(3200);
  const pixels = () => region.screenshot();
  const rest = await pixels();
  await page.waitForTimeout(400);
  assert.ok(rest.equals(await pixels()), 'the canvas is still until someone touches it');
  const box = await region.boundingBox(), x = box.x + box.width / 2, y = box.y + box.height * .4;
  await page.mouse.move(x, y); await page.mouse.down(); await page.mouse.move(x + 90, y + 30, { steps: 6 }); await page.waitForTimeout(500);
  assert.ok(!rest.equals(await pixels()), 'dragging turns it');
  await page.mouse.up();
  await page.waitForTimeout(3000);
  await region.focus(); await page.keyboard.press('ArrowRight'); await page.waitForTimeout(500);
  assert.ok(!rest.equals(await pixels()), 'arrow keys turn it');
  // Sizes are shown in the room, at one scale.
  const flat = () => page.locator('.gp-flat').evaluate(e => ({ w: parseFloat(e.style.width), h: parseFloat(e.style.height), ratio: e.naturalWidth / e.naturalHeight }));
  const sizes = page.locator('.gp .product-sizes button'), seen = [];
  for (const index of [0, 3]) { await sizes.nth(index).click(); await page.waitForTimeout(1600); seen.push(await flat()); }
  assert.ok(Math.abs(seen[1].h / seen[0].h - 3) < .05, '36 inches is three times 12 inches: ' + JSON.stringify(seen));
  for (const s of seen) assert.ok(Math.abs(s.w / s.h - s.ratio) < .01, 'never stretched');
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

/** Every product, size and finish: the price on the page is the price in the cart. */
async function checkPrices() {
  const page = await browser.newPage({ viewport: { width: 1280, height: 900 }, reducedMotion: 'reduce' });
  await page.goto(base + '/shop');
  const links = await page.locator('.bb-card-preview').evaluateAll(list => [...new Set(list.map(a => a.getAttribute('href')))]);
  assert.equal(links.length, 18);
  let checked = 0;
  for (const link of links) {
    await page.goto(base + link);
    await page.locator('.gp h1').waitFor();
    const title = await page.locator('.gp h1').textContent();
    const finishes = page.getByRole('group', { name: 'Finish' }).getByRole('button'), sizes = page.locator('.gp .product-sizes button'), colours = page.getByRole('group', { name: 'Frame colour' }).getByRole('button');
    for (let s = 0; s < await sizes.count(); s++) for (let f = 0; f < 3; f++) for (let c = 0; c < (f ? 2 : 1); c++) {
      await finishes.nth(f).click();
      await sizes.nth(s).click();
      if (await finishes.nth(f).getAttribute('aria-pressed') !== 'true') continue; // the small sizes are stretched only
      if (f) await colours.nth(c).click();
      const add = page.locator('.gp-buy .product-add').first();
      if (await add.isDisabled()) { assert.match(await sizes.nth(s).textContent(), /Sold out/); continue; }
      const price = rupees(await page.locator('.gp .product-price').textContent()), label = await sizes.nth(s).locator('strong').textContent();
      const offer = page.locator('.gp-offer'), total = await offer.count() ? rupees(await offer.textContent()) : price;
      await add.click();
      await bag(page).waitFor();
      const cart = await readCart(page), text = (await bag(page).innerText()).replaceAll('\xa0', ' ');
      assert.equal(cart.length, 1);
      assert.equal(cart[0].quantity, 1);
      assert.equal(cart[0].size.split('-')[1] ?? 'stretched', ['stretched', 'box', 'floater'][f]);
      assert.ok(text.toUpperCase().includes(title.toUpperCase()) && text.includes(label), title + ' ' + label);
      for (const amount of [price, total]) assert.ok(text.includes('₹' + amount.toLocaleString('en-IN')), title + ' ' + cart[0].size + ' ' + amount + ' in ' + text);
      await bag(page).getByRole('button', { name: /^Remove/ }).first().click();
      await page.keyboard.press('Escape');
      await bag(page).waitFor({ state: 'detached' });
      checked++;
    }
  }
  await page.close();
  return checked;
}

try {
  for (const [width, height] of [[1280, 800], [1440, 900], [1920, 1080], [768, 1024], [390, 844], [320, 640]]) {
    const context = await browser.newContext({ viewport: { width, height }, reducedMotion: 'no-preference' });
    const page = await context.newPage();
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    await checkHero(page, width);
    const times = await checkGallery(page, width, Number(process.env.OPEN_LIMIT ?? 4000));
    if (width === 1280 || width === 390) await checkViewer(page);
    await checkShopPage(page);
    assert.deepEqual(errors, []);
    console.log('PASS ' + width + 'x' + height + ': hero, carousel, openings ' + JSON.stringify(times) + ' ms, history, shop');
    await context.close();
  }

  // Touch: a horizontal drag turns the canvas, a vertical one scrolls the page.
  const phone = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, deviceScaleFactor: 2 });
  const page = await phone.newPage();
  await page.goto(base + '/');
  await show(page, '#gods .gw-art');
  await page.waitForTimeout(1500);
  await page.locator('#gods .gw-art').first().tap();
  await page.locator('.gp:not([data-arriving]) .gp-region[data-live]').waitFor({ timeout: 15000 });
  await page.waitForTimeout(400);
  const touch = await phone.newCDPSession(page);
  const swipe = async (from, to) => {
    await touch.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [from] });
    for (let i = 1; i <= 8; i++) { await touch.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: from.x + (to.x - from.x) * i / 8, y: from.y + (to.y - from.y) * i / 8 }] }); await page.waitForTimeout(16); }
  };
  const end = () => touch.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  const scrolled = () => page.locator('.gp').evaluate(e => e.scrollTop);
  await swipe({ x: 150, y: 300 }, { x: 280, y: 304 });
  assert.equal(await page.locator('.gp-region[data-turning]').count(), 1, 'sideways drag turns the canvas');
  await end();
  assert.ok(await scrolled() < 3);
  await swipe({ x: 200, y: 420 }, { x: 204, y: 180 }); await end();
  await page.waitForTimeout(600);
  assert.ok(await scrolled() > 100, 'vertical drag scrolls to the details');
  // Buy now reaches the existing checkout, for this one item.
  await page.route('**/api/checkout/status', route => route.fulfill({ json: { enabled: true, mode: 'live' } }));
  await page.locator('.product-buy-now').click();
  await page.locator('#checkout-form').waitFor();
  console.log('PASS touch: turn, scroll, buy now');
  await phone.close();

  // A slow phone still gets there in time.
  const slow = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 });
  const slowPage = await slow.newPage();
  await slowPage.goto(base + '/');
  await show(slowPage, '#gods .gw-art');
  await slowPage.waitForTimeout(1800);
  await (await slow.newCDPSession(slowPage)).send('Emulation.setCPUThrottlingRate', { rate: 6 });
  await slowPage.evaluate(() => { window.__frames = []; let last = performance.now(); const tick = now => { if (document.querySelector('.gp[data-arriving]')) window.__frames.push(now - last); last = now; requestAnimationFrame(tick); }; requestAnimationFrame(tick); });
  const ms = await open(slowPage, slowPage.locator('#gods .gw-art').first(), 'slow phone');
  const frames = (await slowPage.evaluate(() => window.__frames)).sort((x, y) => x - y);
  console.log('PASS slow phone (6x CPU throttle): ' + ms + ' ms, median frame ' + frames[frames.length >> 1].toFixed(1) + ' ms, 95th percentile ' + frames[Math.floor(frames.length * .95)].toFixed(1) + ' ms');
  await slow.close();

  // Without WebGL the same page works with the flat artwork.
  const plain = await browser.newPage({ viewport: { width: 1280, height: 800 } });
  await plain.addInitScript(() => { const get = HTMLCanvasElement.prototype.getContext; HTMLCanvasElement.prototype.getContext = function (type, ...rest) { return /webgl/.test(type) ? null : get.call(this, type, ...rest); }; });
  await plain.goto(base + '/');
  await show(plain, '#gods .gw-art');
  await plain.waitForTimeout(1500);
  await plain.locator('#gods .gw-art').first().click();
  await plain.locator('.gp:not([data-arriving]) .gp-flat').waitFor();
  await plain.waitForTimeout(600);
  assert.equal(await plain.locator('.gp-flat').evaluate(e => getComputedStyle(e).opacity), '1');
  await plain.locator('.gp .product-add').first().click();
  await bag(plain).waitFor();
  console.log('PASS without WebGL');
  await plain.close();

  const calm = await browser.newPage({ viewport: { width: 390, height: 844 }, reducedMotion: 'reduce' });
  await calm.goto(base + '/');
  assert.equal(await calm.locator('.intro-hero.go').count(), 0);
  await show(calm, '#gods .gw-art');
  await calm.locator('#gods .gw-art').first().click();
  await calm.locator('.gp:not([data-arriving]) .product-add').first().waitFor({ timeout: 1500 });
  await calm.locator('button.gp-back').click();
  await calm.locator('.gp').waitFor({ state: 'detached', timeout: 1500 });
  console.log('PASS reduced motion: opens and closes at once');
  await calm.close();

  console.log('PASS ' + await checkPrices() + ' product options matched in the cart');
} finally { await browser.close(); }
