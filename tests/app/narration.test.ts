import { afterEach, describe, expect, it, vi } from 'vitest';
import { cancelNarration, decisionNarration, resultNarration, speakNarration } from '../../src/app/narration';

describe('Host-Sprachausgabe', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('baut die Abstimmung mit Titel, Beschreibung und beiden Antworten auf', () => {
    const text = decisionNarration({ id: 'e', title: 'Die Ziege ist da', description: 'Sie sitzt im Büro.', options: [
      { id: 'a', title: 'Einstellen', description: 'Sie bekommt einen Vertrag.' },
      { id: 'b', title: 'Rauswerfen', description: 'Der Sicherheitsdienst kommt.' },
    ] }, 3, 10);
    expect(text).toContain('Runde 3 von 10');
    expect(text).toContain('Die Ziege ist da');
    expect(text).toContain('Antwort A: Einstellen');
    expect(text).toContain('Antwort B: Rauswerfen');
  });

  it('liest Entscheidung, Erklärung und Kurswirkung beim Ergebnis', () => {
    const text = resultNarration({ round: 3, totalRounds: 10, eventTitle: 'Test', winningOption: 'Einstellen', consequence: 'Die Ziege wird berühmt.', priceBefore: 1000, priceAfter: 1120, changePercent: 12, voteDistribution: [] });
    expect(text).toContain('Ergebnis der Abstimmung: Einstellen');
    expect(text).toContain('Die Ziege wird berühmt');
    expect(text).toContain('steigt um 12 Prozent');
  });

  it('bricht vorherige Sprache ab und verwendet Deutsch', () => {
    class UtteranceMock { text: string; lang = ''; rate = 1; pitch = 1; volume = 1; voice: SpeechSynthesisVoice | null = null; constructor(text: string) { this.text = text; } }
    const cancel = vi.fn();
    const speak = vi.fn();
    Object.defineProperty(window, 'speechSynthesis', { configurable: true, value: { cancel, speak, getVoices: () => [] } });
    vi.stubGlobal('SpeechSynthesisUtterance', UtteranceMock);
    expect(speakNarration('Hallo Welt')).toBe(true);
    expect(cancel).toHaveBeenCalledOnce();
    expect(speak).toHaveBeenCalledWith(expect.objectContaining({ text: 'Hallo Welt', lang: 'de-CH' }));
    cancelNarration();
    expect(cancel).toHaveBeenCalledTimes(2);
  });
});
