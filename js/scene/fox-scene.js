import { paintBackground } from './background.js';
import { createFoxAnimations } from './fox-model.js';
import { createCanvas, seededRandom } from './pixels.js';
import {
  createBushLayers,
  createButterfly,
  createLeaf,
  createPixelText,
  createPortalLeaf,
  swayFrame,
} from './sprites.js';
import {
  BUSH_LEAVES,
  BUSH_X,
  GROUND_Y,
  LEAF_GRAVITY,
  STAGE_HEIGHT,
  STAGE_WIDTH,
  createStory,
} from './story.js';

const MAX_FRAME_STEP = 100;

const MAX_PIXEL_RATIO = 2;

const FIREFLY_COUNT = 10;
const SMOKE_PUFFS = 4;
const SPARK_COUNT = 8;
const PORTAL_LEAF_COUNT = 6;
const PORTAL_BURST_LEAVES = 10;
const DUST_PUFFS = 6;
const DUST_INTERVAL = 85;
const DUST_LIFETIME = 320;
const LANDING_PUFFS = 6;

const PORTAL_SHAPE = { radiusX: 15, radiusY: 4 };

const PORTAL_COLORS = {
  glow: '#7fe85a',
  core: '#0f2a1c',
  coreInner: '#1f5a36',
  spark: '#ecffc8',
  flash: '#f4ffe0',
};

const PORTAL_RINGS = [
  { scale: 1, colors: ['#a8f07a', '#3fae5a'], speed: 0.012 },
  { scale: 0.66, colors: ['#eaffb0', '#6ad06a'], speed: -0.018 },
];

export class FoxScene {
  constructor(container) {
    this.container = container;
    this.canvas = container.querySelector('canvas');
    this.context = this.canvas.getContext('2d');

    this.story = createStory();
    this.motionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');

    this.sprites = {
      fox: createFoxAnimations(),
      bush: createBushLayers(),
      butterfly: createButterfly(),
      leaf: createLeaf(),
      portalLeaf: createPortalLeaf(),
      levelUp: createPixelText('LEVEL UP!', {
        fill: '#ffc93c',
        highlight: '#fff1a6',
        outline: '#4a1d0c',
      }),
    };

    this.storyTime = 0;
    this.ambientTime = 0;
    this.lastTimestamp = null;
    this.frameRequest = null;

    this.isInView = true;
    this.isPageVisible = !document.hidden;

    this.view = null;
    this.tick = this.tick.bind(this);
  }

  init() {
    this.resize();

    new ResizeObserver(() => {
      this.resize();
      this.render();
    }).observe(this.container);

    new IntersectionObserver(([entry]) => {
      this.isInView = entry.isIntersecting;
      this.updatePlayback();
    }).observe(this.container);

    document.addEventListener('visibilitychange', () => {
      this.isPageVisible = !document.hidden;
      this.updatePlayback();
    });

    this.motionQuery.addEventListener('change', () => this.updatePlayback());

    this.updatePlayback();
  }

  get prefersReducedMotion() {
    return this.motionQuery.matches;
  }

  updatePlayback() {
    const shouldPlay = this.isInView && this.isPageVisible && !this.prefersReducedMotion;

    if (shouldPlay) {
      this.play();
    } else {
      this.pause();
    }

    if (this.prefersReducedMotion) {
      this.storyTime = this.story.restingTime;
      this.render();
    }
  }

  play() {
    if (this.frameRequest !== null) {
      return;
    }

    this.lastTimestamp = null;
    this.frameRequest = requestAnimationFrame(this.tick);
  }

  pause() {
    if (this.frameRequest === null) {
      return;
    }

    cancelAnimationFrame(this.frameRequest);
    this.frameRequest = null;
  }

  tick(timestamp) {
    const step = this.lastTimestamp === null ? 0 : Math.min(timestamp - this.lastTimestamp, MAX_FRAME_STEP);

    this.lastTimestamp = timestamp;
    this.storyTime = (this.storyTime + step) % this.story.duration;
    this.ambientTime += step;

    this.render();
    this.frameRequest = requestAnimationFrame(this.tick);
  }

  resize() {
    const { width, height } = this.container.getBoundingClientRect();

    if (width === 0 || height === 0) {
      return;
    }

    const pixelRatio = Math.min(window.devicePixelRatio || 1, MAX_PIXEL_RATIO);
    const canvasWidth = Math.round(width * pixelRatio);
    const canvasHeight = Math.round(height * pixelRatio);

    if (this.view && this.view.canvasWidth === canvasWidth && this.view.canvasHeight === canvasHeight) {
      return;
    }

    const scale = Math.min(canvasWidth / STAGE_WIDTH, canvasHeight / STAGE_HEIGHT);
    const worldWidth = Math.ceil(canvasWidth / scale);
    const worldHeight = Math.ceil(canvasHeight / scale);

    const stage = {
      x: Math.floor((worldWidth - STAGE_WIDTH) / 2),
      y: worldHeight - STAGE_HEIGHT,
    };

    const background = paintBackground(worldWidth, worldHeight, stage);
    const scaledBackground = createCanvas(canvasWidth, canvasHeight);
    const backgroundContext = scaledBackground.getContext('2d');

    backgroundContext.imageSmoothingEnabled = false;
    backgroundContext.drawImage(background.canvas, 0, 0, worldWidth * scale, worldHeight * scale);

    this.canvas.width = canvasWidth;
    this.canvas.height = canvasHeight;

    this.view = {
      canvasWidth,
      canvasHeight,
      scale,
      stage,
      background: scaledBackground,
      chimney: { x: background.chimney.x - stage.x, y: background.chimney.y - stage.y },
      fireflies: this.createFireflies(worldWidth, stage),
    };
  }

  createFireflies(worldWidth, stage) {
    const random = seededRandom(42);

    return Array.from({ length: FIREFLY_COUNT }, () => ({
      x: random() * worldWidth - stage.x,
      y: GROUND_Y - 8 - random() * 44,
      phase: random() * Math.PI * 2,
      speed: 0.6 + random() * 0.8,
    }));
  }

  toScreen(value, offset) {
    return Math.round((offset + value) * this.view.scale);
  }

  fillArt(x, y, width, height) {
    const { stage } = this.view;
    const left = this.toScreen(x, stage.x);
    const top = this.toScreen(y, stage.y);
    const right = this.toScreen(x + width, stage.x);
    const bottom = this.toScreen(y + height, stage.y);

    this.context.fillRect(left, top, Math.max(1, right - left), Math.max(1, bottom - top));
  }

  fillArtEllipse(centerX, centerY, radiusX, radiusY) {
    for (let offsetY = -radiusY; offsetY <= radiusY; offsetY += 1) {
      const ratio = offsetY / (radiusY + 0.5);
      const halfWidth = Math.round(radiusX * Math.sqrt(Math.max(0, 1 - ratio * ratio)));

      this.fillArt(centerX - halfWidth, centerY + offsetY, halfWidth * 2 + 1, 1);
    }
  }

  drawSprite(image, x, y, { anchorX = 0, anchorY = 0, flip = false } = {}) {
    const { scale, stage } = this.view;
    const width = Math.round(image.width * scale);
    const height = Math.round(image.height * scale);
    const left = this.toScreen(x - anchorX, stage.x);
    const top = this.toScreen(y - anchorY, stage.y);

    if (flip) {
      this.context.save();
      this.context.translate(left + width, top);
      this.context.scale(-1, 1);
      this.context.drawImage(image, 0, 0, width, height);
      this.context.restore();

      return;
    }

    this.context.drawImage(image, left, top, width, height);
  }

  render() {
    if (!this.view) {
      return;
    }

    const { context, storyTime } = this;
    const { back, front } = this.sprites.bush;
    const sway = this.story.bushSwayAt(storyTime);
    const portal = this.story.portalAt(storyTime);

    context.imageSmoothingEnabled = false;
    context.globalAlpha = 1;
    context.drawImage(this.view.background, 0, 0);

    this.drawSmoke();
    this.drawFireflies();

    const backLayer = swayFrame(back, sway.back);
    const frontLayer = swayFrame(front, sway.front);

    this.drawSprite(backLayer, BUSH_X - backLayer.width / 2, GROUND_Y - backLayer.height);

    this.drawPortalBack(portal);
    this.drawFox(this.story.foxAt(storyTime));
    this.drawButterfly(this.story.butterflyAt(storyTime));
    this.drawPortalFront(portal);

    this.drawSprite(frontLayer, BUSH_X - frontLayer.width / 2, GROUND_Y - frontLayer.height);

    this.drawLandingDust(this.story.dustAt(storyTime));
    this.drawSlideDust(this.story.slideAt(storyTime));
    this.drawBushLeaves(this.story.bushLeavesAt(storyTime));
    this.drawLevelUp(this.story.levelUpAt(storyTime));
  }

  drawFox(fox) {
    if (!fox.visible) {
      return;
    }

    const frame = this.sprites.fox.frameAt(fox.animation, fox.time, fox.lookAt);

    this.clippedBelow(fox.clipBelow, () => {
      this.drawSprite(frame.image, fox.x, fox.y, { anchorX: frame.anchorX, anchorY: frame.anchorY });
    });
  }

  drawButterfly(butterfly) {
    if (!butterfly) {
      return;
    }

    const frames = this.sprites.butterfly;
    const image = frames[Math.floor(butterfly.flap * frames.length) % frames.length];

    this.clippedBelow(butterfly.clipBelow, () => {
      this.drawSprite(image, butterfly.x, butterfly.y, { anchorX: image.width / 2, anchorY: image.height / 2 });
    });
  }

  clippedBelow(clipBelow, draw) {
    if (clipBelow === null || clipBelow === undefined) {
      draw();

      return;
    }

    const { context } = this;

    context.save();
    context.beginPath();
    context.rect(0, 0, this.view.canvasWidth, this.toScreen(clipBelow, this.view.stage.y));
    context.clip();
    draw();
    context.restore();
  }

  drawPortalBack(portal) {
    if (!portal) {
      return;
    }

    const { context } = this;
    const radiusX = Math.max(1, Math.round(PORTAL_SHAPE.radiusX * portal.size));
    const radiusY = Math.max(1, Math.round(PORTAL_SHAPE.radiusY * portal.size));
    const pulse = 0.5 + Math.sin(portal.elapsed * 0.008) * 0.5;

    context.globalAlpha = (0.3 + pulse * 0.15) * Math.min(1, portal.size);
    context.fillStyle = PORTAL_COLORS.glow;
    this.fillArtEllipse(portal.x, portal.y, radiusX + 2, radiusY + 1);
    context.globalAlpha = 1;

    context.fillStyle = PORTAL_COLORS.core;
    this.fillArtEllipse(portal.x, portal.y, radiusX, radiusY);

    if (radiusX > 3) {
      context.fillStyle = PORTAL_COLORS.coreInner;
      this.fillArtEllipse(portal.x, portal.y, Math.round(radiusX * 0.6), Math.max(1, radiusY - 1));
    }

    this.drawPortalRings(portal, radiusX, radiusY, (angle) => Math.sin(angle) < 0);
    this.drawPortalLeaves(portal);
  }

  drawPortalFront(portal) {
    if (!portal) {
      return;
    }

    const radiusX = Math.max(1, Math.round(PORTAL_SHAPE.radiusX * portal.size));
    const radiusY = Math.max(1, Math.round(PORTAL_SHAPE.radiusY * portal.size));

    this.drawPortalRings(portal, radiusX, radiusY, (angle) => Math.sin(angle) >= 0);
    this.drawPortalSparks(portal, radiusX);
    this.drawPortalClosing(portal);
  }

  drawPortalRings(portal, radiusX, radiusY, include) {
    const { context, ambientTime } = this;

    for (const ring of PORTAL_RINGS) {
      const ringX = Math.max(1, Math.round(radiusX * ring.scale));
      const ringY = Math.max(1, Math.round(radiusY * ring.scale));
      const points = ringX * 4;
      const offset = ambientTime * ring.speed;

      for (let index = 0; index < points; index += 1) {
        const angle = (index / points) * Math.PI * 2;

        if (!include(angle)) {
          continue;
        }

        const dash = Math.floor(index + offset) % 6;

        context.fillStyle = dash < 4 ? ring.colors[0] : ring.colors[1];
        this.fillArt(
          Math.round(portal.x + Math.cos(angle) * ringX),
          Math.round(portal.y + Math.sin(angle) * ringY),
          1,
          1,
        );
      }
    }
  }

  drawPortalSparks(portal, radiusX) {
    const { context, ambientTime } = this;

    context.fillStyle = PORTAL_COLORS.spark;

    for (let index = 0; index < SPARK_COUNT; index += 1) {
      const progress = (ambientTime / 900 + index / SPARK_COUNT) % 1;
      const angle = index * 2.4 + progress * 3;

      context.globalAlpha = (1 - progress) * Math.min(1, portal.size);
      this.fillArt(
        portal.x + Math.cos(angle) * (radiusX + progress * 6),
        portal.y + Math.sin(angle) * 3 - progress * 8,
        1,
        1,
      );
    }

    context.globalAlpha = 1;
  }

  drawPortalLeaves(portal) {
    const { context, ambientTime } = this;
    const leaf = this.sprites.portalLeaf;

    for (let index = 0; index < PORTAL_LEAF_COUNT; index += 1) {
      const progress = (ambientTime / 1500 + index / PORTAL_LEAF_COUNT) % 1;
      const swirl = index * 2.1 + progress * 5;
      const fadeIn = Math.min(1, progress / 0.15);
      const fadeOut = 1 - Math.max(0, (progress - 0.4) / 0.6);

      context.globalAlpha = fadeIn * fadeOut * Math.min(1, portal.size);
      this.drawSprite(
        leaf,
        portal.x + Math.sin(swirl) * (4 + progress * 16) - 1,
        portal.y - 2 - progress * 22 + progress * progress * 30,
        { flip: Math.sin(swirl * 1.6) < 0 },
      );
    }

    context.globalAlpha = 1;
  }

  drawPortalClosing(portal) {
    if (portal.closing <= 0) {
      return;
    }

    const { context } = this;
    const progress = portal.closing;
    const leaf = this.sprites.portalLeaf;

    context.globalAlpha = 1 - progress;
    context.fillStyle = PORTAL_COLORS.flash;

    const flashX = Math.round(4 + progress * 22);
    const flashY = Math.max(1, Math.round(1 + progress * 6));

    for (let index = 0; index < flashX * 4; index += 1) {
      const angle = (index / (flashX * 4)) * Math.PI * 2;

      this.fillArt(
        Math.round(portal.x + Math.cos(angle) * flashX),
        Math.round(portal.y + Math.sin(angle) * flashY),
        1,
        1,
      );
    }

    for (let index = 0; index < PORTAL_BURST_LEAVES; index += 1) {
      const angle = (index / PORTAL_BURST_LEAVES) * Math.PI * 2;
      const distance = 4 + progress * 24;

      this.drawSprite(
        leaf,
        portal.x + Math.cos(angle) * distance - 1,
        portal.y + Math.sin(angle) * distance * 0.5 + progress * progress * 16 - 1,
        { flip: index % 2 === 0 },
      );
    }

    context.globalAlpha = 1;
  }

  drawLandingDust(dusts) {
    const { context } = this;

    context.fillStyle = '#efe0c6';

    for (const dust of dusts) {
      const seconds = dust.elapsed / 1000;

      context.globalAlpha = (1 - dust.progress) * 0.85;

      for (let index = 0; index < LANDING_PUFFS; index += 1) {
        const side = index % 2 === 0 ? 1 : -1;
        const speed = 14 + (index >> 1) * 9;
        const size = index < 2 ? 2 : 1;

        this.fillArt(
          dust.x + side * (3 + speed * seconds),
          dust.y - 1 - (index >> 1) - 10 * seconds + 16 * seconds * seconds,
          size,
          size,
        );
      }
    }

    context.globalAlpha = 1;
  }

  drawFireflies() {
    const { context, ambientTime, view } = this;

    for (const firefly of view.fireflies) {
      const time = ambientTime * firefly.speed;
      const x = firefly.x + Math.sin(time * 0.0007 + firefly.phase) * 12;
      const y = firefly.y + Math.sin(time * 0.0013 + firefly.phase * 2) * 5;
      const glow = 0.5 + Math.sin(time * 0.003 + firefly.phase) * 0.5;

      context.globalAlpha = glow * 0.45;
      context.fillStyle = '#ffcf4a';
      this.fillArt(x - 1, y, 3, 1);
      this.fillArt(x, y - 1, 1, 3);

      context.globalAlpha = 0.35 + glow * 0.65;
      context.fillStyle = '#fff6b8';
      this.fillArt(x, y, 1, 1);
    }

    context.globalAlpha = 1;
  }

  drawSmoke() {
    const { context, ambientTime, view } = this;

    context.fillStyle = '#ead6c6';

    for (let index = 0; index < SMOKE_PUFFS; index += 1) {
      const progress = (ambientTime / 3200 + index / SMOKE_PUFFS) % 1;
      const size = progress < 0.5 ? 1 : 2;

      context.globalAlpha = (1 - progress) * 0.55;
      this.fillArt(
        view.chimney.x + Math.sin(progress * 5 + index) * 1.5 + progress * 5,
        view.chimney.y - progress * 14,
        size,
        size,
      );
    }

    context.globalAlpha = 1;
  }

  drawSlideDust(slide) {
    if (!slide) {
      return;
    }

    const { context } = this;

    context.fillStyle = '#efe0c6';

    for (let index = 0; index < DUST_PUFFS; index += 1) {
      const emittedAt = index * DUST_INTERVAL;
      const age = slide.elapsed - emittedAt;

      if (age < 0 || age > DUST_LIFETIME) {
        continue;
      }

      const seconds = age / 1000;
      const direction = index % 2 === 0 ? 1 : -0.6;

      context.globalAlpha = 1 - age / DUST_LIFETIME;
      this.fillArt(
        slide.positionAt(emittedAt) + direction * (6 + index * 3) * seconds * 4,
        slide.y - 1 - 22 * seconds + 40 * seconds * seconds,
        1,
        1,
      );
    }

    context.globalAlpha = 1;
  }

  drawBushLeaves(elapsed) {
    if (elapsed === null) {
      return;
    }

    const seconds = elapsed / 1000;
    const fade = Math.max(0, Math.min(1, (2 - seconds) / 0.5));

    this.context.globalAlpha = fade;

    BUSH_LEAVES.forEach((item, index) => {
      const flutter = Math.sin(seconds * 6 + index) * 3;
      const x = BUSH_X + item.x + item.vx * seconds + flutter;
      const y = Math.min(GROUND_Y - 2, GROUND_Y + item.y + item.vy * seconds + 0.5 * LEAF_GRAVITY * seconds * seconds);

      this.drawSprite(this.sprites.leaf, x - 1, y - 1, {
        flip: Math.sin(seconds * 8 + index * 1.7) < 0,
      });
    });

    this.context.globalAlpha = 1;
  }

  drawLevelUp(levelUp) {
    if (!levelUp) {
      return;
    }

    const { elapsed } = levelUp;
    const isBlinkingOff = elapsed < 320 && Math.floor(elapsed / 80) % 2 === 1;

    if (isBlinkingOff) {
      return;
    }

    const image = this.sprites.levelUp;
    const rise = Math.min(1, elapsed / 500);
    const offsetY = (1 - (1 - rise) * (1 - rise)) * 4;

    this.context.globalAlpha = Math.min(1, (levelUp.duration - elapsed) / 400);
    this.drawSprite(image, levelUp.x - image.width / 2, levelUp.y - offsetY - image.height / 2);
    this.context.globalAlpha = 1;
  }
}
