import React, { useState, useEffect, useMemo } from 'react';
import './App.css';
import fightersData from './assets/fighters.json';
import { Search, Trophy, History, Info } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import clsx from 'clsx';
import { MAX_GUESSES, HINT_AFTER, getDailyIndex, isFromDay, nextGameState, shouldShowHint } from './game';
import type { GameState } from './game';

interface Fighter {
  firstName: string;
  lastName: string;
  nickname: string;
  height: string;
  weight: string;
  reach: string;
  stance: string;
  record: string;
  fightsOutOf?: string;
  country?: string;
  gender?: string;
  isPriority?: boolean;
}

interface SavedGame {
  date: string;
  guesses: Fighter[];
  state: GameState;
  hintEnabled?: boolean;
}

const allFighters = fightersData as Fighter[];
// v2: daily answers changed order, so games saved under the old key no longer apply.
const STORAGE_KEY = 'guessmma_state_v2';

function readSavedGame(day: string): SavedGame | null {
  if (typeof localStorage === 'undefined') return null;

  const saved = localStorage.getItem(STORAGE_KEY);
  if (!saved) return null;

  try {
    const parsed = JSON.parse(saved) as SavedGame;
    if (isFromDay(parsed, day)) return parsed;
  } catch {
    // Remove malformed local state below.
  }

  localStorage.removeItem(STORAGE_KEY);
  return null;
}

const CATEGORIES = [
  { label: 'Name', key: 'name' },
  { label: 'Gender', key: 'gender' },
  { label: 'Nickname', key: 'nickname' },
  { label: 'Height', key: 'height' },
  { label: 'Reach', key: 'reach' },
  { label: 'Weight', key: 'weightClass' },
  { label: 'Stance', key: 'stance' },
  { label: 'Wins', key: 'wins' },
  { label: 'Losses', key: 'losses' },
  { label: 'Country', key: 'country' },
] as const;

function getWeightClass(weightStr: string): string {
  const weight = parseInt(weightStr.replace(/[^0-9]/g, ''));
  if (isNaN(weight)) return 'Unknown';
  if (weight <= 115) return 'Strawweight';
  if (weight <= 125) return 'Flyweight';
  if (weight <= 135) return 'Bantamweight';
  if (weight <= 145) return 'Featherweight';
  if (weight <= 155) return 'Lightweight';
  if (weight <= 170) return 'Welterweight';
  if (weight <= 185) return 'Middleweight';
  if (weight <= 205) return 'Light Heavyweight';
  return 'Heavyweight';
}

function parseHeight(heightStr: string): number | null {
  if (!heightStr || heightStr === '--') return null;
  const match = heightStr.match(/(\d+)'\s*(\d+)"/);
  if (match) {
    return parseInt(match[1]) * 12 + parseInt(match[2]);
  }
  return null;
}

function parseReach(reachStr: string): number | null {
  if (!reachStr || reachStr === '--') return null;
  const reach = parseFloat(reachStr.replace(/"/g, ''));
  return isNaN(reach) ? null : reach;
}

function parseWins(record: string): number | null {
  if (!record) return null;
  const parts = record.split('-');
  return parts.length >= 1 ? parseInt(parts[0]) : null;
}

function parseLosses(record: string): number | null {
  if (!record) return null;
  const parts = record.split('-');
  return parts.length >= 2 ? parseInt(parts[1]) : null;
}

const getDailyFighter = (fighters: Fighter[], day: string) => {
  const priorityPool = fighters.filter(f => f.isPriority);
  const pool = priorityPool.length > 0 ? priorityPool : fighters.slice(0, 500);
  
  return pool[getDailyIndex(new Date(day), pool.length)];
};

const StatWithArrow: React.FC<{
  value: string | number;
  guessNum: number | null;
  targetNum: number | null;
  arrowType: 'wins' | 'losses' | 'neutral';
}> = ({ value, guessNum, targetNum, arrowType }) => {
  if (guessNum === null || targetNum === null || guessNum === targetNum) {
    return <span>{value}</span>;
  }
  
  const isUp = targetNum > guessNum;
  let arrowColor = '#ffffff';

  if (arrowType === 'wins') {
    arrowColor = isUp ? 'var(--correct)' : 'var(--accent)';
  } else if (arrowType === 'losses') {
    arrowColor = isUp ? 'var(--accent)' : 'var(--correct)';
  }

  return (
    <div className="stat-with-arrow">
      <span>{value}</span>
      <span style={{ 
        color: arrowColor, 
        fontWeight: 900, 
        fontSize: '14px',
        textShadow: `
          1.5px 1.5px 0 #000, 
          -1.5px -1.5px 0 #000, 
          1.5px -1.5px 0 #000, 
          -1.5px 1.5px 0 #000,
          0 1.5px 0 #000,
          0 -1.5px 0 #000,
          1.5px 0 0 #000,
          -1.5px 0 0 #000
        `
      }}>
        {isUp ? '↑' : '↓'}
      </span>
    </div>
  );
};

const Game: React.FC<{ day: string }> = ({ day }) => {
  const targetFighter = useMemo(() => getDailyFighter(allFighters, day), [day]);

  const [savedGame] = useState<SavedGame | null>(() => readSavedGame(day));
  const [query, setQuery] = useState('');
  const [guesses, setGuesses] = useState<Fighter[]>(() => savedGame?.guesses ?? []);
  const [gameState, setGameState] = useState<GameState>(() => savedGame?.state ?? 'playing');
  const [showSuggestions, setShowSuggestions] = useState(false);
  const [hintEnabled, setHintEnabled] = useState(() => savedGame?.hintEnabled ?? true);
  const [showToast, setShowToast] = useState(false);
  const [toastMessage, setToastMessage] = useState('');

  const triggerToast = (msg: string) => {
    setToastMessage(msg);
    setShowToast(true);
    setTimeout(() => setShowToast(false), 3000);
  };

  useEffect(() => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify({
      date: day,
      guesses,
      state: gameState,
      hintEnabled
    }));
  }, [day, guesses, gameState, hintEnabled]);

  const suggestions = useMemo(() => {
    if (query.length < 2) return [];
    return allFighters
      .filter(f => 
        `${f.firstName} ${f.lastName}`.toLowerCase().includes(query.toLowerCase()) &&
        !guesses.some(g => g.lastName === f.lastName && g.firstName === f.firstName)
      )
      .slice(0, 5);
  }, [query, guesses]);

  const handleGuess = (fighter: Fighter) => {
    const newGuesses = [fighter, ...guesses];
    setGuesses(newGuesses);
    setQuery('');
    setShowSuggestions(false);

    const isCorrect = fighter.firstName === targetFighter.firstName && fighter.lastName === targetFighter.lastName;
    setGameState(nextGameState(isCorrect, newGuesses.length));
  };

  const getFeedback = (fighter: Fighter, category: typeof CATEGORIES[number]) => {
    const target = targetFighter;
    
    switch (category.key) {
      case 'name':
        return fighter.firstName === target.firstName && fighter.lastName === target.lastName ? 'correct' : 'incorrect';
      case 'gender':
        return fighter.gender === target.gender ? 'correct' : 'incorrect';
      case 'nickname':
        return (fighter.nickname || '') === (target.nickname || '') ? 'correct' : 'incorrect';
      case 'height':
        return parseHeight(fighter.height) === parseHeight(target.height) ? 'correct' : 'incorrect';
      case 'reach':
        return parseReach(fighter.reach) === parseReach(target.reach) ? 'correct' : 'incorrect';
      case 'weightClass':
        return getWeightClass(fighter.weight) === getWeightClass(target.weight) ? 'correct' : 'incorrect';
      case 'stance':
        return (fighter.stance || 'Unknown') === (target.stance || 'Unknown') ? 'correct' : 'incorrect';
      case 'wins':
        return parseWins(fighter.record) === parseWins(target.record) ? 'correct' : 'incorrect';
      case 'losses':
        return parseLosses(fighter.record) === parseLosses(target.record) ? 'correct' : 'incorrect';
      case 'country': {
        const fCountry = fighter.country || 'N/A';
        const tCountry = target.country || 'N/A';
        if (fCountry === 'N/A' || tCountry === 'N/A') return 'incorrect';
        return fCountry === tCountry ? 'correct' : 'incorrect';
      }
      default:
        return 'incorrect';
    }
  };

  const handleCopyHistory = () => {
    let text = `GuessMMA - ${new Date().toLocaleDateString()}\n`;
    if (gameState === 'won') {
      text += `Guessed in ${guesses.length}/${MAX_GUESSES} tries!\n\n`;
    } else if (gameState === 'lost') {
      text += `Failed to guess the fighter (X/${MAX_GUESSES})\n\n`;
    } else {
      text += `Current game: ${guesses.length}/${MAX_GUESSES} tries\n\n`;
    }

    // Guesses are stored newest first, so we reverse them for chronological order
    [...guesses].reverse().forEach((guess, index) => {
      let row = '';
      CATEGORIES.forEach(cat => {
        const feedback = getFeedback(guess, cat);
        row += feedback === 'correct' ? '🟩' : '🟥';
      });
      text += `${index + 1}. ${row}\n`;
    });

    navigator.clipboard.writeText(text).then(() => {
      triggerToast('Results copied to clipboard!');
    }).catch(err => {
      console.error('Failed to copy: ', err);
      triggerToast('Failed to copy results.');
    });
  };

  const renderCellContent = (fighter: Fighter, category: typeof CATEGORIES[number]) => {
    const target = targetFighter;

    switch (category.key) {
      case 'name': 
        return (
          <div style={{ display: 'flex', flexDirection: 'column', lineHeight: '1.2' }}>
            <span>{fighter.firstName}</span>
            <span>{fighter.lastName}</span>
          </div>
        );
      case 'gender': 
        return fighter.gender || 'Unknown';
      case 'nickname': 
        return fighter.nickname ? `"${fighter.nickname}"` : 'None';
      case 'height': 
        return fighter.height || '--';
      case 'reach': 
        return fighter.reach || '--';
      case 'weightClass': 
        return getWeightClass(fighter.weight);
      case 'stance': 
        return fighter.stance || 'None';
      case 'wins': {
        const w = parseWins(fighter.record);
        return (
          <StatWithArrow 
            value={w !== null ? w : '--'} 
            guessNum={w} 
            targetNum={parseWins(target.record)} 
            arrowType="wins" 
          />
        );
      }
      case 'losses': {
        const l = parseLosses(fighter.record);
        return (
          <StatWithArrow 
            value={l !== null ? l : '--'} 
            guessNum={l} 
            targetNum={parseLosses(target.record)} 
            arrowType="losses" 
          />
        );
      }
      case 'country': 
        return fighter.country || 'N/A';
      default: return '';
    }
  };

  return (
    <div className="app-container">
      <AnimatePresence>
        {showToast && (
          <motion.div 
            className="toast"
            initial={{ opacity: 0, y: 20, x: '-50%' }}
            animate={{ opacity: 1, y: 0, x: '-50%' }}
            exit={{ opacity: 0, y: -20, x: '-50%' }}
          >
            {toastMessage}
          </motion.div>
        )}
      </AnimatePresence>

      <header>
        <h1>GUESS<span className="accent">MMA</span></h1>
        <div className="header-icons">
          <button className="icon-container" aria-label="Information">
            <Info size={20} />
            <div className="tooltip">This game is fan made. The game resets everyday with a different answer at midnight.</div>
          </button>
          <button className="icon-container" onClick={handleCopyHistory} aria-label="Copy game history">
            <History size={20} />
            <div className="tooltip">Click to copy your game results</div>
          </button>
        </div>
      </header>

      <main>
        {gameState === 'playing' ? (
          <div className="search-section">
            <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '8px', fontSize: '14px', color: 'var(--grey-light)' }}>
              <span>Guess {guesses.length + 1} of {MAX_GUESSES}</span>
              <span>{MAX_GUESSES - guesses.length} Guesses Left</span>
            </div>
            <div className="search-wrapper">
              <Search className="search-icon" size={20} />
              <input
                type="text"
                placeholder="Guess a UFC fighter..."
                aria-label="Search for a UFC fighter"
                value={query}
                onChange={(e) => {
                  setQuery(e.target.value);
                  setShowSuggestions(true);
                }}
                onFocus={() => setShowSuggestions(true)}
              />
              <AnimatePresence>
                <div id="suggestions-desc" className="sr-only">List of matching UFC fighters</div>
                {showSuggestions && suggestions.length > 0 && (
                  <motion.ul 
                    className="suggestions"
                    role="listbox"
                    aria-label="Fighter suggestions"
                    initial={{ opacity: 0, y: -10 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -10 }}
                  >
                    {suggestions.map((f, i) => (
                      <li 
                        key={i} 
                        onClick={() => handleGuess(f)}
                        role="option"
                        tabIndex={0}
                        onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') handleGuess(f); }}
                      >
                        {f.firstName} {f.lastName} {f.nickname && <span className="nickname">"{f.nickname}"</span>}
                      </li>
                    ))}
                  </motion.ul>
                )}
              </AnimatePresence>
            </div>
            {shouldShowHint(hintEnabled, guesses.length) && (
              <div className="hint-banner">
                💡 <strong>Hint:</strong> The fighter fights out of <strong>{targetFighter.country && targetFighter.country !== 'N/A' ? targetFighter.country : 'an Unknown location'}</strong> and is a <strong>{getWeightClass(targetFighter.weight)}</strong>.
              </div>
            )}
          </div>
        ) : (
          <div className={clsx("result-banner", gameState)}>
            {gameState === 'won' ? (
              <h2><Trophy /> Spectacular!</h2>
            ) : (
              <h2>Game Over. The fighter was {targetFighter.firstName} {targetFighter.lastName}</h2>
            )}
            <p>Come back tomorrow for a new fighter.</p>
          </div>
        )}

        {guesses.length === 0 && gameState === 'playing' && (
          <div className="empty-state">
            <h3>Guess fighter to start game</h3>
            <p className="rules-text">
              You have <strong>{MAX_GUESSES} guesses</strong> to find the daily fighter.<br/>
              After {HINT_AFTER} incorrect guesses, you will receive a hint.
            </p>
            <label className="hint-toggle">
              <input 
                type="checkbox" 
                checked={hintEnabled} 
                onChange={(e) => setHintEnabled(e.target.checked)} 
              />
              Enable Hint
            </label>
            <div className="legend">
              <div className="legend-item">
                <span className="legend-box correct"></span> Correct
                <span className="legend-box incorrect" style={{marginLeft: '12px'}}></span> Wrong
              </div>
              <div className="legend-item">
                <strong>Wins:</strong> <span style={{color: 'var(--correct)'}}>↑</span> More Wins | <span style={{color: 'var(--accent)'}}>↓</span> Less Wins
              </div>
              <div className="legend-item">
                <strong>Losses:</strong> <span style={{color: 'var(--correct)'}}>↓</span> Less Losses | <span style={{color: 'var(--accent)'}}>↑</span> More Losses
              </div>
            </div>
          </div>
        )}

        <div className="guesses-container">
          <div className="guesses-list" style={{ display: guesses.length > 0 ? 'flex' : 'none' }}>
            <div className="categories-header">
              {CATEGORIES.map(cat => (
                <div key={cat.label} className="cat-label">{cat.label}</div>
              ))}
            </div>
            <AnimatePresence>
              {guesses.map((guess, i) => (
                <motion.div 
                  key={guesses.length - i}
                  className="guess-row"
                  initial={{ opacity: 0, x: -20 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ delay: 0.1 }}
                >
                  {CATEGORIES.map((cat, j) => {
                    const feedback = getFeedback(guess, cat);
                    return (
                      <motion.div 
                        key={cat.key}
                        className={clsx("guess-box", feedback)}
                        initial={{ rotateY: 90 }}
                        animate={{ rotateY: 0 }}
                        transition={{ delay: j * 0.05 + 0.1 }}
                      >
                        {renderCellContent(guess, cat)}
                      </motion.div>
                    );
                  })}
                </motion.div>
              ))}
            </AnimatePresence>
          </div>
        </div>
      </main>

      <footer>
        <p>Daily MMA Fighter Guessing Game</p>
      </footer>
    </div>
  );
};

// Watches the calendar date and starts a fresh game when it changes, even if the tab stays open.
const App: React.FC = () => {
  const [day, setDay] = useState(() => new Date().toDateString());

  useEffect(() => {
    const checkDay = () => setDay(new Date().toDateString());
    const timer = setInterval(checkDay, 1000);
    document.addEventListener('visibilitychange', checkDay);
    return () => {
      clearInterval(timer);
      document.removeEventListener('visibilitychange', checkDay);
    };
  }, []);

  return <Game key={day} day={day} />;
};

export default App;
