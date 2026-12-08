import { bus } from '@/core/EventBus';
import { TEX } from '@/core/textures';
import { Enemy } from '@/entities/Enemy';
import type { GameScene } from '@/scenes/GameScene';

/**
 * Level 4 boss: bulky bald gangster in a dark suit and sunglasses.
 * Takes 3 stomps (`hp = 3`) to defeat: each hit flashes red, knocks him back,
 * and plays hurt feedback; on the 3rd stomp he is defeated for 1000 points
 * and emits `boss:defeated` on EventBus.
 */
export class GangBoss extends Enemy {
  hp = 3;
  readonly maxHp = 3;

  private dir = -1;
  private hurtUntil = 0;
  private stunUntil = 0;

  constructor(scene: GameScene, x: number, y: number) {
    super(scene, x, y, TEX.boss, 0);
    this.body.setSize(36, 42);
    this.body.setOffset(6, 6);
    this.speed = 76;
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
      this.body.setVelocity(away * 180, -150);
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
    bus.emit('toast', { text: 'BOSS DEFEATED! +1000 PTS' });
    return true;
  }

  protected tick(time: number, _delta: number): void {
    if (time < this.stunUntil) return;

    const scene = this.scene as GameScene;
    if (this.body.blocked.left) this.dir = 1;
    if (this.body.blocked.right) this.dir = -1;

    // Ledge check so the boss stays on his arena floor
    const level = scene.level;
    if (level && this.body.blocked.down) {
      const aheadX = this.x + this.dir * (this.body.halfWidth + 4);
      const footY = this.body.bottom + 4;
      if (!level.isSolidAt(aheadX, footY)) this.dir *= -1;
    }

    // Moves faster as his HP drops
    const enragedBoost = (this.maxHp - this.hp) * 26;
    this.setVelocityX(this.dir * (this.speed + enragedBoost));
    this.setFlipX(this.dir > 0);
  }
}
