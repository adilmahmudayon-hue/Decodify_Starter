import { TEX } from '@/core/textures';
import { Enemy } from '@/entities/Enemy';
import type { GameScene } from '@/scenes/GameScene';

/**
 * Level 2 enemy: armored patrol trooper.
 * Patrols horizontally, turns at walls/ledges, and accelerates with a brief
 * red/orange visor flash when the player enters 200px horizontally.
 */
export class BlasterTrooper extends Enemy {
  private dir = -1;
  private alertFlashUntil = 0;
  private wasAlert = false;

  readonly patrolSpeed = 72;
  readonly aggroSpeed = 148;
  readonly aggroRangeX = 200;

  constructor(scene: GameScene, x: number, y: number) {
    super(scene, x, y, TEX.trooper, 0);
    this.body.setSize(22, 28);
    this.body.setOffset(5, 4);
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
    const inAggro = Math.abs(dx) <= this.aggroRangeX;

    if (inAggro) {
      if (Math.abs(dx) > 12) this.dir = dx < 0 ? -1 : 1;
      if (!this.wasAlert) {
        this.wasAlert = true;
        this.alertFlashUntil = time + 260;
      }
    } else {
      this.wasAlert = false;
    }

    // Ledge check so patrol stays on its platform
    const level = scene.level;
    if (level && this.body.blocked.down) {
      const aheadX = this.x + this.dir * (this.body.halfWidth + 4);
      const footY = this.body.bottom + 4;
      if (!level.isSolidAt(aheadX, footY)) this.dir *= -1;
    }

    const activeSpeed = inAggro ? this.aggroSpeed : this.patrolSpeed;
    this.setVelocityX(this.dir * activeSpeed);
    this.setFlipX(this.dir > 0);

    // Brief red/orange visor flash when spotting the player
    if (time < this.alertFlashUntil) {
      this.setTint(0xff6b35);
    } else {
      this.clearTint();
    }
  }
}
