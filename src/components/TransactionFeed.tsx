import { ArrowDownIcon, ArrowUpIcon } from './icons';
import { formatCurrency, formatNumber } from './format';
import type { TradeFeedItem } from './ui-types';

interface TransactionFeedProps {
  items: TradeFeedItem[];
}

export function TransactionFeed({ items }: TransactionFeedProps) {
  return (
    <section className="terminal-panel transaction-feed" aria-labelledby="transaction-feed-title">
      <header><h2 id="transaction-feed-title">Marktaktivität</h2><span className="live-indicator">LIVE</span></header>
      <div className="transaction-feed__head" aria-hidden="true"><span>Order</span><span>Volumen</span><span>Kurs</span><span>Zeit</span></div>
      <ol>
        {items.length === 0 && <li className="transaction-feed__empty">Noch keine Transaktionen</li>}
        {items.map((item) => (
          <li key={item.id} className={`transaction transaction--${item.side}`}>
            <span className="transaction__side">{item.side === 'buy' ? <ArrowUpIcon /> : <ArrowDownIcon />} {item.side === 'buy' ? 'Kauf' : 'Verkauf'}</span>
            <strong>{formatNumber(item.quantity)}</strong>
            <span>{formatCurrency(item.price, 2)}</span>
            <time>{item.timeLabel}</time>
          </li>
        ))}
      </ol>
    </section>
  );
}
