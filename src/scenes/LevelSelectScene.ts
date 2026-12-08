import Phaser from 'phaser';
import { GAME, SCENES } from '@/config/game';
import { resolveTheme } from '@/config/theme';
import { createBackground } from '@/core/background';
import { WORLDS, type World } from '@/levels/worlds';
import { save } from '@/systems/SaveManager';
import { gameState } from '@/systems/GameState';
import { input } from '@/systems/InputManager';
import type { LevelDef } from '@/types';

interface Card {
  level: LevelDef;
  container: Phaser.GameObjects.Container;
  frame: Phaser.GameObjects.Rectangle;
  baseY: number;
  locked: boolean;
}

/**
 * Level select. Shows every level in the world, greys out locked ones, and
 * starts the chosen level. Progression is read from the save file.
 */
export class LevelSelectScene extends Phaser.Scene {
  private cards: Card[] = [];
  private selected = 0;
  private transitioning = false;

  constructor() {
    super(SCENES.LEVEL_SELECT);
  }

  create(): void {
    this.cards = [];
    this.transitioning = false;
    this.cameras.main.fadeIn(220, 12, 10, 28);
    this.events.once('shutdown', () => {
      this.cameras?.main?.off(Phaser.Cameras.Scene2D.Events.FADE_OUT_COMPLETE);
    });
    const viewW = this.scale.width || GAME.WIDTH;
    const viewH = this.scale.height || GAME.HEIGHT;
    const centerX = viewW / 2;

    const theme = resolveTheme('pixelstreet');
    createBackground(this, theme, viewW);

    // Soft top vignette strip so header text pops over the bright sky
    this.add
      .rectangle(centerX, 60, viewW, 120, 0x151030, 0.42)
      .setOrigin(0.5);

    this.add
      .text(centerX + 3, 53, 'SELECT STAGE', {
        fontFamily: GAME.FONT,
        fontSize: '44px',
        fontStyle: 'bold',
        color: '#e84a7f',
        stroke: '#18122b',
        strokeThickness: 9,
      })
      .setOrigin(0.5);

    this.add
      .text(centerX, 49, 'SELECT STAGE', {
        fontFamily: GAME.FONT,
        fontSize: '44px',
        fontStyle: 'bold',
        color: '#ffffff',
        stroke: '#18122b',
        strokeThickness: 9,
      })
      .setOrigin(0.5);

    this.add
      .text(centerX, 94, 'Clear a stage to unlock the next challenge', {
        fontFamily: GAME.MONO,
        fontSize: '13px',
        color: '#ffd84d',
        stroke: '#18122b',
        strokeThickness: 4,
      })
      .setOrigin(0.5);

    const startY = Math.max(150, Math.round(viewH * 0.29));
    let worldIndex = 0;
    for (const world of WORLDS) {
      const labelY = startY + worldIndex * 224;
      this.add
        .rectangle(centerX, labelY, 210, 26, 0x181233, 0.88)
        .setOrigin(0.5)
        .setStrokeStyle(2, 0x7c6bd6, 0.8);

      this.add
        .text(centerX, labelY, `WORLD ${world.id}  ·  ${world.name.toUpperCase()}`, {
          fontFamily: GAME.MONO,
          fontSize: '12px',
          fontStyle: 'bold',
          color: '#ffd84d',
        })
        .setOrigin(0.5);

      world.levels.forEach((level, localIndex) => {
        this.createCard(world, level, localIndex, labelY + 114, centerX);
      });
      worldIndex += 1;
    }

    // Bottom keycap controls dock
    const dockY = viewH - 30;
    this.add
      .rectangle(centerX, dockY, Math.min(viewW - 32, 780), 34, 0x151030, 0.86)
      .setOrigin(0.5)
      .setStrokeStyle(2, 0x7c6bd6, 0.65);

    this.add
      .text(
        centerX,
        dockY,
        '← →  SELECT     ·     ENTER  PLAY     ·     1-9  QUICK PLAY     ·     U  UNLOCK ALL     ·     ESC  BACK',
        { fontFamily: GAME.MONO, fontSize: '12px', color: '#eaf1ff' },
      )
      .setOrigin(0.5);

    this.select(0);

    this.input.keyboard?.on('keydown-LEFT', () => {
      if (!this.transitioning) this.move(-1);
    });
    this.input.keyboard?.on('keydown-RIGHT', () => {
      if (!this.transitioning) this.move(1);
    });
    this.input.keyboard?.on('keydown-ENTER', () => this.startSelected());
    this.input.keyboard?.on('keydown-SPACE', () => this.startSelected());
    this.input.keyboard?.on('keydown-U', () => {
      if (this.transitioning) return;
      save.unlockAll(WORLDS.flatMap((w) => w.levels.map((l) => l.id)));
      this.scene.restart();
    });
    this.input.keyboard?.on('keydown-ESC', () => {
      if (this.transitioning) return;
      this.transitioning = true;
      this.cameras.main.fadeEffect.reset();
      this.cameras.main.fadeOut(180, 12, 10, 28);
      this.time.delayedCall(190, () => {
        this.scene.start(SCENES.TITLE);
      });
    });
    this.input.keyboard?.on('keydown', (event: KeyboardEvent) => {
      if (this.transitioning) return;
      const match = /^Digit([1-9])$/.exec(event.code);
      if (!match) return;
      const index = Number(match[1]) - 1;
      if (index < this.cards.length) {
        this.select(index);
        this.startSelected();
      }
    });
  }

  private createCard(
    world: World,
    level: LevelDef,
    localIndex: number,
    y: number,
    centerX: number,
  ): void {
    const unlocked = save.isUnlocked(level.id);
    const levelTheme = resolveTheme(level.theme);
    const viewW = this.scale.width || GAME.WIDTH;
    const count = Math.max(1, world.levels.length);
    const gap = count >= 4 ? 18 : 30;
    const width = Math.min(248, Math.floor((viewW - 64 - (count - 1) * gap) / count));
    const height = 178;
    const total = count * width + (count - 1) * gap;
    const x = centerX - total / 2 + width / 2 + localIndex * (width + gap);

    // Drop shadow
    const shadow = this.add.rectangle(0, 6, width + 2, height + 2, 0x100b24, 0.7).setOrigin(0.5);

    const frame = this.add
      .rectangle(0, 0, width, height, unlocked ? 0x1b163b : 0x18172b, 0.94)
      .setOrigin(0.5);
    frame.setStrokeStyle(3, unlocked ? 0x6b5eb8 : 0x454266, 0.9);

    // Mini theme preview strip across the top of the card
    const bannerH = 44;
    const bannerTop = -height / 2 + bannerH / 2 + 4;
    const skyBar = this.add
      .rectangle(0, bannerTop, width - 10, bannerH, levelTheme.sky, unlocked ? 0.95 : 0.4)
      .setOrigin(0.5);
    const groundBar = this.add
      .rectangle(0, -height / 2 + bannerH - 2, width - 10, 12, levelTheme.hillNear, unlocked ? 1 : 0.4)
      .setOrigin(0.5);

    const idBadgeBg = this.add
      .rectangle(-width / 2 + 34, -height / 2 + 22, 46, 22, 0x151030, 0.9)
      .setOrigin(0.5)
      .setStrokeStyle(1, 0xffd84d, 0.85);

    const number = this.add
      .text(-width / 2 + 34, -height / 2 + 22, level.id, {
        fontFamily: GAME.MONO,
        fontSize: '12px',
        fontStyle: 'bold',
        color: '#ffd84d',
      })
      .setOrigin(0.5);

    const themeLabel = this.add
      .text(width / 2 - 14, -height / 2 + 22, (level.theme ?? 'meadow').toUpperCase(), {
        fontFamily: GAME.MONO,
        fontSize: '10px',
        fontStyle: 'bold',
        color: '#ffffff',
        stroke: '#151030',
        strokeThickness: 3,
      })
      .setOrigin(1, 0.5);

    const name = this.add
      .text(0, -8, level.name, {
        fontFamily: GAME.FONT,
        fontSize: '22px',
        fontStyle: 'bold',
        color: unlocked ? '#ffffff' : '#858ca8',
        align: 'center',
        wordWrap: { width: width - 26 },
      })
      .setOrigin(0.5);

    const best = save.bestFor(level.id);
    const stats = this.add
      .text(0, 28, best ? `★ ${best.coins} coins  ·  ${best.score} pts` : 'not cleared yet', {
        fontFamily: GAME.MONO,
        fontSize: '12px',
        color: best ? '#ffe58f' : '#9ba6cc',
        align: 'center',
      })
      .setOrigin(0.5);

    const pillBg = this.add
      .rectangle(0, height / 2 - 26, 126, 28, unlocked ? 0x26a868 : 0x3b2842, 1)
      .setOrigin(0.5)
      .setStrokeStyle(2, unlocked ? 0x7ef2d0 : 0x8f566e, 0.9);

    const badge = this.add
      .text(0, height / 2 - 26, unlocked ? '▶  PLAY' : 'LOCKED', {
        fontFamily: GAME.FONT,
        fontSize: '13px',
        fontStyle: 'bold',
        color: unlocked ? '#ffffff' : '#d699ad',
      })
      .setOrigin(0.5);

    const container = this.add.container(x, y, [
      shadow,
      frame,
      skyBar,
      groundBar,
      idBadgeBg,
      number,
      themeLabel,
      name,
      stats,
      pillBg,
      badge,
    ]);
    container.setSize(width, height);
    container.setInteractive({ useHandCursor: true });

    const cardIndex = this.cards.length;
    container.on('pointerover', () => this.select(cardIndex));
    container.on('pointerdown', () => {
      this.select(cardIndex);
      this.startSelected();
    });

    this.cards.push({ level, container, frame, baseY: y, locked: !unlocked });
  }

  private select(index: number): void {
    if (this.cards.length === 0) return;
    this.selected = (index + this.cards.length) % this.cards.length;
    this.cards.forEach((card, i) => {
      const active = i === this.selected;
      card.frame.setStrokeStyle(
        active ? 4 : 3,
        active ? 0xffd84d : card.locked ? 0x454266 : 0x6b5eb8,
        active ? 1 : 0.85,
      );
      card.frame.setFillStyle(active ? 0x261f52 : card.locked ? 0x18172b : 0x1b163b, 0.96);
      card.container.setY(active ? card.baseY - 5 : card.baseY);
      card.container.setScale(active ? 1.03 : 1);
    });
  }

  private move(delta: number): void {
    this.select(this.selected + delta);
  }

  private startSelected(): void {
    if (this.transitioning) return;
    const card = this.cards[this.selected];
    if (!card) return;

    if (card.locked) {
      this.cameras.main.shake(120, 0.004);
      return;
    }

    this.transitioning = true;
    input.clearTransient();
    this.cameras.main.fadeEffect.reset();
    this.cameras.main.fadeOut(200, 12, 10, 28);
    this.time.delayedCall(210, () => {
      gameState.startRun(card.level.id);
      this.scene.start(SCENES.GAME, { levelId: card.level.id });
    });
  }
}
