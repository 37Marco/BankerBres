import { describe, expect, it } from 'vitest';
import { FINAL_EVENT_ID, gameEvents, validateEventConfiguration } from '../../src/config/events';
import { defaultGameContent } from '../../src/config/content';
import { gameConfig } from '../../src/config/game';
import { createInitialGameState, finishIntroduction, renderTemplate } from '../../src/domain';

const players = [
  { id: 'p1', name: 'Anna' },
  { id: 'p2', name: 'Beat' },
];

describe('Ereigniskonfiguration', () => {
  it('enthält mindestens 30 vollständige und genau ein finales Ereignis', () => {
    expect(gameEvents.length).toBeGreaterThanOrEqual(30);
    expect(new Set(gameEvents.map((event) => event.id)).size).toBe(gameEvents.length);
    expect(gameEvents.filter((event) => event.finalOnly).map((event) => event.id)).toEqual([FINAL_EVENT_ID]);
    expect(validateEventConfiguration()).toEqual([]);
    for (const event of gameEvents) {
      expect(event.title.length).toBeGreaterThan(3);
      expect(event.description.length).toBeGreaterThan(20);
      expect(event.options.length).toBeGreaterThanOrEqual(2);
      expect(event.options.length).toBeLessThanOrEqual(4);
      for (const option of event.options) {
        expect(option.description.length).toBeGreaterThan(10);
        expect(option.consequences.length).toBeGreaterThan(0);
      }
    }
  });

  it('setzt alle dynamischen Platzhalter ein', () => {
    const text = renderTemplate(
      '{beerName}|{breweryName}|{playerName}|{otherPlayerName}|{origin}|{alcoholContent}',
      { playerName: 'Anna', otherPlayerName: 'Beat' },
    );
    expect(text).not.toMatch(/\{.+\}/);
    expect(text).toContain('Anna|Beat');
  });

  it('wählt mit identischem Seed dieselben Ereignisse und Spielernamen', () => {
    const left = finishIntroduction(createInitialGameState('A', players, 8675309, 1));
    const right = finishIntroduction(createInitialGameState('B', players, 8675309, 1));
    expect(left.rounds).toEqual(right.rounds);
    expect(left.random).toEqual(right.random);
  });

  it('verwendet den mit der Partie gespeicherten Marken- und Ereigniskatalog', () => {
    const content = {
      ...defaultGameContent,
      brand: { ...defaultGameContent.brand, beerName: 'Eigenbräu', breweryName: 'Eigene Brauerei', ticker: 'EIGN' },
      events: gameEvents.map((event) => event.finalOnly ? event : { ...event, title: 'CUSTOM: {beerName}' }),
    };
    const state = createInitialGameState('CUSTOM', players, 42, 1, gameConfig, content);
    expect(state.content?.brand.beerName).toBe('Eigenbräu');
    expect(state.rounds[0]?.event.title).toBe('CUSTOM: Eigenbräu');
  });
});
