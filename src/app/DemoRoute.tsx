import { useMemo } from 'react';
import { gameConfig } from '../config/game';
import { currentRound } from '../domain';
import { useDemoGame } from '../demo/useDemoGame';
import {
  DesktopHostTerminal,
  FinalResultsPage,
  HostDecisionPage,
  IntroPresentationPage,
  RoundResultPage,
} from '../pages';
import { requestAppFullscreen } from './browser';
import {
  brandView,
  introSlides,
  tickerItems,
  toChartView,
  toEventView,
  toFinalViews,
  toMarketView,
  toRoundResultView,
  toTradeFeed,
  votesCast,
} from './viewModels';

export function DemoRoute() {
  const demo = useDemoGame();
  const { state } = demo;
  const chart = useMemo(() => toChartView(state), [state]);

  if (state.phase === 'introduction') {
    const durationPerSlide = gameConfig.introductionDurationMs / introSlides.length / 1_000;
    const elapsed = Math.max(0, gameConfig.introductionDurationMs / 1_000 - demo.introSecondsRemaining);
    const activeIndex = Math.min(introSlides.length - 1, Math.floor(elapsed / durationPerSlide));
    return <IntroPresentationPage brand={brandView} slides={introSlides} activeIndex={activeIndex} secondsRemaining={demo.introSecondsRemaining} onSkip={demo.skipIntroduction} />;
  }

  if (state.phase === 'finished') {
    const final = toFinalViews(state);
    return <FinalResultsPage brand={brandView} ranking={final.ranking} awards={final.awards} chartPoints={chart} finalMarketValue={final.finalMarketValue} onNewGame={demo.reset} />;
  }

  if (state.phase === 'result') {
    return (
      <RoundResultPage
        brand={brandView}
        result={toRoundResultView(state)}
        chartPoints={chart}
        secondsToNextRound={demo.resultSecondsRemaining}
        hostMenu={{
          paused: false,
          soundEnabled: demo.soundEnabled,
          canCloseVote: false,
          onTogglePause: demo.togglePause,
          onToggleSound: demo.toggleSound,
          onFullscreen: requestAppFullscreen,
          onReset: demo.reset,
        }}
      />
    );
  }

  const round = currentRound(state);
  const paused = state.phase === 'paused';
  const gameplayMenu = {
    paused,
    soundEnabled: demo.soundEnabled,
    canCloseVote: state.phase === 'decision' && votesCast(state) > 0,
    onTogglePause: demo.togglePause,
    onToggleSound: demo.toggleSound,
    onFullscreen: requestAppFullscreen,
    onCloseVote: demo.closeVote,
    onReset: () => { if (window.confirm('Lokale Demo wirklich zurücksetzen?')) demo.reset(); },
  };
  if (state.phase === 'decision') {
    return (
      <HostDecisionPage
        brand={brandView}
        market={toMarketView(state)}
        event={toEventView(state)}
        round={round.number}
        totalRounds={gameConfig.rounds}
        votesCast={votesCast(state)}
        playerCount={state.playerOrder.length}
        connectedPlayers={state.playerOrder.length}
        connection="online"
        onCloseVote={demo.closeVote}
        hostMenu={gameplayMenu}
      />
    );
  }
  return (
    <DesktopHostTerminal
      brand={brandView}
      market={toMarketView(state)}
      chartPoints={chart}
      round={round.number}
      totalRounds={gameConfig.rounds}
      playerCount={state.playerOrder.length}
      connectedPlayers={state.playerOrder.length}
      connection="online"
      transactions={toTradeFeed(state)}
      tickerItems={tickerItems}
      paused={paused}
      hostMenu={gameplayMenu}
    />
  );
}
