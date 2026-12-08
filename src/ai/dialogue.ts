import { askLines, type AskOptions } from '@/ai/client';
import { bus } from '@/core/EventBus';

export type AiStatus = 'idle' | 'live' | 'offline';

export interface DialogueTarget {
  npcName: string;
  setLines(lines: string[]): void;
}

export interface DialogueContext {
  levelId: string;
  levelName: string;
  theme: string;
  lives: number;
  coins: number;
  score: number;
  npcName: string;
}

export type AskLinesFn = (prompt: string, options?: AskOptions) => Promise<string[] | null>;

const STAGE_SETTING: Record<string, string> = {
  '1-1': 'bright sunny starter street & meadow where rookies learn stomping, 10-coin bonus hearts, and finish lines',
  '1-2': 'dusk Sector-2 rooftops guarded by armed BlasterTroopers, springs, cliff checkpoints, and moving platforms',
  '1-3': 'underwater ocean reef ruins with swimming, chasing sharks, and a giant center octopus',
  '1-4': 'synthwave GTA sunset boulevard with open manholes, guard hounds, and Boro Bhai the gangster boss',
};

const STAGE_NPC_ROLE: Record<string, string> = {
  '1-1': 'cheerful rookie street mentor giving first-stage tips',
  '1-2': 'alert Sector-2 rooftop scout warning about BlasterTroopers and cliff checkpoints',
  '1-3': 'calm deep-sea reef diver guiding the swimmer past sharks and the center octopus',
  '1-4': 'streetwise sunset lookout warning about manholes, hounds, and Boro Bhai',
};

export const AI_DIALOGUE_TIMEOUT_MS = 2500;

export function buildNpcDialoguePrompt(ctx: DialogueContext): string {
  const setting = STAGE_SETTING[ctx.levelId] ?? `${ctx.theme} platformer stage`;
  const role = STAGE_NPC_ROLE[ctx.levelId] ?? 'helpful arcade guide';
  return [
    `You are ${ctx.npcName} (${role}), a witty 16-bit platformer NPC in Decodify.`,
    `Current stage: ${ctx.levelId} "${ctx.levelName}" [theme: ${ctx.theme}] (${setting}).`,
    `Player stats right now: ${ctx.lives} lives, ${ctx.coins} coins, ${ctx.score} score.`,
    `Write exactly 3 short, unique in-character dialogue lines (max 60 characters each) specifically about ${ctx.levelId} "${ctx.levelName}" and the player's stats.`,
    'Output plain text only, one line per line, no numbering or quotes.',
  ].join('\n');
}

/**
 * Non-blocking dynamic NPC dialogue updater with mandatory offline fallback.
 * Never throws: if OpenRouter is unreachable, unconfigured, rate-limited, or
 * times out after ~2.5s, authored JSON fallback lines remain untouched.
 */
export async function refreshNpcDialogue(
  npcs: DialogueTarget[],
  baseCtx: Omit<DialogueContext, 'npcName'>,
  options: {
    askLinesFn?: AskLinesFn;
    isStillActive?: () => boolean;
    timeoutMs?: number;
  } = {},
): Promise<AiStatus> {
  if (npcs.length === 0) {
    bus.emit('ai:status', { status: 'offline' });
    return 'offline';
  }

  const askFn = options.askLinesFn ?? askLines;
  const isStillActive = options.isStillActive ?? (() => true);
  const timeoutMs = options.timeoutMs ?? AI_DIALOGUE_TIMEOUT_MS;

  const primaryNpc = npcs[0];
  const prompt = buildNpcDialoguePrompt({ ...baseCtx, npcName: primaryNpc.npcName });

  try {
    const raw = await askFn(prompt, {
      system: 'Reply with 2 to 3 short, fun arcade game dialogue lines. No markdown.',
      temperature: 0.8,
      timeoutMs,
    });

    if (!isStillActive()) return 'offline';

    const cleaned = (raw ?? [])
      .map((line) => line.replace(/^["']|["']$/g, '').trim())
      .filter((line) => line.length > 0 && line.length <= 100)
      .slice(0, 3);

    if (cleaned.length === 0) {
      bus.emit('ai:status', { status: 'offline' });
      return 'offline';
    }

    for (const npc of npcs) {
      npc.setLines(cleaned);
    }

    bus.emit('ai:status', { status: 'live' });
    return 'live';
  } catch {
    if (isStillActive()) {
      bus.emit('ai:status', { status: 'offline' });
    }
    return 'offline';
  }
}
