import { setupQuestions } from './mascota-preguntas.mjs';
import { roomAudio } from './mascota-audio.mjs';
import { loadRoom, saveRoom } from './mascota-preferencias.mjs';
import { Mascota, bowls } from './mascota-estado.mjs';
import { drawRig, drawCharacterTurn, makeWalkingRig, SCALE, FLOOR, GROUND } from './rig.mjs';

const canvas = document.getElementById('room');
const ctx = canvas.getContext('2d');
const status = document.getElementById('state');
const mood = document.getElementById('mood');
const reply = document.getElementById('reply');
const pause = document.getElementById('pause');
const audioButton = document.getElementById('sound');
const observe = document.getElementById('observe');
const interactions = document.getElementById('interactions');
const actions = [...document.querySelectorAll('[data-invite], [data-toss]')];
const names = ['sleep', ...Array.from({ length: 6 }, (_, index) => 'feed-' + index),
  'pose-stand-side', 'pose-stand-quarter', 'pose-stand-front'];
const placements = [...document.querySelectorAll('[data-place]')];
const storage = () => window.localStorage;
const initial = loadRoom(storage, matchMedia('(prefers-reduced-motion: reduce)').matches);
const pet = new Mascota({ toyX: initial.toyX });
const stateText = {
  idle: ['Tranquilo', 'Brujumiau mira a su alrededor.'],
  walking: ['Curioso', 'Brujumiau pasea por la habitación.'],
  'following-throw': ['Atento', 'Brujumiau sigue el ovillo con la mirada.'],
  singing: ['Contento', 'Brujumiau canta: miau, miau.'],
  greeting: ['Atento', 'Brujumiau te ha visto.'],
  watching: ['Curioso', 'Brujumiau mira por la ventana.'],
  playing: ['Entretenido', 'Brujumiau juega con el ovillo.'],
  resting: ['Descansando', 'Brujumiau duerme.'],
  food: ['Comiendo', 'Brujumiau está en el cuenco de comida.'],
  water: ['Bebiendo', 'Brujumiau está en el cuenco de agua.']
};

function oval(context, x, y, rx, ry, fill) {
  context.beginPath();
  context.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
  context.fillStyle = fill;
  context.fill();
}

function rounded(context, x, y, width, height, radius, fill) {
  context.beginPath();
  context.roundRect(x, y, width, height, radius);
  context.fillStyle = fill;
  context.fill();
}

function makeRoom() {
  const room = document.createElement('canvas');
  room.width = canvas.width;
  room.height = canvas.height;
  const g = room.getContext('2d');
  const wall = g.createLinearGradient(0, 0, 0, 277);
  wall.addColorStop(0, '#f8ead2');
  wall.addColorStop(1, '#e8d0b1');
  g.fillStyle = wall;
  g.fillRect(0, 0, 700, 277);
  g.fillStyle = '#c99f76';
  g.fillRect(0, 260, 700, 10);
  g.fillStyle = '#e2bd91';
  g.fillRect(0, 270, 700, 160);
  g.strokeStyle = '#ad7a5030';
  for (const y of [286, 310, 343, 385]) {
    g.beginPath();
    g.moveTo(0, y);
    g.lineTo(700, y);
    g.stroke();
  }

  rounded(g, 246, 30, 207, 165, 16, '#ae825d');
  g.save();
  g.beginPath();
  g.roundRect(253, 37, 193, 149, 10);
  g.clip();
  g.fillStyle = '#c5dcd5';
  g.fillRect(252, 36, 196, 151);
  oval(g, 399, 79, 24, 24, '#f6df9e');
  oval(g, 289, 179, 111, 58, '#a3b99a');
  oval(g, 407, 188, 120, 63, '#91ab91');
  oval(g, 348, 194, 180, 39, '#788f76');
  g.restore();
  g.fillStyle = '#ad825d';
  g.fillRect(346, 37, 7, 149);
  g.fillRect(253, 104, 193, 6);
  rounded(g, 237, 185, 225, 11, 5, '#a67450');

  oval(g, 350, 347, 168, 48, '#ab7f5a27');
  oval(g, 350, 345, 160, 45, '#a8ab8e');
  oval(g, 350, 343, 149, 40, '#b9bca1');
  rounded(g, 30, 228, 70, 32, 12, '#a8ad90');
  rounded(g, 38, 222, 54, 15, 7, '#c5c6a9');
  return room;
}

function drawBowl(x, water, front) {
  const y = 316;
  if (!front) {
    oval(ctx, x, y + 13, 36, 8, '#67493222');
    oval(ctx, x, y, 33, 12, water ? '#669fa0' : '#c08454');
    oval(ctx, x, y, 26, 8, water ? '#bde0db' : '#795034');
    if (!water) {
      for (let i = 0; i < 10; i++) {
        oval(ctx, x + (i % 5 - 2) * 8, y + (i < 5 ? -3 : 3), 3, 2.5, '#d6a165');
      }
    }
    return;
  }
  ctx.beginPath();
  ctx.moveTo(x - 33, y);
  ctx.quadraticCurveTo(x - 30, y + 23, x, y + 23);
  ctx.quadraticCurveTo(x + 30, y + 23, x + 33, y);
  ctx.quadraticCurveTo(x, y + 15, x - 33, y);
  ctx.fillStyle = water ? '#578c91' : '#bd814d';
  ctx.fill();
}

function drawToy(toy) {
  oval(ctx, toy.x, 332, 19, 5, '#62402025');
  ctx.save();
  ctx.translate(toy.x, 316 - (toy.height || 0));
  ctx.rotate(toy.angle);
  oval(ctx, 0, 0, 16, 16, '#a46073');
  ctx.strokeStyle = '#e5abba';
  ctx.lineWidth = 1.6;
  for (const tilt of [-0.75, 0, 0.75]) {
    ctx.beginPath();
    ctx.ellipse(0, 0, 7, 14, tilt, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.restore();
}

function drawCat(images, rig, { pose, sprite, lap }) {
  oval(ctx, pose.x, FLOOR + 1, sprite === 'sleep' ? 100 : 119, 11, '#62402025');
  if (!sprite) {
    if (pose.turn) drawCharacterTurn(ctx, images, rig, pose);
    else drawRig(ctx, rig, pose);
    return;
  }
  const image = images[sprite];
  ctx.save();
  ctx.translate(pose.x, FLOOR);
  ctx.scale(pose.facing * SCALE, SCALE);
  if (sprite === 'sleep') {
    ctx.drawImage(image, -image.width / 2, -image.height);
  } else {
    ctx.drawImage(image, -image.width / 2, -GROUND);
    if (lap) oval(ctx, 184, 285 - GROUND + lap * 5, 4, 3 + lap * 4, '#d57c83');
  }
  ctx.restore();
}

function setupInstallation() {
  const labLink = document.getElementById('lab-link');
  if (typeof EMBEDDED !== 'undefined') {
    labLink.hidden = true;
    return;
  }

  const showLab = () => { labLink.hidden = !navigator.onLine; };
  showLab();
  window.addEventListener('online', showLab);
  window.addEventListener('offline', showLab);

  if (!('serviceWorker' in navigator) || !isSecureContext) return;
  const install = document.getElementById('install');
  let promptEvent;
  window.addEventListener('beforeinstallprompt', event => {
    event.preventDefault();
    promptEvent = event;
    install.hidden = false;
  });
  install.addEventListener('click', async () => {
    const request = promptEvent;
    promptEvent = undefined;
    install.hidden = true;
    if (request) await request.prompt();
  });
  window.addEventListener('appinstalled', () => {
    promptEvent = undefined;
    install.hidden = true;
  });
  navigator.serviceWorker.register('./mascota-sw.js').catch(() => {
    // The room still works online if service workers are disabled.
  });
}

setupInstallation();

async function start() {
  const images = Object.fromEntries(await Promise.all(names.map(async name => {
    const image = new Image();
    const path = name.startsWith('pose-') ? 'assets/character/extracted/' + name + '.png' :
      'assets/' + name + '.webp';
    image.src = (typeof EMBEDDED !== 'undefined' && EMBEDDED[name]) || path;
    await image.decode();
    return [name, image];
  })));
  const rig = makeWalkingRig(images['feed-0']);
  const room = makeRoom();
  const AudioContext = window.AudioContext || window.webkitAudioContext;
  const audio = AudioContext ? roomAudio(AudioContext) : null;
  let paused = initial.paused;
  let observing = initial.observing;
  let previous = null;
  let lastKind;
  let needsDraw = true;

  const isAudible = () => !paused && !document.hidden;
  if (audio) {
    audioButton.hidden = false;
    audioButton.addEventListener('click', async () => {
      audioButton.disabled = true;
      try {
        await audio.toggle(isAudible);
        audioButton.textContent = audio.enabled ? 'Silenciar' : 'Activar sonido';
      } catch {
        reply.textContent = 'El navegador no pudo activar el sonido.';
      } finally {
        audioButton.disabled = false;
      }
    });
  }

  function setPause(value) {
    paused = value;
    audio?.setAudible(isAudible());
    previous = null;
    pause.textContent = paused ? 'Reanudar' : 'Pausar';
    for (const button of actions) button.disabled = paused;
  }

  function setObserving(value) {
    observing = value;
    interactions.hidden = value;
    observe.textContent = value ? 'Mostrar invitaciones' : 'Solo observar';
    observe.setAttribute('aria-expanded', String(!value));
    if (value) reply.textContent = '';
  }

  const questions = document.getElementById('questions');
  const openQuestions = document.getElementById('open-questions');
  openQuestions.disabled = false;
  openQuestions.addEventListener('click', setupQuestions(questions, () => {
    reply.textContent = paused ? 'Has terminado las preguntas.' : pet.noticeQuiz();
  }));

  const remember = () => saveRoom(storage, paused, pet.toy?.x ?? null, observing);
  observe.disabled = false;
  setObserving(observing);
  observe.addEventListener('click', () => {
    setObserving(!observing);
    remember();
  });
  pause.disabled = false;
  setPause(paused);
  pause.addEventListener('click', () => {
    setPause(!paused);
    remember();
  });
  for (const button of placements) {
    button.disabled = false;
    button.addEventListener('click', () => {
      if (!pet.placeToy(button.dataset.place)) {
        reply.textContent = 'Brujumiau está usando el ovillo.';
        return;
      }
      reply.textContent = 'Has dejado el ovillo en la alfombra.';
      needsDraw = true;
      remember();
    });
  }
  for (const button of actions) {
    button.addEventListener('click', () => {
      reply.textContent = button.hasAttribute('data-toss') ? pet.tossToy() : pet.invite(button.dataset.invite);
      remember();
    });
  }
  document.addEventListener('visibilitychange', () => {
    previous = null;
    audio?.setAudible(isAudible());
    if (document.hidden) remember();
  });
  window.addEventListener('pagehide', remember);

  function frame(now) {
    if (!document.hidden && (!paused || needsDraw)) {
      if (!paused && previous !== null) {
        const wasFlying = Boolean(pet.flight);
        const cue = pet.update(Math.min(0.05, (now - previous) / 1000));
        if (wasFlying && !pet.flight) remember();
        if (cue) audio?.play(cue);
      }
      previous = now;
      ctx.drawImage(room, 0, 0);
      drawBowl(bowls.food.x, false, false);
      drawBowl(bowls.water.x, true, false);
      drawCat(images, rig, pet.appearance());
      const toy = pet.flight || pet.toy;
      if (toy) drawToy(toy);
      drawBowl(bowls.food.x, false, true);
      drawBowl(bowls.water.x, true, true);
      if (lastKind !== pet.state.kind) {
        if (lastKind === 'playing') remember();
        lastKind = pet.state.kind;
        const [label, description] = stateText[lastKind === 'meal' ? pet.state.action : lastKind];
        mood.textContent = label;
        mood.hidden = false;
        status.textContent = description;
      }
      needsDraw = false;
    }
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
}

start().catch(error => {
  status.textContent = 'No se pudo abrir la habitación.';
  console.error(error);
});
