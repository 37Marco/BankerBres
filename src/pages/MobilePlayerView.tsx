import { useState } from 'react';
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

export function MobilePlayerView({ brand, market, portfolio, quote, chartPoints, event, round, totalRounds, votesCast, playerCount, connection, tradeBusy = false, onTradeSideChange, onQuantityChange, onConfirmTrade, onRefreshQuote, onSelectVote, onRetryConnection }: MobilePlayerViewProps) {
  const [activeTab, setActiveTab] = useState<'trade' | 'vote'>('trade');
  const voteOpen = event.options.some((option) => !option.disabled) && !event.options.some((option) => option.selected);
  return (
    <main className="mobile-shell player-view">
      <OfflineBanner visible={connection === 'offline'} onRetry={onRetryConnection} />
      <header className="mobile-market-header"><BrandMark brand={brand} compact /><div><span>Runde {round}/{totalRounds}</span><ConnectionStatus state={connection} compact /></div></header>
      <section className="portfolio-strip" aria-labelledby="portfolio-title">
        <div className="portfolio-main"><small id="portfolio-title">Gesamtvermögen · {portfolio.playerName}</small><strong>{formatCurrency(portfolio.wealth)}</strong></div>
        <dl><div><dt>Bargeld</dt><dd>{formatCurrency(portfolio.cash)}</dd></div><div><dt>Aktien</dt><dd>{formatNumber(portfolio.shares)}</dd></div></dl>
      </section>
      <nav className="mobile-tabs" aria-label="Spielbereiche"><button aria-pressed={activeTab === 'trade'} className={activeTab === 'trade' ? 'active' : ''} type="button" onClick={() => setActiveTab('trade')}>Handeln</button><button aria-pressed={activeTab === 'vote'} className={`${activeTab === 'vote' ? 'active ' : ''}${voteOpen ? 'vote-open' : ''}`} type="button" onClick={() => setActiveTab('vote')}>Abstimmen <span>{event.options.some((option) => option.selected) ? '✓' : `${votesCast}/${playerCount}`}</span></button></nav>
      <div className="mobile-tab-content" aria-live="polite">
        {activeTab === 'trade' ? <>
          <section className="mobile-trade-market" aria-label="Aktueller Aktienkurs">
            <div><small>{brand.ticker} · {market.isOpen ? 'HANDEL OFFEN' : 'BÖRSE GESCHLOSSEN'}</small><strong>{formatCurrency(market.price, 2)}</strong><span className={market.changePercent >= 0 ? 'positive' : 'negative'}>{formatPercent(market.changePercent)}</span></div>
            <MarketChart points={chartPoints.slice(-20)} compact showDecisionMarkers={false} />
          </section>
          <TradeTicket quote={quote} busy={tradeBusy} disabled={!market.isOpen || connection !== 'online'} onSideChange={onTradeSideChange} onQuantityChange={onQuantityChange} onConfirm={onConfirmTrade} onRefreshQuote={onRefreshQuote} />
        </> : <MobileVotePanel event={event} round={round} totalRounds={totalRounds} onSelectOption={onSelectVote} />}
      </div>
    </main>
  );
}
