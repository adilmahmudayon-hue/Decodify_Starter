import Phaser from 'phaser';
import { refreshNpcDialogue } from '@/ai/dialogue';
import { DEPTH, GAME, SCENES } from '@/config/game';
import { TUNING } from '@/config/physics';
import { resolveTheme } from '@/config/theme';
import { createBackground } from '@/core/background';
import { bus } from '@/core/EventBus';
import {
  AUDIO,
  applyMute,
  levelMusicKey,
  playLevelMusic,
  playSfx,
  stopLevelMusic,
  toggleMute,
} from '@/core/sfx';
import { TEX } from '@/core/textures';
import { createPlayer } from '@/content/player';
import type { Checkpoint } from '@/entities/Checkpoint';
import type { Coin } from '@/entities/Coin';
import type { Enemy } from '@/entities/Enemy';
import type { MovingPlatform } from '@/entities/MovingPlatform';
import type { Npc } from '@/entities/Npc';
import type { Player } from '@/entities/Player';
import type { Spring } from '@/entities/Spring';
import { getLevel, nextLevel } from '@/levels/worlds';
import { gameState } from '@/systems/GameState';
import { input } from '@/systems/InputManager';
import { LevelManager } from '@/systems/LevelManager';
import { save } from '@/systems/SaveManager';
import { TuningPanel } from '@/ui/TuningPanel';
import { hasCrossedFinishLine } from '@/utils/math';
import type { LevelDef, RunResult } from '@/types';

export interface WorldGroups {
  coins: Phaser.Physics.Arcade.Group;
  checkpoints: Phaser.Physics.Arcade.StaticGroup;
  enemies: Phaser.Physics.Arcade.Group;
  npcs: Phaser.Physics.Arcade.StaticGroup;
  springs: Phaser.Physics.Arcade.StaticGroup;
  hazards: Phaser.Physics.Arcade.StaticGroup;
  platforms: Phaser.Physics.Arcade.Group;
}

interface GameSceneData {
  levelId?: string;
}

/**
 * The level scene: builds the world, owns the player, and resolves every
 * interaction (collect, stomp, hurt, bounce, finish).
 *
 * Deliberately flat — you can read it top to bottom. Systems live in
 * `src/systems` so this file stays about *rules*, not plumbing.
 */
export class GameScene extends Phaser.Scene {
  groups!: WorldGroups;
  level!: LevelManager;
  player!: Player;
  levelDef!: LevelDef;

  private finished = false;
  private dying = false;
  private sceneAlive = true;
  private lastDashRatio = -1;
  private tuning?: TuningPanel;
  /** Last-seen platform positions, so we can compute their per-frame motion. */
  private platformPrev = new Map<MovingPlatform, { x: number; y: number }>();

  constructor() {
    super(SCENES.GAME);
  }

  create(data: GameSceneData): void {
    const levelId = data.levelId ?? gameState.currentLevelId;
    const def = getLevel(levelId);
    if (!def) {
      this.scene.start(SCENES.LEVEL_SELECT);
      return;
    }

    this.levelDef = def;
    this.finished = false;
    this.dying = false;
    this.sceneAlive = true;
    this.lastDashRatio = -1;
    this.platformPrev.clear();
    const gainedBonusHeart = gameState.startLevel(def.id);
    input.clearTransient();

    applyMute(this);
    playLevelMusic(this, levelMusicKey(def.id));

    this.physics.world.gravity.y = TUNING.gravity;

    const theme = resolveTheme(def.theme);
    createBackground(this, theme, (def.map[0]?.length ?? 0) * GAME.TILE_SIZE);

    this.groups = {
      coins: this.physics.add.group({ allowGravity: false }),
      checkpoints: this.physics.add.staticGroup(),
      enemies: this.physics.add.group(),
      npcs: this.physics.add.staticGroup(),
      springs: this.physics.add.staticGroup(),
      hazards: this.physics.add.staticGroup(),
      platforms: this.physics.add.group({ allowGravity: false }),
    };

    this.level = new LevelManager(this, def);
    this.level.build();
    this.drawFinishLineMarker();

    const savedCheckpoint = gameState.getCheckpoint(def.id);
    const spawn = savedCheckpoint ?? this.level.tileToWorld(def.playerStart.x, def.playerStart.y);
    this.player = createPlayer(this, spawn.x, spawn.y);
    this.player.body.setVelocity(0, 0);
    this.player.setOutfit(this.outfitForLevel(def));
    this.player.setSwimMode(def.theme === 'ocean');

    this.setupCamera();
    this.setupCollisions();

    // HUD is a parallel scene so it never scrolls or fades with the camera.
    this.scene.launch(SCENES.HUD, { levelId: def.id });
    this.scene.bringToTop(SCENES.HUD);

    bus.emit('level:started', {
      levelId: def.id,
      name: def.name,
      hint: def.hint,
      lives: gameState.lives,
      coins: gameState.coins,
      score: gameState.score,
    });

    if (gainedBonusHeart) {
      this.time.delayedCall(650, () => {
        bus.emit('toast', { text: '+1 Bonus ♥ Earned from Previous Level!' });
        this.burst(this.player.x, this.player.y - 16, 0xff5c8d, 10);
      });
    }

    this.bindKeys();

    // Non-blocking AI dialogue refresh (falls back silently to authored JSON lines).
    void this.requestDynamicNpcDialogue();

    this.events.once('shutdown', () => {
      this.sceneAlive = false;
      this.cameras?.main?.off(Phaser.Cameras.Scene2D.Events.FADE_OUT_COMPLETE);
      this.scene.stop(SCENES.HUD);
      this.tuning?.destroy();
      this.tuning = undefined;
    });
  }

  override update(time: number, delta: number): void {
    if (!this.level || !this.player) return;

    // Live-tunable gravity.
    this.physics.world.gravity.y = TUNING.gravity;

    if (this.finished || this.dying) return;

    this.player.update(time, delta);
    this.carryRiders();
    this.checkCrossedCheckpoints();

    // Subtle landing & dash juice bursts + HUD dash meter sync
    if (this.player.consumeJustLanded()) {
      this.burst(this.player.x, this.player.body.bottom, 0xe8e4ff, 4);
    }
    if (this.player.consumeJustDashed()) {
      this.burst(this.player.x, this.player.y, 0x5ef2ff, 8);
      this.cameras.main.shake(50, 0.0025);
    }
    const dashRatio = Math.round(this.player.getDashReadyRatio(time) * 20) / 20;
    if (dashRatio !== this.lastDashRatio) {
      this.lastDashRatio = dashRatio;
      bus.emit('dash:changed', { readyRatio: dashRatio });
    }

    // Crossing the level's vertical finish line completes the stage immediately.
    if (this.level.goal && hasCrossedFinishLine(this.player.x, this.level.goal.x)) {
      this.completeLevel();
      return;
    }

    if (this.player.y > this.level.heightPx + 120) this.killPlayer('fall');
  }

  /* ------------------------------------------------------------- setup */

  private setupCamera(): void {
    const cam = this.cameras.main;
    const viewH = this.scale.height || GAME.HEIGHT;
    cam.setBounds(0, 0, this.level.widthPx, Math.max(this.level.heightPx, viewH));
    cam.startFollow(this.player, true, 0.14, 0.14);
    cam.setDeadzone(150, 90);
    cam.fadeIn(240, 12, 10, 28);
  }

  private setupCollisions(): void {
    this.physics.add.collider(this.player, this.level.solids);
    // One-way platforms are skipped while the player holds Down to drop through.
    this.physics.add.collider(
      this.player,
      this.level.oneways,
      undefined,
      () => !this.player.isDropping(this.time.now),
    );
    this.physics.add.collider(this.player, this.groups.platforms);

    this.physics.add.collider(this.groups.enemies, this.level.solids);
    this.physics.add.collider(this.groups.enemies, this.level.oneways);
    this.physics.add.collider(this.groups.enemies, this.groups.platforms);
    this.physics.add.collider(this.groups.enemies, this.groups.enemies);

    this.physics.add.overlap(this.player, this.groups.coins, (_p, object) => {
      this.handleCoin(object as Coin);
    });

    this.physics.add.overlap(this.player, this.groups.checkpoints, (_p, object) => {
      this.handleCheckpoint(object as Checkpoint);
    });

    this.physics.add.overlap(this.player, this.groups.enemies, (_p, object) => {
      this.handleEnemy(object as Enemy);
    });

    this.physics.add.overlap(this.player, this.groups.hazards, () => {
      this.killPlayer('hazard');
    });

    this.physics.add.overlap(this.player, this.groups.springs, (_p, object) => {
      this.handleSpring(object as Spring);
    });

    this.physics.add.overlap(this.player, this.groups.npcs, (_p, object) => {
      (object as Npc).talk(this.time.now);
    });

    if (this.level.goal) {
      this.physics.add.overlap(this.player, this.level.goal, () => {
        this.completeLevel();
      });
    }
  }

  private bindKeys(): void {
    this.input.keyboard?.on('keydown-ESC', () => this.pauseGame());
    this.input.keyboard?.on('keydown-P', () => this.pauseGame());
    this.input.keyboard?.on('keydown-R', () => {
      if (!this.finished) {
        gameState.clearCheckpoint();
        this.scene.restart({ levelId: this.levelDef.id });
      }
    });
    this.input.keyboard?.on('keydown-BACKTICK', () => {
      if (!this.tuning) this.tuning = new TuningPanel(this);
      this.tuning.toggle();
    });
    this.input.keyboard?.on('keydown-M', () => {
      const muted = toggleMute(this);
      bus.emit('toast', { text: muted ? 'Audio Muted (M)' : 'Audio Unmuted (M)' });
    });
  }

  /* ------------------------------------------------------- interaction */

  private handleCoin(coin: Coin): void {
    if (!coin.collect()) return;
    gameState.addCoin();
    this.burst(coin.x, coin.y, 0xffd166, 6);
  }

  private handleCheckpoint(checkpoint: Checkpoint): void {
    if (!checkpoint.activate()) return;
    gameState.setCheckpoint(this.levelDef.id, checkpoint.respawnX, checkpoint.respawnY);
    this.burst(checkpoint.x, checkpoint.y - 26, 0x4ef2b8, 10);
    bus.emit('toast', { text: 'Checkpoint!' });
  }

  /** Also trigger checkpoints if the player jumps over them onto the new cliff. */
  private checkCrossedCheckpoints(): void {
    for (const child of this.groups.checkpoints.getChildren()) {
      const cp = child as Checkpoint;
      if (cp.activated) continue;
      if (this.player.x >= cp.x && Math.abs(this.player.y - cp.y) <= 220) {
        this.handleCheckpoint(cp);
      }
    }
  }

  private handleEnemy(enemy: Enemy): void {
    if (!enemy.alive || this.finished || this.dying) return;

    const player = this.player;
    const minStompVy = player.swimMode ? 10 : 40;
    const stompMargin = player.swimMode ? 22 : 18;
    const stomping = player.body.velocity.y > minStompVy && player.body.bottom <= enemy.body.top + stompMargin;

    if (stomping) {
      player.bounce(player.swimMode ? 240 : undefined);
      playSfx(this, AUDIO.stomp);
      const defeated = enemy.onStomp(player.x, this.time.now);
      if (defeated) {
        gameState.addScore(enemy.points);
        this.burst(enemy.x, enemy.y, 0x9a6cff, 8);
        this.cameras.main.shake(75, 0.004);
      } else {
        this.burst(enemy.x, enemy.y - 12, 0xff5c5c, 6);
        this.cameras.main.shake(95, 0.0055);
      }
      return;
    }

    if (this.hurtPlayer(enemy.x)) {
      enemy.onHitPlayer();
    }
  }

  /** Shared damage handler for enemies and sweeping hazards (respects invulnerability). */
  hurtPlayer(fromX: number): boolean {
    if (!this.player.hurt(fromX, this.time.now)) return false;
    playSfx(this, AUDIO.hit);
    this.burst(this.player.x, this.player.y, 0xff6b6b, 6);
    this.cameras.main.shake(110, 0.006);
    if (!gameState.loseLife()) this.gameOver();
    return true;
  }

  private outfitForLevel(def: LevelDef): string {
    if (def.theme === 'ocean' || def.id === '1-3') return TEX.heroDiver;
    if (def.theme === 'gtasunset' || def.id === '1-4') return TEX.heroStreet;
    if (def.theme === 'dusk' || def.id === '1-2') return TEX.heroDusk;
    return TEX.hero;
  }

  private async requestDynamicNpcDialogue(): Promise<void> {
    const expectedLevelId = this.levelDef.id;
    const npcs = this.groups.npcs.getChildren() as Npc[];
    await refreshNpcDialogue(
      npcs,
      {
        levelId: expectedLevelId,
        levelName: this.levelDef.name,
        theme: this.levelDef.theme ?? 'meadow',
        lives: gameState.lives,
        coins: gameState.coins,
        score: gameState.score,
      },
      { isStillActive: () => this.sceneAlive && this.levelDef?.id === expectedLevelId },
    );
  }

  private handleSpring(spring: Spring): void {
    const player = this.player;
    // Only launch when not already travelling upward: avoids re-triggering.
    if (player.body.velocity.y < -50 || !spring.canTrigger()) return;
    spring.trigger();
    player.springBounce();
    this.burst(spring.x, spring.y - 8, 0xff8ba5, 6);
  }

  /* ------------------------------------------------------------- state */

  private killPlayer(reason: 'fall' | 'hazard' = 'hazard'): void {
    if (this.dying || this.finished) return;
    this.dying = true;

    this.player.kill();
    const alive = gameState.loseLife();
    if (alive) {
      playSfx(this, reason === 'fall' ? AUDIO.fall : AUDIO.hit);
    }
    this.cameras.main.shake(140, 0.009);

    this.time.delayedCall(780, () => {
      if (alive) this.scene.restart({ levelId: this.levelDef.id });
      else this.gameOver();
    });
  }

  private gameOver(): void {
    if (this.finished) return;
    this.finished = true;
    input.clearTransient();
    stopLevelMusic();
    playSfx(this, AUDIO.gameover, { cooldownMs: 1200 });

    this.cameras.main.fadeEffect.reset();
    this.cameras.main.fadeOut(240, 12, 10, 28);
    this.time.delayedCall(250, () => {
      this.finishRun('gameover');
    });
  }

  private completeLevel(): void {
    if (this.finished || this.dying) return;
    this.finished = true;
    input.clearTransient();

    stopLevelMusic();
    playSfx(this, AUDIO.win, { cooldownMs: 1200 });

    // Let the hero glide smoothly through the flag without hitting an invisible wall.
    this.player.body.setVelocityX(145);
    if (this.player.swimMode) {
      this.player.body.setVelocityY(0);
    }

    gameState.markLevelComplete();

    save.recordBest(this.levelDef.id, {
      coins: gameState.levelCoins,
      score: gameState.score,
    });

    const next = nextLevel(this.levelDef.id);
    if (next) save.unlock(next.id);

    bus.emit('level:complete', {
      levelId: this.levelDef.id,
      coins: gameState.levelCoins,
      score: gameState.score,
      lives: gameState.lives,
    });

    this.burst(this.player.x, this.player.y - 24, 0x7ef2d0, 18);
    this.cameras.main.shake(110, 0.004);
    this.cameras.main.flash(140, 255, 255, 255);

    this.time.delayedCall(260, () => {
      this.cameras.main.fadeEffect.reset();
      this.cameras.main.fadeOut(240, 12, 10, 28);
      this.time.delayedCall(250, () => {
        this.finishRun('complete');
      });
    });
  }

  private finishRun(outcome: RunResult['outcome']): void {
    const result: RunResult = {
      outcome,
      levelId: this.levelDef.id,
      coins: gameState.coins,
      score: gameState.score,
      lives: outcome === 'gameover' ? 0 : gameState.lives,
    };

    this.scene.stop(SCENES.HUD);
    this.scene.start(SCENES.RESULT, result);
  }

  private pauseGame(): void {
    if (this.finished || this.dying) return;
    this.scene.pause();
    this.scene.launch(SCENES.PAUSE, { levelId: this.levelDef.id });
  }

  /* -------------------------------------------------------- platform ride */

  /**
   * Carry whoever stands on a moving platform by its per-frame motion.
   *
   * We cannot use `platform.body.deltaX()` here: Arcade resets its delta after
   * the physics step, so by the time the scene's `update` runs it is always 0.
   * Instead we remember where each platform was last frame and move the rider
   * by the difference.
   */
  private carryRiders(): void {
    const body = this.player.body;
    const seen = new Set<MovingPlatform>();

    for (const child of this.groups.platforms.getChildren()) {
      const platform = child as MovingPlatform;
      const platformBody = platform.body;
      if (!platformBody || !platformBody.enable) continue;

      seen.add(platform);
      const prev = this.platformPrev.get(platform);
      const dx = prev ? platform.x - prev.x : 0;
      const dy = prev ? platform.y - prev.y : 0;
      this.platformPrev.set(platform, { x: platform.x, y: platform.y });
      if (dx === 0 && dy === 0) continue;

      if (!body.blocked.down) continue;
      if (Math.abs(body.bottom - platformBody.top) > 8) continue;
      if (body.right <= platformBody.left || body.left >= platformBody.right) continue;

      this.player.x += dx;
      this.player.y += dy;
    }

    for (const platform of this.platformPrev.keys()) {
      if (!seen.has(platform)) this.platformPrev.delete(platform);
    }
  }

  /* ------------------------------------------------------------ effects */

  /** Draw a subtle vertical dashed finish-line guide above the goal marker. */
  private drawFinishLineMarker(): void {
    const goal = this.level.goal;
    if (!goal) return;
    const g = this.add.graphics().setDepth(DEPTH.items - 1);
    for (let y = 16; y < goal.y - 96; y += 20) {
      g.fillStyle(0xffffff, 0.22);
      g.fillRect(goal.x - 2, y, 4, 10);
      g.fillStyle(0xffd84d, 0.25);
      g.fillRect(goal.x - 2, y + 10, 4, 6);
    }
  }

  private burst(x: number, y: number, tint: number, quantity: number): void {
    const emitter = this.add.particles(x, y, TEX.particle, {
      speed: { min: 60, max: 190 },
      angle: { min: 200, max: 340 },
      lifespan: 420,
      gravityY: 520,
      scale: { start: 0.9, end: 0 },
      alpha: { start: 1, end: 0 },
      tint,
      emitting: false,
    });
    emitter.setDepth(DEPTH.effects);
    emitter.explode(quantity);
    this.time.delayedCall(700, () => emitter.destroy());
  }
}
