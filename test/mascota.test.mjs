import test from 'node:test';
import assert from 'node:assert/strict';
import { loadRoom, saveRoom } from '../src/mascota-preferencias.mjs';
import { Mascota, bowls, toySlots } from '../src/mascota-estado.mjs';
import { AX, SCALE } from '../src/rig.mjs';

function advance(pet, seconds) {
  for (let i = 0; i < Math.round(120 * seconds); i++) pet.update(1 / 120);
}

test('Los cuencos conservan su posición y Brujumiau se acerca y vuelve a estar disponible', () => {
  for (const action of ['food', 'water']) {
    const pet = new Mascota({ random: () => 0.9 });
    assert.match(pet.invite(action), /va hacia/);
    const route = pet.cat.route;
    assert.equal(route.x + bowls[action].facing * (439 - AX) * SCALE, bowls[action].x);
    assert.match(pet.invite('hello'), /ocupado/);
    assert.equal(pet.cat.route, route);
    advance(pet, 2);
    assert.equal(pet.state.kind, 'meal');
    assert.equal(pet.appearance().pose.facing, bowls[action].facing);
    const meal = [];
    for (let i = 0; i < 50; i++) {
      pet.update(0.02);
      meal.push(pet.appearance());
    }
    assert.ok(meal.some(frame => frame.sprite === 'feed-5'));
    assert.equal(meal.some(frame => frame.lap > 0), action === 'water');
    advance(pet, 4);
    assert.equal(pet.state.kind, 'idle');
  }
});

test('El descanso es autónomo y una invitación no lo interrumpe', () => {
  const pet = new Mascota({ random: () => 0 });
  pet.update(7);
  assert.equal(pet.appearance().sprite, 'sleep');
  assert.match(pet.invite('food'), /descansando/);
  assert.equal(pet.state.kind, 'resting');
  assert.equal(pet.cat.route, null);
  pet.update(9);
  assert.equal(pet.state.kind, 'idle');
});

test('Brujumiau también pasea sin invitaciones y acepta un saludo desde el reposo', () => {
  const pet = new Mascota({ random: () => 0.9 });
  pet.update(7);
  assert.equal(pet.state.kind, 'walking');
  advance(pet, 2);
  assert.equal(pet.state.kind, 'idle');
  assert.match(pet.invite('hello'), /acerca/);
  advance(pet, 2);
  assert.equal(pet.state.kind, 'greeting');
  assert.equal(pet.appearance().pose.x, 350);
});

test('El ovillo espera a Brujumiau, rueda con el empujón y permite volver a jugar', () => {
  const pet = new Mascota({ random: () => 0.9 });
  assert.match(pet.invite('play'), /ovillo/);
  const x = pet.toy.x;
  advance(pet, 0.25);
  assert.equal(pet.toy.x, x);
  assert.equal(pet.state.kind, 'walking');
  for (let frame = 0; frame < 360 && pet.state.kind === 'walking'; frame++) pet.update(1 / 120);
  assert.equal(pet.state.kind, 'playing');
  assert.match(pet.invite('play'), /ocupado/);
  assert.equal(pet.toy.x, x);
  advance(pet, 0.6);
  assert.ok(pet.toy.x > x);
  advance(pet, 1.25);
  assert.equal(pet.toy.x, x + 42);
  advance(pet, 1.5);
  assert.equal(pet.state.kind, 'idle');
  assert.ok(pet.placeToy('left'));
  assert.match(pet.invite('play'), /ovillo/);
  assert.equal(pet.toy.x, toySlots.left);
  assert.ok(pet.toy.direction < 0);
});

test('Invitar al ovillo durante el descanso no lo interrumpe ni coloca el juguete', () => {
  const pet = new Mascota({ random: () => 0 });
  pet.update(7);
  assert.match(pet.invite('play'), /descansando/);
  assert.equal(pet.state.kind, 'resting');
  assert.equal(pet.toy, null);
});

test('La colocación elige el próximo punto de juego y no interrumpe el descanso', () => {
  const pet = new Mascota({ random: () => 0 });
  pet.update(7);
  assert.ok(pet.placeToy('center'));
  assert.equal(pet.state.kind, 'resting');
  assert.equal(pet.toy.x, toySlots.center);
  assert.match(pet.invite('play'), /descansando/);
  pet.update(9);
  pet.invite('play');
  assert.equal(pet.toy.x, toySlots.center);
  assert.equal(pet.placeToy('right'), false);
  assert.equal(pet.toy.x, toySlots.center);
});

test('El guardado solo conserva pausa y ovillo y tolera almacenamiento bloqueado', () => {
  let data;
  const storage = () => ({ getItem: () => data ?? null, setItem: (_, value) => { data = value; } });
  assert.deepEqual(loadRoom(storage, true), { paused: true, toyX: null, observing: false });
  saveRoom(storage, false, 455, true);
  assert.deepEqual(loadRoom(storage, true), { paused: false, toyX: 455, observing: true });
  data = '{"paused":"yes","toyX":"455","elapsed":9999}';
  assert.deepEqual(loadRoom(storage, true), { paused: true, toyX: null, observing: false });
  const denied = () => { throw new Error('Acceso bloqueado'); };
  assert.deepEqual(loadRoom(denied, false), { paused: false, toyX: null, observing: false });
  assert.doesNotThrow(() => saveRoom(denied, true, null));
});

test('Brujumiau bebe por iniciativa propia y cambia de actividad la próxima vez', () => {
  const pet = new Mascota({ random: () => 0.45 });
  pet.update(7);
  assert.equal(pet.state.action, 'water');
  advance(pet, 2);
  assert.equal(pet.state.kind, 'meal');
  advance(pet, 5);
  assert.equal(pet.state.kind, 'idle');
  pet.update(16);
  assert.notEqual(pet.state.action, 'water');
});

test('El ovillo colocado permite juego autónomo y el centro queda libre sin juguete', () => {
  const pet = new Mascota({ random: () => 0.45 });
  pet.placeToy('center');
  pet.update(7);
  assert.equal(pet.state.action, 'play');
  advance(pet, 2);
  assert.equal(pet.state.kind, 'playing');
  const emptyRoom = new Mascota({ random: () => 0.45 });
  emptyRoom.update(7);
  assert.notEqual(emptyRoom.state.action, 'play');
  assert.equal(emptyRoom.toy, null);
});

test('Brujumiau puede mirar por la ventana y decide cuándo volver al reposo', () => {
  const pet = new Mascota({ random: () => 0.9 });
  assert.match(pet.invite('window'), /ventana/);
  advance(pet, 2);
  assert.equal(pet.state.kind, 'watching');
  assert.equal(pet.cat.pose().x, 425);
  assert.equal(pet.appearance().pose.facing, -1);
  assert.ok(pet.appearance().pose.head < 0);
  assert.match(pet.invite('play'), /seguir mirando/);
  assert.equal(pet.toy, null);
  advance(pet, 5);
  assert.equal(pet.state.kind, 'idle');
  assert.ok(Math.abs(pet.appearance().pose.head) < 1e-8);
});

test('Mirar por la ventana también es una actividad autónoma', () => {
  const pet = new Mascota({ random: () => 0.65 });
  pet.update(7);
  assert.equal(pet.state.action, 'window');
  advance(pet, 2);
  assert.equal(pet.state.kind, 'watching');
});

test('Los efectos se emiten una vez y solo cuando ocurre el movimiento', () => {
  for (const [action, expected] of [['water', 'water'], ['play', 'roll'], ['food', null]]) {
    const pet = new Mascota({ random: () => 0.9 });
    pet.invite(action);
    const cues = [];
    for (let frame = 0; frame < 900; frame++) {
      const cue = pet.update(1 / 120);
      if (cue) cues.push(cue);
    }
    assert.deepEqual(cues, expected ? [expected] : []);
  }
});

test('El saludo recorre tres cuartos, mira de frente y vuelve al mismo perfil', () => {
  const pet = new Mascota({ random: () => 0.9 });
  pet.invite('hello');
  assert.equal(pet.state.kind, 'greeting');
  const initial = pet.appearance().pose;
  assert.equal(initial.turn[0].view, null);
  const x = initial.x;
  advance(pet, 0.33);
  assert.ok(pet.appearance().pose.turn.some(layer => layer.view === 'stand-quarter'));
  advance(pet, 0.27);
  assert.deepEqual(pet.appearance().pose.turn, [{ view: 'stand-front', facing: initial.facing, opacity: 1 }]);
  assert.match(pet.invite('water'), /mirando/);
  advance(pet, 2.15);
  assert.ok(pet.appearance().pose.turn.some(layer => layer.view === 'stand-quarter'));
  advance(pet, 0.5);
  assert.equal(pet.state.kind, 'idle');
  assert.equal(pet.appearance().pose.facing, initial.facing);
  assert.equal(pet.appearance().pose.x, x);
});

test('Al lanzar el ovillo, Brujumiau espera a que caiga y va a buscarlo', () => {
  const pet = new Mascota({ random: () => 0.9 });
  assert.match(pet.tossToy(), /irá a buscarlo/);
  const x = pet.cat.x;
  assert.equal(pet.state.kind, 'following-throw');
  assert.match(pet.tossToy(), /todavía está en el aire/);
  assert.equal(pet.placeToy('center'), false);
  pet.update(0.3);
  assert.ok(pet.flight.height > 48);
  assert.equal(pet.cat.x, x);
  assert.equal(pet.cat.route, null);
  const landingX = pet.flight.end;
  pet.update(0.34);
  assert.equal(pet.flight, null);
  assert.equal(pet.toy.x, landingX);
  assert.equal(pet.state.kind, 'walking');
  advance(pet, 2);
  assert.equal(pet.state.kind, 'playing');
  assert.ok(pet.toy.x > landingX);
});

test('El lanzamiento cae junto a Brujumiau tumbado sin obligarlo a levantarse', () => {
  const pet = new Mascota({ random: () => 0 });
  pet.update(7);
  const x = pet.cat.x;
  assert.match(pet.tossToy(), /prefiere seguir tumbado/);
  assert.equal(pet.appearance().sprite, 'sleep');
  const landingX = pet.flight.end;
  advance(pet, 1);
  assert.equal(pet.flight, null);
  assert.equal(pet.toy.x, landingX);
  assert.equal(pet.appearance().pose.x, x);
  assert.equal(pet.state.kind, 'resting');
  assert.equal(pet.cat.route, null);
});

test('Las preguntas pueden suceder durante el descanso y despertar la curiosidad sin puntuación', () => {
  const cat = new Mascota({ random: () => 0 });
  cat.update(7);
  assert.equal(cat.state.kind, 'resting');
  cat.noticeQuiz();
  assert.equal(cat.state.kind, 'resting');
  cat.update(2.1);
  assert.match(cat.noticeQuiz(), /se asoma/);
  assert.equal(cat.state.kind, 'greeting');
  assert.equal(cat.completedActivities.size, 0);
});

test('El miau musical ocurre una vez tras comer, beber, jugar y terminar el descanso', () => {
  const cat = new Mascota({ random: () => 0 });
  const cues = [];
  function until(kind) {
    for (let i = 0; i < 3600 && cat.state.kind !== kind; i++) {
      const cue = cat.update(1 / 120);
      if (cue) cues.push(cue);
    }
    assert.equal(cat.state.kind, kind);
  }
  for (const action of ['food', 'water', 'play']) {
    cat.invite(action);
    until('idle');
  }
  assert.ok(!cues.includes('song'));
  until('resting');
  until('singing');
  assert.deepEqual(cues.filter(cue => cue === 'song'), ['song']);
  until('idle');
  until('resting');
  until('idle');
  assert.deepEqual(cues.filter(cue => cue === 'song'), ['song']);
});
