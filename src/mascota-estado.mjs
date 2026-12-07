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
const playDuration = 2.4;
const nudgeAt = 0.45;
const rollDuration = 0.9;
const toyReach = 113;
const signs = {
  food: 'Brujumiau va hacia la comida.',
  water: 'Brujumiau va hacia el agua.',
  hello: 'Brujumiau se acerca a verte.',
  play: 'Dejas el ovillo en la alfombra. Brujumiau se acerca.'
};

export class Mascota {
  constructor({ random = Math.random } = {}) {
    this.random = random;
    this.toy = null;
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
        } else if (action === 'play') {
          this.enter('playing', playDuration, action);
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
    if (kind === 'walking' || kind === 'meal' || kind === 'playing') return 'Brujumiau está ocupado. Puedes esperar aquí.';
    if (action === 'play') {
      const direction = this.cat.x <= 350 ? 1 : -1;
      const x = this.cat.x + direction * (toyReach + 54);
      this.toy = { x, start: x, direction, angle: 0 };
      this.walk(x - direction * toyReach, action);
    } else {
      const bowl = bowls[action];
      const x = bowl ? bowl.x - bowl.facing * mouthReach : 350;
      this.walk(x, action);
    }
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
    if (current.kind === 'playing') {
      const phase = Math.max(0, Math.min(1, (current.time - nudgeAt) / rollDuration));
      const distance = this.toy.direction * 42 * (1 - (1 - phase) ** 2);
      this.toy.x = this.toy.start + distance;
      this.toy.angle = distance / 16;
    }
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
    if (kind === 'playing') {
      const phase = Math.max(0, Math.min(1, (time - 0.16) / 0.58));
      const reach = Math.sin(Math.PI * phase) ** 2;
      if (reach > 0) {
        const paw = pose.feet.find(foot => foot.id === 'delantera-cercana');
        paw.x += pose.facing * 12 * reach;
        paw.height += 5 * reach;
        pose.head += 0.07 * reach;
      }
    }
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
