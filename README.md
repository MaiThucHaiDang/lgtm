<h1 align="center"><img src="src/ui/art/logo-word.webp" alt="LGTM" width="420"></h1>

<p align="center">
  <b>A boss-fighting game that teaches web development from zero.</b><br>
  Every boss is a concept that looks fine, runs fine, and is silently wrong.
</p>

<p align="center">
  <a href="https://maithuchaidang.github.io/lgtm/"><b>▶ Play in your browser</b></a> · <a href="https://github.com/MaiThucHaiDang/lgtm/releases/latest/download/lgtm.apk"><b>Android app</b></a> · works offline<br>
  <a href="https://github.com/MaiThucHaiDang/lgtm/actions/workflows/ci.yml"><img src="https://github.com/MaiThucHaiDang/lgtm/actions/workflows/ci.yml/badge.svg" alt="CI"></a>
</p>

![A battle: the player checks code while the boss attacks](docs/img/battle.webp)

The game is in Vietnamese; terms and code stay in English.

## How it plays

1. **Learn** the idea as a short comic a ten-year-old can follow. No timer, no losing.
2. **Bridge** the metaphor to real code, line by line.
3. **Fight.** You beat the boss with the mechanism itself: reorder Express middleware and watch requests travel through your pipeline, find the line that leaks data, forge a parameterised query, predict what the code prints.
4. **Remember.** Weak concepts come back on a spaced-repetition schedule.

<img src="docs/img/play.webp" alt="One level, from the tower to the results screen" width="260">

There are 101 web levels in 17 worlds (HTTP, Git, CSS, DOM, async, React, Express, SQL, auth, payments and more), 3,000+ questions, timed mock exams, a room for critiquing specifications, request-tracing puzzles, daily and weekly quests, streaks, a star ranking, an endless boss climb, a town that lights up as you learn, an oral-exam room that can quiz you on **your own repository** (files are read in the browser and never leave it), and a listening mode where you type what you hear from eight voices from around the world.

![Mock exam, results, progress and a phone battle](docs/img/modes.webp)

## How it is built

| Part | Choice |
|---|---|
| Rules | Pure TypeScript in `src/engine`: `(state, event) → state`, seeded randomness, no DOM. Any battle can be replayed. |
| Arena | Phaser 4, with bosses modelled and rendered in Blender by scripts in `tools/art` |
| 3D arena | Optional: the same Blender bosses, baked to compressed glTF and fought in real time with three.js. Quality steps down by itself on slow devices. |
| Interface | React 19 |
| Content | Data only, in `src/content`. Adding a boss needs no engine change. |
| Offline | A small hand-written service worker generated at build time. On Android the same build ships as an app (Capacitor), signed and released by CI. |
| Wallet | A ledger of keyed entries instead of a balance, so two devices that played offline merge to the right amount |

### Checking the content, not only the code

A teaching game that teaches something false is worse than no game, so CI tests the lessons too:

- `npm run content:check` validates every level with Zod and a set of writing rules: length limits, no missing explanation for any wrong answer, no concept used before it is taught.
- `tests/content` runs the snippets from the questions. The buggy version must fail in the way the game says, and the fixed one must work: against a real Express server, a real PostgreSQL engine (PGlite), React, and a real Git repository.
- Bots play every level: a perfect player must win and a random guesser must lose.
- Playwright plays the built game on a phone and a desktop screen, including with the network off.

## Run it

```bash
npm ci
npm run dev          # http://localhost:5173
npm test             # rules and lesson snippets
npm run content:check
npm run e2e          # needs: npx playwright install chromium
```

Design notes are in [`docs/`](docs) (Vietnamese). Fonts, scanned models and voices are credited in [`CREDITS.md`](CREDITS.md).
