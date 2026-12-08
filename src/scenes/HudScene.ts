import Phaser from 'phaser';
import { DEPTH, GAME, SCENES } from '@/config/game';
import { bus } from '@/core/EventBus';
import { isMuted, toggleMute } from '@/core/sfx';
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
  private muteText!: Phaser.GameObjects.Text;
  private dashBar!: Phaser.GameObjects.Rectangle;
  private dashLabel!: Phaser.GameObjects.Text;
  private aiBadgeBg!: Phaser.GameObjects.Rectangle;
  private aiBadgeText!: Phaser.GameObjects.Text;
  private toast!: Phaser.GameObjects.Text;
  private touch?: TouchControls;
  private unsubscribers: Array<() => void> = [];
  private levelId = '';

  constructor() {
    super(SCENES.HUD);
  }

  create(data: { levelId?: string }): void {
    const viewW = this.scale.width || GAME.WIDTH;
    const viewH = this.scale.height || GAME.HEIGHT;

    this.levelId = data.levelId ?? gameState.currentLevelId;
    const level = getLevel(this.levelId);

    // Top-left stats pill (coins + score + dash cooldown meter)
    const leftPillW = 314;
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
      .text(118, 28, '', {
        fontFamily: GAME.MONO,
        fontSize: '13px',
        fontStyle: 'bold',
        color: '#eaf1ff',
      })
      .setOrigin(0, 0.5)
      .setDepth(DEPTH.hud);

    // Compact Dash cooldown indicator inside top-left pill
    this.dashLabel = this.add
      .text(242, 20, 'DASH', {
        fontFamily: GAME.MONO,
        fontSize: '9px',
        fontStyle: 'bold',
        color: '#5ef2ff',
      })
      .setOrigin(0, 0.5)
      .setDepth(DEPTH.hud);

    this.add
      .rectangle(242, 33, 68, 6, 0x0c091f, 0.95)
      .setOrigin(0, 0.5)
      .setStrokeStyle(1, 0x5ef2ff, 0.55)
      .setScrollFactor(0)
      .setDepth(DEPTH.hud);

    this.dashBar = this.add
      .rectangle(243, 33, 66, 4, 0x5ef2ff, 1)
      .setOrigin(0, 0.5)
      .setScrollFactor(0)
      .setDepth(DEPTH.hud + 1);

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

    // Top-right lives + mute + pause pill (sized cleanly for up to MAX_LIVES = 5 hearts)
    const rightPillW = 234;
    this.add
      .rectangle(viewW - 16 - rightPillW / 2, 28, rightPillW, 38, 0x161133, 0.84)
      .setOrigin(0.5)
      .setStrokeStyle(2, 0xe84a7f, 0.8)
      .setScrollFactor(0)
      .setDepth(DEPTH.hud - 1);

    this.livesText = this.add
      .text(viewW - 102, 28, '', {
        fontFamily: GAME.FONT,
        fontSize: '20px',
        color: '#ff5c8d',
        stroke: '#151030',
        strokeThickness: 3,
      })
      .setOrigin(1, 0.5)
      .setDepth(DEPTH.hud);

    const muteBtn = this.add
      .rectangle(viewW - 74, 28, 34, 26, 0x2b2359, 0.95)
      .setOrigin(0.5)
      .setStrokeStyle(1, 0x9b8ee8, 0.85)
      .setScrollFactor(0)
      .setDepth(DEPTH.hud)
      .setInteractive({ useHandCursor: true });

    this.muteText = this.add
      .text(viewW - 74, 28, '', {
        fontFamily: GAME.MONO,
        fontSize: '11px',
        fontStyle: 'bold',
        color: '#ffffff',
      })
      .setOrigin(0.5)
      .setDepth(DEPTH.hud + 1);

    muteBtn
      .on('pointerover', () => muteBtn.setFillStyle(0x473c8a))
      .on('pointerout', () => muteBtn.setFillStyle(0x2b2359))
      .on('pointerdown', () => toggleMute(this));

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

    // Subtle AI status indicator badge in bottom-right corner
    this.aiBadgeBg = this.add
      .rectangle(viewW - 14, viewH - 14, 152, 22, 0x161133, 0.78)
      .setOrigin(1, 1)
      .setStrokeStyle(1, 0x7c6bd6, 0.7)
      .setScrollFactor(0)
      .setDepth(DEPTH.hud - 1);

    this.aiBadgeText = this.add
      .text(viewW - 22, viewH - 25, 'AI: Offline Fallback', {
        fontFamily: GAME.MONO,
        fontSize: '10px',
        fontStyle: 'bold',
        color: '#c9c2e8',
      })
      .setOrigin(1, 0.5)
      .setDepth(DEPTH.hud);

    this.refreshStats();
    this.refreshMute(isMuted());
    this.refreshDash(1);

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
      bus.on('mute:changed', ({ muted }) => this.refreshMute(muted)),
      bus.on('dash:changed', ({ readyRatio }) => this.refreshDash(readyRatio)),
      bus.on('ai:status', ({ status }) => this.refreshAiStatus(status)),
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
    const bonusBadge = gameState.bonusHeartEarned ? ' +♥' : '';
    this.coinsText
      .setText(`${gameState.coins}${bonusBadge}`)
      .setColor(gameState.bonusHeartEarned ? '#7ef2d0' : '#ffd84d');
    this.scoreText.setText(`SCORE ${gameState.score}`);
    const slots = Math.max(3, gameState.lives);
    const filled = '♥'.repeat(gameState.lives);
    const empty = '♡'.repeat(Math.max(0, slots - gameState.lives));
    this.livesText.setText(filled + empty);
  }

  private refreshMute(muted: boolean): void {
    this.muteText.setText(muted ? 'MUTE' : 'SFX').setColor(muted ? '#ff8aa8' : '#7ef2d0');
  }

  private refreshDash(readyRatio: number): void {
    const clamped = Math.max(0, Math.min(1, readyRatio));
    this.dashBar.setScale(clamped, 1);
    const ready = clamped >= 1;
    this.dashBar.setFillStyle(ready ? 0x5ef2ff : 0x7c6bd6, 1);
    this.dashLabel.setColor(ready ? '#5ef2ff' : '#9ca6d4');
  }

  private refreshAiStatus(status: 'idle' | 'live' | 'offline'): void {
    if (status === 'live') {
      this.aiBadgeText.setText('AI: Live').setColor('#7ef2d0');
      this.aiBadgeBg.setSize(76, 22).setStrokeStyle(1, 0x4ef2b8, 0.9);
    } else {
      this.aiBadgeText.setText('AI: Offline Fallback').setColor('#c9c2e8');
      this.aiBadgeBg.setSize(152, 22).setStrokeStyle(1, 0x7c6bd6, 0.7);
    }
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
