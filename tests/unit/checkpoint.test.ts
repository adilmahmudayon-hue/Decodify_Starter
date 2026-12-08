import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('phaser', () => {
  class MockImage {
    scene: any;
    x: number;
    y: number;
    textureKey: string;
    constructor(scene: any, x: number, y: number, texture: string) {
      this.scene = scene;
      this.x = x;
      this.y = y;
      this.textureKey = texture;
    }
    setOrigin = vi.fn().mockReturnThis();
    setDepth = vi.fn().mockReturnThis();
    setTexture = vi.fn((key: string) => {
      this.textureKey = key;
      return this;
    });
  }

  return {
    default: {
      Physics: {
        Arcade: {
          Sprite: MockImage,
          Image: MockImage,
        },
      },
    },
  };
});

import '@/content/index';
import { createEntity, hasEntity } from '@/core/Registry';
import { TEX } from '@/core/textures';
import { Checkpoint } from '@/entities/Checkpoint';
import { gameState } from '@/systems/GameState';
import type { GameScene } from '@/scenes/GameScene';

function makeMockScene(levelId = '1-1'): GameScene {
  return {
    levelDef: { id: levelId },
    add: { existing: vi.fn() },
    physics: { add: { existing: vi.fn() } },
    groups: { checkpoints: { add: vi.fn() } },
    tweens: { add: vi.fn() },
  } as unknown as GameScene;
}

describe('checkpoint activation and respawn persistence', () => {
  beforeEach(() => {
    gameState.reset();
  });

  it('persists checkpoint respawn coordinates across deaths in the same level', () => {
    gameState.startRun('1-1');
    expect(gameState.getCheckpoint('1-1')).toBeNull();

    // Reach Cliff 2 checkpoint
    gameState.setCheckpoint('1-1', 816, 456);
    expect(gameState.getCheckpoint('1-1')).toEqual({ x: 816, y: 456 });

    // Lose a life and restart same level (as GameScene does on death)
    expect(gameState.loseLife()).toBe(true);
    gameState.startLevel('1-1');
    expect(gameState.getCheckpoint('1-1')).toEqual({ x: 816, y: 456 });

    // Reach Cliff 3 checkpoint further right
    gameState.setCheckpoint('1-1', 1456, 456);
    expect(gameState.getCheckpoint('1-1')).toEqual({ x: 1456, y: 456 });

    // Backtracking past an earlier checkpoint does not overwrite the further one
    gameState.setCheckpoint('1-1', 816, 456);
    expect(gameState.getCheckpoint('1-1')).toEqual({ x: 1456, y: 456 });
  });

  it('clears checkpoint when switching levels, manually restarting, or starting a fresh run', () => {
    gameState.startRun('1-1');
    gameState.setCheckpoint('1-1', 816, 456);

    // Manual restart (R key)
    gameState.clearCheckpoint();
    expect(gameState.getCheckpoint('1-1')).toBeNull();

    // Switching to another level clears previous level checkpoint
    gameState.setCheckpoint('1-1', 816, 456);
    gameState.startLevel('1-2');
    expect(gameState.getCheckpoint('1-1')).toBeNull();
    expect(gameState.getCheckpoint('1-2')).toBeNull();

    // Fresh run clears checkpoint
    gameState.setCheckpoint('1-2', 944, 456);
    gameState.startRun('1-2');
    expect(gameState.getCheckpoint('1-2')).toBeNull();
  });

  it('registers checkpoint entity and activates once with lit texture', () => {
    expect(hasEntity('checkpoint')).toBe(true);
    gameState.startRun('1-1');

    const scene = makeMockScene('1-1');
    const cp = createEntity(scene, { type: 'checkpoint', x: 816, y: 464 }) as unknown as Checkpoint;
    expect(cp).toBeInstanceOf(Checkpoint);
    expect(cp.activated).toBe(false);
    expect(scene.groups.checkpoints.add).toHaveBeenCalledWith(cp);

    expect(cp.activate()).toBe(true);
    expect(cp.activated).toBe(true);
    expect(cp.setTexture).toHaveBeenCalledWith(TEX.checkpointOn);

    // Second activation is a no-op
    expect(cp.activate()).toBe(false);
  });
});
