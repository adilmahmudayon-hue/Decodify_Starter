import { bus } from '@/core/EventBus';

/**
 * Run state that must survive a scene restart: lives, coins, score.
 *
 * Kept as a module singleton on purpose — restarting the GameScene (death,
 * retry) should not wipe the run.
 */
export const BONUS_HEART_COIN_THRESHOLD = 10;
export const MAX_LIVES = 5;

export interface CheckpointState {
  levelId: string;
  x: number;
  y: number;
}

class GameState {
  lives = 3;
  /** Coins collected across the whole run (shown in the HUD). */
  coins = 0;
  score = 0;
  /** Coins collected in the current level (saved as the level best). */
  levelCoins = 0;
  currentLevelId = '';
  /** Last activated checkpoint for the current level (survives life loss, cleared on new level / manual restart). */
  checkpoint: CheckpointState | null = null;
  /** True once the player collects at least BONUS_HEART_COIN_THRESHOLD coins in the current level. */
  bonusHeartEarned = false;
  /** Queued when completing a level with `bonusHeartEarned`; awarded upon starting the next level. */
  pendingBonusHeart = false;

  startRun(levelId: string): void {
    this.lives = 3;
    this.coins = 0;
    this.score = 0;
    this.checkpoint = null;
    this.bonusHeartEarned = false;
    this.pendingBonusHeart = false;
    this.currentLevelId = '';
    this.startLevel(levelId);
  }

  /**
   * Entering a new level keeps lives/score, resets per-level counters, and
   * awards any queued bonus heart earned from the previous level's coins.
   * Returns true if a bonus heart was awarded on this transition.
   */
  startLevel(levelId: string): boolean {
    const switchingLevel = this.currentLevelId !== levelId;
    let awardedBonusHeart = false;

    if (switchingLevel) {
      this.checkpoint = null;
      if (this.pendingBonusHeart) {
        this.pendingBonusHeart = false;
        if (this.lives < MAX_LIVES) {
          this.lives += 1;
          awardedBonusHeart = true;
          bus.emit('lives:changed', { lives: this.lives });
        }
      }
    }

    this.currentLevelId = levelId;
    this.levelCoins = 0;
    if (switchingLevel) {
      this.bonusHeartEarned = false;
    }
    return awardedBonusHeart;
  }

  /** Called when a level is completed: queues +1 heart for the next level if threshold was met. */
  markLevelComplete(): void {
    this.pendingBonusHeart = this.bonusHeartEarned;
  }

  setCheckpoint(levelId: string, x: number, y: number): void {
    if (this.checkpoint && this.checkpoint.levelId === levelId && x < this.checkpoint.x) {
      return;
    }
    this.checkpoint = { levelId, x, y };
  }

  getCheckpoint(levelId: string): { x: number; y: number } | null {
    if (this.checkpoint && this.checkpoint.levelId === levelId) {
      return { x: this.checkpoint.x, y: this.checkpoint.y };
    }
    return null;
  }

  clearCheckpoint(): void {
    this.checkpoint = null;
    this.bonusHeartEarned = false;
  }

  addCoin(): void {
    this.coins += 1;
    this.levelCoins += 1;
    this.addScore(10);
    bus.emit('coins:changed', { coins: this.coins });

    if (!this.bonusHeartEarned && this.levelCoins >= BONUS_HEART_COIN_THRESHOLD) {
      this.bonusHeartEarned = true;
      bus.emit('toast', { text: `${BONUS_HEART_COIN_THRESHOLD} Coins! +1 ♥ on Next Level!` });
    }
  }

  addScore(points: number): void {
    this.score += points;
    bus.emit('score:changed', { score: this.score });
  }

  /** Returns true when the player still has lives left. */
  loseLife(): boolean {
    this.lives = Math.max(0, this.lives - 1);
    bus.emit('lives:changed', { lives: this.lives });
    return this.lives > 0;
  }

  reset(): void {
    this.lives = 3;
    this.coins = 0;
    this.score = 0;
    this.levelCoins = 0;
    this.currentLevelId = '';
    this.checkpoint = null;
    this.bonusHeartEarned = false;
    this.pendingBonusHeart = false;
  }
}

export const gameState = new GameState();
