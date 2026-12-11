interface NewsTickerProps {
  items: string[];
}

export function NewsTicker({ items }: NewsTickerProps) {
  if (items.length === 0) return null;
  return (
    <div className="news-ticker" aria-label="Nachrichtenticker">
      <span className="news-ticker__label">BBR NEWS</span>
      <div className="news-ticker__viewport"><div className="news-ticker__track">{[...items, ...items].map((item, index) => <span key={`${index}-${item}`}>{item}</span>)}</div></div>
    </div>
  );
}
