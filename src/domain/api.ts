import {
  advanceToNextRound,
  castVote,
  closeVoting,
  createInitialGameState,
  pauseGame,
  processOrder,
  resumeGame,
} from './game';
import { maximumBuyQuantity, quoteOrder } from './market';
import { DomainError, type FinalResults, type GameState } from './types';

/** Integrationsfreundliche Namen; alle Mutationen liefern einen neuen GameState. */
export const createInitialGame = createInitialGameState;
export const executeOrder = processOrder;
export const changeVote = castVote;
export const closeVotingEarly = (state: GameState, now = Date.now()): GameState => closeVoting(state, true, now);
export const quote = quoteOrder;
export const maxBuy = maximumBuyQuantity;

export function getFinalResults(state: GameState): FinalResults {
  if (state.phase !== 'finished' || state.finalResults === null) {
    throw new DomainError('GAME_NOT_FINISHED', 'Die Schlussresultate sind noch nicht verfügbar.');
  }
  return state.finalResults;
}

export const bankerBresEngine = Object.freeze({
  createInitialGame,
  executeOrder,
  castVote,
  changeVote,
  closeVotingEarly,
  advanceToNextRound,
  pause: pauseGame,
  resume: resumeGame,
  quote,
  maxBuy,
  getFinalResults,
});
