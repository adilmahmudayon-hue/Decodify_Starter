import Phaser from 'phaser';
import { DEPTH, GAME, SCENES } from '@/config/game';
import { resolveTheme } from '@/config/theme';
import { createBackground } from '@/core/background';
import { bus } from '@/core/EventBus';
import { getLevel, nextLevel } from '@/levels/worlds';
import { gameState } from '@/systems/GameState';
import { input } from '@/systems/InputManager';
import { save } from '@/systems/SaveManager';
import { Button } from '@/ui/Button';
import type { RunResult } from '@/types';

/** End-of-level / game-over screen. */
export class ResultScene extends Phaser.Scene {
  private result!: RunResult;
  private transitioning = false;

  constructor() {
    super(SCENES.RESULT);
  }

  create(data: RunResult): void {
    this.result = data;
    this.transitioning = false;
    this.cameras.main.fadeIn(220, 12, 10, 28);
    this.events.once('shutdown', () => {
      this.cameras?.main?.off(Phaser.Cameras.Scene2D.Events.FADE_OUT_COMPLETE);
    });
    const viewW = this.scale.width || GAME.WIDTH;
    const viewH = this.scale.height || GAME.HEIGHT;
    const centerX = viewW / 2;
    const centerY = viewH / 2;

    const complete = data.outcome === 'complete';
    const level = getLevel(data.levelId);
    const next = nextLevel(data.levelId);
    const best = save.bestFor(data.levelId);

    const bgTheme = resolveTheme(complete ? 'pixelstreet' : 'pixelnight');
    createBackground(this, bgTheme, viewW);

    this.add
      .rectangle(0, 0, viewW, viewH, complete ? 0x101830 : 0x1c0d1f, 0.56)
      .setOrigin(0)
      .setDepth(DEPTH.overlay - 2);

    // Framed arcade scorecard modal
    const panelW = 460;
    const panelH = 420;
    const accent = complete ? 0x4ef2b8 : 0xff5c8d;

    this.add
      .rectangle(centerX, centerY + 6, panelW + 4, panelH + 4, 0x09061a, 0.78)
      .setOrigin(0.5)
      .setDepth(DEPTH.overlay - 1);

    this.add
      .rectangle(centerX, centerY, panelW, panelH, 0x1a1538, 0.95)
      .setOrigin(0.5)
      .setStrokeStyle(3, accent, 0.95)
      .setDepth(DEPTH.overlay - 1);

    this.add
      .rectangle(centerX, centerY - panelH / 2 + 5, panelW - 6, 8, accent, 1)
      .setOrigin(0.5)
      .setDepth(DEPTH.overlay - 1);

    this.add
      .text(centerX, centerY - 150, complete ? 'STAGE CLEAR!' : 'GAME OVER', {
        fontFamily: GAME.FONT,
        fontSize: '48px',
        fontStyle: 'bold',
        color: complete ? '#7ef2d0' : '#ff7a9c',
        stroke: '#120d26',
        strokeThickness: 9,
      })
      .setOrigin(0.5)
      .setDepth(DEPTH.overlay);

    this.add
      .text(centerX, centerY - 102, `${data.levelId}  ·  ${level?.name ?? data.levelId}`, {
        fontFamily: GAME.MONO,
        fontSize: '15px',
        fontStyle: 'bold',
        color: '#ffd84d',
      })
      .setOrigin(0.5)
      .setDepth(DEPTH.overlay);

    // Stats card inset
    this.add
      .rectangle(centerX, centerY - 22, panelW - 56, 108, 0x120d29, 0.9)
      .setOrigin(0.5)
      .setStrokeStyle(2, 0x524594, 0.8)
      .setDepth(DEPTH.overlay - 1);

    const lines = complete
      ? [
          `COINS COLLECTED     ${String(data.coins).padStart(4, ' ')}`,
          `TOTAL SCORE         ${String(data.score).padStart(4, ' ')}`,
          `LIVES REMAINING     ${'♥'.repeat(data.lives)}`,
        ]
      : [
          `COINS COLLECTED     ${String(data.coins).padStart(4, ' ')}`,
          `TOTAL SCORE         ${String(data.score).padStart(4, ' ')}`,
        ];

    this.add
      .text(centerX, centerY - 28, lines.join('\n'), {
        fontFamily: GAME.MONO,
        fontSize: '16px',
        color: '#eef4ff',
        align: 'center',
        lineSpacing: 8,
      })
      .setOrigin(0.5)
      .setDepth(DEPTH.overlay);

    if (complete && best) {
      this.add
        .text(
          centerX,
          centerY + 46,
          `★ BEST RECORD: ${best.coins} coins  ·  ${best.score} pts`,
          {
            fontFamily: GAME.MONO,
            fontSize: '12px',
            color: '#ffd84d',
          },
        )
        .setOrigin(0.5)
        .setDepth(DEPTH.overlay);
    }

    if (complete && next) {
      new Button(this, centerX, centerY + 98, `▶  Next: ${next.name}`, {
        width: 280,
        primary: true,
        onClick: () => this.startNext(next.id),
      });
      new Button(this, centerX, centerY + 158, '↻  Retry Stage', {
        width: 280,
        onClick: () => this.retry(),
      });
    } else {
      new Button(this, centerX, centerY + 98, complete ? '←  Stage Select' : '↻  Try Again', {
        width: 280,
        primary: true,
        onClick: () => (complete ? this.toSelect() : this.retry()),
      });
      new Button(this, centerX, centerY + 158, '←  Stage Select', {
        width: 280,
        onClick: () => this.toSelect(),
      });
    }

    this.add
      .text(
        centerX,
        viewH - 22,
        complete && next
          ? 'ENTER  next     ·     R  retry     ·     ESC  stage select'
          : 'ENTER / ESC  stage select     ·     R  retry',
        {
          fontFamily: GAME.MONO,
          fontSize: '12px',
          color: '#dce6ff',
          stroke: '#120d26',
          strokeThickness: 3,
        },
      )
      .setOrigin(0.5)
      .setDepth(DEPTH.overlay);

    this.input.keyboard?.on('keydown-ENTER', () => {
      if (complete && next) this.startNext(next.id);
      else this.toSelect();
    });
    this.input.keyboard?.on('keydown-ESC', () => this.toSelect());
    this.input.keyboard?.on('keydown-R', () => this.retry());
  }

  private transitionTo(action: () => void): void {
    if (this.transitioning) return;
    this.transitioning = true;
    input.clearTransient();
    this.cameras.main.fadeEffect.reset();
    this.cameras.main.fadeOut(200, 12, 10, 28);
    this.time.delayedCall(210, action);
  }

  private startNext(levelId: string): void {
    this.transitionTo(() => this.scene.start(SCENES.GAME, { levelId }));
  }

  private retry(): void {
    this.transitionTo(() => {
      gameState.startRun(this.result.levelId);
      this.scene.start(SCENES.GAME, { levelId: this.result.levelId });
    });
  }

  private toSelect(): void {
    this.transitionTo(() => {
      bus.emit('toast', { text: '' });
      gameState.reset();
      this.scene.start(SCENES.LEVEL_SELECT);
    });
  }
}
