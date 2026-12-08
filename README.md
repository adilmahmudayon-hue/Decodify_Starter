# Decodify: Decode December Online Preliminary Starter

Decodify is a 2D Phaser 3 + TypeScript platformer starter kit for the **Decode December: Online Preliminary Hackathon** (5 hours, top 50 teams qualify for the Onsite Final).

Four playable stages (`1-1` to `1-4`), custom themes (`pixelstreet`, `pixelnight`, `ocean`, `gtasunset`), custom enemies and the 3-hit Dhaka crime boss **"Boro Bhai"**, underwater swimming in Stage `1-3`, cliff checkpoints, 10-coin bonus hearts, pass-through finish-line completion, per-level hero outfits, per-level BGM & meme SFX, live physics tuning (`~`), and optional OpenRouter AI NPC dialogue with offline fallback are all built in. Every feature is either JSON data or a small modular TypeScript file.

## Prerequisites and quickstart

Install **Node 22.12+ LTS** before the hackathon starts (`node -v` to verify).

```bash
npm install
npm run dev
```

On Windows PowerShell, if `npm` fails with a script execution policy error, run `npm.cmd` (or use Command Prompt or Git Bash). Open the printed URL, press Enter twice, and play.

## Keep the name

The game must remain named **Decodify** across the title screen, browser tab (`index.html`), this README heading, and `package.json`. Change the levels, hero, story, mechanics, art, and audio, but keep the name so judging compares every team against the same baseline.

## Controls

| Action | Keys |
| :--- | :--- |
| Move | `A` / `D` or Left / Right |
| Jump / Swim up (Stage 1-3) | `Space`, `W`, `Z`, or Up |
| Drop through platforms / Swim down | `S` or Down |
| Quick Dash | `Shift`, `K`, or `X` |
| Mute / Unmute audio | `M` |
| Pause | `Esc` or `P` |
| Restart level (clears checkpoint) | `R` |
| Unlock all levels (Level Select) | `U` |
| Tuning panel | `~` (backtick) |
| Erase saved progress | `R` twice on the title screen |

Touch devices get on-screen controls automatically. Per-level looping BGM (`1-1` Oggy theme, `1-2` Just Dance Macarena, `1-3` Baby Shark, `1-4` San Andreas theme) and event SFX (`fahh` cliff fall, `dhakka` hit/hazard clash, `bruh` enemy stomp, `mara gele` game over, `win` stage clear) play safely after the first user gesture and degrade silently if audio files are absent (`M` persists mute state in `localStorage`).

## Hackathon rules and judging

- **Time and cutoff:** 5 hours. The top 50 teams qualify for the Onsite Final.
- **AI coding assistants:** Cursor, Copilot, Claude, Codex, and similar tools are allowed. Test and understand every change you submit.
- **Originality rule:** Copying tutorial examples from [docs/CHALLENGES.md](docs/CHALLENGES.md) (`Bouncer`, `Gem`, `npc.keeper`) unchanged only meets the minimum `R3`/`R4` baseline. High Creativity scores require original mechanics, enemies, level design, or visual identity.
- **Deliverables:** Your GitHub repository (or project folder), a **2 to 5 minute demo or explanatory video** showing your changes and gameplay, and a short change summary in your README (plus offline AI proof if you implement the AI track; a live URL is optional).

### Scoring rubric (100% Base + Up to 15% Bonus)

| Criterion | Weight | What judges look for |
| :--- | :---: | :--- |
| Gameplay and Fun | 30% | Playable, readable, fair progression, enjoyable for a first-time player |
| Technical Execution | 25% | Clean data-driven code, zero console errors, passes `npm run check` |
| Creativity and Identity | 25% | Original mechanics, enemies, level ideas, art, or theme |
| Craft and Polish | 20% | Controls, visual readability, juice, feedback, audio |
| AI Integration (Optional Bonus) | Up to +15% | Runtime AI feature (dialogue, levels, cast) with graceful offline fallback |

A strong non-AI game competes at full 100% weight. If you add AI, the game must still boot and finish with the AI gateway switched off.

## What is in the box

- **Four playable stages (`1-1` to `1-4`) & themes:**
  - **1-1 "First Steps"** (`meadow` sky & field, rookie NPC `Guide`),
  - **1-2 "The Toolkit"** (`dusk` Sector-2 rooftops, `Scout` NPC, `BlasterTrooper` patrols),
  - **1-3 "Coral Reef"** (`ocean` sunken ruins with sunbeams & bubbles, `Marina` NPC, smooth 2D **underwater swimming** instead of walking),
  - **1-4 "Sunset Showdown"** (`gtasunset` synthwave sunset skyline, palm trees, helicopter, sports car, dark asphalt street & high-visibility **manholes**, `Vex` NPC, 3 spaced `GuardHound`s, and the final boss fight), plus `'pixelstreet'` (Title/Menu backdrop) and `'pixelnight'` themes.
- **Custom enemies & Bangla boss:** `BlasterTrooper` (`enemy.trooper`, aggro speed-up + visor flash), `ReefShark` (`enemy.shark`, 2D water steering chase + bite feedback), `StaticOctopus` (`enemy.octopus`, anchored at exact center of `1-3` with 4 tall shifting attack tentacles), `GuardHound` (`enemy.hound`, high-contrast amber guard dogs that pounce), and **"Boro Bhai"** (`enemy.boss` `GangBoss`, taller 44×56 Dhaka crime boss in cream panjabi, gold chain, sunglasses, and checkered lungi — 3-stomp HP fight with knockback, ledge safety, and `boss:defeated` event).
- **Gameplay mechanics, UI & polish:** cliff `Checkpoint` beacons (`checkpoint`) that respawn you at the start of the cliff you reached, **10-coin threshold** granting `+1` bonus heart on the next level (capped safely at `5`), **pass-through finish-line flag** completion (crossing `goal.x` clears the stage smoothly), smooth camera fade transitions, **per-level hero outfits** (classic, tactical visor, scuba diver, high-contrast synthwave street), clean **Title / How to Play / Settings** menus, full-bleed responsive viewport (`Phaser.Scale.EXPAND`), quick dash (`Shift`/`K`/`X`) with HUD recharge bar, landing/dash particles, and camera shake.
- **Procedural canvas art & audio credits:** all tiles, parallax backgrounds, hero outfits, enemies, boss, checkpoints, and flags are 100% original procedural HTML5 Canvas art in `src/core/textures.ts` and `src/core/background.ts`; optional per-level BGM and meme SFX live in `public/audio/` (streamed/guarded via `src/core/sfx.ts` so the build runs cleanly even if audio files are removed).
- **Live tuning panel** (`~`) to adjust gravity, jump height, and acceleration during play.
- **Level validator** (`npm run validate`) checking ragged maps, unknown legend characters, spawns inside walls, and missing goals across all 4 levels.
- **Unit and E2E tests** via Vitest (44 unit tests across 8 suites covering math, registry, saves, level validation, enemies/boss, checkpoints, bonus hearts/finish line, and AI dialogue fallback) and Playwright (`tests/`).
- **Optional AI Bonus Track (OpenRouter + Mandatory Offline Fallback):** `src/ai/client.ts` and `src/ai/dialogue.ts` fire non-blocking, stage- and stats-aware NPC dialogue requests through Vite's server-side `/llm/v1` OpenRouter proxy (`vite.config.ts`, reading `LLM_API_KEY` / `LLM_BASE_URL` / `LLM_MODEL` from gitignored `.env.local`). Enforces a `2.5s` timeout and `try/catch` so offline/missing keys seamlessly preserve authored JSON lines and display `AI: Live` vs `AI: Offline Fallback` in the HUD.

## Project map

```text
src/
  main.ts                 Phaser config + scene list
  types.ts                shared, Phaser-free data types
  ai/                     client.ts (OpenRouter/OpenAI client) + dialogue.ts (non-blocking NPC dialogue + fallback)
  config/                 game size, depth, physics tuning, themes (pixelstreet, pixelnight, ocean, gtasunset)
  core/                   event bus, entity registry, procedural art, animations, backgrounds, sfx.ts
  content/                hero spec + custom entity registrations (checkpoint, trooper, shark, octopus, hound, boss)
  data/legend.ts          map character -> tile kind rules
  entities/               Player, Enemy, Walker, Trooper, Shark, Octopus, Hound, Boss, Coin, Checkpoint, Npc, Goal, MovingPlatform
  levels/                 worlds.ts + world1/1-1.json .. 1-4.json
  scenes/                 Boot, Title, LevelSelect, Game, HUD, Pause, Result
  systems/                input, save, run state, level builder
  ui/                     Button, TuningPanel, TouchControls
  utils/                  math, level validation
public/
  assets/                 custom character PNGs
  audio/                  optional sound files (Challenge 11)
scripts/
  validate-levels.ts      level JSON validator
  verify-submission.ts    one-command pre-submission check (npm run check)
docs/                     CHALLENGES.md, CHARACTERS.md, AI.md, EXTENDING.md, LEVEL_FORMAT.md, TUNING.md, ASSETS.md, Decodify_Problem_Statement.pdf
```

## Common tasks

| I want to... | Do this |
| :--- | :--- |
| Draw a character | Put art in `public/assets/`, load in `PreloadScene`, point a texture key at it |
| Change the hero's look | Draw a 256x32 sheet and point `PLAYER_SPEC.texture` at it |
| Change how the hero moves | Subclass `Player` and return it from `createPlayer` |
| Add an NPC | Add `"type": "npc.keeper"` in level JSON, or register a type in `src/content/index.ts` |
| Add an enemy | Copy `Walker`, change `tick()`, register in `src/content/index.ts` |
| Add a level | Copy `_template.json`, import and add it in `src/levels/worlds.ts` |
| Change physics feel | Press `~` and tune live, then copy values into `src/config/physics.ts` |
| Add sound | Follow [CHALLENGES.md](docs/CHALLENGES.md#challenge-11--give-it-a-voice) |
| Add runtime AI (Bonus) | Follow [docs/AI.md](docs/AI.md) |

## Scripts and submission check

Run `npm run check` before submitting. It verifies that the `Decodify` name is intact, checks `src/` for hardcoded API keys, and runs `validate`, `typecheck`, `test`, and `build`.

| Command | What it does |
| :--- | :--- |
| `npm run dev` | Start Vite dev server with hot reload |
| `npm run check` | Run Decodify identity check, secret scan, `validate`, `typecheck`, `test`, and `build` |
| `npm run build` | Type-check and build static files into `dist/` |
| `npm run preview` | Serve the production build locally |
| `npm run typecheck` | Run `tsc --noEmit` |
| `npm test` | Run Vitest unit tests |
| `npm run test:e2e` | Run Playwright smoke test (`npx playwright install chromium` once) |
| `npm run validate` | Validate every level JSON |
| `npm run format` | Run Prettier across the project |

## Deploying (optional)

**Live Deployment:** https://decodify-starter-lilac.vercel.app/

`vite.config.ts` sets `base: './'`, so `dist/` works on Vercel, Netlify, or GitHub Pages (use Node 22.x on Vercel). Never commit `.env.local` or put real provider keys in `VITE_` variables.

## Note for organizers and judges

Read [docs/Decodify_Problem_Statement.pdf](docs/Decodify_Problem_Statement.pdf) and [docs/CHALLENGES.md](docs/CHALLENGES.md) before kickoff. On Level Select, press **`U`** to unlock every level in a team's build immediately so you can reach custom levels in seconds.
