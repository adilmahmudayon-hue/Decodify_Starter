import Phaser from 'phaser';
import { DEPTH, GAME } from '@/config/game';

export interface ButtonOptions {
  width?: number;
  height?: number;
  primary?: boolean;
  accent?: number;
  onClick: () => void;
}

/**
 * 16-bit arcade-styled menu button with pixel bevels, dark indigo outline,
 * and crisp hover/press feedback.
 */
export class Button extends Phaser.GameObjects.Container {
  private bg: Phaser.GameObjects.Rectangle;
  private topBevel: Phaser.GameObjects.Rectangle;
  private bottomShadow: Phaser.GameObjects.Rectangle;
  private labelText: Phaser.GameObjects.Text;
  private normal: number;
  private hover: number;
  private borderNormal: number;

  constructor(scene: Phaser.Scene, x: number, y: number, label: string, options: ButtonOptions) {
    super(scene, x, y);

    const width = options.width ?? 256;
    const height = options.height ?? 48;
    const isPrimary = Boolean(options.primary);

    this.normal = options.accent ?? (isPrimary ? 0xe84a7f : 0x26204d);
    this.hover = isPrimary ? 0xff6699 : 0x38306e;
    this.borderNormal = isPrimary ? 0xffd84d : 0x695eb0;

    // Grounded drop shadow
    const drop = scene.add
      .rectangle(0, 4, width + 2, height + 2, 0x120d26, 0.72)
      .setOrigin(0.5);

    this.bg = scene.add.rectangle(0, 0, width, height, this.normal, 1).setOrigin(0.5);
    this.bg.setStrokeStyle(3, this.borderNormal, 0.95);

    this.topBevel = scene.add
      .rectangle(0, -height / 2 + 4, width - 8, 4, 0xffffff, isPrimary ? 0.32 : 0.16)
      .setOrigin(0.5);

    this.bottomShadow = scene.add
      .rectangle(0, height / 2 - 4, width - 8, 4, 0x120d26, 0.35)
      .setOrigin(0.5);

    this.labelText = scene.add
      .text(0, -1, label, {
        fontFamily: GAME.FONT,
        fontSize: isPrimary ? '19px' : '17px',
        fontStyle: 'bold',
        color: '#ffffff',
        stroke: '#18122b',
        strokeThickness: 4,
      })
      .setOrigin(0.5);

    this.add([drop, this.bg, this.topBevel, this.bottomShadow, this.labelText]);
    this.setDepth(DEPTH.overlay);
    this.setSize(width, height);
    this.setInteractive({ useHandCursor: true });

    this.on('pointerover', () => {
      this.bg.setFillStyle(this.hover);
      this.bg.setStrokeStyle(3, 0xffd84d, 1);
      this.setScale(1.03);
    });
    this.on('pointerout', () => {
      this.bg.setFillStyle(this.normal);
      this.bg.setStrokeStyle(3, this.borderNormal, 0.95);
      this.setScale(1);
    });
    this.on('pointerdown', () => {
      this.setScale(0.98);
      options.onClick();
    });

    scene.add.existing(this);
  }

  setSelected(selected: boolean): void {
    this.bg.setFillStyle(selected ? this.hover : this.normal);
    this.bg.setStrokeStyle(3, selected ? 0xffd84d : this.borderNormal, selected ? 1 : 0.95);
    this.setScale(selected ? 1.03 : 1);
  }
}
