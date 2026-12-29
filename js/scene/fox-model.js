import { createCanvas } from './pixels.js';

const COLORS = [
  null,
  [74, 36, 22],
  [236, 122, 44],
  [255, 166, 92],
  [196, 90, 34],
  [176, 74, 28],
  [255, 240, 214],
  [45, 22, 16],
];

const OUTLINE = 1;
const FUR = 2;
const FUR_LIGHT = 3;
const FUR_SHADE = 4;
const FAR_FUR = 5;
const CREAM = 6;
const DARK = 7;

const FRAME_SIZE = 80;

const MODEL_BOUNDS = { left: -40, right: 26, top: -36, bottom: 6 };

const BODY_CENTER_Y = -13;
const THIGH = 5;
const SHANK = 5;
const HIND_FOOT = 3.6;
const UPPER_ARM = 5;
const FOREARM = 5;
const WRIST = 2.2;
const TAIL_SEGMENTS = 7;
const TAIL_LENGTH = 14;
const TAIL_RADII = [1.8, 2.6, 3.2, 3.4, 3.3, 2.7, 1.8, 1];

const LEGS = [
  { hip: { x: -6, y: 2 }, restX: -5, isFar: true, isFront: false },
  { hip: { x: 8, y: 2 }, restX: 9, isFar: true, isFront: true },
  { hip: { x: -8, y: 2 }, restX: -7.5, isFar: false, isFront: false },
  { hip: { x: 6, y: 2 }, restX: 6.5, isFar: false, isFront: true },
];

export const HANG_PIVOT = { x: 8, y: 0 };

export const FOX_SCALE = 0.65;

const TAU = Math.PI * 2;

function lerp(from, to, amount) {
  return from + (to - from) * amount;
}

function smoothstep(amount) {
  const clamped = Math.min(1, Math.max(0, amount));

  return clamped * clamped * (3 - 2 * clamped);
}

function rotate(point, angle) {
  const cos = Math.cos(angle);
  const sin = Math.sin(angle);

  return {
    x: point.x * cos - point.y * sin,
    y: point.x * sin + point.y * cos,
  };
}

function add(a, b) {
  return { x: a.x + b.x, y: a.y + b.y };
}

function spline(keys, time, loop = false) {
  const count = keys.length;
  let index = count - 2;

  for (let candidate = 0; candidate < count - 1; candidate += 1) {
    if (time <= keys[candidate + 1][0]) {
      index = candidate;
      break;
    }
  }

  const [startTime, p1] = keys[index];
  const [endTime, p2] = keys[index + 1];
  const before = index > 0 ? keys[index - 1][1] : loop ? keys[count - 2][1] : p1;
  const after = index + 2 < count ? keys[index + 2][1] : loop ? keys[1][1] : p2;
  const p0 = before;
  const p3 = after;
  const u = Math.min(1, Math.max(0, (time - startTime) / (endTime - startTime || 1)));

  return 0.5 * (
    2 * p1 +
    (-p0 + p2) * u +
    (2 * p0 - 5 * p1 + 4 * p2 - p3) * u * u +
    (-p0 + 3 * p1 - 3 * p2 + p3) * u * u * u
  );
}

const circle = (center, radius, color) => ({ type: 'circle', center, radius, color });

const ellipse = (center, radiusX, radiusY, angle, color, topColor) => ({
  type: 'ellipse',
  center,
  radiusX,
  radiusY,
  cos: Math.cos(angle),
  sin: Math.sin(angle),
  color,
  topColor,
});

const capsule = (start, end, radius, color) => ({ type: 'capsule', start, end, radius, color });

const triangle = (a, b, c, color) => ({ type: 'triangle', a, b, c, color });

function hitTest(shape, x, y) {
  switch (shape.type) {
    case 'circle': {
      const dx = x - shape.center.x;
      const dy = y - shape.center.y;

      return dx * dx + dy * dy <= shape.radius * shape.radius ? shape.color : 0;
    }

    case 'ellipse': {
      const dx = x - shape.center.x;
      const dy = y - shape.center.y;
      const u = (dx * shape.cos + dy * shape.sin) / shape.radiusX;
      const v = (-dx * shape.sin + dy * shape.cos) / shape.radiusY;

      if (u * u + v * v > 1) {
        return 0;
      }

      return shape.topColor && v < -0.35 ? shape.topColor : shape.color;
    }

    case 'capsule': {
      const { start, end } = shape;
      const segmentX = end.x - start.x;
      const segmentY = end.y - start.y;
      const lengthSquared = segmentX * segmentX + segmentY * segmentY || 1;
      const amount = Math.min(1, Math.max(0, ((x - start.x) * segmentX + (y - start.y) * segmentY) / lengthSquared));
      const dx = x - (start.x + segmentX * amount);
      const dy = y - (start.y + segmentY * amount);

      return dx * dx + dy * dy <= shape.radius * shape.radius ? shape.color : 0;
    }

    case 'triangle': {
      const { a, b, c } = shape;
      const side = (p, q) => (q.x - p.x) * (y - p.y) - (q.y - p.y) * (x - p.x);
      const first = side(a, b);
      const second = side(b, c);
      const third = side(c, a);
      const hasNegative = first < 0 || second < 0 || third < 0;
      const hasPositive = first > 0 || second > 0 || third > 0;

      return hasNegative && hasPositive ? 0 : shape.color;
    }

    default:
      return 0;
  }
}

const BENDS_FORWARD = 1;
const BENDS_BACKWARD = -1;

function solveJoint(start, end, firstLength, secondLength, side) {
  const dx = end.x - start.x;
  const dy = end.y - start.y;
  const length = Math.hypot(dx, dy) || 0.001;
  const reach = Math.min(length, firstLength + secondLength - 0.01);
  const along = (firstLength * firstLength - secondLength * secondLength + reach * reach) / (2 * reach);
  const offset = Math.sqrt(Math.max(0, firstLength * firstLength - along * along));
  const unitX = dx / length;
  const unitY = dy / length;

  return {
    x: start.x + unitX * along + unitY * offset * side,
    y: start.y + unitY * along - unitX * offset * side,
  };
}

function clamp(value, min, max) {
  return Math.min(max, Math.max(min, value));
}

function legShapes(hip, foot, leg) {
  const color = leg.isFar ? FAR_FUR : FUR;
  const lift = clamp(-foot.y / 6, 0, 1);

  if (leg.isFront) {
    const wrist = add(foot, rotate({ x: 0, y: -WRIST }, lift * 1.5));
    const elbow = solveJoint(hip, wrist, UPPER_ARM, FOREARM, BENDS_BACKWARD);

    return [
      capsule(hip, elbow, 1.9, color),
      capsule(elbow, wrist, 1.35, color),
      capsule(wrist, foot, 1.25, color),
      circle({ x: foot.x + 0.5, y: foot.y - 0.4 }, 1.3, DARK),
    ];
  }

  const hockAngle = clamp(-(foot.x - hip.x) * 0.09, -0.6, 0.8) + lift * 0.5;
  const hock = add(foot, rotate({ x: -0.6, y: -HIND_FOOT }, hockAngle));
  const knee = solveJoint(hip, hock, THIGH, SHANK, BENDS_FORWARD);

  return [
    capsule(hip, knee, 2.4, color),
    capsule(knee, hock, 1.4, color),
    capsule(hock, foot, 1.25, color),
    circle({ x: foot.x + 0.5, y: foot.y - 0.4 }, 1.3, DARK),
  ];
}

function tailShapes(base, angle, bend) {
  const shapes = [];
  let point = base;
  let direction = angle;

  for (let index = 0; index <= TAIL_SEGMENTS; index += 1) {
    const color = index >= TAIL_SEGMENTS - 2 ? CREAM : FUR;

    shapes.push(circle(point, TAIL_RADII[index], color));

    direction += bend / TAIL_SEGMENTS;
    point = add(point, {
      x: -Math.cos(direction) * (TAIL_LENGTH / TAIL_SEGMENTS),
      y: -Math.sin(direction) * (TAIL_LENGTH / TAIL_SEGMENTS),
    });
  }

  return shapes;
}

function headShapes(center, tilt) {
  const at = (x, y) => add(center, rotate({ x, y }, tilt));

  return [
    triangle(at(-3, -2), at(-2, -8.5), at(1, -3), FUR_SHADE),
    circle(center, 4.6, FUR),
    ellipse(at(4.6, 1.3), 4.2, 2.3, tilt + 0.1, FUR),
    ellipse(at(3.2, 2.7), 3.8, 1.5, tilt + 0.05, CREAM),
    triangle(at(-0.6, -3), at(2, -9.5), at(3.6, -2.4), FUR),
    triangle(at(0.7, -3.6), at(2, -7.4), at(2.8, -3.1), DARK),
    circle(at(2.3, -1.1), 0.8, DARK),
    circle(at(8.5, 0.5), 0.95, DARK),
  ];
}

function buildShapes(pose) {
  const spine = pose.spine ?? 0;
  const bodyCenter = { x: 0, y: BODY_CENTER_Y + pose.bob };
  const onBody = (x, y) => add(bodyCenter, rotate({ x, y }, pose.tilt));

  const hips = LEGS.map((leg) => onBody(leg.hip.x + (leg.isFront ? 1 : -1) * spine * 1.4, leg.hip.y));
  const legs = LEGS.map((leg, index) => legShapes(hips[index], pose.feet[index], leg));

  const neck = onBody(9 + spine * 1.1, -3);
  const headCenter = { x: neck.x + 3, y: neck.y - 5 + pose.headBob };

  return [
    ...legs[0],
    ...legs[1],
    ...tailShapes(onBody(-10 - spine * 1.3, -1), pose.tailAngle, pose.tailBend),
    ellipse(bodyCenter, 11 + spine * 1.2, 5.6 - spine * 0.3, pose.tilt, FUR, FUR_LIGHT),
    ellipse(onBody(1.5, 3), 7.5 + spine, 2.2, pose.tilt, CREAM),
    ...legs[2],
    ...legs[3],
    circle(onBody(8.5 + spine * 1.1, 0.5), 3.6, CREAM),
    ...headShapes(headCenter, pose.headTilt + pose.tilt * 0.5),
  ];
}

function rasterize(pose, view) {
  const shapes = buildShapes(pose);
  const size = FRAME_SIZE;
  const cells = new Uint8Array(size * size);
  const cos = Math.cos(-view.angle);
  const sin = Math.sin(-view.angle);
  const scaleX = view.scaleX * view.scale;
  const scaleY = view.scale;

  for (let row = 0; row < size; row += 1) {
    for (let column = 0; column < size; column += 1) {
      const offsetX = column + 0.5 - view.anchor.x;
      const offsetY = row + 0.5 - view.anchor.y;

      const x = (offsetX * cos - offsetY * sin) / scaleX + view.pivot.x;
      const y = (offsetX * sin + offsetY * cos) / scaleY + view.pivot.y;

      if (x < MODEL_BOUNDS.left || x > MODEL_BOUNDS.right || y < MODEL_BOUNDS.top || y > MODEL_BOUNDS.bottom) {
        continue;
      }

      for (let index = shapes.length - 1; index >= 0; index -= 1) {
        const color = hitTest(shapes[index], x, y);

        if (color) {
          cells[row * size + column] = color;
          break;
        }
      }
    }
  }

  return paintCells(cells, size);
}

function paintCells(cells, size) {
  const canvas = createCanvas(size, size);
  const context = canvas.getContext('2d');
  const image = context.createImageData(size, size);

  const isFilled = (column, row) =>
    column >= 0 && column < size && row >= 0 && row < size && cells[row * size + column] > OUTLINE;

  for (let row = 0; row < size; row += 1) {
    for (let column = 0; column < size; column += 1) {
      let color = cells[row * size + column];

      if (!color) {
        const touchesFox =
          isFilled(column - 1, row) ||
          isFilled(column + 1, row) ||
          isFilled(column, row - 1) ||
          isFilled(column, row + 1);

        color = touchesFox ? OUTLINE : 0;
      }

      if (color) {
        const offset = (row * size + column) * 4;
        const [red, green, blue] = COLORS[color];

        image.data[offset] = red;
        image.data[offset + 1] = green;
        image.data[offset + 2] = blue;
        image.data[offset + 3] = 255;
      }
    }
  }

  context.putImageData(image, 0, 0);

  return canvas;
}

const restFeet = () => LEGS.map((leg) => ({ x: leg.restX, y: 0 }));

function idlePose(time) {
  const breath = Math.sin(time * TAU);

  return {
    bob: -0.4 * breath,
    tilt: 0,
    spine: 0,
    feet: restFeet(),
    tailAngle: 0.55 + 0.2 * Math.sin(time * TAU + 0.6),
    tailBend: 0.9,
    headBob: 0.35 * Math.sin(time * TAU + 1),
    headTilt: 0.05 * Math.sin(time * TAU * 0.5),
  };
}

const GALLOP_TOUCHDOWN = [0.08, 0.45, 0, 0.53];

const HIND_STRIDE = {
  stance: 0.28,
  reach: 5,
  push: -5,
  swingX: [[0.28, -5], [0.4, -9], [0.62, -4], [0.84, 6], [1, 5]],
  swingY: [[0.28, 0], [0.4, -2], [0.62, -6.5], [0.84, -3.5], [1, 0]],
};

const FRONT_STRIDE = {
  stance: 0.25,
  reach: 6,
  push: -4,
  swingX: [[0.25, -4], [0.4, -7], [0.56, -2.5], [0.8, 6.5], [0.92, 8], [1, 6]],
  swingY: [[0.25, 0], [0.4, -3.5], [0.56, -7], [0.8, -4.5], [0.92, -1.5], [1, 0]],
};

const GALLOP_SPINE = [[0, -0.6], [0.2, 0], [0.4, 1], [0.6, 0.2], [0.85, -1], [1, -0.6]];
const GALLOP_BOB = [[0, 0], [0.15, 0.7], [0.38, -1.1], [0.52, -0.2], [0.64, 0.6], [0.88, -1.3], [1, 0]];
const GALLOP_TILT = [[0, -0.07], [0.25, -0.02], [0.45, 0], [0.58, 0.07], [0.8, 0.02], [1, -0.07]];

function gallopFoot(leg, index, time) {
  const stride = leg.isFront ? FRONT_STRIDE : HIND_STRIDE;
  const phase = (((time - GALLOP_TOUCHDOWN[index]) % 1) + 1) % 1;

  if (phase < stride.stance) {
    return {
      x: leg.hip.x + lerp(stride.reach, stride.push, phase / stride.stance),
      y: 0,
    };
  }

  return {
    x: leg.hip.x + spline(stride.swingX, phase),
    y: Math.min(0, spline(stride.swingY, phase)),
  };
}

function runPose(time) {
  const bob = spline(GALLOP_BOB, time, true);
  const lagged = (time + 0.92) % 1;

  return {
    bob,
    tilt: spline(GALLOP_TILT, time, true),
    spine: spline(GALLOP_SPINE, time, true),
    feet: LEGS.map((leg, index) => gallopFoot(leg, index, time)),
    tailAngle: 0.2 + 0.12 * Math.sin((time - 0.25) * TAU),
    tailBend: 0.4 + 0.15 * Math.sin((time - 0.35) * TAU),

    headBob: -0.5 * spline(GALLOP_BOB, lagged, true),
    headTilt: 0.04 * Math.sin((time - 0.1) * TAU),
  };
}

function crouchPose(time) {
  const amount = smoothstep(time);

  return {
    bob: 3 * amount,
    tilt: -0.08 * amount,
    spine: -0.6 * amount,
    feet: LEGS.map((leg) => ({ x: leg.restX + (leg.isFront ? -1 : 1.5) * amount, y: 0 })),
    tailAngle: lerp(0.55, 0.05, amount),
    tailBend: lerp(0.9, 0.4, amount),
    headBob: 0.6 * amount,
    headTilt: 0.1 * amount,
  };
}

function jumpPose(time) {
  const hind = (leg) => ({
    x: leg.restX + spline([[0, -6], [0.15, -6.5], [0.45, -2], [0.75, 1.5], [1, 1]], time),
    y: spline([[0, 1.5], [0.15, 0.5], [0.45, -4.5], [0.75, -4], [1, -2]], time),
  });

  const front = (leg) => ({
    x: leg.restX + spline([[0, 1], [0.2, 0.5], [0.45, 3.5], [0.75, 5.5], [1, 4]], time),
    y: spline([[0, -6], [0.2, -6.5], [0.45, -4.5], [0.75, 0], [1, 1]], time),
  });

  return {
    bob: 0,
    tilt: spline([[0, -0.32], [0.2, -0.22], [0.5, 0], [0.8, 0.2], [1, 0.24]], time),
    spine: spline([[0, 1], [0.2, 0.8], [0.5, 0], [0.8, 0.6], [1, 0.4]], time),
    feet: LEGS.map((leg) => (leg.isFront ? front(leg) : hind(leg))),
    tailAngle: spline([[0, 0], [0.3, 0.2], [0.6, 0.35], [1, 0.45]], time),
    tailBend: 0.6,
    headBob: 0,
    headTilt: spline([[0, -0.2], [0.5, 0], [1, 0.12]], time),
  };
}

function landPose(time) {
  return {
    bob: spline([[0, 0], [0.3, 1.2], [0.6, 2], [1, 0]], time),
    tilt: spline([[0, 0.24], [0.3, 0.18], [0.6, 0], [1, 0]], time),
    spine: spline([[0, 0.4], [0.4, -0.4], [1, 0]], time),
    feet: LEGS.map((leg) => {
      if (leg.isFront) {
        return { x: leg.restX + spline([[0, 4], [0.35, 1], [1, 0]], time), y: 0 };
      }

      return {
        x: leg.restX + spline([[0, 1], [0.3, 2], [0.55, 0], [1, 0]], time),
        y: Math.min(0, spline([[0, -2], [0.3, -2.5], [0.55, 0], [1, 0]], time)),
      };
    }),
    tailAngle: spline([[0, 0.45], [0.4, 0.25], [0.75, 0.6], [1, 0.55]], time),
    tailBend: spline([[0, 0.6], [1, 0.9]], time),
    headBob: spline([[0, 0], [0.5, 0.6], [1, 0]], time),
    headTilt: spline([[0, 0.12], [0.5, 0.05], [1, 0]], time),
  };
}

function pouncePose(time) {
  const hind = (leg) => ({
    x: leg.restX + spline([[0, -6], [0.2, -7], [0.5, -6], [1, -7.5]], time),
    y: spline([[0, 1.5], [0.2, 0], [0.5, -2], [1, -3]], time),
  });

  const front = (leg) => ({
    x: leg.restX + spline([[0, 1], [0.25, 1], [0.5, 5], [0.7, 8], [1, 8.5]], time) + (leg.isFar ? -0.8 : 0),
    y: spline([[0, -6], [0.25, -6.5], [0.5, -5], [0.7, -4.5], [1, -4.5]], time),
  });

  return {
    bob: 0,
    tilt: 0,
    spine: spline([[0, 1], [0.3, 0.6], [0.6, 0.8], [1, 1]], time),
    feet: LEGS.map((leg) => (leg.isFront ? front(leg) : hind(leg))),
    tailAngle: spline([[0, 0.05], [0.4, 0.5], [0.7, 0.9], [1, 1]], time),
    tailBend: spline([[0, 0.5], [1, 1]], time),
    headBob: 0,
    headTilt: spline([[0, -0.25], [0.5, 0], [1, 0.25]], time),
  };
}

const POUNCE_ANGLE = [[0, -0.5], [0.3, -0.25], [0.5, 0.2], [0.7, 1], [1, 1.3]];

function hangPose(time) {
  return {
    bob: 0,
    tilt: 0,
    spine: 0.5,
    feet: LEGS.map((leg, index) => {
      if (leg.isFront) {
        return { x: HANG_PIVOT.x + (leg.isFar ? 1.5 : 0), y: 0 };
      }

      const angle = (time * 2 + index * 0.27) * TAU;

      return {
        x: leg.restX - 3 + Math.sin(angle) * 4,
        y: -Math.max(0, Math.cos(angle)) * 3.5,
      };
    }),
    tailAngle: -0.3 + 0.25 * Math.sin(time * TAU),
    tailBend: -0.4,
    headBob: 0,
    headTilt: -0.1,
  };
}

function blendPoses(from, to, amount) {
  return {
    bob: lerp(from.bob, to.bob, amount),
    tilt: lerp(from.tilt, to.tilt, amount),
    spine: lerp(from.spine, to.spine, amount),
    feet: from.feet.map((foot, index) => ({
      x: lerp(foot.x, to.feet[index].x, amount),
      y: lerp(foot.y, to.feet[index].y, amount),
    })),
    tailAngle: lerp(from.tailAngle, to.tailAngle, amount),
    tailBend: lerp(from.tailBend, to.tailBend, amount),
    headBob: lerp(from.headBob, to.headBob, amount),
    headTilt: lerp(from.headTilt, to.headTilt, amount),
  };
}

const STANDING_VIEW = {
  pivot: { x: 0, y: 0 },
  anchor: { x: 40, y: 58 },
  angle: 0,
  scaleX: 1,
  scale: FOX_SCALE,
};

const PIVOT_ANCHOR = { x: 46, y: 34 };

const cycle = (count, build) => ({ count, through: false, build });
const once = (count, build) => ({ count, through: true, build });

function sampleTime(animation, index) {
  return animation.through ? index / (animation.count - 1) : index / animation.count;
}

const HEAD_POSITION = { x: 12, y: -21 };

const GAZE_UP = -0.9;
const GAZE_DOWN = 0.3;

const GAZE_STEP = 0.12;

const LOOKING_ANIMATIONS = new Set(['idle', 'run', 'crouch', 'jump', 'land']);

function gazeSteps(target) {
  const angle = Math.atan2(target.y - HEAD_POSITION.y, target.x - HEAD_POSITION.x);

  return Math.round(clamp(angle, GAZE_UP, GAZE_DOWN) / GAZE_STEP);
}

function lookingPose(pose, gaze) {
  return {
    ...pose,
    headTilt: pose.headTilt + gaze - pose.tilt * 0.5,
    headBob: pose.headBob + Math.min(0, gaze) * 1.5,
  };
}

export function createFoxAnimations() {
  const draw = (animation, index, gaze) => {
    const { pose, view } = animation.build(sampleTime(animation, index));
    const posed = gaze === null ? pose : lookingPose(pose, gaze);

    return { image: rasterize(posed, view), anchorX: view.anchor.x, anchorY: view.anchor.y };
  };

  const ahead = Object.fromEntries(
    Object.entries(ANIMATIONS).map(([name, animation]) => [
      name,
      Array.from({ length: animation.count }, (_, index) => draw(animation, index, null)),
    ]),
  );

  const turned = new Map();

  return {
    frameAt(name, time, lookAt = null) {
      const animation = ANIMATIONS[name];
      const index = Math.min(animation.count - 1, Math.floor(time * animation.count));

      if (!lookAt || !LOOKING_ANIMATIONS.has(name)) {
        return ahead[name][index];
      }

      const steps = gazeSteps({ x: lookAt.x / FOX_SCALE, y: lookAt.y / FOX_SCALE });
      const key = `${name}:${index}:${steps}`;

      if (!turned.has(key)) {
        turned.set(key, draw(animation, index, steps * GAZE_STEP));
      }

      return turned.get(key);
    },
  };
}

const ANIMATIONS = {
  idle: cycle(20, (time) => ({ pose: idlePose(time), view: STANDING_VIEW })),

  run: cycle(16, (time) => ({ pose: runPose(time), view: STANDING_VIEW })),

  crouch: once(16, (time) => ({ pose: crouchPose(time), view: STANDING_VIEW })),

  jump: once(24, (time) => ({ pose: jumpPose(time), view: STANDING_VIEW })),

  land: once(16, (time) => ({ pose: landPose(time), view: STANDING_VIEW })),

  hang: cycle(16, (time) => ({
    pose: hangPose(time),
    view: {
      pivot: HANG_PIVOT,
      anchor: PIVOT_ANCHOR,
      angle: -Math.PI / 2 + 0.06 * Math.sin(time * TAU),
      scaleX: 1,
      scale: FOX_SCALE,
    },
  })),

  pullUp: once(20, (time) => ({
    pose: blendPoses(hangPose(0), idlePose(0), smoothstep(time)),
    view: {
      pivot: HANG_PIVOT,
      anchor: PIVOT_ANCHOR,
      angle: lerp(-Math.PI / 2, 0, smoothstep(time)),
      scaleX: 1,
      scale: FOX_SCALE,
    },
  })),

  pounce: once(28, (time) => ({
    pose: pouncePose(time),
    view: {
      pivot: { x: 0, y: BODY_CENTER_Y },
      anchor: { x: 40, y: 40 },
      angle: spline(POUNCE_ANGLE, time),
      scaleX: 1,
      scale: FOX_SCALE,
    },
  })),
};
