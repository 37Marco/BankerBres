export type BackgroundMusicMode = 'lobby' | 'intro' | 'decision' | 'result-positive' | 'result-negative' | 'paused' | 'off';

type ActiveMode = Exclude<BackgroundMusicMode, 'paused' | 'off'>;

interface MusicPattern {
  bpm: number;
  chords: number[][];
  bass: number[];
  melody: number[];
  wave: OscillatorType;
  drums: 'soft' | 'tense' | 'bright' | 'dark';
}

let context: AudioContext | null = null;
let master: GainNode | null = null;
let timer = 0;
let step = 0;
let mode: BackgroundMusicMode = 'off';
let ducked = false;

const patterns: Record<ActiveMode, MusicPattern> = {
  lobby: {
    bpm: 92,
    chords: [[220, 261.63, 329.63], [196, 246.94, 293.66], [174.61, 220, 261.63], [196, 246.94, 329.63]],
    bass: [110, 98, 87.31, 98],
    melody: [440, 0, 523.25, 493.88, 0, 440, 392, 0, 440, 493.88, 523.25, 0, 587.33, 523.25, 493.88, 0],
    wave: 'triangle', drums: 'soft',
  },
  intro: {
    bpm: 104,
    chords: [[220, 277.18, 329.63], [261.63, 329.63, 392], [196, 246.94, 329.63], [220, 277.18, 369.99]],
    bass: [110, 130.81, 98, 110],
    melody: [440, 493.88, 554.37, 659.25, 0, 554.37, 493.88, 440, 493.88, 554.37, 659.25, 739.99, 659.25, 554.37, 493.88, 0],
    wave: 'triangle', drums: 'bright',
  },
  decision: {
    bpm: 126,
    chords: [[196, 233.08, 293.66], [174.61, 220, 261.63], [164.81, 196, 246.94], [185, 233.08, 277.18]],
    bass: [98, 87.31, 82.41, 92.5],
    melody: [392, 0, 466.16, 392, 523.25, 0, 466.16, 0, 392, 440, 466.16, 0, 554.37, 523.25, 466.16, 440],
    wave: 'sawtooth', drums: 'tense',
  },
  'result-positive': {
    bpm: 132,
    chords: [[261.63, 329.63, 392], [293.66, 369.99, 440], [329.63, 392, 493.88], [349.23, 440, 523.25]],
    bass: [130.81, 146.83, 164.81, 174.61],
    melody: [523.25, 659.25, 783.99, 659.25, 587.33, 739.99, 880, 739.99, 659.25, 783.99, 987.77, 880, 783.99, 659.25, 587.33, 523.25],
    wave: 'square', drums: 'bright',
  },
  'result-negative': {
    bpm: 108,
    chords: [[220, 261.63, 329.63], [196, 233.08, 293.66], [174.61, 220, 261.63], [164.81, 207.65, 246.94]],
    bass: [110, 98, 87.31, 82.41],
    melody: [440, 0, 392, 369.99, 329.63, 0, 293.66, 0, 392, 369.99, 329.63, 0, 293.66, 261.63, 246.94, 0],
    wave: 'triangle', drums: 'dark',
  },
};

function AudioContextConstructor(): typeof AudioContext | undefined {
  return window.AudioContext ?? (window as typeof window & { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
}

function targetVolume(): number { return ducked ? 0.026 : 0.068; }

function applyVolume(): void {
  if (!context || !master) return;
  const now = context.currentTime;
  master.gain.cancelScheduledValues(now);
  master.gain.setValueAtTime(Math.max(0.0001, master.gain.value), now);
  master.gain.linearRampToValueAtTime(mode === 'off' || mode === 'paused' ? 0.0001 : targetVolume(), now + 0.3);
}

function tone(frequency: number, duration: number, wave: OscillatorType, volume = 1): void {
  if (!context || !master || frequency <= 0) return;
  const now = context.currentTime;
  const oscillator = context.createOscillator();
  const envelope = context.createGain();
  oscillator.type = wave;
  oscillator.frequency.setValueAtTime(frequency, now);
  envelope.gain.setValueAtTime(0.0001, now);
  envelope.gain.exponentialRampToValueAtTime(Math.max(0.0002, volume), now + 0.018);
  envelope.gain.exponentialRampToValueAtTime(0.0001, now + duration);
  oscillator.connect(envelope).connect(master);
  oscillator.start(now);
  oscillator.stop(now + duration + 0.04);
}

function kick(volume: number): void {
  if (!context || !master) return;
  const now = context.currentTime;
  const oscillator = context.createOscillator();
  const envelope = context.createGain();
  oscillator.type = 'sine';
  oscillator.frequency.setValueAtTime(145, now);
  oscillator.frequency.exponentialRampToValueAtTime(48, now + 0.16);
  envelope.gain.setValueAtTime(volume, now);
  envelope.gain.exponentialRampToValueAtTime(0.0001, now + 0.2);
  oscillator.connect(envelope).connect(master);
  oscillator.start(now);
  oscillator.stop(now + 0.22);
}

function hat(volume: number): void {
  if (!context || !master) return;
  const samples = Math.floor(context.sampleRate * 0.045);
  const buffer = context.createBuffer(1, samples, context.sampleRate);
  const channel = buffer.getChannelData(0);
  for (let index = 0; index < samples; index += 1) channel[index] = Math.random() * 2 - 1;
  const source = context.createBufferSource();
  const filter = context.createBiquadFilter();
  const envelope = context.createGain();
  filter.type = 'highpass';
  filter.frequency.value = 6_000;
  envelope.gain.setValueAtTime(volume, context.currentTime);
  envelope.gain.exponentialRampToValueAtTime(0.0001, context.currentTime + 0.045);
  source.buffer = buffer;
  source.connect(filter).connect(envelope).connect(master);
  source.start();
}

function playStep(): void {
  if (mode === 'off' || mode === 'paused') return;
  const pattern = patterns[mode];
  const chordIndex = Math.floor(step / 8) % pattern.chords.length;
  const chord = pattern.chords[chordIndex]!;
  const eighth = 60 / pattern.bpm / 2;
  tone(chord[step % chord.length]!, eighth * 1.7, pattern.wave, mode === 'decision' ? 0.22 : 0.28);
  const melody = pattern.melody[step % pattern.melody.length] ?? 0;
  if (melody > 0) tone(melody, eighth * 1.35, mode === 'result-positive' ? 'square' : 'triangle', 0.16);
  if (step % 2 === 0) {
    tone(pattern.bass[chordIndex]!, eighth * 2.8, 'sine', 0.48);
    kick(pattern.drums === 'soft' ? 0.38 : 0.62);
  }
  if (step % 2 === 1) hat(pattern.drums === 'tense' ? 0.2 : pattern.drums === 'soft' ? 0.08 : 0.14);
  if (step % 8 === 4 && pattern.drums !== 'soft') kick(0.34);
  step += 1;
}

function restartPattern(): void {
  if (timer) window.clearInterval(timer);
  timer = 0;
  step = 0;
  applyVolume();
  if (mode === 'off' || mode === 'paused' || !context) return;
  playStep();
  timer = window.setInterval(playStep, 60_000 / patterns[mode].bpm / 2);
}

export function startBackgroundMusic(nextMode: BackgroundMusicMode): boolean {
  mode = nextMode;
  const Context = AudioContextConstructor();
  if (!Context) return false;
  if (!context) {
    context = new Context();
    master = context.createGain();
    const compressor = context.createDynamicsCompressor();
    compressor.threshold.value = -18;
    compressor.knee.value = 14;
    compressor.ratio.value = 5;
    master.gain.value = 0.0001;
    master.connect(compressor).connect(context.destination);
  }
  if (context.state === 'suspended') void context.resume();
  restartPattern();
  return true;
}

export function setBackgroundMusicMode(nextMode: BackgroundMusicMode): void {
  if (mode === nextMode) return;
  mode = nextMode;
  if (context) restartPattern();
}

export function setBackgroundMusicDucked(nextDucked: boolean): void { ducked = nextDucked; applyVolume(); }

export function stopBackgroundMusic(): void {
  mode = 'off';
  if (timer) window.clearInterval(timer);
  timer = 0;
  const closing = context;
  context = null;
  master = null;
  if (closing) void closing.close();
}
