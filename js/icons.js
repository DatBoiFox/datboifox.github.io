const SVG_NAMESPACE = 'http://www.w3.org/2000/svg';

const PIXEL_ICONS = {
  code: [
    '............',
    '.......#....',
    '.......#....',
    '..##..#.##..',
    '.##...#..##.',
    '##....#...##',
    '##...#....##',
    '.##..#...##.',
    '..##.#..##..',
    '....#.......',
    '....#.......',
    '............',
  ],

  gamepad: [
    '............',
    '............',
    '..########..',
    '.#........#.',
    '#..#....#..#',
    '#.###..#.#.#',
    '#..#....#..#',
    '#..........#',
    '#...####...#',
    '.###....###.',
    '............',
    '............',
  ],

  wrench: [
    '.......##...',
    '......###..#',
    '......###.##',
    '......######',
    '.....######.',
    '....###.....',
    '...###......',
    '..###.......',
    '.###........',
    '###.........',
    '##..........',
    '............',
  ],

  globe: [
    '....####....',
    '..##.##.##..',
    '.#..#..#..#.',
    '.#..#..#..#.',
    '#...#..#...#',
    '############',
    '#...#..#...#',
    '.#..#..#..#.',
    '.#..#..#..#.',
    '..##.##.##..',
    '....####....',
    '............',
  ],

  linkedin: [
    '############',
    '#..........#',
    '#.#........#',
    '#..........#',
    '#.#.#.##...#',
    '#.#.##..#..#',
    '#.#.#...#..#',
    '#.#.#...#..#',
    '#.#.#...#..#',
    '#..........#',
    '############',
    '............',
  ],
};

const GITHUB_MARK =
  'M8 0C3.58 0 0 3.58 0 8c0 3.54 2.29 6.53 5.47 7.59.4.07.55-.17.55-.38 0-.19-.01-.82-.01-1.49-2.01.37-2.53-.49-2.69-.94-.09-.23-.48-.94-.82-1.13-.28-.15-.68-.52-.01-.53.63-.01 1.08.58 1.23.82.72 1.21 1.87.87 2.33.66.07-.52.28-.87.51-1.07-1.78-.2-3.64-.89-3.64-3.95 0-.87.31-1.59.82-2.15-.08-.2-.36-1.02.08-2.12 0 0 .67-.21 2.2.82.64-.18 1.32-.27 2-.27.68 0 1.36.09 2 .27 1.53-1.04 2.2-.82 2.2-.82.44 1.1.16 1.92.08 2.12.51.56.82 1.27.82 2.15 0 3.07-1.87 3.75-3.65 3.95.29.25.54.73.54 1.48 0 1.07-.01 1.93-.01 2.2 0 .21.15.46.55.38A8.013 8.013 0 0 0 16 8c0-4.42-3.58-8-8-8z';

const FALLBACK_ICON = 'code';

function pixelPath(rows) {
  const commands = [];

  rows.forEach((row, y) => {
    let runStart = -1;

    for (let x = 0; x <= row.length; x += 1) {
      const isFilled = row[x] === '#';

      if (isFilled && runStart === -1) {
        runStart = x;
      }

      if (!isFilled && runStart !== -1) {
        commands.push(`M${runStart} ${y}h${x - runStart}v1h${runStart - x}z`);
        runStart = -1;
      }
    }
  });

  return commands.join('');
}

function createSvg(viewBox, className) {
  const svg = document.createElementNS(SVG_NAMESPACE, 'svg');

  svg.setAttribute('viewBox', viewBox);
  svg.setAttribute('aria-hidden', 'true');
  svg.setAttribute('focusable', 'false');
  svg.setAttribute('fill', 'currentColor');

  if (className) {
    svg.setAttribute('class', className);
  }

  return svg;
}

export function createIcon(name, className) {
  const path = document.createElementNS(SVG_NAMESPACE, 'path');

  if (name === 'github') {
    const svg = createSvg('0 0 16 16', className);

    path.setAttribute('d', GITHUB_MARK);
    svg.append(path);

    return svg;
  }

  const rows = PIXEL_ICONS[name] ?? PIXEL_ICONS[FALLBACK_ICON];
  const svg = createSvg('0 0 12 12', className);

  svg.setAttribute('shape-rendering', 'crispEdges');
  path.setAttribute('d', pixelPath(rows));
  svg.append(path);

  return svg;
}
