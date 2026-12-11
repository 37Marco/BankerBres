import { useCallback, useEffect, useState } from 'react';
import { gameConfig } from '../config/game';
import {
  advanceToNextRound,
  castVote,
  closeVoting,
  createInitialGameState,
  currentRound,
  finishIntroduction,
  maximumPlayerBuyQuantity,
  pauseGame,
  processOrder,
  resumeGame,
  type GameState,
  type OrderSide,
} from '../domain';

const DEMO_STORAGE_KEY = 'bankerbres:demo:v1';
const demoPlayers = [
  { id: 'demo-anna', name: 'Anna' },
  { id: 'demo-ben', name: 'Ben' },
  { id: 'demo-cem', name: 'Cem' },
  { id: 'demo-dina', name: 'Dina' },
  { id: 'demo-elias', name: 'Elias' },
  { id: 'demo-fabienne', name: 'Fabienne' },
] as const;

function newDemoState(): GameState {
  return createInitialGameState('DEMO24', demoPlayers, 'bankerbres-demo-seed');
}

function restoreDemoState(): GameState {
  try {
    const raw = localStorage.getItem(DEMO_STORAGE_KEY);
    if (raw !== null) {
      const value = JSON.parse(raw) as GameState;
      if (value.id === 'DEMO24' && Array.isArray(value.rounds)) return value;
    }
  } catch {
    // Ein beschädigter lokaler Demostand darf den Start nicht verhindern.
  }
  return newDemoState();
}

function demoTrade(state: GameState, playerId: string): GameState {
  if (!state.marketOpen || state.phase === 'paused') return state;
  const player = state.players[playerId];
  if (player === undefined) return state;
  const roundNumber = currentRound(state).number;
  const discriminator = state.marketRevision + roundNumber + state.playerOrder.indexOf(playerId);
  let side: OrderSide = 'sell';
  let maximum = player.shares;
  if (state.availableShares > 0 && player.cashCents > 0 && discriminator % 3 !== 0) {
    side = 'buy';
    maximum = maximumPlayerBuyQuantity(state, playerId);
  }
  if (maximum <= 0) return state;
  const quantity = Math.max(1, Math.min(maximum, 12 + (discriminator * 17) % 64));
  try {
    return processOrder(state, {
      id: `demo-${roundNumber}-${state.marketRevision}-${playerId}`,
      playerId,
      side,
      quantity,
      expectedMarketRevision: state.marketRevision,
      submittedAt: Date.now(),
    }).state;
  } catch {
    return state;
  }
}

export interface DemoController {
  state: GameState;
  introSecondsRemaining: number;
  resultSecondsRemaining: number;
  soundEnabled: boolean;
  skipIntroduction: () => void;
  togglePause: () => void;
  toggleSound: () => void;
  closeVote: () => void;
  reset: () => void;
}

export function useDemoGame(): DemoController {
  const [state, setState] = useState<GameState>(restoreDemoState);
  const [introSecondsRemaining, setIntroSecondsRemaining] = useState(Math.ceil(gameConfig.introductionDurationMs / 1_000));
  const [resultSecondsRemaining, setResultSecondsRemaining] = useState(Math.ceil(gameConfig.resultDisplayMs / 1_000));
  const [soundEnabled, setSoundEnabled] = useState(false);
  useEffect(() => {
    localStorage.setItem(DEMO_STORAGE_KEY, JSON.stringify(state));
  }, [state]);

  useEffect(() => {
    if (state.phase !== 'introduction') return;
    const timer = window.setInterval(() => {
      setIntroSecondsRemaining((seconds) => {
        if (seconds <= 1) {
          setState((current) => current.phase === 'introduction' ? finishIntroduction(current) : current);
          return 0;
        }
        return seconds - 1;
      });
    }, 1_000);
    return () => window.clearInterval(timer);
  }, [state.phase]);

  useEffect(() => {
    if (state.phase !== 'decision') return;
    const timer = window.setTimeout(() => {
      setState((current) => {
        if (current.phase !== 'decision') return current;
        const round = currentRound(current);
        const nextVoter = current.playerOrder.find((id) => round.votes[id] === undefined);
        if (nextVoter === undefined) return current;
        const traded = (round.number + current.playerOrder.indexOf(nextVoter)) % 2 === 0
          ? demoTrade(current, nextVoter)
          : current;
        const freshRound = currentRound(traded);
        const option = freshRound.event.options[(freshRound.number + traded.playerOrder.indexOf(nextVoter)) % freshRound.event.options.length];
        return option === undefined ? traded : castVote(traded, nextVoter, option.id);
      });
    }, 700);
    return () => window.clearTimeout(timer);
  }, [state.phase, state.updatedAt]);

  useEffect(() => {
    if (state.phase !== 'result') return;
    setResultSecondsRemaining(Math.ceil(gameConfig.resultDisplayMs / 1_000));
    const tradeTimer = window.setInterval(() => {
      setState((current) => {
        if (current.phase !== 'result') return current;
        const playerId = current.playerOrder[current.marketRevision % current.playerOrder.length];
        return playerId === undefined ? current : demoTrade(current, playerId);
      });
    }, 1_100);
    const countdown = window.setInterval(() => setResultSecondsRemaining((seconds) => Math.max(0, seconds - 1)), 1_000);
    const nextRound = window.setTimeout(() => {
      setState((current) => current.phase === 'result' ? advanceToNextRound(current) : current);
    }, gameConfig.resultDisplayMs);
    return () => {
      window.clearInterval(tradeTimer);
      window.clearInterval(countdown);
      window.clearTimeout(nextRound);
    };
  }, [state.phase, state.rounds.length]);

  const skipIntroduction = useCallback(() => {
    setIntroSecondsRemaining(0);
    setState((current) => current.phase === 'introduction' ? finishIntroduction(current) : current);
  }, []);

  const togglePause = useCallback(() => {
    setState((current) => current.phase === 'paused' ? resumeGame(current) : pauseGame(current));
  }, []);

  const closeVote = useCallback(() => {
    setState((current) => {
      if (current.phase !== 'decision' || Object.keys(currentRound(current).votes).length === 0) return current;
      return closeVoting(current, true);
    });
  }, []);

  const reset = useCallback(() => {
    const replacement = newDemoState();
    setIntroSecondsRemaining(Math.ceil(gameConfig.introductionDurationMs / 1_000));
    setResultSecondsRemaining(Math.ceil(gameConfig.resultDisplayMs / 1_000));
    localStorage.setItem(DEMO_STORAGE_KEY, JSON.stringify(replacement));
    setState(replacement);
  }, []);

  return {
    state,
    introSecondsRemaining,
    resultSecondsRemaining,
    soundEnabled,
    skipIntroduction,
    togglePause,
    toggleSound: () => setSoundEnabled((enabled) => !enabled),
    closeVote,
    reset,
  };
}
