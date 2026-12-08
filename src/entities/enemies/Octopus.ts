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

const TENTACLES: TentacleSpec[] = [
  { side: -1, baseAngle: -Math.PI * 0.72, sweepAmp: 0.42, phase: 0, maxLength: 96 },
  { side: 1, baseAngle: -Math.PI * 0.28, sweepAmp: 0.42, phase: Math.PI * 0.85, maxLength: 96 },
];

/**
 * Level 3 static reef octopus with tall, shifting attack tentacles.
 * Its mantle stays anchored in place (`allowGravity = false`, `immovable = true`),
 * while two tall sweeping tentacles shift reach and angle over time and damage
 * the hero on contact (respecting normal invulnerability).
 */
export class StaticOctopus extends Enemy {
  private tentacles?: Phaser.GameObjects.Graphics;

  constructor(scene: GameScene, x: number, y: number) {
    super(scene, x, y, TEX.octopus, 0);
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
    this.body.setVelocity(0, 0);

    const g = this.tentacles;
    g?.clear();

    const scene = this.scene as GameScene;
    const player = scene.player;
    const canHurtPlayer = Boolean(player && !player.dead && !player.isInvulnerable(time));
    const segments = 6;

    for (const spec of TENTACLES) {
      // Shift reach and sweep angle smoothly over time
      const extension = 0.5 + 0.5 * Math.sin(time / 540 + spec.phase);
      const length = 34 + extension * (spec.maxLength - 34);
      const angle = spec.baseAngle + Math.sin(time / 680 + spec.phase) * spec.sweepAmp;
      const attacking = extension > 0.58;

      const ox = this.x + spec.side * 10;
      const oy = this.y + 4;

      for (let i = 1; i <= segments; i++) {
        const t = i / segments;
        // Slight whip curve along the tall tentacle
        const curve = Math.sin(time / 320 + t * 2.2 + spec.phase) * (8 * t);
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

        // Deal damage when hero touches the extended sweeping tentacle
        if (canHurtPlayer && attacking && player && i >= 2) {
          const dist = Math.hypot(player.x - px, player.y - py);
          if (dist <= radius + 11) {
            scene.hurtPlayer?.(this.x);
            break;
          }
        }
      }
    }
  }
}
