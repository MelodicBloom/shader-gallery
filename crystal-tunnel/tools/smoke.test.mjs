import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import { test } from 'node:test';
import { chromium } from 'playwright';

const entry = new URL('../index.html', import.meta.url);
const browserOptions = {
  executablePath: process.env.CHROMIUM_PATH || undefined,
  args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'],
};

async function openStudy(browser, address, contextOptions) {
  const page = await browser.newPage({
    viewport: { width: 240, height: 180 },
    reducedMotion: 'reduce',
    ...contextOptions,
  });
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.addInitScript(() => {
    window.renderProbe = { draws: 0, mips: 0, allocations: 0, errors: [] };
    const prototype = WebGL2RenderingContext.prototype;
    for (const [method, counter] of [
      ['drawArrays', 'draws'], ['generateMipmap', 'mips'], ['texStorage2D', 'allocations'],
    ]) {
      const original = prototype[method];
      prototype[method] = function (...args) {
        const result = original.apply(this, args);
        window.renderProbe[counter]++;
        const error = this.getError();
        if (error !== this.NO_ERROR) window.renderProbe.errors.push([method, error]);
        return result;
      };
    }
  });
  await page.goto(address);
  await page.waitForFunction(() => window.renderProbe.draws >= 2 || document.querySelector('#err').textContent);
  assert.equal(await page.locator('#err').textContent(), '');
  return { page, errors };
}

async function probe(page) {
  return page.evaluate(() => ({
    ...window.renderProbe,
    dimensions: [document.querySelector('canvas').width, document.querySelector('canvas').height],
  }));
}

test('generated page renders all quality presets and draws on demand', { timeout: 120_000 }, async () => {
  const html = await readFile(entry);
  const server = createServer((_request, response) => {
    response.writeHead(200, { 'content-type': 'text/html; charset=utf-8' }).end(html);
  });
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  let browser;
  try {
    browser = await chromium.launch(browserOptions);
    const address = `http://127.0.0.1:${server.address().port}/?q=invalid`;
    const { page, errors } = await openStudy(browser, address, { hasTouch: true, isMobile: true, deviceScaleFactor: 3 });
    assert.equal(await page.locator('#q').inputValue(), 'mobile');
    assert.equal(await page.locator('#play').textContent(), 'play');
    const initial = await probe(page);
    assert.deepEqual(initial, { draws: 2, mips: 1, allocations: 1, errors: [], dimensions: [168, 125] });
    await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
    assert.deepEqual(await probe(page), initial, 'paused pages must not render continuously');

    await page.locator('#scrub').evaluate(input => {
      input.value = '12.5';
      input.dispatchEvent(new Event('input', { bubbles: true }));
    });
    await page.waitForFunction(() => document.querySelector('#tt').textContent === '12.50 s');
    assert.deepEqual(await probe(page), { ...initial, draws: 4, mips: 2 });

    for (const [quality, dimensions] of [['low', [240, 180]], ['high', [480, 360]], ['mobile', initial.dimensions]]) {
      const before = await probe(page);
      await page.locator('#q').selectOption(quality);
      await page.waitForFunction(draws => window.renderProbe.draws > draws, before.draws);
      assert.deepEqual(await probe(page), {
        draws: before.draws + 2, mips: before.mips + 1, allocations: before.allocations + 1, errors: [], dimensions,
      });
    }

    // Use the least expensive variant for the playback and suspension checks.
    await page.locator('#play').evaluate(button => button.click());
    await page.waitForFunction(() => document.querySelector('#tt').textContent !== '12.50 s');
    await page.evaluate(() => {
      Object.defineProperty(document, 'hidden', { configurable: true, value: true });
      document.dispatchEvent(new Event('visibilitychange'));
    });
    const hidden = await probe(page);
    await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
    assert.deepEqual(await probe(page), hidden);
    await page.evaluate(() => {
      delete document.hidden;
      document.dispatchEvent(new Event('visibilitychange'));
    });
    await page.waitForFunction(draws => window.renderProbe.draws > draws, hidden.draws);
    assert.deepEqual(errors, []);
  } finally {
    await browser?.close();
    await new Promise(resolve => server.close(resolve));
  }
});
