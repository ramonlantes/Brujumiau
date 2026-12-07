import { solveJoint } from './locomocion.mjs';

export const SCALE = 0.66;
export const AX = 243;
export const GROUND = 319;
export const FLOOR = 333;
export const parts = [
  {
    id: 'trasera-cercana', home: 112, root: [125, 195], knee: [85, 250], ankle: [57, 295],
    floor: 320, near: true, bounds: [29, 171, 170, 326],
    mask: 'M 81 206 Q 96 171 130 170 Q 172 173 166 221 Q 161 254 110 267 Q 78 271 76 287 Q 90 300 88 324 H 29 V 280 L 54 237 Z'
  },
  {
    id: 'delantera-cercana', home: 321, root: [292, 202], knee: [318, 254], ankle: [358, 289],
    floor: 310, near: true, bounds: [252, 165, 401, 326],
    mask: 'M 259 179 Q 290 160 308 182 L 341 218 Q 350 249 374 268 L 402 282 V 324 L 352 319 Q 322 288 291 274 Q 259 260 258 238 Z'
  },
  {
    id: 'trasera-lejana', home: 161, root: [145, 211], knee: [153, 276], ankle: [178, 300],
    floor: 320, near: false, bounds: [118, 239, 211, 326],
    mask: 'M 140 245 L 200 245 L 181 264 Q 163 275 186 288 L 207 297 L 211 325 H 149 Q 119 306 119 277 Z'
  },
  {
    id: 'delantera-lejana', home: 274, root: [277, 206], knee: [255, 263], ankle: [252, 300],
    floor: 320, near: false, bounds: [219, 244, 284, 326],
    mask: 'M 240 247 L 277 248 L 280 266 L 270 290 L 286 309 L 284 325 H 222 L 219 292 Z'
  }
];

function mask(image, path) {
  const layer = document.createElement('canvas');
  layer.width = image.width;
  layer.height = image.height;
  const ctx = layer.getContext('2d');
  ctx.clip(new Path2D(path));
  ctx.drawImage(image, 0, 0);
  return layer;
}

export function makeRig(image) {
  return {
    tail: mask(image, 'M 0 36 H 127 L 122 163 L 114 178 L 96 199 H 0 Z'),
    torso: mask(image, 'M 92 162 Q 140 132 201 150 Q 245 161 273 151 L 319 140 L 354 183 Q 355 201 334 215 Q 325 229 305 238 Q 285 252 259 259 Q 213 254 177 247 Q 145 252 126 254 L 83 263 L 75 228 Z'),
    head: mask(image, 'M 233 1 H 484 V 185 L 368 195 Q 360 218 344 231 Q 338 222 334 212 Q 331 204 327 196 Q 301 178 269 163 L 256 146 L 263 134 L 234 109 Z'),
    legs: parts.map(part => ({
      ...part,
      image: mask(image, part.mask),
      mesh: makeMesh(part.bounds)
    }))
  };
}

function rotated(ctx, layer, from, to, angle) {
  ctx.save();
  ctx.translate(to.x, to.y);
  ctx.rotate(angle);
  ctx.drawImage(layer, -from[0], -from[1]);
  ctx.restore();
}

function makeMesh([left, top, right, bottom]) {
  const columns = Math.ceil((right - left) / 18);
  const rows = Math.ceil((bottom - top) / 18);
  const points = [];
  const triangles = [];
  for (let row = 0; row <= rows; row++) {
    for (let col = 0; col <= columns; col++) {
      points.push([left + (right - left) * col / columns, top + (bottom - top) * row / rows]);
      if (row && col) {
        const d = points.length - 1;
        const c = d - 1;
        const b = d - columns - 1;
        const a = b - 1;
        triangles.push([a, b, d], [a, d, c]);
      }
    }
  }
  return { points, triangles };
}

function jointTransform(from, to, start, end) {
  const angle = Math.atan2(end.y - to.y, end.x - to.x) -
    Math.atan2(start[1] - from[1], start[0] - from[0]);
  return pointTransform(from, to, angle);
}

function pointTransform(from, to, angle) {
  const c = Math.cos(angle);
  const s = Math.sin(angle);
  return ([x, y]) => [
    to.x + c * (x - from[0]) - s * (y - from[1]),
    to.y + s * (x - from[0]) + c * (y - from[1])
  ];
}

function blendPoints(first, second, t) {
  return [first[0] + (second[0] - first[0]) * t, first[1] + (second[1] - first[1]) * t];
}

function weight(y, center, width) {
  const t = Math.max(0, Math.min(1, (y - center + width) / (2 * width)));
  return t * t * (3 - 2 * t);
}

function meshTriangle(ctx, image, [p, q, r], [a, b, c]) {
  // The source is a regular grid split along the upper-left diagonal.
  const horizontal = q[1] === p[1] ? q : r;
  const vertical = q[1] === p[1] ? r : q;
  const x = q[1] === p[1] ? b : c;
  const y = q[1] === p[1] ? c : b;
  const width = horizontal[0] - p[0];
  const height = vertical[1] - p[1];
  // The triangles are p/top-right/bottom-right and p/bottom-right/bottom-left.
  const first = q[1] === p[1];
  const hX = first ? (b[0] - a[0]) / width : (b[0] - c[0]) / (q[0] - r[0]);
  const hY = first ? (b[1] - a[1]) / width : (b[1] - c[1]) / (q[0] - r[0]);
  const vX = first ? (y[0] - x[0]) / height : (c[0] - a[0]) / height;
  const vY = first ? (y[1] - x[1]) / height : (c[1] - a[1]) / height;
  const center = [(a[0] + b[0] + c[0]) / 3, (a[1] + b[1] + c[1]) / 3];
  ctx.save();
  ctx.beginPath();
  for (const point of [a, b, c]) {
    const length = Math.hypot(point[0] - center[0], point[1] - center[1]) || 1;
    ctx.lineTo(point[0] + 0.65 * (point[0] - center[0]) / length,
      point[1] + 0.65 * (point[1] - center[1]) / length);
  }
  ctx.closePath();
  ctx.clip();
  ctx.transform(hX, hY, vX, vY, a[0] - hX * p[0] - vX * p[1], a[1] - hY * p[0] - vY * p[1]);
  ctx.drawImage(image, 0, 0);
  ctx.restore();
}

function limb(ctx, leg, foot, pose) {
  const front = leg.id.startsWith('delantera');
  const sway = front ? pose.shoulder : pose.hip;
  const sit = pose.sit || 0;
  const root = {
    x: leg.root[0] + sway.x + (front ? 6 : 35) * sit,
    y: leg.root[1] + sway.y + (front ? 10 : 55) * sit
  };
  const target = {
    x: AX + (foot.x - pose.x) * pose.facing / SCALE,
    y: leg.ankle[1] + GROUND - leg.floor - foot.height / SCALE
  };
  const upper = Math.hypot(leg.knee[0] - leg.root[0], leg.knee[1] - leg.root[1]);
  const lower = Math.hypot(leg.ankle[0] - leg.knee[0], leg.ankle[1] - leg.knee[1]);
  const referenceLength = upper + lower;
  const required = Math.hypot(target.x - root.x, target.y - root.y);
  const extension = Math.max(1, required / (referenceLength - 1));
  const { joint } = solveJoint(root, target, upper * extension, lower * extension, 1);
  // A folded hind leg is foreshortened in this side projection. Keep the
  // texture upright so the hip and hock do not fold the mesh through itself.
  const tuck = !front ? sit : 0;
  const thigh = jointTransform(leg.root, root, leg.knee, joint);
  const shin = jointTransform(leg.knee, joint, leg.ankle, target);
  const paw = pointTransform(leg.ankle, target, foot.height * -0.015);
  const destination = leg.mesh.points.map(point => {
    const y = point[1];
    const a = blendPoints(thigh(point), shin(point), weight(y, leg.knee[1], 17));
    const flex = blendPoints(a, paw(point), weight(y, leg.ankle[1] - 6, 12));
    const u = Math.max(0, Math.min(1, (y - leg.root[1]) / (leg.ankle[1] - leg.root[1])));
    const folded = [
      point[0] + (root.x - leg.root[0]) * (1 - u) +
        (target.x - leg.ankle[0]) * u + Math.sin(u * Math.PI) * 18,
      y + (root.y - leg.root[1]) * (1 - u) + (target.y - leg.ankle[1]) * u
    ];
    return blendPoints(flex, folded, tuck);
  });
  for (const triangle of leg.mesh.triangles) {
    meshTriangle(ctx, leg.image, triangle.map(index => leg.mesh.points[index]),
      triangle.map(index => destination[index]));
  }
}

export function drawRig(ctx, rig, pose) {
  const sit = pose.sit || 0;
  ctx.save();
  ctx.translate(pose.x, FLOOR);
  ctx.scale(pose.facing * SCALE, SCALE);
  ctx.translate(-AX, -GROUND);
  ctx.beginPath();
  ctx.rect(-240, -100, 960, GROUND + 101);
  ctx.clip();
  rotated(ctx, rig.tail, [110, 178], { x: 110 + pose.hip.x + 43 * sit, y: 178 + pose.hip.y + 48 * sit }, pose.tail - 0.43 * sit);
  for (const [index, leg] of rig.legs.entries()) {
    if (!leg.near) limb(ctx, leg, pose.feet[index], pose);
  }
  ctx.save();
  // Shoulder and hip both drive the torso tilt. It stays behind the limbs.
  ctx.translate(294 + pose.shoulder.x + 6 * sit, 193 + pose.shoulder.y + 10 * sit);
  ctx.transform(1 - 0.19 * sit, (pose.shoulder.y - pose.hip.y - 44 * sit) / 170, 0, 1, 0, 0);
  ctx.drawImage(rig.torso, -294, -193);
  ctx.restore();
  for (const [index, leg] of rig.legs.entries()) {
    if (leg.near) limb(ctx, leg, pose.feet[index], pose);
  }
  rotated(ctx, rig.head, [309, 182], {
    x: 309 + pose.shoulder.x, y: 182 + pose.shoulder.y + 10 * sit
  }, pose.head + 0.06 * sit);
  ctx.restore();
}
