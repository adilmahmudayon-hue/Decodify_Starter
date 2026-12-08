import Phaser from 'phaser';
import { DEPTH } from '@/config/game';
import { TUNING } from '@/config/physics';
import { input } from '@/systems/InputManager';
import { approach } from '@/utils/math';
import type { PlayerSpec } from '@/content/player';

export const PLAYER_ANIM = {
  idle: 'player-idle',
  run: 'player-run',
  jump: 'player-jump',
  fall: 'player-fall',
  hurt: 'player-hurt',
} as const;

/**
 * The reference character controller.
 *
 * The feel comes from four things working together:
 *   1. acceleration toward a target speed (not instant velocity)
 *   2. a variable-height jump (release early to cut the jump)
 *   3. coyote time (jump shortly after leaving a ledge)
 *   4. a jump buffer (press slightly before landing)
 *
 * All numbers live in src/config/physics.ts and are live-editable with `~`.
 *
 * Want your own hero? Subclass this in src/content/player.ts and override
 * `update()` — see docs/EXTENDING.md.
 */
export class Player extends Phaser.Physics.Arcade.Sprite {
  declare body: Phaser.Physics.Arcade.Body;

  readonly spec: PlayerSpec;
  dead = false;
  swimMode = false;

  private coyote = 0;
  private buffer = 0;
  private jumpCutDone = true;
  private invulnUntil = 0;
  private dropUntil = 0;
  private facing = 1;
  private animPrefix = 'player';
  private wasGrounded = false;
  private justLanded = false;
  private justDashed = false;
  private dashReadyAt = 0;
  private dashUntil = 0;

  readonly dashCooldownMs = 900;
  readonly dashDurationMs = 140;
  readonly dashSpeed = 520;

  constructor(scene: Phaser.Scene, x: number, y: number, spec: PlayerSpec) {
    super(scene, x, y, spec.texture, spec.anims.idle[0] ?? 0);
    this.spec = spec;

    scene.add.existing(this);
    scene.physics.add.existing(this);

    this.setDepth(DEPTH.player);
    this.body.setSize(spec.body.width, spec.body.height);
    this.body.setOffset(spec.body.offsetX, spec.body.offsetY);
    this.body.setCollideWorldBounds(false);
    this.play(PLAYER_ANIM.idle);
  }

  /** Facing direction: 1 = right, -1 = left. */
  get direction(): number {
    return this.facing;
  }

  isInvulnerable(time: number): boolean {
    return time < this.invulnUntil;
  }

  /** True while the player is dropping through one-way platforms. */
  isDropping(time: number): boolean {
    return time < this.dropUntil;
  }

  /** 1 when dash is ready, 0..1 while recharging. */
  getDashReadyRatio(time: number): number {
    if (time >= this.dashReadyAt) return 1;
    const remaining = this.dashReadyAt - time;
    return Math.max(0, Math.min(1, 1 - remaining / this.dashCooldownMs));
  }

  consumeJustLanded(): boolean {
    if (!this.justLanded) return false;
    this.justLanded = false;
    return true;
  }

  consumeJustDashed(): boolean {
    if (!this.justDashed) return false;
    this.justDashed = false;
    return true;
  }

  /** Switch the hero's visual outfit strip without altering the 8-frame contract or hitbox. */
  setOutfit(textureKey: string): void {
    const prefix = textureKey === this.spec.texture ? 'player' : textureKey;
    if (!this.scene.anims?.exists(`${prefix}-idle`)) return;
    this.animPrefix = prefix;
    this.setTexture(textureKey, this.spec.anims.idle[0] ?? 0);
    this.play(`${this.animPrefix}-idle`, true);
  }

  private animKey(state: keyof typeof PLAYER_ANIM): string {
    return `${this.animPrefix}-${state}`;
  }

  /** Toggle smooth underwater swimming traversal (used in ocean levels like 1-3). */
  setSwimMode(enabled: boolean): void {
    this.swimMode = enabled;
    this.body.setAllowGravity(!enabled);
    if (!enabled) this.setAngle(0);
  }

  override update(time: number, delta: number): void {
    if (this.dead) return;

    const dt = Math.min(delta, 40) / 1000;
    if (this.swimMode) {
      this.updateSwim(time, dt);
      return;
    }

    const onGround = this.body.blocked.down;
    if (onGround && !this.wasGrounded) {
      this.justLanded = true;
    }
    this.wasGrounded = onGround;

    // --- quick dash (Shift / K / X) -------------------------------------
    if (input.consumeDash() && time >= this.dashReadyAt) {
      this.dashReadyAt = time + this.dashCooldownMs;
      this.dashUntil = time + this.dashDurationMs;
      this.justDashed = true;
      this.body.setVelocity(this.facing * this.dashSpeed, 0);
    }

    if (time < this.dashUntil) {
      this.body.setMaxVelocity(this.dashSpeed, TUNING.maxFall);
      this.body.setVelocity(this.facing * this.dashSpeed, 0);
      this.play(this.animKey('run'), true);
      this.setAlpha(this.isInvulnerable(time) ? 0.45 + 0.25 * Math.sin(time / 55) : 1);
      return;
    }

    // Terminal velocity is enforced here so the tuning panel can change it.
    this.body.setMaxVelocity(TUNING.maxRun * 2.2, TUNING.maxFall);

    // --- coyote time + jump buffer -------------------------------------
    this.coyote = onGround ? TUNING.coyoteMs : Math.max(0, this.coyote - delta);
    if (input.consumeJump()) this.buffer = TUNING.jumpBufferMs;
    else this.buffer = Math.max(0, this.buffer - delta);

    // --- drop through one-way platforms ---------------------------------
    // Holding down while grounded ignores one-way platforms for a moment,
    // long enough to fall clear of the platform's top face.
    if (input.down && onGround) this.dropUntil = time + 220;

    // --- horizontal movement -------------------------------------------
    const dir = (input.right ? 1 : 0) - (input.left ? 1 : 0);
    const target = dir * TUNING.maxRun;
    const accel = onGround ? (dir !== 0 ? TUNING.runAccel : TUNING.runDecel) : TUNING.airAccel;
    this.body.setVelocityX(approach(this.body.velocity.x, target, accel * dt));

    if (dir !== 0) {
      this.facing = dir;
      this.setFlipX(dir < 0);
    }

    // --- jump ------------------------------------------------------------
    // A grounded jump wins. If there is no coyote time left, the subclass gets
    // a chance to spend the press on an air jump instead.
    if (this.buffer > 0) {
      if (this.coyote > 0) {
        this.body.setVelocityY(-TUNING.jumpVelocity);
        this.buffer = 0;
        this.coyote = 0;
        this.jumpCutDone = false;
      } else if (this.tryAirJump()) {
        this.buffer = 0;
        this.jumpCutDone = false;
      }
    }

    // Release early => shorter hop. Only cut once per jump.
    if (!input.jumpHeld && !this.jumpCutDone && this.body.velocity.y < 0) {
      this.body.setVelocityY(this.body.velocity.y * TUNING.jumpCut);
      this.jumpCutDone = true;
    }

    // --- animation -------------------------------------------------------
    const vx = Math.abs(this.body.velocity.x);
    if (!onGround) {
      this.play(this.body.velocity.y < 0 ? this.animKey('jump') : this.animKey('fall'), true);
    } else if (vx > 18) {
      this.play(this.animKey('run'), true);
    } else {
      this.play(this.animKey('idle'), true);
    }

    // --- invulnerability blink -------------------------------------------
    this.setAlpha(this.isInvulnerable(time) ? 0.45 + 0.25 * Math.sin(time / 55) : 1);
  }

  /** Smooth 2D underwater swim movement (no ground-walk / hop physics). */
  private updateSwim(time: number, dt: number): void {
    // Discard buffered ground jumps so they never leak.
    input.consumeJump();

    this.body.setAllowGravity(false);
    this.body.setMaxVelocity(240, 240);

    const dirX = (input.right ? 1 : 0) - (input.left ? 1 : 0);
    const dirY = (input.down ? 1 : 0) - (input.jumpHeld ? 1 : 0);

    if (input.consumeDash() && time >= this.dashReadyAt) {
      this.dashReadyAt = time + this.dashCooldownMs;
      this.dashUntil = time + this.dashDurationMs;
      this.justDashed = true;
    }

    if (time < this.dashUntil) {
      this.body.setMaxVelocity(390, 240);
      this.body.setVelocityX((dirX || this.facing) * 390);
      this.play(this.animKey('run'), true);
      this.setAlpha(this.isInvulnerable(time) ? 0.45 + 0.25 * Math.sin(time / 55) : 1);
      return;
    }

    if (input.down) this.dropUntil = time + 220;

    const targetVx = dirX * 210;
    const accelX = dirX !== 0 ? 860 : 480;
    this.body.setVelocityX(approach(this.body.velocity.x, targetVx, accelX * dt));

    // Gentle neutral buoyancy drift when no vertical input is held
    const targetVy = dirY < 0 ? -195 : dirY > 0 ? 190 : 18;
    const accelY = dirY !== 0 ? 820 : 420;
    this.body.setVelocityY(approach(this.body.velocity.y, targetVy, accelY * dt));

    // Keep swimmer inside the water surface
    if (this.y < 18 && this.body.velocity.y < 0) {
      this.y = 18;
      this.body.setVelocityY(0);
    }

    if (dirX !== 0) {
      this.facing = dirX;
      this.setFlipX(dirX < 0);
    }

    // Subtle swimming body tilt + fluid stroke animation
    const targetAngle = dirX * 14 + (dirY < 0 ? -8 * this.facing : dirY > 0 ? 10 * this.facing : 0);
    this.setAngle(approach(this.angle, targetAngle, 140 * dt));

    const speed = Math.hypot(this.body.velocity.x, this.body.velocity.y);
    if (speed > 45) {
      this.play(this.animKey('run'), true);
    } else {
      this.play(this.animKey('jump'), true);
    }

    this.setAlpha(this.isInvulnerable(time) ? 0.45 + 0.25 * Math.sin(time / 55) : 1);
  }

  /** A stomp bounce. Refills the jump so chaining feels good. */
  bounce(strength = TUNING.stompBounce): void {
    this.body.setVelocityY(-strength);
    this.jumpCutDone = true;
  }

  /**
   * Extension hook for extra air jumps.
   *
   * The default does nothing. Override it in a `Player` subclass, apply your
   * own upward velocity, and return `true` when you have handled the press.
   * See docs/CHALLENGES.md, challenge 8.
   */
  protected tryAirJump(): boolean {
    return false;
  }

  springBounce(): void {
    this.body.setVelocityY(-TUNING.springVelocity);
    this.jumpCutDone = false;
  }

  /**
   * Take a hit. Returns false when still invulnerable (nothing happened).
   */
  hurt(fromX: number, time: number): boolean {
    if (this.dead || this.isInvulnerable(time)) return false;

    this.invulnUntil = time + TUNING.invulnMs;
    const away = this.x < fromX ? -1 : 1;
    this.body.setVelocity(away * TUNING.knockbackX, -TUNING.knockbackY);
    this.play(this.animKey('hurt'), true);

    this.setTint(0xff8a8a);
    this.scene.time.delayedCall(150, () => this.clearTint());
    return true;
  }

  /** Death animation. The scene decides when to restart. */
  kill(): void {
    if (this.dead) return;
    this.dead = true;
    this.body.checkCollision.none = true;
    this.body.setVelocity(0, -260);
    this.body.setAllowGravity(true);
    this.play(this.animKey('hurt'), true);
    this.setTint(0xff6b6b);
    this.scene.tweens.add({
      targets: this,
      alpha: 0,
      y: this.y - 48,
      duration: 550,
      delay: 120,
    });
  }
}
