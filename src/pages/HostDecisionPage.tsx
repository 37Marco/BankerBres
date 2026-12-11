import { BrandMark } from '../components/BrandMark';
import { ConnectionStatus } from '../components/ConnectionStatus';
import { HostMenu, type HostMenuProps } from '../components/HostMenu';
import { formatCurrency, formatPercent } from '../components/format';
import type { BrandInfo, ConnectionState, EventView, MarketSnapshot } from '../components/ui-types';
import '../styles/bankerbres.css';
import '../styles/decision.css';

export interface HostDecisionPageProps {
  brand: BrandInfo;
  market: MarketSnapshot;
  event: EventView;
  round: number;
  totalRounds: number;
  votesCast: number;
  playerCount: number;
  connectedPlayers: number;
  connection: ConnectionState;
  onCloseVote: () => void;
  hostMenu: HostMenuProps;
}

export function HostDecisionPage({ brand, market, event, round, totalRounds, votesCast, playerCount, connectedPlayers, connection, onCloseVote, hostMenu }: HostDecisionPageProps) {
  const progress = playerCount === 0 ? 0 : Math.min(100, (votesCast / playerCount) * 100);
  return (
    <main className="host-decision">
      <header>
        <BrandMark brand={brand} />
        <div className="host-decision__price"><small>AKTUELLER KURS</small><strong>{formatCurrency(market.price, 2)}</strong><span className={market.changePercent >= 0 ? 'positive' : 'negative'}>{formatPercent(market.changePercent)}</span></div>
        <div className="host-decision__round"><small>RUNDE</small><strong>{String(round).padStart(2, '0')}</strong><span>/ {String(totalRounds).padStart(2, '0')}</span></div>
        <HostMenu {...hostMenu} />
      </header>
      <div className="host-decision__status"><ConnectionStatus state={connection} /><span>{connectedPlayers} / {playerCount} Geräte online</span><span>Handel bleibt geöffnet</span></div>
      <section className="host-decision__story">
        <p className="section-kicker">JETZT ENTSCHEIDET IHR</p>
        <h1>{event.title}</h1>
        <p>{event.description}</p>
      </section>
      <section className="host-decision__answers" aria-label="Antwortmöglichkeiten">
        {event.options.map((option, index) => (
          <article key={option.id}>
            <span>{String.fromCharCode(65 + index)}</span>
            <div><h2>{option.title}</h2>{option.description && <p>{option.description}</p>}</div>
          </article>
        ))}
      </section>
      <footer>
        <div className="host-decision__progress"><div><span>Stimmen eingegangen</span><strong>{votesCast} / {playerCount}</strong></div><div><span style={{ width: `${progress}%` }} /></div></div>
        <button type="button" disabled={votesCast === 0} onClick={onCloseVote}>Abstimmung auswerten</button>
      </footer>
    </main>
  );
}
