import { bus } from '@/core/EventBus';
import { TEX } from '@/core/textures';
import { Enemy } from '@/entities/Enemy';
import { gameState } from '@/systems/GameState';
import type { GameScene } from '@/scenes/GameScene';

/**
 * Level 4 boss ("Boro Bhai"): taller Dhaka gangster boss in cream panjabi,
 * gold chain, sunglasses, and checkered lungi.
 *
 * Defeatable either by:
 *  - 3 stomps (`hp = 3`), OR
 *  - Triggering him near the cliff edge so he loses footing and tumbles off
 *    the cliff (emitting `boss:defeated` and awarding 1000 points with zero softlocks).
 */
export class GangBoss extends Enemy {
  hp = 3;
  readonly maxHp = 3;
  fallingOffCliff = false;

  private dir = 1;
  private hurtUntil = 0;
  private stunUntil = 0;
  private triggered = false;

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
    if (!this.alive || this.fallingOffCliff) return false;
    if (time < this.hurtUntil) return false;

    this.hp = Math.max(0, this.hp - 1);
    this.hurtUntil = time + 360;
    this.stunUntil = time + 260;
    this.triggered = true;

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
    bus.emit('toast', { text: 'BORO BHAI DEFEATED! +1000 PTS' });
    return true;
  }

  /** Trigger cliff-fall physics when Boro Bhai loses his footing at the edge. */
  startCliffFall(fallDir = 1): void {
    if (!this.alive || this.fallingOffCliff) return;
    this.fallingOffCliff = true;
    this.body.checkCollision.none = true;
    this.body.setAllowGravity(true);
    this.body.setVelocity(fallDir * 95, -135);
    this.setTint(0xff8a65);
  }

  protected tick(time: number, delta: number): void {
    const scene = this.scene as GameScene;
    const level = scene.level;

    if (this.fallingOffCliff) {
      this.angle += (delta / 1000) * 280 * (this.dir >= 0 ? 1 : -1);
      const bottomLimit = (level?.heightPx ?? 544) + 32;
      if (this.y > bottomLimit) {
        this.alive = false;
        this.hp = 0;
        gameState.addScore(this.points);
        bus.emit('boss:defeated', { points: this.points, x: this.x, y: this.y });
        bus.emit('toast', { text: 'BORO BHAI FELL OFF THE CLIFF! +1000 PTS' });
        this.destroy();
      }
      return;
    }

    if (time < this.stunUntil) return;

    if (this.body.blocked.left) this.dir = 1;
    if (this.body.blocked.right) this.dir = -1;

    const player = scene.player;
    const dx = player && !player.dead ? player.x - this.x : Infinity;

    // Trigger when the hero reaches his cliff section
    if (!this.triggered && Math.abs(dx) <= 260) {
      this.triggered = true;
      // Lunge/stumble toward the cliff edge on the right when approached
      this.dir = 1;
    }

    if (this.triggered && level) {
      const aheadX = this.x + this.dir * (this.body.halfWidth + 4);
      const footY = this.body.bottom + 6;
      const noFloorAhead = !level.isSolidAt(aheadX, footY);
      const noFloorUnder = !level.isSolidAt(this.x, footY);

      if (noFloorUnder || (this.body.blocked.down && noFloorAhead)) {
        this.startCliffFall(this.dir);
        return;
      }

      const enragedBoost = (this.maxHp - this.hp) * 24;
      this.setVelocityX(this.dir * (this.speed + 24 + enragedBoost));
      this.setFlipX(this.dir > 0);
      return;
    }

    // Idle pacing before the hero arrives
    if (level && this.body.blocked.down) {
      const aheadX = this.x + this.dir * (this.body.halfWidth + 4);
      const footY = this.body.bottom + 4;
      if (!level.isSolidAt(aheadX, footY)) this.dir *= -1;
    }

    this.setVelocityX(this.dir * 38);
    this.setFlipX(this.dir > 0);
  }
}
