export type GameSound = 'new-event' | 'positive' | 'negative' | 'enabled';

export function playGameSound(kind: GameSound): void {
  const AudioContextClass = window.AudioContext ?? (window as typeof window & { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!AudioContextClass) return;
  const context = new AudioContextClass();
  const notes = kind === 'positive' ? [523, 659, 784] : kind === 'negative' ? [330, 277, 220] : kind === 'new-event' ? [440, 660] : [520];
  const now = context.currentTime;
  notes.forEach((frequency, index) => {
    const oscillator = context.createOscillator();
    const gain = context.createGain();
    oscillator.type = kind === 'negative' ? 'sawtooth' : 'sine';
    oscillator.frequency.value = frequency;
    gain.gain.setValueAtTime(.0001, now + index * .11);
    gain.gain.exponentialRampToValueAtTime(.12, now + index * .11 + .015);
    gain.gain.exponentialRampToValueAtTime(.0001, now + index * .11 + .18);
    oscillator.connect(gain).connect(context.destination);
    oscillator.start(now + index * .11);
    oscillator.stop(now + index * .11 + .2);
  });
  window.setTimeout(() => void context.close(), 900);
}
