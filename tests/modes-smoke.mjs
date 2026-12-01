import assert from 'node:assert/strict';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

const { chromium } = await import(process.env.WWTR_PLAYWRIGHT_MODULE
  ? pathToFileURL(resolve(process.env.WWTR_PLAYWRIGHT_MODULE)).href : 'playwright');
const base = process.env.WWTR_SMOKE_URL || pathToFileURL(resolve('release/who-writes-the-rules.html')).href;
const withQuery = query => base.replace(/(#.*)?$/, m => query + (m || ''));
const browser = await chromium.launch({ executablePath: process.env.WWTR_BROWSER_PATH || undefined });

try {
  const context = await browser.newContext({ viewport: { width: 1920, height: 1080 }, reducedMotion: 'reduce', offline: base.startsWith('file:') });
  const page = await context.newPage();
  page.setDefaultTimeout(8000);
  const button = name => page.getByRole('button', { name, exact: true });
  const seatRadio = id => page.locator(`input[type="radio"][value="${id}"]`);

  // China-only mode, opened from the address.
  await page.goto(withQuery('?mode=china&layout=stage'));
  await page.getByRole('heading', { name: 'Who Writes the Rules for AI?', exact: true }).waitFor();
  await page.waitForFunction(() => document.querySelector('input[type="radio"][value="china"]')?.checked === true);
  assert.equal(await seatRadio('us').isDisabled(), true);
  assert.equal(await seatRadio('eu').isDisabled(), true);
  assert.equal(await button('Start as China').count(), 0);
  assert.equal(await button('Take the China seat').isEnabled(), true);
  // The mode can be switched back without reloading.
  await page.getByLabel('Any seat', { exact: false }).check();
  assert.equal(await seatRadio('us').isDisabled(), false);
  await page.getByLabel('China only', { exact: false }).check();
  assert.equal(await seatRadio('us').isDisabled(), true);

  // Play into the negotiation on the big-screen layout.
  await button('Take the China seat').click();
  assert.equal(await button('Choose another seat').count(), 0);
  await button('Proceed to the summit').click();
  await button('Convene').click();
  await button('Enter the room').click();
  await page.getByRole('heading', { name: 'Negotiating the text', exact: true }).waitFor();
  assert.equal(await page.evaluate(() => document.documentElement.dataset.layout), 'stage');
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth));
  const stageWidth = await page.locator('.neg__grid').evaluate(el => el.getBoundingClientRect().width);
  assert.ok(stageWidth > 1500, `big-screen layout should use the width, got ${stageWidth}`);

  // Every delegation at the table answers one statement.
  await button('Propose clause').click();
  await page.locator('[data-template="jailbreak_rate"]').click();
  await button('Table clause').click();
  await page.getByLabel('Your statement').fill('We propose mutual recognition using a common test protocol.');
  await button('Send statement').click();
  await page.getByText('1 of 5 rounds complete', { exact: true }).waitFor();
  const replies = await page.locator('.neg__transcript > li.summit-message:not(.summit-message--chair):not(.neg-msg--you)').count();
  assert.equal(replies, 6, `all six other delegations should reply, got ${replies}`);

  // The layout switch works both ways, and standard is the compact workspace.
  await page.getByRole('button', { name: 'Standard', exact: true }).click();
  assert.equal(await page.evaluate(() => document.documentElement.dataset.layout), 'standard');
  const compactWidth = await page.locator('.neg__grid').evaluate(el => el.getBoundingClientRect().width);
  assert.ok(compactWidth < stageWidth, 'standard layout should be narrower than big screen');
  await page.getByRole('button', { name: 'Big screen', exact: true }).click();
  assert.equal(await page.evaluate(() => document.documentElement.dataset.layout), 'stage');
  console.log('Passed modes smoke:', base);
} finally {
  await browser.close();
}
