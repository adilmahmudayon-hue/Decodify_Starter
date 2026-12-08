import { TEX } from '@/core/textures';
import { Enemy } from '@/entities/Enemy';
import type { GameScene } from '@/scenes/GameScene';

/**
 * Level 3 enemy: gliding reef shark.
 * Cruises horizontally through the water and lunges forward when the player
 * comes within ~170px horizontally and ~50px vertically.
 */
export class ReefShark extends Enemy {
  private dir = -1;
  private readonly homeX: number;
  private readonly homeY: number;
  private lungeUntil = 0;
  private lungeCooldownUntil = 0;

  readonly glideSpeed = 78;
  readonly lungeSpeed = 198;
  readonly patrolSpan = 160;
  readonly lungeRangeX = 170;
  readonly lungeRangeY = 50;

  constructor(scene: GameScene, x: number, y: number) {
    super(scene, x, y, TEX.shark, 0);
    this.homeX = x;
    this.homeY = y;
    this.body.setAllowGravity(false);
    this.body.setSize(32, 16);
    this.body.setOffset(4, 5);
    this.speed = this.glideSpeed;
    this.points = 200;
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
      Math.abs(dx) <= this.lungeRangeX &&
      Math.abs(dy) <= this.lungeRangeY
    ) {
      this.dir = dx < 0 ? -1 : 1;
      this.lungeUntil = time + 480;
      this.lungeCooldownUntil = time + 1250;
    }

    const lunging = time < this.lungeUntil;
    if (!lunging) {
      if (this.x < this.homeX - this.patrolSpan) this.dir = 1;
      if (this.x > this.homeX + this.patrolSpan) this.dir = -1;
    }

    const speed = lunging ? this.lungeSpeed : this.glideSpeed;
    this.setVelocityX(this.dir * speed);

    // Gentle vertical glide wave around homeY
    const targetY = this.homeY + Math.sin(time / 340) * 10;
    this.setVelocityY((targetY - this.y) * 2.5);
    this.setFlipX(this.dir > 0);
  }
}
