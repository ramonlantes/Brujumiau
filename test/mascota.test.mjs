import test from 'node:test';
import assert from 'node:assert/strict';
import { Mascota, bowls } from '../src/mascota-estado.mjs';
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
