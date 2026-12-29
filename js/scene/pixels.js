export function createCanvas(width, height) {
  const canvas = document.createElement('canvas');

  canvas.width = width;
  canvas.height = height;

  return canvas;
}

export function spriteFromRows(rows, palette) {
  const width = rows[0].length;
  const canvas = createCanvas(width, rows.length);
  const context = canvas.getContext('2d');

  rows.forEach((row, y) => {
    if (row.length !== width) {
      throw new Error(`Sprite row ${y} is ${row.length} pixels wide, expected ${width}.`);
    }

    [...row].forEach((character, x) => {
      const color = palette[character];

      if (color) {
        context.fillStyle = color;
        context.fillRect(x, y, 1, 1);
      }
    });
  });

  return canvas;
}

export function seededRandom(seed) {
  let state = seed >>> 0;

  return () => {
    state = (state + 0x6d2b79f5) >>> 0;

    let value = state;

    value = Math.imul(value ^ (value >>> 15), value | 1);
    value ^= value + Math.imul(value ^ (value >>> 7), value | 61);

    return ((value ^ (value >>> 14)) >>> 0) / 4294967296;
  };
}

export function ditherRect(context, x, y, width, height, color) {
  context.fillStyle = color;

  for (let row = y; row < y + height; row += 1) {
    for (let column = x + ((row + x) % 2 === 0 ? 0 : 1); column < x + width; column += 2) {
      context.fillRect(column, row, 1, 1);
    }
  }
}
