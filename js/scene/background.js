import { createCanvas, ditherRect, seededRandom, spriteFromRows } from './pixels.js';
import { CAPITAL_HALF_WIDTH, COLUMNS, COTTAGE_X, GROUND_Y } from './story.js';

const SKY_BANDS = ['#3d2847', '#5b3050', '#843f58', '#b0525a', '#d56f58', '#eb945c', '#f6bb76'];

const SUN = { x: 316, y: 82, core: 12, radius: 17, halo: 24 };

const HILLS = {
  far: { color: '#b0606a', base: 16, waves: [[0.021, 6, 1.1], [0.053, 3, 0.4]] },
  near: { color: '#7c3f4d', base: 7, waves: [[0.034, 4, 2.3], [0.081, 2, 0.9]] },
};

const GROUND_COLORS = {
  grassLight: '#a8c75c',
  grass: '#78a242',
  grassDark: '#5a8236',
  dirt: '#8c5a33',
  dirtDark: '#6e4427',
  pebble: '#a97a4c',
  pebbleDark: '#56351e',
};

const STONE = {
  outline: '#6b4630',
  light: '#fff3dc',
  mid: '#f1d8ae',
  shade: '#d4ac7e',
  deep: '#b58a5f',
};

const IVY = ['#5f9a3a', '#82b84c'];

const COTTAGE_ROWS = [
  '........cc..',
  '....rr..cc..',
  '...rrrrrrr..',
  '..rrrrrrrrr.',
  '.rrrrrrrrrrr',
  '..wwwwwwwww.',
  '..wyywwwwdw.',
  '..wyywwwwdw.',
  '..wwwwwwwdw.',
];

const COTTAGE_PALETTE = {
  r: '#8e3b2d',
  c: '#5c2b23',
  w: '#e9bd86',
  y: '#ffd24d',
  d: '#6b3a26',
};

const PINE_COLOR = '#5a2b3b';

function paintSky(context, width, horizon) {
  const bandHeight = horizon / SKY_BANDS.length;

  SKY_BANDS.forEach((color, index) => {
    const top = Math.round(index * bandHeight);
    const bottom = Math.round((index + 1) * bandHeight);

    context.fillStyle = color;
    context.fillRect(0, top, width, bottom - top);

    if (index > 0) {
      ditherRect(context, 0, top - 2, width, 2, color);
    }
  });
}

function paintSun(context, centerX, centerY) {
  for (let y = -SUN.halo; y <= SUN.halo; y += 1) {
    for (let x = -SUN.halo; x <= SUN.halo; x += 1) {
      const distance = Math.sqrt(x * x + y * y);

      if (distance <= SUN.core) {
        context.fillStyle = '#fff0bf';
      } else if (distance <= SUN.radius) {
        context.fillStyle = '#ffd88a';
      } else if (distance <= SUN.halo && (x + y) % 2 === 0) {
        context.fillStyle = '#fbc97e';
      } else {
        continue;
      }

      context.fillRect(centerX + x, centerY + y, 1, 1);
    }
  }
}

function paintCloud(context, x, y, width) {
  context.fillStyle = '#f9c597';
  context.fillRect(x, y, width, 3);
  context.fillRect(x + 3, y - 2, Math.round(width * 0.4), 2);
  context.fillRect(x + Math.round(width * 0.45), y - 3, Math.round(width * 0.32), 3);

  context.fillStyle = '#ffe0bc';
  context.fillRect(x + 4, y - 2, Math.round(width * 0.25), 1);

  context.fillStyle = '#e39a78';
  context.fillRect(x + 1, y + 3, width - 2, 1);
}

function hillHeight(hill, x) {
  return hill.waves.reduce(
    (height, [frequency, amplitude, phase]) => height + Math.sin(x * frequency + phase) * amplitude,
    hill.base,
  );
}

function paintHill(context, hill, width, groundY) {
  context.fillStyle = hill.color;

  for (let x = 0; x < width; x += 1) {
    const top = Math.round(groundY - hillHeight(hill, x));

    context.fillRect(x, top, 1, groundY - top);
  }
}

function paintPine(context, x, baseY, height) {
  context.fillStyle = PINE_COLOR;

  for (let row = 0; row < height; row += 1) {
    const halfWidth = Math.floor((row % 4) * 0.6 + row * 0.25);

    context.fillRect(x - halfWidth, baseY - height + row, halfWidth * 2 + 1, 1);
  }

  context.fillRect(x, baseY, 1, 2);
}

function paintCottage(context, x, groundY, hill) {
  const sprite = spriteFromRows(COTTAGE_ROWS, COTTAGE_PALETTE);
  const top = Math.round(groundY - hillHeight(hill, x + 6)) - sprite.height + 2;

  context.drawImage(sprite, x, top);

  return { x: x + 9, y: top - 1 };
}

function paintGround(context, width, height, groundY, random) {
  context.fillStyle = GROUND_COLORS.dirt;
  context.fillRect(0, groundY, width, height - groundY);

  for (let y = groundY + 7; y < height; y += 5) {
    ditherRect(context, 0, y, width, 1, GROUND_COLORS.dirtDark);
  }

  context.fillStyle = GROUND_COLORS.grass;
  context.fillRect(0, groundY, width, 3);

  context.fillStyle = GROUND_COLORS.grassLight;
  context.fillRect(0, groundY, width, 1);

  context.fillStyle = GROUND_COLORS.grassDark;
  context.fillRect(0, groundY + 3, width, 1);

  for (let x = 0; x < width; x += 1) {
    if (random() < 0.3) {
      context.fillStyle = GROUND_COLORS.grassDark;
      context.fillRect(x, groundY + 4, 1, 1);
    }

    if (random() < 0.18) {
      const bladeHeight = random() < 0.5 ? 1 : 2;

      context.fillStyle = GROUND_COLORS.grass;
      context.fillRect(x, groundY - bladeHeight, 1, bladeHeight);
    }

    if (random() < 0.04) {
      const y = groundY + 6 + Math.floor(random() * (height - groundY - 7));

      context.fillStyle = GROUND_COLORS.pebble;
      context.fillRect(x, y, 2, 1);
      context.fillStyle = GROUND_COLORS.pebbleDark;
      context.fillRect(x, y + 1, 2, 1);
    }
  }
}

function paintStoneBlock(context, x, y, width, height) {
  context.fillStyle = STONE.outline;
  context.fillRect(x, y, width, height);

  context.fillStyle = STONE.mid;
  context.fillRect(x + 1, y + 1, width - 2, height - 2);

  context.fillStyle = STONE.light;
  context.fillRect(x + 1, y + 1, width - 2, 1);
  context.fillRect(x + 1, y + 1, 1, height - 2);

  context.fillStyle = STONE.shade;
  context.fillRect(x + width - 3, y + 1, 2, height - 2);
}

function paintShaft(context, x, top, bottom) {
  const width = 12;
  const height = bottom - top;

  context.fillStyle = STONE.outline;
  context.fillRect(x, top, width, height);

  context.fillStyle = STONE.mid;
  context.fillRect(x + 1, top, width - 2, height);

  context.fillStyle = STONE.light;
  context.fillRect(x + 1, top, 2, height);

  context.fillStyle = STONE.shade;
  context.fillRect(x + 4, top, 1, height);
  context.fillRect(x + 7, top, 1, height);

  context.fillStyle = STONE.deep;
  context.fillRect(x + 9, top, 2, height);
}

function paintIvy(context, centerX, bottom, length, random) {
  for (let step = 0; step < length; step += 1) {
    const x = centerX - 4 + Math.round(Math.sin(step * 0.55) * 3);
    const y = bottom - step;

    context.fillStyle = IVY[0];
    context.fillRect(x, y, 1, 1);

    if (random() < 0.45) {
      context.fillStyle = IVY[1];
      context.fillRect(x + (random() < 0.5 ? -1 : 1), y, 1, 1);
    }
  }
}

function paintColumn(context, centerX, top, groundY) {
  const capitalLeft = centerX - CAPITAL_HALF_WIDTH;

  paintShaft(context, centerX - 6, top + 5, groundY - 4);

  paintStoneBlock(context, capitalLeft, top, CAPITAL_HALF_WIDTH * 2, 3);
  paintStoneBlock(context, centerX - 7, top + 3, 14, 2);

  paintStoneBlock(context, centerX - 8, groundY - 4, 16, 2);
  paintStoneBlock(context, centerX - 9, groundY - 2, 18, 2);
}

export function paintBackground(width, height, stage) {
  const canvas = createCanvas(width, height);
  const context = canvas.getContext('2d');
  const random = seededRandom(7);
  const groundY = stage.y + GROUND_Y;

  paintSky(context, width, groundY);
  paintSun(context, stage.x + SUN.x, stage.y + SUN.y);

  paintCloud(context, Math.round(width * 0.1), stage.y + 20, 26);
  paintCloud(context, Math.round(width * 0.42), stage.y + 34, 20);
  paintCloud(context, Math.round(width * 0.66), stage.y + 14, 30);

  paintHill(context, HILLS.far, width, groundY);

  const chimney = paintCottage(context, stage.x + COTTAGE_X, groundY, HILLS.far);

  paintHill(context, HILLS.near, width, groundY);

  for (let x = 6; x < width; x += 18 + Math.floor(random() * 22)) {
    const baseY = Math.round(groundY - hillHeight(HILLS.near, x)) + 2;

    paintPine(context, x, baseY, 7 + Math.floor(random() * 5));
  }

  paintGround(context, width, height, groundY, random);

  COLUMNS.forEach((column, index) => {
    paintColumn(context, stage.x + column.x, stage.y + column.top, groundY);

    if (index === 1) {
      paintIvy(context, stage.x + column.x, groundY - 5, 18, random);
    }
  });

  return { canvas, chimney };
}
