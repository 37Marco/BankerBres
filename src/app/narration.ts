import type { EventView, RoundResultViewModel } from '../components/ui-types';

function speechEngine(): SpeechSynthesis | null {
  return typeof window !== 'undefined' && 'speechSynthesis' in window ? window.speechSynthesis : null;
}

export function cancelNarration(): void {
  speechEngine()?.cancel();
}

export function speakNarration(text: string): boolean {
  const engine = speechEngine();
  if (engine === null || typeof SpeechSynthesisUtterance === 'undefined') return false;
  engine.cancel();
  if (typeof engine.resume === 'function') engine.resume();
  const utterance = new SpeechSynthesisUtterance(text.replace(/\s+/g, ' ').trim());
  utterance.lang = 'de-CH';
  utterance.rate = 0.94;
  utterance.pitch = 1;
  utterance.volume = 0.72;
  const voices = engine.getVoices();
  utterance.voice = voices.find((voice) => voice.lang.toLowerCase() === 'de-ch')
    ?? voices.find((voice) => voice.lang.toLowerCase().startsWith('de'))
    ?? null;
  engine.speak(utterance);
  return true;
}

export function decisionNarration(event: EventView, round: number, totalRounds: number): string {
  const options = event.options.slice(0, 2).map((option, index) => {
    const letter = String.fromCharCode(65 + index);
    return `Antwort ${letter}: ${option.title}. ${option.description ?? ''}`;
  }).join(' ');
  return `Runde ${round} von ${totalRounds}. ${event.title}. ${event.description}. ${options}`;
}

export function resultNarration(result: RoundResultViewModel): string {
  const direction = result.changePercent > 0 ? 'steigt' : result.changePercent < 0 ? 'fällt' : 'bleibt unverändert';
  const percent = Math.abs(result.changePercent).toLocaleString('de-CH', { maximumFractionDigits: 1 });
  const movement = result.changePercent === 0 ? 'Kurs bleibt unverändert.' : `Kurs ${direction} um ${percent} Prozent.`;
  return `Ergebnis der Abstimmung: ${result.winningOption}. ${result.consequence}. ${movement}`;
}
