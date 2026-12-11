import { BrandMark } from '../components/BrandMark';
import { ConnectionStatus } from '../components/ConnectionStatus';
import { HostMenu, type HostMenuProps } from '../components/HostMenu';
import { MarketChart } from '../components/MarketChart';
import { NewsTicker } from '../components/NewsTicker';
import { TransactionFeed } from '../components/TransactionFeed';
import { formatCurrency, formatNumber, formatPercent } from '../components/format';
import type { BrandInfo, ChartPoint, ConnectionState, MarketSnapshot, TradeFeedItem } from '../components/ui-types';
import '../styles/bankerbres.css';
import '../styles/terminal.css';

export interface DesktopHostTerminalProps {
  brand: BrandInfo;
  market: MarketSnapshot;
  chartPoints: ChartPoint[];
  round: number;
  totalRounds: number;
  playerCount: number;
  connectedPlayers: number;
  connection: ConnectionState;
  transactions: TradeFeedItem[];
  tickerItems?: string[];
  hostMenu: HostMenuProps;
  paused?: boolean;
}

export function DesktopHostTerminal({ brand, market, chartPoints, round, totalRounds, playerCount, connectedPlayers, connection, transactions, tickerItems = [], hostMenu, paused = false }: DesktopHostTerminalProps) {
  const positive = market.changeAmount >= 0;
  return (
    <main className="terminal-shell">
      <header className="market-header">
        <BrandMark brand={brand} compact />
        <div className="market-instrument"><img src={brand.logoUrl ?? '/industry-icons/general.svg'} alt="" /><span><small>{brand.breweryName}</small><strong>{brand.ticker} <em>{market.isOpen ? 'OPEN' : 'CLOSED'}</em></strong></span></div>
        <dl className="market-metrics">
          <div className="market-price"><dt>Aktienkurs</dt><dd>{formatCurrency(market.price, 2)}</dd></div>
          <div className={positive ? 'positive' : 'negative'}><dt>Seit Start</dt><dd>{formatPercent(market.changePercent)}</dd><small>{positive ? '+' : ''}{formatCurrency(market.changeAmount, 2)}</small></div>
          <div><dt>Unternehmenswert</dt><dd>{formatCurrency(market.marketValue)}</dd></div>
          <div><dt>Verfügbar</dt><dd>{formatNumber(market.availableShares)} <small>Aktien</small></dd></div>
        </dl>
        <div className="round-badge"><small>RUNDE</small><strong>{String(round).padStart(2, '0')}</strong><span>/ {String(totalRounds).padStart(2, '0')}</span></div>
        <HostMenu {...hostMenu} />
      </header>
      <div className="terminal-statusbar"><ConnectionStatus state={connection} /><span>{connectedPlayers} / {playerCount} Geräte online</span><span className={market.isOpen ? 'market-open' : 'market-closed'}>Handel {market.isOpen ? 'geöffnet' : 'geschlossen'}</span><span className="terminal-clock">{new Date().toLocaleTimeString('de-CH', { hour: '2-digit', minute: '2-digit' })} CET</span></div>
      {paused && <div className="pause-overlay" role="status"><span>MARKT PAUSIERT</span><p>Orders und Rundenübergang sind vorübergehend angehalten.</p></div>}
      <div className="terminal-main">
        <section className="terminal-panel chart-panel" aria-labelledby="chart-title">
          <header><div><p className="section-kicker">{brand.ticker} · INTRADAY</p><h1 id="chart-title">Kursverlauf</h1></div><div className="chart-legend"><span className="decision-marker" /> Unternehmensentscheid</div></header>
          <MarketChart points={chartPoints} />
          <footer><span>START {formatCurrency(chartPoints[0]?.price ?? market.price, 2)}</span><span>AKTUELL {formatCurrency(market.price, 2)}</span></footer>
        </section>
        <TransactionFeed items={transactions} />
      </div>
      <NewsTicker items={tickerItems} />
    </main>
  );
}
