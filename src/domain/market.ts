import { DomainError, type MoneyCents, type OrderQuote, type OrderSide } from './types';

function assertSafeMoney(value: number, name: string): asserts value is MoneyCents {
  if (!Number.isSafeInteger(value) || value < 0) {
    throw new DomainError('INVALID_MONEY', `${name} muss eine nicht-negative ganze Anzahl Rappen sein.`);
  }
}

function validateMarket(fundamentalPriceCents: MoneyCents, totalShares: number, availableShares: number, impact: number): void {
  assertSafeMoney(fundamentalPriceCents, 'Der Referenzkurs');
  if (fundamentalPriceCents === 0) throw new DomainError('INVALID_MARKET', 'Der Referenzkurs muss positiv sein.');
  if (!Number.isSafeInteger(totalShares) || totalShares <= 0) throw new DomainError('INVALID_MARKET', 'Die Gesamtaktienzahl muss positiv sein.');
  if (!Number.isSafeInteger(availableShares) || availableShares < 0 || availableShares > totalShares) {
    throw new DomainError('INVALID_MARKET', 'Der Marktbestand liegt ausserhalb des gültigen Bereichs.');
  }
  if (!Number.isFinite(impact) || impact < 0) throw new DomainError('INVALID_MARKET', 'Der Handelseinfluss darf nicht negativ sein.');
}

export function marketPriceCents(
  fundamentalPriceCents: MoneyCents,
  totalShares: number,
  availableShares: number,
  impact: number,
): MoneyCents {
  validateMarket(fundamentalPriceCents, totalShares, availableShares, impact);
  return Math.round(fundamentalPriceCents * Math.exp((-impact * availableShares) / totalShares));
}

/** Auf Rappen gerundeter Stammfunktionswert. */
export function roundedPrimitiveCents(
  fundamentalPriceCents: MoneyCents,
  totalShares: number,
  availableShares: number,
  impact: number,
): MoneyCents {
  validateMarket(fundamentalPriceCents, totalShares, availableShares, impact);
  if (impact === 0) return fundamentalPriceCents * availableShares;
  const value = -(fundamentalPriceCents * totalShares * Math.exp((-impact * availableShares) / totalShares)) / impact;
  const rounded = Math.round(value);
  if (!Number.isSafeInteger(rounded)) throw new DomainError('MONEY_OVERFLOW', 'Der berechnete Marktwert ist zu gross.');
  return rounded;
}

export function quoteOrder(
  side: OrderSide,
  quantity: number,
  fundamentalPriceCents: MoneyCents,
  totalShares: number,
  availableShares: number,
  impact: number,
): OrderQuote {
  validateMarket(fundamentalPriceCents, totalShares, availableShares, impact);
  if (!Number.isSafeInteger(quantity) || quantity <= 0) throw new DomainError('INVALID_QUANTITY', 'Die Aktienmenge muss eine positive ganze Zahl sein.');
  if (side === 'buy' && quantity > availableShares) throw new DomainError('INSUFFICIENT_MARKET_SHARES', 'Nicht genügend Aktien am Markt verfügbar.');
  if (side === 'sell' && availableShares + quantity > totalShares) throw new DomainError('INVALID_QUANTITY', 'Der Verkauf würde den Gesamtbestand überschreiten.');

  const nextAvailable = side === 'buy' ? availableShares - quantity : availableShares + quantity;
  const totalCents = impact === 0
    ? fundamentalPriceCents * quantity
    : side === 'buy'
      ? roundedPrimitiveCents(fundamentalPriceCents, totalShares, availableShares, impact)
        - roundedPrimitiveCents(fundamentalPriceCents, totalShares, nextAvailable, impact)
      : roundedPrimitiveCents(fundamentalPriceCents, totalShares, nextAvailable, impact)
        - roundedPrimitiveCents(fundamentalPriceCents, totalShares, availableShares, impact);
  if (!Number.isSafeInteger(totalCents) || totalCents < 0) throw new DomainError('MONEY_OVERFLOW', 'Der Orderwert ist ungültig.');

  return {
    side,
    quantity,
    totalCents,
    averagePriceCents: Math.round(totalCents / quantity),
    priceBeforeCents: marketPriceCents(fundamentalPriceCents, totalShares, availableShares, impact),
    priceAfterCents: marketPriceCents(fundamentalPriceCents, totalShares, nextAvailable, impact),
  };
}

export function quoteBuy(quantity: number, fundamentalPriceCents: MoneyCents, totalShares: number, availableShares: number, impact: number): OrderQuote {
  return quoteOrder('buy', quantity, fundamentalPriceCents, totalShares, availableShares, impact);
}

export function quoteSell(quantity: number, fundamentalPriceCents: MoneyCents, totalShares: number, availableShares: number, impact: number): OrderQuote {
  return quoteOrder('sell', quantity, fundamentalPriceCents, totalShares, availableShares, impact);
}

export function maximumBuyQuantity(
  cashCents: MoneyCents,
  fundamentalPriceCents: MoneyCents,
  totalShares: number,
  availableShares: number,
  impact: number,
): number {
  assertSafeMoney(cashCents, 'Das Bargeld');
  validateMarket(fundamentalPriceCents, totalShares, availableShares, impact);
  let low = 0;
  let high = availableShares;
  while (low < high) {
    const middle = Math.ceil((low + high) / 2);
    const affordable = quoteBuy(middle, fundamentalPriceCents, totalShares, availableShares, impact).totalCents <= cashCents;
    if (affordable) low = middle;
    else high = middle - 1;
  }
  return low;
}
