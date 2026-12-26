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
const lens = await browser.newPage();
/** Active products in src/catalog/products.ts. */
const ON_SALE = 58;
/** Whether two screenshots look the same. Graphics chips round the odd pixel by one step, which nobody can see. */
const same = (a, b) => lens.evaluate(async shots => {
  const [x, y] = await Promise.all(shots.map(async shot => { const image = new Image(); image.src = 'data:image/png;base64,' + shot; await image.decode(); const canvas = Object.assign(document.createElement('canvas'), { width: image.width, height: image.height }), ink = canvas.getContext('2d', { willReadFrequently: true }); ink.drawImage(image, 0, 0); return ink.getImageData(0, 0, image.width, image.height).data; }));
  return x.length === y.length && x.every((value, i) => Math.abs(value - y[i]) <= 3);
}, [a.toString('base64'), b.toString('base64')]);
const show = async (page, selector) => { await page.evaluate(s => document.querySelector(s).scrollIntoView({ behavior: 'instant', block: 'center' }), selector); await page.waitForTimeout(500); };

// Home now replays on every entry. Use the real skip control before testing
// gestures underneath it, including touch and the no-WebGL fallback.
async function skipFilm(page) {
  await page.locator('.film[data-playing]').waitFor();
  await page.keyboard.press('Escape');
  await page.locator('.film').waitFor({ state: 'detached' });
}

/** The opening film: full screen, under four seconds, ends exactly on the hero, replays on reload, and can be skipped. */
async function checkHero(page, width) {
  await page.goto(base + '/');
  await page.locator('.film').waitFor();
  const film = await page.evaluate(() => new Promise(done => {
    const rect = e => { const r = e.getBoundingClientRect(); return { top: r.top, bottom: r.bottom, left: r.left, right: r.right, width: r.width, height: r.height }; };
    const seen = { cover: rect(document.querySelector('.film')) }, start = performance.now();
    const look = () => {
      const art = document.querySelector('.film-art'), lid = document.querySelector('.film-lid-out');
      if (!art) { seen.ms = performance.now() - start; done(seen); return; }
      seen.last = rect(art); seen.hero ??= rect(document.querySelector('.intro-hero .intro-art')); seen.widest = Math.max(seen.widest ?? 0, seen.last.width);
      if (lid) seen.narrowLid = Math.min(seen.narrowLid ?? 1e9, rect(lid).width);
      requestAnimationFrame(look);
    };
    look();
  }));
  assert.ok(film.cover.width >= width && film.ms < 4300, 'fills the screen and is over in four seconds: ' + Math.round(film.ms));
  for (const edge of ['top', 'left', 'right', 'bottom']) assert.ok(Math.abs(film.last[edge] - film.hero[edge]) < 1.5, 'the canvas lands on the hero: ' + JSON.stringify(film));
  assert.ok(film.widest > film.hero.width * 1.1, 'the canvas comes towards the viewer before it hangs');
  await page.waitForTimeout(900);
  const end = await page.evaluate(() => {
    const rect = selector => { const r = document.querySelector(selector).getBoundingClientRect(); return { top: r.top, bottom: r.bottom, left: r.left, right: r.right, width: r.width }; };
    return { art: rect('.intro-art'), h1: rect('.intro-copy h1'), cta: rect('.hero-ctas'), header: rect('.hdr'), opacity: ['.intro-copy', '.hdr', '.promo-bar'].map(s => getComputedStyle(document.querySelector(s)).opacity).join(), vh: innerHeight };
  });
  assert.equal(end.opacity, '1,1,1');
  assert.ok(end.art.top >= 36 && end.art.bottom < end.vh && end.h1.bottom < end.vh && end.cta.bottom <= end.vh, 'artwork, headline and buttons finish on screen ' + JSON.stringify(end));
  const apart = (a, b) => a.right <= b.left || b.right <= a.left || a.bottom <= b.top + 2 || b.bottom <= a.top + 2;
  assert.ok(apart(end.art, end.h1) && apart(end.art, end.cta), 'headline and buttons never cover the artwork');
  if (width > 900) assert.ok(end.art.width >= width * .17, 'desktop artwork is prominent');

  await page.reload(); await page.locator('.hdr').waitFor(); await page.waitForTimeout(500);
  assert.equal(await page.locator('.film').count(), 1, 'replays on reload');
  await skipFilm(page);
  for (const leave of [() => page.getByRole('button', { name: 'Skip' }).click(), () => page.keyboard.press('Escape'), () => page.mouse.wheel(0, 300)]) {
    await page.goto(base + '/?intro=1'); await page.locator('.film').waitFor(); await page.mouse.move(width / 2, 400); await page.waitForTimeout(300);
    await leave(); await page.locator('.film').waitFor({ state: 'detached', timeout: 1200 });
  }
}

/** Shapes hang in their own rows, the header never changes the layout, and pages open and return without visible scrolling. */
async function checkOrder(page, width) {
  await page.goto(base + '/');
  await skipFilm(page);
  await page.locator('.art-row').first().waitFor();
  const rows = await page.locator('.art-row').evaluateAll(list => list.map(row => ({ family: row.dataset.family, works: [...row.querySelectorAll('.art-card')].map(card => { const c = card.getBoundingClientRect(), a = card.querySelector('.wc').getBoundingClientRect(); return { top: Math.round(c.top), width: Math.round(a.width), ratio: a.width / a.height }; }) })));
  for (const { family, works } of rows) {
    for (const { ratio } of works) assert.ok(family === 'square' ? Math.abs(ratio - 1) < .06 : family === 'portrait' ? ratio < .9 : ratio > 1.1, family + ' ' + ratio);
    const lines = Object.values(Object.groupBy(works, work => work.top));
    if (width <= 700) for (const line of lines) assert.equal(line.length, 2, 'two works in every row on a phone');
    assert.ok(Math.max(...works.map(w => w.width)) - Math.min(...works.map(w => w.width)) < 2, 'one size within a group');
  }
  assert.equal(await page.getByText(/^All \d+$/).count(), 0);
  // Follow the page while it moves between addresses: each move may place it once, never glide.
  await page.evaluate(() => { scrollTo({ top: 1400, behavior: 'instant' }); });
  await page.waitForTimeout(700);
  const from = await page.evaluate(() => Math.round(scrollY));
  const follow = () => page.evaluate(() => { window.__ys = [Math.round(scrollY)]; const tick = () => { const y = Math.round(scrollY); if (y !== window.__ys.at(-1)) window.__ys.push(y); window.__tick = requestAnimationFrame(tick); }; tick(); });
  const path = () => page.evaluate(() => { cancelAnimationFrame(window.__tick); return window.__ys; });
  await follow();
  await page.evaluate(() => document.querySelector('a[href="/shop"]').click());
  await page.waitForFunction(() => location.pathname === '/shop'); await page.waitForTimeout(900);
  let ys = await path(); assert.deepEqual([ys.length, ys.at(-1)], [2, 0], 'a new page opens at its top: ' + ys);
  await follow(); await page.goBack(); await page.waitForFunction(() => location.pathname === '/'); await page.waitForTimeout(900);
  ys = await path(); assert.ok(ys.length === 2 && Math.abs(ys.at(-1) - from) < 3, 'back returns in one step: ' + ys + ' from ' + from);
  // The header floats after a scroll without moving anything below it.
  const height = () => page.evaluate(() => document.documentElement.scrollHeight), float = () => page.locator('.hdr').evaluate(e => e.hasAttribute('data-float'));
  assert.match(await page.locator('.hdr').evaluate(e => getComputedStyle(e, '::before').backdropFilter), /blur/, 'the built header really is frosted: the minifier drops the blur if a prefixed copy follows it');
  assert.equal(await float(), true); const tall = await height();
  await page.evaluate(() => scrollTo({ top: 0, behavior: 'instant' })); await page.waitForTimeout(600);
  assert.equal(await float(), false); assert.equal(await height(), tall);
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
  await skipFilm(page);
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
  const places = { hero: '.intro-art', carousel: '[data-pick]', wall: '#gods .art-card:nth-child(2) .art-card-frame', room: '.px-art' };
  for (const [name, selector] of Object.entries(places)) {
    if (name === 'hero') await page.evaluate(() => scrollTo({ top: 0, behavior: 'instant' }));
    else await show(page, name === 'carousel' ? '.bb-cylinder-stage' : selector);
    if (name === 'wall') await page.waitForTimeout(1800);
    if (name === 'carousel') await front();
    const y = await page.evaluate(() => scrollY);
    times[name] = await open(page, page.locator(selector).first(), name);
    assert.ok(times[name] <= limit, name + ' opened in ' + times[name] + ' ms');
    assert.ok(await page.locator('.gp .product-add').first().isEnabled());
    assert.match(await page.title(), / \| Baga Bay$/);
    assert.equal(await page.locator('.gv-dots [aria-current]').getAttribute('aria-label').then(t => /, 1 of 7$/.test(t)), true, 'opens in the first room');
    assert.ok(await noOverflow(page), 'no sideways page scroll');
    // The in-page Back button is deliberately hidden below 760px.
    if (name === 'room') await page.keyboard.press('Escape');
    else if (name === 'wall' || width < 760) await page.goBack();
    else await page.locator('button.gp-back').click();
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
  await open(page, page.locator('.gp .related-products .art-card-frame').first(), 'related');
  assert.notEqual(await page.locator('.gp h1').textContent(), firstTitle);
  assert.equal(await page.locator('.gp').evaluate(e => e.scrollTop), 0);
  await page.goBack();
  await page.waitForFunction(title => document.querySelector('.gp h1')?.textContent === title, firstTitle);
  await page.goForward();
  await page.waitForFunction(title => document.querySelector('.gp h1')?.textContent !== title, firstTitle);
  await page.waitForTimeout(300);
  if (width < 760) await page.keyboard.press('Escape');
  else await page.locator('button.gp-back').click();
  await page.locator('.gp').waitFor({ state: 'detached' });
  assert.equal(path(page), '/');
  return times;
}

/** Seven places, one canvas: the shop's own wall, rooms, a full turn, a close-up. */
async function checkViewer(page) {
  await page.goto(base + '/products/mahadev-shiva-meditation-canvas-wall-art');
  const gallery = page.locator('.gv[data-live]'), dots = page.locator('.gv-dots button');
  await gallery.waitFor();
  await page.waitForTimeout(2500);
  const at = () => page.locator('.gv-track').evaluate(t => { const p = t.scrollLeft / t.getBoundingClientRect().width, n = Math.round(p); return Math.abs(p - n) < .0015 ? n : p; });
  const pixels = async () => { const b = await gallery.boundingBox(); return page.screenshot({ clip: { x: b.x, y: b.y + 130, width: b.width, height: b.height - 130 } }); };
  let rest = await pixels();
  for (let i = 0; i < 8; i++) { await page.waitForTimeout(400); const now = await pixels(); if (await same(now, rest)) break; rest = now; } // photographs may still be arriving
  await page.waitForTimeout(900);
  assert.ok(await same(rest, await pixels()), 'nothing moves until someone touches it');
  assert.equal(await dots.count(), 7);

  // Buttons, keys and dragging all reach the next room and rest exactly on it.
  await page.getByRole('button', { name: 'Next view' }).click(); await page.waitForTimeout(1300);
  assert.equal(await at(), 1);
  await page.locator('.gv-track').focus(); await page.keyboard.press('ArrowLeft'); await page.waitForTimeout(1300);
  assert.equal(await at(), 0);
  const box = await gallery.boundingBox(), x = box.x + box.width * .7, y = box.y + box.height * .6;
  await page.mouse.move(x, y); await page.mouse.down(); await page.mouse.move(x - box.width * .4, y, { steps: 8 });
  const halfway = await at(); assert.ok(halfway > .2 && halfway < .6, 'the wall follows the hand: ' + halfway);
  await page.mouse.up(); await page.waitForTimeout(1000);
  assert.equal(await at(), 1);
  await dots.nth(1).focus(); await page.mouse.move(x, y); await page.mouse.wheel(0, 300); await page.waitForTimeout(700);
  assert.equal(await at(), 1, 'scrolling down does not move the gallery');
  assert.ok(await page.evaluate(() => Math.max(scrollY, document.querySelector('.gp').scrollTop)) > 100, 'scrolling down over the gallery scrolls the page');
  // Finish the wheel animation before resetting, so the 3D drag lands on the canvas.
  await page.waitForFunction(() => !document.documentElement.classList.contains('lenis-scrolling'));
  await page.evaluate(() => { scrollTo({ top: 0, behavior: 'instant' }); document.querySelector('.gp').scrollTop = 0; });

  // The turning canvas goes all the way round and comes back to the same picture.
  await dots.nth(3).click(); await page.waitForTimeout(1600);
  const turn = page.locator('.gv-turn'); await turn.waitFor();
  const before = await pixels(), tb = await turn.boundingBox(), tx = tb.x + tb.width / 2, ty = tb.y + tb.height / 2;
  await page.mouse.move(tx, ty); await page.mouse.down(); await page.mouse.move(tx + 110, ty + 10, { steps: 8 }); await page.waitForTimeout(300);
  assert.ok(!await same(before, await pixels()), 'dragging turns it');
  assert.equal(await at(), 3, 'turning does not swipe the gallery');
  await page.waitForTimeout(200); await page.mouse.up(); await page.waitForTimeout(1800);
  await turn.focus();
  const views = [];
  for (let i = 0; i <= 12; i++) { await page.keyboard.press('ArrowRight'); await page.waitForTimeout(800); views.push(await pixels()); }
  assert.ok(await same(views[0], views[12]), 'twelve steps of 30 degrees make a full turn');
  assert.ok(!await same(views[0], views[6]), 'half way round shows the back');
  await dots.nth(6).click(); await page.waitForTimeout(1600);
  assert.equal(await at(), 6);
  assert.ok(await page.getByRole('button', { name: 'Next view' }).isDisabled());
}

async function checkShopPage(page) {
  await page.goto(base + '/shop');
  const cards = page.locator('.art-card');
  await cards.first().waitFor();
  assert.equal(await cards.count(), ON_SALE);
  // Every row: one centre line for the artworks, one baseline for the names.
  const rows = await cards.evaluateAll(list => { const rows = {}; for (const card of list) { const c = card.getBoundingClientRect(), a = card.querySelector('.wc').getBoundingClientRect(), n = card.querySelector('h3').getBoundingClientRect(); (rows[Math.round(c.top)] ??= []).push([a.top + a.height / 2, n.top, a.left + a.width / 2 - c.left - c.width / 2]); } return Object.values(rows); });
  for (const row of rows) for (const [centre, name, off] of row) assert.ok(Math.abs(centre - row[0][0]) < 2 && Math.abs(name - row[0][1]) < 1 && Math.abs(off) < 2, 'aligned: ' + JSON.stringify(row));
  await cards.first().locator('.art-card-frame').click();
  const size = page.locator('.gp .product-sizes button:not([disabled])').last();
  await size.waitFor();
  await page.waitForFunction(() => !document.querySelector('.gp[data-arriving]'));
  await size.click();
  const day = new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Kolkata', day: 'numeric', month: 'long' }).format(Date.now() + 10 * 864e5);
  assert.ok((await page.locator('.gp-arrival').first().textContent()).includes('Estimated delivery: ' + day));
  await page.locator('.gp-buy .product-add').first().click();
  await bag(page).waitFor();
  assert.ok((await bag(page).innerText()).includes('Delivery · by ' + day));
  assert.doesNotMatch(await bag(page).locator('> div').evaluate(e => getComputedStyle(e).backgroundColor), /rgba\(.*, 0\)|transparent/, 'the cart is opaque');
  const cart = await readCart(page);
  assert.deepEqual([cart.length, cart[0].quantity], [1, 1]);
  // The cart is the checkout: delivery details and the pay button are on the same screen.
  await page.locator('#checkout-form input[name="name"]').waitFor();
  assert.ok(await page.locator('.co-pay').isVisible(), 'pay button on the first screen');
}

/** Collections, journal, policies and the empty wall: no sideways scroll, no broken images, links that stay in the app. */
async function checkPages(page) {
  for (const address of ['/collections/god-paintings', '/collections/seven-horses-paintings', '/collections/mandala-wall-art', '/collections/animal-and-bird-paintings', '/journal', '/journal/choosing-the-right-canvas-size', '/privacy-policy', '/terms-and-conditions', '/shipping-policy', '/refund-policy', '/contact-us', '/about-us', '/faq', '/nothing-here']) {
    await page.goto(base + address);
    await page.locator('.storefront-shell h1').waitFor();
    await page.waitForTimeout(350);
    assert.equal(await page.locator('.storefront-shell h1').count(), 1, address + ' has one h1');
    assert.ok(await noOverflow(page), address + ' fits the screen');
    await page.evaluate(() => document.querySelectorAll('img[loading=lazy]').forEach(i => { i.loading = 'eager'; }));
    await page.waitForFunction(() => [...document.images].every(i => i.complete));
    assert.deepEqual(await page.evaluate(() => [...document.images].filter(i => !i.naturalWidth && i.currentSrc).map(i => i.currentSrc)), [], address);
  }
  await page.goto(base + '/journal');
  await page.evaluate(() => { window.__same = true; });
  await page.locator('.journal-grid a').first().click();
  await page.locator('.reading-body h2').first().waitFor();
  assert.ok(await page.evaluate(() => window.__same), 'links move without a reload');
  await page.locator('.reading .art-card-frame').first().click();
  await page.locator('.gp[data-over] h1').waitFor();
  await page.goBack(); await page.locator('.gp').waitFor({ state: 'detached', timeout: 6000 });
  assert.match(path(page), /^\/journal\//);
}

/** Every product, size and finish: the price on the page is the price in the cart. */
async function checkPrices() {
  const open = () => browser.newPage({ viewport: { width: 1280, height: 900 }, reducedMotion: 'reduce' });
  const shop = await open();
  await shop.goto(base + '/shop');
  const links = await shop.locator('.art-card-frame').evaluateAll(list => [...new Set(list.map(a => a.getAttribute('href')))]);
  assert.equal(links.length, ON_SALE);
  await shop.close();
  let checked = 0;
  // A page has its own session storage and so its own cart: four can be filled side by side.
  await Promise.all(Array.from({ length: 4 }, async () => { const page = await open(); for (let link; (link = links.shift());) {
    await page.goto(base + link);
    await page.locator('.gp h1').waitFor();
    const title = await page.locator('.gp h1').textContent();
    const finishes = page.getByRole('group', { name: 'Finish' }).getByRole('button'), sizes = page.locator('.gp .product-sizes button'), colours = page.getByRole('group', { name: 'Frame colour' }).getByRole('button');
    for (let s = 0; s < await sizes.count(); s++) for (let f = 0; f < 3; f++) for (let c = 0; c < (f ? 3 : 1); c++) {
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
  } await page.close(); }));
  return checked;
}

/** A product opened over a page scrolls from its first moment, and nothing done to it moves the page behind. */
async function checkScroll(page) {
  await page.goto(base + '/shop');
  const { width, height } = page.viewportSize(), card = page.locator('.art-card-frame').nth(5);
  await card.scrollIntoViewIfNeeded(); await page.waitForTimeout(700);
  const behind = () => page.evaluate(() => Math.round(scrollY)), product = () => page.locator('.gp').evaluate(e => Math.round(e.scrollTop)), y = await behind();
  const wheel = async (left, top) => { await page.mouse.move(left, top); await page.mouse.wheel(0, 240); };
  await card.click();
  await page.locator('.gp[data-arriving]').waitFor();
  await wheel(width * .8, height * .6); await page.waitForTimeout(300);
  assert.ok(await product() > 100, 'scrolls while the canvas is still on its way: ' + await product());
  await page.waitForFunction(() => !document.querySelector('.gp[data-arriving]'), null, { timeout: 4000 });
  for (const bar of ['.promo-bar', '.hdr-mark']) {
    const from = await product(), box = await page.locator(bar).boundingBox();
    await wheel(box.x + Math.min(40, box.width / 2), box.y + box.height / 2); await page.waitForTimeout(700);
    assert.ok(await product() > from + 150, bar + ' scrolls the product: ' + from + ' to ' + await product());
  }
  assert.equal(await behind(), y, 'the page behind has not moved');
  await page.keyboard.press('Escape'); await page.locator('.gp').waitFor({ state: 'detached', timeout: 6000 });
  assert.equal(await behind(), y);
  assert.equal(await page.evaluate(() => document.documentElement.hasAttribute('data-held')), false);
  await wheel(width / 2, height * .6); await page.waitForTimeout(900);
  assert.ok(await behind() > y, 'and it scrolls again afterwards');
}

/** Adding to the bag packs the canvas: the page goes blank, the box drops into the bag, the cart opens, and the canvas is back on its wall. */
async function checkPacking(page) {
  await page.evaluate(() => sessionStorage.removeItem('bagabay_cart_v1')).catch(() => {}); // a fresh page has no storage yet
  await page.goto(base + '/products/hanuman-meditation-canvas-wall-art');
  await page.locator('.gv[data-live]').waitFor(); await page.waitForTimeout(2600);
  await page.getByRole('group', { name: 'Finish' }).getByRole('button', { name: 'Floater frame' }).click();
  await page.getByRole('group', { name: 'Frame colour' }).getByRole('button', { name: 'White' }).click(); await page.waitForTimeout(400);
  const add = page.locator('.gp-buy .product-add').first(), drawn = () => page.evaluate(() => document.querySelector('.gp-gl')?.parentElement?.className);
  const pack = async hurry => {
    const start = Date.now(); await add.click(); await page.locator('.pack canvas').waitFor({ state: 'attached', timeout: 3000 });
    if (hurry) { await page.waitForTimeout(500); await page.mouse.click(200, 300); }
    else { await page.waitForTimeout(700); assert.ok(Number(await page.locator('.pack').evaluate(e => getComputedStyle(e, '::before').opacity)) > .95, 'the page has gone blank'); assert.equal(await page.locator('.hdr-bag').evaluate(e => getComputedStyle(e).opacity), '1', 'the bag stays in sight'); }
    await bag(page).waitFor({ timeout: 9000 }); const ms = Date.now() - start;
    await page.locator('.pack').waitFor({ state: 'detached', timeout: 3000 });
    assert.equal(await drawn(), 'gp-layer', 'the canvas is back on its wall');
    return ms;
  };
  const full = await pack(false); assert.ok(full > 2600 && full < 6500, 'packed in ' + full + ' ms');
  assert.deepEqual((await readCart(page)).map(i => [i.size.split('-').slice(1).join('-'), i.quantity]), [['floater-white', 1]]);
  await page.keyboard.press('Escape'); await bag(page).waitFor({ state: 'detached' });
  const again = await pack(false); assert.ok(again < full, 'quicker the second time: ' + again);
  await page.keyboard.press('Escape'); await bag(page).waitFor({ state: 'detached' });
  const hurried = await pack(true); assert.ok(hurried < 2600, 'a tap finishes it: ' + hurried);
  assert.equal((await readCart(page))[0].quantity, 3);
  // Leaving in the middle of it neither loses the canvas nor leaves the blank wall behind.
  await page.keyboard.press('Escape'); await bag(page).waitFor({ state: 'detached' });
  await add.click(); await page.locator('.pack canvas').waitFor({ state: 'attached' }); await page.waitForTimeout(300);
  await page.evaluate(() => { history.pushState(null, '', '/shop'); dispatchEvent(new PopStateEvent('popstate')); });
  await page.locator('.pack').waitFor({ state: 'detached', timeout: 4000 });
  assert.equal((await readCart(page))[0].quantity, 4);
  // Someone on a slow line who is quicker than the box: the page clears at once, and the canvas is still packed.
  const slow = await page.context().browser().newPage({ viewport: page.viewportSize() });
  await slow.route(/\/packing[-.][^/]*$/, async route => { await new Promise(resolve => setTimeout(resolve, 1500)); await route.continue(); });
  await slow.goto(base + '/products/hanuman-meditation-canvas-wall-art'); await slow.locator('.gv[data-live]').waitFor();
  await slow.locator('.gp-buy .product-add').first().click(); await slow.waitForTimeout(550);
  assert.ok(Number(await slow.locator('.gp-info').evaluate(e => getComputedStyle(e).opacity)) < .05, 'the page clears at once');
  await slow.locator('.pack canvas').waitFor({ state: 'attached', timeout: 6000 }); await bag(slow).waitFor({ timeout: 9000 });
  await slow.waitForTimeout(600); assert.equal(await slow.locator('.gp-info').evaluate(e => getComputedStyle(e).opacity), '1', 'and comes back');
  assert.equal(await slow.locator('.storefront-shell').getAttribute('data-packing'), null, 'and leaves no trace');
  await slow.close();
  return [full, again, hurried];
}

/** Frames look like what they are on the wall: gold is golden, black is black, white is white, and a floater leaves a dark gap round the canvas. */
async function checkFrames() {
  const context = await browser.newContext({ viewport: { width: 1280, height: 800 }, deviceScaleFactor: 3, reducedMotion: 'reduce' }), page = await context.newPage();
  await page.goto(base + '/products/saraswati-veena-canvas-wall-art');
  await page.locator('.gv[data-live]').waitFor();
  await page.locator('.gp .product-sizes button', { hasText: '24 × 36' }).click();
  /** Average colour of a line above the canvas, so many centimetres from its edge. */
  const above = async cm => {
    const box = await page.locator('.gv-flat').first().boundingBox(), left = Math.round(box.x + box.width * .3), top = Math.floor(box.y - 20);
    const shot = (await page.screenshot({ clip: { x: left, y: top, width: Math.round(box.width * .4), height: 24 } })).toString('base64');
    return lens.evaluate(async ([shot, row]) => {
      const image = new Image(); image.src = 'data:image/png;base64,' + shot; await image.decode();
      const canvas = Object.assign(document.createElement('canvas'), { width: image.width, height: image.height }), pen = canvas.getContext('2d'); pen.drawImage(image, 0, 0);
      const line = pen.getImageData(0, Math.round(row), image.width, 1).data, sum = [0, 0, 0]; for (let i = 0; i < line.length; i++) if (i % 4 < 3) sum[i % 4] += line[i];
      return sum.map(v => Math.round(v / image.width));
    }, [shot, (box.y - cm * box.height / 91.44 - top) * 3]);
  };
  const looks = { Black: ([r, g, b]) => Math.max(r, g, b) < 60, Gold: ([r, g, b]) => r > 200 && g / r > .68 && g / r < .9 && b / r < .62, White: ([r, g, b]) => Math.min(r, g, b) > 205 && Math.max(r, g, b) - Math.min(r, g, b) < 16 };
  for (const [finish, face] of [['Box frame', .9], ['Floater frame', 1.5]]) for (const [colour, right] of Object.entries(looks)) {
    await page.getByRole('group', { name: 'Finish' }).getByRole('button', { name: finish }).click();
    await page.getByRole('group', { name: 'Frame colour' }).getByRole('button', { name: colour }).click();
    await page.waitForTimeout(500);
    const seen = await above(face); assert.ok(right(seen), colour + ' ' + finish + ' looks rgb(' + seen + ')');
    if (finish === 'Floater frame') { const gap = await above(.45); assert.ok(Math.max(...gap) < 40, 'the gap of the ' + colour + ' floater is dark: rgb(' + gap + ')'); }
  }
  await context.close();
  return 'frames: black, gold and white, with a gap round the floater';
}

/** The film in the middle of the home page: fetched only when someone comes near, runs only while it can be seen, and leads to the canvas it shows. */
async function checkVillaFilm() {
  const watch = async (options, prepare) => {
    const context = await browser.newContext(options), page = await context.newPage(), asked = [], errors = [];
    page.on('request', request => { const name = /\/assets\/film\/(.+)\.mp4$/.exec(request.url())?.[1]; if (name) asked.push(name); });
    page.on('pageerror', error => errors.push(error.message));
    await prepare?.(page);
    await page.goto(base + '/?intro=0'); await page.locator('.vf').waitFor({ state: 'attached' });
    const film = page.locator('.vf video');
    return { page, asked, errors, state: name => page.locator(`.vf[data-film-state="${name}"]`).waitFor({ timeout: 15000 }), time: () => film.evaluate(v => v.currentTime), picture: () => page.locator('.vf picture img').evaluate(i => i.currentSrc.split('/').pop()) };
  };
  await Promise.all([[1440, 900, 1, 'large'], [1536, 730, 1.25, 'large'], [1440, 900, 2, 'large'], [390, 844, 3, 'small']].map(async ([width, height, deviceScaleFactor, shape]) => {
    const { page, asked, errors, state, time, picture } = await watch({ viewport: { width, height }, deviceScaleFactor });
    await page.waitForTimeout(6000); // past the quiet moment in which the page prepares its 3D view
    assert.deepEqual(asked, [], 'nothing of the film is fetched at the top of the page');
    await show(page, '.vf-window'); await state('running');
    // Between Divine art and Zodiac, the whole picture, clear from edge to edge, never larger than its own pixels and never higher than the screen.
    const film = await page.evaluate(() => { const view = document.querySelector('.vf-window'), section = view.closest('.vf'), look = getComputedStyle(view), box = view.getBoundingClientRect(); return { before: section.previousElementSibling.id, after: section.nextElementSibling.id, look: [look.maskImage, look.opacity, look.filter, look.borderRadius].join(), width: box.width, height: box.height, over: [...view.children].filter(e => !e.matches('.vf-canvas, picture, video')).length }; });
    assert.deepEqual([film.before, film.after, film.look, film.over], ['divine', 'zodiac', 'none,1,none,0px', 0]);
    assert.ok(Math.abs(film.width / film.height - 16 / 9) < .01 && film.width * deviceScaleFactor <= 1921 && film.height <= height - 120 && film.width <= width, 'sharp and whole: ' + JSON.stringify(film));
    assert.match(asked[0], new RegExp('^villa-\\d+-' + shape + '(-av1)?$')); assert.match(await picture(), new RegExp('^villa-\\d+-' + shape + '-first\\.'));
    assert.ok(await page.locator('.vf video').evaluate(v => v.muted && v.loop && v.playsInline), 'silent, in its place, again and again');
    let at = await time(); await page.waitForFunction(from => { const now = document.querySelector('.vf video').currentTime; return now > from + .2 || now < from; }, at, { timeout: 15000 }); // it runs
    await page.getByRole('button', { name: 'Pause the film' }).click(); await state('resting');
    at = await time(); await page.waitForTimeout(400); assert.equal(await time(), at, 'the button holds it');
    await page.getByRole('button', { name: 'Play the film' }).click(); await state('running');
    // A tap on the film opens the canvas in it. The film waits behind it and goes on afterwards, in the same place.
    await show(page, '.vf-window'); const y = await page.evaluate(() => scrollY), box = await page.locator('.vf-window').boundingBox();
    await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
    await page.locator('.gp[data-arriving]').waitFor({ timeout: 5000 }); // the painting flies out of the film
    await page.locator('.gp[data-over] h1').waitFor(); assert.equal(await page.locator('.gp h1').textContent(), await page.locator('.vf h2').textContent()); await state('resting');
    await page.waitForFunction(() => !document.querySelector('.gp[data-arriving]')); await page.keyboard.press('Escape'); await page.locator('.gp').waitFor({ state: 'detached', timeout: 6000 });
    assert.ok(Math.abs(await page.evaluate(() => scrollY) - y) < 2); await state('running');
    await page.evaluate(() => scrollTo({ top: 0, behavior: 'instant' })); await state('resting');
    assert.ok(await noOverflow(page)); assert.deepEqual(errors, []); await page.context().close();
  }).concat([
    (async () => { // Less motion: a still picture of the room, and the film only for those who start it.
      const { page, asked, state, picture } = await watch({ viewport: { width: 390, height: 844 }, reducedMotion: 'reduce' });
      await show(page, '.vf-window'); await page.waitForTimeout(1500);
      assert.deepEqual(asked, []); assert.match(await picture(), /^villa-\d+-small-room\./); await state('waiting');
      await page.getByRole('button', { name: 'Play the film' }).click(); await state('running'); await page.context().close();
    })(),
    (async () => { // Without the film its first picture stays, without a button that does nothing.
      const { page, state } = await watch({ viewport: { width: 1280, height: 800 } }, page => page.route('**/assets/film/*.mp4', route => route.fulfill({ status: 404, body: '' })));
      await show(page, '.vf-window'); await state('broken');
      assert.equal(await page.locator('.vf-label button').count(), 0); assert.ok(await page.locator('.vf picture img').evaluate(i => i.naturalWidth > 0 && getComputedStyle(document.querySelector('.vf video')).opacity === '0')); await page.context().close();
    })(),
  ]));
  return 'the film: fetched when near, runs while seen, opens its canvas, stays a picture for less motion';
}

async function checkTracking(width) {
  const page = await browser.newPage({ viewport: { width, height: 700 }, reducedMotion: 'reduce' });
  const number = 'BB2612100001';
  let stage = 'ready_to_dispatch';
  await page.route('**/api/orders/lookup', async route => {
    const request = route.request(), body = request.postDataJSON();
    if (request.method() !== 'POST' || body.orderNumber !== number || body.contact !== 'buyer@example.test') {
      return route.fulfill({ status: 404, json: { error: 'No matching order found.' } });
    }
    return route.fulfill({ json: { orderNumber:number, status:stage, createdAt:'2026-12-20T04:00:00Z',
      totalInr:2450, gateway:'Prepaid', items:[{title:'Sample canvas',size:'20x30',quantity:1}],
      shipment:{carrier:'Courier',trackingNumber:'AWB0123456789012345678901234567890'} } });
  });
  await page.goto(base + '/contact-us#track-order');
  const dialog = page.getByRole('dialog', { name: /Order Tracking/ });
  await dialog.getByLabel('Order Number', { exact: true }).fill('#' + number);
  const contact = dialog.getByLabel('Checkout Email or Mobile Number');
  await contact.fill('wrong@example.test');
  await dialog.getByRole('button', { name: 'Check Order Status' }).click();
  await dialog.getByRole('alert').waitFor();
  await contact.fill('buyer@example.test');
  await dialog.getByRole('button', { name: 'Check Order Status' }).click();
  const current = dialog.locator('[aria-current="step"]');
  await current.filter({ hasText: 'Ready to dispatch' }).waitFor();
  assert.ok(!page.url().includes(number) && !page.url().includes('example.test'));
  assert.ok(await dialog.evaluate(d => [...d.querySelectorAll('section,ol')].every(e => e.scrollWidth <= e.clientWidth + 1)));
  stage = 'shipped';
  await dialog.getByRole('button', { name: 'Refresh status' }).click();
  await dialog.getByText('Your order is on the way!').waitFor();
  await dialog.getByRole('button', { name: 'Track another order' }).click();
  assert.equal(await contact.inputValue(), '');
  await page.keyboard.press('Escape');
  await dialog.waitFor({ state:'detached' });
  await page.getByRole('link', { name:'Track your order', exact:true }).click();
  await dialog.getByLabel('Order Number', { exact:true }).waitFor();
  await page.close();
  console.log('PASS tracking at ' + width);
}

try {
  for (const width of [320, 1280]) await checkTracking(width);
  for (const [width, height] of [[1280, 800], [1440, 900], [1920, 1080], [768, 1024], [390, 844], [320, 640]]) {
    const context = await browser.newContext({ viewport: { width, height }, reducedMotion: 'no-preference' });
    const page = await context.newPage();
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    await checkHero(page, width);
    await checkOrder(page, width);
    const times = await checkGallery(page, width, Number(process.env.OPEN_LIMIT ?? 4000));
    if (width === 1280 || width === 390) await checkViewer(page);
    await checkShopPage(page);
    await checkScroll(page);
    if (width === 1440 || width === 768) await checkPacking(page);
    await checkPages(page);
    assert.deepEqual(errors, []);
    console.log('PASS ' + width + 'x' + height + ': hero, carousel, openings ' + JSON.stringify(times) + ' ms, history, shop, pages');
    await context.close();
  }

  // Touch: sideways moves between rooms or turns the canvas, up and down always scrolls the page.
  const phone = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, deviceScaleFactor: 3 });
  const page = await phone.newPage();
  await page.goto(base + '/');
  await skipFilm(page);
  await show(page, '#gods .art-card-frame');
  await page.waitForTimeout(1500);
  await page.locator('#gods .art-card-frame').first().tap();
  await page.locator('.gp:not([data-arriving]) .gv[data-live]').waitFor({ timeout: 15000 });
  await page.waitForTimeout(600);
  const blocked = await page.evaluate(() => {
    const art = document.querySelector('.gp img');
    const cancel = (target, name) => !target.dispatchEvent(new Event(name, { bubbles: true, cancelable: true }));
    return [cancel(art, 'contextmenu'), cancel(art, 'dragstart'), cancel(document.body, 'copy'),
      !art.dispatchEvent(new KeyboardEvent('keydown', { key: 's', ctrlKey: true, bubbles: true, cancelable: true })),
      !art.dispatchEvent(new WheelEvent('wheel', { ctrlKey: true, bubbles: true, cancelable: true }))];
  });
  assert.ok(blocked.every(Boolean), 'storefront deters saving, copying and zooming');
  const touch = await phone.newCDPSession(page);
  const swipe = async (from, to) => {
    await touch.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [from] });
    for (let i = 1; i <= 8; i++) { await touch.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: from.x + (to.x - from.x) * i / 8, y: from.y + (to.y - from.y) * i / 8 }] }); await page.waitForTimeout(16); }
  };
  const end = () => touch.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  const scrolled = () => page.locator('.gp').evaluate(e => e.scrollTop);
  const place = () => page.locator('.gv-track').evaluate(t => t.scrollLeft / t.clientWidth);
  for (const next of [1, 2, 3]) {
    await swipe({ x: 320, y: 300 }, { x: 60, y: 306 }); await end();
    await page.waitForTimeout(1400);
    assert.ok(Math.abs(await place() - next) < .01, 'one swipe, one room: ' + await place());
  }
  assert.ok(await scrolled() < 3);
  await swipe({ x: 130, y: 300 }, { x: 250, y: 304 });
  assert.equal(await page.locator('.gv-turn[data-turning]').count(), 1, 'sideways drag turns the canvas');
  await end();
  assert.ok(Math.abs(await place() - 3) < .01 && await scrolled() < 3);
  // Use the same 260px swipe at both edges. A 198px drag only scrolls
  // 183px after touch slop, so it can snap back on a slow browser.
  for (const [from, to, next] of [[378, 118, 4], [60, 320, 3], [12, 272, 2], [320, 60, 3]]) {
    await swipe({ x: from, y: 300 }, { x: to, y: 304 }); await end(); await page.waitForTimeout(1400);
    assert.ok(Math.abs(await place() - next) < .01, 'from x ' + from + ' to room ' + next + ': ' + await place());
  }
  await swipe({ x: 200, y: 420 }, { x: 204, y: 180 }); await end();
  await page.waitForTimeout(600);
  assert.ok(await scrolled() > 100, 'vertical drag over the canvas scrolls to the details');
  // The compact bar appears once the main button has gone.
  await page.locator('.gp').evaluate(e => { e.scrollTop = e.scrollHeight; });
  await page.locator('.product-sticky-bar').waitFor({ state: 'visible' });
  await page.waitForTimeout(500);
  assert.ok(await page.locator('.product-sticky-bar').evaluate(e => e.getBoundingClientRect().bottom <= innerHeight + 1 && e.getBoundingClientRect().top < innerHeight - 40));
  await page.locator('.gp').evaluate(e => { e.scrollTop = 0; });
  // Buy now reaches the existing checkout, for this one item.
  await page.route('**/api/checkout/status', route => route.fulfill({ json: { enabled: true, mode: 'live' } }));
  await page.locator('.product-buy-now').click();
  await page.locator('#checkout-form').waitFor();
  const editing = await page.locator('#checkout-form input[name="name"]').evaluate(field =>
    ['copy', 'paste', 'contextmenu'].every(name => field.dispatchEvent(new Event(name, { bubbles: true, cancelable: true }))));
  assert.ok(editing, 'checkout fields keep their normal editing controls');
  // A thumb that moves at once scrolls the product that has just opened, also from the menu, and never the page behind it.
  await page.goto(base + '/shop');
  await page.locator('.art-card-frame').nth(4).scrollIntoViewIfNeeded(); await page.waitForTimeout(700);
  const y = await page.evaluate(() => scrollY);
  await page.locator('.art-card-frame').nth(4).tap();
  await page.locator('.gp[data-arriving]').waitFor();
  await swipe({ x: 200, y: 640 }, { x: 204, y: 380 }); await end(); await page.waitForTimeout(500);
  const first = await scrolled(); assert.ok(first > 100, 'a swipe right after opening scrolls: ' + first);
  await swipe({ x: 90, y: 74 }, { x: 92, y: 14 }); await end(); await page.waitForTimeout(300);
  assert.ok(await scrolled() > first + 30, 'a swipe that starts on the menu scrolls the product too');
  assert.equal(await page.evaluate(() => scrollY), y, 'the page behind has not moved');
  console.log('PASS touch: rooms, turn, scroll, sticky bar, buy now, scroll right after opening');
  await phone.close();

  // A slow phone still gets there in time.
  const slow = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 });
  const slowPage = await slow.newPage();
  await slowPage.goto(base + '/');
  await skipFilm(slowPage);
  await show(slowPage, '#gods .art-card-frame');
  await slowPage.waitForTimeout(1800);
  await (await slow.newCDPSession(slowPage)).send('Emulation.setCPUThrottlingRate', { rate: 6 });
  await slowPage.evaluate(() => { window.__frames = []; let last = performance.now(); const tick = now => { if (document.querySelector('.gp[data-arriving]')) window.__frames.push(now - last); last = now; requestAnimationFrame(tick); }; requestAnimationFrame(tick); });
  const ms = await open(slowPage, slowPage.locator('#gods .art-card-frame').first(), 'slow phone');
  const frames = (await slowPage.evaluate(() => window.__frames)).sort((x, y) => x - y);
  console.log('PASS slow phone (6x CPU throttle): ' + ms + ' ms, median frame ' + frames[frames.length >> 1].toFixed(1) + ' ms, 95th percentile ' + frames[Math.floor(frames.length * .95)].toFixed(1) + ' ms');
  await slow.close();

  // Without WebGL the same page works with the flat artwork.
  const plain = await browser.newPage({ viewport: { width: 1280, height: 800 } });
  await plain.addInitScript(() => { const get = HTMLCanvasElement.prototype.getContext; HTMLCanvasElement.prototype.getContext = function (type, ...rest) { return /webgl/.test(type) ? null : get.call(this, type, ...rest); }; });
  await plain.goto(base + '/');
  await skipFilm(plain);
  await show(plain, '#gods .art-card-frame');
  await plain.waitForTimeout(1500);
  await plain.locator('#gods .art-card-frame').first().click();
  await plain.locator('.gp:not([data-arriving]) .gv-flat').first().waitFor();
  await plain.waitForTimeout(600);
  assert.equal(await plain.locator('.gv-flat').first().evaluate(e => getComputedStyle(e).opacity), '1');
  await plain.goto(base + '/products/mahadev-shiva-meditation-canvas-wall-art');
  await plain.waitForTimeout(1500);
  const flat = () => plain.locator('.gv-flat').first().evaluate(e => ({ w: parseFloat(e.style.width), h: parseFloat(e.style.height), ratio: e.naturalWidth / e.naturalHeight }));
  const seen = [];
  for (const index of [0, 3]) { await plain.locator('.gp .product-sizes button').nth(index).click(); await plain.waitForTimeout(1300); seen.push(await flat()); }
  assert.ok(Math.abs(seen[1].h / seen[0].h - 3) < .05, '36 inches is three times 12 inches: ' + JSON.stringify(seen));
  for (const s of seen) assert.ok(Math.abs(s.w / s.h - s.ratio) < .01, 'never stretched');
  await plain.locator('.gv-dots button').nth(3).click(); await plain.waitForTimeout(1300);
  assert.ok(await plain.locator('.gv-still').first().evaluate(e => e.naturalWidth > 0), 'a photograph stands in for the 3D view');
  await plain.locator('.gp .product-add').first().click();
  await bag(plain).waitFor();
  console.log('PASS without WebGL');
  await plain.close();

  const calm = await browser.newPage({ viewport: { width: 390, height: 844 }, reducedMotion: 'reduce' });
  await calm.goto(base + '/');
  assert.equal(await calm.locator('.film').count(), 0);
  await show(calm, '#gods .art-card-frame');
  await calm.locator('#gods .art-card-frame').first().click();
  await calm.locator('.gp:not([data-arriving]) .product-add').first().waitFor({ timeout: 1500 });
  await calm.goBack();
  await calm.locator('.gp').waitFor({ state: 'detached', timeout: 1500 });
  console.log('PASS reduced motion: opens and closes at once');
  await calm.close();

  console.log('PASS ' + await checkPrices() + ' product options matched in the cart');
  console.log('PASS ' + await checkFrames());
  console.log('PASS ' + await checkVillaFilm());
} finally { await browser.close(); }
