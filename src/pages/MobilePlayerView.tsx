import { useEffect, useState } from 'react';
import { BrandMark } from '../components/BrandMark';
import { ConnectionStatus } from '../components/ConnectionStatus';
import { MarketChart } from '../components/MarketChart';
import { MobileVotePanel } from '../components/MobileVotePanel';
import { OfflineBanner } from '../components/OfflineBanner';
import { TradeTicket } from '../components/TradeTicket';
import { formatCurrency, formatNumber, formatPercent } from '../components/format';
import type { BrandInfo, ChartPoint, ConnectionState, EventView, MarketSnapshot, PlayerPortfolio, QuoteView, TradeSide } from '../components/ui-types';
import '../styles/bankerbres.css';
import '../styles/terminal.css';
import '../styles/mobile.css';

export interface MobilePlayerViewProps {
  brand: BrandInfo;
  market: MarketSnapshot;
  portfolio: PlayerPortfolio;
  quote: QuoteView;
  chartPoints: ChartPoint[];
  event: EventView;
  phase: string;
  transitionAt?: number | null;
  round: number;
  totalRounds: number;
  votesCast: number;
  playerCount: number;
  connection: ConnectionState;
  tradeBusy?: boolean;
  onTradeSideChange: (side: TradeSide) => void;
  onQuantityChange: (quantity: number) => void;
  onConfirmTrade: () => void;
  onRefreshQuote?: () => void;
  onSelectVote: (optionId: string) => void;
  onRetryConnection?: () => void;
}

export function MobilePlayerView({ brand, market, portfolio, quote, chartPoints, event, phase, transitionAt, round, totalRounds, votesCast, playerCount, connection, tradeBusy = false, onTradeSideChange, onQuantityChange, onConfirmTrade, onRefreshQuote, onSelectVote, onRetryConnection }: MobilePlayerViewProps) {
  const [secondsRemaining, setSecondsRemaining] = useState(0);
  useEffect(() => {
    if (phase !== 'result' || transitionAt === null || transitionAt === undefined) { setSecondsRemaining(0); return; }
    const update = () => setSecondsRemaining(Math.max(0, Math.ceil((transitionAt - Date.now()) / 1_000)));
    update();
    const timer = window.setInterval(update, 250);
    return () => window.clearInterval(timer);
  }, [phase, transitionAt]);

  const isDecision = phase === 'decision';
  const isTrading = phase === 'result' && market.isOpen;
  const hasVoted = event.options.some((option) => option.selected);

  return (
    <main className="mobile-shell player-view">
      <OfflineBanner visible={connection === 'offline'} onRetry={onRetryConnection} />
      <header className="mobile-market-header"><BrandMark brand={brand} compact /><div><span>Runde {round}/{totalRounds}</span><ConnectionStatus state={connection} compact /></div></header>
      <section className="portfolio-strip" aria-labelledby="portfolio-title">
        <div className="portfolio-main"><small id="portfolio-title">Gesamtvermögen · {portfolio.playerName}</small><strong>{formatCurrency(portfolio.wealth)}</strong></div>
        <dl><div><dt>Bargeld</dt><dd>{formatCurrency(portfolio.cash)}</dd></div><div><dt>Aktien</dt><dd>{formatNumber(portfolio.shares)}</dd></div></dl>
      </section>

      <div className="mobile-phase-content" aria-live="polite">
        {isDecision && <>
          <div className={`mobile-phase-banner mobile-phase-banner--vote${hasVoted ? ' complete' : ''}`} role="status">
            <strong>{hasVoted ? 'Stimme abgegeben' : 'Jetzt abstimmen'}</strong>
            <span>{hasVoted ? `${votesCast}/${playerCount} Stimmen · warte auf die anderen` : 'Der Handel ist bis zum Ergebnis gesperrt'}</span>
          </div>
          <MobileVotePanel event={event} round={round} totalRounds={totalRounds} onSelectOption={onSelectVote} />
        </>}

        {isTrading && <>
          <section className="mobile-result-summary" aria-labelledby={`mobile-result-${event.id}`}>
            <div><span>ERGEBNIS · HANDEL JETZT OFFEN</span><strong>{secondsRemaining}</strong></div>
            <h2 id={`mobile-result-${event.id}`}>{event.title}</h2>
            <p>{event.description}</p>
          </section>
          <section className="mobile-trade-market" aria-label="Aktueller Aktienkurs">
            <div><small>{brand.ticker} · NOCH {secondsRemaining} SEKUNDEN</small><strong>{formatCurrency(market.price, 2)}</strong><span className={market.changePercent >= 0 ? 'positive' : 'negative'}>{formatPercent(market.changePercent)}</span></div>
            <MarketChart points={chartPoints.slice(-20)} compact showDecisionMarkers={false} />
          </section>
          <TradeTicket quote={quote} busy={tradeBusy} disabled={connection !== 'online'} onSideChange={onTradeSideChange} onQuantityChange={onQuantityChange} onConfirm={onConfirmTrade} onRefreshQuote={onRefreshQuote} />
        </>}

        {!isDecision && !isTrading && <section className="mobile-phase-waiting" role="status">
          <span>{phase === 'paused' ? 'SPIEL PAUSIERT' : 'GLEICH GEHT ES LOS'}</span>
          <h2>{phase === 'paused' ? 'Kurze Verschnaufpause.' : 'Schau zum Host-Bildschirm.'}</h2>
          <p>{phase === 'paused' ? 'Abstimmen und Handeln sind vorübergehend gesperrt.' : 'Nach der Einführung erscheint die erste Abstimmung automatisch auf deinem Handy.'}</p>
        </section>}
      </div>
    </main>
  );
}
