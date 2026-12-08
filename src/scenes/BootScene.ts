import Phaser from 'phaser';
import { GAME, SCENES } from '@/config/game';
import { loadTuningOverrides } from '@/config/physics';
import { resolveTheme } from '@/config/theme';
import { registerAnimations } from '@/core/animations';
import { createBackground } from '@/core/background';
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
    // Ready-made examples live in public/assets/demo-*.png. Uncomment to try
    // them before drawing your own (see docs/CHARACTERS.md).
    // this.load.spritesheet('demo-hero', 'assets/demo-hero.png', {
    //   frameWidth: 32,
    //   frameHeight: 32,
    // });
    // this.load.image('demo-npc', 'assets/demo-npc.png');
    // this.load.spritesheet('demo-enemy', 'assets/demo-enemy.png', {
    //   frameWidth: 32,
    //   frameHeight: 32,
    // });
    //
    // Your hero: an 8-frame strip, 32×32 per frame (256×32 total).
    // this.load.spritesheet('my-hero', 'assets/hero.png', {
    //   frameWidth: 32,
    //   frameHeight: 32,
    // });
    //
    // NPC or single sprite: a 32×32 PNG with a transparent background.
    // this.load.image('npc-smith', 'assets/npc-smith.png');
    //
    // Then point `PLAYER_SPEC.texture` (src/content/player.ts) or the level
    // object's `"texture"` at the new key.
  }

  create(): void {
    // Animations are registered *after* preload, so a custom hero sheet is
    // guaranteed to exist when the animation frames are resolved.
    registerAnimations(this, PLAYER_SPEC);
    this.scene.start(SCENES.TITLE);
  }
}

export class TitleScene extends Phaser.Scene {
  private resetArmed = false;
  private footer!: Phaser.GameObjects.Text;

  constructor() {
    super(SCENES.TITLE);
  }

  create(): void {
    const viewW = this.scale.width || GAME.WIDTH;
    const viewH = this.scale.height || GAME.HEIGHT;
    const centerX = viewW / 2;

    const theme = resolveTheme('pixelstreet');
    createBackground(this, theme, viewW);

    // Title block: crisp layered 16-bit arcade emblem (name strictly preserved)
    const titleY = Math.round(viewH * 0.24);
    this.add
      .text(centerX + 4, titleY + 6, 'DECODIFY', {
        fontFamily: GAME.FONT,
        fontSize: '78px',
        fontStyle: 'bold',
        color: '#e84a7f',
        stroke: '#18122b',
        strokeThickness: 12,
      })
      .setOrigin(0.5);

    this.add
      .text(centerX, titleY, 'DECODIFY', {
        fontFamily: GAME.FONT,
        fontSize: '78px',
        fontStyle: 'bold',
        color: '#ffffff',
        stroke: '#18122b',
        strokeThickness: 12,
      })
      .setOrigin(0.5);

    // Accent bar + dark indigo subtitle pill
    const pillY = titleY + 58;
    const pill = this.add
      .rectangle(centerX, pillY, 276, 30, 0x1a1438, 0.88)
      .setOrigin(0.5)
      .setStrokeStyle(2, 0xffd84d, 0.95);
    pill.setDepth(10);

    this.add
      .text(centerX, pillY, '16-BIT PLATFORMER  ·  DECODE DECEMBER', {
        fontFamily: GAME.MONO,
        fontSize: '11px',
        fontStyle: 'bold',
        color: '#ffd84d',
      })
      .setOrigin(0.5)
      .setDepth(11);

    // Hero running on a small grounded purple pixel-street pedestal
    const stageY = Math.round(viewH * 0.56);
    for (let i = -1; i <= 1; i++) {
      this.add.image(centerX + i * 32, stageY + 46, TEX.tileStreetTop).setDepth(10);
    }
    const hero = this.add
      .sprite(centerX, stageY - 12, PLAYER_SPEC.texture, 0)
      .setScale(3)
      .setDepth(12);
    hero.play('player-run');
    this.tweens.add({
      targets: hero,
      y: stageY - 22,
      duration: 380,
      yoyo: true,
      repeat: -1,
      ease: 'Sine.easeInOut',
    });

    // Primary Play arcade button
    const playBtn = new Button(this, centerX, Math.round(viewH * 0.74), '▶  PLAY GAME', {
      width: 248,
      height: 52,
      primary: true,
      onClick: () => this.play(),
    });
    this.tweens.add({
      targets: playBtn,
      scaleX: 1.03,
      scaleY: 1.03,
      duration: 750,
      yoyo: true,
      repeat: -1,
      ease: 'Sine.easeInOut',
    });

    // Clean translucent bottom dock for controls & reset prompt
    const dockH = 54;
    const dockY = viewH - dockH / 2 - 12;
    this.add
      .rectangle(centerX, dockY, Math.min(viewW - 40, 740), dockH, 0x151030, 0.84)
      .setOrigin(0.5)
      .setStrokeStyle(2, 0x7c6bd6, 0.6)
      .setDepth(10);

    this.add
      .text(
        centerX,
        dockY - 9,
        'A / D or ← →  MOVE     ·     SPACE  JUMP     ·     ESC  PAUSE     ·     ~  TUNING',
        {
          fontFamily: GAME.MONO,
          fontSize: '12px',
          color: '#f2f6ff',
        },
      )
      .setOrigin(0.5)
      .setDepth(11);

    this.footer = this.add
      .text(centerX, dockY + 11, 'Press ENTER to start   ·   Press R twice to reset saved progress', {
        fontFamily: GAME.MONO,
        fontSize: '11px',
        color: '#b8c4e8',
      })
      .setOrigin(0.5)
      .setDepth(11);

    this.input.keyboard?.on('keydown-ENTER', () => this.play());
    this.input.keyboard?.on('keydown-SPACE', () => this.play());
    this.input.keyboard?.on('keydown-R', () => this.resetProgress());
  }

  private play(): void {
    this.scene.start(SCENES.LEVEL_SELECT);
  }

  private resetProgress(): void {
    if (!this.resetArmed) {
      this.resetArmed = true;
      this.footer.setText('Press R again to erase saved progress').setColor('#ff8aa8');
      this.time.delayedCall(2500, () => {
        this.resetArmed = false;
        this.footer
          .setText('Press ENTER to start   ·   Press R twice to reset saved progress')
          .setColor('#b8c4e8');
      });
      return;
    }

    save.reset();
    this.resetArmed = false;
    this.footer.setText('Progress erased.').setColor('#6ff2b8');
  }
}
