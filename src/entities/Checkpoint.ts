import Phaser from 'phaser';
import { DEPTH, GAME } from '@/config/game';
import { TEX } from '@/core/textures';
import { gameState } from '@/systems/GameState';
import type { GameScene } from '@/scenes/GameScene';

/**
 * Visible checkpoint beacon / flag post.
 * Lights up when crossed or touched and saves the respawn point for the current level.
 */
export class Checkpoint extends Phaser.Physics.Arcade.Image {
  declare body: Phaser.Physics.Arcade.StaticBody;

  activated = false;
  readonly respawnX: number;
  readonly respawnY: number;

  constructor(scene: GameScene, x: number, y: number) {
    const saved = gameState.getCheckpoint(scene.levelDef?.id ?? '');
    const alreadyPassed = Boolean(saved && saved.x >= x - 4);
    super(scene, x, y, alreadyPassed ? TEX.checkpointOn : TEX.checkpointOff);

    this.activated = alreadyPassed;
    this.respawnX = x;
    this.respawnY = y - 8;

    this.setOrigin(0.5, 1);
    this.y = y + GAME.TILE_SIZE / 2;
    this.setDepth(DEPTH.items);

    scene.add.existing(this);
    scene.physics.add.existing(this, true);
    scene.groups.checkpoints.add(this);
  }

  /** Activate this checkpoint. Returns true on the first activation only. */
  activate(): boolean {
    if (this.activated) return false;
    this.activated = true;
    this.setTexture(TEX.checkpointOn);

    this.scene.tweens?.add({
      targets: this,
      scaleY: 1.22,
      scaleX: 1.12,
      duration: 120,
      yoyo: true,
      ease: 'Back.easeOut',
    });

    return true;
  }
}
