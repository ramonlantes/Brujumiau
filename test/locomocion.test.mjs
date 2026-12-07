import test from 'node:test';
import assert from 'node:assert/strict';
import { Locomocion, solveJoint } from '../src/locomocion.mjs';

for (const direction of [-1, 1]) {
  test(`Apoyos inmóviles, orden de marcha y llegada en dirección ${direction}`, () => {
    const engine = new Locomocion({ facing: direction });
    let calls = 0;
    engine.moveTo(direction * 240, {
      onArrival(pose) {
        calls++;
        assert.equal(pose.x, direction * 240);
        assert.equal(pose.moving, false);
        assert.ok(pose.feet.every(foot => foot.height === 0));
      }
    });
    let previous = engine.pose();
    const starts = [];
    let contacts = 0;
    for (let frame = 0; frame < 1400; frame++) {
      const current = engine.update(1 / 240);
      assert.equal(current.facing, direction);
      assert.ok(direction * (current.x - previous.x) >= -1e-10);
      current.feet.forEach((foot, index) => {
        const last = previous.feet[index];
        if (last.height === 0 && foot.height > 0) starts.push(foot.id);
        if (last.height === 0 && foot.height === 0) {
          contacts++;
          assert.equal(foot.x, last.x);
        }
      });
      previous = current;
    }
    assert.ok(contacts > 1000);
    assert.deepEqual(starts.slice(0, 4), [
      'trasera-cercana', 'delantera-cercana', 'trasera-lejana', 'delantera-lejana'
    ]);
    assert.ok(starts.length >= 12);
    assert.equal(calls, 1);
  });
}

test('Aceleración, crucero y frenado progresivo interrumpido', () => {
  const engine = new Locomocion();
  engine.moveTo(500, { acceleration: 100, speed: 50 });
  assert.ok(Math.abs(engine.update(0.1).x - 0.5) < 1e-9);
  assert.ok(Math.abs(engine.update(0.1).x - 2) < 1e-9);
  engine.update(1);
  const x = engine.pose().x;
  engine.stop();
  assert.ok(Math.abs(engine.update(0.1).x - x - 4.5) < 1e-9);
  engine.stop();
  assert.ok(Math.abs(engine.update(0.1).x - x - 8) < 1e-9);
  const arrived = engine.update(1);
  assert.ok(Math.abs(arrived.x - x - 12.5) < 1e-9);
  assert.ok(arrived.feet.every(foot => foot.height === 0));
  assert.equal(arrived.moving, false);
});

test('El destino puede encadenar otra marcha', () => {
  const engine = new Locomocion();
  engine.moveTo(30, { onArrival: () => engine.moveTo(-20) });
  assert.equal(engine.update(4).x, 30);
  const pose = engine.update(4);
  assert.equal(pose.x, -20);
  assert.equal(pose.facing, -1);
  assert.equal(pose.moving, false);
});

test('El IK conserva la longitud de los segmentos y el sentido de flexión', () => {
  const root = { x: 0, y: 0 };
  const target = { x: 0, y: 32 };
  for (const bend of [-1, 1]) {
    const { joint, end } = solveJoint(root, target, 20, 18, bend);
    assert.deepEqual(end, target);
    assert.equal(Math.sign(joint.x), -bend);
    assert.ok(Math.abs(Math.hypot(joint.x, joint.y) - 20) < 1e-9);
    assert.ok(Math.abs(Math.hypot(end.x - joint.x, end.y - joint.y) - 18) < 1e-9);
  }
});
