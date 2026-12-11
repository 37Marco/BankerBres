import { useEffect, useState } from 'react';
import { formatCurrency, formatNumber } from './format';
import type { QuoteView, TradeSide } from './ui-types';

interface TradeTicketProps {
  quote: QuoteView;
  disabled?: boolean;
  busy?: boolean;
  onSideChange: (side: TradeSide) => void;
  onQuantityChange: (quantity: number) => void;
  onConfirm: () => void;
  onRefreshQuote?: () => void;
}

const percentages = [25, 50, 75, 100] as const;

export function TradeTicket({ quote, disabled = false, busy = false, onSideChange, onQuantityChange, onConfirm, onRefreshQuote }: TradeTicketProps) {
  const [input, setInput] = useState(String(quote.quantity));
  useEffect(() => setInput(String(quote.quantity)), [quote.quantity]);

  const updateQuantity = (value: number) => {
    const safeValue = Math.max(0, Math.min(quote.maxQuantity, Math.floor(value || 0)));
    setInput(String(safeValue));
    onQuantityChange(safeValue);
  };

  return (
    <section className="trade-ticket" aria-labelledby="trade-ticket-title">
      <div className="trade-tabs" role="group" aria-label="Ordertyp">
        <button aria-pressed={quote.side === 'buy'} className={quote.side === 'buy' ? 'active buy' : ''} type="button" onClick={() => onSideChange('buy')}>Kaufen</button>
        <button aria-pressed={quote.side === 'sell'} className={quote.side === 'sell' ? 'active sell' : ''} type="button" onClick={() => onSideChange('sell')}>Verkaufen</button>
      </div>
      <h2 id="trade-ticket-title" className="sr-only">Aktien handeln</h2>
      <div className="quantity-control">
        <label htmlFor="trade-quantity">Anzahl Aktien <span>Max. {formatNumber(quote.maxQuantity)}</span></label>
        <div className="quantity-control__input">
          <button type="button" aria-label="Eine Aktie weniger" onClick={() => updateQuantity(quote.quantity - 1)} disabled={disabled || quote.quantity <= 0}>−</button>
          <input id="trade-quantity" type="number" inputMode="numeric" min={0} max={quote.maxQuantity} value={input} onChange={(event) => { setInput(event.target.value); updateQuantity(Number(event.target.value)); }} />
          <button type="button" aria-label="Eine Aktie mehr" onClick={() => updateQuantity(quote.quantity + 1)} disabled={disabled || quote.quantity >= quote.maxQuantity}>+</button>
        </div>
        <input className="trade-range" aria-label="Aktienmenge" type="range" min={0} max={Math.max(quote.maxQuantity, 1)} value={quote.quantity} onChange={(event) => updateQuantity(Number(event.target.value))} disabled={disabled || quote.maxQuantity === 0} />
        <div className="quick-values" aria-label="Schnellauswahl">
          {percentages.map((percentage) => <button key={percentage} type="button" onClick={() => updateQuantity(Math.floor(quote.maxQuantity * percentage / 100))} disabled={disabled}>{percentage === 100 ? 'MAX' : `${percentage} %`}</button>)}
        </div>
      </div>
      <dl className="quote-details">
        <div><dt>Ø Ausführungskurs</dt><dd>{formatCurrency(quote.averagePrice, 2)}</dd></div>
        <div><dt>Orderwert</dt><dd>{formatCurrency(quote.total, 2)}</dd></div>
        <div><dt>Kurs danach</dt><dd>{formatCurrency(quote.projectedPrice, 2)}</dd></div>
      </dl>
      {quote.message && <p className={`trade-message${quote.isStale ? ' trade-message--warning' : ''}`} role="status">{quote.message}</p>}
      {quote.isStale && onRefreshQuote ? (
        <button className="trade-confirm trade-confirm--refresh" type="button" onClick={onRefreshQuote}>Kurs aktualisieren</button>
      ) : (
        <button className={`trade-confirm trade-confirm--${quote.side}`} type="button" disabled={disabled || busy || quote.quantity <= 0} onClick={onConfirm}>
          {busy ? 'Order wird geprüft…' : `${formatNumber(quote.quantity)} Aktien ${quote.side === 'buy' ? 'kaufen' : 'verkaufen'}`}
        </button>
      )}
      <small className="trade-ticket__fineprint">Die Order wird zum angezeigten Gesamtpreis oder günstiger ausgeführt.</small>
    </section>
  );
}
