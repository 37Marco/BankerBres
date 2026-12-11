import { BrandMark } from '../components/BrandMark';
import { HostMenu, type HostMenuProps } from '../components/HostMenu';
import { MarketChart } from '../components/MarketChart';
import { formatCurrency, formatPercent } from '../components/format';
import type { BrandInfo, ChartPoint, RoundResultViewModel, TradeFeedItem } from '../components/ui-types';
import '../styles/bankerbres.css';
import '../styles/results.css';

export interface RoundResultPageProps {
  brand: BrandInfo;
  result: RoundResultViewModel;
  chartPoints: ChartPoint[];
  secondsToNextRound?: number;
  isFinalRound?: boolean;
  hostMenu?: HostMenuProps;
  latestTrade?: TradeFeedItem;
}

export function RoundResultPage({ brand, result, chartPoints, secondsToNextRound = 10, isFinalRound = false, hostMenu, latestTrade }: RoundResultPageProps) {
  const positive = result.changePercent >= 0;
  const initialTradeRef = useRef(latestTrade?.id);
  const [tradePopup, setTradePopup] = useState<TradeFeedItem | null>(null);
  useEffect(() => {
    if (!latestTrade || latestTrade.id === initialTradeRef.current) return;
    initialTradeRef.current = latestTrade.id;
    setTradePopup(latestTrade);
    const timer = window.setTimeout(() => setTradePopup(null), 2600);
    return () => window.clearTimeout(timer);
  }, [latestTrade]);
  return (
    <main className="result-page">
      {tradePopup && <div className={`result-trade-popup ${tradePopup.side}`} role="status"><small>LIVE-ORDER</small><strong>{tradePopup.side === 'buy' ? 'GEKAUFT' : 'VERKAUFT'}</strong><span>{tradePopup.quantity} Aktien · {formatCurrency(tradePopup.price, 2)}</span></div>}
      <header>
        <BrandMark brand={brand} />
        <div className="result-page__controls">
          <span>Runde {result.round} / {result.totalRounds}</span>
          {hostMenu && <HostMenu {...hostMenu} />}
        </div>
      </header>
      <div className="result-layout">
        <section className="result-story"><p className="section-kicker">{positive ? 'DAS GING GUT' : 'DAS GING IN DIE HOSE'}</p><small className="result-story__event">{result.eventTitle}</small><h1>{result.winningOption}</h1><h2>{positive ? 'Warum das gut war' : 'Warum das schlecht war'}</h2><p>{result.consequence}</p><div className={`result-move ${positive ? 'positive' : 'negative'}`}><small>Kursreaktion</small><strong>{formatPercent(result.changePercent)}</strong><span>{formatCurrency(result.priceBefore, 2)} → {formatCurrency(result.priceAfter, 2)}</span></div></section>
        <section className="result-chart"><div className="result-live"><i /> MARKT LIVE · HANDEL BLEIBT OFFEN</div><MarketChart points={chartPoints} /><div><span>Kurs bewegt sich mit jedem Handel</span><strong>{formatCurrency(chartPoints.at(-1)?.price ?? result.priceAfter, 2)}</strong></div></section>
        <section className="result-votes" aria-labelledby="result-votes-title"><h2 id="result-votes-title">Stimmenverteilung</h2>{result.voteDistribution.map((item) => <div className="vote-result" key={item.id}><div><span>{item.label}</span><strong>{item.votes} Stimmen · {item.percent}%</strong></div><div><span style={{ width: `${item.percent}%` }} /></div></div>)}</section>
      </div>
      <footer><div className="countdown-ring" style={{ '--progress': `${Math.max(0, secondsToNextRound) * 10}%` } as React.CSSProperties}>{secondsToNextRound}</div><span>{isFinalRound ? 'Börsenschluss wird vorbereitet' : '10 Sekunden Live-Handel · nächste Entscheidung folgt automatisch'}</span></footer>
    </main>
  );
}
import { useEffect, useRef, useState } from 'react';
