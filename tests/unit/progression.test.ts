import { beforeEach, describe, expect, it, vi } from 'vitest';
import { bus } from '@/core/EventBus';
import {
  BONUS_HEART_COIN_THRESHOLD,
  MAX_LIVES,
  gameState,
} from '@/systems/GameState';
import { hasCrossedFinishLine } from '@/utils/math';

describe('coin-threshold next-level bonus heart', () => {
  beforeEach(() => {
    bus.clear();
    gameState.reset();
  });

  it('does not grant a bonus heart if fewer than threshold coins are collected', () => {
    gameState.startRun('1-1');
    for (let i = 0; i < BONUS_HEART_COIN_THRESHOLD - 1; i++) {
      gameState.addCoin();
    }
    expect(gameState.bonusHeartEarned).toBe(false);

    gameState.markLevelComplete();
    const awarded = gameState.startLevel('1-2');
    expect(awarded).toBe(false);
    expect(gameState.lives).toBe(3);
  });

  it('awards +1 bonus heart on next level once coin threshold is reached and emits toast', () => {
    const toasts: string[] = [];
    bus.on('toast', ({ text }) => toasts.push(text));

    gameState.startRun('1-1');
    for (let i = 0; i < BONUS_HEART_COIN_THRESHOLD; i++) {
      gameState.addCoin();
    }

    expect(gameState.bonusHeartEarned).toBe(true);
    expect(toasts.length).toBe(1);

    // Extra coins in same level do not spam toast
    gameState.addCoin();
    expect(toasts.length).toBe(1);

    gameState.markLevelComplete();
    const awarded = gameState.startLevel('1-2');
    expect(awarded).toBe(true);
    expect(gameState.lives).toBe(4);
    expect(gameState.bonusHeartEarned).toBe(false);
    expect(gameState.pendingBonusHeart).toBe(false);
  });

  it('caps bonus hearts safely at MAX_LIVES', () => {
    gameState.startRun('1-1');
    gameState.lives = MAX_LIVES;

    for (let i = 0; i < BONUS_HEART_COIN_THRESHOLD; i++) {
      gameState.addCoin();
    }
    gameState.markLevelComplete();
    const awarded = gameState.startLevel('1-2');
    expect(awarded).toBe(false);
    expect(gameState.lives).toBe(MAX_LIVES);
  });

  it('resets earned bonus heart on manual restart and full run reset', () => {
    gameState.startRun('1-1');
    for (let i = 0; i < BONUS_HEART_COIN_THRESHOLD; i++) {
      gameState.addCoin();
    }
    expect(gameState.bonusHeartEarned).toBe(true);

    // Manual restart (R)
    gameState.clearCheckpoint();
    expect(gameState.bonusHeartEarned).toBe(false);

    // Full run reset clears pending bonus heart too
    for (let i = 0; i < BONUS_HEART_COIN_THRESHOLD; i++) {
      gameState.addCoin();
    }
    gameState.markLevelComplete();
    expect(gameState.pendingBonusHeart).toBe(true);

    gameState.startRun('1-1');
    expect(gameState.pendingBonusHeart).toBe(false);
    expect(gameState.lives).toBe(3);
  });
});

describe('finish-line completion condition', () => {
  it('completes as soon as player X reaches or crosses the finish line X', () => {
    const finishX = 1968;
    expect(hasCrossedFinishLine(1900, finishX)).toBe(false);
    expect(hasCrossedFinishLine(1967.9, finishX)).toBe(false);
    expect(hasCrossedFinishLine(1968, finishX)).toBe(true);
    expect(hasCrossedFinishLine(2010, finishX)).toBe(true);
  });
});
