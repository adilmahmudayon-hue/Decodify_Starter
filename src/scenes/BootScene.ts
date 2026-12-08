import Phaser from 'phaser';
import { DEPTH, GAME, SCENES } from '@/config/game';
import {
  TUNING,
  loadTuningOverrides,
  resetTuning,
  saveTuningOverrides,
} from '@/config/physics';
import { resolveTheme } from '@/config/theme';
import { registerAnimations } from '@/core/animations';
import { createBackground } from '@/core/background';
import { SFX_FILES, applyMute, stopLevelMusic } from '@/core/sfx';
import { TEX, createGameTextures } from '@/core/textures';
import { PLAYER_SPEC } from '@/content/player';
import { save } from '@/systems/SaveManager';
import { Button } from '@/ui/Button';

/**
 * Boot: build the generated art and restore tuning, then move on.
 * Nothing is drawn here — this scene exists so the rest of the game can assume
 * textures already exist. Animations are registered at the end of preload, so
 * custom spritesheets have loaded by then.
 */
export class BootScene extends Phaser.Scene {
  constructor() {
    super(SCENES.BOOT);
  }

  create(): void {
    loadTuningOverrides();
    createGameTextures(this);
    this.scene.start(SCENES.PRELOAD);
  }
}

/**
 * Preload: the place to load external files.
 *
 * The starter has none, so this scene is instant. It is still here because
 * every workshop participant eventually adds a sprite, and this is where it
 * goes. See docs/CHARACTERS.md for the full draw → export → load walkthrough.
 */
export class PreloadScene extends Phaser.Scene {
  constructor() {
    super(SCENES.PRELOAD);
  }

  preload(): void {
    const cx = (this.scale.width || GAME.WIDTH) / 2;
    const cy = (this.scale.height || GAME.HEIGHT) / 2;

    this.add
      .text(cx, cy - 22, 'LOADING DECODIFY...', {
        fontFamily: GAME.MONO,
        fontSize: '14px',
        fontStyle: 'bold',
        color: '#ffd84d',
      })
      .setOrigin(0.5);

    this.add
      .rectangle(cx, cy + 8, 220, 10, 0x1a1538, 1)
      .setOrigin(0.5)
      .setStrokeStyle(1, 0x7c6bd6, 0.9);
    const fill = this.add.rectangle(cx - 108, cy + 8, 216, 6, 0x5ef2ff, 1).setOrigin(0, 0.5);
    fill.setScale(0, 1);
    this.load.on('progress', (value: number) => fill.setScale(value, 1));

    // Preload only the lightweight SFX (<1 MB total) so boot is instant on Vercel/web.
    // Larger per-level BGM tracks stream on-demand when entering each level.
    for (const { key, file } of SFX_FILES) {
      this.load.audio(key, {
        url: encodeURI(`audio/${file}`),
        type: 'mp3',
      } as unknown as string);
    }
  }

  create(): void {
    applyMute(this);
    // Pre-instantiate loaded SFX handles so `scene.sound.get(key)` is ready.
    for (const { key } of SFX_FILES) {
      if (this.cache.audio.exists(key) && !this.sound.get(key)) {
        this.sound.add(key);
      }
    }
    // Animations are registered *after* preload, so a custom hero sheet is
    // guaranteed to exist when the animation frames are resolved.
    registerAnimations(this, PLAYER_SPEC);
    this.scene.start(SCENES.TITLE);
  }
}

export class TitleScene extends Phaser.Scene {
  private resetArmed = false;
  private statusToast?: Phaser.GameObjects.Text;
  private modal?: Phaser.GameObjects.Container;

  constructor() {
    super(SCENES.TITLE);
  }

  create(): void {
    stopLevelMusic();
    applyMute(this);
    this.modal = undefined;
    this.resetArmed = false;

    const viewW = this.scale.width || GAME.WIDTH;
    const viewH = this.scale.height || GAME.HEIGHT;
    const centerX = viewW / 2;

    const theme = resolveTheme('pixelstreet');
    createBackground(this, theme, viewW);

    // Title block: crisp layered 16-bit arcade emblem (name strictly preserved)
    const titleY = Math.round(viewH * 0.21);
    this.add
      .text(centerX + 4, titleY + 6, 'DECODIFY', {
        fontFamily: GAME.FONT,
        fontSize: '76px',
        fontStyle: 'bold',
        color: '#e84a7f',
        stroke: '#18122b',
        strokeThickness: 12,
      })
      .setOrigin(0.5);

    this.add
      .text(centerX, titleY, 'DECODIFY', {
        fontFamily: GAME.FONT,
        fontSize: '76px',
        fontStyle: 'bold',
        color: '#ffffff',
        stroke: '#18122b',
        strokeThickness: 12,
      })
      .setOrigin(0.5);

    // Hero running on a small grounded purple pixel-street pedestal
    const stageY = Math.round(viewH * 0.45);
    for (let i = -1; i <= 1; i++) {
      this.add.image(centerX + i * 32, stageY + 42, TEX.tileStreetTop).setDepth(10);
    }
    const hero = this.add
      .sprite(centerX, stageY - 14, PLAYER_SPEC.texture, 0)
      .setScale(3)
      .setDepth(12);
    hero.play('player-run');
    this.tweens.add({
      targets: hero,
      y: stageY - 24,
      duration: 380,
      yoyo: true,
      repeat: -1,
      ease: 'Sine.easeInOut',
    });

    // Clean 3-button arcade menu (no wall-of-text rules on homepage)
    const menuTop = Math.round(viewH * 0.64);
    const playBtn = new Button(this, centerX, menuTop, '▶  Play Game', {
      width: 248,
      height: 48,
      primary: true,
      onClick: () => this.play(),
    });
    this.tweens.add({
      targets: playBtn,
      scaleX: 1.025,
      scaleY: 1.025,
      duration: 760,
      yoyo: true,
      repeat: -1,
      ease: 'Sine.easeInOut',
    });

    new Button(this, centerX, menuTop + 58, '?  How to Play', {
      width: 248,
      height: 44,
      onClick: () => this.openHowToPlay(),
    });

    new Button(this, centerX, menuTop + 112, '⚙  Settings', {
      width: 248,
      height: 44,
      onClick: () => this.openSettings(),
    });

    this.statusToast = this.add
      .text(centerX, viewH - 20, '', {
        fontFamily: GAME.MONO,
        fontSize: '12px',
        color: '#ffd84d',
        stroke: '#18122b',
        strokeThickness: 3,
      })
      .setOrigin(0.5)
      .setDepth(DEPTH.overlay + 5);

    this.input.keyboard?.on('keydown-ENTER', () => {
      this.sound.unlock();
      if (!this.modal) this.play();
    });
    this.input.keyboard?.on('keydown-SPACE', () => {
      this.sound.unlock();
      if (!this.modal) this.play();
    });
    this.input.once('pointerdown', () => this.sound.unlock());
    this.input.keyboard?.on('keydown-ESC', () => {
      if (this.modal) this.closeModal();
    });
    this.input.keyboard?.on('keydown-R', () => {
      if (!this.modal) this.resetProgress();
    });
  }

  private play(): void {
    if (this.modal) return;
    this.scene.start(SCENES.LEVEL_SELECT);
  }

  private closeModal(): void {
    this.modal?.destroy(true);
    this.modal = undefined;
  }

  private openHowToPlay(): void {
    this.closeModal();
    const viewW = this.scale.width || GAME.WIDTH;
    const viewH = this.scale.height || GAME.HEIGHT;
    const cx = viewW / 2;
    const cy = viewH / 2;
    const panelW = Math.min(viewW - 48, 560);
    const panelH = 380;

    const items: Phaser.GameObjects.GameObject[] = [];
    const backdrop = this.add
      .rectangle(cx, cy, viewW, viewH, 0x0b0820, 0.74)
      .setOrigin(0.5)
      .setInteractive();
    const shadow = this.add.rectangle(cx, cy + 6, panelW + 4, panelH + 4, 0x09061a, 0.85);
    const panel = this.add
      .rectangle(cx, cy, panelW, panelH, 0x1a1538, 0.97)
      .setStrokeStyle(3, 0xffd84d, 0.95);
    const bar = this.add.rectangle(cx, cy - panelH / 2 + 5, panelW - 6, 8, 0xe84a7f, 1);

    const heading = this.add
      .text(cx, cy - 146, 'HOW TO PLAY', {
        fontFamily: GAME.FONT,
        fontSize: '30px',
        fontStyle: 'bold',
        color: '#ffffff',
        stroke: '#120d26',
        strokeThickness: 6,
      })
      .setOrigin(0.5);

    const rules = [
      'A / D  or  ← / →        Move left & right',
      'SPACE / W / Z / ↑       Jump (Swim up in Coral Reef)',
      'S / ↓                   Drop through platforms (Swim down)',
      'STOMP ENEMIES           Land on top of foes to defeat them',
      'BORO BHAI BOSS          Stomp 3 times in Stage 1-4',
      'REACH THE FLAG          Touch the finish flag to clear the stage',
      'ESC / P · R · ~         Pause · Restart · Live physics tuning',
      'U  (Stage Select)       Unlock all stages immediately',
    ].join('\n');

    const body = this.add
      .text(cx, cy - 16, rules, {
        fontFamily: GAME.MONO,
        fontSize: '13px',
        color: '#eaf1ff',
        lineSpacing: 10,
      })
      .setOrigin(0.5);

    const closeBtn = new Button(this, cx, cy + 138, 'Close (ESC)', {
      width: 190,
      height: 42,
      primary: true,
      onClick: () => this.closeModal(),
    });

    items.push(backdrop, shadow, panel, bar, heading, body, closeBtn);
    this.modal = this.add.container(0, 0, items).setDepth(DEPTH.overlay + 2);
  }

  private openSettings(): void {
    this.closeModal();
    const viewW = this.scale.width || GAME.WIDTH;
    const viewH = this.scale.height || GAME.HEIGHT;
    const cx = viewW / 2;
    const cy = viewH / 2;
    const panelW = Math.min(viewW - 48, 500);
    const panelH = 380;

    const backdrop = this.add
      .rectangle(cx, cy, viewW, viewH, 0x0b0820, 0.74)
      .setOrigin(0.5)
      .setInteractive();
    const shadow = this.add.rectangle(cx, cy + 6, panelW + 4, panelH + 4, 0x09061a, 0.85);
    const panel = this.add
      .rectangle(cx, cy, panelW, panelH, 0x1a1538, 0.97)
      .setStrokeStyle(3, 0x7ef2d0, 0.95);
    const bar = this.add.rectangle(cx, cy - panelH / 2 + 5, panelW - 6, 8, 0x4ef2b8, 1);

    const heading = this.add
      .text(cx, cy - 146, 'SETTINGS', {
        fontFamily: GAME.FONT,
        fontSize: '30px',
        fontStyle: 'bold',
        color: '#ffffff',
        stroke: '#120d26',
        strokeThickness: 6,
      })
      .setOrigin(0.5);

    const feelLabel = this.add
      .text(cx, cy - 96, this.describePhysics(), {
        fontFamily: GAME.MONO,
        fontSize: '12px',
        color: '#ffd84d',
      })
      .setOrigin(0.5);

    const applyPreset = (name: string, gravity: number, jumpVelocity: number, maxRun: number) => {
      TUNING.gravity = gravity;
      TUNING.jumpVelocity = jumpVelocity;
      TUNING.maxRun = maxRun;
      saveTuningOverrides();
      feelLabel.setText(`${name}  ·  ${this.describePhysics()}`);
    };

    const btnStandard = new Button(this, cx - 115, cy - 42, 'Classic Feel', {
      width: 204,
      height: 40,
      onClick: () => applyPreset('Classic', 1900, 650, 265),
    });

    const btnSnappy = new Button(this, cx + 115, cy - 42, 'Turbo Feel', {
      width: 204,
      height: 40,
      onClick: () => applyPreset('Turbo', 2150, 700, 310),
    });

    const btnFloaty = new Button(this, cx - 115, cy + 14, 'Floaty Feel', {
      width: 204,
      height: 40,
      onClick: () => applyPreset('Floaty', 1450, 600, 250),
    });

    const btnResetPhysics = new Button(this, cx + 115, cy + 14, 'Reset Defaults', {
      width: 204,
      height: 40,
      onClick: () => {
        resetTuning();
        feelLabel.setText(`Defaults restored  ·  ${this.describePhysics()}`);
      },
    });

    const btnResetSave = new Button(this, cx, cy + 76, 'Erase Saved Progress', {
      width: 260,
      height: 40,
      accent: 0x7d2344,
      onClick: () => {
        save.reset();
        feelLabel.setText('Saved progress erased!').setColor('#7ef2d0');
      },
    });

    const closeBtn = new Button(this, cx, cy + 138, 'Close (ESC)', {
      width: 190,
      height: 42,
      primary: true,
      onClick: () => this.closeModal(),
    });

    this.modal = this.add
      .container(0, 0, [
        backdrop,
        shadow,
        panel,
        bar,
        heading,
        feelLabel,
        btnStandard,
        btnSnappy,
        btnFloaty,
        btnResetPhysics,
        btnResetSave,
        closeBtn,
      ])
      .setDepth(DEPTH.overlay + 2);
  }

  private describePhysics(): string {
    return `GRAVITY ${TUNING.gravity}  ·  JUMP ${TUNING.jumpVelocity}  ·  SPEED ${TUNING.maxRun}`;
  }

  private resetProgress(): void {
    if (!this.resetArmed) {
      this.resetArmed = true;
      this.statusToast?.setText('Press R again to erase saved progress').setColor('#ff8aa8');
      this.time.delayedCall(2500, () => {
        this.resetArmed = false;
        this.statusToast?.setText('');
      });
      return;
    }

    save.reset();
    this.resetArmed = false;
    this.statusToast?.setText('Progress erased.').setColor('#6ff2b8');
    this.time.delayedCall(2000, () => this.statusToast?.setText(''));
  }
}
