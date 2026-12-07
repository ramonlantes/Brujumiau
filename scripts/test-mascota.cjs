const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const path = require('node:path');
const { chromium, devices } = require('playwright');

async function main() {
  const browser = await chromium.launch({ executablePath: '/usr/bin/chromium' });
  const errors = [];
  function record(page) {
    page.on('pageerror', error => errors.push(error.message));
    page.on('console', message => {
      if (message.type() === 'error') errors.push(message.text());
    });
  }
  try {
    const page = await browser.newPage({ viewport: { width: 900, height: 760 } });
    record(page);
    const origin = process.env.BRUJUMIAU_URL || 'http://localhost:3000';
    await page.goto(origin + '/mascota.html');
    const food = page.getByRole('button', { name: 'Ofrecer comida' });
    await food.click();
    assert.match(await page.getByRole('status').textContent(), /comida/);
    await page.getByRole('button', { name: 'Pausar' }).click();
    assert.equal(await food.isDisabled(), true);
    await page.getByRole('button', { name: 'Derecha' }).click();
    await page.reload();
    await page.getByRole('button', { name: 'Reanudar' }).click();
    assert.deepEqual(await page.evaluate(() => JSON.parse(localStorage.getItem('brujumiau-habitacion-v1'))),
      { paused: false, toyX: 455, observing: false });
    await page.getByRole('button', { name: 'Solo observar' }).click();
    assert.equal(await food.isVisible(), false);
    await page.reload();
    await page.getByRole('button', { name: 'Mostrar invitaciones' }).click();
    await food.click();
    await page.waitForFunction(() => document.getElementById('state').textContent.includes('cuenco'));
    if (process.env.BRUJUMIAU_SCREENSHOT) {
      await page.screenshot({ path: process.env.BRUJUMIAU_SCREENSHOT });
    }

    const mobile = await browser.newContext({
      ...devices['Pixel 7'], offline: true, reducedMotion: 'reduce'
    });
    const standalone = await mobile.newPage();
    record(standalone);
    const requests = [];
    standalone.on('request', request => {
      if (/^https?:/.test(request.url())) requests.push(request.url());
    });
    const html = await fs.readFile(path.join(__dirname, '../Brujumiau-mascota.html'), 'utf8');
    await standalone.setContent(html);
    await standalone.getByRole('button', { name: 'Reanudar' }).click();
    await standalone.getByRole('button', { name: 'Izquierda' }).click();
    await standalone.getByRole('button', { name: 'Jugar con el ovillo' }).click();
    assert.match(await standalone.getByRole('status').textContent(), /ovillo/);
    await standalone.getByRole('button', { name: 'Solo observar' }).click();
    assert.equal(await standalone.getByRole('button', { name: 'Ofrecer agua' }).isVisible(), false);
    await standalone.waitForFunction(() => document.getElementById('state').textContent.includes('juega'));
    await standalone.waitForFunction(() => document.getElementById('state').textContent.includes('mira a su alrededor'));
    await standalone.getByRole('button', { name: 'Mostrar invitaciones' }).click();
    await standalone.getByRole('button', { name: 'Ofrecer agua' }).click();
    assert.match(await standalone.getByRole('status').textContent(), /agua/);
    assert.deepEqual(requests, []);
    assert.deepEqual(errors, []);
    assert.ok(await standalone.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
    console.log('Mascota modular, pausa, cuencos y HTML autónomo móvil sin red verificados');
  } finally {
    await browser.close();
  }
}

main().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
