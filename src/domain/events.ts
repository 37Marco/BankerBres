import { beerConfig } from '../config/beer';
import { defaultGameContent } from '../config/content';
import { FINAL_EVENT_ID, gameEvents } from '../config/events';
import { gameConfig } from '../config/game';
import { nextRandom, randomIndex } from './random';
import {
  DomainError,
  type EventConsequence,
  type EventPlaceholders,
  type FlagRequirement,
  type FlagValue,
  type GameEvent,
  type GameRound,
  type GameState,
  type RandomState,
  type ResolvedEventConsequence,
  type ResolvedEventOption,
  type ResolvedGameEvent,
} from './types';

function requirementMatches(requirement: FlagRequirement, flags: Readonly<Record<string, FlagValue>>): boolean {
  const value = flags[requirement.flag];
  if (requirement.equals !== undefined && value !== requirement.equals) return false;
  if (requirement.notEquals !== undefined && value === requirement.notEquals) return false;
  return value !== undefined && value !== false;
}

export function isEventEligible(event: GameEvent, state: Pick<GameState, 'flags' | 'usedEventIds'>): boolean {
  if (state.usedEventIds.includes(event.id)) return false;
  if (event.prerequisites?.some((requirement) => !requirementMatches(requirement, state.flags))) return false;
  if (event.excludes?.some((requirement) => requirementMatches(requirement, state.flags))) return false;
  return true;
}

export function renderTemplate(template: string, placeholders: EventPlaceholders, state?: Pick<GameState, 'content'>): string {
  const brand = state?.content?.brand ?? defaultGameContent.brand;
  const replacements: Readonly<Record<string, string>> = {
    beerName: brand.beerName,
    breweryName: brand.breweryName,
    brandName: brand.beerName,
    companyName: brand.breweryName,
    industry: brand.industry ?? 'Unternehmen',
    origin: brand.origin,
    alcoholContent: beerConfig.alcoholContent.toLocaleString('de-CH'),
    playerName: placeholders.playerName,
    otherPlayerName: placeholders.otherPlayerName,
  };
  return template.replace(/\{(beerName|breweryName|brandName|companyName|industry|origin|alcoholContent|playerName|otherPlayerName)\}/g, (_, key: string) => replacements[key] ?? '');
}

function resolveConsequence(current: EventConsequence, placeholders: EventPlaceholders, state?: Pick<GameState, 'content'>): ResolvedEventConsequence {
  return {
    ...current,
    headline: renderTemplate(current.headline, placeholders, state),
    description: renderTemplate(current.description, placeholders, state),
    setFlags: current.setFlags === undefined
      ? undefined
      : Object.fromEntries(Object.entries(current.setFlags).map(([key, value]) => [
          key,
          typeof value === 'string' ? renderTemplate(value, placeholders, state) : value,
        ])),
  };
}

export function resolveEvent(event: GameEvent, placeholders: EventPlaceholders, state?: Pick<GameState, 'content'>): ResolvedGameEvent {
  // The party format deliberately keeps every decision to two clear choices.
  const options: readonly ResolvedEventOption[] = event.options.slice(0, 2).map((current) => ({
    ...current,
    label: renderTemplate(current.label, placeholders, state),
    description: renderTemplate(current.description, placeholders, state),
    consequences: current.consequences.map((result) => resolveConsequence(result, placeholders, state)),
  }));
  return {
    ...event,
    title: renderTemplate(event.title, placeholders, state),
    description: renderTemplate(event.description, placeholders, state),
    options,
  };
}

function selectPlaceholders(state: GameState, random: RandomState): { readonly placeholders: EventPlaceholders; readonly random: RandomState } {
  const first = randomIndex(random, state.playerOrder.length);
  let followingRandom = first.random;
  let secondIndex = first.index;
  if (state.playerOrder.length > 1) {
    const second = randomIndex(followingRandom, state.playerOrder.length - 1);
    followingRandom = second.random;
    secondIndex = second.index >= first.index ? second.index + 1 : second.index;
  }
  const firstId = state.playerOrder[first.index];
  const secondId = state.playerOrder[secondIndex];
  if (firstId === undefined || secondId === undefined) throw new DomainError('INVALID_PLAYERS', 'Spielerplatzhalter konnten nicht bestimmt werden.');
  return {
    placeholders: { playerName: state.players[firstId]?.name ?? firstId, otherPlayerName: state.players[secondId]?.name ?? secondId },
    random: followingRandom,
  };
}

export function selectNextRound(state: GameState): Pick<GameState, 'random' | 'pendingFollowUpEventIds'> & { readonly round: GameRound } {
  const availableEvents = state.content?.events ?? gameEvents;
  const availableById = Object.fromEntries(availableEvents.map((event) => [event.id, event])) as Readonly<Record<string, GameEvent>>;
  const roundNumber = state.rounds.length + 1;
  if (roundNumber > gameConfig.rounds) throw new DomainError('NO_MORE_ROUNDS', 'Alle Runden wurden bereits gespielt.');

  let selected: GameEvent | undefined;
  let random = state.random;
  let pendingFollowUps = [...state.pendingFollowUpEventIds];
  if (roundNumber === gameConfig.rounds) {
    selected = availableEvents.find((event) => event.finalOnly) ?? availableById[FINAL_EVENT_ID] ?? availableEvents[availableEvents.length - 1];
  } else {
    const followUpIndex = pendingFollowUps.findIndex((id) => {
      const event = availableById[id];
      return event !== undefined && !event.finalOnly && isEventEligible(event, state);
    });
    if (followUpIndex >= 0) {
      const id = pendingFollowUps[followUpIndex];
      selected = id === undefined ? undefined : availableById[id];
      pendingFollowUps = pendingFollowUps.filter((_, index) => index !== followUpIndex);
    }
    if (selected === undefined) {
      const candidates = availableEvents.filter((event) => !event.finalOnly && isEventEligible(event, state));
      if (candidates.length === 0) throw new DomainError('NO_ELIGIBLE_EVENT', 'Es ist kein gültiges Ereignis mehr verfügbar.');
      const selection = randomIndex(random, candidates.length);
      selected = candidates[selection.index];
      random = selection.random;
    }
  }
  if (selected === undefined) throw new DomainError('EVENT_NOT_FOUND', 'Das nächste Ereignis fehlt.');

  const names = selectPlaceholders(state, random);
  random = names.random;
  return {
    random,
    pendingFollowUpEventIds: pendingFollowUps,
    round: {
      number: roundNumber,
      eventId: selected.id,
      event: resolveEvent(selected, names.placeholders, state),
      placeholders: names.placeholders,
      votes: {},
      resolution: null,
    },
  };
}

export function chooseWeightedConsequence(
  consequences: readonly ResolvedEventConsequence[],
  random: RandomState,
): { readonly consequence: ResolvedEventConsequence; readonly draw: number; readonly random: RandomState } {
  if (consequences.length === 0) throw new DomainError('NO_CONSEQUENCE', 'Die gewählte Option besitzt keine Konsequenz.');
  const total = consequences.reduce((sum, consequence) => sum + consequence.probability, 0);
  if (!(total > 0)) throw new DomainError('INVALID_PROBABILITIES', 'Die Konsequenz-Wahrscheinlichkeiten sind ungültig.');
  const next = nextRandom(random);
  const target = next.value * total;
  let cumulative = 0;
  for (const consequence of consequences) {
    cumulative += consequence.probability;
    if (target < cumulative) return { consequence, draw: next.value, random: next.random };
  }
  const fallback = consequences[consequences.length - 1];
  if (fallback === undefined) throw new DomainError('NO_CONSEQUENCE', 'Die Konsequenz fehlt.');
  return { consequence: fallback, draw: next.value, random: next.random };
}
