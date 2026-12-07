const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const path = require('node:path');
const { chromium, devices } = require('playwright');

const root = path.resolve(__dirname, '..');
const framesRoot = process.env.BRUJUMIAU_FRAMES || '/tmp/brujumiau-v05-capture';
const origin = process.env.BRUJUMIAU_URL || 'http://localhost:3000';
const runCases = ['left', 'right', 'rise', 'halt', 'halt-sit', 'turn', 'eat', 'drink', 'auto', 'walk', 'head', 'blink'];
const read = file => fs.readFile(path.join(root, file), 'utf8');

async function seek(page, value, capture = false) {
  return page.evaluate(({ value, capture }) => {
    const slider = document.querySelector('#scrub');
    slider.value = value;
    slider.dispatchEvent(new Event('input'));
    if (capture) return document.querySelector('canvas').toDataURL('image/png').split(',')[1];
  }, { value, capture });
}

async function verify(page) {
  const toggle = page.locator('#toggle');
  await toggle.waitFor();
  await page.waitForFunction(() => !document.querySelector('#toggle').disabled);
  for (const clip of runCases) {
    await page.locator(`[data-clip="${clip}"]`).click();
    await seek(page, 600);
    assert.ok((await page.locator('#phase').textContent()).trim());
  }
  await page.locator('[data-clip="right"]').click();
  await seek(page, 400);
  const a = await seek(page, 400, true);
  await page.locator('#rig-version').selectOption('old');
  assert.equal(await page.locator('#scrub').inputValue(), '400');
  assert.notEqual(await seek(page, 400, true), a);
  await page.locator('#rig-version').selectOption('new');
  assert.equal(await seek(page, 400, true), a);
  for (const [clip, position] of [['eat', 530], ['drink', 530], ['head', 400], ['blink', 350]]) {
    await page.locator(`[data-clip="${clip}"]`).click();
    const frame = await seek(page, position, true);
    await page.locator('#rig-version').selectOption('old');
    assert.equal(await seek(page, position, true), frame);
    await page.locator('#rig-version').selectOption('new');
  }
  await page.locator('[data-clip="right"]').click();
  await page.locator('#restart').click();
  await page.locator('#speed').fill('0.5');
  assert.match(await page.locator('#speedLabel').textContent(), /0,5/);
  await toggle.click();
  await page.waitForFunction(() => Number(document.querySelector('#scrub').value) > 5);
  await toggle.click();
  assert.equal(await toggle.textContent(), 'Reproducir');
  await page.locator('#restart').click();
  assert.equal(await page.locator('#scrub').inputValue(), '0');
  await page.locator('#review').selectOption('revise');
  const download = page.waitForEvent('download');
  await page.locator('#export').click();
  assert.equal((await download).suggestedFilename(), 'Brujumiau-evaluacion.txt');
  assert.match(await page.locator('#reviewCount').textContent(), /^1 de/);
}

async function capture(page) {
  const clips = ['right', 'rise', 'turn', 'eat', 'drink', 'halt-sit'];
  const selected = process.argv.find(arg => arg.startsWith('--clip='))?.slice(7);
  if (selected) assert.ok(clips.includes(selected), 'Clip de captura desconocido');
  for (const clip of selected ? [selected] : clips) {
    const directory = path.join(framesRoot, clip);
    await fs.mkdir(directory, { recursive: true });
    await page.locator(`[data-clip="${clip}"]`).click();
    const text = await page.locator('#time').textContent();
    const duration = Number(text.split(' / ')[1].replace(',', '.').split(' ')[0]);
    const count = Math.ceil(duration * 20);
    for (let frame = 0; frame < count; frame++) {
      const png = await seek(page, Math.round(1000 * frame / (count - 1)), true);
      await fs.writeFile(path.join(directory, String(frame).padStart(4, '0') + '.png'),
        Buffer.from(png, 'base64'));
    }
    console.log(`Captura ${clip}: ${count} fotogramas`);
  }
}

async function main() {
  const browser = await chromium.launch({
    executablePath: process.env.BRUJUMIAU_CHROMIUM || '/usr/bin/chromium',
    args: process.env.BRUJUMIAU_WEBGL ? ['--use-angle=swiftshader'] : ['--disable-webgl']
  });
  const errors = [];
  function record(page) {
    page.on('pageerror', error => errors.push(error.message));
    page.on('console', message => {
      if (message.type() === 'error') errors.push(message.text());
    });
  }
  try {
    const modular = await browser.newPage();
    record(modular);
    await modular.goto(origin);
    await verify(modular);
    if (process.env.BRUJUMIAU_WEBGL) assert.match(await modular.locator('#engine').textContent(), /WebGL/);

    const mobile = await browser.newContext({ ...devices['Pixel 7'], offline: true });
    const standalone = await mobile.newPage();
    const requests = [];
    standalone.on('request', request => {
      if (/^https?:/.test(request.url())) requests.push(request.url());
    });
    record(standalone);
    await standalone.setContent(await read('Brujumiau-v05.html'));
    await verify(standalone);
    assert.deepEqual(requests, []);
    assert.ok(await standalone.evaluate(() => document.documentElement.scrollWidth <= innerWidth));

    const old = await mobile.newPage();
    record(old);
    await old.setContent(await read('Brujumiau-v03.html'));
    await old.waitForFunction(() => !document.querySelector('#toggle').disabled);
    await old.locator('[data-clip="walk"]').click();
    await seek(old, 500);
    assert.deepEqual(errors, []);
    console.log('Versión modular, HTML autónomo sin red (Pixel 7 emulado) y copia v0.3 verificados');
    if (!process.argv.includes('--verify-only')) await capture(modular);
    assert.deepEqual(errors, []);
  } finally {
    await browser.close();
  }
}

main().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
