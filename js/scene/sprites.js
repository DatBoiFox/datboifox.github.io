import { createCanvas, seededRandom, spriteFromRows } from './pixels.js';

const BUSH_LAYERS = {
  back: {
    seed: 11,
    width: 64,
    height: 40,
    bladeCount: 26,
    bladeHeight: [26, 40],
    colors: ['#24492a', '#2d5a31', '#376b37'],
    highlight: '#4c8a40',
    outline: '#152b19',
  },
  front: {
    seed: 23,
    width: 64,
    height: 30,
    bladeCount: 30,
    bladeHeight: [16, 30],
    colors: ['#3f7533', '#4d8a39', '#5f9f40'],
    highlight: '#98c75c',
    outline: '#213f1e',
  },
};

const BUSH_MARGIN = 4;

const SWAY_STEPS = 17;

const SWAY_REACH = 5;

function createBushLayer({ seed, width, height, bladeCount, bladeHeight, colors, highlight, outline }, sway) {
  const random = seededRandom(seed);
  const canvas = createCanvas(width, height);
  const context = canvas.getContext('2d');
  const center = width / 2;
  const spacing = (width - BUSH_MARGIN * 2) / bladeCount;

  for (let index = 0; index < bladeCount; index += 1) {
    const baseX = BUSH_MARGIN + (index + 0.2 + random() * 0.6) * spacing;
    const edgeDistance = Math.abs(baseX - center) / center;
    const [minHeight, maxHeight] = bladeHeight;

    const dome = 1 - Math.pow(edgeDistance, 1.6) * 0.7;
    const bladeLength = Math.round((minHeight + random() * (maxHeight - minHeight)) * dome);
    const lean = (random() - 0.5) * 9 + (baseX - center) * 0.22;
    const baseHalfWidth = 1.5 + random();
    const color = colors[Math.floor(random() * colors.length)];
    const flexibility = 0.5 + random();
    const bend = lean + sway * flexibility * SWAY_REACH;
    const tipY = height - bladeLength;

    for (let y = tipY; y < height; y += 1) {
      const progress = (y - tipY) / bladeLength;
      const centerX = baseX + bend * (1 - progress) * (1 - progress);
      const halfWidth = Math.max(0.5, baseHalfWidth * Math.pow(progress, 0.8));
      const left = Math.round(centerX - halfWidth);
      const right = Math.round(centerX + halfWidth);

      context.fillStyle = outline;
      context.fillRect(left - 1, y, right - left + 3, 1);

      if (y === tipY) {
        context.fillRect(left, y - 1, right - left + 1, 1);
      }

      context.fillStyle = color;
      context.fillRect(left, y, right - left + 1, 1);

      if (progress < 0.55) {
        context.fillStyle = highlight;
        context.fillRect(left, y, 1, 1);
      }
    }
  }

  return canvas;
}

function createSwayFrames(config) {
  return Array.from({ length: SWAY_STEPS }, (_, index) => {
    const sway = (index / (SWAY_STEPS - 1)) * 2 - 1;

    return createBushLayer(config, sway);
  });
}

export function createBushLayers() {
  return {
    back: createSwayFrames(BUSH_LAYERS.back),
    front: createSwayFrames(BUSH_LAYERS.front),
  };
}

export function swayFrame(frames, sway) {
  const clamped = Math.max(-1, Math.min(1, sway));

  return frames[Math.round(((clamped + 1) / 2) * (frames.length - 1))];
}

const LEAF_ROWS = [
  '.lg',
  'lgg',
  'gd.',
];

export function createLeaf() {
  return spriteFromRows(LEAF_ROWS, { l: '#b4d66a', g: '#6ea83f', d: '#3a6a2e' });
}

export function createPortalLeaf() {
  return spriteFromRows(LEAF_ROWS, { l: '#eaffb0', g: '#8ee86a', d: '#3fae5a' });
}

const BUTTERFLY_OPEN = [
  '..d.d..',
  'hh.d.hh',
  'hwwdwwh',
  'ewwdwwe',
  '.ewdwe.',
  '.ee.ee.',
];

const BUTTERFLY_HALF = [
  '..d.d..',
  '.h.d.h.',
  '.hwdwh.',
  '.ewdwe.',
  '..wdw..',
  '..e.e..',
];

const BUTTERFLY_CLOSED = [
  '..d.d..',
  '..hdh..',
  '..hdh..',
  '..wdw..',
  '..ede..',
  '.......',
];

const BUTTERFLY_COLORS = { d: '#2b1838', h: '#e2f8ff', w: '#86d8ff', e: '#3f7fd6' };

export function createButterfly() {
  const [open, half, closed] = [BUTTERFLY_OPEN, BUTTERFLY_HALF, BUTTERFLY_CLOSED].map((rows) =>
    spriteFromRows(rows, BUTTERFLY_COLORS),
  );

  return [open, half, closed, half];
}

const GLYPHS = {
  L: ['1....', '1....', '1....', '1....', '1....', '1....', '11111'],
  E: ['11111', '1....', '1....', '1111.', '1....', '1....', '11111'],
  V: ['1...1', '1...1', '1...1', '1...1', '.1.1.', '.1.1.', '..1..'],
  U: ['1...1', '1...1', '1...1', '1...1', '1...1', '1...1', '.111.'],
  P: ['1111.', '1...1', '1...1', '1111.', '1....', '1....', '1....'],
  '!': ['1', '1', '1', '1', '1', '.', '1'],
  ' ': ['..', '..', '..', '..', '..', '..', '..'],
};

const GLYPH_HEIGHT = 7;
const LETTER_SPACING = 1;

export function createPixelText(text, { fill, highlight, outline }) {
  const glyphs = [...text].map((character) => GLYPHS[character]);
  const textWidth = glyphs.reduce((sum, glyph) => sum + glyph[0].length + LETTER_SPACING, -LETTER_SPACING);

  const canvas = createCanvas(textWidth + 2, GLYPH_HEIGHT + 2);
  const context = canvas.getContext('2d');

  const paint = (offsetX, offsetY, colorForRow) => {
    let cursor = 1;

    for (const glyph of glyphs) {
      glyph.forEach((row, y) => {
        [...row].forEach((cell, x) => {
          if (cell === '1') {
            context.fillStyle = colorForRow(y);
            context.fillRect(cursor + x + offsetX, 1 + y + offsetY, 1, 1);
          }
        });
      });

      cursor += glyph[0].length + LETTER_SPACING;
    }
  };

  for (const [offsetX, offsetY] of [[-1, 0], [1, 0], [0, -1], [0, 1], [-1, -1], [1, -1], [-1, 1], [1, 1]]) {
    paint(offsetX, offsetY, () => outline);
  }

  paint(0, 0, (row) => (row < 3 ? highlight : fill));

  return canvas;
}
