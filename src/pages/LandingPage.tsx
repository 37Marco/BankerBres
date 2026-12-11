import { useState } from 'react';
import { BrandMark } from '../components/BrandMark';
import type { BrandInfo } from '../components/ui-types';
import '../styles/bankerbres.css';

export interface LandingPageProps {
  brand: BrandInfo;
  continueGame?: { gameCode: string; label?: string };
  busy?: boolean;
  onCreateGame: () => void;
  onJoinGame: (code: string) => void;
  onContinueGame?: () => void;
  onStartDemo: () => void;
  hostAccountLabel?: string;
  onHostAccount?: () => void;
}

export function LandingPage({ brand, continueGame, busy = false, onCreateGame, onJoinGame, onContinueGame, onStartDemo, hostAccountLabel = 'Host anmelden', onHostAccount }: LandingPageProps) {
  const [code, setCode] = useState('');
  const normalizedCode = code.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6);
  return (
    <main className="landing-shell">
      <div className="landing-shell__grid" aria-hidden="true" />
      <header className="landing-header"><BrandMark brand={brand} /><div className="landing-account"><span>Multiplayer-Börsenspiel</span>{onHostAccount && <button type="button" onClick={onHostAccount}>{hostAccountLabel}</button>}</div></header>
      <section className="landing-hero">
        <div className="landing-hero__copy">
          <p className="landing-eyebrow">UNTERNEHMEN · BÖRSE · SPIELABEND</p>
          <h1>Übernehmt das Unternehmen.<br /><em>Bewegt den Markt.</em></h1>
          <p>Ihr entscheidet über die Zukunft von {brand.breweryName}, handelt Aktien in Echtzeit und kämpft um den Titel an der Börse.</p>
          <dl className="landing-stats">
            <div><dt>Startkapital</dt><dd>CHF 1 Mio.</dd></div>
            <div><dt>Entscheidungen</dt><dd>10 Runden</dd></div>
            <div><dt>Teilnehmende</dt><dd>2–20</dd></div>
          </dl>
        </div>
        <div className="landing-actions" aria-label="Spielaktionen">
          <div className="landing-actions__primary">
            <span className="action-index">01</span>
            <div><small>Als Gastgeber</small><h2>Neue Partie eröffnen</h2><p>Spielcode erstellen und Lobby auf dem Beamer anzeigen.</p></div>
            <button type="button" onClick={onCreateGame} disabled={busy}>Spiel erstellen <span aria-hidden="true">BBR</span></button>
          </div>
          <form className="join-strip" onSubmit={(event) => { event.preventDefault(); if (normalizedCode.length >= 4) onJoinGame(normalizedCode); }}>
            <span className="action-index">02</span>
            <label htmlFor="landing-game-code">Spielcode</label>
            <input id="landing-game-code" value={normalizedCode} onChange={(event) => setCode(event.target.value)} placeholder="BBR-24" autoCapitalize="characters" autoComplete="off" />
            <button type="submit" disabled={normalizedCode.length < 4 || busy}>Beitreten</button>
          </form>
          {continueGame && onContinueGame && <button className="continue-card" type="button" onClick={onContinueGame}><span><small>Laufende Partie</small><strong>{continueGame.label ?? continueGame.gameCode}</strong></span><span>Fortsetzen</span></button>}
          <button className="demo-link" type="button" onClick={onStartDemo} disabled={busy}>Demo mit simulierten Spielern starten</button>
        </div>
      </section>
      <footer className="landing-footer"><span>Ein Host-Konto. Alle spielen anonym mit.</span><span>Keine App für Mitspieler.</span></footer>
    </main>
  );
}
