import Phaser from 'phaser';
import { bus } from '@/core/EventBus';

export const MUTE_KEY = 'decodify.muted.v1';

export const AUDIO = {
  bgm1: 'bgm-1-1',
  bgm2: 'bgm-1-2',
  bgm3: 'bgm-1-3',
  bgm4: 'bgm-1-4',
  fall: 'sfx-fahh',
  hit: 'sfx-dhakka',
  stomp: 'sfx-bruh',
  gameover: 'sfx-gameover',
  win: 'sfx-win',
} as const;

export const BGM_FILES: ReadonlyArray<{ key: string; file: string }> = [
  {
    key: AUDIO.bgm1,
    file: 'Oggy and the cockroaches theme song - [High quality] - SFX sounds (1).mp3.mpeg',
  },
  {
    key: AUDIO.bgm2,
    file: 'Just Dance 2015  Macarena  Short Version - Анастасия Аношкина.mp3.mpeg',
  },
  {
    key: AUDIO.bgm3,
    file: 'Baby Shark _ @CoComelon Nursery Rhymes & Kids Songs [020g-0hhCAU]_trimmed_trimmed.mp3.mpeg',
  },
  {
    key: AUDIO.bgm4,
    file: 'GTA San Andreas Theme Song Full ! ! - Buttonik.mp3.mpeg',
  },
];

export const SFX_FILES: ReadonlyArray<{ key: string; file: string }> = [
  { key: AUDIO.fall, file: 'fahhh.mp3.mpeg' },
  { key: AUDIO.hit, file: 'dhakka khaoar sound effect.mp3.mpeg' },
  { key: AUDIO.stomp, file: 'Bruh sound effect - Meme Sound FX.mp3.mpeg' },
  { key: AUDIO.gameover, file: 'mara gele sound.mp3.mpeg' },
  { key: AUDIO.win, file: 'win hoar por effect.mp3.mpeg' },
];

export const AUDIO_FILES: ReadonlyArray<{ key: string; file: string }> = [
  ...BGM_FILES,
  ...SFX_FILES,
];

export function levelMusicKey(levelId: string): string {
  switch (levelId) {
    case '1-1':
      return AUDIO.bgm1;
    case '1-2':
      return AUDIO.bgm2;
    case '1-3':
      return AUDIO.bgm3;
    case '1-4':
      return AUDIO.bgm4;
    default:
      return AUDIO.bgm1;
  }
}

export function isMuted(): boolean {
  try {
    return typeof localStorage !== 'undefined' && localStorage.getItem(MUTE_KEY) === '1';
  } catch {
    return false;
  }
}

export function applyMute(scene: Phaser.Scene): boolean {
  const muted = isMuted();
  if (scene.sound) scene.sound.mute = muted;
  return muted;
}

export function toggleMute(scene: Phaser.Scene): boolean {
  const next = !isMuted();
  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(MUTE_KEY, next ? '1' : '0');
    }
  } catch {
    // Ignore private-mode storage errors.
  }
  if (scene.sound) scene.sound.mute = next;
  if (activeHtmlAudio) activeHtmlAudio.muted = next;
  bus.emit('mute:changed', { muted: next });
  return next;
}

const lastSfxAt = new Map<string, number>();

/**
 * Safely plays a one-shot SFX if loaded. Guards against missing audio files
 * and rapid duplicate triggers so overlaps never spam or throw.
 */
export function playSfx(
  scene: Phaser.Scene,
  key: string,
  config: Phaser.Types.Sound.SoundConfig & { cooldownMs?: number } = {},
): void {
  if (!scene.sound || !scene.cache?.audio?.exists(key)) return;

  const now = scene.time?.now ?? Date.now();
  const cooldown = config.cooldownMs ?? 160;
  const prev = lastSfxAt.get(key) ?? -Infinity;
  if (now - prev < cooldown) return;
  lastSfxAt.set(key, now);

  const existing = scene.sound.get(key) ?? scene.sound.add(key);
  if (!existing) return;

  try {
    if (scene.sound.locked) scene.sound.unlock();
    existing.play({ volume: 0.65, ...config });
  } catch {
    // Never let audio playback errors interrupt gameplay.
  }
}

let activeBgm: Phaser.Sound.BaseSound | null = null;
let activeHtmlAudio: HTMLAudioElement | null = null;
let activeBgmKey: string | null = null;

export function stopLevelMusic(): void {
  if (activeBgm) {
    try {
      activeBgm.stop();
      activeBgm.destroy();
    } catch {
      // ignore
    }
  }
  if (activeHtmlAudio) {
    try {
      activeHtmlAudio.pause();
      activeHtmlAudio.currentTime = 0;
    } catch {
      // ignore
    }
  }
  activeBgm = null;
  activeHtmlAudio = null;
  activeBgmKey = null;
}

/**
 * Starts or switches the looping level background music safely.
 * Stops any previous track first so BGM never overlaps, and defers playback
 * until the first user gesture when browser autoplay is locked.
 * Falls back to HTML5 Audio if a track (such as a trimmed MP3) fails WebAudio
 * decodeAudioData, while still staying silent and error-free if files are absent.
 */
export function playLevelMusic(scene: Phaser.Scene, musicKey: string): void {
  const muted = applyMute(scene);

  if (activeBgmKey === musicKey && (activeBgm?.isPlaying || (activeHtmlAudio && !activeHtmlAudio.paused))) {
    return;
  }

  stopLevelMusic();

  if (scene.sound && scene.cache?.audio?.exists(musicKey)) {
    const track = scene.sound.get(musicKey) ?? scene.sound.add(musicKey, { loop: true, volume: 0.3 });
    if (!track) return;

    activeBgm = track;
    activeBgmKey = musicKey;

    const startTrack = () => {
      if (activeBgm !== track || track.isPlaying) return;
      try {
        if (scene.sound.locked) scene.sound.unlock();
        track.play({ loop: true, volume: 0.3 });
      } catch {
        // ignore autoplay block
      }
    };

    if (scene.sound.locked) {
      scene.sound.once('unlocked', startTrack);
      scene.input.keyboard?.once('keydown', () => {
        scene.sound.unlock();
        startTrack();
      });
      scene.input.once('pointerdown', () => {
        scene.sound.unlock();
        startTrack();
      });
    } else {
      startTrack();
    }
    return;
  }

  // Fallback for tracks present in public/audio/ that WebAudio couldn't decode (e.g. trimmed MP3s).
  if (typeof Audio === 'undefined') return;
  const entry = AUDIO_FILES.find((item) => item.key === musicKey);
  if (!entry) return;

  const el = new Audio(encodeURI(`audio/${entry.file}`));
  el.loop = true;
  el.volume = 0.3;
  el.muted = muted;
  activeHtmlAudio = el;
  activeBgmKey = musicKey;

  const tryPlay = () => {
    if (activeHtmlAudio !== el) return;
    el.play().catch(() => {
      // Missing file or autoplay block — fail silently so gameplay is never affected.
    });
  };

  if (scene.sound?.locked) {
    scene.input.keyboard?.once('keydown', tryPlay);
    scene.input.once('pointerdown', tryPlay);
  } else {
    tryPlay();
  }
}
