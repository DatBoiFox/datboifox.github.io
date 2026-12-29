import { FOX_SCALE, HANG_PIVOT } from './fox-model.js';

export const STAGE_WIDTH = 384;
export const STAGE_HEIGHT = 112;

export const GROUND_Y = 104;

export const BUSH_X = 50;

export const COLUMNS = [
  { x: 150, top: GROUND_Y - 20 },
  { x: 200, top: GROUND_Y - 34 },
  { x: 252, top: GROUND_Y - 48 },
];

export const CAPITAL_HALF_WIDTH = 9;

export const COTTAGE_X = 104;

const CROUCHED_BODY_HEIGHT = 10 * FOX_SCALE;

const PAW_OFFSET = HANG_PIVOT.x * FOX_SCALE;

const CATCH_OVERSHOOT = 7;

const IDLE_DELAY = 12000;

const LEVEL_UP_DURATION = 1700;
const BUSH_LEAVES_DURATION = 2000;
const CROUCH_DURATION = 150;
const DUST_DURATION = 420;

const POUNCE_CROUCH = 520;
const POUNCE_DURATION = 1150;
const POUNCE_PEAK_Y = 26;
const POUNCE_END = { x: 326, y: 98 };

const PORTAL_CROSSING = 0.8;
const PORTAL_OPEN_DURATION = 380;
const PORTAL_CLOSE_DURATION = 420;

const RUN_CYCLE = 380;
const IDLE_CYCLE = 1600;
const SCRAMBLE_CYCLE = 450;
const FLAP_CYCLE = 260;

export const BUSH_LEAVES = [
  { x: -14, y: -30, vx: -26, vy: -46 },
  { x: -6, y: -36, vx: -12, vy: -58 },
  { x: 2, y: -38, vx: 6, vy: -64 },
  { x: 9, y: -35, vx: 18, vy: -52 },
  { x: 16, y: -30, vx: 30, vy: -44 },
  { x: -1, y: -32, vx: -4, vy: -38 },
];

export const LEAF_GRAVITY = 70;

function lerp(from, to, progress) {
  return from + (to - from) * progress;
}

function easeInOut(progress) {
  return progress * progress * (3 - 2 * progress);
}

function easeIn(progress) {
  return progress * progress;
}

function easeOut(progress) {
  return 1 - (1 - progress) * (1 - progress);
}

function easeOutBack(progress) {
  const overshoot = 1.7;
  const shifted = progress - 1;

  return 1 + (overshoot + 1) * shifted * shifted * shifted + overshoot * shifted * shifted;
}

function accelerate(progress, rampUp) {
  const speed = 1 / (1 - rampUp / 2);

  if (progress < rampUp) {
    return (speed * progress * progress) / (2 * rampUp);
  }

  return speed * (progress - rampUp / 2);
}

function createArc(from, to, peakY) {
  const control = {
    x: (from.x + to.x) / 2,
    y: 2 * peakY - (from.y + to.y) / 2,
  };

  const pointAt = (progress) => {
    const inverse = 1 - progress;

    return {
      x: inverse * inverse * from.x + 2 * inverse * progress * control.x + progress * progress * to.x,
      y: inverse * inverse * from.y + 2 * inverse * progress * control.y + progress * progress * to.y,
    };
  };

  const denominator = from.y - 2 * control.y + to.y;
  const apexProgress = denominator === 0 ? 0.5 : (from.y - control.y) / denominator;

  return { pointAt, apexProgress, apex: pointAt(apexProgress) };
}

function jumping(arc) {
  return (progress) => ({ ...arc.pointAt(progress), animation: 'jump', time: progress });
}

function looping(elapsed, cycle) {
  return (elapsed % cycle) / cycle;
}

function pathVelocity(points, index) {
  const before = points[index - 1];
  const after = points[index + 1];

  if (!before || !after) {
    return { x: 0, y: 0 };
  }

  const span = after.at - before.at;

  return { x: (after.x - before.x) / span, y: (after.y - before.y) / span };
}

function alongPath(points, time) {
  const next = points.findIndex((point) => point.at > time);

  if (next <= 0) {
    return next === 0 ? points[0] : points[points.length - 1];
  }

  const from = points[next - 1];
  const to = points[next];
  const span = to.at - from.at;
  const t = (time - from.at) / span;
  const startVelocity = pathVelocity(points, next - 1);
  const endVelocity = pathVelocity(points, next);

  const h00 = 2 * t ** 3 - 3 * t ** 2 + 1;
  const h10 = t ** 3 - 2 * t ** 2 + t;
  const h01 = -2 * t ** 3 + 3 * t ** 2;
  const h11 = t ** 3 - t ** 2;

  return {
    x: h00 * from.x + h10 * span * startVelocity.x + h01 * to.x + h11 * span * endVelocity.x,
    y: h00 * from.y + h10 * span * startVelocity.y + h01 * to.y + h11 * span * endVelocity.y,
  };
}

export function createStory() {
  const segments = [];
  let cursor = 0;

  const add = (duration, pose) => {
    segments.push({ start: cursor, duration, pose });
    cursor += duration;

    return cursor - duration;
  };

  const hidden = () => ({ visible: false });
  const columnTop = (index) => ({ x: COLUMNS[index].x, y: COLUMNS[index].top });
  const ledge = { x: COLUMNS[2].x - CAPITAL_HALF_WIDTH + 1, y: COLUMNS[2].top };

  const rustles = [];
  const dusts = [];
  const leapLanding = { x: 98, y: GROUND_Y };
  const takeoff = { x: 130, y: GROUND_Y };

  const flight = [];
  const flyTo = (at, x, y) => flight.push({ at, x, y });

  const landing = (point, duration) => {
    const start = add(duration, (progress) => ({
      ...point,
      animation: 'land',
      time: progress,
    }));

    dusts.push({ start, x: point.x, y: point.y });

    return start;
  };

  const resting = (point, duration) => add(duration, (progress, elapsed) => ({
    ...point,
    animation: 'idle',
    time: looping(elapsed, IDLE_CYCLE),
  }));

  const crouching = (point) => add(CROUCH_DURATION, (progress) => ({
    ...point,
    animation: 'crouch',
    time: progress,
  }));

  flyTo(0, BUSH_X, GROUND_Y - 12);
  add(700, hidden);
  rustles.push({ start: 100, duration: 600, strength: 0.6 });
  flyTo(cursor - 250, BUSH_X + 10, GROUND_Y - 32);
  flyTo(cursor, BUSH_X + 26, GROUND_Y - 42);

  add(700, jumping(createArc({ x: BUSH_X, y: GROUND_Y }, leapLanding, GROUND_Y - 30)));
  flyTo(cursor, leapLanding.x + 16, GROUND_Y - 38);
  landing(leapLanding, 200);

  resting(leapLanding, 320);
  flyTo(cursor, takeoff.x - 4, GROUND_Y - 46);

  add(RUN_CYCLE * 1.4, (progress, elapsed) => ({
    x: lerp(leapLanding.x, takeoff.x, accelerate(progress, 0.35)),
    y: GROUND_Y,
    animation: 'run',
    time: looping(elapsed, RUN_CYCLE),
  }));

  flyTo(cursor, takeoff.x + 20, GROUND_Y - 40);
  add(480, jumping(createArc(takeoff, columnTop(0), COLUMNS[0].top - 10)));
  flyTo(cursor, COLUMNS[0].x + 22, COLUMNS[0].top - 30);
  landing(columnTop(0), 200);

  crouching(columnTop(0));
  add(560, jumping(createArc(columnTop(0), columnTop(1), COLUMNS[1].top - 14)));
  flyTo(cursor, COLUMNS[1].x + 22, COLUMNS[1].top - 26);
  landing(columnTop(1), 220);
  resting(columnTop(1), 120);
  crouching(columnTop(1));

  const catchPoint = { x: ledge.x + CATCH_OVERSHOOT, y: ledge.y };
  const shortJumpEnd = { x: catchPoint.x - PAW_OFFSET, y: ledge.y + 2 };

  add(560, jumping(createArc(columnTop(1), shortJumpEnd, COLUMNS[1].top - 26)));

  flyTo(cursor, COLUMNS[2].x + 10, COLUMNS[2].top - 20);
  flyTo(cursor + 1100, COLUMNS[2].x + 4, COLUMNS[2].top - 27);

  const slideStart = add(520, (progress) => {
    const slip = easeIn(progress);

    return {
      x: lerp(catchPoint.x, ledge.x, slip),
      y: ledge.y + slip,
      animation: 'pullUp',
      time: lerp(0.55, 0, slip),
    };
  });

  const slide = { start: slideStart, duration: 520, from: catchPoint.x, to: ledge.x, y: ledge.y };

  add(1200, (progress, elapsed) => {
    const drop = progress < 0.2 ? easeOut(progress / 0.2) * 5 : lerp(5, 3, (progress - 0.2) / 0.8);

    return {
      x: ledge.x,
      y: ledge.y + 1 + drop + Math.sin(elapsed * 0.018) * 0.5,
      animation: 'hang',
      time: looping(elapsed, SCRAMBLE_CYCLE),
    };
  });

  const standingPaw = { x: COLUMNS[2].x + PAW_OFFSET, y: COLUMNS[2].top };

  const pullUpStart = add(460, (progress) => {
    const eased = easeInOut(progress);

    return {
      x: lerp(ledge.x, standingPaw.x, eased),
      y: lerp(ledge.y + 4, standingPaw.y, eased) - Math.sin(progress * Math.PI) * 4,
      animation: 'pullUp',
      time: progress,
    };
  });

  dusts.push({ start: pullUpStart + 440, x: COLUMNS[2].x, y: COLUMNS[2].top });
  flyTo(cursor, COLUMNS[2].x + 20, COLUMNS[2].top - 22);

  const restStart = resting(columnTop(2), 520);
  flyTo(cursor, COLUMNS[2].x + 36, COLUMNS[2].top - 16);

  add(POUNCE_CROUCH, (progress) => ({
    ...columnTop(2),
    animation: 'crouch',
    time: easeOut(Math.min(1, progress * 1.6)),
  }));

  const pounce = createArc(
    { x: COLUMNS[2].x, y: COLUMNS[2].top - CROUCHED_BODY_HEIGHT },
    POUNCE_END,
    POUNCE_PEAK_Y,
  );

  const crossing = pounce.pointAt(PORTAL_CROSSING);
  const portalCenter = { x: Math.round(crossing.x), y: Math.round(crossing.y) };

  const pounceStart = add(POUNCE_DURATION, (progress) => ({
    ...pounce.pointAt(progress),
    animation: 'pounce',
    time: progress,

    clipBelow: progress > pounce.apexProgress ? portalCenter.y : null,
  }));

  const apexTime = pounceStart + pounce.apexProgress * POUNCE_DURATION;

  const levelUp = {
    start: apexTime,
    duration: LEVEL_UP_DURATION,
    x: pounce.apex.x,
    y: Math.max(10, pounce.apex.y - 16),
  };

  const portal = {
    ...portalCenter,
    openStart: apexTime - PORTAL_OPEN_DURATION * 0.7,
    closeStart: pounceStart + POUNCE_DURATION,
  };

  flyTo(portal.openStart, portalCenter.x - 10, portalCenter.y - 14);
  flyTo(portal.openStart + 300, portalCenter.x, portalCenter.y - 2);
  flyTo(portal.openStart + 520, portalCenter.x, portalCenter.y + 8);

  const arrivalStart = add(1600, hidden);
  rustles.push({ start: arrivalStart - 40, duration: 1500, strength: 1 });

  const bushLeaves = { start: arrivalStart, duration: BUSH_LEAVES_DURATION };

  add(IDLE_DELAY, hidden);

  const butterflyAt = (time) => {
    if (time > flight[flight.length - 1].at) {
      return null;
    }

    const point = alongPath(flight, time);

    return {
      x: point.x + Math.sin(time * 0.0045) * 1.5,
      y: point.y + Math.sin(time * 0.011) * 1.8 + Math.sin(time * 0.027) * 0.6,
      flap: looping(time, FLAP_CYCLE),
      clipBelow: time >= portal.openStart ? portal.y : null,
    };
  };

  return {
    duration: cursor,

    restingTime: restStart + 50,

    foxAt(time) {
      const segment = segments.find((item) => time < item.start + item.duration) ?? segments[segments.length - 1];
      const elapsed = Math.max(0, time - segment.start);
      const progress = Math.min(1, elapsed / segment.duration);
      const fox = { visible: true, ...segment.pose(progress, elapsed) };
      const butterfly = butterflyAt(time);

      return {
        ...fox,
        lookAt: butterfly ? { x: butterfly.x - fox.x, y: butterfly.y - fox.y } : null,
      };
    },

    butterflyAt,

    bushSwayAt(time) {
      let front = Math.sin(time * 0.0021) * 0.12;
      let back = Math.sin(time * 0.0017 + 1.1) * 0.12;

      const rustle = rustles.find((item) => time >= item.start && time < item.start + item.duration);

      if (rustle) {
        const elapsed = time - rustle.start;
        const decay = 1 - elapsed / rustle.duration;
        const amplitude = rustle.strength * decay * decay;

        front += Math.sin(elapsed * 0.028) * amplitude;
        back += Math.sin(elapsed * 0.022 + 1.4) * amplitude * 0.8;
      }

      return { front, back };
    },

    levelUpAt(time) {
      const elapsed = time - levelUp.start;

      return elapsed >= 0 && elapsed < levelUp.duration ? { ...levelUp, elapsed } : null;
    },

    bushLeavesAt(time) {
      const elapsed = time - bushLeaves.start;

      return elapsed >= 0 && elapsed < bushLeaves.duration ? elapsed : null;
    },

    slideAt(time) {
      const elapsed = time - slide.start;

      if (elapsed < 0 || elapsed >= slide.duration + 300) {
        return null;
      }

      const progress = Math.min(1, elapsed / slide.duration);

      return {
        elapsed,
        y: slide.y,
        positionAt: (moment) => lerp(slide.from, slide.to, easeIn(Math.min(1, moment / slide.duration))),
        progress,
      };
    },

    dustAt(time) {
      return dusts
        .map((dust) => ({ ...dust, elapsed: time - dust.start }))
        .filter((dust) => dust.elapsed >= 0 && dust.elapsed < DUST_DURATION)
        .map((dust) => ({ ...dust, progress: dust.elapsed / DUST_DURATION }));
    },

    portalAt(time) {
      const end = portal.closeStart + PORTAL_CLOSE_DURATION;

      if (time < portal.openStart || time >= end) {
        return null;
      }

      const elapsed = time - portal.openStart;

      if (time >= portal.closeStart) {
        const closing = (time - portal.closeStart) / PORTAL_CLOSE_DURATION;

        return { x: portal.x, y: portal.y, size: 1 - easeIn(closing), closing, elapsed };
      }

      const size = elapsed < PORTAL_OPEN_DURATION ? easeOutBack(elapsed / PORTAL_OPEN_DURATION) : 1;

      return { x: portal.x, y: portal.y, size, closing: 0, elapsed };
    },
  };
}
