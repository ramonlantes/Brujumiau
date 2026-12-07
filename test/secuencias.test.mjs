import test from 'node:test';
import assert from 'node:assert/strict';
import { continuousPawTargets, pawDeformation, seatContourOffset, turnProfileOffset, turnFrontOffset } from '../src/rig.mjs';
import { makeTracks, sampleTrack, trackDuration } from '../src/secuencias.mjs';

const tracks = makeTracks();

test('Las secuencias de marcha arrancan y acaban en reposo', () => {
  for (const clip of ['left', 'right', 'rise', 'halt']) {
    const track = tracks[clip];
    assert.equal(track[0].rig.moving, false);
    assert.equal(track.at(-1).rig.moving, false);
    assert.ok(track.some(frame => frame.rig.moving));
    assert.ok(track.at(-1).rig.feet.every(foot => foot.height === 0));
  }
  assert.ok(tracks.halt.at(-1).rig.x < tracks.right.at(-1).rig.x);
});

test('El reflejo conserva alturas y posiciones relativas', () => {
  const track = tracks.eat;
  const right = sampleTrack(track, 2, 1);
  const left = sampleTrack(track, 2, -1);
  assert.equal(left.rig.x, 700 - right.rig.x);
  assert.equal(left.rig.facing, -right.rig.facing);
  for (const [index, foot] of left.rig.feet.entries()) {
    assert.equal(foot.height, right.rig.feet[index].height);
    assert.equal(foot.x, 700 - right.rig.feet[index].x);
  }
  assert.equal(left.propX, right.propX);
});

test('Los cuencos conservan su posición durante la actividad y la secuencia completa', () => {
  for (const [clip, type, activity] of [['eat', 'food', 'Come'], ['drink', 'water', 'Bebe']]) {
    const track = tracks[clip];
    const phases = [...new Set(track.map(frame => frame.phase))];
    for (const phase of ['Se levanta', 'Camina', 'Se detiene y se coloca', 'Baja la cabeza',
      activity, 'Levanta la cabeza', 'Se incorpora', 'Se sienta']) {
      assert.ok(phases.includes(phase));
    }
    assert.ok(track.every(frame => frame.prop.x === track[0].prop.x && frame.prop.type === type));
    assert.equal(sampleTrack(track, trackDuration(track), 1).phase, 'Descansa');
  }
  assert.ok(tracks.auto.every(frame => frame.bowls.length === 2));
  assert.ok(tracks.auto.findIndex(frame => frame.phase === 'Come') <
    tracks.auto.findIndex(frame => frame.phase === 'Bebe'));
});

test('El giro recorre ambos cuartos y el frente antes de invertir la marcha', () => {
  const turn = tracks.turn.filter(frame => frame.phase === 'Gira cambiando los apoyos');
  const views = turn.flatMap(frame => frame.rig.turn.map(layer => layer.view));
  for (const frame of turn) {
    assert.ok(Math.abs(frame.rig.turn.reduce((sum, layer) => sum + layer.opacity, 0) - 1) < 1e-10);
  }
  for (const view of ['stand-side', 'stand-quarter', 'stand-front']) assert.ok(views.includes(view));
  assert.equal(turn[0].rig.facing, 1);
  assert.equal(turn.at(-1).rig.facing, -1);
  assert.ok(turn.every(frame => frame.rig.x === turn[0].rig.x));
  for (let frame = 1; frame < turn.length; frame++) {
    for (const [index, foot] of turn[frame].rig.feet.entries()) {
      const previous = turn[frame - 1].rig.feet[index];
      if (!previous.height && !foot.height) assert.equal(previous.x, foot.x);
    }
  }
  assert.equal(tracks.turn.at(-1).rig.x, 190);
});

test('El freno conserva el destino mientras cambia a sentado', () => {
  const track = tracks['halt-sit'];
  const sitting = track.filter(frame => frame.phase === 'Se sienta' || frame.phase === 'Descansa');
  assert.ok(sitting.length > 0);
  assert.ok(sitting.every(frame => !frame.rig.moving && frame.rig.x === sitting[0].rig.x));
  assert.equal(sitting.at(-1).rig.sit, 1);
  assert.ok(sitting.at(-1).rig.feet.every(foot => foot.height < 1e-10));
});

test('Al sentarse cada apoyo se recoloca en el aire y queda fijo durante el descanso', () => {
  const track = tracks['halt-sit'].filter(frame => ['Se sienta', 'Descansa'].includes(frame.phase));
  const lifted = new Set();
  for (let i = 1; i < track.length; i++) {
    for (const [j, foot] of track[i].rig.feet.entries()) {
      if (foot.height > 0) lifted.add(foot.id);
      const previous = track[i - 1].rig.feet[j];
      if (!previous.height && !foot.height) assert.equal(previous.x, foot.x);
    }
  }
  assert.equal(lifted.size, 4);
  const rest = track.filter(frame => frame.phase === 'Descansa');
  assert.ok(rest.every(frame => frame.rig.feet.every((foot, j) =>
    foot.height === 0 && foot.x === rest[0].rig.feet[j].x)));
});

test('La transición al cuenco mantiene fijos el cuenco y los apoyos durante el enlace', () => {
  for (const clip of ['eat', 'drink']) {
    const track = tracks[clip];
    const incoming = track.filter(frame => frame.phase === 'Se detiene y se coloca' &&
      frame.rig.mealBridge > 0);
    const outgoing = track.filter(frame => frame.phase === 'Se incorpora' &&
      frame.rig.mealBridge > 0);
    assert.ok(incoming.length > 10 && outgoing.length > 10);
    assert.ok(incoming[0].rig.mealBridge < incoming.at(-1).rig.mealBridge);
    assert.ok(outgoing[0].rig.mealBridge > outgoing.at(-1).rig.mealBridge);
    for (const frame of [...incoming, ...outgoing]) {
      assert.deepEqual(frame.rig.feet, outgoing[0].rig.feet);
      assert.deepEqual(frame.prop, track[0].prop);
    }
    const meal = track.filter(frame => frame.phase === 'Come' || frame.phase === 'Bebe');
    assert.ok(meal.every(frame => frame.sprite === 'feed-5'));
    assert.equal(meal.some(frame => frame.lap > 0), clip === 'drink');
  }
});

test('La silueta continua mantiene el orden de las patas y el apoyo en reposo', () => {
  const neutral = continuousPawTargets(tracks.right[0].rig);
  assert.deepEqual(neutral.map(foot => foot.to), neutral.map(foot => foot.from));
  assert.deepEqual(neutral.map(foot => foot.dy), [0, 0, 0, 10]);
  const final = continuousPawTargets(tracks.right.at(-1).rig);
  for (const [index, paw] of final.entries()) {
    assert.ok(Math.abs(paw.to - neutral[index].to) < 1e-8);
    assert.equal(paw.dy, neutral[index].dy);
  }
  for (const frame of tracks.right) {
    const paws = continuousPawTargets(frame.rig);
    assert.ok(paws.every((paw, index) => !index || paw.to - paws[index - 1].to >= 15));
  }
});

test('El registro del sentado aproxima cola y torso sin deformar la cabeza ni las pisadas', () => {
  assert.ok(seatContourOffset(-68, 267, false)[0] > 15);
  assert.ok(seatContourOffset(-40, 273, true)[0] < -15);
  for (const point of [[-25, 333], [72, 333], [50, 223], [105, 195]]) {
    for (const reverse of [false, true]) {
      assert.ok(seatContourOffset(...point, reverse).every(value => value === 0));
    }
  }
});

test('El registro de perfil a tres cuartos aproxima la cola y mantiene las suelas', () => {
  const [x, y] = turnProfileOffset(-67, 170, false);
  assert.ok(x > 12 && y > 8);
  assert.ok(turnProfileOffset(-45, 185, true)[0] < -12);
  for (const reverse of [false, true]) {
    assert.ok(turnProfileOffset(-62, 330, reverse).every(value => value === 0));
    assert.ok(turnProfileOffset(31, 333, reverse).every(value => value === 0));
  }
});

test('La vista frontal acompaña el giro de la cabeza sin arrastrar cola ni apoyos', () => {
  assert.ok(turnFrontOffset(86, 185, false)[0] < -48);
  assert.ok(turnFrontOffset(0, 185, true)[0] > 48);
  assert.ok(Math.abs(turnFrontOffset(-69, 185, false)[0]) < 2);
  assert.ok(turnFrontOffset(35, 332, false).every(value => value === 0));
  assert.ok(turnFrontOffset(35, 332, true).every(value => value === 0));
});

test('La marcha conserva el ancho local de la suela e impide invertir los contactos', () => {
  for (const frame of tracks.right.filter(frame => frame.rig.moving)) {
    const feet = continuousPawTargets(frame.rig);
    for (const foot of feet) {
      const first = pawDeformation(foot.from - 5, 319, feet);
      const last = pawDeformation(foot.from + 5, 319, feet);
      assert.ok(first.every((value, i) => Math.abs(value - last[i]) < 1e-8));
      assert.ok(Math.abs(first[0] - (foot.to - foot.from)) < 1e-8);
      assert.ok(Math.abs(first[1] - foot.dy) < 1e-8);
    }
    for (let x = 25; x < 385; x += 2) {
      const current = x + pawDeformation(x, 319, feet)[0];
      const next = x + 2 + pawDeformation(x + 2, 319, feet)[0];
      assert.ok(next > current);
    }
  }
});

test('La marcha pausada conserva la distancia y frena junto al mismo punto', () => {
  const walk = tracks.right;
  const speed = walk.slice(1).map((frame, i) => (frame.rig.x - walk[i].rig.x) * 120);
  assert.ok(Math.max(...speed) > 93 && Math.max(...speed) < 95);
  assert.equal(walk.at(-1).rig.x, 520);
  const stopped = tracks.halt.at(-1).rig.x;
  assert.ok(stopped > 372 && stopped < 376);
});
