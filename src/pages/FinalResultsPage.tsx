import { BrandMark } from '../components/BrandMark';
import { MarketChart } from '../components/MarketChart';
import { formatCurrency, formatNumber, formatPercent, formatSignedCurrency } from '../components/format';
import type { AwardView, BrandInfo, ChartPoint, RankingEntry } from '../components/ui-types';
import '../styles/bankerbres.css';
import '../styles/results.css';

export interface FinalResultsPageProps {
  brand: BrandInfo;
  ranking: RankingEntry[];
  awards: AwardView[];
  chartPoints: ChartPoint[];
  finalMarketValue: number;
  compact?: boolean;
  onNewGame?: () => void;
}

export function FinalResultsPage({ brand, ranking, awards, chartPoints, finalMarketValue, compact = false, onNewGame }: FinalResultsPageProps) {
  const podium = ranking.slice(0, 3);
  return (
    <main className={`final-page${compact ? ' final-page--compact' : ''}`}>
      <header><BrandMark brand={brand} compact={compact} /><div><small>BÖRSE GESCHLOSSEN</small><strong>Schlusswert {formatCurrency(finalMarketValue)}</strong></div></header>
      <section className="final-hero"><p className="section-kicker">SCHLUSSGLOCKE · {brand.ticker}</p><h1>Die Unternehmensbörse ist entschieden.</h1><p>Gute Entscheidungen waren optional. Das beste Depot nicht.</p></section>
      <section className="podium" aria-label="Podium">
        {podium.map((entry) => <article key={entry.id} className={`podium-entry podium-entry--${entry.rank}`}><span className="podium-entry__rank">{entry.rank}</span><div><small>{entry.rank === 1 ? 'WOLF OF WALL STREET' : `${entry.rank}. PLATZ`}</small><h2>{entry.name}</h2><strong>{formatCurrency(entry.wealth)}</strong><span className={entry.profitAmount >= 0 ? 'positive' : 'negative'}>{formatSignedCurrency(entry.profitAmount)} · {formatPercent(entry.profitPercent)}</span></div></article>)}
      </section>
      <div className="final-grid">
        <section className="ranking-panel" aria-labelledby="ranking-title"><header><h2 id="ranking-title">Schlussrangliste</h2><span>{ranking.length} Teilnehmende</span></header><div className="ranking-table" role="table">
          <div className="ranking-row ranking-row--head" role="row"><span>Rang</span><span>Name</span><span>Vermögen</span><span>G/V</span><span>Aktien</span><span>Bargeld</span></div>
          {ranking.map((entry) => <div className={`ranking-row${entry.isCurrentPlayer ? ' ranking-row--current' : ''}`} role="row" key={entry.id}><strong>{String(entry.rank).padStart(2, '0')}</strong><span>{entry.name}{entry.isCurrentPlayer && <small>DU</small>}</span><strong>{formatCurrency(entry.wealth)}</strong><span className={entry.profitAmount >= 0 ? 'positive' : 'negative'}>{formatSignedCurrency(entry.profitAmount)}</span><span>{formatNumber(entry.shares)}</span><span>{formatCurrency(entry.cash)}</span></div>)}
        </div></section>
        <section className="final-chart" aria-labelledby="final-chart-title"><header><h2 id="final-chart-title">Vollständiger Kursverlauf</h2><strong>{formatCurrency(chartPoints.at(-1)?.price ?? 0, 2)}</strong></header><MarketChart points={chartPoints} /></section>
      </div>
      <section className="awards" aria-labelledby="awards-title"><header><div><p className="section-kicker">SONDERAUSZEICHNUNGEN</p><h2 id="awards-title">Ehre, wem Ehre gebührt</h2></div><span>Drei Fakten. Drei freche Wahrheiten.</span></header><div>{awards.map((award, index) => <article className={index < 3 ? 'award--funny' : ''} key={award.id}><span>{award.title.slice(0, 2).toUpperCase()}</span><small>{index < 3 ? 'NICHT GANZ ERNST · ' : ''}{award.title}</small><strong>{award.playerName}</strong><p>{award.detail}</p></article>)}</div></section>
      {onNewGame && <footer><button className="primary-button" type="button" onClick={onNewGame}>Neue Partie erstellen</button></footer>}
    </main>
  );
}
