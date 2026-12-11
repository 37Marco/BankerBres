import { QRCodeSVG } from 'qrcode.react';
import { BrandMark } from '../components/BrandMark';
import { ConnectionStatus } from '../components/ConnectionStatus';
import { FullscreenButton } from '../components/FullscreenButton';
import { HostAudioControls } from '../components/HostAudioControls';
import { CopyIcon } from '../components/icons';
import type { BrandInfo, ConnectionState, PlayerSummary } from '../components/ui-types';
import '../styles/bankerbres.css';

export interface HostLobbyPageProps {
  brand: BrandInfo;
  gameCode: string;
  joinUrl: string;
  players: PlayerSummary[];
  minPlayers: number;
  maxPlayers: number;
  connection: ConnectionState;
  copied?: boolean;
  busy?: boolean;
  onCopyLink: () => void;
  onRemovePlayer: (playerId: string) => void;
  onStart: () => void;
  onFullscreen: () => void;
  soundEnabled: boolean;
  narrationEnabled: boolean;
  onToggleSound: () => void;
  onToggleNarration: () => void;
}

export function HostLobbyPage({ brand, gameCode, joinUrl, players, minPlayers, maxPlayers, connection, copied = false, busy = false, onCopyLink, onRemovePlayer, onStart, onFullscreen, soundEnabled, narrationEnabled, onToggleSound, onToggleNarration }: HostLobbyPageProps) {
  const canStart = players.length >= minPlayers;
  return (
    <main className="host-lobby">
      <header className="host-lobby__header"><BrandMark brand={brand} /><div><HostAudioControls soundEnabled={soundEnabled} narrationEnabled={narrationEnabled} onToggleSound={onToggleSound} onToggleNarration={onToggleNarration}/><ConnectionStatus state={connection} /><FullscreenButton onClick={onFullscreen} /></div></header>
      <div className="host-lobby__body">
        <section className="lobby-invite" aria-labelledby="lobby-title">
          <div><p className="section-kicker">HANDELSPLATZ OFFEN</p><h1 id="lobby-title">Smartphone zücken.<br />Code scannen.</h1><p>Alle Teilnehmenden treten anonym bei. Der Host zählt nicht als Spieler.</p></div>
          <div className="qr-frame"><QRCodeSVG value={joinUrl} size={242} level="M" bgColor="#f4f1e8" fgColor="#10171b" marginSize={2} aria-label={`QR-Code für Spiel ${gameCode}`} /></div>
          <div className="game-code"><small>SPIELCODE</small><strong>{gameCode}</strong></div>
          <button className="copy-link" type="button" onClick={onCopyLink}><CopyIcon />{copied ? 'Link kopiert' : joinUrl}</button>
        </section>
        <section className="lobby-roster" aria-labelledby="roster-title">
          <header><div><p className="section-kicker">TEILNEHMENDE</p><h2 id="roster-title">Lobby</h2></div><strong>{players.length}<span> / {maxPlayers}</span></strong></header>
          <ol>
            {players.map((player, index) => (
              <li key={player.id}>
                <span className="player-index">{String(index + 1).padStart(2, '0')}</span>
                <span className={`presence-dot${player.isConnected ? ' online' : ''}`} aria-label={player.isConnected ? 'Verbunden' : 'Getrennt'} />
                <strong>{player.name}</strong>
                <span>{player.isConnected ? 'Bereit' : 'Nicht verbunden'}</span>
                <button type="button" onClick={() => onRemovePlayer(player.id)} aria-label={`${player.name} entfernen`}>Entfernen</button>
              </li>
            ))}
            {Array.from({ length: Math.max(0, Math.min(3, maxPlayers - players.length)) }, (_, index) => <li className="roster-placeholder" key={`empty-${index}`}><span className="player-index">{String(players.length + index + 1).padStart(2, '0')}</span><span>Warte auf Beitritt…</span></li>)}
          </ol>
          <footer>
            <div><span className={`presence-dot${canStart ? ' online' : ''}`} />{canStart ? 'Bereit zum Börsengang' : `Noch ${minPlayers - players.length} Person${minPlayers - players.length === 1 ? '' : 'en'} benötigt`}</div>
            <button className="primary-button" type="button" disabled={!canStart || busy} onClick={onStart}>{busy ? 'Partie wird vorbereitet…' : 'Partie starten'}</button>
          </footer>
        </section>
      </div>
    </main>
  );
}
