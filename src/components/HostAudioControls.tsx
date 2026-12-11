import { SoundIcon, SpeechIcon } from './icons';

interface HostAudioControlsProps {
  soundEnabled: boolean;
  narrationEnabled: boolean;
  onToggleSound: () => void;
  onToggleNarration: () => void;
}

export function HostAudioControls({ soundEnabled, narrationEnabled, onToggleSound, onToggleNarration }: HostAudioControlsProps) {
  return <div className="host-audio-controls" aria-label="Audio-Einstellungen">
    <button className={soundEnabled ? 'active' : ''} type="button" onClick={onToggleSound} aria-label={`Sound ${soundEnabled ? 'an' : 'aus'}`} aria-pressed={soundEnabled}><SoundIcon/><span>Sound {soundEnabled ? 'an' : 'aus'}</span></button>
    <button className={narrationEnabled ? 'active' : ''} type="button" onClick={onToggleNarration} aria-label={`Vorlesen ${narrationEnabled ? 'an' : 'aus'}`} aria-pressed={narrationEnabled}><SpeechIcon/><span>Vorlesen {narrationEnabled ? 'an' : 'aus'}</span></button>
  </div>;
}
