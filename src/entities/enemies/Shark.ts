import { TEX } from '@/core/textures';
import { Enemy } from '@/entities/Enemy';
import { approach, clamp } from '@/utils/math';
import type { GameScene } from '@/scenes/GameScene';

/**
 * Level 3 enemy: aggressive reef shark.
 * Actively steers and chases toward the hero's `(x, y)` position in the water
 * with smooth velocity, bounds safety, and a chomp/bite animation on contact.
 */
export class ReefShark extends Enemy {
  private dir = -1;
  private vx = -78;
  private vy = 0;
  private readonly homeX: number;
  private readonly homeY: number;

  readonly patrolSpeed = 82;
  readonly chaseSpeed = 158;
  readonly biteLungeSpeed = 205;
  readonly chaseRange = 380;
  readonly patrolSpan = 170;

  constructor(scene: GameScene, x: number, y: number) {
    super(scene, x, y, TEX.shark, 0);
    this.homeX = x;
    this.homeY = y;
    this.body.setAllowGravity(false);
    this.body.setSize(32, 16);
    this.body.setOffset(4, 5);
    this.speed = this.patrolSpeed;
    this.points = 200;
    scene.groups.enemies.add(this);
  }

  override onHitPlayer(): void {
    // Visual chomp/bite lunge feedback when the shark catches the hero
    this.setTint(0xff6b6b);
    this.scene.time?.delayedCall(220, () => {
      if (this.alive) this.clearTint();
    });
    this.scene.tweens?.add({
      targets: this,
      scaleX: 1.3,
      scaleY: 0.76,
      duration: 90,
      yoyo: true,
      ease: 'Back.easeOut',
    });
  }

  protected tick(_time: number, delta: number): void {
    const dt = Math.min(delta, 40) / 1000;
    const scene = this.scene as GameScene;
    const level = scene.level;

    if (this.body.blocked.left) {
      this.dir = 1;
      this.vx = Math.abs(this.vx);
    }
    if (this.body.blocked.right) {
      this.dir = -1;
      this.vx = -Math.abs(this.vx);
    }

    const player = scene.player;
    const hasTarget = Boolean(player && !player.dead);
    const dx = hasTarget ? player.x - this.x : Infinity;
    const dy = hasTarget ? player.y - this.y : Infinity;
    const dist = Math.hypot(dx, dy);

    let targetVx: number;
    let targetVy: number;

    if (hasTarget && dist <= this.chaseRange && dist > 1) {
      // Actively steer & chase toward the hero's (x, y) in the water
      const speed = dist <= 135 ? this.biteLungeSpeed : this.chaseSpeed;
      targetVx = (dx / dist) * speed;
      targetVy = (dy / dist) * speed;
      this.dir = dx >= 0 ? 1 : -1;
    } else {
      // Smooth horizontal reef patrol when hero is out of range
      if (this.x < this.homeX - this.patrolSpan) this.dir = 1;
      if (this.x > this.homeX + this.patrolSpan) this.dir = -1;
      targetVx = this.dir * this.patrolSpeed;
      targetVy = clamp((this.homeY - this.y) * 1.4, -45, 45);
    }

    const steerAccel = 440;
    this.vx = approach(this.vx, targetVx, steerAccel * dt);
    this.vy = approach(this.vy, targetVy, steerAccel * dt);

    // Keep shark safely inside the water bounds
    const maxW = level?.widthPx ?? 2400;
    const maxH = level?.heightPx ?? 544;
    if (this.y < 30 && this.vy < 0) this.vy = 0;
    if (this.y > maxH - 64 && this.vy > 0) this.vy = 0;
    if (this.x < 24 && this.vx < 0) this.vx = Math.abs(this.vx);
    if (this.x > maxW - 24 && this.vx > 0) this.vx = -Math.abs(this.vx);

    this.setVelocityX(this.vx);
    this.setVelocityY(this.vy);

    const facingRight = this.vx >= 0;
    this.setFlipX(facingRight);

    // Subtle swim pitch clamped so the sprite always reads clearly
    const pitch = clamp((this.vy / 220) * 18, -18, 18);
    this.setAngle(facingRight ? pitch : -pitch);
  }
}
