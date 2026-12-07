const clamp = (value, min, max) => Math.min(max, Math.max(min, value));
const ease = t => t * t * (3 - 2 * t);

const feet = [
  { id: 'trasera-cercana', offset: -30, phase: 0 },
  { id: 'delantera-cercana', offset: 30, phase: 0.25 },
  { id: 'trasera-lejana', offset: -30, phase: 0.5 },
  { id: 'delantera-lejana', offset: 30, phase: 0.75 },
];

// Coordinates are stage units. Scaffold defaults must be calibrated against
// the original art. Feet use world X and height above the ground.
export class Locomocion {
  constructor({ x = 0, facing = 1, stride = 56, lift = 9, offsets = {} } = {}) {
    if (![x, facing, stride, lift].every(Number.isFinite) ||
        Math.abs(facing) !== 1 || stride <= 0 || lift < 0) {
      throw new RangeError('Configuración de marcha inválida');
    }
    this.x = x;
    this.facing = facing;
    this.stride = stride;
    this.lift = lift;
    this.route = null;
    this.feet = feet.map(foot => ({
      ...foot, offset: offsets[foot.id] ?? foot.offset,
      x: x + facing * (offsets[foot.id] ?? foot.offset), height: 0, swing: null
    }));
  }

  directionTo(x) {
    return Math.sign(x - this.x) || this.facing;
  }

  moveTo(x, { speed = 64, acceleration = 160, onArrival } = {}) {
    if (![x, speed, acceleration].every(Number.isFinite) ||
        speed <= 0 || acceleration <= 0) {
      throw new RangeError('Destino o velocidad inválidos');
    }
    if (this.route) throw new Error('Finaliza la marcha activa antes de iniciar otra');
    const distance = Math.abs(x - this.x);
    if (!distance) {
      onArrival?.(this.pose());
      return;
    }
    const ramp = Math.min(speed / acceleration, Math.sqrt(distance / acceleration));
    const peak = acceleration * ramp;
    const cruise = Math.max(0, (distance - peak * ramp) / peak);
    const direction = this.directionTo(x);
    this.facing = direction;
    this.route = {
      start: this.x, x, direction, distance, acceleration, ramp, peak,
      cruise, duration: 2 * ramp + cruise, time: 0, travelled: 0,
      onArrival, settle: null
    };
    for (const foot of this.feet) {
      foot.next = foot.phase * Math.min(this.stride, distance * 0.65);
    }
  }

  // Brake from the current velocity and keep the same planting logic.
  stop() {
    const route = this.route;
    if (!route || route.brake || route.settle || route.time >= route.ramp + route.cruise) return;
    const velocity = Math.min(route.peak, route.acceleration * route.time);
    route.brake = { time: route.time, travelled: route.travelled, velocity };
    route.duration = route.time + velocity / route.acceleration;
    route.distance = route.travelled + velocity ** 2 / (2 * route.acceleration);
    route.x = route.start + route.direction * route.distance;
  }

  update(seconds) {
    if (!Number.isFinite(seconds) || seconds < 0) throw new RangeError('Tiempo inválido');
    const route = this.route;
    if (!route) return this.pose();
    route.time += seconds;
    const t = Math.min(route.time, route.duration);
    const { acceleration, ramp, peak, cruise, brake } = route;
    if (brake) {
      const elapsed = t - brake.time;
      route.travelled = brake.travelled + brake.velocity * elapsed - acceleration * elapsed ** 2 / 2;
    } else if (t <= ramp) {
      route.travelled = acceleration * t ** 2 / 2;
    } else if (t <= ramp + cruise) {
      route.travelled = peak * (t - ramp / 2);
    } else {
      route.travelled = route.distance - acceleration * (route.duration - t) ** 2 / 2;
    }
    if (t === route.duration) route.travelled = route.distance;
    this.x = t === route.duration ? route.x : route.start + route.direction * route.travelled;
    if (!route.settle) {
      for (const foot of this.feet) this.advanceFoot(foot, route);
      if (t === route.duration) {
        route.settle = this.feet.map(foot => foot.height);
      }
    }
    if (route.settle) {
      const elapsed = route.time - route.duration;
      const duration = route.settle.some(height => height > 0) ? 0.18 : 0;
      const progress = duration ? clamp(elapsed / duration, 0, 1) : 1;
      this.feet.forEach((foot, index) => {
        foot.height = route.settle[index] * (1 - ease(progress));
      });
      if (progress === 1) {
        this.route = null;
        for (const foot of this.feet) foot.swing = null;
        route.onArrival?.(this.pose());
        // A callback can start a new action. Advance it on the next tick.
      }
    }
    return this.pose();
  }

  advanceFoot(foot, route) {
    const travelled = route.travelled;
    while (true) {
      if (!foot.swing && foot.next < route.distance && travelled >= foot.next) {
        const start = foot.next;
        const end = Math.min(start + this.stride * 0.32, route.distance);
        const lead = Math.min(this.stride * 0.27, route.distance - end);
        foot.swing = {
          start, end, from: foot.x,
          to: route.start + route.direction * (end + lead + foot.offset)
        };
        foot.next += this.stride;
      }
      if (!foot.swing) return;
      const { start, end, from, to } = foot.swing;
      const phase = clamp((travelled - start) / (end - start), 0, 1);
      foot.x = from + (to - from) * ease(phase);
      foot.height = Math.min(this.lift, (end - start) * 0.7) * Math.sin(Math.PI * phase) ** 2;
      if (phase < 1) return;
      foot.height = 0;
      foot.swing = null;
    }
  }

  pose() {
    const route = this.route;
    const distance = route?.travelled ?? 0;
    const phase = distance * Math.PI * 2 / this.stride;
    const blend = route ? ease(clamp(Math.min(distance, route.distance - distance) / 18, 0, 1)) : 0;
    return {
      x: this.x, facing: this.facing, moving: Boolean(route),
      shoulder: { x: 1.2 * Math.sin(phase) * blend, y: 1.7 * Math.cos(2 * phase) * blend },
      hip: { x: -Math.sin(phase) * blend, y: -1.4 * Math.cos(2 * phase) * blend },
      head: 0.025 * Math.sin(phase - 0.6) * blend,
      tail: 0.17 * Math.sin(phase - 1.2) * blend,
      feet: this.feet.map(({ id, x, height }) => ({ id, x, height }))
    };
  }
}

// Analytic two-link IK. Bend sets which side of the hip–paw line contains
// the joint. Pass the ankle target and lengths from the actual artwork.
export function solveJoint(root, target, upper, lower, bend) {
  const dx = target.x - root.x;
  const dy = target.y - root.y;
  const requested = Math.hypot(dx, dy);
  const reach = clamp(requested, Math.max(1e-8, Math.abs(upper - lower)), upper + lower);
  const ux = requested ? dx / requested : 0;
  const uy = requested ? dy / requested : 1;
  const along = (upper ** 2 + reach ** 2 - lower ** 2) / (2 * reach);
  const normal = Math.sqrt(Math.max(0, upper ** 2 - along ** 2)) * Math.sign(bend);
  return {
    joint: { x: root.x + ux * along - uy * normal, y: root.y + uy * along + ux * normal },
    end: { x: root.x + ux * reach, y: root.y + uy * reach }
  };
}
