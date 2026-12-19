// Run against a local production preview with Node 24+ and the same Playwright setup as homepage-browser.mjs.
// node --import ./checks/resolve-typescript.mjs checks/motion-browser.mjs
import assert from 'node:assert/strict';
import { INITIAL_PRODUCTS as products } from '../src/catalog/products.ts';

const { chromium } = await import(process.env.PLAYWRIGHT ?? 'playwright');
const base = process.env.BASE_URL || 'http://127.0.0.1:4173';
assert.ok(['localhost', '127.0.0.1'].includes(new URL(base).hostname), 'Use a local build');
const browser = await chromium.launch({ headless: true, channel: process.env.BROWSER_CHANNEL });
const errors = [];
const delay = ms => new Promise(resolve => setTimeout(resolve, ms));
const button = (page, name) => page.getByRole('button', { name, exact: true });
const shot = async (page, name) => {
  if (!process.env.SCREENSHOTS) return;
  await page.waitForTimeout(650);
  await page.screenshot({ path: process.env.SCREENSHOTS + '/' + name + '.png' });
};
const fits = async page => assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), 'No page overflow');
const orders = Array.from({ length: 82 }, (_, i) => {
  const p = products[i % 6], amount = 899 + 500 * (i % 9);
  return {
    id: 'o' + i, orderNumber: 'BB-' + (1382 - i), createdAt: new Date(Date.now() - Math.floor((i * 17) % 61) * 86400000).toISOString(),
    status: i < 2 ? 'pending' : i % 7 ? 'delivered' : 'in_production', totalInr: amount, paymentProvider: 'razorpay',
    source: ['Instagram', 'Direct', 'Instagram', 'Google', 'Direct', 'Facebook', 'Instagram'][i % 7], paymentStatus: 'paid',
    shippingAddress: { firstName: 'Demo', lastName: 'Buyer ' + (i + 1), city: 'Pune', province: ['Goa','Maharashtra','Kerala','Gujarat','Gujarat','Delhi','Maharashtra'][i % 7], email: i + '@example.test' },
    items: [{ title: p.title, productId: p.id, imageUrl: p.imageUrl, lineTotalInr: amount, quantity: 1, size: '24x36' }],
  };
});

async function makePage(width, height, calm = false) {
  const page = await browser.newPage({ viewport: { width, height }, isMobile: width < 600, hasTouch: width < 600, reducedMotion: calm ? 'reduce' : 'no-preference' });
  page.setDefaultTimeout(6500);
  page.on('pageerror', error => errors.push(error.message));
  const removed = [];
  await page.route('**/api/**', async route => {
    const request = route.request(), path = new URL(request.url()).pathname, send = json => route.fulfill({ json });
    if (path === '/api/products') return send({ products });
    if (path === '/api/admin/auth-status') return send({ authenticated: !!request.headers().authorization, needsBootstrap: false });
    if (path === '/api/admin/login') return send({ token: 'local-demo' });
    if (path === '/api/admin/dashboard') {
      await delay(350);
      return send({ orders, products, customers: [], notifications: [], metrics: { unreadNotifications: 0 } });
    }
    if (path === '/api/admin/integrations') {
      if (request.method() === 'PUT') await delay(650);
      return send({ editable: true, shipping: { enabled: false }, pixel: '123456', ga4: 'G-12345', metaEnabled: request.method() === 'PUT' });
    }
    if (request.method() === 'DELETE') { removed.push(path); return send({}); }
    return route.fulfill({ status: 404, json: {} });
  });
  return { page, removed };
}

async function login(page) {
  await page.goto(base + '/admin');
  await page.locator('#admin-password').fill('test-fixture');
  await button(page, 'Sign in').click();
  await page.locator('.bb-skeleton').waitFor();
  await page.locator('.bb-kpis button').first().waitFor();
  await page.locator('.bb-skeleton').waitFor({ state: 'hidden' });
  await fits(page);
}

async function desktop() {
  const { page, removed } = await makePage(1440, 960);
  await login(page);
  await shot(page, 'overview');
  await button(page, 'Notifications').click();
  await page.getByRole('dialog', { name: 'Notifications' }).waitFor();
  await page.keyboard.press('Escape');
  await button(page, 'Compare').click();
  assert.equal(await button(page, 'Compare').getAttribute('aria-pressed'), 'false');
  await page.keyboard.press('Control+k');
  await page.getByRole('searchbox').fill('studio');
  await button(page.locator('dialog'), 'Art studio').click();
  await shot(page, 'room');
  const slider = page.getByRole('slider', { name: 'Before and after' });
  await slider.press('Home');
  assert.equal(await slider.inputValue(), '0');
  await slider.press('End');
  assert.equal(await slider.inputValue(), '100');
  await page.locator('.room-strip button').nth(1).click();
  assert.match(await page.locator('.room-plane img').first().getAttribute('src'), /oak/);
  await button(page, 'Add to shortlist').click();
  await button(page, 'Shortlist (1)').click();
  assert.equal(await page.locator('.studio-list button').count(), 1);
  await button(page, 'Shortlist (1)').click();
  await button(page, 'Layers').click();
  await page.mouse.move(480, 460);
  await page.mouse.wheel(0, 680);
  await page.waitForFunction(() => document.querySelector('#studio-spread').value === '100');
  await shot(page, 'layers');
  await page.evaluate(() => scrollTo(0, 0));
  for (const mode of ['Dither', 'ASCII']) {
    await button(page, mode).click();
    await page.waitForFunction(() => document.querySelector('.studio-pixels canvas')?.width > 300);
    await page.waitForTimeout(1800);
    const canvas = page.locator('.studio-pixels canvas');
    const read = () => canvas.evaluate(el => el.toDataURL().length);
    const resting = await read();
    await shot(page, mode.toLowerCase());
    await button(page, 'Replay').click();
    await page.waitForTimeout(330);
    assert.notEqual(await read(), resting);
  }
  await button(page, 'Products').click();
  await page.getByRole('group', { name: 'Visibility' }).getByRole('button', { name: /^Draft/ }).click();
  await page.waitForTimeout(430);
  assert.ok(await page.locator('.adm-tabs').evaluate(el => Math.abs(el.querySelector('i').getBoundingClientRect().left - el.querySelector('[aria-pressed=true]').getBoundingClientRect().left) < 2));
  await page.locator('.adm-tabs button').first().click();
  const openRemove = async () => {
    await button(page, 'Remove ' + products[0].title).click();
    await page.locator('.bb-hold').waitFor();
  };
  await openRemove();
  const hold = page.locator('.bb-hold');
  await hold.click();
  assert.equal(removed.length, 0);
  await hold.hover();
  await page.mouse.down();
  await page.mouse.move(30, 30);
  await page.waitForTimeout(920);
  await page.mouse.up();
  assert.equal(removed.length, 0);
  await hold.click({ delay: 980 });
  await hold.waitFor({ state: 'hidden' });
  assert.equal(removed.length, 1);
  await openRemove();
  await hold.press('Enter');
  assert.equal(removed.length, 1);
  await hold.press('Enter');
  await hold.waitFor({ state: 'hidden' });
  assert.equal(removed.length, 2);
  await button(page, 'Integrations').click();
  await page.getByRole('switch', { name: 'Enable Meta Pixel' }).click();
  await button(page, 'Save changes').first().click();
  await page.locator('.adm-button[aria-busy=true]').first().waitFor();
  await page.locator('.adm-button[aria-busy=true]').first().waitFor({ state: 'hidden' });
  await page.close();
  console.log('PASS dashboard, studio, confirmation, busy state');
}

async function phone(calm) {
  const { page } = await makePage(calm ? 320 : 390, 844, calm);
  await login(page);
  if (!calm) await shot(page, 'phone-overview');
  await button(page, 'More').tap();
  await button(page, 'Art studio').tap();
  await fits(page);
  if (!calm) await shot(page, 'phone-studio');
  const split = page.getByRole('slider', { name: 'Before and after' });
  const box = await split.boundingBox();
  await split.tap({ position: { x: box.width * .8, y: box.height / 2 } });
  assert.ok(Number(await split.inputValue()) > 65);
  await button(page, 'Add to shortlist').tap();
  await button(page, 'Shortlist (1)').tap();
  assert.equal(await page.locator('.studio-list button').count(), 1);
  await page.evaluate(() => scrollTo(0, 0));
  await button(page, 'Layers').tap();
  await page.locator('#studio-spread').press('End');
  assert.equal(await page.locator('#studio-spread').inputValue(), '100');
  await fits(page);
  await button(page, 'ASCII').tap();
  await page.waitForFunction(() => document.querySelector('.studio-pixels canvas')?.width > 100);
  if (calm) assert.equal(await button(page,'Replay').count(), 0);
  await button(page, 'Open the menu').tap();
  await button(page, 'Products').tap();
  await fits(page);
  await button(page, 'Remove ' + products[0].title).tap();
  await page.locator('.bb-hold').tap();
  assert.equal(await page.locator('.bb-hold').count(), 1);
  await button(page, 'Keep it').tap();
  await page.goto(base + '/shop');
  await page.locator('.art-card-save').first().waitFor();
  await fits(page);
  await button(page, 'Search artworks').tap();
  await page.locator('#bagabay-search-input').fill('Shiva');
  await page.getByText(/Results \(/).first().waitFor();
  await fits(page);
  if (!calm) await shot(page, 'phone-search');
  await button(page, 'Close search').tap();
  const save = page.locator('.art-card-save').first();
  await save.tap();
  assert.equal(await save.getAttribute('aria-pressed'), 'true');
  assert.equal(await save.evaluate(el => el.getAnimations({subtree:true}).some(a => a.effect.getKeyframes().some(k => k.clipPath))), !calm);
  await page.reload();
  assert.equal(await save.getAttribute('aria-pressed'), 'true');
  await page.locator('.art-card-frame').first().tap();
  const detail = page.locator('.gp .wishlist-toggle');
  assert.equal(await detail.getAttribute('aria-pressed'), 'true');
  await detail.tap();
  assert.equal(await detail.getAttribute('aria-pressed'), 'false');
  await fits(page);
  await page.close();
  console.log('PASS phone menu, search, shortlist, saved state and detail' + (calm ? ' with reduced motion' : ''));
}

try {
  await desktop();
  await phone(false);
  await phone(true);
  assert.deepEqual(errors, []);
} catch (error) {
  console.error(errors);
  throw error;
} finally { await browser.close(); }
