import Phaser from 'phaser';
import { DEPTH, GAME, SCENES } from '@/config/game';
import { bus } from '@/core/EventBus';
import { TEX } from '@/core/textures';
import { getLevel } from '@/levels/worlds';
import { gameState } from '@/systems/GameState';
import { TouchControls } from '@/ui/TouchControls';

/**
 * Heads-up display, running as a parallel scene above the game.
 * Uses floating 16-bit arcade pills anchored to the full viewport edges.
 */
export class HudScene extends Phaser.Scene {
  private coinsText!: Phaser.GameObjects.Text;
  private scoreText!: Phaser.GameObjects.Text;
  private livesText!: Phaser.GameObjects.Text;
  private toast!: Phaser.GameObjects.Text;
  private touch?: TouchControls;
  private unsubscribers: Array<() => void> = [];
  private levelId = '';

  constructor() {
    super(SCENES.HUD);
  }

  create(data: { levelId?: string }): void {
    const viewW = this.scale.width || GAME.WIDTH;

    this.levelId = data.levelId ?? gameState.currentLevelId;
    const level = getLevel(this.levelId);

    // Top-left stats pill (coins + score)
    const leftPillW = 244;
    this.add
      .rectangle(16 + leftPillW / 2, 28, leftPillW, 38, 0x161133, 0.84)
      .setOrigin(0.5)
      .setStrokeStyle(2, 0x7c6bd6, 0.8)
      .setScrollFactor(0)
      .setDepth(DEPTH.hud - 1);

    this.add.image(38, 28, TEX.coin).setScrollFactor(0).setDepth(DEPTH.hud);

    this.coinsText = this.add
      .text(56, 28, '', {
        fontFamily: GAME.FONT,
        fontSize: '18px',
        fontStyle: 'bold',
        color: '#ffd84d',
        stroke: '#151030',
        strokeThickness: 3,
      })
      .setOrigin(0, 0.5)
      .setDepth(DEPTH.hud);

    this.scoreText = this.add
      .text(112, 28, '', {
        fontFamily: GAME.MONO,
        fontSize: '13px',
        fontStyle: 'bold',
        color: '#eaf1ff',
      })
      .setOrigin(0, 0.5)
      .setDepth(DEPTH.hud);

    // Top-center stage pill
    const stageTitle = level ? `${level.id}  ·  ${level.name}` : this.levelId;
    const centerPillW = Math.max(196, Math.min(340, stageTitle.length * 10 + 44));
    this.add
      .rectangle(viewW / 2, 28, centerPillW, 36, 0x161133, 0.82)
      .setOrigin(0.5)
      .setStrokeStyle(2, 0xffd84d, 0.75)
      .setScrollFactor(0)
      .setDepth(DEPTH.hud - 1);

    this.add
      .text(viewW / 2, 28, stageTitle, {
        fontFamily: GAME.FONT,
        fontSize: '15px',
        fontStyle: 'bold',
        color: '#ffffff',
        stroke: '#151030',
        strokeThickness: 3,
      })
      .setOrigin(0.5)
      .setDepth(DEPTH.hud);

    // Top-right lives + pause pill
    const rightPillW = 148;
    this.add
      .rectangle(viewW - 16 - rightPillW / 2, 28, rightPillW, 38, 0x161133, 0.84)
      .setOrigin(0.5)
      .setStrokeStyle(2, 0xe84a7f, 0.8)
      .setScrollFactor(0)
      .setDepth(DEPTH.hud - 1);

    this.livesText = this.add
      .text(viewW - 66, 28, '', {
        fontFamily: GAME.FONT,
        fontSize: '21px',
        color: '#ff5c8d',
        stroke: '#151030',
        strokeThickness: 3,
      })
      .setOrigin(1, 0.5)
      .setDepth(DEPTH.hud);

    const pauseBtn = this.add
      .rectangle(viewW - 36, 28, 30, 26, 0x2b2359, 0.95)
      .setOrigin(0.5)
      .setStrokeStyle(1, 0x9b8ee8, 0.85)
      .setScrollFactor(0)
      .setDepth(DEPTH.hud)
      .setInteractive({ useHandCursor: true });

    this.add
      .text(viewW - 36, 28, '❚❚', {
        fontFamily: GAME.MONO,
        fontSize: '13px',
        color: '#ffffff',
      })
      .setOrigin(0.5)
      .setDepth(DEPTH.hud + 1);

    pauseBtn
      .on('pointerover', () => pauseBtn.setFillStyle(0xe84a7f))
      .on('pointerout', () => pauseBtn.setFillStyle(0x2b2359))
      .on('pointerdown', () => this.pauseGame());

    // Compact, unobtrusive movement hint positioned high near the top HUD
    this.toast = this.add
      .text(viewW / 2, 64, '', {
        fontFamily: GAME.MONO,
        fontSize: '12px',
        color: '#f2f6ff',
        backgroundColor: '#161133cc',
        padding: { x: 10, y: 5 },
        align: 'center',
        wordWrap: { width: Math.min(viewW - 80, 480) },
      })
      .setOrigin(0.5)
      .setDepth(DEPTH.hud)
      .setAlpha(0);

    this.refreshStats();

    this.unsubscribers.push(
      bus.on('coins:changed', () => {
        this.refreshStats();
        this.pulseText(this.coinsText);
      }),
      bus.on('score:changed', () => {
        this.refreshStats();
        this.pulseText(this.scoreText);
      }),
      bus.on('lives:changed', () => {
        this.refreshStats();
        this.pulseText(this.livesText);
      }),
      bus.on('toast', ({ text }) => this.showToast(text)),
    );

    if (level?.hint) {
      this.time.delayedCall(400, () => this.showToast(level.hint ?? ''));
    }

    if (typeof window !== 'undefined' && window.matchMedia?.('(pointer: coarse)').matches) {
      this.touch = new TouchControls(this);
    }

    this.events.once('shutdown', () => {
      this.unsubscribers.forEach((off) => off());
      this.unsubscribers = [];
      this.touch?.destroy();
      this.touch = undefined;
    });
  }

  private refreshStats(): void {
    this.coinsText.setText(`${gameState.coins}`);
    this.scoreText.setText(`SCORE ${gameState.score}`);
    const filled = '♥'.repeat(gameState.lives);
    const empty = '♡'.repeat(Math.max(0, 3 - gameState.lives));
    this.livesText.setText(filled + empty);
  }

  private pulseText(target: Phaser.GameObjects.Text): void {
    this.tweens.killTweensOf(target);
    target.setScale(1.18);
    this.tweens.add({
      targets: target,
      scaleX: 1,
      scaleY: 1,
      duration: 140,
      ease: 'Back.easeOut',
    });
  }

  private showToast(text: string): void {
    this.tweens.killTweensOf(this.toast);
    if (!text) {
      this.toast.setAlpha(0);
      return;
    }
    this.toast.setText(text).setAlpha(0);

    this.tweens.add({
      targets: this.toast,
      alpha: 1,
      duration: 180,
      onComplete: () => {
        this.time.delayedCall(4200, () => {
          this.tweens.add({ targets: this.toast, alpha: 0, duration: 400 });
        });
      },
    });
  }

  private pauseGame(): void {
    if (this.scene.isPaused(SCENES.GAME)) return;
    this.scene.pause(SCENES.GAME);
    this.scene.launch(SCENES.PAUSE, { levelId: this.levelId });
  }
}
