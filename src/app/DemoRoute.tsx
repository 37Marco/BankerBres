import { useEffect, useMemo, useRef, useState } from 'react';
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
import { cancelNarration, decisionNarration, resultNarration, speakNarration } from './narration';
import { playGameSound } from './sound';
import { setBackgroundMusicDucked, setBackgroundMusicMode, startBackgroundMusic, stopBackgroundMusic, type BackgroundMusicMode } from './backgroundMusic';
import type { GameState } from '../domain';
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

function demoMusicMode(state: GameState): BackgroundMusicMode {
  if (state.phase === 'introduction') return 'intro';
  if (state.phase === 'decision') return 'decision';
  if (state.phase === 'paused') return 'paused';
  if (state.phase === 'finished') return 'off';
  const resolution = currentRound(state).resolution;
  return resolution !== null && resolution.priceAfterCents < resolution.priceBeforeCents ? 'result-negative' : 'result-positive';
}

export function DemoRoute() {
  const demo = useDemoGame();
  const { state } = demo;
  const chart = useMemo(() => toChartView(state), [state]);
  const [narrationEnabled, setNarrationEnabled] = useState(false);
  const lastNarrationCue = useRef('');
  const toggleSound = () => {
    if (!demo.soundEnabled) { playGameSound('enabled'); startBackgroundMusic(demoMusicMode(state)); }
    else stopBackgroundMusic();
    demo.toggleSound();
  };
  const toggleNarration = () => setNarrationEnabled((current) => {
    const next = !current;
    if (next) {
      lastNarrationCue.current = '';
      speakNarration('Vorlesen ist eingeschaltet.');
    }
    else cancelNarration();
    return next;
  });

  useEffect(() => {
    if (!narrationEnabled) {
      cancelNarration();
      return;
    }
    if (state.phase === 'introduction') return;
    if (state.phase !== 'decision' && state.phase !== 'result') { cancelNarration(); return; }
    const round = currentRound(state);
    const cue = `${state.phase}:${round.number}`;
    if (lastNarrationCue.current === cue) return;
    lastNarrationCue.current = cue;
    if (state.phase === 'decision') speakNarration(decisionNarration(toEventView(state), round.number, gameConfig.rounds));
    else speakNarration(resultNarration(toRoundResultView(state)));
  }, [narrationEnabled, state]);

  useEffect(() => { if (demo.soundEnabled) setBackgroundMusicMode(demoMusicMode(state)); }, [demo.soundEnabled, state]);
  useEffect(() => setBackgroundMusicDucked(narrationEnabled), [narrationEnabled]);

  useEffect(() => () => { cancelNarration(); stopBackgroundMusic(); }, []);

  if (state.phase === 'introduction') {
    const durationPerSlide = gameConfig.introductionDurationMs / introSlides.length / 1_000;
    const elapsed = Math.max(0, gameConfig.introductionDurationMs / 1_000 - demo.introSecondsRemaining);
    const activeIndex = Math.min(introSlides.length - 1, Math.floor(elapsed / durationPerSlide));
    return <IntroPresentationPage brand={brandView} slides={introSlides} activeIndex={activeIndex} secondsRemaining={demo.introSecondsRemaining} onSkip={demo.skipIntroduction} soundEnabled={demo.soundEnabled} narrationEnabled={narrationEnabled} onToggleSound={toggleSound} onToggleNarration={toggleNarration} />;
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
          narrationEnabled,
          canCloseVote: false,
          onTogglePause: demo.togglePause,
          onToggleSound: toggleSound,
          onToggleNarration: toggleNarration,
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
    narrationEnabled,
    canCloseVote: state.phase === 'decision' && votesCast(state) > 0,
    onTogglePause: demo.togglePause,
    onToggleSound: toggleSound,
    onToggleNarration: toggleNarration,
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
