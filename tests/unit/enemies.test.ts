import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('phaser', () => {
  class MockBody {
    halfWidth = 16;
    bottom = 32;
    blocked = { left: false, right: false, up: false, down: true };
    checkCollision = { none: false };
    setSize = vi.fn();
    setOffset = vi.fn();
    setCollideWorldBounds = vi.fn();
    setVelocity = vi.fn();
    setVelocityX = vi.fn();
    setVelocityY = vi.fn();
    setAllowGravity = vi.fn();
    setImmovable = vi.fn();
  }

  class MockSprite {
    scene: any;
    x: number;
    y: number;
    angle = 0;
    textureKey: string;
    body = new MockBody();
    tint?: number;
    constructor(scene: any, x: number, y: number, texture: string) {
      this.scene = scene;
      this.x = x;
      this.y = y;
      this.textureKey = texture;
    }
    setDepth = vi.fn().mockReturnThis();
    setOrigin = vi.fn().mockReturnThis();
    setTint = vi.fn((c: number) => {
      this.tint = c;
      return this;
    });
    clearTint = vi.fn(() => {
      this.tint = undefined;
      return this;
    });
    setFlipX = vi.fn().mockReturnThis();
    setVelocityX = vi.fn((vx: number) => this.body.setVelocityX(vx));
    setVelocityY = vi.fn((vy: number) => this.body.setVelocityY(vy));
    play = vi.fn().mockReturnThis();
    destroy = vi.fn();
    once = vi.fn();
  }

  return {
    default: {
      Physics: {
        Arcade: {
          Sprite: MockSprite,
          Image: MockSprite,
        },
      },
    },
  };
});

import '@/content/index';
import { bus } from '@/core/EventBus';
import { createEntity, hasEntity } from '@/core/Registry';
import { GangBoss } from '@/entities/enemies/Boss';
import type { GameScene } from '@/scenes/GameScene';

function makeMockScene(): GameScene {
  const enemiesAdd = vi.fn();
  return {
    add: { existing: vi.fn(), text: vi.fn(() => ({ setOrigin: vi.fn().mockReturnThis(), setDepth: vi.fn().mockReturnThis(), destroy: vi.fn() })) },
    physics: { add: { existing: vi.fn() } },
    groups: { enemies: { add: enemiesAdd } },
    tweens: { add: vi.fn() },
    time: { delayedCall: vi.fn() },
  } as unknown as GameScene;
}

describe('custom enemies (Levels 2–4)', () => {
  beforeEach(() => {
    bus.clear();
  });

  it('registers enemy.trooper, enemy.shark, enemy.octopus, enemy.hound, and enemy.boss', () => {
    expect(hasEntity('enemy.trooper')).toBe(true);
    expect(hasEntity('enemy.shark')).toBe(true);
    expect(hasEntity('enemy.octopus')).toBe(true);
    expect(hasEntity('enemy.hound')).toBe(true);
    expect(hasEntity('enemy.boss')).toBe(true);
  });

  it('spawns each custom enemy with expected points and registers it in scene.groups.enemies', () => {
    const cases: Array<[string, number]> = [
      ['enemy.trooper', 150],
      ['enemy.shark', 200],
      ['enemy.octopus', 180],
      ['enemy.hound', 150],
      ['enemy.boss', 1000],
    ];

    for (const [type, expectedPoints] of cases) {
      const scene = makeMockScene();
      const spawned = createEntity(scene, { type, x: 120, y: 200 }) as any;
      expect(spawned).not.toBeNull();
      expect(spawned.points).toBe(expectedPoints);
      expect(scene.groups.enemies.add).toHaveBeenCalledWith(spawned);
    }
  });

  it('StaticOctopus stays anchored in place with gravity off and immovable body', () => {
    const scene = makeMockScene();
    const octo = createEntity(scene, { type: 'enemy.octopus', x: 200, y: 300 }) as any;
    expect(octo.speed).toBe(0);
    expect(octo.body.setAllowGravity).toHaveBeenCalledWith(false);
    expect(octo.body.setImmovable).toHaveBeenCalledWith(true);
    expect(octo.play).toHaveBeenCalledWith('octopus-wave');
  });

  it('GangBoss requires 3 stomps to defeat, flashes & knocks back on hits 1-2, and emits boss:defeated on hit 3', () => {
    const scene = makeMockScene();
    const boss = createEntity(scene, { type: 'enemy.boss', x: 300, y: 240 }) as unknown as GangBoss;
    expect(boss).toBeInstanceOf(GangBoss);
    expect(boss.hp).toBe(3);
    expect(boss.alive).toBe(true);

    const onDefeated = vi.fn();
    bus.on('boss:defeated', onDefeated);

    // Hit 1: deals 1 damage, flashes red, knocks back, stays alive
    const hit1 = boss.onStomp(250, 1000);
    expect(hit1).toBe(false);
    expect(boss.hp).toBe(2);
    expect(boss.alive).toBe(true);
    expect(boss.setTint).toHaveBeenCalledWith(0xff4444);
    expect(boss.body.setVelocity).toHaveBeenCalledWith(180, -150);
    expect(onDefeated).not.toHaveBeenCalled();

    // Duplicate overlap within hurt cooldown is ignored
    const duplicate = boss.onStomp(250, 1100);
    expect(duplicate).toBe(false);
    expect(boss.hp).toBe(2);
    expect(onDefeated).not.toHaveBeenCalled();

    // Hit 2: deals 1 damage, stays alive
    const hit2 = boss.onStomp(350, 1500);
    expect(hit2).toBe(false);
    expect(boss.hp).toBe(1);
    expect(boss.alive).toBe(true);
    expect(boss.body.setVelocity).toHaveBeenCalledWith(-180, -150);
    expect(onDefeated).not.toHaveBeenCalled();

    // Hit 3: defeats boss for 1000 points and emits boss:defeated
    const hit3 = boss.onStomp(250, 2000);
    expect(hit3).toBe(true);
    expect(boss.hp).toBe(0);
    expect(boss.alive).toBe(false);
    expect(onDefeated).toHaveBeenCalledOnce();
    expect(onDefeated).toHaveBeenCalledWith({ points: 1000, x: 300, y: 240 });
  });

  it('GangBoss loses footing and emits boss:defeated cleanly when falling off the cliff', () => {
    const scene = makeMockScene();
    (scene as any).level = { heightPx: 544, isSolidAt: () => false };
    const boss = createEntity(scene, { type: 'enemy.boss', x: 92 * 32, y: 400 }) as unknown as GangBoss;
    const onDefeated = vi.fn();
    bus.on('boss:defeated', onDefeated);

    boss.startCliffFall(1);
    expect(boss.fallingOffCliff).toBe(true);
    expect(boss.body.checkCollision.none).toBe(true);
    expect(boss.body.setAllowGravity).toHaveBeenCalledWith(true);

    // Simulate falling past the bottom of the level
    boss.y = 600;
    (boss as any).tick(2000, 16);
    expect(boss.alive).toBe(false);
    expect(boss.hp).toBe(0);
    expect(onDefeated).toHaveBeenCalledOnce();
    expect(onDefeated).toHaveBeenCalledWith({ points: 1000, x: 92 * 32, y: 600 });
  });
});
