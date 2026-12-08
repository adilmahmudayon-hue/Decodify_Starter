import type { Theme, ThemeName } from '@/types';

/**
 * Visual themes. A level picks one with `"theme": "cave"`.
 *
 * Colours are plain numbers so you can pass them straight to Phaser.
 * Add a theme here and it is instantly usable in any level JSON.
 */
export const THEMES: Record<ThemeName, Theme> = {
  // TODO(workshop): add your own theme here (challenge 7).
  meadow: {
    sky: 0x7dc4e8,
    hillFar: 0x9fd39a,
    hillNear: 0x6fb56a,
    cloud: 0xf6fbff,
    accent: 0x3f8f4a,
  },
  cave: {
    sky: 0x191a2b,
    hillFar: 0x2b2d46,
    hillNear: 0x3a3d5c,
    cloud: 0x4b4e73,
    accent: 0x8f7bd8,
  },
  dusk: {
    sky: 0x3b2b57,
    hillFar: 0x5b3f74,
    hillNear: 0x7c4f7e,
    cloud: 0xf0b8a8,
    accent: 0xe38f5c,
  },
  pixelstreet: {
    style: 'pixelstreet',
    sky: 0x38a8ff,
    skyTop: 0x0d8cf0,
    skyMid: 0x38a8ff,
    skyHorizon: 0xb8eaff,
    hillFar: 0x6658a6,
    hillNear: 0x2ca86c,
    cloud: 0xffffff,
    cloudShade: 0xb5c2f2,
    accent: 0xffd84d,
    accentAlt: 0xe84a7f,
  },
  pixelnight: {
    style: 'pixelnight',
    sky: 0x1b1e4a,
    skyTop: 0x0b0d26,
    skyMid: 0x1e2152,
    skyHorizon: 0x453573,
    hillFar: 0x272252,
    hillNear: 0x1d4d4a,
    cloud: 0x5e6499,
    cloudShade: 0x383b66,
    accent: 0xffd84d,
    accentAlt: 0x48e5ff,
  },
  ocean: {
    style: 'ocean',
    sky: 0x0b4c8c,
    skyTop: 0x1ca3c7,
    skyMid: 0x0d5896,
    skyHorizon: 0x062954,
    hillFar: 0x0b3b6e,
    hillNear: 0x105b73,
    cloud: 0x8beeff,
    accent: 0x4ef2d2,
    accentAlt: 0xff6b8b,
  },
  gtasunset: {
    style: 'gtasunset',
    sky: 0xc93878,
    skyTop: 0x381259,
    skyMid: 0xc93878,
    skyHorizon: 0xff914d,
    hillFar: 0x2b144a,
    hillNear: 0x1b0d33,
    cloud: 0xffb385,
    accent: 0xffd84d,
    accentAlt: 0xff4d94,
  },
};

export function resolveTheme(name?: string): Theme {
  if (name && name in THEMES) return THEMES[name as ThemeName];
  return THEMES.meadow;
}
