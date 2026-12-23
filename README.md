# GuessMMA

A daily guessing game for UFC fans. Everyone gets the same mystery fighter each day and has 10 guesses to find them.

**[Play it at guesswhomma.com](https://guesswhomma.com)**

![GuessMMA after three guesses, with matching attributes in green](docs/screenshot.png)

## How to play

1. Search for a fighter and make a guess.
2. Each guess is compared with the answer on 10 attributes: name, gender, nickname, height, reach, weight class, stance, wins, losses and country. Green matches, red doesn't.
3. Arrows on wins and losses show whether the answer has more or fewer.
4. After five guesses, an optional hint gives the fighter's country and weight class.

Progress is saved in the browser, and results can be copied as an emoji grid.

## Built with

React 19, TypeScript, Vite and Framer Motion. The game is a static site with no backend. The data scripts use Node.js, Axios and Cheerio.

## How it works

- **Daily fighter:** the player's calendar date picks a position in a seeded shuffle of 49 well-known fighters. Each one appears once before the list reshuffles, so answers aren't in a guessable order and don't repeat on consecutive days. See [`src/game.ts`](src/game.ts).
- **Search:** covers 4,407 fighters scraped from UFC Stats.
- **Saved games:** stored in `localStorage` with the date, and cleared at midnight, even if the game is still open.

## Run it locally

Requires Node.js 22.18 or newer.

```bash
npm ci
npm run dev
```

| Command | What it does |
| --- | --- |
| `npm test` | Tests guess limits, hints, daily selection and data corrections |
| `npm run lint` | Runs ESLint |
| `npm run build` | Type-checks and builds for production |

## Project layout

```text
src/App.tsx                  Interface and guess comparison
src/game.ts                  Game rules and daily selection
src/assets/fighters.json     Data used by the game
data/genderOverrides.json    Manual gender corrections
scripts/                     Scraping and data cleanup
tests/                       Automated tests
```

## Known limitations

- UFC Stats doesn't list gender, so it is inferred from weight and first name, then corrected by hand. Some lesser-known fighters may still be wrong.
- Country is missing for most fighters outside the daily pool.
- Records are a snapshot and don't update after each event.
- The answer is chosen in the browser, so a determined player can find it in the code.

The standalone dataset and its validator are in [MMA-Fighter-Data](https://github.com/Koautl/MMA-Fighter-Data).

This is a fan-made project and is not affiliated with the UFC.
