import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ask } from '@/ai/client';
import {
  AI_DIALOGUE_TIMEOUT_MS,
  buildNpcDialoguePrompt,
  refreshNpcDialogue,
  type DialogueTarget,
} from '@/ai/dialogue';
import { bus } from '@/core/EventBus';
import level11 from '@/levels/world1/1-1.json';
import level12 from '@/levels/world1/1-2.json';

describe('dynamic AI NPC dialogue with offline fallback', () => {
  beforeEach(() => {
    bus.clear();
    vi.restoreAllMocks();
  });

  it('builds a stage- and stats-aware prompt for the NPC', () => {
    const prompt = buildNpcDialoguePrompt({
      levelId: '1-4',
      levelName: 'Sunset Showdown',
      theme: 'gtasunset',
      lives: 4,
      coins: 12,
      score: 1450,
      npcName: 'Vex',
    });
    expect(prompt).toContain('Vex');
    expect(prompt).toContain('1-4');
    expect(prompt).toContain('Boro Bhai');
    expect(prompt).toContain('4 lives, 12 coins, 1450 score');
  });

  it('updates NPC lines and emits AI Live status when OpenRouter responds', async () => {
    const statuses: string[] = [];
    bus.on('ai:status', ({ status }) => statuses.push(status));

    const npc: DialogueTarget = { npcName: 'Marina', setLines: vi.fn() };
    const mockAskLines = vi.fn(async () => [
      '"Watch the center octopus!"',
      'Twelve coins already — nice swim!',
      'Flag is straight ahead.',
    ]);

    const result = await refreshNpcDialogue(
      [npc],
      { levelId: '1-3', levelName: 'Coral Reef', theme: 'ocean', lives: 3, coins: 12, score: 300 },
      { askLinesFn: mockAskLines },
    );

    expect(result).toBe('live');
    expect(mockAskLines).toHaveBeenCalledWith(
      expect.stringContaining('Marina'),
      expect.objectContaining({ timeoutMs: AI_DIALOGUE_TIMEOUT_MS }),
    );
    expect(npc.setLines).toHaveBeenCalledWith([
      'Watch the center octopus!',
      'Twelve coins already — nice swim!',
      'Flag is straight ahead.',
    ]);
    expect(statuses).toEqual(['live']);
  });

  it('keeps authored fallback lines and emits Offline status when AI returns null or rejects', async () => {
    const statuses: string[] = [];
    bus.on('ai:status', ({ status }) => statuses.push(status));

    const npc: DialogueTarget = { npcName: 'Guide', setLines: vi.fn() };

    const resNull = await refreshNpcDialogue(
      [npc],
      { levelId: '1-1', levelName: 'First Steps', theme: 'meadow', lives: 3, coins: 0, score: 0 },
      { askLinesFn: async () => null },
    );
    expect(resNull).toBe('offline');
    expect(npc.setLines).not.toHaveBeenCalled();

    const resReject = await refreshNpcDialogue(
      [npc],
      { levelId: '1-1', levelName: 'First Steps', theme: 'meadow', lives: 3, coins: 0, score: 0 },
      {
        askLinesFn: async () => {
          throw new Error('ECONNREFUSED');
        },
      },
    );
    expect(resReject).toBe('offline');
    expect(npc.setLines).not.toHaveBeenCalled();
    expect(statuses).toEqual(['offline', 'offline']);
  });

  it('ignores stale AI responses if the scene already shut down', async () => {
    const npc: DialogueTarget = { npcName: 'Keeper', setLines: vi.fn() };
    const result = await refreshNpcDialogue(
      [npc],
      { levelId: '1-2', levelName: 'The Toolkit', theme: 'dusk', lives: 3, coins: 4, score: 40 },
      {
        askLinesFn: async () => ['Late line'],
        isStillActive: () => false,
      },
    );
    expect(result).toBe('offline');
    expect(npc.setLines).not.toHaveBeenCalled();
  });

  it('ask() returns null safely on network failure or abort timeout', async () => {
    const fetchMock = vi.spyOn(globalThis, 'fetch').mockRejectedValue(new Error('offline'));
    const reply = await ask('hello', { timeoutMs: 50 });
    expect(reply).toBeNull();
    expect(fetchMock).toHaveBeenCalledOnce();
  });

  it('keeps Level 1-1 and Level 1-2 NPC lines and AI prompts completely distinct', () => {
    const npc11 = (level11.objects as Array<{ type: string; name?: string; lines?: string[] }>).find(
      (o) => o.type.startsWith('npc.'),
    );
    const npc12 = (level12.objects as Array<{ type: string; name?: string; lines?: string[] }>).find(
      (o) => o.type.startsWith('npc.'),
    );
    expect(npc11?.lines?.length).toBeGreaterThan(0);
    expect(npc12?.lines?.length).toBeGreaterThan(0);
    expect(npc11?.name).not.toBe(npc12?.name);

    const set11 = new Set(npc11?.lines ?? []);
    for (const line of npc12?.lines ?? []) {
      expect(set11.has(line)).toBe(false);
    }

    const prompt11 = buildNpcDialoguePrompt({
      levelId: '1-1',
      levelName: level11.name,
      theme: level11.theme,
      lives: 3,
      coins: 0,
      score: 0,
      npcName: npc11?.name ?? 'Guide',
    });
    const prompt12 = buildNpcDialoguePrompt({
      levelId: '1-2',
      levelName: level12.name,
      theme: level12.theme,
      lives: 3,
      coins: 0,
      score: 0,
      npcName: npc12?.name ?? 'Scout',
    });
    expect(prompt11).not.toBe(prompt12);
    expect(prompt11).toContain('1-1');
    expect(prompt12).toContain('1-2');
    expect(prompt12).toContain('BlasterTroopers');
  });
});
