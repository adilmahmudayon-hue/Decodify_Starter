import Phaser from 'phaser';
import { DEPTH, GAME, SCENES } from '@/config/game';
import { stopLevelMusic } from '@/core/sfx';
import { Button } from '@/ui/Button';
import { gameState } from '@/systems/GameState';
import { input } from '@/systems/InputManager';

/** Pause overlay. Runs above the frozen game scene. */
export class PauseScene extends Phaser.Scene {
  private levelId = '1-1';

  constructor() {
    super(SCENES.PAUSE);
  }

  create(data: { levelId?: string }): void {
    this.levelId = data.levelId ?? '1-1';
    input.clearTransient();

    const viewW = this.scale.width || GAME.WIDTH;
    const viewH = this.scale.height || GAME.HEIGHT;
    const centerX = viewW / 2;
    const centerY = viewH / 2;

    this.add
      .rectangle(0, 0, viewW, viewH, 0x0b0820, 0.72)
      .setOrigin(0)
      .setScrollFactor(0)
      .setDepth(DEPTH.overlay - 2);

    // Framed arcade modal panel
    const panelW = 390;
    const panelH = 368;
    this.add
      .rectangle(centerX, centerY + 6, panelW + 4, panelH + 4, 0x09061a, 0.8)
      .setOrigin(0.5)
      .setDepth(DEPTH.overlay - 1);

    this.add
      .rectangle(centerX, centerY, panelW, panelH, 0x1a1538, 0.96)
      .setOrigin(0.5)
      .setStrokeStyle(3, 0xffd84d, 0.92)
      .setDepth(DEPTH.overlay - 1);

    this.add
      .rectangle(centerX, centerY - panelH / 2 + 5, panelW - 6, 8, 0xe84a7f, 1)
      .setOrigin(0.5)
      .setDepth(DEPTH.overlay - 1);

    this.add
      .text(centerX, centerY - 122, 'PAUSED', {
        fontFamily: GAME.FONT,
        fontSize: '46px',
        fontStyle: 'bold',
        color: '#ffffff',
        stroke: '#120d26',
        strokeThickness: 8,
      })
      .setOrigin(0.5)
      .setDepth(DEPTH.overlay);

    new Button(this, centerX, centerY - 40, '▶  Resume', {
      primary: true,
      onClick: () => this.resume(),
    });
    new Button(this, centerX, centerY + 24, '↻  Restart Stage', {
      onClick: () => this.restart(),
    });
    new Button(this, centerX, centerY + 88, '←  Stage Select', {
      onClick: () => this.quit(),
    });

    this.add
      .text(centerX, centerY + 148, 'ESC / P  resume   ·   R  restart   ·   Q  quit', {
        fontFamily: GAME.MONO,
        fontSize: '12px',
        color: '#b8c4e8',
      })
      .setOrigin(0.5)
      .setDepth(DEPTH.overlay);

    this.input.keyboard?.on('keydown-ESC', () => this.resume());
    this.input.keyboard?.on('keydown-P', () => this.resume());
    this.input.keyboard?.on('keydown-R', () => this.restart());
    this.input.keyboard?.on('keydown-Q', () => this.quit());
  }

  private resume(): void {
    this.scene.resume(SCENES.GAME);
    this.scene.stop();
  }

  private restart(): void {
    gameState.clearCheckpoint();
    const manager = this.scene.manager;
    manager.stop(SCENES.PAUSE);
    manager.stop(SCENES.HUD);
    manager.stop(SCENES.GAME);
    manager.start(SCENES.GAME, { levelId: this.levelId });
  }

  private quit(): void {
    stopLevelMusic();
    const manager = this.scene.manager;
    manager.stop(SCENES.PAUSE);
    manager.stop(SCENES.HUD);
    manager.stop(SCENES.GAME);
    manager.start(SCENES.LEVEL_SELECT);
  }
}
