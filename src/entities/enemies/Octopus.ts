import Phaser from 'phaser';
import { DEPTH } from '@/config/game';
import { TEX } from '@/core/textures';
import { Enemy } from '@/entities/Enemy';
import type { GameScene } from '@/scenes/GameScene';

interface TentacleSpec {
  side: -1 | 1;
  baseAngle: number;
  sweepAmp: number;
  phase: number;
  maxLength: number;
}

// Four tall sweeping tentacles radiating outward from the centered octopus
const TENTACLES: TentacleSpec[] = [
  { side: -1, baseAngle: -Math.PI * 0.78, sweepAmp: 0.44, phase: 0, maxLength: 108 },
  { side: 1, baseAngle: -Math.PI * 0.22, sweepAmp: 0.44, phase: Math.PI * 0.7, maxLength: 108 },
  { side: -1, baseAngle: Math.PI * 0.76, sweepAmp: 0.38, phase: Math.PI * 1.2, maxLength: 96 },
  { side: 1, baseAngle: Math.PI * 0.24, sweepAmp: 0.38, phase: Math.PI * 1.85, maxLength: 96 },
];

/**
 * Level 3 center reef octopus with tall, shifting attack tentacles.
 * Anchored at the exact horizontal & vertical midpoint of the level
 * (`level.widthPx * 0.5`, `level.heightPx * 0.5`) with zero drift while its
 * shifting tentacles sweep outward to damage the hero on contact.
 */
export class StaticOctopus extends Enemy {
  private tentacles?: Phaser.GameObjects.Graphics;
  private readonly anchorX: number;
  private readonly anchorY: number;

  constructor(scene: GameScene, x: number, y: number) {
    const cx = scene.level?.widthPx ? scene.level.widthPx * 0.5 : x;
    const cy = scene.level?.heightPx ? scene.level.heightPx * 0.5 : y;
    super(scene, cx, cy, TEX.octopus, 0);

    this.anchorX = cx;
    this.anchorY = cy;

    this.body.setAllowGravity(false);
    this.body.setImmovable(true);
    this.body.setSize(28, 30);
    this.body.setOffset(6, 6);
    this.speed = 0;
    this.points = 180;
    this.play('octopus-wave');

    if (typeof scene.add?.graphics === 'function') {
      this.tentacles = scene.add.graphics().setDepth(DEPTH.enemies - 1);
    }

    this.once('destroy', () => {
      this.tentacles?.destroy();
      this.tentacles = undefined;
    });

    scene.groups.enemies.add(this);
  }

  override kill(): void {
    this.tentacles?.clear();
    super.kill();
  }

  protected tick(time: number, _delta: number): void {
    // Keep strictly anchored at exact center (no drifting)
    this.x = this.anchorX;
    this.y = this.anchorY;
    this.body.setVelocity(0, 0);

    const g = this.tentacles;
    g?.clear();

    const scene = this.scene as GameScene;
    const player = scene.player;
    const canHurtPlayer = Boolean(player && !player.dead && !player.isInvulnerable(time));
    const segments = 6;

    for (const spec of TENTACLES) {
      const extension = 0.5 + 0.5 * Math.sin(time / 520 + spec.phase);
      const length = 36 + extension * (spec.maxLength - 36);
      const angle = spec.baseAngle + Math.sin(time / 660 + spec.phase) * spec.sweepAmp;
      const attacking = extension > 0.55;

      const ox = this.anchorX + spec.side * 10;
      const oy = this.anchorY + 2;

      for (let i = 1; i <= segments; i++) {
        const t = i / segments;
        const curve = Math.sin(time / 300 + t * 2.2 + spec.phase) * (9 * t);
        const px = ox + Math.cos(angle) * (length * t) + Math.cos(angle + Math.PI / 2) * curve;
        const py = oy + Math.sin(angle) * (length * t) + Math.sin(angle + Math.PI / 2) * curve;
        const radius = Math.max(4, Math.round(9 - t * 4.5));

        if (g) {
          g.fillStyle(0x18102b, 1);
          g.fillRect(px - radius - 1, py - radius - 1, radius * 2 + 2, radius * 2 + 2);
          g.fillStyle(attacking ? 0xd945b0 : 0xa3368c, 1);
          g.fillRect(px - radius, py - radius, radius * 2, radius * 2);
          g.fillStyle(0xffd6eb, 0.9);
          g.fillRect(px - 2, py - 2, 3, 3);
        }

        if (canHurtPlayer && attacking && player && i >= 2) {
          const dist = Math.hypot(player.x - px, player.y - py);
          if (dist <= radius + 11) {
            scene.hurtPlayer?.(this.anchorX);
            break;
          }
        }
      }
    }
  }
}
