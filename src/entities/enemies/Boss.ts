import { bus } from '@/core/EventBus';
import { TEX } from '@/core/textures';
import { Enemy } from '@/entities/Enemy';
import type { GameScene } from '@/scenes/GameScene';

/**
 * Level 4 boss ("Boro Bhai"): taller Dhaka gangster boss in cream panjabi,
 * gold chain, sunglasses, and checkered lungi.
 *
 * Stays firmly on his arena road (never walks or falls off cliffs), chases the
 * hero within his platform bounds, and takes 3 stomps (`hp = 3`) to defeat for
 * 1000 points (emitting `boss:defeated` on EventBus).
 */
export class GangBoss extends Enemy {
  hp = 3;
  readonly maxHp = 3;

  private dir = -1;
  private hurtUntil = 0;
  private stunUntil = 0;

  constructor(scene: GameScene, x: number, y: number) {
    super(scene, x, y, TEX.boss, 0);
    // 44x56 sprite: body spans y=6..56 so his feet rest flush on the floor.
    this.body.setSize(32, 50);
    this.body.setOffset(6, 6);
    this.speed = 92;
    this.points = 1000;
    scene.groups.enemies.add(this);
  }

  override onStomp(fromX: number, time = 0): boolean {
    if (!this.alive) return false;
    if (time < this.hurtUntil) return false;

    this.hp = Math.max(0, this.hp - 1);
    this.hurtUntil = time + 360;
    this.stunUntil = time + 260;

    if (this.hp > 0) {
      const away = this.x < fromX ? -1 : 1;
      const scene = this.scene as GameScene;
      const level = scene.level;
      const knockX =
        level && !level.isSolidAt(this.x + away * (this.body.halfWidth + 24), this.body.bottom + 6)
          ? 0
          : away * 150;
      this.body.setVelocity(knockX, -130);
      this.setTint(0xff4444);

      this.scene.time?.delayedCall(220, () => {
        if (this.alive) this.clearTint();
      });

      this.scene.tweens?.add({
        targets: this,
        scaleX: 1.18,
        scaleY: 0.82,
        duration: 90,
        yoyo: true,
      });

      return false;
    }

    this.kill();
    bus.emit('boss:defeated', { points: this.points, x: this.x, y: this.y });
    bus.emit('toast', { text: 'BORO BHAI DEFEATED! +1000 PTS' });
    return true;
  }

  protected tick(time: number, _delta: number): void {
    const scene = this.scene as GameScene;
    const level = scene.level;

    // Even during brief knockback stun, stop horizontal drift at platform edges
    if (time < this.stunUntil) {
      if (level) {
        const vx = this.body.velocity?.x ?? 0;
        const moveDir = vx >= 0 ? 1 : -1;
        if (!level.isSolidAt(this.x + moveDir * (this.body.halfWidth + 8), this.body.bottom + 6)) {
          this.setVelocityX(0);
        }
      }
      return;
    }

    if (this.body.blocked.left) this.dir = 1;
    if (this.body.blocked.right) this.dir = -1;

    const player = scene.player;
    const dx = player && !player.dead ? player.x - this.x : Infinity;
    const chasing = Math.abs(dx) <= 460;

    if (chasing && Math.abs(dx) > 14) {
      this.dir = dx < 0 ? -1 : 1;
    }

    // Strict ledge check so Boro Bhai NEVER walks or falls off the cliff
    if (level) {
      const aheadX = this.x + this.dir * (this.body.halfWidth + 10);
      const footY = this.body.bottom + 6;
      if (!level.isSolidAt(aheadX, footY)) {
        if (chasing) {
          this.setVelocityX(0);
          this.setFlipX(this.dir > 0);
          return;
        }
        this.dir *= -1;
      }
    }

    const enragedBoost = (this.maxHp - this.hp) * 24;
    const moveSpeed = (chasing ? this.speed + 16 : this.speed) + enragedBoost;
    this.setVelocityX(this.dir * moveSpeed);
    this.setFlipX(this.dir > 0);
  }
}
