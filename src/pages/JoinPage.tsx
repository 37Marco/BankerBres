import { useState } from 'react';
import { BrandMark } from '../components/BrandMark';
import { ConnectionStatus } from '../components/ConnectionStatus';
import type { BrandInfo, ConnectionState, PlayerSummary } from '../components/ui-types';
import '../styles/bankerbres.css';

export interface JoinPageProps {
  brand: BrandInfo;
  gameCode: string;
  players: PlayerSummary[];
  minPlayers: number;
  maxPlayers: number;
  connection: ConnectionState;
  busy?: boolean;
  error?: string;
  joinedName?: string;
  onJoin: (name: string) => void;
}

export function JoinPage({ brand, gameCode, players, minPlayers, maxPlayers, connection, busy = false, error, joinedName, onJoin }: JoinPageProps) {
  const [name, setName] = useState('');
  if (joinedName) {
    return (
      <main className="mobile-shell join-page">
        <BrandMark brand={brand} />
        <section className="join-success">
          <span className="join-success__check">✓</span><p className="section-kicker">Du bist dabei</p><h1>Willkommen, {joinedName}</h1>
          <p>Die Partie startet, sobald der Host bereit ist. Diese Seite kann geöffnet bleiben.</p>
          <div className="join-success__status"><ConnectionStatus state={connection} /><span>{players.length} / {maxPlayers} Plätze belegt</span></div>
        </section>
      </main>
    );
  }
  return (
    <main className="mobile-shell join-page">
      <header><BrandMark brand={brand} /><ConnectionStatus state={connection} compact /></header>
      <section className="join-card">
        <p className="section-kicker">PARTIE {gameCode}</p><h1>Der Börse beitreten</h1><p>Wähle deinen Namen. Er wird während der Partie nicht zusammen mit deinem Depot angezeigt.</p>
        <form onSubmit={(event) => { event.preventDefault(); const trimmed = name.trim(); if (trimmed.length >= 2) onJoin(trimmed); }}>
          <label htmlFor="player-name">Anzeigename</label>
          <input id="player-name" value={name} onChange={(event) => setName(event.target.value.slice(0, 24))} placeholder="Dein Name" autoComplete="nickname" autoFocus aria-describedby={error ? 'join-error' : undefined} />
          <div className="join-card__meta"><span>{name.trim().length}/24 Zeichen</span><span>{players.length} von {maxPlayers} Plätzen</span></div>
          {error && <p className="form-error" id="join-error" role="alert">{error}</p>}
          <button className="primary-button" type="submit" disabled={busy || name.trim().length < 2 || players.length >= maxPlayers}>{busy ? 'Beitritt wird geprüft…' : 'Partie beitreten'}</button>
        </form>
        {players.length < minPlayers && <p className="join-card__hint">Zum Start werden mindestens {minPlayers} Teilnehmende benötigt.</p>}
      </section>
    </main>
  );
}
