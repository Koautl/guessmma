import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { MAX_GUESSES, getDailyIndex, isFromDay, nextGameState, shouldShowHint } from '../src/game.ts';

const read = (path: string) => JSON.parse(readFileSync(new URL(path, import.meta.url), 'utf8'));
const dayAt = (offset: number) => new Date(2026, 11, 23 + offset);

test('the game ends on the last advertised guess, not before', () => {
  assert.equal(nextGameState(false, 8), 'playing');
  assert.equal(nextGameState(false, MAX_GUESSES - 1), 'playing');
  assert.equal(nextGameState(false, MAX_GUESSES), 'lost');
  assert.equal(nextGameState(true, MAX_GUESSES), 'won');
});

test('the hint appears after five guesses and only when enabled', () => {
  assert.equal(shouldShowHint(true, 4), false);
  assert.equal(shouldShowHint(true, 5), true);
  assert.equal(shouldShowHint(false, 9), false);
});

test('everyone gets the same answer at any time of day', () => {
  assert.equal(getDailyIndex(new Date(2026, 11, 23, 0, 1), 49), getDailyIndex(new Date(2026, 11, 23, 23, 59), 49));
});

test('a saved game is only restored on the day it was played', () => {
  const beforeMidnight = new Date(2026, 11, 23, 23, 59).toDateString();
  const afterMidnight = new Date(2026, 11, 24, 0, 1).toDateString();
  assert.equal(isFromDay({ date: beforeMidnight }, beforeMidnight), true);
  assert.equal(isFromDay({ date: beforeMidnight }, afterMidnight), false);
  assert.equal(isFromDay(null, afterMidnight), false);
});

test('daily answers never repeat back to back or follow list order', () => {
  const picks = Array.from({ length: 2000 }, (_, i) => getDailyIndex(dayAt(i), 49));
  const steps = picks.slice(1).map((pick, i) => pick - picks[i]);
  assert.ok(steps.every(step => step !== 0));
  assert.ok(steps.filter(step => step === 1).length < 100);
});

test('every fighter in the pool appears once per cycle', () => {
  const start = Math.floor(Date.UTC(2026, 11, 23) / 86_400_000) % 49;
  const picks = Array.from({ length: 49 }, (_, i) => getDailyIndex(dayAt(49 - start + i), 49));
  assert.equal(new Set(picks).size, 49);
});

test('gender corrections are applied to the game data', () => {
  const overrides = read('../data/genderOverrides.json') as Record<string, string[]>;
  const fighters = read('../src/assets/fighters.json') as { firstName: string; lastName: string; gender: string }[];
  for (const [gender, names] of Object.entries(overrides)) {
    for (const name of names) {
      const matches = fighters.filter(f => `${f.firstName} ${f.lastName}` === name);
      assert.ok(matches.length > 0, `${name} is missing`);
      assert.ok(matches.every(f => f.gender === gender), `${name} should be ${gender}`);
    }
  }
});
