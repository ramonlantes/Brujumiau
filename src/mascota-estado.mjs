import { Locomocion } from './locomocion.mjs';
import { AX, SCALE, parts } from './rig.mjs';

export const bowls = {
  food: { x: 100, facing: -1 },
  water: { x: 600, facing: 1 }
};
const offsets = Object.fromEntries(parts.map(part => [part.id, (part.home - AX) * SCALE]));
const mouthReach = (439 - AX) * SCALE;
const pace = { speed: 94, acceleration: 188 };
const mealDuration = 4;
const signs = {
  food: 'Brujumiau va hacia la comida.',
  water: 'Brujumiau va hacia el agua.',
  hello: 'Brujumiau se acerca a verte.'
};

export class Mascota {
  constructor({ random = Math.random } = {}) {
    this.random = random;
    this.cat = new Locomocion({ x: 350, stride: 54, lift: 9, offsets });
    this.enter('idle', 7);
  }

  enter(kind, duration, action = null) {
    this.state = { kind, action, duration, time: 0 };
  }

  idle() {
    this.enter('idle', 8 + this.random() * 7);
  }

  walk(x, action = null) {
    this.enter('walking', Infinity, action);
    const previous = this.cat.pose();
    if (this.cat.directionTo(x) !== previous.facing) {
      // Reorient the reference pose before moving in the opposite direction.
      for (const foot of this.cat.feet) foot.x = this.cat.x + foot.offset * -previous.facing;
    }
    this.cat.moveTo(x, {
      ...pace,
      onArrival: () => {
        if (bowls[action]) {
          this.cat.facing = bowls[action].facing;
          this.enter('meal', mealDuration, action);
        } else if (action === 'hello') {
          this.enter('greeting', 3);
        } else {
          this.idle();
        }
      }
    });
  }

  invite(action) {
    if (!Object.hasOwn(signs, action)) throw new RangeError('Invitación desconocida');
    const { kind } = this.state;
    if (kind === 'resting') return 'Brujumiau está descansando. Puedes acompañarlo.';
    if (kind === 'walking' || kind === 'meal') return 'Brujumiau está ocupado. Puedes esperar aquí.';
    const bowl = bowls[action];
    const x = bowl ? bowl.x - bowl.facing * mouthReach : 350;
    this.walk(x, action);
    return signs[action];
  }

  update(seconds) {
    if (!Number.isFinite(seconds) || seconds < 0) throw new RangeError('Tiempo inválido');
    const current = this.state;
    if (current.kind === 'walking') {
      this.cat.update(seconds);
      return;
    }
    current.time += seconds;
    if (current.time < current.duration) return;
    if (current.kind !== 'idle') {
      this.idle();
      return;
    }
    if (this.random() < 0.45) {
      this.enter('resting', 9 + this.random() * 9);
    } else {
      this.walk(this.cat.x < 350 ? 448 : 252);
    }
  }

  appearance() {
    const { kind, action, time } = this.state;
    const pose = this.cat.pose();
    if (kind === 'resting') return { pose, sprite: 'sleep' };
    if (kind === 'greeting') {
      pose.head = Math.sin(time * Math.PI) * 0.04;
    }
    if (kind !== 'meal') return { pose };

    const lowering = 0.8;
    const last = mealDuration - lowering;
    const frame = time < lowering ? Math.floor(time / lowering * 6) :
      time >= last ? 5 - Math.floor((time - last) / lowering * 6) : 5;
    const lap = action === 'water' && time >= lowering && time < last ?
      Math.max(0, Math.sin((time - lowering) * 2 * Math.PI / 0.32)) : 0;
    return { pose, sprite: 'feed-' + frame, lap };
  }
}
