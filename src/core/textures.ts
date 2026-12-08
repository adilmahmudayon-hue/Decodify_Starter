import Phaser from 'phaser';
import { seededRandom } from '@/utils/math';

/**
 * All art in the starter is **generated at runtime** with the canvas API.
 *
 * That is a deliberate choice:
 *  - no external asset downloads, no licensing questions
 *  - every pixel is replaceable — see docs/ASSETS.md
 *  - participants can read exactly how a sprite is made
 *
 * To use your own art, drop a PNG in `public/assets/` and either load it in
 * PreloadScene or replace a generator here.
 */

export const TEX = {
  hero: 'hero',
  walker: 'walker',
  npc: 'npc',
  coin: 'coin',
  goal: 'goal',
  spring: 'spring',
  spike: 'spike',
  platform: 'platform',
  particle: 'particle',
  tileGrass: 'tile-grass',
  tileDirt: 'tile-dirt',
  tileStreetTop: 'tile-street-top',
  tileStreetBrick: 'tile-street-brick',
  tileOneway: 'tile-oneway',
} as const;

/** The hero sheet is 8 frames of 32×32, laid out left to right. */
export const HERO_FRAME_SIZE = 32;
export const HERO_FRAME_COUNT = 8;

type Ctx = CanvasRenderingContext2D;

function makeCanvas(
  scene: Phaser.Scene,
  key: string,
  width: number,
  height: number,
  draw: (ctx: Ctx) => void,
): void {
  if (scene.textures.exists(key)) return;
  const texture = scene.textures.createCanvas(key, width, height);
  if (!texture) return;
  const ctx = texture.getContext();
  ctx.imageSmoothingEnabled = false;
  draw(ctx);
  texture.refresh();
}

function rounded(ctx: Ctx, x: number, y: number, w: number, h: number, r: number): void {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
}

function circle(ctx: Ctx, x: number, y: number, r: number): void {
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.closePath();
}

/* ------------------------------------------------------------------ tiles */

function drawDirt(ctx: Ctx): void {
  ctx.fillStyle = '#7a5230';
  ctx.fillRect(0, 0, 32, 32);

  // subtle banding so large ground masses do not look flat
  ctx.fillStyle = 'rgba(0, 0, 0, 0.10)';
  ctx.fillRect(0, 22, 32, 10);

  const rand = seededRandom(7);
  ctx.fillStyle = 'rgba(0, 0, 0, 0.16)';
  for (let i = 0; i < 9; i++) {
    ctx.fillRect(Math.floor(rand() * 28), 10 + Math.floor(rand() * 20), 3, 2);
  }
  ctx.fillStyle = 'rgba(255, 255, 255, 0.08)';
  for (let i = 0; i < 5; i++) {
    ctx.fillRect(Math.floor(rand() * 28), 4 + Math.floor(rand() * 16), 2, 2);
  }

  ctx.strokeStyle = 'rgba(0, 0, 0, 0.25)';
  ctx.lineWidth = 1;
  ctx.strokeRect(0.5, 0.5, 31, 31);
}

function drawGrassTop(ctx: Ctx): void {
  drawDirt(ctx);

  ctx.fillStyle = '#4fae56';
  ctx.fillRect(0, 0, 32, 9);
  ctx.fillStyle = '#6fd272';
  ctx.fillRect(0, 0, 32, 4);
  ctx.fillStyle = 'rgba(0, 0, 0, 0.12)';
  ctx.fillRect(0, 9, 32, 2);

  // little blades poking down into the dirt
  ctx.fillStyle = '#4fae56';
  for (let i = 0; i < 4; i++) {
    const x = 3 + i * 8;
    ctx.fillRect(x, 9, 3, 3);
    ctx.fillRect(x + 1, 12, 1, 2);
  }
}

function drawStreetBrick(ctx: Ctx): void {
  const outline = '#23184a';
  const base = '#6241c7';
  const mid = '#7652e0';
  const light = '#9c7dff';
  const shadow = '#462b9c';

  // Base lavender-purple brick fill
  ctx.fillStyle = base;
  ctx.fillRect(0, 0, 32, 32);

  // Two staggered rows of pixel bricks (top row: 2 bricks, bottom row: offset)
  const drawBrick = (x: number, y: number, w: number, h: number) => {
    ctx.fillStyle = mid;
    ctx.fillRect(x + 1, y + 1, w - 2, h - 2);
    // Lilac top/left bevel highlight
    ctx.fillStyle = light;
    ctx.fillRect(x + 1, y + 1, w - 2, 2);
    ctx.fillRect(x + 1, y + 1, 2, h - 3);
    // Deep violet bottom/right shadow
    ctx.fillStyle = shadow;
    ctx.fillRect(x + 1, y + h - 3, w - 2, 2);
    ctx.fillRect(x + w - 3, y + 2, 2, h - 3);
    // Crisp 1px dark indigo mortar outline
    ctx.fillStyle = outline;
    ctx.fillRect(x, y, w, 1);
    ctx.fillRect(x, y + h - 1, w, 1);
    ctx.fillRect(x, y, 1, h);
    ctx.fillRect(x + w - 1, y, 1, h);
  };

  drawBrick(0, 0, 16, 16);
  drawBrick(16, 0, 16, 16);
  drawBrick(-8, 16, 16, 16);
  drawBrick(8, 16, 16, 16);
  drawBrick(24, 16, 16, 16);

  // Subtle pixel speckles for pavement texture
  const rand = seededRandom(11);
  for (let i = 0; i < 6; i++) {
    const sx = 2 + Math.floor(rand() * 28);
    const sy = 2 + Math.floor(rand() * 28);
    ctx.fillStyle = i % 2 === 0 ? 'rgba(255, 255, 255, 0.14)' : 'rgba(24, 15, 56, 0.22)';
    ctx.fillRect(sx, sy, 2, 1);
  }
}

function drawStreetTop(ctx: Ctx): void {
  drawStreetBrick(ctx);

  const outline = '#23184a';
  const topSlab = '#8a63f6';
  const topHighlight = '#cbb8ff';
  const topShadow = '#5234ad';

  // Crisp pavement curb slab across top 10px
  ctx.fillStyle = outline;
  ctx.fillRect(0, 0, 32, 1);
  ctx.fillRect(0, 10, 32, 1);
  ctx.fillStyle = topSlab;
  ctx.fillRect(0, 1, 32, 9);
  // Bright lilac top highlight strip
  ctx.fillStyle = topHighlight;
  ctx.fillRect(0, 1, 32, 3);
  // Subtle underside lip shadow
  ctx.fillStyle = topShadow;
  ctx.fillRect(0, 8, 32, 2);
  // Vertical curb joint seams
  ctx.fillStyle = outline;
  ctx.fillRect(0, 1, 1, 9);
  ctx.fillRect(15, 1, 1, 9);
  ctx.fillRect(31, 1, 1, 9);

  // Subtle emerald grass/moss tufts along the curb top
  const tufts: Array<[number, number, number]> = [
    [2, 1, 6],
    [11, 1, 4],
    [19, 1, 7],
    [28, 1, 3],
  ];
  for (const [tx, ty, tw] of tufts) {
    // Dark outline underneath tuft
    ctx.fillStyle = outline;
    ctx.fillRect(tx, ty + 4, tw, 1);
    // Emerald base
    ctx.fillStyle = '#22a866';
    ctx.fillRect(tx, ty + 1, tw, 3);
    // Bright mint-emerald pixel highlight
    ctx.fillStyle = '#58e39a';
    ctx.fillRect(tx, ty, tw - 1, 2);
    // Small hanging moss pixel
    if (tw >= 6) {
      ctx.fillStyle = '#187d4f';
      ctx.fillRect(tx + 2, ty + 4, 2, 2);
    }
  }
}

function drawOneway(ctx: Ctx): void {
  ctx.clearRect(0, 0, 32, 32);
  ctx.fillStyle = '#c98a4b';
  ctx.fillRect(0, 6, 32, 8);
  ctx.fillStyle = '#e8ab63';
  ctx.fillRect(0, 6, 32, 3);
  ctx.fillStyle = 'rgba(0, 0, 0, 0.18)';
  ctx.fillRect(0, 12, 32, 2);
  // a hint of support so the platform reads as solid
  ctx.fillStyle = 'rgba(0, 0, 0, 0.22)';
  ctx.fillRect(6, 14, 3, 4);
  ctx.fillRect(23, 14, 3, 4);
}

function drawSpike(ctx: Ctx): void {
  ctx.clearRect(0, 0, 32, 32);
  ctx.fillStyle = '#3d4450';
  ctx.fillRect(2, 26, 28, 5);
  ctx.fillStyle = '#c9d1d9';
  ctx.strokeStyle = 'rgba(0, 0, 0, 0.35)';
  ctx.lineWidth = 1;
  for (let i = 0; i < 4; i++) {
    const x = 2 + i * 7;
    ctx.beginPath();
    ctx.moveTo(x, 26);
    ctx.lineTo(x + 3.5, 12);
    ctx.lineTo(x + 7, 26);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }
  ctx.fillStyle = 'rgba(255, 255, 255, 0.45)';
  for (let i = 0; i < 4; i++) {
    const x = 2 + i * 7;
    ctx.fillRect(x + 3, 16, 1, 8);
  }
}

function drawSpring(ctx: Ctx): void {
  ctx.clearRect(0, 0, 32, 32);
  // base
  ctx.fillStyle = '#4b5563';
  ctx.fillRect(3, 27, 26, 5);
  // coil
  ctx.strokeStyle = '#f59e0b';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(9, 26);
  ctx.lineTo(23, 23);
  ctx.lineTo(9, 20);
  ctx.lineTo(23, 17);
  ctx.stroke();
  // top plate
  ctx.fillStyle = '#ef476f';
  rounded(ctx, 4, 11, 24, 7, 3);
  ctx.fill();
  ctx.fillStyle = '#ff7a99';
  ctx.fillRect(6, 11, 20, 3);
}

function drawPlatform(ctx: Ctx): void {
  ctx.clearRect(0, 0, 96, 24);
  ctx.fillStyle = '#b07a3c';
  rounded(ctx, 0, 2, 96, 18, 5);
  ctx.fill();
  ctx.fillStyle = '#d79a55';
  ctx.fillRect(2, 3, 92, 5);
  ctx.fillStyle = 'rgba(0, 0, 0, 0.25)';
  ctx.fillRect(2, 17, 92, 3);
  ctx.fillStyle = '#5d3d1c';
  [10, 48, 86].forEach((x) => {
    circle(ctx, x, 11, 2);
    ctx.fill();
  });
}

/* ------------------------------------------------------------------- items */

function drawCoin(ctx: Ctx): void {
  ctx.clearRect(0, 0, 24, 24);
  circle(ctx, 12, 12, 10);
  ctx.fillStyle = '#c98a12';
  ctx.fill();
  circle(ctx, 12, 12, 8);
  ctx.fillStyle = '#ffd166';
  ctx.fill();
  circle(ctx, 12, 12, 5);
  ctx.fillStyle = '#f2b632';
  ctx.fill();
  ctx.fillStyle = '#fff3c4';
  ctx.beginPath();
  ctx.arc(9, 8, 3, Math.PI * 0.9, Math.PI * 1.7);
  ctx.strokeStyle = '#fff3c4';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.fillStyle = '#b8790a';
  ctx.fillRect(11, 7, 2, 10);
}

function drawGoal(ctx: Ctx): void {
  ctx.clearRect(0, 0, 32, 96);
  // pole
  ctx.fillStyle = '#b9c2cc';
  ctx.fillRect(13, 6, 6, 90);
  ctx.fillStyle = '#e8eef4';
  ctx.fillRect(13, 6, 2, 90);
  // ball on top
  circle(ctx, 16, 6, 4);
  ctx.fillStyle = '#ffd166';
  ctx.fill();
  // flag
  ctx.fillStyle = '#ef476f';
  ctx.beginPath();
  ctx.moveTo(19, 10);
  ctx.lineTo(31, 18);
  ctx.lineTo(19, 26);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#ff8ba5';
  ctx.beginPath();
  ctx.moveTo(19, 10);
  ctx.lineTo(26, 14);
  ctx.lineTo(19, 18);
  ctx.closePath();
  ctx.fill();
}

function drawNpc(ctx: Ctx): void {
  ctx.clearRect(0, 0, 32, 32);
  const ink = '#18122b';
  const shell = '#f4f9ff';
  const shellShade = '#b9d4f2';
  const coral = '#e84a7f';
  const visor = '#1b1738';
  const eyeGlow = '#4ef2b8';
  const gold = '#ffd84d';

  // Antenna stem & glowing golden orb with 1px outline
  ctx.fillStyle = ink;
  ctx.fillRect(15, 4, 2, 4);
  ctx.fillRect(13, 1, 6, 4);
  ctx.fillStyle = gold;
  ctx.fillRect(14, 2, 4, 2);

  // Main body outline (1px crisp pixel border)
  ctx.fillStyle = ink;
  ctx.fillRect(7, 7, 18, 20);
  ctx.fillRect(6, 9, 20, 16);

  // Bright ivory-white chassis (high contrast against blue sky & purple bricks)
  ctx.fillStyle = shell;
  ctx.fillRect(8, 8, 16, 18);
  ctx.fillRect(7, 10, 18, 14);
  // Cool lower shading
  ctx.fillStyle = shellShade;
  ctx.fillRect(8, 21, 16, 5);
  ctx.fillRect(21, 10, 4, 14);

  // Coral-pink accent belt
  ctx.fillStyle = coral;
  ctx.fillRect(8, 21, 16, 3);
  ctx.fillStyle = '#ff8bb3';
  ctx.fillRect(9, 21, 10, 1);

  // Dark arcade visor + glowing mint eyes
  ctx.fillStyle = visor;
  ctx.fillRect(9, 11, 14, 8);
  ctx.fillStyle = eyeGlow;
  ctx.fillRect(11, 14, 3, 3);
  ctx.fillRect(18, 14, 3, 3);
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(11, 14, 1, 1);
  ctx.fillRect(18, 14, 1, 1);

  // Feet with 1px dark outline
  ctx.fillStyle = ink;
  ctx.fillRect(8, 26, 6, 4);
  ctx.fillRect(18, 26, 6, 4);
  ctx.fillStyle = coral;
  ctx.fillRect(9, 27, 4, 2);
  ctx.fillRect(19, 27, 4, 2);
}

function drawWalker(ctx: Ctx): void {
  // two 32×32 frames side by side
  ctx.clearRect(0, 0, 64, 32);
  const ink = '#18122b';
  const body = '#e83b6f';
  const bodyLight = '#ff7da8';
  const bodyDark = '#9e1d4a';
  const spike = '#ffd84d';
  const boot = '#29204a';

  const frame = (ox: number, squash: number, footShift: number) => {
    const top = 11 + squash;
    const h = 16 - squash;

    // Top golden crest spikes (crisp 1px outline)
    ctx.fillStyle = ink;
    ctx.fillRect(ox + 11, top - 3, 4, 4);
    ctx.fillRect(ox + 17, top - 3, 4, 4);
    ctx.fillStyle = spike;
    ctx.fillRect(ox + 12, top - 2, 2, 3);
    ctx.fillRect(ox + 18, top - 2, 2, 3);

    // Body 1px dark outline
    ctx.fillStyle = ink;
    ctx.fillRect(ox + 6, top, 20, h);
    ctx.fillRect(ox + 5, top + 2, 22, h - 3);

    // Vibrant coral-crimson fill (pops against purple bricks & blue sky)
    ctx.fillStyle = body;
    ctx.fillRect(ox + 7, top + 1, 18, h - 2);
    ctx.fillRect(ox + 6, top + 3, 20, h - 5);

    // Top highlight & bottom shadow
    ctx.fillStyle = bodyLight;
    ctx.fillRect(ox + 8, top + 2, 14, 3);
    ctx.fillStyle = bodyDark;
    ctx.fillRect(ox + 7, top + h - 4, 18, 3);

    // Fierce high-contrast eyes
    ctx.fillStyle = ink;
    ctx.fillRect(ox + 9, top + 5, 5, 6);
    ctx.fillRect(ox + 18, top + 5, 5, 6);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(ox + 10, top + 6, 3, 4);
    ctx.fillRect(ox + 19, top + 6, 3, 4);
    ctx.fillStyle = ink;
    ctx.fillRect(ox + 11, top + 7, 2, 2);
    ctx.fillRect(ox + 20, top + 7, 2, 2);
    // Angry brow pixels
    ctx.fillStyle = ink;
    ctx.fillRect(ox + 10, top + 5, 4, 1);
    ctx.fillRect(ox + 18, top + 5, 4, 1);

    // Alternating boots with 1px outline
    const f1 = ox + 7 + footShift;
    const f2 = ox + 18 - footShift;
    ctx.fillStyle = ink;
    ctx.fillRect(f1, 26, 7, 5);
    ctx.fillRect(f2, 26, 7, 5);
    ctx.fillStyle = boot;
    ctx.fillRect(f1 + 1, 27, 5, 3);
    ctx.fillRect(f2 + 1, 27, 5, 3);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(f1 + 1, 29, 5, 1);
    ctx.fillRect(f2 + 1, 29, 5, 1);
  };

  frame(0, 0, 1);
  frame(32, 2, -1);
}

function drawHero(ctx: Ctx): void {
  const ink = '#18122b';
  const body = '#ffad33';
  const bodyLight = '#ffe08a';
  const bodyDark = '#d97218';
  const scarf = '#ff3d77';
  const scarfDark = '#bd1e50';
  const shoe = '#ffffff';
  const shoeSole = '#2b244d';

  const drawFrame = (index: number) => {
    const ox = index * HERO_FRAME_SIZE;
    ctx.save();
    ctx.clearRect(ox, 0, 32, 32);

    const isRun = index >= 1 && index <= 4;
    const phase = isRun ? index - 1 : 0;
    const bob = isRun && phase % 2 === 1 ? 1 : 0;
    const hurt = index === 7;

    let footA = 26;
    let footB = 26;
    let offA = -6;
    let offB = 1;

    if (isRun) {
      const swing = [0, 2, 0, -2][phase] ?? 0;
      const lift = [0, 1, 0, 1][phase] ?? 0;
      offA = -6 + swing;
      offB = 1 - swing;
      footA = 26 - lift;
      footB = 26 - (1 - lift);
    } else if (index === 5) {
      // jump: feet tucked
      footA = 24;
      footB = 24;
      offA = -5;
      offB = 1;
    } else if (index === 6) {
      // fall: feet spread
      offA = -7;
      offB = 2;
    } else if (hurt) {
      footA = 25;
      footB = 25;
      offA = -7;
      offB = 2;
    }

    // Crisp pixel sneakers with 1px dark outline
    const drawShoe = (sx: number, sy: number) => {
      ctx.fillStyle = ink;
      ctx.fillRect(sx, sy, 7, 5);
      ctx.fillStyle = shoe;
      ctx.fillRect(sx + 1, sy + 1, 5, 2);
      ctx.fillStyle = shoeSole;
      ctx.fillRect(sx + 1, sy + 3, 5, 1);
    };
    drawShoe(ox + 16 + offA, footA);
    drawShoe(ox + 16 + offB, footB);

    // Fluttering scarf tail behind body
    const tailY = index === 5 ? 19 + bob : index === 6 ? 14 + bob : 17 + bob;
    const tailW = isRun ? 7 : 5;
    ctx.fillStyle = ink;
    ctx.fillRect(ox + 22, tailY - 1, tailW + 2, 5);
    ctx.fillStyle = scarf;
    ctx.fillRect(ox + 23, tailY, tailW, 3);
    ctx.fillStyle = scarfDark;
    ctx.fillRect(ox + 23, tailY + 2, tailW, 1);

    // Body 1px dark outline
    ctx.fillStyle = ink;
    ctx.fillRect(ox + 8, 5 + bob, 16, 22);
    ctx.fillRect(ox + 7, 7 + bob, 18, 18);

    // High-contrast golden-amber hero fill
    ctx.fillStyle = body;
    ctx.fillRect(ox + 9, 6 + bob, 14, 20);
    ctx.fillRect(ox + 8, 8 + bob, 16, 16);

    // Top sunny highlight & bottom shade
    ctx.fillStyle = bodyLight;
    ctx.fillRect(ox + 10, 7 + bob, 11, 3);
    ctx.fillStyle = bodyDark;
    ctx.fillRect(ox + 9, 21 + bob, 14, 5);

    // Magenta-coral scarf wrap with crisp 1px border
    ctx.fillStyle = ink;
    ctx.fillRect(ox + 7, 16 + bob, 18, 5);
    ctx.fillStyle = scarf;
    ctx.fillRect(ox + 8, 17 + bob, 16, 3);
    ctx.fillStyle = '#ff85a8';
    ctx.fillRect(ox + 9, 17 + bob, 12, 1);

    // Eyes
    if (hurt) {
      ctx.fillStyle = ink;
      for (const ex of [12, 19]) {
        ctx.fillRect(ox + ex, 10 + bob, 1, 1);
        ctx.fillRect(ox + ex + 2, 10 + bob, 1, 1);
        ctx.fillRect(ox + ex + 1, 11 + bob, 1, 1);
        ctx.fillRect(ox + ex, 12 + bob, 1, 1);
        ctx.fillRect(ox + ex + 2, 12 + bob, 1, 1);
      }
    } else {
      ctx.fillStyle = ink;
      ctx.fillRect(ox + 11, 10 + bob, 4, 5);
      ctx.fillRect(ox + 18, 10 + bob, 4, 5);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(ox + 12, 11 + bob, 2, 3);
      ctx.fillRect(ox + 19, 11 + bob, 2, 3);
      ctx.fillStyle = ink;
      ctx.fillRect(ox + 13, 12 + bob, 1, 2);
      ctx.fillRect(ox + 20, 12 + bob, 1, 2);
    }

    // Arms with 1px dark outline
    const drawArm = (ax: number, ay: number, ah: number) => {
      ctx.fillStyle = ink;
      ctx.fillRect(ax, ay, 4, ah);
      ctx.fillStyle = body;
      ctx.fillRect(ax + 1, ay + 1, 2, ah - 2);
      ctx.fillStyle = bodyLight;
      ctx.fillRect(ax + 1, ay + 1, 2, 1);
    };
    if (index === 5) {
      drawArm(ox + 5, 9 + bob, 8);
      drawArm(ox + 23, 9 + bob, 8);
    } else {
      const armShift = isRun && phase % 2 === 1 ? 1 : 0;
      drawArm(ox + 5, 15 + bob + armShift, 7);
      drawArm(ox + 23, 15 + bob - armShift, 7);
    }

    ctx.restore();
  };

  for (let i = 0; i < HERO_FRAME_COUNT; i++) drawFrame(i);
}

/* ------------------------------------------------------------------- entry */

export function createGameTextures(scene: Phaser.Scene): void {
  makeCanvas(scene, TEX.tileDirt, 32, 32, drawDirt);
  makeCanvas(scene, TEX.tileGrass, 32, 32, drawGrassTop);
  makeCanvas(scene, TEX.tileStreetBrick, 32, 32, drawStreetBrick);
  makeCanvas(scene, TEX.tileStreetTop, 32, 32, drawStreetTop);
  makeCanvas(scene, TEX.tileOneway, 32, 32, drawOneway);
  makeCanvas(scene, TEX.spike, 32, 32, drawSpike);
  makeCanvas(scene, TEX.spring, 32, 32, drawSpring);
  makeCanvas(scene, TEX.platform, 96, 24, drawPlatform);
  makeCanvas(scene, TEX.coin, 24, 24, drawCoin);
  makeCanvas(scene, TEX.goal, 32, 96, drawGoal);
  makeCanvas(scene, TEX.npc, 32, 32, drawNpc);
  makeCanvas(scene, TEX.walker, 64, 32, drawWalker);
  makeCanvas(scene, TEX.particle, 8, 8, (ctx) => {
    circle(ctx, 4, 4, 4);
    ctx.fillStyle = '#ffffff';
    ctx.fill();
  });

  // Hero and walker are strips, so we slice them into frames manually.
  makeCanvas(scene, TEX.hero, HERO_FRAME_SIZE * HERO_FRAME_COUNT, HERO_FRAME_SIZE, (ctx) => {
    drawHero(ctx);
  });
  addStripFrames(scene, TEX.hero, HERO_FRAME_COUNT, HERO_FRAME_SIZE);

  addStripFrames(scene, TEX.walker, 2, 32);
}

function addStripFrames(scene: Phaser.Scene, key: string, count: number, size: number): void {
  const texture = scene.textures.get(key);
  if (texture.frameTotal > 1) return;
  for (let i = 0; i < count; i++) {
    texture.add(i, 0, i * size, 0, size, size);
  }
}
