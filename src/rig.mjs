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

function drawArticulatedRig(ctx, rig, pose) {
  const sit = pose.sit || 0;
  const hipFold = rig.layered ? 1.22 : 1;
  const hipCompression = rig.seatedBody ? 0.52 : 0.19 * hipFold;
  const approach = rig.layered ? pose.mealApproach || 0 : 0;
  ctx.save();
  ctx.translate(pose.x, FLOOR);
  ctx.scale(pose.facing * SCALE, SCALE);
  ctx.translate(-AX, -GROUND);
  ctx.beginPath();
  ctx.rect(-240, -100, 960, GROUND + 101);
  ctx.clip();
  const tailX = rig.seatedBody ? 150 : 43;
  const tailY = rig.seatedBody ? 105 : 48;
  rotated(ctx, rig.tail, [110, 178], { x: 110 + pose.hip.x + tailX * sit - 7 * approach,
    y: 178 + pose.hip.y + tailY * sit - 25 * approach }, pose.tail - 0.43 * sit);
  for (const [index, leg] of rig.legs.entries()) {
    if (!leg.near || (rig.layered && index === 0)) limb(ctx, leg, pose.feet[index], pose);
  }
  ctx.save();
  // Shoulder and hip both drive the torso tilt. It stays behind the limbs.
  ctx.translate(294 + pose.shoulder.x + 6 * sit, 193 + pose.shoulder.y + 10 * sit - 12 * approach);
  ctx.transform(1 - hipCompression * sit, (pose.shoulder.y - pose.hip.y - 44 * hipFold * sit) / 170, 0, 1, 0, 0);
  ctx.drawImage(rig.torso, -294, -193);
  ctx.restore();
  for (const [index, leg] of rig.legs.entries()) {
    if (leg.near && !(rig.layered && index === 0)) limb(ctx, leg, pose.feet[index], pose);
  }
  rotated(ctx, rig.head, [309, 182], {
    x: 309 + pose.shoulder.x - 12 * approach, y: 182 + pose.shoulder.y + 10 * sit - 12 * approach
  }, pose.head + 0.06 * sit + 0.07 * approach);
  ctx.restore();
}

function drawSeatedBody(ctx, rig, pose) {
  ctx.save();
  ctx.translate(pose.x, FLOOR);
  ctx.scale(pose.facing * SCALE, SCALE);
  ctx.translate(-AX, -GROUND);
  ctx.drawImage(rig.seatedBody, 0, 0);
  rotated(ctx, rig.head, [309, 182], { x: 309, y: 193 }, pose.head + 0.06);
  ctx.restore();
}

let compositionLayers;

export function drawRig(ctx, rig, pose) {
  const seat = rig.seatedBody ? Math.max(0, Math.min(1, ((pose.sit || 0) - 0.60) / 0.40)) : 0;
  if (!seat) return drawArticulatedRig(ctx, rig, pose);
  if (seat === 1) return drawSeatedBody(ctx, rig, pose);

  const opacity = seat * seat * (3 - 2 * seat);
  composeRig(ctx, opacity, layer => drawRegisteredContour(layer, pose, seatOffsets[0], opacity,
    cutout => drawArticulatedRig(cutout, rig, pose)), layer =>
    drawRegisteredContour(layer, pose, seatOffsets[1], 1 - opacity,
      cutout => drawSeatedBody(cutout, rig, pose)));
}

// Landmarks are in stage pixels relative to the cat: rig contour, feed-0
// contour, and influence radius. They follow the silhouette above the paws.
const mealLandmarks = [
  [[-122, 160], [-112, 157], 31], [[-100, 177], [-83, 177], 25],
  [[-146, 192], [-148, 193], 28], [[-113, 197], [-108, 204], 24],
  [[-80, 226], [-94, 238], 29], [[-56, 233], [-54, 222], 43],
  [[-106, 259], [-119, 269], 39], [[22, 135], [7, 152], 30],
  [[80, 133], [74, 135], 25], [[91, 197], [89, 198], 24],
  [[125, 207], [124, 198], 28], [[74, 251], [85, 249], 29],
  [[11, 235], [18, 232], 33], [[22, 253], [37, 253], 33],
  [[47, 286], [54, 289], 28]
];

const seatLandmarks = [
  [[-49, 243], [-17, 249], 33], [[-68, 267], [-40, 273], 28],
  [[-52, 298], [-27, 309], 29], [[-37, 286], [-2, 283], 39],
  [[-23, 308], [4, 313], 28], [[17, 280], [44, 282], 27],
  [[44, 286], [66, 286], 27]
];

const turnProfileLandmarks = [
  [[-67, 170], [-45, 185], 33], [[-108, 217], [-78, 221], 32],
  [[-67, 241], [-43, 252], 30], [[-69, 263], [-53, 267], 30],
  [[-29, 232], [-19, 238], 35], [[17, 137], [16, 158], 30],
  [[51, 135], [82, 140], 28], [[77, 186], [67, 199], 25],
  [[103, 197], [93, 204], 24], [[70, 235], [71, 240], 25],
  [[51, 269], [62, 271], 29]
];

export function turnFrontOffset(x, y, fromFront) {
  // The head leads the turn. Fade the horizontal shift down the chest so
  // the change in perspective does not carry the soles along with the face.
  const aboveFeet = 1 - weight(y, 266, 51);
  const towardsFace = fromFront ? 1 : weight(x, 6, 79);
  return [(fromFront ? 55 : -55) * aboveFeet * towardsFace, 0];
}

export function turnProfileOffset(x, y, fromQuarter) {
  return contourOffset(turnProfileLandmarks, x, y, fromQuarter);
}

export function seatContourOffset(x, y, fromSeated) {
  const offset = contourOffset(seatLandmarks, x, y, fromSeated);
  const belowHead = weight(y, 263, 16);
  return offset.map(value => value * belowHead);
}

export function mealContourOffset(x, y, fromStanding) {
  return contourOffset(mealLandmarks, x, y, fromStanding);
}

function contourOffset(landmarks, x, y, fromDrawing) {
  let total = 0.15;
  let dx = 0;
  let dy = 0;
  for (const [rig, drawing, radius] of landmarks) {
    const [from, to] = fromDrawing ? [drawing, rig] : [rig, drawing];
    const distance = ((x - from[0]) ** 2 + (y - from[1]) ** 2) / radius ** 2;
    const influence = Math.exp(-2.2 * distance);
    total += influence;
    dx += influence * (to[0] - from[0]);
    dy += influence * (to[1] - from[1]);
  }
  const upperBody = 1 - weight(y, 305, 13);
  return [dx * upperBody / total, dy * upperBody / total];
}

let contourCutout;
const contourMesh = makeMesh([-161, 112, 144, 349]);
const mealOffsets = [false, true].map(reverse =>
  contourMesh.points.map(([x, y]) => mealContourOffset(x, y, reverse)));
const seatOffsets = [false, true].map(reverse =>
  contourMesh.points.map(([x, y]) => seatContourOffset(x, y, reverse)));
const turnProfileOffsets = [false, true].map(reverse =>
  contourMesh.points.map(([x, y]) => turnProfileOffset(x, y, reverse)));
const turnFrontOffsets = [false, true].map(reverse =>
  contourMesh.points.map(([x, y]) => turnFrontOffset(x, y, reverse)));

function drawRegisteredContour(layer, pose, offsets, amount, paint) {
  if (!contourCutout) {
    const canvas = document.createElement('canvas');
    canvas.width = layer.canvas.width;
    canvas.height = layer.canvas.height;
    contourCutout = canvas.getContext('2d');
  }
  contourCutout.clearRect(0, 0, contourCutout.canvas.width, contourCutout.canvas.height);
  paint(contourCutout);
  const source = contourMesh.points.map(([x, y]) => [pose.x + x * pose.facing, y]);
  const target = source.map(([x, y], i) => [
    x + offsets[i][0] * amount * pose.facing, y + offsets[i][1] * amount
  ]);
  if (pose.facing === 1) {
    for (const triangle of contourMesh.triangles) {
      meshTriangle(layer, contourCutout.canvas, triangle.map(i => source[i]), triangle.map(i => target[i]));
    }
  } else {
    // Restore the grid's left-to-right winding for the mirrored projection.
    for (let i = 0; i < contourMesh.triangles.length; i += 2) {
      const [a, b, d] = contourMesh.triangles[i];
      const c = contourMesh.triangles[i + 1][2];
      for (const triangle of [[b, a, c], [b, c, d]]) {
        meshTriangle(layer, contourCutout.canvas, triangle.map(index => source[index]),
          triangle.map(index => target[index]));
      }
    }
  }
}

export function drawMealBridge(ctx, rig, pose, standing) {
  const phase = pose.mealBridge;
  composeRig(ctx, phase, layer => drawRegisteredContour(layer, pose, mealOffsets[0], phase,
    cutout => drawArticulatedRig(cutout, rig, pose)), layer =>
    drawRegisteredContour(layer, pose, mealOffsets[1], 1 - phase, cutout => {
      cutout.save();
      cutout.translate(pose.x, FLOOR);
      cutout.scale(pose.facing * SCALE, SCALE);
      cutout.drawImage(standing, -standing.width / 2, -GROUND);
      cutout.restore();
    }));
}

function composeRig(ctx, opacity, drawBefore, drawAfter) {
  if (!compositionLayers) {
    compositionLayers = Array.from({ length: 2 }, () => {
      const canvas = document.createElement('canvas');
      canvas.width = ctx.canvas.width;
      canvas.height = ctx.canvas.height;
      return canvas.getContext('2d');
    });
  }
  const [cutout, combined] = compositionLayers;
  const { width, height } = cutout.canvas;
  combined.clearRect(0, 0, width, height);
  combined.save();
  combined.globalCompositeOperation = 'lighter';
  cutout.clearRect(0, 0, width, height);
  drawBefore(cutout);
  combined.globalAlpha = 1 - opacity;
  combined.drawImage(cutout.canvas, 0, 0);
  cutout.clearRect(0, 0, width, height);
  drawAfter(cutout);
  combined.globalAlpha = opacity;
  combined.drawImage(cutout.canvas, 0, 0);
  combined.restore();
  ctx.drawImage(combined.canvas, 0, 0);
}

// Register both cutout segments in the same bind pose as the v0.4 solver.
// The lower piece is mirrored so the toes point towards the head.
function registerSegment(ctx, image, sourceStart, sourceEnd, start, end, width, mirror = false) {
  const x = fraction => image.width * (mirror ? 1 - fraction : fraction);
  const a = [x(sourceStart[0]), image.height * sourceStart[1]];
  const b = [x(sourceEnd[0]), image.height * sourceEnd[1]];
  // Preserve horizontal paw contours when the reference segments lean.
  const scaleX = (mirror ? -1 : 1) * width / image.width;
  const scaleY = (end[1] - start[1]) / (b[1] - a[1]);
  const lean = (end[0] - start[0] - scaleX * (b[0] - a[0])) / (b[1] - a[1]);
  ctx.save();
  if (mirror) {
    ctx.beginPath();
    ctx.rect(0, 0, 486, end[1] + 0.55);
    ctx.clip();
  }
  ctx.transform(scaleX, 0, lean, scaleY,
    start[0] - scaleX * a[0] - lean * a[1], start[1] - scaleY * a[1]);
  ctx.drawImage(image, 0, 0);
  ctx.restore();
  if (!mirror) return;
  // Below the ankle, the sole keeps the original horizontal section.
  ctx.save();
  ctx.beginPath();
  ctx.rect(0, end[1], 486, 337 - end[1]);
  ctx.clip();
  ctx.transform(scaleX, 0, 0, Math.abs(scaleX), end[0] - scaleX * b[0],
    end[1] - Math.abs(scaleX) * b[1]);
  ctx.drawImage(image, 0, 0);
  ctx.restore();
}

function registeredLayer(paint) {
  const layer = document.createElement('canvas');
  layer.width = 486;
  layer.height = 337;
  paint(layer.getContext('2d'));
  return layer;
}

export const characterAssets = [
  'part-head-side', 'part-torso', 'part-tail-curve',
  ...['front', 'hind'].flatMap(kind =>
    ['upper', 'lower'].flatMap(segment =>
      ['near', 'far'].map(side => `part-${kind}-${segment}-${side}`))),
  'pose-stand-side', 'pose-stand-quarter', 'pose-stand-front', 'pose-sit-side'
];

export function makeCharacterRig(images) {
  const head = registeredLayer(ctx => ctx.drawImage(images['part-head-side'], 247, 20, 200, 185));
  const torso = registeredLayer(ctx => ctx.drawImage(images['part-torso'], 78, 159, 258, 105));
  const tail = registeredLayer(ctx => {
    ctx.translate(132, 199);
    ctx.scale(-1, 1);
    ctx.drawImage(images['part-tail-curve'], -8, -119, 115, 135);
  });
  const legs = parts.map(leg => {
    const kind = leg.id.startsWith('delantera') ? 'front' : 'hind';
    const side = leg.near ? 'near' : 'far';
    const upper = images[`part-${kind}-upper-${side}`];
    const lower = images[`part-${kind}-lower-${side}`];
    const image = registeredLayer(ctx => {
      if (!leg.near) ctx.filter = 'brightness(0.82) saturate(0.89)';
      registerSegment(ctx, lower, [0.64, 0.12], [0.63, 0.66], leg.knee, leg.ankle,
        kind === 'front' ? 45 : 49, true);
      registerSegment(ctx, upper, [0.56, 0.16], [0.45, 0.84], leg.root, leg.knee,
        kind === 'front' ? 53 : 69);
    });
    const data = image.getContext('2d').getImageData(0, 0, image.width, image.height).data;
    const bounds = [image.width, image.height, 0, 0];
    for (let y = 0; y < image.height; y++) {
      for (let x = 0; x < image.width; x++) {
        if (data[(y * image.width + x) * 4 + 3] < 2) continue;
        bounds[0] = Math.min(bounds[0], x);
        bounds[1] = Math.min(bounds[1], y);
        bounds[2] = Math.max(bounds[2], x + 1);
        bounds[3] = Math.max(bounds[3], y + 1);
      }
    }
    return { ...leg, image, mesh: makeMesh(bounds), floor: bounds[3] };
  });
  const seatedBody = registeredLayer(ctx => {
    const pose = images['pose-sit-side'];
    // Keep the side illustration's seated body and tail, below the jaw.
    ctx.translate(177, 52);
    ctx.scale(0.88, 0.88);
    ctx.clip(new Path2D('M 0 151 H 96 Q 126 163 158 160 Q 182 158 202 143 L 242 153 V 304 H 0 Z'));
    ctx.drawImage(pose, 0, 0, 242, 304);
  });
  return { head, torso, tail, legs, seatedBody, layered: true };
}

// Registrations use chest/hip balance and ground contact rather than crop centers.
const viewAnchors = {
  'stand-side': [0.51, 201],
  'stand-quarter': [0.45, 196],
  'stand-front': [0.30, 201],
  'sit-side': [0.49, 193]
};

function drawCharacterView(ctx, images, pose, view) {
  const image = images['pose-' + view];
  const [anchor, height] = viewAnchors[view];
  const width = height * image.width / image.height;
  ctx.save();
  ctx.translate(pose.x, FLOOR);
  ctx.scale(view === 'stand-front' ? 1 : pose.facing, 1);
  ctx.drawImage(image, -width * anchor, -height, width, height);
  ctx.restore();
}

let turnBuffer;

export function drawCharacterTurn(ctx, images, rig, pose) {
  const side = pose.turn.find(layer => layer.view === 'stand-side');
  const quarter = pose.turn.find(layer => layer.view === 'stand-quarter');
  if (side && quarter) {
    const oriented = { ...pose, facing: side.facing };
    const phase = quarter.opacity;
    return composeRig(ctx, phase,
      layer => drawRegisteredContour(layer, oriented, turnProfileOffsets[0], phase,
        cutout => drawCharacterView(cutout, images, oriented, side.view)),
      layer => drawRegisteredContour(layer, oriented, turnProfileOffsets[1], 1 - phase,
        cutout => drawCharacterView(cutout, images, oriented, quarter.view)));
  }
  const front = pose.turn.find(layer => layer.view === 'stand-front');
  if (quarter && front) {
    const oriented = { ...pose, facing: quarter.facing };
    const phase = front.opacity;
    return composeRig(ctx, phase,
      layer => drawRegisteredContour(layer, oriented, turnFrontOffsets[0], phase,
        cutout => drawCharacterView(cutout, images, oriented, quarter.view)),
      layer => drawRegisteredContour(layer, oriented, turnFrontOffsets[1], 1 - phase,
        cutout => drawCharacterView(cutout, images, oriented, front.view)));
  }
  if (!turnBuffer) {
    turnBuffer = document.createElement('canvas');
    turnBuffer.width = ctx.canvas.width;
    turnBuffer.height = ctx.canvas.height;
  }
  const buffer = turnBuffer.getContext('2d');
  buffer.clearRect(0, 0, turnBuffer.width, turnBuffer.height);
  buffer.save();
  // Add premultiplied layers on transparency before compositing once over the floor.
  buffer.globalCompositeOperation = 'lighter';
  for (const layer of pose.turn) {
    buffer.globalAlpha = layer.opacity;
    const oriented = { ...pose, facing: layer.facing };
    if (layer.view) drawCharacterView(buffer, images, oriented, layer.view);
    else {
      // Draw the articulated layer at full opacity in isolation. Otherwise
      // internal overlaps would accumulate at the transition.
      buffer.save();
      const cutout = getTurnCutout(turnBuffer);
      cutout.clearRect(0, 0, turnBuffer.width, turnBuffer.height);
      drawRig(cutout, rig, oriented);
      buffer.drawImage(cutout.canvas, 0, 0);
      buffer.restore();
    }
  }
  buffer.restore();
  ctx.drawImage(turnBuffer, 0, 0);
}

let turnCutout;

function getTurnCutout(buffer) {
  if (!turnCutout) {
    turnCutout = document.createElement('canvas');
    turnCutout.width = buffer.width;
    turnCutout.height = buffer.height;
  }
  return turnCutout.getContext('2d');
}
