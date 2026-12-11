import { useState } from 'react';
import { CloseIcon, FullscreenIcon, MenuIcon, PauseIcon, PlayIcon, SoundIcon, SpeechIcon } from './icons';

export interface HostMenuProps {
  paused: boolean;
  soundEnabled: boolean;
  narrationEnabled: boolean;
  canCloseVote: boolean;
  onTogglePause: () => void;
  onToggleSound: () => void;
  onToggleNarration: () => void;
  onFullscreen: () => void;
  onCloseVote?: () => void;
  onManagePlayers?: () => void;
  onReset?: () => void;
  onNewGame?: () => void;
}

export function HostMenu({ paused, soundEnabled, narrationEnabled, canCloseVote, onTogglePause, onToggleSound, onToggleNarration, onFullscreen, onCloseVote, onManagePlayers, onReset, onNewGame }: HostMenuProps) {
  const [open, setOpen] = useState(false);
  return (
    <div className="host-menu">
      <button className="host-menu__trigger" type="button" onClick={() => setOpen((value) => !value)} aria-expanded={open} aria-controls="host-menu-panel" aria-haspopup="true">
        {open ? <CloseIcon /> : <MenuIcon />}<span>Host</span>
      </button>
      {open && (
        <div className="host-menu__panel" id="host-menu-panel" role="group" aria-label="Host-Steuerung">
          <div className="host-menu__heading"><span>Host-Steuerung</span><small>Nur auf diesem Gerät</small></div>
          <button type="button" onClick={onTogglePause}>{paused ? <PlayIcon /> : <PauseIcon />}<span>{paused ? 'Spiel fortsetzen' : 'Spiel pausieren'}</span></button>
          <button type="button" onClick={onFullscreen}><FullscreenIcon /><span>Vollbildmodus</span></button>
          <button type="button" onClick={onToggleSound}><SoundIcon /><span>Sound {soundEnabled ? 'ausschalten' : 'einschalten'}</span></button>
          <button type="button" onClick={onToggleNarration}><SpeechIcon /><span>Vorlesen {narrationEnabled ? 'ausschalten' : 'einschalten'}</span></button>
          {onCloseVote && <button type="button" disabled={!canCloseVote} onClick={onCloseVote}><CloseIcon /><span>Abstimmung abschliessen</span></button>}
          {onManagePlayers && <button type="button" onClick={onManagePlayers}><MenuIcon /><span>Teilnehmende verwalten</span></button>}
          <div className="host-menu__separator" />
          {onReset && <button className="host-menu__danger" type="button" onClick={onReset}>Partie zurücksetzen</button>}
          {onNewGame && <button type="button" onClick={onNewGame}>Neue Partie erstellen</button>}
        </div>
      )}
    </div>
  );
}
