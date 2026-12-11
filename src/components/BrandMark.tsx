import type { BrandInfo } from './ui-types';

interface BrandMarkProps {
  brand: BrandInfo;
  compact?: boolean;
  inverse?: boolean;
}

export function BrandMark({ brand, compact = false, inverse = false }: BrandMarkProps) {
  return (
    <a href="#/" className={`brand-mark${compact ? ' brand-mark--compact' : ''}${inverse ? ' brand-mark--inverse' : ''}`} aria-label="Zum Startmenü" title="Zum Startmenü">
      <span className="brand-mark__monogram" aria-hidden="true">{brand.logoUrl ? <img src={brand.logoUrl} alt="" /> : 'BB'}</span>
      <span className="brand-mark__copy">
        <strong>{brand.appName ?? 'BankerBres'}</strong>
        {!compact && <small>{brand.breweryName} · {brand.ticker}</small>}
      </span>
    </a>
  );
}
