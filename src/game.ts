export const MAX_GUESSES = 10;
export const HINT_AFTER = 5;

export type GameState = 'playing' | 'won' | 'lost';

export function nextGameState(isCorrect: boolean, guessCount: number): GameState {
  if (isCorrect) return 'won';
  return guessCount >= MAX_GUESSES ? 'lost' : 'playing';
}

// `day` is a Date.toDateString() value in the player's time zone.
export function isFromDay(saved: { date: string } | null, day: string): boolean {
  return saved?.date === day;
}

export function shouldShowHint(hintEnabled: boolean, guessCount: number): boolean {
  return hintEnabled && guessCount >= HINT_AFTER;
}

// Small seeded random number generator (mulberry32), so every player gets the same order.
function seededRandom(seed: number): () => number {
  let state = seed;
  return () => {
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function shuffledIndexes(size: number, cycle: number): number[] {
  const random = seededRandom(cycle);
  const order = Array.from({ length: size }, (_, i) => i);
  for (let i = size - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [order[i], order[j]] = [order[j], order[i]];
  }
  return order;
}

// Works through the whole pool in a shuffled order, then reshuffles for the next cycle.
export function getDailyIndex(date: Date, poolSize: number): number {
  // Use the player's calendar date, counted in UTC so daylight saving can't skip or repeat a day.
  const day = Math.floor(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) / 86_400_000);
  const cycle = Math.floor(day / poolSize);
  const order = shuffledIndexes(poolSize, cycle);
  const previous = shuffledIndexes(poolSize, cycle - 1);
  // Don't let a new cycle open with the fighter that closed the last one.
  if (poolSize > 2 && order[0] === previous[poolSize - 1]) [order[0], order[1]] = [order[1], order[0]];
  return order[day % poolSize];
}
