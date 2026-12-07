import { Locomocion } from './locomocion.mjs';
import { AX, SCALE, FLOOR, GROUND, parts } from './rig.mjs';

const HZ = 120;
const offsets = Object.fromEntries(parts.map(leg => [leg.id, (leg.home - AX) * SCALE]));
const clamp = t => Math.max(0, Math.min(1, t));
const ease = t => clamp(t) ** 2 * (3 - 2 * clamp(t));
const blend = (from, to, phase) => from + (to - from) * phase;
const active = ['left', 'right', 'rise', 'halt', 'halt-sit', 'turn', 'eat', 'drink', 'auto', 'play'];

const turnViews = [
  { at: 0, view: null, direction: 1 },
  { at: 0.13, view: 'stand-side', direction: 1 },
  { at: 0.32, view: 'stand-quarter', direction: 1 },
  { at: 0.50, view: 'stand-front', direction: 1 },
  { at: 0.68, view: 'stand-quarter', direction: -1 },
  { at: 0.87, view: 'stand-side', direction: -1 },
  { at: 1, view: null, direction: -1 }
];

export function turnLayers(progress, facing) {
  const phase = clamp(progress);
  const end = turnViews.findIndex((key, index) => index > 0 && phase <= key.at);
  const a = turnViews[end - 1];
  const b = turnViews[end];
  const weight = ease((phase - a.at) / (b.at - a.at));
  return [[a, 1 - weight], [b, weight]].map(([key, opacity]) => ({
    view: key.view, facing: key.direction * facing, opacity
  })).filter(layer => layer.opacity > 0);
}

export function pivotPose(base, progress) {
  const facing = progress < 0.5 ? base.facing : -base.facing;
  const feet = base.feet.map((foot, index) => {
    const u = ease((progress - index * 0.19) / 0.36);
    return {
      ...foot,
      x: blend(foot.x, base.x - offsets[foot.id] * base.facing, u),
      height: u === 1 ? 0 : 7 * Math.sin(Math.PI * u) ** 2
    };
  });
  return { ...base, facing, turn: turnLayers(progress, base.facing), feet };
}

function createTrack(x) {
  const cat = new Locomocion({ x, stride: 54, lift: 9, offsets });
  const samples = [];
  const append = (seconds, frame) => {
    const count = Math.round(seconds * HZ);
    for (let i = 0; i < count; i++) samples.push(frame(i / count, i / HZ));
  };
  const still = (seconds, phase, extra = {}) => append(seconds, () => ({
    rig: cat.pose(), phase, ...extra
  }));
  function walk(x, prop, brakeX) {
    cat.moveTo(x, { speed: 94, acceleration: 188 });
    while (cat.route) {
      if (brakeX !== undefined && (cat.x - brakeX) * cat.route.direction >= 0) cat.stop();
      const phase = cat.route.time < cat.route.ramp ? 'Inicia la marcha' : 'Camina';
      samples.push({ rig: cat.update(1 / HZ), phase, prop });
    }
  }

  function plantNeutral() {
    const base = cat.pose();
    append(0.52, u => ({
      rig: { ...base, feet: base.feet.map((foot, index) => {
        const step = ease((u - index * 0.17) / 0.37);
        const destination = base.x + offsets[foot.id] * base.facing;
        return {
          ...foot, x: blend(foot.x, destination, step),
          height: step === 1 ? 0 : 4.5 * Math.sin(Math.PI * step) ** 2
        };
      }) },
      phase: 'Se detiene'
    }));
    for (const foot of cat.feet) foot.x = cat.x + foot.offset * cat.facing;
  }

  function turn() {
    const base = cat.pose();
    const nextFacing = -base.facing;
    append(1.05, u => ({
      rig: pivotPose(base, u),
      phase: 'Gira cambiando los apoyos'
    }));
    cat.facing = nextFacing;
    for (const foot of cat.feet) foot.x = cat.x + foot.offset * nextFacing;
    still(0.2, 'Completa el giro');
  }

  function seated(pose, amount) {
    return {
      ...pose, sit: amount,
      feet: pose.feet.map((foot, index) => {
        // Replant individually before the final weight transfer to the haunches.
        const sole = [301, 354, 317, 337][index];
        const destination = pose.x + (sole - AX) * SCALE * pose.facing;
        const u = ease((amount - index * 0.11) / 0.27);
        return {
          ...foot, x: blend(foot.x, destination, u),
          height: u === 1 ? 0 : 6 * Math.sin(Math.PI * u) ** 2
        };
      })
    };
  }

  function rise(prop, fromSeat = true) {
    append(0.52, u => ({
      rig: { ...seated(cat.pose(), Number(fromSeat)), head: 0.11 * ease(u) },
      phase: prop ? 'Mira el cuenco' : 'Mira hacia delante', prop
    }));
    append(0.78, u => ({
      rig: { ...seated(cat.pose(), fromSeat ? 1 - ease(u) : 0), head: 0.11 * (1 - ease(u)) },
      phase: fromSeat ? 'Se levanta' : 'Atiende al cuenco', prop
    }));
  }

  function feed(type, x, fromSeat = true) {
    const prop = { type, x: x + (439 - AX) * SCALE };
    rise(prop, fromSeat);
    walk(x, prop);
    const start = cat.pose().feet;
    const planted = parts.map((part, index) => ({
      id: part.id,
      x: x + (part.ankle[0] - AX) * SCALE,
      height: (320 - part.floor) * SCALE
    }));
    append(0.8, (u) => {
      const pose = cat.pose();
      pose.feet = parts.map((part, index) => {
        const step = ease((u - index * 0.12) / 0.31);
        return {
          id: part.id,
          x: blend(start[index].x, planted[index].x, step),
          height: (step === 1 ? 0 : Math.sin(step * Math.PI) * 5) + planted[index].height * step
        };
      });
      const bridge = ease((u - 0.68) / 0.32);
      return {
        rig: { ...pose, mealBridge: bridge },
        phase: 'Se detiene y se coloca', prop
      };
    });
    function mealFrame(name, phase, t = null) {
      const water = type === 'water';
      const q = t === null ? 0 : Math.sin(2 * Math.PI * t / (water ? 0.32 : 0.55));
      return {
        sprite: name, x, phase, prop, y: FLOOR + (337 - GROUND) * SCALE,
        j: [[420, 277, 0, 2.8 * q, 40, 26], [355, 212, 0, 1.7 * q, 70, 55]],
        lap: water ? Math.max(0, q) : 0
      };
    }
    append(0.8, u => mealFrame('feed-' + Math.floor(u * 6), 'Baja la cabeza'));
    append(4.1, (_, t) => mealFrame('feed-5', type === 'water' ? 'Bebe' : 'Come', t));
    append(0.8, u => mealFrame('feed-' + (5 - Math.floor(u * 6)), 'Levanta la cabeza'));
    append(0.72, u => {
      const pose = cat.pose();
      pose.feet = parts.map((part, index) => {
        const step = ease((u - index * 0.11 - 0.34) / 0.28);
        return {
          id: part.id,
          x: blend(planted[index].x, pose.feet[index].x, step),
          height: Math.sin(step * Math.PI) * 5 + planted[index].height * (1 - step)
        };
      });
      const bridge = 1 - ease(u / 0.34);
      return {
        rig: { ...pose, mealBridge: bridge },
        phase: 'Se incorpora', prop
      };
    });
  }

  function sit(prop) {
    append(0.9, u => ({
      rig: seated(cat.pose(), ease(u)),
      phase: 'Se sienta', prop
    }));
    append(0.6, () => ({
      rig: seated(cat.pose(), 1),
      phase: 'Descansa', prop
    }));
  }

  return { samples, still, walk, rise, feed, sit, turn, plantNeutral };
}

export function makeTracks() {
  const tracks = {};
  for (const clip of active) {
    const track = createTrack(clip === 'auto' ? 155 : 175);
    if (clip === 'auto') {
      track.feed('food', 265);
      track.still(0.65, 'Hace una pausa');
      track.feed('water', 460, false);
      track.sit();
      const bowls = [
        { type: 'food', x: 265 + (439 - AX) * SCALE },
        { type: 'water', x: 460 + (439 - AX) * SCALE }
      ];
      for (const sample of track.samples) sample.bowls = bowls;
    } else if (clip === 'eat' || clip === 'drink') {
      const type = clip === 'drink' ? 'water' : 'food';
      track.feed(type, 377);
      track.sit({ type, x: 377 + (439 - AX) * SCALE });
    } else if (clip === 'turn') {
      track.still(0.34, 'De pie');
      track.walk(370);
      track.turn();
      track.walk(190);
      track.still(0.55, 'Se detiene');
    } else if (clip === 'play') {
      const ball = { type: 'ball', x: 510 };
      track.still(0.8, 'Observa el ovillo', { prop: ball });
      track.walk(385, ball);
      track.still(1.0, 'Se acerca al ovillo', { prop: ball });
    } else {
      if (clip === 'rise') track.rise();
      else track.still(0.55, 'De pie');
      track.walk(520, undefined, (clip === 'halt' || clip === 'halt-sit') ? 350 : undefined);
      track.plantNeutral();
      track.still(0.55, 'De pie');
      if (clip === 'halt-sit') track.sit();
    }
    tracks[clip] = track.samples;
  }
  return tracks;
}

export function sampleTrack(track, time, direction) {
  const sample = track[Math.min(track.length - 1, Math.max(0, Math.floor(time * HZ)))];
  const mirror = x => direction > 0 ? x : 700 - x;
  const rig = sample.rig;
  return {
    ...sample,
    rig: rig && {
      ...rig, x: mirror(rig.x), facing: rig.facing * direction,
      turn: rig.turn?.map(layer => ({ ...layer, facing: layer.facing * direction })),
      feet: rig.feet.map(foot => ({ ...foot, x: mirror(foot.x) }))
    },
    x: sample.x ?? rig.x,
    prop: sample.prop?.type,
    propX: sample.prop?.x
  };
}

export const trackDuration = track => track.length / HZ;
