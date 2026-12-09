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
    await page.getByText('Tranquilo', { exact: true }).waitFor();
    assert.equal(await page.getByRole('progressbar').count(), 0);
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
    await page.getByText('Comiendo', { exact: true }).waitFor();
    if (process.env.BRUJUMIAU_SCREENSHOT) {
      await page.screenshot({ path: process.env.BRUJUMIAU_SCREENSHOT });
    }

    const mobile = await browser.newContext({
      ...devices['Pixel 7'], offline: true, reducedMotion: 'reduce'
    });
    const standalone = await mobile.newPage();
    record(standalone);
    await standalone.evaluate(() => {
      window.cuesPlayed = 0;
      const start = AudioBufferSourceNode.prototype.start;
      AudioBufferSourceNode.prototype.start = function (...args) {
        window.cuesPlayed++;
        return start.apply(this, args);
      };
    });
    const requests = [];
    standalone.on('request', request => {
      if (/^https?:/.test(request.url())) requests.push(request.url());
    });
    const html = await fs.readFile(path.join(__dirname, '../Brujumiau-mascota.html'), 'utf8');
    await standalone.setContent(html);
    await standalone.getByRole('button', { name: 'Reanudar' }).click();
    await standalone.getByRole('button', { name: 'Izquierda' }).click();
    await standalone.getByRole('button', { name: 'Lanzar el ovillo' }).click();
    assert.match(await standalone.getByRole('status').textContent(), /ovillo/);
    await standalone.getByRole('button', { name: 'Solo observar' }).click();
    assert.equal(await standalone.getByRole('button', { name: 'Ofrecer agua' }).isVisible(), false);
    await standalone.getByText('Entretenido', { exact: true }).waitFor();
    await standalone.waitForFunction(() => document.getElementById('state').textContent.includes('mira a su alrededor'));
    assert.equal(await standalone.evaluate(() => window.cuesPlayed), 0);
    await standalone.getByRole('button', { name: 'Activar sonido' }).click();
    await standalone.getByRole('button', { name: 'Silenciar' }).waitFor();
    await standalone.getByRole('button', { name: 'Mostrar invitaciones' }).click();
    await standalone.getByRole('button', { name: 'Ofrecer agua' }).click();
    assert.match(await standalone.getByRole('status').textContent(), /agua/);
    await standalone.waitForFunction(() => window.cuesPlayed === 1);
    await standalone.getByRole('button', { name: 'Silenciar' }).click();
    await standalone.getByRole('button', { name: 'Activar sonido' }).waitFor();
    await standalone.getByRole('button', { name: 'Preguntas tranquilas' }).click();
    const quiz = standalone.getByRole('dialog');
    await quiz.getByRole('button', { name: '17', exact: true }).click();
    assert.match(await quiz.getByRole('status').textContent(), /19/);
    await quiz.getByRole('button', { name: 'Siguiente pregunta' }).click();
    await quiz.getByRole('button', { name: 'Flores', exact: true }).click();
    await quiz.getByRole('button', { name: 'Siguiente pregunta' }).click();
    await quiz.getByRole('button', { name: 'La raíz', exact: true }).click();
    await quiz.getByRole('button', { name: 'Volver a la habitación' }).click();
    assert.equal(await quiz.isVisible(), false);
    assert.deepEqual(requests, []);
    const installed = await browser.newContext({ ...devices['Pixel 7'] });
    const room = await installed.newPage();
    record(room);
    await room.goto(origin + '/mascota.html');
    const peak = await room.evaluate(async () => {
      const { makeSong } = await import(new URL('./src/mascota-audio.mjs', location.href));
      const context = new OfflineAudioContext(1, 144000, 48000);
      const source = context.createBufferSource();
      source.buffer = makeSong(context);
      source.connect(context.destination);
      source.start();
      const rendered = await context.startRendering();
      return rendered.getChannelData(0).reduce((max, value) => Math.max(max, Math.abs(value)), 0);
    });
    assert.ok(peak > 0.06 && peak < 0.2);
    await room.waitForFunction(() => Boolean(navigator.serviceWorker?.controller));
    const manifest = await room.evaluate(async () => {
      const link = document.querySelector('link[rel=manifest]');
      return (await fetch(link.href)).json();
    });
    assert.equal(manifest.display, 'standalone');
    assert.equal(manifest.start_url, './mascota.html');
    assert.equal(manifest.icons.length, 2);
    await room.getByRole('button', { name: 'Centro' }).click();
    await installed.setOffline(true);
    const offline = await room.goto(origin + '/mascota.html?desde=pantalla-de-inicio');
    assert.ok(offline.fromServiceWorker());
    assert.match(await room.locator('#state').textContent(), /Preparando|alrededor/);
    await room.getByRole('button', { name: 'Saludar' }).click();
    await room.getByText('Atento', { exact: true }).waitFor();
    if (process.env.BRUJUMIAU_GREETING_SCREENSHOT) {
      await room.waitForTimeout(700);
      await room.screenshot({ path: process.env.BRUJUMIAU_GREETING_SCREENSHOT });
    }
    await room.getByText('Tranquilo', { exact: true }).waitFor();
    await room.getByRole('button', { name: 'Lanzar el ovillo' }).click();
    assert.match(await room.getByRole('status').textContent(), /irá a buscarlo/);
    await room.getByText('Brujumiau sigue el ovillo con la mirada.', { exact: true }).waitFor();
    await room.getByText('Entretenido', { exact: true }).waitFor();
    await room.getByText('Tranquilo', { exact: true }).waitFor();
    await room.getByRole('button', { name: 'Mirar la ventana' }).click();
    await room.getByText('Brujumiau mira por la ventana.', { exact: true }).waitFor();
    await room.getByRole('button', { name: 'Saludar' }).click();
    assert.match(await room.getByRole('status').textContent(), /seguir mirando/);
    assert.equal(await room.getByRole('link', { name: 'Laboratorio' }).isVisible(), false);
    assert.deepEqual(errors, []);
    assert.ok(await standalone.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
    console.log('Mascota modular, HTML autónomo y reapertura de la habitación desde la caché sin red verificados');
  } finally {
    await browser.close();
  }
}

main().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
