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
  heroDusk: 'hero-dusk',
  heroDiver: 'hero-diver',
  heroStreet: 'hero-street',
  walker: 'walker',
  trooper: 'trooper',
  shark: 'shark',
  octopus: 'octopus',
  hound: 'hound',
  boss: 'boss',
  npc: 'npc',
  coin: 'coin',
  goal: 'goal',
  checkpointOff: 'checkpoint-off',
  checkpointOn: 'checkpoint-on',
  spring: 'spring',
  spike: 'spike',
  platform: 'platform',
  particle: 'particle',
  tileGrass: 'tile-grass',
  tileDirt: 'tile-dirt',
  tileStreetTop: 'tile-street-top',
  tileStreetBrick: 'tile-street-brick',
  tileRoadTop: 'tile-road-top',
  tileRoadFill: 'tile-road-fill',
  manholeRim: 'manhole-rim',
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

function drawRoadFill(ctx: Ctx): void {
  // Deep dark asphalt / subterranean street foundation
  ctx.fillStyle = '#1b1d2b';
  ctx.fillRect(0, 0, 32, 32);
  ctx.fillStyle = '#25283b';
  ctx.fillRect(1, 1, 14, 14);
  ctx.fillRect(17, 1, 14, 14);
  ctx.fillRect(0, 17, 7, 14);
  ctx.fillRect(9, 17, 14, 14);
  ctx.fillRect(25, 17, 7, 14);
  ctx.fillStyle = '#12131f';
  ctx.fillRect(0, 0, 32, 1);
  ctx.fillRect(0, 16, 32, 1);
}

function drawRoadTop(ctx: Ctx): void {
  // Street asphalt surface with concrete curb & yellow dashed lane stripe
  ctx.fillStyle = '#272a3b';
  ctx.fillRect(0, 0, 32, 32);

  // Top sidewalk curb edge
  ctx.fillStyle = '#141624';
  ctx.fillRect(0, 0, 32, 1);
  ctx.fillStyle = '#8b93b0';
  ctx.fillRect(0, 1, 32, 3);
  ctx.fillStyle = '#565d78';
  ctx.fillRect(0, 4, 32, 2);
  ctx.fillStyle = '#181a29';
  ctx.fillRect(0, 6, 32, 1);

  // Asphalt grain speckles
  const rand = seededRandom(55);
  for (let i = 0; i < 10; i++) {
    const sx = Math.floor(rand() * 30);
    const sy = 8 + Math.floor(rand() * 22);
    ctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.08)' : 'rgba(0,0,0,0.22)';
    ctx.fillRect(sx, sy, 2, 1);
  }

  // Crisp yellow dashed road stripe across the middle
  ctx.fillStyle = '#ffd84d';
  ctx.fillRect(5, 17, 22, 4);
  ctx.fillStyle = '#c99318';
  ctx.fillRect(5, 20, 22, 1);

  // Subtle lower asphalt edge
  ctx.fillStyle = '#181a29';
  ctx.fillRect(0, 30, 32, 2);
}

function drawManholeRim(ctx: Ctx): void {
  // High-visibility open street manhole: bright steel rim, yellow/black hazard
  // caution stripes, inner ring/ladder grate markings, and subtle steam wisps.
  ctx.clearRect(0, 0, 32, 32);

  // Outer dark outline + bright metallic steel rim lip
  ctx.fillStyle = '#0e0f1a';
  ctx.fillRect(0, 0, 32, 12);
  ctx.fillStyle = '#e6f0ff';
  ctx.fillRect(1, 1, 30, 3);
  ctx.fillStyle = '#9aa8c4';
  ctx.fillRect(1, 4, 30, 2);

  // High-contrast safety yellow & black hazard caution stripe band
  ctx.fillStyle = '#ffd84d';
  ctx.fillRect(1, 6, 30, 4);
  ctx.fillStyle = '#141421';
  ctx.fillRect(4, 6, 5, 4);
  ctx.fillRect(14, 6, 5, 4);
  ctx.fillRect(24, 6, 5, 4);

  // Bright inner metallic ring edge & recessed sewer grate/ladder rungs
  ctx.fillStyle = '#090a14';
  ctx.fillRect(2, 12, 28, 20);
  ctx.fillStyle = '#6f7e9e';
  ctx.fillRect(2, 12, 2, 20);
  ctx.fillRect(28, 12, 2, 20);
  // High-contrast steel ladder rungs inside the open manhole
  ctx.fillStyle = '#c8d6f0';
  ctx.fillRect(8, 16, 16, 2);
  ctx.fillRect(8, 24, 16, 2);
  ctx.fillStyle = '#ffd84d';
  ctx.fillRect(6, 16, 2, 2);
  ctx.fillRect(24, 16, 2, 2);
  ctx.fillRect(6, 24, 2, 2);
  ctx.fillRect(24, 24, 2, 2);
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
  // 48x96 unmistakable checkered finish flag on a tall flagpole
  ctx.clearRect(0, 0, 48, 96);
  const ink = '#18122b';

  // Grounded stone/iron base pedestal
  ctx.fillStyle = ink;
  ctx.fillRect(6, 86, 20, 10);
  ctx.fillStyle = '#6c7591';
  ctx.fillRect(7, 87, 18, 8);
  ctx.fillStyle = '#a5b0cc';
  ctx.fillRect(7, 87, 18, 3);

  // Tall metallic flagpole with 1px dark outline
  ctx.fillStyle = ink;
  ctx.fillRect(13, 8, 6, 80);
  ctx.fillStyle = '#d4deed';
  ctx.fillRect(14, 9, 4, 78);
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(14, 9, 2, 78);

  // Golden finial orb on top
  ctx.fillStyle = ink;
  ctx.fillRect(11, 2, 10, 9);
  ctx.fillStyle = '#ffd84d';
  ctx.fillRect(12, 3, 8, 7);
  ctx.fillStyle = '#fff5b8';
  ctx.fillRect(13, 4, 3, 3);

  // Large fluttering checkered red-coral & white finish flag
  ctx.fillStyle = ink;
  ctx.fillRect(18, 12, 28, 22);
  // Subtle swallowtail wave notch on right edge
  ctx.clearRect(44, 19, 4, 8);
  ctx.fillStyle = ink;
  ctx.fillRect(43, 19, 2, 8);

  // Checkered pattern inside the flag
  const cell = 5;
  for (let row = 0; row < 4; row++) {
    for (let col = 0; col < 5; col++) {
      const isRed = (row + col) % 2 === 0;
      ctx.fillStyle = isRed ? '#ef476f' : '#ffffff';
      const fx = 19 + col * cell;
      const fy = 13 + row * cell;
      const fw = col === 4 ? 5 : cell;
      const fh = row === 3 ? 5 : cell;
      ctx.fillRect(fx, fy, fw, fh);
    }
  }
  // Golden hoist trim
  ctx.fillStyle = '#ffd84d';
  ctx.fillRect(19, 13, 2, 20);
}

function drawCheckpoint(ctx: Ctx, active: boolean): void {
  // 24x44 pixel-art checkpoint beacon / flag post
  ctx.clearRect(0, 0, 24, 44);
  const ink = '#18122b';
  const pole = active ? '#eef5ff' : '#8d99b0';
  const flag = active ? '#4ef2b8' : '#58607a';
  const flagHi = active ? '#b8ffea' : '#7b84a3';
  const crystal = active ? '#ffd84d' : '#4a5069';

  // Grounded pedestal
  ctx.fillStyle = ink;
  ctx.fillRect(4, 38, 16, 6);
  ctx.fillStyle = active ? '#48527a' : '#363b52';
  ctx.fillRect(5, 39, 14, 4);

  // Pole
  ctx.fillStyle = ink;
  ctx.fillRect(8, 8, 5, 31);
  ctx.fillStyle = pole;
  ctx.fillRect(9, 9, 3, 29);

  // Beacon crystal on top
  ctx.fillStyle = ink;
  ctx.fillRect(7, 2, 7, 7);
  ctx.fillStyle = crystal;
  ctx.fillRect(8, 3, 5, 5);
  if (active) {
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(9, 4, 2, 2);
  }

  // Checkpoint pennant (lowered when off, raised & bright when active)
  const fy = active ? 10 : 20;
  ctx.fillStyle = ink;
  ctx.fillRect(12, fy, 11, 10);
  ctx.fillStyle = flag;
  ctx.fillRect(13, fy + 1, 9, 8);
  ctx.fillStyle = flagHi;
  ctx.fillRect(13, fy + 1, 9, 2);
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

function drawTrooper(ctx: Ctx): void {
  ctx.clearRect(0, 0, 32, 32);
  const ink = '#18122b';
  const armor = '#f4f8ff';
  const armorShade = '#c1cde3';
  const darkSuit = '#25293d';
  const visor = '#151829';

  // Helmet (white/light armor with 1px dark outline)
  ctx.fillStyle = ink;
  ctx.fillRect(8, 3, 16, 12);
  ctx.fillRect(7, 5, 18, 9);
  ctx.fillStyle = armor;
  ctx.fillRect(9, 4, 14, 10);
  ctx.fillRect(8, 6, 16, 7);
  ctx.fillStyle = armorShade;
  ctx.fillRect(9, 12, 14, 2);

  // Dark T-style visor
  ctx.fillStyle = visor;
  ctx.fillRect(8, 7, 15, 4);
  ctx.fillRect(13, 10, 4, 3);
  ctx.fillStyle = '#5ee6ff';
  ctx.fillRect(9, 8, 4, 1);

  // Armored torso + dark utility belt
  ctx.fillStyle = ink;
  ctx.fillRect(8, 15, 16, 11);
  ctx.fillStyle = armor;
  ctx.fillRect(9, 16, 14, 9);
  ctx.fillStyle = armorShade;
  ctx.fillRect(19, 16, 4, 9);
  ctx.fillStyle = darkSuit;
  ctx.fillRect(9, 21, 14, 3);
  ctx.fillStyle = armor;
  ctx.fillRect(14, 21, 4, 3);

  // Blaster rifle held forward (left-facing default)
  ctx.fillStyle = ink;
  ctx.fillRect(2, 18, 10, 4);
  ctx.fillStyle = darkSuit;
  ctx.fillRect(3, 19, 8, 2);
  ctx.fillStyle = '#ff6b4a';
  ctx.fillRect(2, 19, 2, 2);

  // Armored boots
  ctx.fillStyle = ink;
  ctx.fillRect(8, 25, 6, 6);
  ctx.fillRect(18, 25, 6, 6);
  ctx.fillStyle = armor;
  ctx.fillRect(9, 26, 4, 4);
  ctx.fillRect(19, 26, 4, 4);
  ctx.fillStyle = darkSuit;
  ctx.fillRect(9, 29, 4, 1);
  ctx.fillRect(19, 29, 4, 1);
}

function drawShark(ctx: Ctx): void {
  // 40x24 sleek slate-blue reef shark facing left by default
  ctx.clearRect(0, 0, 40, 24);
  const ink = '#141a2e';
  const slate = '#4b6e94';
  const slateLight = '#7ca2c9';
  const belly = '#dceaf7';
  const finDark = '#324d6e';

  // Dorsal fin
  ctx.fillStyle = ink;
  ctx.fillRect(15, 1, 8, 7);
  ctx.fillStyle = finDark;
  ctx.fillRect(16, 2, 5, 6);
  ctx.fillStyle = slateLight;
  ctx.fillRect(16, 2, 2, 4);

  // Forked tail fin (right side)
  ctx.fillStyle = ink;
  ctx.fillRect(31, 4, 8, 16);
  ctx.fillStyle = finDark;
  ctx.fillRect(32, 5, 6, 5);
  ctx.fillRect(32, 14, 6, 5);
  ctx.fillRect(30, 9, 5, 6);

  // Main streamlined body with 1px outline
  ctx.fillStyle = ink;
  ctx.fillRect(5, 7, 27, 12);
  ctx.fillRect(2, 10, 6, 7);
  ctx.fillStyle = slate;
  ctx.fillRect(6, 8, 25, 10);
  ctx.fillRect(3, 11, 5, 5);

  // Top sheen & pale belly
  ctx.fillStyle = slateLight;
  ctx.fillRect(8, 8, 19, 3);
  ctx.fillStyle = belly;
  ctx.fillRect(6, 15, 21, 3);
  ctx.fillRect(4, 14, 4, 2);

  // Pectoral fin
  ctx.fillStyle = ink;
  ctx.fillRect(14, 17, 7, 5);
  ctx.fillStyle = finDark;
  ctx.fillRect(15, 17, 5, 4);

  // Eye, jaw teeth, and gill slits
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(8, 10, 3, 3);
  ctx.fillStyle = ink;
  ctx.fillRect(8, 11, 2, 2);
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(4, 15, 1, 1);
  ctx.fillRect(6, 15, 1, 1);
  ctx.fillRect(8, 15, 1, 1);
  ctx.fillStyle = finDark;
  ctx.fillRect(14, 11, 1, 4);
  ctx.fillRect(16, 11, 1, 4);
}

function drawOctopus(ctx: Ctx): void {
  // 80x40 (two 40x40 frames): body stays completely stationary; only 1-2 outer tentacles wave!
  ctx.clearRect(0, 0, 80, 40);
  const ink = '#18102b';
  const body = '#b8429e';
  const bodyLight = '#e072c8';
  const bodyDark = '#7d246c';
  const sucker = '#ffd6eb';

  const drawFrame = (ox: number, waveUp: boolean) => {
    // Stationary round octopus mantle/head (identical in both frames)
    ctx.fillStyle = ink;
    ctx.fillRect(ox + 10, 4, 20, 19);
    ctx.fillRect(ox + 8, 7, 24, 14);
    ctx.fillStyle = body;
    ctx.fillRect(ox + 11, 5, 18, 17);
    ctx.fillRect(ox + 9, 8, 22, 12);
    ctx.fillStyle = bodyLight;
    ctx.fillRect(ox + 12, 6, 12, 4);
    ctx.fillStyle = bodyDark;
    ctx.fillRect(ox + 11, 19, 18, 3);

    // Expressive eyes (identical in both frames)
    ctx.fillStyle = ink;
    ctx.fillRect(ox + 12, 11, 5, 6);
    ctx.fillRect(ox + 23, 11, 5, 6);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(ox + 13, 12, 3, 4);
    ctx.fillRect(ox + 24, 12, 3, 4);
    ctx.fillStyle = ink;
    ctx.fillRect(ox + 14, 14, 2, 2);
    ctx.fillRect(ox + 25, 14, 2, 2);

    // 4 stationary central tentacles anchored cleanly at the bottom
    const staticLegs = [11, 16, 21, 26];
    for (const lx of staticLegs) {
      ctx.fillStyle = ink;
      ctx.fillRect(ox + lx, 22, 4, 15);
      ctx.fillStyle = body;
      ctx.fillRect(ox + lx + 1, 22, 2, 14);
      ctx.fillStyle = sucker;
      ctx.fillRect(ox + lx + 1, 28, 1, 2);
      ctx.fillRect(ox + lx + 1, 33, 1, 2);
    }

    // Left outer tentacle (waves slightly between frames)
    if (waveUp) {
      ctx.fillStyle = ink;
      ctx.fillRect(ox + 3, 21, 8, 5);
      ctx.fillRect(ox + 2, 18, 5, 6);
      ctx.fillStyle = body;
      ctx.fillRect(ox + 4, 22, 6, 3);
      ctx.fillRect(ox + 3, 19, 3, 4);
      ctx.fillStyle = sucker;
      ctx.fillRect(ox + 4, 24, 2, 1);
    } else {
      ctx.fillStyle = ink;
      ctx.fillRect(ox + 4, 22, 7, 5);
      ctx.fillRect(ox + 3, 26, 5, 8);
      ctx.fillStyle = body;
      ctx.fillRect(ox + 5, 23, 5, 3);
      ctx.fillRect(ox + 4, 26, 3, 7);
      ctx.fillStyle = sucker;
      ctx.fillRect(ox + 5, 30, 1, 2);
    }

    // Right outer tentacle (counter-waves gently on the alternate frame)
    if (!waveUp) {
      ctx.fillStyle = ink;
      ctx.fillRect(ox + 29, 21, 8, 5);
      ctx.fillRect(ox + 33, 18, 5, 6);
      ctx.fillStyle = body;
      ctx.fillRect(ox + 30, 22, 6, 3);
      ctx.fillRect(ox + 34, 19, 3, 4);
      ctx.fillStyle = sucker;
      ctx.fillRect(ox + 34, 24, 2, 1);
    } else {
      ctx.fillStyle = ink;
      ctx.fillRect(ox + 29, 22, 7, 5);
      ctx.fillRect(ox + 32, 26, 5, 8);
      ctx.fillStyle = body;
      ctx.fillRect(ox + 30, 23, 5, 3);
      ctx.fillRect(ox + 33, 26, 3, 7);
      ctx.fillStyle = sucker;
      ctx.fillRect(ox + 34, 30, 1, 2);
    }
  };

  drawFrame(0, false);
  drawFrame(40, true);
}

function drawHound(ctx: Ctx): void {
  // 36x26 high-contrast amber-tan guard hound facing left so it pops cleanly
  // against Level 4's dark asphalt road.
  ctx.clearRect(0, 0, 36, 26);
  const ink = '#140d26';
  const coat = '#e88b3c';
  const highlight = '#ffd080';
  const shadow = '#a84f18';
  const belly = '#fff0cc';
  const collar = '#ff2e63';

  // Tail (right)
  ctx.fillStyle = ink;
  ctx.fillRect(29, 7, 6, 4);
  ctx.fillStyle = coat;
  ctx.fillRect(30, 8, 4, 2);

  // Torso with crisp 1px dark outline
  ctx.fillStyle = ink;
  ctx.fillRect(10, 9, 21, 10);
  ctx.fillStyle = coat;
  ctx.fillRect(11, 10, 19, 8);
  ctx.fillStyle = highlight;
  ctx.fillRect(12, 10, 16, 2);
  ctx.fillStyle = belly;
  ctx.fillRect(13, 16, 14, 2);

  // Head, snout, and pointed ears
  ctx.fillStyle = ink;
  ctx.fillRect(2, 6, 12, 10);
  ctx.fillRect(8, 2, 4, 5);
  ctx.fillRect(12, 3, 3, 4);
  ctx.fillStyle = coat;
  ctx.fillRect(3, 7, 10, 8);
  ctx.fillRect(9, 3, 2, 4);
  ctx.fillRect(12, 4, 2, 3);
  ctx.fillStyle = highlight;
  ctx.fillRect(4, 7, 7, 2);
  ctx.fillStyle = shadow;
  ctx.fillRect(3, 13, 5, 2);

  // Bright eye & sharp white fang
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(5, 9, 3, 3);
  ctx.fillStyle = ink;
  ctx.fillRect(5, 10, 2, 2);
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(4, 14, 2, 2);

  // Vibrant crimson guard collar + gleaming gold tag
  ctx.fillStyle = collar;
  ctx.fillRect(10, 10, 3, 8);
  ctx.fillStyle = '#ffd84d';
  ctx.fillRect(9, 16, 3, 3);

  // Four athletic legs with pale paws
  const legs = [11, 16, 23, 27];
  for (const lx of legs) {
    ctx.fillStyle = ink;
    ctx.fillRect(lx, 18, 4, 7);
    ctx.fillStyle = coat;
    ctx.fillRect(lx + 1, 18, 2, 4);
    ctx.fillStyle = belly;
    ctx.fillRect(lx + 1, 22, 2, 2);
  }
}

function drawBoss(ctx: Ctx): void {
  // 44x56 taller Dhaka/Bangla gangster boss ("Boro Bhai")
  ctx.clearRect(0, 0, 44, 56);
  const ink = '#141026';
  const hair = '#1a172e';
  const hairShine = '#46416b';
  const skin = '#dfa078';
  const skinShade = '#ba7c54';
  const panjabi = '#faf3e3';
  const panjabiShade = '#dfd0b4';
  const gold = '#ffd84d';
  const goldShade = '#c98e18';
  const lungiBase = '#1f264d';
  const lungiGrid = '#34417a';
  const lungiAccent = '#d94878';

  // --- Head & slicked-back hair (y: 2..19) ---
  ctx.fillStyle = ink;
  ctx.fillRect(13, 2, 18, 17);
  ctx.fillRect(12, 4, 20, 13);

  // Slicked-back hair crown
  ctx.fillStyle = hair;
  ctx.fillRect(14, 3, 16, 5);
  ctx.fillRect(13, 5, 18, 4);
  ctx.fillStyle = hairShine;
  ctx.fillRect(16, 4, 9, 2);

  // Face
  ctx.fillStyle = skin;
  ctx.fillRect(14, 7, 16, 11);
  ctx.fillRect(13, 9, 18, 7);
  ctx.fillStyle = skinShade;
  ctx.fillRect(14, 15, 16, 3);

  // Dark aviator sunglasses with lens glint
  ctx.fillStyle = '#0c0a18';
  ctx.fillRect(13, 9, 8, 4);
  ctx.fillRect(23, 9, 8, 4);
  ctx.fillRect(21, 10, 2, 2);
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(15, 10, 2, 1);
  ctx.fillRect(25, 10, 2, 1);

  // Bold classic handlebar mustache
  ctx.fillStyle = ink;
  ctx.fillRect(15, 14, 14, 2);
  ctx.fillRect(14, 15, 4, 2);
  ctx.fillRect(26, 15, 4, 2);

  // --- Broad torso: crisp cream-white Panjabi with rolled sleeves (y: 18..38) ---
  ctx.fillStyle = ink;
  ctx.fillRect(6, 18, 32, 21);
  ctx.fillRect(4, 20, 36, 12);

  // Panjabi body
  ctx.fillStyle = panjabi;
  ctx.fillRect(7, 19, 30, 19);
  ctx.fillStyle = panjabiShade;
  ctx.fillRect(7, 34, 30, 4);
  ctx.fillRect(32, 19, 5, 19);

  // Mandarin collar & gold embroidered placket
  ctx.fillStyle = goldShade;
  ctx.fillRect(17, 18, 10, 2);
  ctx.fillRect(20, 20, 4, 10);
  ctx.fillStyle = gold;
  ctx.fillRect(18, 18, 8, 1);
  ctx.fillRect(21, 21, 2, 2);
  ctx.fillRect(21, 25, 2, 2);

  // Thick gleaming gold chain draped over chest
  ctx.fillStyle = ink;
  ctx.fillRect(15, 20, 14, 6);
  ctx.fillStyle = panjabi;
  ctx.fillRect(17, 20, 10, 3);
  ctx.fillStyle = gold;
  ctx.fillRect(16, 20, 2, 4);
  ctx.fillRect(26, 20, 2, 4);
  ctx.fillRect(17, 23, 10, 2);
  ctx.fillStyle = '#fff5b8';
  ctx.fillRect(20, 23, 4, 1);

  // Rolled-up panjabi sleeves + muscular forearms + gold wristwatch
  // Left arm
  ctx.fillStyle = panjabi;
  ctx.fillRect(5, 20, 4, 8);
  ctx.fillStyle = panjabiShade;
  ctx.fillRect(5, 26, 4, 2);
  ctx.fillStyle = ink;
  ctx.fillRect(4, 28, 6, 10);
  ctx.fillStyle = skin;
  ctx.fillRect(5, 28, 4, 9);
  ctx.fillStyle = gold;
  ctx.fillRect(5, 33, 4, 2);

  // Right arm
  ctx.fillStyle = panjabi;
  ctx.fillRect(35, 20, 4, 8);
  ctx.fillStyle = panjabiShade;
  ctx.fillRect(35, 26, 4, 2);
  ctx.fillStyle = ink;
  ctx.fillRect(34, 28, 6, 10);
  ctx.fillStyle = skin;
  ctx.fillRect(35, 28, 4, 9);

  // --- Traditional checkered dark-indigo lungi (y: 38..51) ---
  ctx.fillStyle = ink;
  ctx.fillRect(8, 38, 28, 14);
  ctx.fillStyle = lungiBase;
  ctx.fillRect(9, 39, 26, 12);

  // Subtle woven check pattern
  ctx.fillStyle = lungiGrid;
  for (let gx = 11; gx < 34; gx += 6) {
    ctx.fillRect(gx, 39, 2, 12);
  }
  ctx.fillRect(9, 43, 26, 2);
  ctx.fillRect(9, 48, 26, 2);
  ctx.fillStyle = lungiAccent;
  ctx.fillRect(9, 40, 26, 1);
  ctx.fillRect(9, 49, 26, 1);

  // --- Sandals / loafers flush at bottom (y: 51..56) ---
  ctx.fillStyle = ink;
  ctx.fillRect(10, 51, 10, 5);
  ctx.fillRect(24, 51, 10, 5);
  ctx.fillStyle = '#3b2c3d';
  ctx.fillRect(11, 52, 8, 3);
  ctx.fillRect(25, 52, 8, 3);
  ctx.fillStyle = '#735a70';
  ctx.fillRect(12, 52, 5, 1);
  ctx.fillRect(26, 52, 5, 1);
}

interface HeroPalette {
  body: string;
  bodyLight: string;
  bodyDark: string;
  scarf: string;
  scarfDark: string;
  scarfHi: string;
  shoe: string;
  shoeSole: string;
  gear?: 'classic' | 'visor' | 'diver' | 'shades';
}

const HERO_PALETTES: Record<'classic' | 'dusk' | 'diver' | 'street', HeroPalette> = {
  classic: {
    body: '#ffad33',
    bodyLight: '#ffe08a',
    bodyDark: '#d97218',
    scarf: '#ff3d77',
    scarfDark: '#bd1e50',
    scarfHi: '#ff85a8',
    shoe: '#ffffff',
    shoeSole: '#2b244d',
    gear: 'classic',
  },
  dusk: {
    body: '#3b6ee8',
    bodyLight: '#85b3ff',
    bodyDark: '#23429c',
    scarf: '#ffd84d',
    scarfDark: '#c99318',
    scarfHi: '#fff3a8',
    shoe: '#262942',
    shoeSole: '#5ef2ff',
    gear: 'visor',
  },
  diver: {
    body: '#1cb5ad',
    bodyLight: '#6cf0e6',
    bodyDark: '#0e7874',
    scarf: '#ffd84d',
    scarfDark: '#c48f12',
    scarfHi: '#fff4a3',
    shoe: '#ffd84d',
    shoeSole: '#12595e',
    gear: 'diver',
  },
  street: {
    // Bright crisp white & electric cyan synthwave street jacket with neon
    // magenta-coral accents and gold trim — pops cleanly against dark asphalt!
    body: '#f4f8ff',
    bodyLight: '#ffffff',
    bodyDark: '#8ee8ff',
    scarf: '#ff3877',
    scarfDark: '#bd164d',
    scarfHi: '#ff94b8',
    shoe: '#ffd84d',
    shoeSole: '#18122b',
    gear: 'shades',
  },
};

function drawHero(ctx: Ctx, palette: HeroPalette = HERO_PALETTES.classic): void {
  const ink = '#18122b';
  const { body, bodyLight, bodyDark, scarf, scarfDark, scarfHi, shoe, shoeSole, gear } = palette;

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

    // Crisp pixel sneakers / diver flippers with 1px dark outline
    const drawShoe = (sx: number, sy: number) => {
      const sw = gear === 'diver' ? 9 : 7;
      ctx.fillStyle = ink;
      ctx.fillRect(sx, sy, sw, 5);
      ctx.fillStyle = shoe;
      ctx.fillRect(sx + 1, sy + 1, sw - 2, 2);
      ctx.fillStyle = shoeSole;
      ctx.fillRect(sx + 1, sy + 3, sw - 2, 1);
    };
    drawShoe(ox + 16 + offA, footA);
    drawShoe(ox + 16 + offB, footB);

    // Diver oxygen tank on back OR fluttering scarf tail
    if (gear === 'diver') {
      ctx.fillStyle = ink;
      ctx.fillRect(ox + 3, 10 + bob, 5, 12);
      ctx.fillStyle = '#ffd84d';
      ctx.fillRect(ox + 4, 11 + bob, 3, 10);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(ox + 4, 12 + bob, 1, 4);
    } else {
      const tailY = index === 5 ? 19 + bob : index === 6 ? 14 + bob : 17 + bob;
      const tailW = isRun ? 7 : 5;
      ctx.fillStyle = ink;
      ctx.fillRect(ox + 22, tailY - 1, tailW + 2, 5);
      ctx.fillStyle = scarf;
      ctx.fillRect(ox + 23, tailY, tailW, 3);
      ctx.fillStyle = scarfDark;
      ctx.fillRect(ox + 23, tailY + 2, tailW, 1);
    }

    // Body 1px dark outline
    ctx.fillStyle = ink;
    ctx.fillRect(ox + 8, 5 + bob, 16, 22);
    ctx.fillRect(ox + 7, 7 + bob, 18, 18);

    // Hero outfit fill
    ctx.fillStyle = body;
    ctx.fillRect(ox + 9, 6 + bob, 14, 20);
    ctx.fillRect(ox + 8, 8 + bob, 16, 16);

    // Top highlight & bottom shade
    ctx.fillStyle = bodyLight;
    ctx.fillRect(ox + 10, 7 + bob, 11, 3);
    ctx.fillStyle = bodyDark;
    ctx.fillRect(ox + 9, 21 + bob, 14, 5);

    // Street outfit gold chain + pink tee strip
    if (gear === 'shades') {
      ctx.fillStyle = '#ff3d77';
      ctx.fillRect(ox + 13, 17 + bob, 6, 8);
      ctx.fillStyle = '#ffd84d';
      ctx.fillRect(ox + 12, 18 + bob, 8, 2);
    }

    // Scarf / belt wrap with crisp 1px border
    ctx.fillStyle = ink;
    ctx.fillRect(ox + 7, 16 + bob, 18, 5);
    ctx.fillStyle = scarf;
    ctx.fillRect(ox + 8, 17 + bob, 16, 3);
    ctx.fillStyle = scarfHi;
    ctx.fillRect(ox + 9, 17 + bob, 12, 1);

    // Eyes / level-specific eyewear
    if (hurt) {
      ctx.fillStyle = ink;
      for (const ex of [12, 19]) {
        ctx.fillRect(ox + ex, 10 + bob, 1, 1);
        ctx.fillRect(ox + ex + 2, 10 + bob, 1, 1);
        ctx.fillRect(ox + ex + 1, 11 + bob, 1, 1);
        ctx.fillRect(ox + ex, 12 + bob, 1, 1);
        ctx.fillRect(ox + ex + 2, 12 + bob, 1, 1);
      }
    } else if (gear === 'diver') {
      // Aqua scuba diving mask across eyes
      ctx.fillStyle = ink;
      ctx.fillRect(ox + 10, 9 + bob, 14, 6);
      ctx.fillStyle = '#9cf7ff';
      ctx.fillRect(ox + 11, 10 + bob, 12, 4);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(ox + 12, 10 + bob, 4, 2);
      ctx.fillStyle = ink;
      ctx.fillRect(ox + 14, 11 + bob, 2, 2);
      ctx.fillRect(ox + 20, 11 + bob, 2, 2);
    } else if (gear === 'shades') {
      // Cool dark street sunglasses
      ctx.fillStyle = '#0c0a18';
      ctx.fillRect(ox + 10, 10 + bob, 14, 4);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(ox + 12, 11 + bob, 3, 1);
      ctx.fillRect(ox + 19, 11 + bob, 3, 1);
    } else {
      if (gear === 'visor') {
        // Tactical neon headband on forehead
        ctx.fillStyle = '#ffd84d';
        ctx.fillRect(ox + 9, 8 + bob, 14, 2);
      }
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
  makeCanvas(scene, TEX.tileRoadFill, 32, 32, drawRoadFill);
  makeCanvas(scene, TEX.tileRoadTop, 32, 32, drawRoadTop);
  makeCanvas(scene, TEX.manholeRim, 32, 32, drawManholeRim);
  makeCanvas(scene, TEX.tileOneway, 32, 32, drawOneway);
  makeCanvas(scene, TEX.spike, 32, 32, drawSpike);
  makeCanvas(scene, TEX.spring, 32, 32, drawSpring);
  makeCanvas(scene, TEX.platform, 96, 24, drawPlatform);
  makeCanvas(scene, TEX.coin, 24, 24, drawCoin);
  makeCanvas(scene, TEX.goal, 48, 96, drawGoal);
  makeCanvas(scene, TEX.checkpointOff, 24, 44, (ctx) => drawCheckpoint(ctx, false));
  makeCanvas(scene, TEX.checkpointOn, 24, 44, (ctx) => drawCheckpoint(ctx, true));
  makeCanvas(scene, TEX.npc, 32, 32, drawNpc);
  makeCanvas(scene, TEX.walker, 64, 32, drawWalker);
  makeCanvas(scene, TEX.trooper, 32, 32, drawTrooper);
  makeCanvas(scene, TEX.shark, 40, 24, drawShark);
  makeCanvas(scene, TEX.octopus, 80, 40, drawOctopus);
  makeCanvas(scene, TEX.hound, 36, 26, drawHound);
  makeCanvas(scene, TEX.boss, 44, 56, drawBoss);
  makeCanvas(scene, TEX.particle, 8, 8, (ctx) => {
    circle(ctx, 4, 4, 4);
    ctx.fillStyle = '#ffffff';
    ctx.fill();
  });

  // Hero outfit strips (all 256x32, 8-frame contract: idle, 4 run, jump, fall, hurt)
  const heroVariants: Array<[string, HeroPalette]> = [
    [TEX.hero, HERO_PALETTES.classic],
    [TEX.heroDusk, HERO_PALETTES.dusk],
    [TEX.heroDiver, HERO_PALETTES.diver],
    [TEX.heroStreet, HERO_PALETTES.street],
  ];
  for (const [key, palette] of heroVariants) {
    makeCanvas(scene, key, HERO_FRAME_SIZE * HERO_FRAME_COUNT, HERO_FRAME_SIZE, (ctx) => {
      drawHero(ctx, palette);
    });
    addStripFrames(scene, key, HERO_FRAME_COUNT, HERO_FRAME_SIZE);
  }

  addStripFrames(scene, TEX.walker, 2, 32);
  addStripFrames(scene, TEX.octopus, 2, 40);
}

function addStripFrames(scene: Phaser.Scene, key: string, count: number, size: number): void {
  const texture = scene.textures.get(key);
  if (texture.frameTotal > 1) return;
  for (let i = 0; i < count; i++) {
    texture.add(i, 0, i * size, 0, size, size);
  }
}
