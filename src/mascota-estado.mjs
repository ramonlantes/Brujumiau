import { turnLayers } from './secuencias.mjs';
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
const mealLowering = 0.8;
const playDuration = 2.4;
const nudgeAt = 0.45;
const rollDuration = 0.9;
const toyReach = 113;
const throwDuration = 0.62;
export const toySlots = { left: 245, center: 350, right: 455 };
const toyMin = 180;
const toyMax = 520;
const clampToy = x => Math.max(toyMin, Math.min(toyMax, x));
const signs = {
  food: 'Brujumiau va hacia la comida.',
  water: 'Brujumiau va hacia el agua.',
  hello: 'Brujumiau se acerca a verte.',
  window: 'Brujumiau se acerca a la ventana.',
  play: 'Dejas el ovillo en la alfombra. Brujumiau se acerca.'
};

export class Mascota {
  constructor({ random = Math.random, toyX = null } = {}) {
    this.random = random;
    this.completedActivities = new Set();
    this.sang = false;
    this.flight = null;
    this.toy = Number.isFinite(toyX) ? { x: clampToy(toyX), angle: 0 } : null;
    this.cat = new Locomocion({ x: 350, stride: 54, lift: 9, offsets });
    this.enter('idle', 7);
  }

  enter(kind, duration, action = null) {
    this.state = { kind, action, duration, time: 0 };
  }

  idle() {
    this.enter('idle', 8 + this.random() * 7);
  }

  face(direction) {
    if (this.cat.facing === direction) return;
    this.cat.facing = direction;
    for (const foot of this.cat.feet) foot.x = this.cat.x + foot.offset * direction;
  }

  placeToy(slot) {
    if (!Object.hasOwn(toySlots, slot)) throw new RangeError('Lugar desconocido');
    if (this.flight || this.state.kind === 'playing' ||
        (this.state.kind === 'walking' && this.state.action === 'play')) return false;
    this.toy = { x: toySlots[slot], angle: 0 };
    return true;
  }

  walk(x, action = null) {
    this.enter('walking', Infinity, action);
    this.face(this.cat.directionTo(x));
    this.cat.moveTo(x, {
      ...pace,
      onArrival: () => {
        if (bowls[action]) {
          this.face(bowls[action].facing);
          this.enter('meal', mealDuration, action);
        } else if (action === 'play') {
          this.face(this.toy.direction);
          this.enter('playing', playDuration, action);
        } else if (action === 'window') {
          this.face(this.cat.x < 350 ? 1 : -1);
          this.enter('watching', 5);
        } else if (action === 'hello') {
          this.enter('greeting', 3);
        } else {
          this.idle();
        }
      }
    });
  }

  approachToy() {
    const preferred = this.cat.x <= 350 ? 1 : -1;
    const x = this.toy?.x ?? Math.max(toyMin + 42, Math.min(toyMax - 42,
      this.cat.x + preferred * (toyReach + 54)));
    // Approach outer placements from the center of the room.
    const direction = x < 310 ? -1 : x > 390 ? 1 : x >= this.cat.x ? 1 : -1;
    this.toy = { x, start: x, direction, angle: this.toy?.angle ?? 0 };
    this.walk(x - direction * toyReach, 'play');
  }

  tossToy() {
    if (this.flight) return 'El ovillo todavía está en el aire.';
    const { kind } = this.state;
    if (kind !== 'idle' && kind !== 'resting') return 'Brujumiau está ocupado. Puedes esperar aquí.';
    const start = this.toy?.x ?? 350;
    const end = start <= 350 ? 490 : 210;
    this.flight = { start, end, x: start, height: 48, angle: 0, time: 0 };
    if (kind === 'resting') return 'El ovillo cae en la alfombra. Brujumiau prefiere seguir tumbado.';
    this.face(this.cat.directionTo(end));
    this.enter('following-throw', Infinity);
    return 'Lanzas el ovillo. Brujumiau irá a buscarlo cuando caiga.';
  }

  advanceThrow(seconds) {
    const flight = this.flight;
    if (!flight) return;
    flight.time += seconds;
    const phase = Math.min(1, flight.time / throwDuration);
    flight.x = flight.start + (flight.end - flight.start) * phase;
    flight.height = (1 - phase) * (48 + 220 * phase);
    flight.angle = (flight.x - flight.start) / 22;
    if (phase < 1) return;
    this.toy = { x: flight.end, angle: flight.angle };
    this.flight = null;
    if (this.state.kind === 'following-throw') this.approachToy();
  }

  invite(action) {
    if (!Object.hasOwn(signs, action)) throw new RangeError('Invitación desconocida');
    const { kind } = this.state;
    if (kind === 'following-throw') return 'Brujumiau está siguiendo el ovillo.';
    if (kind === 'resting') return 'Brujumiau está descansando. Puedes acompañarlo.';
    if (kind === 'singing') return 'Brujumiau está cantando un momento.';
    if (kind === 'greeting') return 'Brujumiau te está mirando un momento.';
    if (kind === 'watching') return 'Brujumiau prefiere seguir mirando por la ventana.';
    if (kind === 'walking' || kind === 'meal' || kind === 'playing') return 'Brujumiau está ocupado. Puedes esperar aquí.';
    if (action === 'play') {
      this.approachToy();
    } else if (action === 'window') {
      this.walk(this.cat.x < 350 ? 275 : 425, action);
    } else {
      const bowl = bowls[action];
      const x = bowl ? bowl.x - bowl.facing * mouthReach : 350;
      this.walk(x, action);
    }
    return signs[action];
  }

  noticeQuiz() {
    if (this.state.kind !== 'resting' || this.state.time < 2) {
      return 'Has terminado las preguntas. Puedes seguir acompañando a Brujumiau.';
    }
    this.enter('greeting', 3);
    return 'Brujumiau abre los ojos y se asoma un momento.';
  }

  update(seconds) {
    if (!Number.isFinite(seconds) || seconds < 0) throw new RangeError('Tiempo inválido');
    const current = this.state;
    this.advanceThrow(seconds);
    if (current.kind === 'following-throw') return;
    if (current.kind === 'walking') {
      this.cat.update(seconds);
      return;
    }
    const timeBefore = current.time;
    current.time += seconds;
    let cue;
    if (current.kind === 'playing') {
      const phase = Math.max(0, Math.min(1, (current.time - nudgeAt) / rollDuration));
      const distance = this.toy.direction * 42 * (1 - (1 - phase) ** 2);
      this.toy.x = clampToy(this.toy.start + distance);
      if (timeBefore <= nudgeAt && current.time > nudgeAt && this.toy.x !== this.toy.start) cue = 'roll';
      this.toy.angle = (this.toy.x - this.toy.start) / 16;
    }
    if (current.kind === 'meal' && current.action === 'water' &&
        timeBefore < mealLowering && current.time >= mealLowering) cue = 'water';
    if (current.time < current.duration) return cue;
    if (current.kind !== 'idle') {
      if (current.kind === 'meal') this.completedActivities.add(current.action);
      if (current.kind === 'resting' || current.kind === 'playing') this.completedActivities.add(current.kind);
      if (!this.sang && this.completedActivities.size === 4) {
        this.sang = true;
        this.enter('singing', 3.2);
        return 'song';
      }
      this.idle();
      return cue;
    }
    const options = ['rest', 'water'];
    if (this.toy && this.toy.x > toyMin && this.toy.x < toyMax) options.push('play');
    options.push('window', 'walk');
    const choices = options.filter(action => action !== this.lastAutonomous);
    const action = choices[Math.floor(this.random() * choices.length)];
    this.lastAutonomous = action;
    if (action === 'rest') this.enter('resting', 9 + this.random() * 9);
    else if (action === 'walk') this.walk(this.cat.x < 350 ? 448 : 252);
    else this.invite(action);
  }

  appearance() {
    const { kind, action, time } = this.state;
    const pose = this.cat.pose();
    if (kind === 'resting') return { pose, sprite: 'sleep' };
    if (kind === 'following-throw') pose.head = -0.13;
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
    if (kind === 'watching') {
      const easeIn = Math.min(1, time / 0.65);
      const easeOut = Math.min(1, (this.state.duration - time) / 0.65);
      pose.head = -0.13 * easeIn * easeOut;
    }
    if (kind === 'greeting' || kind === 'singing') {
      const turnTime = 0.55;
      const frontality = Math.max(0, Math.min(1, time / turnTime,
        (this.state.duration - time) / turnTime));
      pose.turn = turnLayers(frontality * 0.5, pose.facing);
    }
    if (kind !== 'meal') return { pose };

    const lowering = mealLowering;
    const last = mealDuration - lowering;
    const frame = time < lowering ? Math.floor(time / lowering * 6) :
      time >= last ? 5 - Math.floor((time - last) / lowering * 6) : 5;
    const lap = action === 'water' && time >= lowering && time < last ?
      Math.max(0, Math.sin((time - lowering) * 2 * Math.PI / 0.32)) : 0;
    return { pose, sprite: 'feed-' + frame, lap };
  }
}
