import { TEX } from '@/core/textures';
import { Enemy } from '@/entities/Enemy';
import type { GameScene } from '@/scenes/GameScene';

/**
 * Level 4 enemy: fast black guard dog.
 * Patrols briskly and lunges toward the player with a quick pounce when nearby.
 */
export class GuardHound extends Enemy {
  private dir = -1;
  private lungeUntil = 0;
  private lungeCooldownUntil = 0;

  readonly patrolSpeed = 108;
  readonly lungeSpeed = 216;
  readonly aggroRangeX = 190;
  readonly aggroRangeY = 80;

  constructor(scene: GameScene, x: number, y: number) {
    super(scene, x, y, TEX.hound, 0);
    this.body.setSize(28, 20);
    this.body.setOffset(4, 6);
    this.speed = this.patrolSpeed;
    this.points = 150;
    scene.groups.enemies.add(this);
  }

  protected tick(time: number, _delta: number): void {
    const scene = this.scene as GameScene;

    if (this.body.blocked.left) this.dir = 1;
    if (this.body.blocked.right) this.dir = -1;

    const player = scene.player;
    const dx = player && !player.dead ? player.x - this.x : Infinity;
    const dy = player && !player.dead ? player.y - this.y : Infinity;

    if (
      time >= this.lungeCooldownUntil &&
      Math.abs(dx) <= this.aggroRangeX &&
      Math.abs(dy) <= this.aggroRangeY
    ) {
      this.dir = dx < 0 ? -1 : 1;
      this.lungeUntil = time + 420;
      this.lungeCooldownUntil = time + 1150;
      if (this.body.blocked.down) {
        this.setVelocityY(-230);
      }
    }

    const lunging = time < this.lungeUntil;

    // Turn at platform edges when patrolling so it doesn't fall into pits
    const level = scene.level;
    if (!lunging && level && this.body.blocked.down) {
      const aheadX = this.x + this.dir * (this.body.halfWidth + 4);
      const footY = this.body.bottom + 4;
      if (!level.isSolidAt(aheadX, footY)) this.dir *= -1;
    }

    this.setVelocityX(this.dir * (lunging ? this.lungeSpeed : this.patrolSpeed));
    this.setFlipX(this.dir > 0);
  }
}
