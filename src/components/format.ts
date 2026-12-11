export const formatCurrency = (value: number, maximumFractionDigits = 0): string =>
  new Intl.NumberFormat('de-CH', {
    style: 'currency',
    currency: 'CHF',
    minimumFractionDigits: maximumFractionDigits,
    maximumFractionDigits,
  }).format(value);

export const formatNumber = (value: number): string =>
  new Intl.NumberFormat('de-CH', { maximumFractionDigits: 0 }).format(value);

export const formatPercent = (value: number): string =>
  `${value > 0 ? '+' : ''}${new Intl.NumberFormat('de-CH', {
    minimumFractionDigits: 1,
    maximumFractionDigits: 1,
  }).format(value)} %`;

export const formatSignedCurrency = (value: number): string =>
  `${value > 0 ? '+' : ''}${formatCurrency(value)}`;
