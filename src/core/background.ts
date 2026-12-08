import Phaser from 'phaser';
import { DEPTH, GAME } from '@/config/game';
import { seededRandom } from '@/utils/math';
import type { Theme } from '@/types';

/**
 * Parallax backdrop dispatcher.
 * Classic themes use simple ellipses; `pixelstreet` and `pixelnight` render
 * layered 16-bit pixel-art sky, drifting clouds, skyline, bus shelter, and trees.
 */
export function createBackground(scene: Phaser.Scene, theme: Theme, widthPx: number): void {
  scene.cameras.main.setBackgroundColor(theme.sky);

  if (theme.style === 'pixelstreet' || theme.style === 'pixelnight') {
    createPixelStreetBackground(scene, theme, widthPx);
    return;
  }
  if (theme.style === 'ocean') {
    createOceanBackground(scene, theme, widthPx);
    return;
  }
  if (theme.style === 'gtasunset') {
    createGtaSunsetBackground(scene, theme, widthPx);
    return;
  }

  createClassicBackground(scene, theme, widthPx);
}

function createClassicBackground(scene: Phaser.Scene, theme: Theme, widthPx: number): void {
  const viewW = Math.max(scene.scale.width || GAME.WIDTH, GAME.WIDTH);
  const viewH = Math.max(scene.scale.height || GAME.HEIGHT, GAME.HEIGHT);

  // Sun / moon, pinned to the camera.
  const sun = scene.add
    .graphics()
    .setScrollFactor(0)
    .setDepth(DEPTH.hills - 1);
  sun.fillStyle(0xffffff, 0.18);
  sun.fillCircle(viewW - 150, 110, 80);
  sun.fillStyle(0xffffff, 0.3);
  sun.fillCircle(viewW - 150, 110, 52);

  const farWidth = widthPx * 0.25 + viewW;
  const far = scene.add.graphics().setScrollFactor(0.25).setDepth(DEPTH.hills);
  far.fillStyle(theme.hillFar, 1);
  for (let x = -80; x < farWidth + 200; x += 180) {
    far.fillEllipse(x, viewH - 6, 340, 220);
  }

  const nearWidth = widthPx * 0.45 + viewW;
  const near = scene.add
    .graphics()
    .setScrollFactor(0.45)
    .setDepth(DEPTH.hills + 1);
  near.fillStyle(theme.hillNear, 1);
  for (let x = 40; x < nearWidth + 200; x += 240) {
    near.fillEllipse(x, viewH + 18, 420, 210);
  }

  const cloudWidth = widthPx * 0.1 + viewW;
  const clouds = scene.add.graphics().setScrollFactor(0.1).setDepth(DEPTH.clouds);
  clouds.fillStyle(theme.cloud, 0.75);
  let seed = 3;
  for (let x = 0; x < cloudWidth + 300; x += 260) {
    const y = 70 + ((seed = (seed * 7 + 5) % 11) / 11) * 110;
    clouds.fillEllipse(x, y, 150, 34);
    clouds.fillEllipse(x + 50, y - 12, 100, 30);
  }
}

/* ----------------------------------------------------- pixel-street theme */

function lerpColor(a: number, b: number, t: number): number {
  const ar = (a >> 16) & 0xff;
  const ag = (a >> 8) & 0xff;
  const ab = a & 0xff;
  const br = (b >> 16) & 0xff;
  const bg = (b >> 8) & 0xff;
  const bb = b & 0xff;
  const r = Math.round(ar + (br - ar) * t);
  const g = Math.round(ag + (bg - ag) * t);
  const bl = Math.round(ab + (bb - ab) * t);
  return (r << 16) | (g << 8) | bl;
}

function hexCss(color: number): string {
  return '#' + color.toString(16).padStart(6, '0');
}

function createPixelStreetBackground(scene: Phaser.Scene, theme: Theme, widthPx: number): void {
  const viewW = Math.max(scene.scale.width || GAME.WIDTH, GAME.WIDTH);
  const viewH = Math.max(scene.scale.height || GAME.HEIGHT, GAME.HEIGHT);
  const isNight = theme.style === 'pixelnight';
  const skyTop = theme.skyTop ?? 0x0d8cf0;
  const skyMid = theme.skyMid ?? 0x38a8ff;
  const skyHorizon = theme.skyHorizon ?? 0xb8eaff;
  const cloudLight = theme.cloud ?? 0xffffff;
  const cloudShade = theme.cloudShade ?? 0xb5c2f2;
  const accentGold = theme.accent ?? 0xffd84d;
  const accentCoral = theme.accentAlt ?? 0xe84a7f;

  // 1. Far layer: stepped 16-bit sky gradient + pixelated sun/moon (scrollFactor 0)
  const sky = scene.add.graphics().setScrollFactor(0).setDepth(DEPTH.background);
  const bandH = 12;
  const bands = Math.ceil(viewH / bandH);
  for (let i = 0; i < bands; i++) {
    const t = i / Math.max(1, bands - 1);
    const col =
      t < 0.52
        ? lerpColor(skyTop, skyMid, t / 0.52)
        : lerpColor(skyMid, skyHorizon, (t - 0.52) / 0.48);
    sky.fillStyle(col, 1);
    sky.fillRect(0, i * bandH, viewW + 32, bandH);

    // Subtle 4px pixel dither strip between gradient bands for 16-bit feel
    if (i > 0) {
      sky.fillStyle(col, 0.55);
      for (let dx = (i % 2) * 4; dx < viewW + 32; dx += 8) {
        sky.fillRect(dx, i * bandH - 4, 4, 4);
      }
    }
  }

  if (isNight) {
    drawPixelStars(sky, viewW);
    drawPixelMoon(sky, 118, 86, accentGold);
  } else {
    drawPixelSun(sky, 118, 86, accentGold);
  }

  // 2. Drifting pixel clouds (TileSprite backed by a procedural pixel canvas)
  const cloudTexKey = isNight ? 'bg-pixel-clouds-night' : 'bg-pixel-clouds-day';
  ensureCloudTexture(scene, cloudTexKey, cloudLight, cloudShade, isNight);
  const cloudSprite = scene.add
    .tileSprite(0, 20, viewW + 32, 220, cloudTexKey)
    .setOrigin(0, 0)
    .setScrollFactor(0)
    .setDepth(DEPTH.background + 10);

  let cloudDrift = 0;
  const onUpdate = (_time: number, delta: number) => {
    cloudDrift += (delta / 1000) * (isNight ? 5 : 8);
    cloudSprite.tilePositionX = scene.cameras.main.scrollX * 0.08 + cloudDrift;
  };
  scene.events.on('update', onUpdate);
  scene.events.once('shutdown', () => {
    scene.events.off('update', onUpdate);
  });

  // 3. Mid layer: silhouetted purple/indigo pixel city skyline with glowing windows
  const cityWidth = Math.max(viewW + 320, widthPx * 0.24 + viewW + 320);
  const city = scene.add
    .graphics()
    .setScrollFactor(0.24)
    .setDepth(DEPTH.hills)
    .setAlpha(isNight ? 0.96 : 0.88);
  drawPixelCity(city, cityWidth, viewH, isNight);

  // 4. Near-mid layer: coral-pink bus shelter + lush emerald pixel trees & bushes
  const streetWidth = Math.max(viewW + 360, widthPx * 0.42 + viewW + 360);
  const street = scene.add
    .graphics()
    .setScrollFactor(0.42)
    .setDepth(DEPTH.hills + 5)
    .setAlpha(isNight ? 0.94 : 0.92);
  drawStreetHorizon(street, streetWidth, viewH, isNight, accentCoral);
}

function drawPixelSun(g: Phaser.GameObjects.Graphics, cx: number, cy: number, gold: number): void {
  const p = 4;
  // Soft outer pixel glow
  g.fillStyle(0xfff4a3, 0.22);
  fillPixelCircle(g, cx, cy, 11, p);
  g.fillStyle(gold, 0.35);
  fillPixelCircle(g, cx, cy, 9, p);

  // Crisp stepped pixel sun rays
  g.fillStyle(gold, 0.92);
  g.fillRect(cx - p, cy - 12 * p, p * 2, p * 2);
  g.fillRect(cx - p, cy + 10 * p, p * 2, p * 2);
  g.fillRect(cx - 12 * p, cy - p, p * 2, p * 2);
  g.fillRect(cx + 10 * p, cy - p, p * 2, p * 2);
  // Diagonal rays
  g.fillRect(cx - 9 * p, cy - 9 * p, p * 2, p * 2);
  g.fillRect(cx + 7 * p, cy - 9 * p, p * 2, p * 2);
  g.fillRect(cx - 9 * p, cy + 7 * p, p * 2, p * 2);
  g.fillRect(cx + 7 * p, cy + 7 * p, p * 2, p * 2);

  // Sun core
  g.fillStyle(gold, 1);
  fillPixelCircle(g, cx, cy, 7, p);
  g.fillStyle(0xffe97d, 1);
  fillPixelCircle(g, cx - p, cy - p, 5, p);
  g.fillStyle(0xfff9cc, 1);
  g.fillRect(cx - 4 * p, cy - 4 * p, p * 3, p * 2);
  g.fillRect(cx - 5 * p, cy - 2 * p, p * 2, p * 2);
}

function drawPixelMoon(g: Phaser.GameObjects.Graphics, cx: number, cy: number, gold: number): void {
  const p = 4;
  g.fillStyle(0xb8c8ff, 0.16);
  fillPixelCircle(g, cx, cy, 10, p);
  g.fillStyle(gold, 1);
  fillPixelCircle(g, cx, cy, 6, p);
  g.fillStyle(0x0b0d26, 1);
  fillPixelCircle(g, cx + 2 * p, cy - p, 5, p);
}

function drawPixelStars(g: Phaser.GameObjects.Graphics, viewW: number): void {
  const rand = seededRandom(99);
  for (let i = 0; i < 56; i++) {
    const x = Math.floor((rand() * viewW) / 4) * 4;
    const y = Math.floor((rand() * 240) / 4) * 4;
    const bright = rand() > 0.65;
    g.fillStyle(bright ? 0xfff3b0 : 0xc7d8ff, bright ? 0.9 : 0.6);
    g.fillRect(x, y, 4, 4);
    if (bright && i % 4 === 0) {
      g.fillStyle(0xffffff, 0.35);
      g.fillRect(x - 4, y, 12, 4);
      g.fillRect(x, y - 4, 4, 12);
    }
  }
}

function fillPixelCircle(
  g: Phaser.GameObjects.Graphics,
  cx: number,
  cy: number,
  radiusBlocks: number,
  p: number,
): void {
  const r2 = radiusBlocks * radiusBlocks;
  for (let dy = -radiusBlocks; dy <= radiusBlocks; dy++) {
    for (let dx = -radiusBlocks; dx <= radiusBlocks; dx++) {
      if (dx * dx + dy * dy <= r2) {
        g.fillRect(cx + dx * p, cy + dy * p, p, p);
      }
    }
  }
}

function ensureCloudTexture(
  scene: Phaser.Scene,
  key: string,
  lightColor: number,
  shadeColor: number,
  isNight: boolean,
): void {
  if (scene.textures.exists(key)) return;
  const w = 480;
  const h = 220;
  const tex = scene.textures.createCanvas(key, w, h);
  if (!tex) return;
  const ctx = tex.getContext();
  ctx.imageSmoothingEnabled = false;
  ctx.clearRect(0, 0, w, h);

  const light = hexCss(lightColor);
  const shade = hexCss(shadeColor);
  const deepShade = isNight ? '#26284d' : '#94a5e0';

  const drawCloud = (ox: number, oy: number, scale: number) => {
    const p = 4 * scale;
    // Fluffy stepped 16-bit cloud silhouette (top light, bottom lavender shade)
    const blocks: Array<[number, number, number, number]> = [
      // [x, y, width, height] in grid units
      [3, 0, 5, 1],
      [2, 1, 7, 1],
      [1, 2, 11, 1],
      [0, 3, 14, 2],
      [1, 5, 12, 1],
    ];
    // Underside shadow
    ctx.fillStyle = deepShade;
    ctx.fillRect(ox + 1 * p, oy + 5 * p, 12 * p, 1 * p);
    // Mid lavender shading
    ctx.fillStyle = shade;
    ctx.fillRect(ox + 0 * p, oy + 4 * p, 14 * p, 1 * p);
    ctx.fillRect(ox + 1 * p, oy + 5 * p, 11 * p, 0.5 * p);
    // Crisp white puffs
    ctx.fillStyle = light;
    for (const [bx, by, bw, bh] of blocks) {
      if (by <= 3) {
        ctx.fillRect(ox + bx * p, oy + by * p, bw * p, bh * p);
      }
    }
    // Secondary bump on the right
    ctx.fillRect(ox + 9 * p, oy + 1 * p, 3 * p, 2 * p);
    // Soft lavender underside notches
    ctx.fillStyle = shade;
    ctx.fillRect(ox + 0 * p, oy + 4 * p, 14 * p, 1 * p);
    ctx.fillRect(ox + 2 * p, oy + 3.5 * p, 2 * p, 0.5 * p);
    ctx.fillRect(ox + 8 * p, oy + 3.5 * p, 3 * p, 0.5 * p);
  };

  drawCloud(36, 26, 2);
  drawCloud(228, 12, 1.5);
  drawCloud(350, 64, 2);
  drawCloud(130, 96, 1.5);

  tex.refresh();
}

function drawPixelCity(
  g: Phaser.GameObjects.Graphics,
  width: number,
  viewH: number,
  isNight: boolean,
): void {
  const rand = seededRandom(42);
  const baseY = viewH - 36;

  // Back row of taller, softer silhouettes
  const backBody = isNight ? 0x1d1940 : 0x7c70bf;
  const backEdge = isNight ? 0x2c2659 : 0x9488d4;
  let x = -20;
  while (x < width) {
    const bw = 48 + Math.floor(rand() * 4) * 16;
    const bh = 130 + Math.floor(rand() * 8) * 18;
    const topY = baseY - bh;

    g.fillStyle(backBody, 1);
    g.fillRect(x, topY, bw, bh + 40);
    g.fillStyle(backEdge, 1);
    g.fillRect(x, topY, bw, 4);
    g.fillRect(x, topY, 4, bh);

    // Occasional pixel antenna
    if (rand() > 0.6) {
      const ax = x + Math.floor(bw / 2 / 4) * 4;
      g.fillStyle(backBody, 1);
      g.fillRect(ax, topY - 20, 4, 20);
      g.fillStyle(0xff7eb6, 0.8);
      g.fillRect(ax, topY - 24, 4, 4);
    }

    x += bw + 4 + Math.floor(rand() * 3) * 8;
  }

  // Front row of richer purple/indigo buildings with glowing cyan/pink pixel windows
  const frontBody = isNight ? 0x2a2359 : 0x5d4f9e;
  const frontDark = isNight ? 0x1a153d : 0x473a82;
  const frontRoof = isNight ? 0x453b82 : 0x7a6bc2;
  const outline = 0x2a2054;
  const winCyan = isNight ? 0x5ef2ff : 0x8ef5ff;
  const winPink = isNight ? 0xff73b3 : 0xff9ec7;
  const winAlpha = isNight ? 0.9 : 0.72;

  x = -12;
  while (x < width) {
    const bw = 56 + Math.floor(rand() * 4) * 16;
    const bh = 96 + Math.floor(rand() * 7) * 16;
    const topY = baseY - bh;

    // 2px dark indigo outline
    g.fillStyle(outline, 0.85);
    g.fillRect(x - 2, topY - 2, bw + 4, bh + 42);

    // Main facade
    g.fillStyle(frontBody, 1);
    g.fillRect(x, topY, bw, bh + 40);

    // Right shadow band for 16-bit depth
    g.fillStyle(frontDark, 1);
    g.fillRect(x + bw - 10, topY, 10, bh + 40);

    // Roof trim
    g.fillStyle(frontRoof, 1);
    g.fillRect(x, topY, bw, 6);

    // Optional stepped penthouse
    if (rand() > 0.55) {
      const pw = Math.max(24, bw - 24);
      const px = x + Math.floor(((bw - pw) / 2) / 4) * 4;
      g.fillStyle(outline, 0.85);
      g.fillRect(px - 2, topY - 14, pw + 4, 14);
      g.fillStyle(frontBody, 1);
      g.fillRect(px, topY - 12, pw, 12);
    }

    // Glowing cyan / pink pixel windows (strictly geometric, no text)
    const cols = Math.floor((bw - 18) / 12);
    const rows = Math.floor((bh - 28) / 14);
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const roll = rand();
        if (roll < 0.36) continue;
        const wx = x + 8 + c * 12;
        const wy = topY + 14 + r * 14;
        g.fillStyle(roll > 0.72 ? winPink : winCyan, winAlpha);
        g.fillRect(wx, wy, 6, 8);
      }
    }

    x += bw + 12 + Math.floor(rand() * 3) * 12;
  }
}

function drawStreetHorizon(
  g: Phaser.GameObjects.Graphics,
  width: number,
  viewH: number,
  isNight: boolean,
  accentCoral: number,
): void {
  const groundY = viewH - 56;
  const outline = 0x1f1942;

  // Soft distant curb/sidewalk strip behind the playfield
  g.fillStyle(isNight ? 0x241e4a : 0x6f5ea8, 1);
  g.fillRect(0, groundY, width, 60);
  g.fillStyle(isNight ? 0x382f6e : 0x8f7dc9, 1);
  g.fillRect(0, groundY, width, 6);
  g.fillStyle(outline, 0.85);
  g.fillRect(0, groundY - 2, width, 2);

  // Repeat street scenery blocks: emerald trees, bushes, and coral-pink bus shelters
  const shelterSpacing = 700;
  for (let base = 0; base < width + 200; base += shelterSpacing) {
    // Left cluster of lush emerald trees & bushes
    drawPixelTree(g, base + 70, groundY, 1, isNight);
    drawPixelBush(g, base + 132, groundY, 44, 22, isNight);
    drawPixelTree(g, base + 210, groundY, 0.85, isNight);
    drawPixelBush(g, base + 286, groundY, 56, 26, isNight);
    drawPixelTree(g, base + 390, groundY, 1.05, isNight);
    drawPixelBush(g, base + 468, groundY, 48, 22, isNight);

    // Coral-pink pixel bus shelter with cyan roof sign (NO text!)
    drawBusShelter(g, base + 536, groundY, isNight, accentCoral);

    // Bush beside the shelter
    drawPixelBush(g, base + 654, groundY, 42, 20, isNight);
  }
}

function drawBusShelter(
  g: Phaser.GameObjects.Graphics,
  x: number,
  groundY: number,
  isNight: boolean,
  coral: number,
): void {
  const outline = 0x211942;
  const coralMain = isNight ? 0xb53864 : coral;
  const coralLight = isNight ? 0xd95986 : 0xff7da8;
  const coralDark = isNight ? 0x7d2344 : 0xb5315e;
  const cyanRoof = isNight ? 0x35c9e8 : 0x45e3ff;
  const cyanLight = isNight ? 0x8af0ff : 0xa8f5ff;
  const glass = isNight ? 0x3c4d82 : 0x9ce2ff;

  const w = 104;
  const h = 64;
  const topY = groundY - h;

  // Back glass panel
  g.fillStyle(glass, isNight ? 0.35 : 0.45);
  g.fillRect(x + 8, topY + 14, w - 16, h - 14);
  // Diagonal glass shine pixels
  g.fillStyle(0xffffff, 0.32);
  g.fillRect(x + 18, topY + 20, 8, 4);
  g.fillRect(x + 14, topY + 24, 8, 4);
  g.fillRect(x + 64, topY + 22, 8, 4);
  g.fillRect(x + 60, topY + 26, 8, 4);

  // Side pillars with dark indigo outlines
  const drawPillar = (px: number) => {
    g.fillStyle(outline, 1);
    g.fillRect(px - 2, topY + 12, 10, h - 12);
    g.fillStyle(coralMain, 1);
    g.fillRect(px, topY + 14, 6, h - 14);
    g.fillStyle(coralLight, 1);
    g.fillRect(px, topY + 14, 2, h - 14);
  };
  drawPillar(x + 4);
  drawPillar(x + w - 10);

  // Interior bench
  g.fillStyle(outline, 1);
  g.fillRect(x + 20, groundY - 18, w - 40, 8);
  g.fillStyle(0xffd84d, isNight ? 0.8 : 0.95);
  g.fillRect(x + 22, groundY - 16, w - 44, 4);
  g.fillStyle(coralDark, 1);
  g.fillRect(x + 26, groundY - 10, 4, 10);
  g.fillRect(x + w - 30, groundY - 10, 4, 10);

  // Coral-pink roof overhang
  g.fillStyle(outline, 1);
  g.fillRect(x - 6, topY + 2, w + 12, 14);
  g.fillStyle(coralMain, 1);
  g.fillRect(x - 4, topY + 4, w + 8, 10);
  g.fillStyle(coralLight, 1);
  g.fillRect(x - 4, topY + 4, w + 8, 3);
  g.fillStyle(coralDark, 1);
  g.fillRect(x - 4, topY + 11, w + 8, 3);

  // Cyan roof sign box (purely geometric pixel stripe motif — NO text)
  const signW = 48;
  const signH = 14;
  const signX = x + Math.floor((w - signW) / 2);
  const signY = topY - signH + 2;
  g.fillStyle(outline, 1);
  g.fillRect(signX - 2, signY - 2, signW + 4, signH + 4);
  g.fillStyle(cyanRoof, 1);
  g.fillRect(signX, signY, signW, signH);
  g.fillStyle(cyanLight, 1);
  g.fillRect(signX, signY, signW, 4);
  // Decorative pixel blocks on sign (no letters)
  g.fillStyle(0xffffff, 0.85);
  g.fillRect(signX + 6, signY + 6, 8, 4);
  g.fillRect(signX + 18, signY + 6, 24, 4);
}

function drawPixelTree(
  g: Phaser.GameObjects.Graphics,
  cx: number,
  groundY: number,
  scale: number,
  isNight: boolean,
): void {
  const s = (n: number) => Math.round((n * scale) / 4) * 4;
  const outline = 0x1d163d;
  const trunk = isNight ? 0x452d42 : 0x69425a;
  const trunkDark = isNight ? 0x2e1d2e : 0x4d2f45;
  const leafDark = isNight ? 0x134a3c : 0x187d4f;
  const leafMid = isNight ? 0x1e6b54 : 0x26a868;
  const leafLight = isNight ? 0x359676 : 0x52db8c;

  const trunkW = s(14);
  const trunkH = s(36);
  const trunkX = cx - Math.round(trunkW / 2);
  const trunkY = groundY - trunkH;

  // Trunk
  g.fillStyle(outline, 1);
  g.fillRect(trunkX - 2, trunkY, trunkW + 4, trunkH);
  g.fillStyle(trunk, 1);
  g.fillRect(trunkX, trunkY, trunkW, trunkH);
  g.fillStyle(trunkDark, 1);
  g.fillRect(trunkX + trunkW - 4, trunkY, 4, trunkH);

  // Layered stepped pixel foliage crown
  const canopyY = trunkY - s(32);
  const layers: Array<[number, number, number, number]> = [
    [-22, 12, 44, 24],
    [-28, 20, 56, 18],
    [-16, 4, 32, 16],
    [-10, 0, 20, 8],
  ];

  // Dark indigo outline pass
  g.fillStyle(outline, 1);
  for (const [lx, ly, lw, lh] of layers) {
    g.fillRect(cx + s(lx) - 2, canopyY + s(ly) - 2, s(lw) + 4, s(lh) + 4);
  }
  // Base shadow foliage
  g.fillStyle(leafDark, 1);
  for (const [lx, ly, lw, lh] of layers) {
    g.fillRect(cx + s(lx), canopyY + s(ly), s(lw), s(lh));
  }
  // Mid emerald foliage
  g.fillStyle(leafMid, 1);
  g.fillRect(cx + s(-24), canopyY + s(18), s(44), s(14));
  g.fillRect(cx + s(-18), canopyY + s(8), s(34), s(16));
  g.fillRect(cx + s(-10), canopyY + s(2), s(20), s(10));
  // Sunlit top-left highlights
  g.fillStyle(leafLight, 1);
  g.fillRect(cx + s(-14), canopyY + s(4), s(14), s(6));
  g.fillRect(cx + s(-20), canopyY + s(14), s(12), s(6));
  g.fillRect(cx + s(4), canopyY + s(12), s(8), s(4));
}

function drawPixelBush(
  g: Phaser.GameObjects.Graphics,
  cx: number,
  groundY: number,
  w: number,
  h: number,
  isNight: boolean,
): void {
  const outline = 0x1d163d;
  const leafDark = isNight ? 0x124538 : 0x18784c;
  const leafMid = isNight ? 0x1e6b54 : 0x26a868;
  const leafLight = isNight ? 0x359676 : 0x52db8c;

  const left = cx - Math.round(w / 2);
  const top = groundY - h;

  // Outline
  g.fillStyle(outline, 1);
  g.fillRect(left - 2, top + 4, w + 4, h - 4);
  g.fillRect(left + 6, top - 2, w - 12, h + 2);

  // Dark base
  g.fillStyle(leafDark, 1);
  g.fillRect(left, top + 6, w, h - 6);
  g.fillRect(left + 8, top, w - 16, h);

  // Mid emerald
  g.fillStyle(leafMid, 1);
  g.fillRect(left + 4, top + 6, w - 10, h - 10);
  g.fillRect(left + 10, top + 2, w - 20, h - 8);

  // Highlight tufts
  g.fillStyle(leafLight, 1);
  g.fillRect(left + 10, top + 2, 10, 4);
  g.fillRect(left + Math.round(w / 2), top + 4, 8, 4);
}

/* ------------------------------------------------------------ ocean theme */

function createOceanBackground(scene: Phaser.Scene, theme: Theme, widthPx: number): void {
  const viewW = Math.max(scene.scale.width || GAME.WIDTH, GAME.WIDTH);
  const viewH = Math.max(scene.scale.height || GAME.HEIGHT, GAME.HEIGHT);
  const topCol = theme.skyTop ?? 0x1ca3c7;
  const midCol = theme.skyMid ?? 0x0d5896;
  const botCol = theme.skyHorizon ?? 0x062954;

  // 1. Deep ocean stepped gradient + surface wave shimmer + angled sunbeams
  const bg = scene.add.graphics().setScrollFactor(0).setDepth(DEPTH.background);
  const bandH = 12;
  const bands = Math.ceil(viewH / bandH);
  for (let i = 0; i < bands; i++) {
    const t = i / Math.max(1, bands - 1);
    const col =
      t < 0.45
        ? lerpColor(topCol, midCol, t / 0.45)
        : lerpColor(midCol, botCol, (t - 0.45) / 0.55);
    bg.fillStyle(col, 1);
    bg.fillRect(0, i * bandH, viewW + 32, bandH);
  }

  // Translucent angled sunbeams piercing down from the surface
  const beamOrigins = [110, 310, 560, 790, 1040];
  for (let i = 0; i < beamOrigins.length; i++) {
    const bx = beamOrigins[i];
    if (bx > viewW + 120) break;
    const bw = 42 + (i % 2) * 24;
    bg.fillStyle(0x9cf7ff, 0.09);
    bg.fillTriangle(bx, 0, bx + bw, 0, bx + bw + 90, viewH);
    bg.fillTriangle(bx, 0, bx + bw + 90, viewH, bx + 45, viewH);
    bg.fillStyle(0xd6ffff, 0.07);
    bg.fillTriangle(bx + 8, 0, bx + bw - 8, 0, bx + bw + 55, viewH * 0.72);
  }

  // Gentle surface wave crests along top edge
  bg.fillStyle(0x8beeff, 0.28);
  for (let wx = 0; wx < viewW + 48; wx += 48) {
    bg.fillRect(wx, 6, 28, 4);
    bg.fillRect(wx + 24, 12, 20, 4);
  }

  // 2. Drifting pixel bubbles & wave specks (TileSprite rising gently)
  const bubbleKey = 'bg-ocean-bubbles';
  ensureOceanBubbleTexture(scene, bubbleKey);
  const bubbles = scene.add
    .tileSprite(0, 0, viewW + 32, viewH + 32, bubbleKey)
    .setOrigin(0, 0)
    .setScrollFactor(0)
    .setDepth(DEPTH.background + 10);

  let driftY = 0;
  let driftX = 0;
  const onUpdate = (_time: number, delta: number) => {
    driftY += (delta / 1000) * 14;
    driftX += (delta / 1000) * 4;
    bubbles.tilePositionY = driftY;
    bubbles.tilePositionX = scene.cameras.main.scrollX * 0.1 + Math.sin(driftX * 0.5) * 8;
  };
  scene.events.on('update', onUpdate);
  scene.events.once('shutdown', () => scene.events.off('update', onUpdate));

  // 3. Far coral & sunken ruin column silhouettes (parallax 0.24)
  const farW = Math.max(viewW + 320, widthPx * 0.24 + viewW + 320);
  const ruins = scene.add.graphics().setScrollFactor(0.24).setDepth(DEPTH.hills);
  const rand = seededRandom(77);
  ruins.fillStyle(0x083461, 0.9);
  for (let x = 20; x < farW; x += 220) {
    const colH = 110 + Math.floor(rand() * 5) * 22;
    const baseY = viewH - 20;
    // Sunken stone pillar + broken arch lintel
    ruins.fillRect(x, baseY - colH, 24, colH + 30);
    ruins.fillRect(x - 6, baseY - colH - 8, 36, 10);
    ruins.fillRect(x + 76, baseY - colH + 18, 24, colH + 12);
    if (rand() > 0.35) {
      ruins.fillRect(x - 4, baseY - colH - 16, 108, 12);
    }
    // Distant rock mound
    ruins.fillStyle(0x0b4375, 0.85);
    ruins.fillRect(x + 120, baseY - 64, 84, 84);
    ruins.fillRect(x + 136, baseY - 84, 52, 24);
    ruins.fillStyle(0x083461, 0.9);
  }

  // 4. Near coral silhouettes & kelp fronds (parallax 0.42)
  const nearW = Math.max(viewW + 360, widthPx * 0.42 + viewW + 360);
  const coral = scene.add.graphics().setScrollFactor(0.42).setDepth(DEPTH.hills + 5);
  const baseY = viewH - 34;
  coral.fillStyle(0x0c4b66, 0.95);
  coral.fillRect(0, baseY, nearW, 44);

  for (let x = 30; x < nearW; x += 150) {
    const isCoral = (x / 150) % 2 === 0;
    if (isCoral) {
      // Branching pixel coral silhouette
      coral.fillStyle(0x166d82, 0.92);
      coral.fillRect(x + 12, baseY - 46, 10, 48);
      coral.fillRect(x, baseY - 36, 14, 10);
      coral.fillRect(x, baseY - 52, 8, 18);
      coral.fillRect(x + 20, baseY - 30, 14, 10);
      coral.fillRect(x + 28, baseY - 48, 8, 20);
      coral.fillStyle(0x3ad1c7, 0.45);
      coral.fillRect(x, baseY - 52, 8, 4);
      coral.fillRect(x + 12, baseY - 46, 10, 4);
      coral.fillRect(x + 28, baseY - 48, 8, 4);
    } else {
      // Tall swaying kelp silhouettes
      coral.fillStyle(0x0f5e6e, 0.9);
      for (let seg = 0; seg < 6; seg++) {
        const sx = x + 16 + (seg % 2 === 0 ? 0 : 6);
        coral.fillRect(sx, baseY - (seg + 1) * 14, 8, 14);
      }
      coral.fillStyle(0x1b7d85, 0.85);
      for (let seg = 0; seg < 4; seg++) {
        const sx = x + 36 + (seg % 2 === 0 ? 4 : 0);
        coral.fillRect(sx, baseY - (seg + 1) * 12, 8, 12);
      }
    }
  }
}

function ensureOceanBubbleTexture(scene: Phaser.Scene, key: string): void {
  if (scene.textures.exists(key)) return;
  const w = 320;
  const h = 320;
  const tex = scene.textures.createCanvas(key, w, h);
  if (!tex) return;
  const ctx = tex.getContext();
  ctx.imageSmoothingEnabled = false;
  ctx.clearRect(0, 0, w, h);

  const rand = seededRandom(303);
  for (let i = 0; i < 22; i++) {
    const bx = Math.floor(rand() * (w - 16));
    const by = Math.floor(rand() * (h - 16));
    const sz = rand() > 0.6 ? 8 : 4;
    ctx.fillStyle = 'rgba(156, 247, 255, 0.25)';
    ctx.fillRect(bx, by, sz, sz);
    ctx.fillStyle = 'rgba(230, 253, 255, 0.65)';
    ctx.fillRect(bx + 1, by + 1, Math.max(2, sz / 2 - 1), Math.max(2, sz / 2 - 1));
  }
  tex.refresh();
}

/* -------------------------------------------------------- gtasunset theme */

function createGtaSunsetBackground(scene: Phaser.Scene, theme: Theme, widthPx: number): void {
  const viewW = Math.max(scene.scale.width || GAME.WIDTH, GAME.WIDTH);
  const viewH = Math.max(scene.scale.height || GAME.HEIGHT, GAME.HEIGHT);
  const skyTop = theme.skyTop ?? 0x381259;
  const skyMid = theme.skyMid ?? 0xc93878;
  const skyHorizon = theme.skyHorizon ?? 0xff914d;

  // 1. Synthwave magenta-to-orange sunset sky gradient + striped golden sun
  const sky = scene.add.graphics().setScrollFactor(0).setDepth(DEPTH.background);
  const bandH = 10;
  const bands = Math.ceil(viewH / bandH);
  for (let i = 0; i < bands; i++) {
    const t = i / Math.max(1, bands - 1);
    const col =
      t < 0.52
        ? lerpColor(skyTop, skyMid, t / 0.52)
        : lerpColor(skyMid, skyHorizon, (t - 0.52) / 0.48);
    sky.fillStyle(col, 1);
    sky.fillRect(0, i * bandH, viewW + 32, bandH);
  }

  // Retro synthwave striped golden sun (NO text, NO logos)
  const sunCx = Math.round(viewW * 0.52);
  const sunCy = Math.round(viewH * 0.54);
  const sunR = 116;
  for (let dy = -sunR; dy <= sunR; dy += 4) {
    const y = sunCy + dy;
    // Classic synthwave horizontal slices on lower half of sun
    if (dy > 16 && dy % 16 >= 10) continue;
    const halfW = Math.floor(Math.sqrt(Math.max(0, sunR * sunR - dy * dy)));
    const t = (dy + sunR) / (2 * sunR);
    const col = lerpColor(0xfff07a, 0xff5978, t);
    sky.fillStyle(col, 0.96);
    sky.fillRect(sunCx - halfW, y, halfW * 2, 4);
  }

  // 2. Animated silhouette helicopter cruising slowly across the upper sky
  const heli = scene.add.graphics().setScrollFactor(0).setDepth(DEPTH.background + 12);
  drawSilhouetteHelicopter(heli);
  let heliX = viewW * 0.72;
  const heliY = Math.round(viewH * 0.2);
  heli.setPosition(heliX, heliY);

  let heliTime = 0;
  const onUpdate = (_time: number, delta: number) => {
    heliTime += delta / 1000;
    heliX -= (delta / 1000) * 18;
    if (heliX < -120) heliX = viewW + 100;
    heli.setPosition(heliX, heliY + Math.sin(heliTime * 2.4) * 5);
  };
  scene.events.on('update', onUpdate);
  scene.events.once('shutdown', () => scene.events.off('update', onUpdate));

  // 3. Dark purple/indigo city skyline silhouettes (parallax 0.22)
  const cityW = Math.max(viewW + 320, widthPx * 0.22 + viewW + 320);
  const city = scene.add.graphics().setScrollFactor(0.22).setDepth(DEPTH.hills);
  const rand = seededRandom(88);
  const baseY = viewH - 36;
  let cx = -16;
  while (cx < cityW) {
    const bw = 44 + Math.floor(rand() * 4) * 16;
    const bh = 90 + Math.floor(rand() * 8) * 18;
    const topY = baseY - bh;
    city.fillStyle(0x231040, 0.96);
    city.fillRect(cx, topY, bw, bh + 44);
    city.fillStyle(0x4b1d6e, 0.7);
    city.fillRect(cx, topY, bw, 4);
    // Warm neon window specks
    const cols = Math.floor((bw - 12) / 10);
    const rows = Math.floor((bh - 20) / 14);
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const roll = rand();
        if (roll < 0.55) continue;
        city.fillStyle(roll > 0.8 ? 0xff66a3 : 0xffd84d, 0.75);
        city.fillRect(cx + 6 + c * 10, topY + 12 + r * 14, 4, 6);
      }
    }
    cx += bw + 6 + Math.floor(rand() * 2) * 8;
  }

  // 4. Boulevard horizon: palm tree silhouettes + retro sports car (parallax 0.42)
  const streetW = Math.max(viewW + 360, widthPx * 0.42 + viewW + 360);
  const street = scene.add.graphics().setScrollFactor(0.42).setDepth(DEPTH.hills + 5);
  const curbY = viewH - 46;
  street.fillStyle(0x180a2e, 1);
  street.fillRect(0, curbY, streetW, 56);
  street.fillStyle(0xff4d94, 0.75);
  street.fillRect(0, curbY, streetW, 3);

  const blockSpan = 560;
  for (let bx = 0; bx < streetW + 200; bx += blockSpan) {
    drawPalmTree(street, bx + 78, curbY, 1.05, 1);
    drawPalmTree(street, bx + 158, curbY, 0.82, -1);
    drawRetroSportsCar(street, bx + 260, curbY);
    drawPalmTree(street, bx + 446, curbY, 0.96, 1);
  }
}

function drawSilhouetteHelicopter(g: Phaser.GameObjects.Graphics): void {
  const dark = 0x1a0b33;
  g.fillStyle(dark, 0.92);
  // Top rotor mast & wide blades
  g.fillRect(-34, -14, 68, 3);
  g.fillRect(-2, -12, 4, 6);
  // Fuselage cabin
  g.fillRect(-16, -6, 30, 12);
  g.fillRect(-20, -2, 6, 8);
  // Tail boom & tail rotor
  g.fillRect(14, -3, 24, 5);
  g.fillRect(34, -10, 4, 12);
  // Skids
  g.fillRect(-14, 8, 26, 2);
  g.fillRect(-10, 6, 3, 2);
  g.fillRect(6, 6, 3, 2);
  // Subtle cockpit sunset glint & blinking red beacon
  g.fillStyle(0xffa65c, 0.75);
  g.fillRect(-15, -4, 9, 5);
  g.fillStyle(0xff4d79, 0.95);
  g.fillRect(35, -11, 3, 3);
}

function drawPalmTree(
  g: Phaser.GameObjects.Graphics,
  baseX: number,
  groundY: number,
  scale: number,
  lean: number,
): void {
  const s = (n: number) => Math.round(n * scale);
  const dark = 0x16092b;
  g.fillStyle(dark, 0.96);

  // Curved stepped pixel trunk
  const steps = 9;
  let topX = baseX;
  let topY = groundY;
  for (let i = 0; i < steps; i++) {
    const segX = baseX + Math.round(lean * i * i * 0.35 * scale);
    const segY = groundY - (i + 1) * s(12);
    g.fillRect(segX - s(4), segY, s(8), s(13));
    topX = segX;
    topY = segY;
  }

  // Sweeping palm fronds
  const fronds: Array<[number, number, number, number]> = [
    [-46, -4, 46, 7],
    [-38, -14, 38, 6],
    [-28, 4, 28, 6],
    [0, -14, 38, 6],
    [0, -4, 48, 7],
    [4, 4, 32, 6],
  ];
  for (const [fx, fy, fw, fh] of fronds) {
    g.fillRect(topX + s(fx), topY + s(fy), s(fw), s(fh));
    // Drooping tips
    const tipX = fx < 0 ? topX + s(fx) : topX + s(fx + fw - 8);
    g.fillRect(tipX, topY + s(fy + fh), s(8), s(7));
  }
}

function drawRetroSportsCar(g: Phaser.GameObjects.Graphics, x: number, curbY: number): void {
  const dark = 0x140826;
  const trim = 0x3b1766;
  const y = curbY - 26;

  // Low wedge sports car silhouette
  g.fillStyle(dark, 1);
  g.fillRect(x, y + 10, 96, 12);
  g.fillRect(x + 18, y + 2, 46, 10);
  // Rear spoiler
  g.fillRect(x + 2, y + 4, 10, 4);
  g.fillRect(x + 4, y + 8, 4, 4);
  // Subtle magenta roof highlight
  g.fillStyle(trim, 0.9);
  g.fillRect(x + 22, y + 3, 38, 3);
  // Wheels
  g.fillStyle(0x0c051a, 1);
  g.fillRect(x + 14, y + 17, 16, 10);
  g.fillRect(x + 66, y + 17, 16, 10);
  g.fillStyle(0x9b7be8, 0.8);
  g.fillRect(x + 18, y + 20, 8, 4);
  g.fillRect(x + 70, y + 20, 8, 4);
  // Glowing neon taillight (left) & headlight (right)
  g.fillStyle(0xff3877, 1);
  g.fillRect(x, y + 12, 6, 4);
  g.fillStyle(0xffdf6b, 1);
  g.fillRect(x + 90, y + 12, 6, 4);
  g.fillStyle(0xffdf6b, 0.22);
  g.fillTriangle(x + 96, y + 12, x + 150, y + 4, x + 150, y + 24);
}
